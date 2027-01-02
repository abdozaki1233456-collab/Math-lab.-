-- ENG MATH: SMART CHALLENGES. يُشغّل بعد 007 و008 و009 (آمن لإعادة التشغيل، ولا يمسح أي بيانات).
-- يضيف أعمدة لجدول التحديات الموجود؛ التحديات القديمة تفضل بنفس سلوكها (النتيجة بعد انتهاء المدة).
begin;
do $$ begin
  if to_regprocedure('app.xp_base(uuid)') is null or to_regprocedure('app.xp_since_base(uuid,date)') is null then
    raise exception 'شغّل 007 ثم 008 ثم 009 قبل 010'; end if;
end $$;
alter table public.challenges
  add column if not exists title text check (char_length(title) <= 120),
  add column if not exists description text check (char_length(description) <= 300),
  add column if not exists category text check (category in ('mental','ops','ratio','algebra','geometry','logic')),
  add column if not exists lesson text,                                  -- l1-1 / s2-3 درس، أو u2 وحدة كاملة
  add column if not exists explanation text check (char_length(explanation) <= 1000),
  add column if not exists reward int check (reward between 1 and 200),  -- فارغ = حسب الصعوبة من xp_rules
  add column if not exists active boolean not null default true,
  add column if not exists instant boolean not null default false;       -- النتيجة والنقاط فور الحل

-- الإجابة والشرح لا يظهران إلا بعد انتهاء المدة، أو بعد حل الطالب نفسه في التحدي الفوري
create or replace function public.my_challenges() returns jsonb language sql stable security definer set search_path = '' as $$
with me as (select app.student_id() sid, app.student_grade() g),
x as (select c.*, a.answer mine, a.created_at at from me
      join public.challenges c on c.grade = me.g and c.starts <= now()
      left join public.challenge_attempts a on a.challenge_id = c.id and a.student_id = me.sid
      where c.active or a.student_id is not null
      order by (c.active and c.ends > now()) desc, (a.student_id is not null) desc, c.ends desc limit 200)
select case when (select sid from me) is null then null else coalesce((select jsonb_agg(
    jsonb_build_object('id', x.id, 'level', x.level, 'title', x.title, 'description', x.description, 'category', x.category,
      'lesson', x.lesson, 'q', x.q, 'options', x.options, 'starts', x.starts, 'ends', x.ends, 'instant', x.instant,
      'reward', coalesce(x.reward, (select value from public.xp_rules where key = (array['ch_easy','ch_mid','ch_hard'])[x.level])),
      'open', x.active and x.ends > now(), 'mine', x.mine, 'at', x.at)
    || case when x.ends <= now() or (x.instant and x.mine is not null)
         then jsonb_build_object('answer', x.answer, 'explanation', x.explanation) else '{}' end
    order by (x.active and x.ends > now()) desc, x.ends desc) from x), '[]') end $$;

create or replace function public.challenge_submit(c uuid, a int) returns void language plpgsql security definer set search_path = '' as $$
declare sid uuid := app.student_id(); n int;
begin
  if sid is null then raise exception 'student only'; end if;
  select jsonb_array_length(options) into n from public.challenges
   where id = c and grade = app.student_grade() and active and starts <= now() and ends > now();
  if n is null then raise exception using errcode = 'P0001', message = 'closed'; end if;
  if a is null or a < 0 or a >= n then raise exception 'bad_answer'; end if;
  insert into public.challenge_attempts (challenge_id, student_id, answer) values (c, sid, a);  -- المفتاح الأساسي يمنع التكرار
end $$;
revoke all on function public.my_challenges(), public.challenge_submit(uuid,int) from public, anon;
grant execute on function public.my_challenges(), public.challenge_submit(uuid,int) to authenticated;

-- النقاط: نفس الحساب الحالي، مع مكافأة التحدي المحددة وقت الحل الفوري (المراجعة تتضاف فوقه كما هي)
create or replace function app.xp_base(sid uuid) returns jsonb language sql stable set search_path = '' as $$
with r as (select jsonb_object_agg(key, value) v from public.xp_rules),
q as (select lesson, max(score::numeric / total) p from public.quiz_attempts where student_id = sid group by lesson),
t as (select sum((m.scores->>(k.i::int-1))::numeric) / nullif(sum((k.v->>'m')::numeric),0) p
      from public.marks m join public.tests te on te.id = m.test_id
      cross join jsonb_array_elements(te.skills) with ordinality k(v,i)
      where m.student_id = sid and m.scores->>(k.i::int-1) is not null group by te.id),
ch as (select count(*) n, coalesce(sum(coalesce(c.reward, (r.v->>(array['ch_easy','ch_mid','ch_hard'])[c.level])::int)),0) pts
      from public.challenge_attempts a join public.challenges c on c.id = a.challenge_id cross join r
      where a.student_id = sid and a.answer = c.answer and (c.instant or c.ends <= now())),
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
create or replace function app.xp_since_base(sid uuid, since date) returns int language sql stable set search_path = '' as $$
with r as (select jsonb_object_agg(key, value) v from public.xp_rules),
today as (select (now() at time zone 'Africa/Cairo')::date d),
q as (select a.lesson,
        min((a.created_at at time zone 'Africa/Cairo')::date) filter (where a.score::numeric / a.total >= 0.6) passed,
        min((a.created_at at time zone 'Africa/Cairo')::date) filter (where a.score * 100 >= a.total * (r.v->>'high_pct')::int) high
      from public.quiz_attempts a cross join r where a.student_id = sid group by a.lesson),
t as (select te.date dy, sum((m.scores->>(k.i::int-1))::numeric) / nullif(sum((k.v->>'m')::numeric),0) p
      from public.marks m join public.tests te on te.id = m.test_id
      cross join jsonb_array_elements(te.skills) with ordinality k(v,i)
      where m.student_id = sid and m.scores->>(k.i::int-1) is not null group by te.id),
c(kind, n) as (
  select 'lesson', count(*) from q where passed >= since
  union all select 'test', count(*) from t, today where t.dy between since and today.d
  union all select 'high', (select count(*) from q where high >= since)
     + (select count(*) from t, r, today where t.dy between since and today.d and t.p * 100 >= (r.v->>'high_pct')::int)
  union all select 'homework', count(*) from public.homework_status s join public.homework h on h.id = s.homework_id, today
     where s.student_id = sid and s.done and h.due >= since   -- الواجب المتسلم بدري يتحسب
  union all select 'attendance', count(*) from public.attendance a join public.sessions s on s.id = a.session_id, today
     where a.student_id = sid and a.present and s.date between since and today.d)
select (coalesce((select sum(c.n * (r.v->>c.kind)::int) from c, r), 0)
  + coalesce((select sum(coalesce(h.reward, (r.v->>(array['ch_easy','ch_mid','ch_hard'])[h.level])::int))
      from public.challenge_attempts a join public.challenges h on h.id = a.challenge_id cross join r
      where a.student_id = sid and a.answer = h.answer and (h.instant or h.ends <= now())
        and ((case when h.instant then a.created_at else h.ends end) at time zone 'Africa/Cairo')::date >= since), 0))::int $$;
revoke all on function app.xp_base(uuid), app.xp_since_base(uuid,date) from public, anon, authenticated;
commit;
