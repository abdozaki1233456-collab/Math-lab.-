-- Math Lab: الشارات. يُشغّل بعد 005. دوال فقط؛ لا جداول جديدة ولا تعديل على البيانات.
-- الشارة لا تُخزَّن: تظهر فقط طالما شرطها متحقق فعلًا في السجلات.
begin;
create or replace function app.badges(sid uuid) returns jsonb language sql stable set search_path = '' as $$
with x as (select app.xp(sid) v),
h as (select coalesce((select value from public.xp_rules where key='high_pct'), 85) p),
-- يوم النشاط = حل اختبار درس أو حضور حصة (فتح التطبيق لا يُحسب)
d as (select (created_at at time zone 'Africa/Cairo')::date as dy from public.quiz_attempts where student_id = sid
      union select s.date from public.attendance a join public.sessions s on s.id = a.session_id where a.student_id = sid and a.present),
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
revoke all on function app.badges(uuid) from public, anon, authenticated;

create or replace function public.my_xp() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.student_id() is null then null
    else app.xp(app.student_id()) || jsonb_build_object('badges', app.badges(app.student_id())) end $$;
create or replace function public.xp_all() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  return coalesce((select jsonb_object_agg(s.id, app.xp(s.id) || jsonb_build_object('badges', app.badges(s.id))) from public.students s), '{}');
end $$;
revoke all on function public.my_xp(), public.xp_all() from public, anon;
grant execute on function public.my_xp(), public.xp_all() to authenticated;
commit;
