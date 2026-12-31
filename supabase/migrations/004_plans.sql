-- Math Lab: خطط التحسن الفردية. يُشغّل بعد 003. يضيف جدولين فقط ولا يلمس البيانات الموجودة.
begin;
create table if not exists public.study_plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  skill text not null check (btrim(skill) <> ''),
  lesson text, lesson_title text, task text not null default '',
  target int not null check (target between 1 and 100),
  due date not null, baseline int check (baseline between 0 and 100),
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now()
);
create index if not exists study_plans_student on public.study_plans (student_id);
-- ملاحظات المدرس في جدول منفصل عشان الطالب ما يقدرش يقراها
create table if not exists public.plan_notes (
  plan_id uuid primary key references public.study_plans on delete cascade,
  note text not null
);
alter table public.study_plans enable row level security;
alter table public.plan_notes enable row level security;
revoke all on public.study_plans, public.plan_notes from anon, authenticated;
grant select, insert, update, delete on public.study_plans, public.plan_notes to authenticated, service_role;
drop policy if exists teacher_all on public.study_plans;
create policy teacher_all on public.study_plans for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists teacher_all on public.plan_notes;
create policy teacher_all on public.plan_notes for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists student_read on public.study_plans;
create policy student_read on public.study_plans for select to authenticated using (student_id = (select app.student_id()));
commit;
