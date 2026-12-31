-- اختبارات الدروس والمحاولات. آمن لإعادة التشغيل ولا يمس الجداول الموجودة.
-- الأسئلة وإجاباتها لا تُكتب في المستودع (المستودع عام)، بل تُضاف من SQL Editor.
begin;
create table if not exists public.quiz_questions (
  grade text not null check (grade in ('p1','g6')),
  lesson text not null,                              -- معرف الدرس في التطبيق مثل l1-1
  pos int not null,
  q text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  answer int not null,                               -- رقم الاختيار الصحيح (يبدأ من 0)
  primary key (grade, lesson, pos),
  check (answer >= 0 and answer < jsonb_array_length(options))
);
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  lesson text not null,
  score int not null, total int not null check (total > 0),
  answers jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists quiz_attempts_student on public.quiz_attempts (student_id, lesson);
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_questions, public.quiz_attempts from anon, authenticated;
grant select, insert, update, delete on public.quiz_questions, public.quiz_attempts to authenticated, service_role;
drop policy if exists teacher_all on public.quiz_questions;
create policy teacher_all on public.quiz_questions for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists teacher_all on public.quiz_attempts;
create policy teacher_all on public.quiz_attempts for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists student_read on public.quiz_attempts;
create policy student_read on public.quiz_attempts for select to authenticated using (student_id = (select app.student_id()));
-- لا سياسة للطالب على الأسئلة: يقرأها فقط من الدوال التالية، بدون الإجابة

-- دروس صف الطالب التي لها أسئلة، ومحاولاته
create or replace function public.quiz_portal() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.student_id() is null then null else coalesce(jsonb_object_agg(x.lesson, jsonb_build_object(
    'n', x.n,
    'tries', coalesce((select jsonb_agg(jsonb_build_object('score', a.score, 'total', a.total, 'at', a.created_at) order by a.created_at)
        from public.quiz_attempts a where a.student_id = app.student_id() and a.lesson = x.lesson), '[]'))), '{}') end
  from (select lesson, count(*) n from public.quiz_questions where grade = app.student_grade() group by lesson) x $$;

create or replace function public.quiz_get(l text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare used int; qs jsonb;
begin
  if app.student_id() is null then raise exception 'student only'; end if;
  select count(*) into used from public.quiz_attempts where student_id = app.student_id() and lesson = l;
  -- بعد انتهاء المحاولات فقط تظهر الإجابات للمراجعة
  select jsonb_agg(jsonb_build_object('q', q, 'options', options) || case when used >= 3 then jsonb_build_object('answer', answer) else '{}' end order by pos)
    into qs from public.quiz_questions where grade = app.student_grade() and lesson = l;
  return jsonb_build_object('questions', coalesce(qs, '[]'), 'left', greatest(3 - used, 0));
end $$;

create or replace function public.quiz_submit(l text, a jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare sid uuid := app.student_id(); used int; n int; ok int;
begin
  if sid is null then raise exception 'student only'; end if;
  perform pg_advisory_xact_lock(hashtext(sid::text || l));          -- يمنع تجاوز 3 بإرسالين معًا
  select count(*) into used from public.quiz_attempts where student_id = sid and lesson = l;
  if used >= 3 then raise exception 'no_attempts'; end if;
  select count(*), count(*) filter (where a->>(k.i::int - 1) = k.answer::text) into n, ok
    from (select answer, row_number() over (order by pos) i from public.quiz_questions where grade = app.student_grade() and lesson = l) k;
  if n = 0 or jsonb_typeof(a) <> 'array' or jsonb_array_length(a) <> n then raise exception 'bad_answers'; end if;
  insert into public.quiz_attempts (student_id, lesson, score, total, answers) values (sid, l, ok, n, a);
  return jsonb_build_object('score', ok, 'total', n, 'left', 2 - used);
end $$;
revoke all on function public.quiz_portal(), public.quiz_get(text), public.quiz_submit(text,jsonb) from public, anon;
grant execute on function public.quiz_portal(), public.quiz_get(text), public.quiz_submit(text,jsonb) to authenticated;
commit;
