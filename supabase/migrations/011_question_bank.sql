-- ENG MATH: بنك الأسئلة (للمدرس فقط). إضافة جدول جديد ودالة استيراد، ولا يلمس أي بيانات موجودة. آمن لإعادة التشغيل.
begin;
create table if not exists public.question_bank (
  id text primary key check (char_length(btrim(id)) between 1 and 100),
  grade text not null check (btrim(grade) <> ''),      -- اسم الصف كما هو: يقبل كل الصفوف
  term text not null check (btrim(term) <> ''),
  unit text not null check (btrim(unit) <> ''),
  lesson text not null check (btrim(lesson) <> ''),
  content_type text not null default 'worked_question',
  question_type text not null,
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  question_text text not null check (btrim(question_text) <> ''),
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  correct_answer text not null check (btrim(correct_answer) <> ''),
  solution_steps jsonb not null default '[]' check (jsonb_typeof(solution_steps) = 'array'),
  skill_tags jsonb not null default '[]' check (jsonb_typeof(skill_tags) = 'array'),
  source jsonb not null default '{}' check (jsonb_typeof(source) = 'object'),
  review_status text not null default 'needs_review',
  created_at timestamptz not null default now(),
  -- بصمة السؤال: بدون تشكيل ومسافات، والأرقام العربية = الإنجليزية
  qkey text generated always as (md5(regexp_replace(translate(question_text || options::text, '٠١٢٣٤٥٦٧٨٩ًٌٍَُِّْـ', '0123456789'), '\s+', '', 'g'))) stored,
  unique (grade, qkey)
);
alter table public.question_bank enable row level security;
revoke all on public.question_bank from anon, authenticated;
grant select, insert, update, delete on public.question_bank to authenticated, service_role;
drop policy if exists teacher_all on public.question_bank;
create policy teacher_all on public.question_bank for all to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));

-- الاستيراد دفعة واحدة: المكرر (نفس المعرف أو نفس السؤال في نفس الصف) يتساب زي ما هو. صلاحيات المستدعي (RLS) سارية.
create or replace function public.qb_import(items jsonb) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  if not app.is_teacher() then raise exception 'teacher only'; end if;
  insert into public.question_bank (id, grade, term, unit, lesson, content_type, question_type, difficulty, question_text, options, correct_answer, solution_steps, skill_tags, source, review_status)
  select btrim(x.id), btrim(x.grade), btrim(x.term), btrim(x.unit), btrim(x.lesson), coalesce(x.content_type, 'worked_question'), x.question_type, x.difficulty, x.question_text,
    coalesce(x.options, '[]'), x.correct_answer, coalesce(x.solution_steps, '[]'), coalesce(x.skill_tags, '[]'), coalesce(x.source, '{}'), coalesce(x.review_status, 'needs_review')
  from jsonb_populate_recordset(null::public.question_bank, items) x
  on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('added', n, 'skipped', jsonb_array_length(items) - n);
end $$;
revoke all on function public.qb_import(jsonb) from public, anon;
grant execute on function public.qb_import(jsonb) to authenticated;
commit;
