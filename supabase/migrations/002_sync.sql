-- مزامنة من تطبيق الهاتف إلى الخادم. الهاتف هو المصدر؛ لا يُحذف طالب أو اختبار أو حصة.
-- يُرفع فقط الطلاب الذين اختارهم المدرس (موافقة ولي الأمر).
begin;
create or replace function public.sync_from_app(p jsonb, dry_run boolean default true) returns jsonb
language plpgsql set search_path = '' as $$
declare g text := p->>'grade'; r jsonb; tid uuid; n int; res jsonb; ids uuid[];
  st_new int := 0; st_upd int := 0; t_up int := 0; m_up int := 0; s_up int := 0; a_up int := 0; removed int := 0;
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  if g is null or g not in ('p1','g6') then raise exception 'bad grade'; end if;
  begin
    for r in select * from jsonb_array_elements(coalesce(p->'students','[]')) loop
      insert into public.students (grade, legacy_id, name, guardian_consent_at) values (g, r->>'id', r->>'name', current_date)
        on conflict (grade, legacy_id) do nothing;
      get diagnostics n = row_count; st_new := st_new + n;
      if n = 0 then
        update public.students set name = r->>'name', guardian_consent_at = coalesce(guardian_consent_at, current_date)
         where grade = g and legacy_id = r->>'id' and (name <> r->>'name' or guardian_consent_at is null);
        get diagnostics n = row_count; st_upd := st_upd + n;
      end if;
    end loop;
    select coalesce(array_agg(s.id), '{}') into ids from public.students s
      join jsonb_array_elements(coalesce(p->'students','[]')) x on x->>'id' = s.legacy_id where s.grade = g;

    for r in select * from jsonb_array_elements(coalesce(p->'tests','[]')) loop
      insert into public.tests as t (grade, legacy_id, name, date, skills) values (g, r->>'id', r->>'name', (r->>'date')::date, r->'skills')
        on conflict (grade, legacy_id) do update set name = excluded.name, date = excluded.date, skills = excluded.skills
        where (t.name, t.date, t.skills) is distinct from (excluded.name, excluded.date, excluded.skills);
      get diagnostics n = row_count; t_up := t_up + n;
      select id into tid from public.tests where grade = g and legacy_id = r->>'id';
      insert into public.marks as m (test_id, student_id, scores)
        select tid, s.id, k.value from jsonb_each(coalesce(r->'marks','{}')) k
          join public.students s on s.grade = g and s.legacy_id = k.key and s.id = any(ids)
        on conflict (test_id, student_id) do update set scores = excluded.scores where m.scores is distinct from excluded.scores;
      get diagnostics n = row_count; m_up := m_up + n;
      -- درجة اتمسحت من الهاتف لطالب مُختار تتشال من الخادم
      delete from public.marks m using public.students s where m.test_id = tid and m.student_id = s.id and s.id = any(ids)
        and not coalesce(r->'marks','{}') ? s.legacy_id;
      get diagnostics n = row_count; removed := removed + n;
    end loop;

    for r in select * from jsonb_array_elements(coalesce(p->'att','[]')) loop
      insert into public.sessions as x (grade, legacy_id, date) values (g, r->>'id', (r->>'date')::date)
        on conflict (grade, legacy_id) do update set date = excluded.date where x.date <> excluded.date;
      get diagnostics n = row_count; s_up := s_up + n;
      select id into tid from public.sessions where grade = g and legacy_id = r->>'id';
      insert into public.attendance as a (session_id, student_id, present)
        select tid, s.id, k.value::boolean from jsonb_each_text(coalesce(r->'p','{}')) k
          join public.students s on s.grade = g and s.legacy_id = k.key and s.id = any(ids)
        on conflict (session_id, student_id) do update set present = excluded.present where a.present <> excluded.present;
      get diagnostics n = row_count; a_up := a_up + n;
      delete from public.attendance a using public.students s where a.session_id = tid and a.student_id = s.id and s.id = any(ids)
        and not coalesce(r->'p','{}') ? s.legacy_id;
      get diagnostics n = row_count; removed := removed + n;
    end loop;

    res := jsonb_build_object('students_new', st_new, 'students_updated', st_upd, 'tests', t_up, 'marks', m_up,
                              'sessions', s_up, 'attendance', a_up, 'removed', removed);
    if dry_run then raise exception using errcode = 'MLDRY', message = 'dry run'; end if;
  exception when sqlstate 'MLDRY' then null;
  end;
  return res;
end $$;
revoke all on function public.sync_from_app(jsonb, boolean) from public, anon;
grant execute on function public.sync_from_app(jsonb, boolean) to authenticated;
commit;
