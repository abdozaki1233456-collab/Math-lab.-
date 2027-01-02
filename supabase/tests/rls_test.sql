\set ON_ERROR_STOP on
\set T '00000000-0000-0000-0000-00000000000t'
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,4) i;  -- 1 مدرس، 2 و3 طلاب، 4 غريب
insert into public.teachers values ('00000000-0000-0000-0000-000000000001');
create table results(name text, ok boolean);
grant insert, select on results to anon, authenticated;
create function pg_temp.backup() returns jsonb language sql as $$ select '{"app":"MATH LAB","grade":"p1","space":"real",
 "students":[{"id":"s1","name":"أ"},{"id":"s2","name":"ب"}],
 "tests":[{"id":"t1","name":"ا1","date":"2026-12-01","skills":[{"n":"م","m":10},{"n":"ح","m":10}],"marks":{"s1":[9,null],"s2":[4,6],"gone":[1,1]}}],
 "att":[{"id":"a1","date":"2026-12-20","p":{"s1":true,"s2":false}}],
 "exam":[{"id":"q1","q":"سر","ans":1}],"curriculum":[{"id":"l1","title":"د"}]}'::jsonb $$;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into results select 'M1 التجربة لا تكتب شيئًا', (public.import_backup(pg_temp.backup())->>'students')='2' and (select count(*) from public.students)=0;
insert into results select 'M2 الترحيل الفعلي بالأعداد الصحيحة', r->>'students'='2' and r->>'marks'='2' and r->>'attendance'='2' and r->>'skipped_deleted_students'='1' from public.import_backup(pg_temp.backup(), false) r;
update public.students set name='معدل' where legacy_id='s1';
insert into results select 'M3 إعادة الترحيل لا تكرر ولا تستبدل', r->>'students'='0' and r->>'marks'='0' and r->>'different_kept_server'='1' and (select name from public.students where legacy_id='s1')='معدل' from public.import_backup(pg_temp.backup(), false) r;
insert into results select 'M4 التصدير بنفس الصيغة وبنفس الدرجات', e->'tests'->0->'marks' = '{"s1":[9,null],"s2":[4,6]}' and e->'att'->0->'p' = '{"s1":true,"s2":false}' and e->'exam' = (pg_temp.backup())->'exam' from public.export_backup('p1') e;
update public.students set user_id='00000000-0000-0000-0000-000000000002', code='C1', guardian_consent_at='2026-12-30', must_change_password=false where legacy_id='s1';
update public.students set user_id='00000000-0000-0000-0000-000000000003', code='C2', guardian_consent_at='2026-12-30' where legacy_id='s2';
insert into public.homework(grade,title,due) values ('p1','واجب','2027-01-03'),('g6','صف تاني','2027-01-03');
insert into public.tests(grade,legacy_id,name,date,skills,published) values ('p1','t2','قادم','2027-01-06','[{"n":"م","m":20}]',true),('p1','t3','مخفي','2027-01-09','[{"n":"م","m":20}]',false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'R1 الطالب يرى صفه فقط', (select count(*) from public.students)=1 and (select count(*) from public.marks)=1 and (select count(*) from public.attendance)=1;
insert into results select 'R2 لا يرى محتوى المدرس ولا الاختبار المخفي ولا صفًا آخر', (select count(*) from public.teacher_docs)=0 and (select count(*) from public.tests)=2 and (select count(*) from public.homework)=1 and (select count(*) from public.teachers)=0;
insert into results select 'R3 بوابة الطالب: درجاته فقط', p->'profile'->>'code'='C1' and jsonb_array_length(p->'exams')=2 and p->'exams'->0->>'score'='9' and p->'exams'->0->>'max'='10' and p::text not like '%مخفي%' from public.my_portal() p;
do $$ declare n int; m int; begin
  update public.marks set scores='[10,10]'; get diagnostics n = row_count;
  update public.students set must_change_password=false, name='x'; get diagnostics m = row_count;
  delete from public.attendance; 
  insert into results values ('R4 الطالب لا يعدّل ولا يحذف', n=0 and m=0 and (select count(*) from public.attendance)=1);
  begin insert into public.teachers values (auth.uid()); insert into results values ('R5 لا يرقّي نفسه لمدرس', false);
  exception when insufficient_privilege then insert into results values ('R5 لا يرقّي نفسه لمدرس', true); end;
  begin perform public.export_backup('p1'); insert into results values ('R6 لا تصدير ولا استيراد للطالب', false);
  exception when raise_exception then
    begin perform public.import_backup('{}'); insert into results values ('R6 لا تصدير ولا استيراد للطالب', false);
    exception when raise_exception then insert into results values ('R6 لا تصدير ولا استيراد للطالب', true); end; end;
  begin insert into public.homework(grade,title,due) values ('p1','x',current_date); insert into results values ('R7 لا يضيف بيانات', false);
  exception when insufficient_privilege then insert into results values ('R7 لا يضيف بيانات', true); end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'R8 كلمة سر مؤقتة: لا بيانات قبل تغييرها', (select count(*) from public.marks)=0 and (select count(*) from public.homework)=0 and (select count(*) from public.tests)=0 and public.my_portal() is null and (select count(*) from public.students)=1;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
insert into results select 'R9 مستخدم غير مربوط: لا شيء', (select count(*) from public.students)+(select count(*) from public.marks)+(select count(*) from public.tests)+(select count(*) from public.homework)+(select count(*) from public.teacher_docs)=0;
reset role; set role anon;
do $$ begin perform 1 from public.students; insert into results values ('R10 المجهول ممنوع', false);
exception when insufficient_privilege then insert into results values ('R10 المجهول ممنوع', true); end $$;
reset role;
update public.students set active=false where legacy_id='s1';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'R11 الحساب الموقوف لا يرى شيئًا', (select count(*) from public.students)+(select count(*) from public.marks)=0;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
create temp table bk as select public.export_backup('p1') e;
delete from public.students; delete from public.tests; delete from public.sessions; delete from public.homework; delete from public.teacher_docs;
select public.import_backup(e, false) is not null from bk \g /dev/null
insert into results select 'B1 نسخة ثم استعادة على قاعدة فاضية تطابق الأصل', (public.export_backup('p1') - 'exportedAt') = (bk.e - 'exportedAt') and jsonb_array_length(bk.e->'homework')=1 and jsonb_array_length(bk.e->'accounts')=2 from bk;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
create function pg_temp.ph(m jsonb, present boolean) returns jsonb language sql as $$ select jsonb_build_object('grade','p1',
 'students', '[{"id":"n1","name":"جديد"}]'::jsonb, 'tests', jsonb_build_array(jsonb_build_object('id','nt','name','ا','date','2026-12-01','skills','[{"n":"م","m":10}]'::jsonb,'marks',m)),
 'att', jsonb_build_array(jsonb_build_object('id','na','date','2026-12-20','p',jsonb_build_object('n1',present,'s2',true)))) $$;
insert into results select 'Y1 المعاينة لا تكتب', (public.sync_from_app(pg_temp.ph('{"n1":[5],"s2":[9]}',true))->>'students_new')='1' and not exists(select 1 from public.students where legacy_id='n1');
insert into results select 'Y2 يرفع المختارين فقط', r->>'marks'='1' and r->>'attendance'='1' from public.sync_from_app(pg_temp.ph('{"n1":[5],"s2":[9]}',true), false) r;
create temp table y3 as select public.sync_from_app(pg_temp.ph('{"n1":[8]}',false), false) r;
insert into results select 'Y3 التعديل على الهاتف يصل للخادم', r->>'marks'='1' and r->>'attendance'='1' and r->>'students_new'='0'
  and (select scores from public.marks m join public.tests t on t.id=m.test_id where t.legacy_id='nt')='[8]' from y3;
insert into results select 'Y4 لا تغيير = صفر، ودرجة ممسوحة تتشال لطالبها فقط', a->>'marks'='0' and a->>'removed'='0' and b->>'removed'='1' and (select count(*) from public.students where legacy_id in ('s1','s2','n1'))=3
  from (select public.sync_from_app(pg_temp.ph('{"n1":[8]}',false), false) a) x, lateral (select public.sync_from_app(pg_temp.ph('{}',false), false) b where x.a is not null) y;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin perform public.sync_from_app('{"grade":"p1"}'); insert into results values ('Y5 الطالب لا يزامن', false);
exception when raise_exception then insert into results values ('Y5 الطالب لا يزامن', true); end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.students(grade,legacy_id,name,code,user_id,guardian_consent_at,must_change_password) values ('p1','z1','ز','Z1','00000000-0000-0000-0000-000000000002','2026-12-30',false),('p1','z2','ز2','Z2','00000000-0000-0000-0000-000000000003','2026-12-30',true);
insert into public.quiz_questions values ('p1','l1-1',1,'س1','["أ","ب"]',1),('p1','l1-1',2,'س2','["أ","ب"]',0),('g6','l1-1',1,'سادسة','["أ","ب"]',0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'Z1 الطالب لا يقرأ جدول الأسئلة', (select count(*) from public.quiz_questions)=0;
insert into results select 'Z2 الأسئلة بلا إجابات ولصفه فقط', j->>'left'='3' and jsonb_array_length(j->'questions')=2 and j::text not like '%answer%' and j::text not like '%سادسة%' from public.quiz_get('l1-1') j;
insert into results select 'Z3 التصحيح في الخادم', r->>'score'='2' and r->>'left'='2' from public.quiz_submit('l1-1','[1,0]') r;
insert into results select 'Z4 محاولة ثانية', r->>'score'='0' from public.quiz_submit('l1-1','[0,1]') r;
insert into results select 'Z5 ثالثة', r->>'left'='0' from public.quiz_submit('l1-1','[1,1]') r;
do $$ begin perform public.quiz_submit('l1-1','[1,0]'); insert into results values ('Z6 لا محاولة رابعة', false);
exception when raise_exception then insert into results values ('Z6 لا محاولة رابعة', true); end $$;
do $$ begin insert into public.quiz_attempts(student_id,lesson,score,total,answers) select id,'l1-1',9,9,'[]' from public.students; insert into results values ('Z7 لا كتابة محاولة مباشرة', false);
exception when insufficient_privilege then insert into results values ('Z7 لا كتابة محاولة مباشرة', true); end $$;
insert into results select 'Z8 البوابة والمراجعة بعد انتهاء المحاولات', p->'l1-1'->>'n'='2' and jsonb_array_length(p->'l1-1'->'tries')=3 and public.quiz_get('l1-1')::text like '%answer%' from public.quiz_portal() p;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'Z9 كلمة مؤقتة: لا أسئلة', public.quiz_portal() is null and (select count(*) from public.quiz_attempts)=0;
do $$ begin perform public.quiz_get('l1-1'); insert into results values ('Z10 لا فتح اختبار', false);
exception when raise_exception then insert into results values ('Z10 لا فتح اختبار', true); end $$;
reset role;
-- خطط التحسن: المدرس يكتب، الطالب يقرأ خطته فقط ولا يرى الملاحظات
insert into public.study_plans(student_id,skill,target,due) select id,'م',80,'2027-01-20' from public.students where code in ('Z1','Z2');
insert into public.plan_notes select id,'سرية' from public.study_plans;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'P1 الطالب يرى خطته فقط', (select count(*) from public.study_plans)=1;
insert into results select 'P2 لا يرى ملاحظات المدرس', (select count(*) from public.plan_notes)=0;
do $$ declare n int; begin update public.study_plans set status='done'; get diagnostics n = row_count; delete from public.study_plans; insert into results values ('P3 لا يعدّل ولا يمسح', n=0); end $$;
do $$ begin insert into public.study_plans(student_id,skill,target,due) select id,'x',1,current_date from public.students; insert into results values ('P4 لا يضيف خطة', false);
exception when insufficient_privilege then insert into results values ('P4 لا يضيف خطة', true); end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'P5 كلمة مؤقتة: لا خطط', (select count(*) from public.study_plans)=0;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into results select 'P6 المدرس يرى الكل وما اتمسحش حاجة', (select count(*) from public.study_plans)=2 and (select count(*) from public.plan_notes)=2;
reset role;
-- XP: بيانات خاصة بالاختبار (الاختبارات السابقة مسحت البيانات)
reset role;
delete from public.students; delete from public.tests; delete from public.sessions; delete from public.homework;
insert into public.students(grade,legacy_id,name,code,user_id,guardian_consent_at,must_change_password) values
 ('p1','s1','أ','X1','00000000-0000-0000-0000-000000000002','2026-12-30',false),('p1','s2','ب','X2','00000000-0000-0000-0000-000000000003','2026-12-30',true);
insert into public.tests(grade,legacy_id,name,date,skills) values ('p1','t1','ا1','2026-12-01','[{"n":"م","m":10},{"n":"ح","m":10}]');
insert into public.marks select t.id,s.id,'[9,null]' from public.tests t, public.students s where s.legacy_id='s1';
insert into public.sessions(grade,legacy_id,date) values ('p1','a1','2026-12-20');
insert into public.attendance select x.id,s.id,true from public.sessions x, public.students s where s.legacy_id='s1';
insert into public.homework(grade,title,due) values ('p1','واجب','2027-01-03');
-- XP: الطالب 2 (s1): اختبار t1 بدرجة 9/10، حضور حصة؛ بدون دروس أو واجبات بعد
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'X1 النقاط من الأنشطة الحقيقية', x->>'total'='50' and x->'items'->'test'->>'points'='15' and x->'items'->'high'->>'points'='25' and x->'items'->'attendance'->>'points'='10' from public.my_xp() x;
do $$ declare n int; begin
  begin update public.xp_rules set value=1000; get diagnostics n = row_count; exception when insufficient_privilege then n:=0; end;
  insert into results values ('X2 الطالب لا يغيّر القواعد', n=0 and (select value from public.xp_rules where key='test')=15);
  begin insert into public.xp_rules values ('test',999) on conflict (key) do update set value=999; insert into results values ('X3 الطالب لا يضيف قاعدة', false);
  exception when insufficient_privilege then insert into results values ('X3 الطالب لا يضيف قاعدة', true); end;
  begin perform public.xp_all(); insert into results values ('X4 لا يرى نقاط غيره', false);
  exception when raise_exception then insert into results values ('X4 لا يرى نقاط غيره', true); end;
  begin perform app.xp(auth.uid()); insert into results values ('X5 دالة الحساب الداخلية مقفولة', false);
  exception when insufficient_privilege then insert into results values ('X5 دالة الحساب الداخلية مقفولة', true); end;
  begin insert into public.quiz_attempts(student_id,lesson,score,total,answers) select id,'l1-1',5,5,'[]' from public.students where user_id=auth.uid(); insert into results values ('X6 لا يكتب محاولة بنفسه', false);
  exception when insufficient_privilege then insert into results values ('X6 لا يكتب محاولة بنفسه', true); end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'X7 كلمة مؤقتة: لا نقاط', public.my_xp() is null;
reset role;
-- محاولتان ناجحتان لنفس الدرس + واجب متسلم
insert into public.quiz_attempts(student_id,lesson,score,total,answers) select id,'l1-1',s,5,'[]' from public.students, unnest(array[3,4]) s where legacy_id='s1';
insert into public.homework_status select h.id, s.id, true from public.homework h, public.students s where h.grade='p1' and s.legacy_id='s1' on conflict (homework_id,student_id) do update set done=true;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'X8 الدرس يتحسب مرة واحدة والواجب يضاف', x->>'total'='80' and x->'items'->'lesson'->>'n'='1' and x->'items'->'homework'->>'n'='1' from public.my_xp() x;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
update public.xp_rules set value=0 where key='attendance';
insert into results select 'X9 المدرس يتحكم ويرى الكل', (select count(*) from jsonb_object_keys(a))=2 and a->(select id::text from public.students where legacy_id='s1')->>'total'='70' from public.xp_all() a;
do $$ begin begin update public.xp_rules set value=0 where key='high_pct'; insert into results values ('X10 قيمة غير منطقية مرفوضة', false); exception when check_violation then insert into results values ('X10 قيمة غير منطقية مرفوضة', true); end; end $$;
reset role;
-- الشارات: s1 عنده اختبار واحد (90%)، حضور يوم، واجب واحد متسلم، درس l1-1 بـ80%
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'B1 شارة أول اختبار فقط متحققة', b->'first_test'->>'have'='1' and b->'xp100'->>'have'='70' and b->'diligent'->>'have'='1' and b->'champion'->>'have'='1' and b->'week'->>'have'='1' and b->'unit'->>'have'='0' from (select public.my_xp()->'badges' b) z;
do $$ begin begin perform app.badges(auth.uid()); insert into results values ('B2 دالة الشارات الداخلية مقفولة', false);
  exception when insufficient_privilege then insert into results values ('B2 دالة الشارات الداخلية مقفولة', true); end; end $$;
reset role;
delete from public.quiz_questions;
insert into public.quiz_questions(grade,lesson,pos,q,options,answer) values ('p1','l1-1',1,'س','["أ","ب"]',0),('p1','l1-2',1,'س','["أ","ب"]',0),('p1','l2-1',1,'س','["أ","ب"]',0);
insert into public.quiz_attempts(student_id,lesson,score,total,answers,created_at) select id,'l1-1',5,5,'[]',timestamptz '2026-11-01 12:00+02' from public.students where legacy_id='s1';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'B3 وحدة ناقصة درس: لا شارة', public.my_xp()->'badges'->'unit'->>'have'='0';
reset role;
insert into public.quiz_attempts(student_id,lesson,score,total,answers,created_at) select id,'l1-2',5,5,'[]',timestamptz '2026-11-01 12:00+02' + (g||' days')::interval from public.students, generate_series(1,4) g where legacy_id='s1';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'B4 الوحدة كاملة و5 أيام في أسبوع', b->'unit'->>'have'='1' and b->'week'->>'have'='5' from (select public.my_xp()->'badges' b) z;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into results select 'B5 المدرس يرى شارات الكل', (select count(*) from jsonb_each(public.xp_all()) e where e.value ? 'badges')=2;
reset role;
-- التحديات
reset role; delete from public.quiz_attempts;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.challenges(id,grade,level,q,options,answer,ends) values
 ('10000000-0000-0000-0000-000000000001','p1',2,'س','["أ","ب"]',1,now()+interval '1 day'),
 ('10000000-0000-0000-0000-000000000002','g6',1,'صف تاني','["أ","ب"]',0,now()+interval '1 day');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
create temp table before_ch as select (public.my_xp()->>'total')::int t;
insert into results select 'C1 يرى تحدي صفه بدون الإجابة', jsonb_array_length(c)=1 and not (c->0) ? 'answer' and (select count(*) from public.challenges)=0 from public.my_challenges() c;
select public.challenge_submit('10000000-0000-0000-0000-000000000001',1);
insert into results select 'C2 لا نقاط ولا نتيجة قبل الانتهاء', (public.my_xp()->>'total')::int=(select t from before_ch) and not (public.my_challenges()->0) ? 'answer';
do $$ begin
  begin perform public.challenge_submit('10000000-0000-0000-0000-000000000001',0); insert into results values ('C3 محاولة واحدة', false);
  exception when unique_violation then insert into results values ('C3 محاولة واحدة', true); end;
  begin perform public.challenge_submit('10000000-0000-0000-0000-000000000002',0); insert into results values ('C4 لا يحل تحدي صف آخر', false);
  exception when raise_exception then insert into results values ('C4 لا يحل تحدي صف آخر', true); end;
  begin insert into public.challenge_attempts select '10000000-0000-0000-0000-000000000002', id, 0 from public.students limit 1; insert into results values ('C5 لا يكتب محاولة مباشرة', false);
  exception when insufficient_privilege then insert into results values ('C5 لا يكتب محاولة مباشرة', true); end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
update public.challenges set ends=now()-interval '1 second' where id='10000000-0000-0000-0000-000000000001';
do $$ begin begin delete from public.challenges where id='10000000-0000-0000-0000-000000000001'; insert into results values ('C6 تحدي اتحل لا يُمسح', false);
exception when foreign_key_violation then insert into results values ('C6 تحدي اتحل لا يُمسح', true); end; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'C7 بعد الانتهاء: 20 نقطة مرة واحدة والإجابة تظهر', (x->>'total')::int=(select t from before_ch)+20 and x->'items'->'challenge'->>'n'='1' and public.my_challenges()->0->>'answer'='1' and x ? 'badges' from public.my_xp() x;
do $$ begin begin perform public.challenge_submit('10000000-0000-0000-0000-000000000001',1); insert into results values ('C8 لا إرسال بعد الانتهاء', false);
exception when raise_exception then insert into results values ('C8 لا إرسال بعد الانتهاء', true); end; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'C9 كلمة مؤقتة: لا تحديات', public.my_challenges() is null;
reset role;
-- المتصدرين
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'L1 مقفولة افتراضيًا: لا شيء للطالب', public.leaderboard() is null and (select count(*) from public.board_settings)=0;
do $$ begin begin insert into public.board_settings values ('p1',true,'all') on conflict (grade) do update set enabled=true; insert into results values ('L2 الطالب لا يفعّلها', false);
exception when insufficient_privilege then insert into results values ('L2 الطالب لا يفعّلها', true); end; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into results select 'L3 المدرس يعاين قبل التفعيل', public.leaderboard('p1') ? 'top';
update public.board_settings set enabled=true, period='all' where grade='p1';
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'L4 أول 3 بحد أقصى واسم أول فقط وبدون معرفات', jsonb_array_length(b->'top') between 1 and 3 and (select bool_and(position(' ' in e->>'name')=0 and not e ? 'id') from jsonb_array_elements(b->'top') e) and b->'mine'->>'points'=public.my_xp()->>'total' from public.leaderboard() b;
insert into results select 'L5 الطالب لا يختار صفًا آخر', public.leaderboard('g6')=public.leaderboard();
reset role;
create temp table all_pts as select (app.xp(id)->>'total')::int t, app.xp_since(id, date '2000-01-01') s from public.students;
insert into results select 'L6 حساب الفترة يطابق المجموع الكلي', bool_and(t=s) and sum(t)>0 from all_pts;
insert into results select 'L7 فترة مستقبلية = صفر', bool_and(app.xp_since(id, current_date+30)=0) from public.students;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into results select 'L8 كلمة مؤقتة: لا لوحة', public.leaderboard() is null;
reset role;
-- المراجعة الذكية
reset role; delete from public.quiz_attempts;
insert into public.revision_questions values ('p1','l1-1','practice',1,'ت','["أ","ب"]',0),('p1','l1-1','check',1,'س1','["أ","ب"]',1),('p1','l1-1','check',2,'س2','["أ","ب"]',0);
insert into public.quiz_attempts(student_id,lesson,score,total,answers) select id,'l1-1',2,5,'[]' from public.students where legacy_id='s1';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
create temp table before_rv as select (public.my_xp()->>'total')::int t, (select count(*) from public.quiz_attempts) q;
insert into results select 'R1 الدرس الضعيف يظهر', l->0->>'lesson'='l1-1' and l->0->>'before'='40' and (l->0->>'ready')::boolean from public.revision_list() l;
insert into results select 'R2 إجابات الاختبار القصير مخفية والجداول مقفولة', d->'practice'->0 ? 'answer' and not (d->'check'->0) ? 'answer' and (select count(*) from public.revision_questions)=0 from public.revision_get('l1-1') d;
select public.revision_submit('l1-1','[0,1]');
insert into results select 'R3 رسوب: لا نقاط', (public.my_xp()->>'total')::int=t from before_rv;
insert into results select 'R4 نجاح: قبل وبعد', r->>'before'='40' and r->>'after'='100' from public.revision_submit('l1-1','[1,0]') r;
select public.revision_submit('l1-1','[1,0]');
insert into results select 'R5 15 نقطة مرة واحدة والاختبارات لم تتغير', (public.my_xp()->>'total')::int=t+15 and (select count(*) from public.quiz_attempts)=q and public.my_xp() ? 'badges' from before_rv;
do $$ begin
  begin perform public.revision_submit('l1-1','[1,0]'); insert into results values ('R6 3 محاولات في اليوم', false);
  exception when raise_exception then insert into results values ('R6 3 محاولات في اليوم', true); end;
  begin perform public.revision_submit('l1-2','[1]'); insert into results values ('R7 لا مراجعة بدون ضعف', false);
  exception when raise_exception then insert into results values ('R7 لا مراجعة بدون ضعف', true); end;
  begin insert into public.revision_attempts(student_id,lesson,score,total) select id,'l1-1',1,1 from public.students limit 1; insert into results values ('R8 لا يكتب مباشرة', false);
  exception when insufficient_privilege then insert into results values ('R8 لا يكتب مباشرة', true); end;
end $$;
reset role;
insert into results select 'R9 المتصدرين يحسبها', app.xp_since(id, date '2000-01-01') >= 15 and (app.xp(id)->'items'->'revision'->>'points')='15' from public.students where legacy_id='s1';
-- التحديات الذكية
reset role; update public.xp_rules set value=20 where key='ch_mid';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.challenges(id,grade,level,q,options,answer,ends,title,category,lesson,explanation,reward,instant,active) values
 ('10000000-0000-0000-0000-000000000003','p1',2,'س','["أ","ب"]',1,now()+interval '1 day','ع','ratio','l1-1','شرح',50,true,true),
 ('10000000-0000-0000-0000-000000000004','p1',1,'س','["أ","ب"]',1,now()+interval '1 day','ع2','mental','u1',null,null,true,false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
create temp table before_sc as select (public.my_xp()->>'total')::int t;
insert into results select 'S1 قبل الحل: لا إجابة ولا شرح، والمتوقف مخفي', not j ? 'answer' and not j ? 'explanation' and j->>'reward'='50' and c::text not like '%000000000004%'
 from public.my_challenges() c, lateral (select e j from jsonb_array_elements(c) e where e->>'id' like '%0003') z;
do $$ begin begin perform public.challenge_submit('10000000-0000-0000-0000-000000000004',1); insert into results values ('S2 لا حل لتحدي متوقف', false);
exception when raise_exception then insert into results values ('S2 لا حل لتحدي متوقف', true); end; end $$;
select public.challenge_submit('10000000-0000-0000-0000-000000000003',1);
insert into results select 'S3 فوري: الشرح يظهر والمكافأة المحددة تتحسب', (public.my_xp()->>'total')::int=(select t from before_sc)+50 and j->>'answer'='1' and j->>'explanation'='شرح' and (j->>'open')::boolean
 from (select e j from jsonb_array_elements(public.my_challenges()) e where e->>'id' like '%0003') z;
do $$ begin begin perform public.challenge_submit('10000000-0000-0000-0000-000000000003',1); insert into results values ('S4 لا إعادة محاولة', false);
exception when unique_violation then insert into results values ('S4 لا إعادة محاولة', true); end; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
update public.challenges set ends=now()-interval '1 second', active=false where id='10000000-0000-0000-0000-000000000003';
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'S5 بعد الانتهاء والإيقاف: في السجل والنقاط مرة واحدة', (public.my_xp()->>'total')::int=t+50 and public.my_challenges()::text like '%000000000003%' from before_sc;
reset role;
insert into results select 'S6 المتصدرين يحسب المكافأة', app.xp_since(id,(now() at time zone 'Africa/Cairo')::date) >= 50 from public.students where legacy_id='s1';
-- بنك الأسئلة (بيانات وهمية)
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
create temp table qbj(j jsonb);
insert into qbj values ('[{"id":"T1","grade":"الثالث الثانوي","term":"ت","unit":"و","lesson":"د","question_type":"short_answer","difficulty":"easy","question_text":"كم ٢ + ٢ ؟","correct_answer":"٤"},
 {"id":"T2","grade":"الثالث الثانوي","term":"ت","unit":"و","lesson":"د","question_type":"short_answer","difficulty":"easy","question_text":"كم 2+2؟","correct_answer":"4"}]');
insert into results select 'Q1 استيراد وتكرار بالأرقام والمسافات', r->>'added'='1' and r->>'skipped'='1' from (select public.qb_import(j) r from qbj) z;
insert into results select 'Q2 إعادة الاستيراد لا تضيف', public.qb_import(j)->>'added'='0' from qbj;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into results select 'Q3 الطالب لا يرى البنك', (select count(*) from public.question_bank)=0;
do $$ begin begin perform public.qb_import('[]'); insert into results values ('Q4 الطالب لا يستورد', false);
exception when raise_exception then insert into results values ('Q4 الطالب لا يستورد', true); end; end $$;
reset role;
select case when ok then 'PASS ' else 'FAIL ' end || name from results;
select count(*) filter (where ok) || '/' || count(*) from results;
