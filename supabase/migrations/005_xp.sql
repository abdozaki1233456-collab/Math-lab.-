-- Math Lab: نقاط XP. يُشغّل بعد 004. يضيف جدول قواعد ودالتين فقط ولا يلمس البيانات الموجودة.
-- النقاط لا تُخزَّن: تُحسب كل مرة من سجلات يكتبها الخادم أو المدرس، فلا تتكرر ولا يقدر الطالب يغيّرها.
begin;
create table if not exists public.xp_rules (
  key text primary key check (key in ('lesson','test','high','homework','attendance','high_pct')),
  value int not null check (value between 0 and 1000),
  check (key <> 'high_pct' or value between 50 and 100)
);
insert into public.xp_rules (key, value) values ('lesson',20),('test',15),('high',25),('homework',10),('attendance',10),('high_pct',85)
  on conflict (key) do nothing;
alter table public.xp_rules enable row level security;
revoke all on public.xp_rules from anon, authenticated;
grant select, insert, update on public.xp_rules to authenticated, service_role;
drop policy if exists teacher_all on public.xp_rules;
create policy teacher_all on public.xp_rules for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
drop policy if exists student_read on public.xp_rules;
create policy student_read on public.xp_rules for select to authenticated using ((select app.student_id()) is not null);

-- حساب نقاط طالب واحد. للاستخدام الداخلي فقط (غير مسموح استدعاؤها من المتصفح)
create or replace function app.xp(sid uuid) returns jsonb language sql stable set search_path = '' as $$
with r as (select jsonb_object_agg(key, value) v from public.xp_rules),
q as (select lesson, max(score::numeric / total) p from public.quiz_attempts where student_id = sid group by lesson),
t as (select sum((m.scores->>(k.i::int-1))::numeric) / nullif(sum((k.v->>'m')::numeric),0) p
      from public.marks m join public.tests te on te.id = m.test_id
      cross join jsonb_array_elements(te.skills) with ordinality k(v,i)
      where m.student_id = sid and m.scores->>(k.i::int-1) is not null group by te.id),
c(kind, n) as (
  select 'lesson', count(*) from q where p >= 0.6
  union all select 'test', count(*) from t
  union all select 'high', (select count(*) from (select p from q union all select p from t) x, r where x.p * 100 >= (r.v->>'high_pct')::int)
  union all select 'homework', count(*) from public.homework_status where student_id = sid and done
  union all select 'attendance', count(*) from public.attendance where student_id = sid and present)
select jsonb_build_object(
  'total', sum(c.n * (r.v->>c.kind)::int),
  'items', jsonb_object_agg(c.kind, jsonb_build_object('n', c.n, 'points', c.n * (r.v->>c.kind)::int)))
from c, r $$;
revoke all on function app.xp(uuid) from public, anon, authenticated;

-- الطالب: نقاطه هو فقط (بدون أي معامل)
create or replace function public.my_xp() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.student_id() is null then null else app.xp(app.student_id()) end $$;
-- المدرس: نقاط كل الطلاب
create or replace function public.xp_all() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  return coalesce((select jsonb_object_agg(s.id, app.xp(s.id)) from public.students s), '{}');
end $$;
revoke all on function public.my_xp(), public.xp_all() from public, anon;
grant execute on function public.my_xp(), public.xp_all() to authenticated;
commit;
