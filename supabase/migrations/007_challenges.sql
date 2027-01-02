-- Math Lab: التحديات اليومية والأسبوعية. يُشغّل بعد 006. يضيف جدولين ولا يلمس البيانات الموجودة.
begin;
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('p1','g6')),
  level int not null check (level between 1 and 3),           -- 1 سهل، 2 متوسط، 3 صعب
  q text not null check (btrim(q) <> ''),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  answer int not null,
  starts timestamptz not null default now(),
  ends timestamptz not null,
  check (answer >= 0 and answer < jsonb_array_length(options))
);
create table if not exists public.challenge_attempts (
  challenge_id uuid not null references public.challenges on delete restrict,   -- تحدي اتحل ما يتمسحش
  student_id uuid not null references public.students on delete cascade,
  answer int not null,
  created_at timestamptz not null default now(),
  primary key (challenge_id, student_id)                                        -- محاولة واحدة
);
create index if not exists challenge_attempts_student on public.challenge_attempts (student_id);
alter table public.challenges enable row level security;
alter table public.challenge_attempts enable row level security;
revoke all on public.challenges, public.challenge_attempts from anon, authenticated;
grant select, insert, update, delete on public.challenges, public.challenge_attempts to authenticated, service_role;
drop policy if exists teacher_all on public.challenges;
create policy teacher_all on public.challenges for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists teacher_all on public.challenge_attempts;
create policy teacher_all on public.challenge_attempts for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
-- لا سياسة للطالب: يقرأ ويرسل من الدالتين التاليتين فقط

alter table public.xp_rules drop constraint if exists xp_rules_key_check;
alter table public.xp_rules add constraint xp_rules_key_check check (key in ('lesson','test','high','homework','attendance','high_pct','ch_easy','ch_mid','ch_hard','revision'));
insert into public.xp_rules (key, value) values ('ch_easy',10),('ch_mid',20),('ch_hard',30) on conflict (key) do nothing;

create or replace function public.my_challenges() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.student_id() is null then null else coalesce(jsonb_agg(
    jsonb_build_object('id', x.id, 'level', x.level, 'q', x.q, 'options', x.options, 'starts', x.starts, 'ends', x.ends,
      'open', x.ends > now(), 'mine', a.answer)
    || case when x.ends <= now() then jsonb_build_object('answer', x.answer) else '{}' end order by (x.ends > now()) desc, x.ends desc), '[]') end
  from (select * from public.challenges where grade = app.student_grade() and starts <= now() order by ends desc limit 20) x
  left join public.challenge_attempts a on a.challenge_id = x.id and a.student_id = app.student_id() $$;

create or replace function public.challenge_submit(c uuid, a int) returns void language plpgsql security definer set search_path = '' as $$
declare sid uuid := app.student_id(); n int;
begin
  if sid is null then raise exception 'student only'; end if;
  select jsonb_array_length(options) into n from public.challenges
   where id = c and grade = app.student_grade() and starts <= now() and ends > now();
  if n is null then raise exception using errcode = 'P0001', message = 'closed'; end if;
  if a is null or a < 0 or a >= n then raise exception 'bad_answer'; end if;
  insert into public.challenge_attempts (challenge_id, student_id, answer) values (c, sid, a);
end $$;
revoke all on function public.my_challenges(), public.challenge_submit(uuid,int) from public, anon;
grant execute on function public.my_challenges(), public.challenge_submit(uuid,int) to authenticated;

-- النقاط والشارات بعد إضافة التحديات
create or replace function app.xp(sid uuid) returns jsonb language sql stable set search_path = '' as $$
with r as (select jsonb_object_agg(key, value) v from public.xp_rules),
q as (select lesson, max(score::numeric / total) p from public.quiz_attempts where student_id = sid group by lesson),
t as (select sum((m.scores->>(k.i::int-1))::numeric) / nullif(sum((k.v->>'m')::numeric),0) p
      from public.marks m join public.tests te on te.id = m.test_id
      cross join jsonb_array_elements(te.skills) with ordinality k(v,i)
      where m.student_id = sid and m.scores->>(k.i::int-1) is not null group by te.id),
ch as (select count(*) n, coalesce(sum((r.v->>(array['ch_easy','ch_mid','ch_hard'])[c.level])::int),0) pts
      from public.challenge_attempts a join public.challenges c on c.id = a.challenge_id cross join r
      where a.student_id = sid and a.answer = c.answer and c.ends <= now()),   -- النقاط بعد انتهاء التحدي فقط
c(kind, n) as (
  select 'lesson', count(*) from q where p >= 0.6
  union all select 'test', count(*) from t
  union all select 'high', (select count(*) from (select p from q union all select p from t) x, r where x.p * 100 >= (r.v->>'high_pct')::int)
  union all select 'homework', count(*) from public.homework_status where student_id = sid and done
  union all select 'attendance', count(*) from public.attendance where student_id = sid and present)
select jsonb_build_object(
  'total', sum(c.n * (r.v->>c.kind)::int) + (select pts from ch),
  'items', jsonb_object_agg(c.kind, jsonb_build_object('n', c.n, 'points', c.n * (r.v->>c.kind)::int))
     || (select jsonb_build_object('challenge', jsonb_build_object('n', n, 'points', pts)) from ch))
from c, r $$;
create or replace function app.badges(sid uuid) returns jsonb language sql stable set search_path = '' as $$
with x as (select app.xp(sid) v),
h as (select coalesce((select value from public.xp_rules where key='high_pct'), 85) p),
-- يوم النشاط = حل اختبار درس أو حضور حصة (فتح التطبيق لا يُحسب)
d as (select (created_at at time zone 'Africa/Cairo')::date as dy from public.quiz_attempts where student_id = sid
      union select s.date from public.attendance a join public.sessions s on s.id = a.session_id where a.student_id = sid and a.present
      union select (created_at at time zone 'Africa/Cairo')::date from public.challenge_attempts where student_id = sid),
-- الوحدة = كل دروسها اللي ليها أسئلة، بأعلى درجة في كل درس
u as (select split_part(q.lesson,'-',1) unit, bool_and(coalesce(b.p * 100 >= h.p, false)) ok
      from (select distinct lesson from public.quiz_questions where grade = (select grade from public.students where id = sid)) q
      cross join h
      left join (select lesson, max(score::numeric / total) p from public.quiz_attempts where student_id = sid group by lesson) b on b.lesson = q.lesson
      group by 1)
select jsonb_build_object(
 'first_test', jsonb_build_object('have', (x.v->'items'->'test'->>'n')::int, 'need', 1),
 'xp100',      jsonb_build_object('have', (x.v->>'total')::int, 'need', 100),
 'diligent',   jsonb_build_object('have', (x.v->'items'->'homework'->>'n')::int, 'need', 5),
 'champion',   jsonb_build_object('have', (x.v->'items'->'high'->>'n')::int, 'need', 3),
 'week',       jsonb_build_object('have', coalesce((select max((select count(*) from d b where b.dy between a.dy and a.dy + 6)) from d a), 0), 'need', 5),
 'unit',       jsonb_build_object('have', (select count(*) from u where ok), 'need', 1))
from x $$;
commit;
