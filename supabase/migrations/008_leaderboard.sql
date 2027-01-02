-- Math Lab: لوحة المتصدرين. يُشغّل بعد 007. يضيف جدول إعدادات ودالتين ولا يلمس البيانات الموجودة.
-- مقفولة افتراضيًا. لما تتفعل: الطالب يشوف أول 3 في صفه (بالاسم الأول) وترتيبه هو فقط.
begin;
create table if not exists public.board_settings (
  grade text primary key check (grade in ('p1','g6')),
  enabled boolean not null default false,
  period text not null default 'month' check (period in ('week','month','all'))
);
insert into public.board_settings (grade) values ('p1'),('g6') on conflict (grade) do nothing;
alter table public.board_settings enable row level security;
revoke all on public.board_settings from anon, authenticated;
grant select, insert, update on public.board_settings to authenticated, service_role;
drop policy if exists teacher_all on public.board_settings;
create policy teacher_all on public.board_settings for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));

-- نقاط طالب خلال فترة: كل بند يتحسب في تاريخ حدوثه (الدرس مرة واحدة: أول نجاح)
create or replace function app.xp_since(sid uuid, since date) returns int language sql stable set search_path = '' as $$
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
  + coalesce((select sum((r.v->>(array['ch_easy','ch_mid','ch_hard'])[h.level])::int)
      from public.challenge_attempts a join public.challenges h on h.id = a.challenge_id cross join r
      where a.student_id = sid and a.answer = h.answer and h.ends <= now()
        and (h.ends at time zone 'Africa/Cairo')::date >= since), 0))::int $$;
revoke all on function app.xp_since(uuid,date) from public, anon, authenticated;

-- الطالب: صفه هو فقط ولو اللوحة مفعّلة. المدرس: أي صف للمعاينة.
create or replace function public.leaderboard(g text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare sid uuid := app.student_id(); teach boolean := app.is_teacher(); s public.board_settings; today date := (now() at time zone 'Africa/Cairo')::date; since date; res jsonb;
begin
  if not teach then
    if sid is null then return null; end if;
    g := app.student_grade();
  end if;
  select * into s from public.board_settings where grade = g;
  if s.grade is null or (not s.enabled and not teach) then return null; end if;
  -- الأسبوع يبدأ السبت
  since := case s.period when 'week' then today - ((extract(dow from today)::int + 1) % 7)
                         when 'month' then date_trunc('month', today)::date else date '2000-01-01' end;
  with p as (select id, name, case when s.period = 'all' then (app.xp(id)->>'total')::int else app.xp_since(id, since) end pts
             from public.students where grade = g and active and user_id is not null),
  k as (select id, name, pts, rank() over (order by pts desc) rk from p)
  select jsonb_build_object(
    'period', s.period,
    'count', (select count(*) from k),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', x.rk, 'points', x.pts, 'me', x.id is not distinct from sid,
              -- الاسم الأول فقط («عبد الله» و«أبو ...» كلمتين)
              'name', case when split_part(btrim(x.name),' ',1) in ('عبد','ابو','أبو','ام','أم')
                           then btrim(split_part(btrim(x.name),' ',1) || ' ' || split_part(btrim(x.name),' ',2))
                           else split_part(btrim(x.name),' ',1) end) order by x.rk, x.name)
            from (select * from k where pts > 0 order by rk, name limit 3) x), '[]'),
    'mine', (select jsonb_build_object('rank', rk, 'points', pts) from k where id = sid and pts > 0))
  into res;
  return res;
end $$;
revoke all on function public.leaderboard(text) from public, anon;
grant execute on function public.leaderboard(text) to authenticated;
commit;
