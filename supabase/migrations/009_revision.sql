-- Math Lab: Smart Revision. يُشغّل بعد 008. يضيف جدولين ولا يلمس الاختبارات أو الدرجات.
-- لو أعدت تشغيل 008 بعده، شغّله تاني، ولا تعِد تشغيل 007 بعده. الأسئلة تُضاف من SQL Editor (لا تُكتب في المستودع).
begin;
create table if not exists public.revision_questions (
  grade text not null check (grade in ('p1','g6')),
  lesson text not null,
  kind text not null check (kind in ('practice','check')),   -- تدريب بإجابة فورية، أو اختبار قصير
  pos int not null,
  q text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  answer int not null,
  primary key (grade, lesson, kind, pos),
  check (answer >= 0 and answer < jsonb_array_length(options))
);
create table if not exists public.revision_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  lesson text not null,
  score int not null, total int not null check (total > 0),
  created_at timestamptz not null default now()
);
create index if not exists revision_attempts_student on public.revision_attempts (student_id, lesson);
alter table public.revision_questions enable row level security;
alter table public.revision_attempts enable row level security;
revoke all on public.revision_questions, public.revision_attempts from anon, authenticated;
grant select, insert, update, delete on public.revision_questions, public.revision_attempts to authenticated, service_role;
drop policy if exists teacher_all on public.revision_questions;
create policy teacher_all on public.revision_questions for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists teacher_all on public.revision_attempts;
create policy teacher_all on public.revision_attempts for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));

-- درس يحتاج مراجعة = أعلى درجة في اختباره أقل من 80%، أو سبق مراجعته
create or replace function public.revision_list() returns jsonb language sql stable security definer set search_path = '' as $$
  with q as (select lesson, max(score::numeric / total) p from public.quiz_attempts where student_id = app.student_id() group by lesson),
  r as (select lesson, max(score::numeric / total) p, bool_or(score::numeric / total >= 0.6) done,
          count(*) filter (where (created_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date) today
        from public.revision_attempts where student_id = app.student_id() group by lesson)
  select case when app.student_id() is null then null else coalesce(jsonb_agg(jsonb_build_object(
    'lesson', q.lesson, 'before', round(q.p * 100), 'after', round(r.p * 100), 'done', coalesce(r.done, false),
    'left', greatest(3 - coalesce(r.today, 0), 0),
    'ready', exists (select 1 from public.revision_questions x where x.grade = app.student_grade() and x.lesson = q.lesson and x.kind = 'check'))
    order by coalesce(r.done, false), q.p, q.lesson), '[]') end
  from q left join r on r.lesson = q.lesson where q.p < 0.8 or r.lesson is not null $$;

create or replace function public.revision_get(l text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if app.student_id() is null then raise exception 'student only'; end if;
  select jsonb_build_object(
    'practice', coalesce(jsonb_agg(jsonb_build_object('q', q, 'options', options, 'answer', answer) order by pos) filter (where kind = 'practice'), '[]'),
    'check', coalesce(jsonb_agg(jsonb_build_object('q', q, 'options', options) order by pos) filter (where kind = 'check'), '[]'))
  into res from public.revision_questions where grade = app.student_grade() and lesson = l;
  return res;
end $$;

create or replace function public.revision_submit(l text, a jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare sid uuid := app.student_id(); used int; n int; ok int; before numeric;
begin
  if sid is null then raise exception 'student only'; end if;
  perform pg_advisory_xact_lock(hashtext('rev' || sid::text || l));
  select max(score::numeric / total) into before from public.quiz_attempts where student_id = sid and lesson = l;
  if before is null or (before >= 0.8 and not exists (select 1 from public.revision_attempts where student_id = sid and lesson = l))
    then raise exception 'not_needed'; end if;
  select count(*) into used from public.revision_attempts where student_id = sid and lesson = l
    and (created_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date;
  if used >= 3 then raise exception 'no_attempts'; end if;
  select count(*), count(*) filter (where a->>(k.i::int - 1) = k.answer::text) into n, ok
    from (select answer, row_number() over (order by pos) i from public.revision_questions
          where grade = app.student_grade() and lesson = l and kind = 'check') k;
  if n = 0 or jsonb_typeof(a) <> 'array' or jsonb_array_length(a) <> n then raise exception 'bad_answers'; end if;
  insert into public.revision_attempts (student_id, lesson, score, total) values (sid, l, ok, n);
  return jsonb_build_object('score', ok, 'total', n, 'before', round(before * 100), 'after', round(ok * 100.0 / n), 'left', 2 - used);
end $$;
revoke all on function public.revision_list(), public.revision_get(text), public.revision_submit(text,jsonb) from public, anon;
grant execute on function public.revision_list(), public.revision_get(text), public.revision_submit(text,jsonb) to authenticated;

-- النقاط: مرة واحدة لكل درس عند أول مراجعة ناجحة (60%+). نضيفها فوق حساب النقاط الحالي بدون تكراره.
alter table public.xp_rules drop constraint if exists xp_rules_key_check;
alter table public.xp_rules add constraint xp_rules_key_check check (key in ('lesson','test','high','homework','attendance','high_pct','ch_easy','ch_mid','ch_hard','revision'));
insert into public.xp_rules (key, value) values ('revision',15) on conflict (key) do nothing;

do $$ begin
  -- create or replace في 007/008 بيرجّع الدالة الأصلية، فننقلها من جديد
  if pg_get_functiondef('app.xp(uuid)'::regprocedure) not like '%xp_base%' then
    drop function if exists app.xp_base(uuid); alter function app.xp(uuid) rename to xp_base; end if;
  if pg_get_functiondef('app.xp_since(uuid,date)'::regprocedure) not like '%xp_since_base%' then
    drop function if exists app.xp_since_base(uuid,date); alter function app.xp_since(uuid,date) rename to xp_since_base; end if;
end $$;

create or replace function app.rev_days(sid uuid) returns table(dy date) language sql stable set search_path = '' as $$
  select min((created_at at time zone 'Africa/Cairo')::date) from public.revision_attempts
   where student_id = sid and score::numeric / total >= 0.6 group by lesson $$;
create or replace function app.xp(sid uuid) returns jsonb language sql stable set search_path = '' as $$
  with b as (select app.xp_base(sid) v),
  r as (select count(*) n, count(*) * coalesce((select value from public.xp_rules where key = 'revision'), 0) pts from app.rev_days(sid))
  select b.v || jsonb_build_object('total', (b.v->>'total')::int + r.pts,
    'items', (b.v->'items') || jsonb_build_object('revision', jsonb_build_object('n', r.n, 'points', r.pts))) from b, r $$;
create or replace function app.xp_since(sid uuid, since date) returns int language sql stable set search_path = '' as $$
  select app.xp_since_base(sid, since) + (select count(*)::int from app.rev_days(sid) where dy >= since)
    * coalesce((select value from public.xp_rules where key = 'revision'), 0) $$;
revoke all on function app.rev_days(uuid), app.xp(uuid), app.xp_since(uuid,date) from public, anon, authenticated;
commit;
