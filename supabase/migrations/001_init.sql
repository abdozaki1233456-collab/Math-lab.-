-- Math Lab: المخطط وسياسات RLS. يُشغّل مرة واحدة على مشروع فاضي.
begin;
create schema if not exists app;

create table public.teachers (user_id uuid primary key references auth.users(id) on delete cascade);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('p1','g6')),
  legacy_id text not null,                          -- المعرف الحالي في التطبيق (لا يتغير)
  name text not null check (btrim(name) <> ''),
  code text unique,                                 -- كود دخول الطالب
  user_id uuid unique references auth.users(id) on delete set null,
  active boolean not null default true,
  must_change_password boolean not null default true,
  guardian_consent_at date,                         -- موافقة ولي الأمر
  unique (grade, legacy_id),
  check (user_id is null or guardian_consent_at is not null)
);
create table public.tests (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('p1','g6')),
  legacy_id text not null, name text not null, date date not null,
  skills jsonb not null check (jsonb_typeof(skills) = 'array'),   -- [{n,m}]
  published boolean not null default false,          -- اختبار قادم يظهر للطلاب
  unique (grade, legacy_id)
);
create table public.marks (
  test_id uuid not null references public.tests on delete cascade,
  student_id uuid not null references public.students on delete cascade,
  scores jsonb not null check (jsonb_typeof(scores) = 'array'),
  primary key (test_id, student_id)
);
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('p1','g6')),
  legacy_id text not null, date date not null,
  unique (grade, legacy_id)
);
create table public.attendance (
  session_id uuid not null references public.sessions on delete cascade,
  student_id uuid not null references public.students on delete cascade,
  present boolean not null,
  primary key (session_id, student_id)
);
create table public.homework (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('p1','g6')),
  title text not null check (btrim(title) <> ''), details text not null default '', due date not null
);
create table public.homework_status (
  homework_id uuid not null references public.homework on delete cascade,
  student_id uuid not null references public.students on delete cascade,
  done boolean not null default false,
  primary key (homework_id, student_id)
);
-- محتوى المدرس فقط: أسئلة وإجابات وتحضير وامتحانات ومنهج
create table public.teacher_docs (
  grade text not null check (grade in ('p1','g6')),
  kind text not null check (kind in ('exam','preps','papers','curriculum')),
  legacy_id text not null, pos int not null default 0, body jsonb not null,
  primary key (grade, kind, legacy_id)
);
create index on public.marks (student_id);
create index on public.attendance (student_id);
create index on public.homework_status (student_id);

-- دوال الصلاحيات (security definer لتفادي تكرار السياسات)، في مخطط غير مكشوف للـ API
create function app.is_teacher() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.teachers t where t.user_id = auth.uid()) $$;
-- null لو الحساب موقوف أو لسه بكلمة السر المؤقتة: ساعتها الطالب ما يقرأش أي بيانات
create function app.student_id() returns uuid language sql stable security definer set search_path = '' as
$$ select id from public.students where user_id = auth.uid() and active and not must_change_password $$;
create function app.student_grade() returns text language sql stable security definer set search_path = '' as
$$ select grade from public.students where id = app.student_id() $$;
create function app.has_mark(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.marks m where m.test_id = t and m.student_id = app.student_id()) $$;
create function app.attended(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.attendance a where a.session_id = s and a.student_id = app.student_id()) $$;
grant usage on schema app to authenticated, service_role;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;

-- RLS: المدرس كل شيء، الطالب قراءة صفوفه فقط، والمجهول لا شيء
do $$ declare t text; begin
  foreach t in array array['teachers','students','tests','marks','sessions','attendance','homework','homework_status','teacher_docs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    if t <> 'teachers' then
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy teacher_all on public.%I for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()))', t);
    end if;
  end loop;
end $$;
grant select on public.teachers to authenticated;          -- الإضافة للمدرسين من SQL Editor فقط
create policy self_read on public.teachers for select to authenticated using (user_id = (select auth.uid()));
create policy student_read on public.students for select to authenticated using (user_id = (select auth.uid()) and active);
create policy student_read on public.marks for select to authenticated using (student_id = (select app.student_id()));
create policy student_read on public.attendance for select to authenticated using (student_id = (select app.student_id()));
create policy student_read on public.homework_status for select to authenticated using (student_id = (select app.student_id()));
create policy student_read on public.homework for select to authenticated using (grade = (select app.student_grade()));
create policy student_read on public.tests for select to authenticated using (app.has_mark(id) or (published and grade = (select app.student_grade())));
create policy student_read on public.sessions for select to authenticated using (app.attended(id));
-- teacher_docs: لا سياسة للطالب إطلاقًا

-- تستدعيها دالة الحسابات للتأكد إن المتصل مدرس
create function public.is_teacher() returns boolean language sql stable set search_path = '' as $$ select app.is_teacher() $$;
revoke all on function public.is_teacher() from public, anon;
grant execute on function public.is_teacher() to authenticated;

-- بيانات بوابة الطالب (security invoker: تحترم RLS)
create function public.my_portal() returns jsonb language sql stable set search_path = '' as $$
 select jsonb_build_object(
  'profile', jsonb_build_object('name', s.name, 'code', s.code, 'grade', case s.grade when 'g6' then 'السادس الابتدائي' else 'الأول الإعدادي' end),
  'homework', coalesce((select jsonb_agg(jsonb_build_object('title', h.title, 'due', h.due, 'done', coalesce(hs.done,false)) order by h.due)
      from public.homework h left join public.homework_status hs on hs.homework_id = h.id and hs.student_id = s.id where h.grade = s.grade), '[]'),
  'exams', coalesce((select jsonb_agg(jsonb_build_object('title', t.name, 'date', t.date,
        'max', (select sum((k.v->>'m')::numeric) from jsonb_array_elements(t.skills) with ordinality k(v,i) where m.scores is null or m.scores->>(k.i::int-1) is not null),
        'score', (select sum((x.v)::numeric) from jsonb_array_elements_text(m.scores) x(v))) order by t.date)
      from public.tests t left join public.marks m on m.test_id = t.id and m.student_id = s.id), '[]'),
  'attendance', coalesce((select jsonb_agg(jsonb_build_object('date', se.date, 'present', a.present) order by se.date)
      from public.attendance a join public.sessions se on se.id = a.session_id where a.student_id = s.id), '[]'),
  'skills', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'pct', pct) order by name) from (
      select k.v->>'n' as name, round(100 * sum((m.scores->>(k.i::int-1))::numeric) / nullif(sum((k.v->>'m')::numeric),0)) as pct
      from public.marks m join public.tests t on t.id = m.test_id cross join jsonb_array_elements(t.skills) with ordinality k(v,i)
      where m.student_id = s.id and m.scores->>(k.i::int-1) is not null group by 1) q), '[]'))
 from public.students s where s.id = app.student_id() $$;

-- الترحيل: يقرأ ملف «كل البيانات JSON» من التطبيق. يضيف الناقص فقط ولا يعدّل ولا يحذف.
create function public.import_backup(p jsonb, dry_run boolean default true) returns jsonb language plpgsql set search_path = '' as $$
declare g text := coalesce(p->>'grade','p1'); r jsonb; kv record; tid uuid; sid uuid; n int; res jsonb;
  c_st int := 0; c_t int := 0; c_m int := 0; c_s int := 0; c_a int := 0; c_d int := 0; skipped int := 0; differ int := 0; k text;
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  if p->>'app' is distinct from 'MATH LAB' or p->>'space' is distinct from 'real' then raise exception 'يقبل نسخة MATH LAB من البيانات الحقيقية فقط'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p->'students','[]')) x where x->>'name' like '%(تجريبي)%') then raise exception 'الملف فيه بيانات تجريبية'; end if;
  begin
    for r in select * from jsonb_array_elements(coalesce(p->'students','[]')) loop
      insert into public.students (grade, legacy_id, name) values (g, r->>'id', r->>'name') on conflict (grade, legacy_id) do nothing;
      get diagnostics n = row_count; c_st := c_st + n;
      if n = 0 and exists (select 1 from public.students where grade=g and legacy_id=r->>'id' and name <> r->>'name') then differ := differ + 1; end if;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p->'tests','[]')) loop
      insert into public.tests (grade, legacy_id, name, date, skills, published) values (g, r->>'id', r->>'name', (r->>'date')::date, r->'skills', coalesce((r->>'published')::boolean,false)) on conflict (grade, legacy_id) do nothing;
      get diagnostics n = row_count; c_t := c_t + n;
      select id into tid from public.tests where grade=g and legacy_id=r->>'id';
      if (select skills from public.tests where id=tid) <> r->'skills' then
        raise exception 'توزيع درجات الاختبار «%» مختلف عن الموجود. تم إلغاء الترحيل كله.', r->>'name'; end if;
      for kv in select * from jsonb_each(coalesce(r->'marks','{}')) loop
        select id into sid from public.students where grade=g and legacy_id=kv.key;
        if sid is null then skipped := skipped + 1; continue; end if;
        insert into public.marks values (tid, sid, kv.value) on conflict do nothing;
        get diagnostics n = row_count; c_m := c_m + n;
        if n = 0 and (select scores from public.marks where test_id=tid and student_id=sid) <> kv.value then differ := differ + 1; end if;
      end loop;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p->'att','[]')) loop
      insert into public.sessions (grade, legacy_id, date) values (g, r->>'id', (r->>'date')::date) on conflict (grade, legacy_id) do nothing;
      get diagnostics n = row_count; c_s := c_s + n;
      select id into tid from public.sessions where grade=g and legacy_id=r->>'id';
      for kv in select * from jsonb_each_text(coalesce(r->'p','{}')) loop
        select id into sid from public.students where grade=g and legacy_id=kv.key;
        if sid is null then skipped := skipped + 1; continue; end if;
        insert into public.attendance values (tid, sid, kv.value::boolean) on conflict do nothing;
        get diagnostics n = row_count; c_a := c_a + n;
        if n = 0 and (select present from public.attendance where session_id=tid and student_id=sid) <> kv.value::boolean then differ := differ + 1; end if;
      end loop;
    end loop;
    -- من ملف تصدير الخادم فقط: أكواد وموافقات (تملأ الفارغ فقط) وواجبات
    for r in select * from jsonb_array_elements(coalesce(p->'accounts','[]')) loop
      update public.students set code = r->>'code', guardian_consent_at = (r->>'consent')::date, active = (r->>'active')::boolean
       where grade=g and legacy_id=r->>'id' and code is null;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p->'homework','[]')) loop
      insert into public.homework (id, grade, title, details, due) values ((r->>'id')::uuid, g, r->>'title', r->>'details', (r->>'due')::date) on conflict do nothing;
      for kv in select * from jsonb_each_text(coalesce(r->'status','{}')) loop
        select id into sid from public.students where grade=g and legacy_id=kv.key;
        if sid is not null then insert into public.homework_status values ((r->>'id')::uuid, sid, kv.value::boolean) on conflict do nothing; end if;
      end loop;
    end loop;
    foreach k in array array['exam','preps','papers','curriculum'] loop
      insert into public.teacher_docs (grade, kind, legacy_id, pos, body)
        select g, k, x.v->>'id', x.i, x.v from jsonb_array_elements(coalesce(p->k,'[]')) with ordinality x(v,i) on conflict do nothing;
      get diagnostics n = row_count; c_d := c_d + n;
    end loop;
    res := jsonb_build_object('dry_run', dry_run, 'students', c_st, 'tests', c_t, 'marks', c_m, 'sessions', c_s, 'attendance', c_a, 'docs', c_d,
                              'skipped_deleted_students', skipped, 'different_kept_server', differ);
    if dry_run then raise exception using errcode = 'MLDRY', message = 'dry run'; end if;
  exception when sqlstate 'MLDRY' then null;   -- التراجع عن كل الإضافات في التجربة
  end;
  return res;
end $$;

-- التصدير: نفس صيغة التطبيق (يُستورد في التطبيق أو في قاعدة جديدة). لا يحتوي كلمات سر.
create function public.export_backup(g text) returns jsonb language plpgsql stable set search_path = '' as $$
declare o jsonb;
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  o := jsonb_build_object('app','MATH LAB','year','2026/2027','grade',g,'space','real','exportedAt',now(),
   'students', coalesce((select jsonb_agg(jsonb_build_object('id',legacy_id,'name',name) order by legacy_id) from public.students where grade=g),'[]'),
   'tests', coalesce((select jsonb_agg(jsonb_build_object('id',t.legacy_id,'name',t.name,'date',t.date,'skills',t.skills,'published',t.published,'marks',
        coalesce((select jsonb_object_agg(s.legacy_id, m.scores) from public.marks m join public.students s on s.id=m.student_id where m.test_id=t.id),'{}')) order by t.date, t.legacy_id)
        from public.tests t where t.grade=g),'[]'),
   'att', coalesce((select jsonb_agg(jsonb_build_object('id',x.legacy_id,'date',x.date,'p',
        coalesce((select jsonb_object_agg(s.legacy_id, a.present) from public.attendance a join public.students s on s.id=a.student_id where a.session_id=x.id),'{}')) order by x.date)
        from public.sessions x where x.grade=g),'[]'),
   'accounts', coalesce((select jsonb_agg(jsonb_build_object('id',legacy_id,'code',code,'active',active,'consent',guardian_consent_at)) from public.students where grade=g and code is not null),'[]'),
   'homework', coalesce((select jsonb_agg(to_jsonb(h) || jsonb_build_object('status', coalesce((select jsonb_object_agg(s.legacy_id, hs.done) from public.homework_status hs join public.students s on s.id=hs.student_id where hs.homework_id=h.id),'{}'))) from public.homework h where h.grade=g),'[]'));
  return o || coalesce((select jsonb_object_agg(kind, items) from (select kind, jsonb_agg(body order by pos, legacy_id) items from public.teacher_docs where grade=g group by kind) d),'{}');
end $$;

revoke all on function public.my_portal(), public.import_backup(jsonb,boolean), public.export_backup(text) from public, anon;
grant execute on function public.my_portal(), public.import_backup(jsonb,boolean), public.export_backup(text) to authenticated;
commit;
