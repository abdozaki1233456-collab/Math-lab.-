// المتابعة الذكية بخادم وهمي (بيانات اختبار وهمية فقط). الاستخدام: node track.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=f=>fs.readFileSync(path.join(__dirname,'../../portal',f),'utf8'),sk=[{n:'النسبة',m:10},{n:'التناسب',m:10}];
const students=[{id:'s1',name:'وهمي ضعيف',grade:'p1',code:'C1',user_id:'u',active:true,legacy_id:'a',guardian_consent_at:'2026-12-01'},{id:'s2',name:'وهمي ممتاز',grade:'p1',code:null,user_id:null,active:true,legacy_id:'b',guardian_consent_at:'2026-12-01'},{id:'s3',name:'اختبار واحد',grade:'p1',code:null,user_id:null,active:true,legacy_id:'c',guardian_consent_at:'2026-12-01'}];
const tests=[1,2,3].map(i=>({id:'t'+i,grade:'p1',name:'اختبار '+i,date:'2026-12-0'+i,skills:sk})),
 marks=[['t1','s1',[9,7]],['t2','s1',[5,4]],['t3','s1',[3,2]],['t1','s2',[10,9]],['t2','s2',[9,9]],['t1','s3',[1,1]]].map(([test_id,student_id,scores])=>({test_id,student_id,scores}));
const DB={students,tests,marks,sessions:[1,2,3,4].map(i=>({id:'d'+i,date:'2026-12-1'+i})),attendance:[1,2,3,4].map(i=>({session_id:'d'+i,student_id:'s1',present:i<2})),
 homework:[{id:'h1',grade:'p1',title:'واجب أ',due:'2026-12-05'},{id:'h2',grade:'p1',title:'واجب ب',due:'2026-12-06'},{id:'h3',grade:'p1',title:'لم يعلّم بعد',due:'2026-12-07'}],
 homework_status:['h1','h2'].map(homework_id=>({homework_id,student_id:'s2',done:true})),quiz_attempts:[],study_plans:[],plan_notes:[],tests_pub:[]};
(async()=>{const b=await chromium.launch();let fail=0,noPlans=false;const posts=[],errs=[];
async function open(vp){const c=await b.newContext({viewport:vp||{width:360,height:740}});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:P('teacher.html')});if(!u.host.includes('supabase'))return r.abort();
  const t=u.pathname.split('/').pop(),m=r.request().method();if(t==='is_teacher')return r.fulfill({json:true});
  if(noPlans&&(t==='study_plans'))return r.fulfill({status:404,json:{code:'PGRST205'}});
  if(m==='POST'&&(t==='study_plans'||t==='plan_notes')){const row=r.request().postDataJSON();posts.push([t,row]);const x=t==='study_plans'?{...row,id:'p1',status:'open',created_at:'2026-12-02T10:00:00Z'}:row;DB[t].push(x);return r.fulfill({status:201,json:[x]})}
  if(t==='tests'&&u.search.includes('published'))return r.fulfill({json:[]});return r.fulfill({json:DB[t]||[]})});
 await c.addInitScript(()=>sessionStorage.setItem('mlportal_t','{"a":"x","r":"y","u":"z"}'));
 const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://app.test/');return{c,p}}
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
const text=p=>p.innerText('#main'),card=p=>p.locator('section.card',{hasText:'يحتاجون متابعة'}).innerText();
await test('K1 المتابعة: أسباب متعددة، ولا حكم من اختبار واحد',async()=>{const{c,p}=await open();await p.waitForSelector('text=يحتاجون متابعة (2)');const t=await card(p);
 assert(t.includes('وهمي ضعيف')&&t.includes('متوسطه 50%')&&t.includes('غاب 3')&&t.includes('2 واجبات')&&t.includes('تراجع من 80% إلى 35%'),t);assert(!t.includes('متوسطه 10%')&&!t.includes('وهمي ممتاز'));await c.close()});
await test('K2 المعايير قابلة للتعديل',async()=>{const{c,p}=await open();await p.waitForSelector('text=يحتاجون متابعة (2)');await p.click('[data-a=t_edit]');await p.fill('#ra','100');await p.fill('#rd','90');await p.click('#t_rules button');await p.waitForSelector('text=يحتاجون متابعة (3)');assert(!(await card(p)).includes('تراجع'));await c.close()});
await test('K3 ملف الطالب',async()=>{const{c,p}=await open();await p.waitForSelector('text=يحتاجون متابعة (2)');await p.click('[data-a=t_file][data-v=s1]');await p.waitForSelector('text=تحليل المهارات');const t=await text(p);
 for(const w of['50%','1/4','اتسلم','متأخر','تطور المستوى','خطة التحسن'])assert(t.includes(w),w);assert.strictEqual(await p.locator('svg circle').count(),3);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'تمرير أفقي');if(process.env.SHOT)await p.screenshot({path:process.env.SHOT,fullPage:true});await c.close()});
await test('K4 خطة تحسين: تتحفظ والملاحظة في جدول منفصل وتقيس التحسن',async()=>{const{c,p}=await open();await p.waitForSelector('text=يحتاجون متابعة (2)');await p.click('[data-a=t_file][data-v=s1]');await p.selectOption('#pl','l1-1');await p.fill('#pt','تمارين صفحة 5');await p.fill('#pd','2027-01-20');await p.fill('#pn','سرية');await p.click('#t_plan button');
 await p.waitForSelector('text=ملاحظاتك: سرية');const plan=posts.find(x=>x[0]==='study_plans')[1];assert.strictEqual(plan.skill,'التناسب');assert.strictEqual(plan.baseline,43);assert(!('note'in plan));assert((await text(p)).includes('لسه ما اتحققش'));await c.close()});
await test('K5 التقرير والطباعة',async()=>{const{c,p}=await open({width:1100,height:800});await p.waitForSelector('text=يحتاجون متابعة (2)');await p.click('[data-a=t_file][data-v=s1]');await p.click('[data-a=t_report]');await p.fill('#rc_t','يراجع التناسب');
 const t=await text(p);for(const w of['نقاط القوة','توصيات المدرس','متوسط آخر اختبارين'])assert(t.includes(w),w);assert(!t.includes('سرية'));await p.emulateMedia({media:'print'});assert(!(await p.isVisible('#rc_t'))&&!(await p.isVisible('header'))&&await p.isVisible('#rc_p'));
 await p.pdf({path:process.env.PDF||'/tmp/report.pdf',format:'A4'});await c.close()});
await test('K6 قبل تشغيل ملف الخطط: باقي الملف يعمل',async()=>{noPlans=true;const{c,p}=await open();await p.waitForSelector('text=يحتاجون متابعة (2)');await p.click('[data-a=t_file][data-v=s1]');await p.waitForSelector('text=004_plans.sql');noPlans=false;await c.close()});
await test('K7 الطالب يشوف خطته',async()=>{const c=await b.newContext();await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:P('student.html')});if(!u.host.includes('supabase'))return r.abort();const t=u.pathname.split('/').pop();
  r.fulfill({json:t==='my_portal'?{profile:{name:'وهمي',code:'C1',grade:'الأول الإعدادي'},homework:[],exams:[],attendance:[],skills:[]}:t==='quiz_portal'?{'l1-1':{n:5,tries:[]}}:t==='my_challenges'||t==='my_xp'?null:[{skill:'التناسب',lesson:'l1-1',lesson_title:'1-1 التناسب',task:'تمارين',target:75,due:'2027-01-20'}]})});
 await c.addInitScript(()=>localStorage.setItem('mlportal_s','{"a":"x","r":"y","u":"z"}'));const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://app.test/');await p.waitForSelector('text=خطة المتابعة');await p.click('[data-v="q-l1-1"]');await c.close()});
await test('K9 النسخة الاحتياطية فيها الخطط والملاحظات',async()=>{const{c,p}=await open();await p.waitForSelector('[data-a=backup]');const[d]=await Promise.all([p.waitForEvent('download'),p.click('[data-a=backup]')]);
 const j=JSON.parse(fs.readFileSync(await d.path(),'utf8'));assert.strictEqual(j.studyPlans[0].skill,'التناسب');assert.strictEqual(j.planNotes[0].note,'سرية');await c.close()});
await test('K8 لا أخطاء في الصفحة',async()=>assert.deepStrictEqual(errs,[]));
await b.close();process.exit(fail)})();
