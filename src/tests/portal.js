// اختبار صفحتي portal/ بخادم Supabase وهمي (لا يتصل بالإنترنت)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const D=path.join(__dirname,'..','..','portal');
const P={profile:{name:'<img src=x onerror=window.x=1>',code:'MLAB2',grade:'الأول الإعدادي'},homework:[{title:'واجب',due:'2027-01-03',done:false}],exams:[],attendance:[],skills:[]};
(async()=>{const b=await chromium.launch(),res=[];
async function open(file){const c=await b.newContext({viewport:{width:360,height:740}}),p=await c.newPage(),errs=[],log=[],db={tries:[],hw:[],st:{},tests:[],must:true,pw:'temp12345',students:[{id:'u',grade:'p1',name:'وهمي',code:null,user_id:null,active:true}]};p.setDefaultTimeout(3000);p.on('pageerror',e=>errs.push(e.message));
 await c.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),j=(d,s)=>r.fulfill({status:s||200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(d)});
  if(u.host==='pv.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:fs.readFileSync(path.join(D,file),'utf8')});
  if(!u.host.endsWith('supabase.co'))return r.abort();if(q.method()==='OPTIONS')return j({});
  const body=q.postDataJSON?q.postDataJSON():null,x=u.pathname;log.push([q.method(),x,body,q.headers()]);
  if(x==='/auth/v1/token')return body.password===db.pw?j({access_token:'a',refresh_token:'r',user:{id:'u1'}}):j({error_code:'invalid_credentials'},400);
  if(x==='/auth/v1/logout')return j({});
  if(x.endsWith('/my_portal'))return j(db.must?null:P);
  if(x.endsWith('/is_teacher'))return j(true);
  if(x.endsWith('/change-password')){db.must=false;db.pw=body.password;return j({ok:true})}
  if(x.endsWith('/admin-accounts')){db.students[0].user_id='u1';db.students[0].code='MLAB2';return j({code:'MLAB2',password:'temp12345'})}
  if(x.endsWith('/sync_from_app'))return j({students_new:body.p.students.length,marks:3,removed:0});
  if(x.endsWith('/export_backup'))return j({grade:body.g,students:[{id:body.g+'-s',name:'وهمي'}]});
  const hdr={'access-control-allow-origin':'*'},ok=()=>r.fulfill({status:201,body:'',headers:hdr});
  if(x==='/rest/v1/homework')return q.method()==='POST'?(db.hw.push({id:'h'+db.hw.length,...body}),ok()):j(db.hw);
  if(x==='/rest/v1/homework_status'){if(q.method()==='POST'){db.st[body.student_id]=body.done;return ok()}return j(Object.entries(db.st).map(([student_id,done])=>({student_id,done})))}
  if(x==='/rest/v1/tests'){if(q.method()==='POST'){db.tests.push({id:'t1',...body});return ok()}if(q.method()==='PATCH'){db.tests.forEach(t=>t.published=body.published);return ok()}return j(db.tests.filter(t=>t.published))}
  if(x.endsWith('/quiz_portal'))return j({'l1-1':{n:2,tries:db.tries},'l1-2':{n:2,tries:[]}});
  if(x.endsWith('/quiz_get'))return j({left:3-db.tries.length,questions:[{q:'ما ناتج (−7) + 3 ؟',options:['−4','4']},{q:'س2',options:['أ','ب']}]});
  if(x.endsWith('/quiz_submit')){const s=body.a.filter((v,i)=>v===0).length;db.tries.push({score:s,total:2,at:'2026-12-30T10:00:00Z'});return j({score:s,total:2,left:3-db.tries.length})}
  if(x==='/rest/v1/quiz_questions')return j([{lesson:'l1-3',pos:1,q:'فإن A ∪ B تساوي:',options:['{1, 2}','{3}'],answer:0}]);if(x==='/rest/v1/quiz_attempts')return j([]);
  if(x==='/rest/v1/students'){if(q.method()==='POST'){db.students.push({id:'n',name:body.name,user_id:null,active:true});return r.fulfill({status:201,body:'',headers:{'access-control-allow-origin':'*'}})}return j(u.search.includes('must_change')?[{must_change_password:db.must}]:u.search.includes('select=code')?[{code:'MLAB2'}]:db.students)}
  return j({},404)});
 await p.goto('http://pv.test/');return{c,p,errs,log,db}}
const test=async(n,f)=>{try{await f();res.push('PASS '+n)}catch(e){res.push('FAIL '+n+' :: '+e.message.slice(0,200))}};
const text=p=>p.innerText('#main'),until=(p,s)=>p.waitForFunction(s=>document.querySelector('#main').innerText.includes(s),s);
await test('P1 كلمة خاطئة، ثم تغيير المؤقتة إلزامي، ثم البيانات، ثم الخروج',async()=>{const t=await open('student.html'),p=t.p;await p.fill('#code','MLAB2');await p.fill('#pw','nope');await p.click('#login button');await until(p,'غير صحيحة');
 await p.fill('#code',' MLAB2 ');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'غيّر كلمة السر');assert(await p.isHidden('#nav'));assert.strictEqual(t.log.find(l=>l[1]==='/auth/v1/token')[2].email,'mlab2@students.mathlab.invalid');
 await p.fill('#p1','temp12345');await p.fill('#p2','temp12345x');await p.click('#chg button');await until(p,'مش زي بعض');await p.fill('#p1','newpass99');await p.fill('#p2','newpass99');await p.click('#chg button');await until(p,'واجبات مطلوبة');
 assert(!(await p.evaluate(()=>window.x)));await p.reload();await until(p,'واجبات مطلوبة');await p.click('#me');await p.click('[data-a=logout]');await until(p,'دخول الطالب');assert.strictEqual(await p.evaluate(()=>localStorage.getItem('mlportal_s')),null);assert(!(await text(p)).includes('واجب'));assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P2 المدرس: دخول، إضافة بموافقة، إنشاء حساب وكلمة سر تظهر مرة',async()=>{const t=await open('teacher.html'),p=t.p;await p.fill('#em','a@b.co');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'الطلاب (1)');
 await p.fill('#nm','طالب تجربة');await p.click('#add button');assert(!t.log.some(l=>l[0]==='POST'&&l[1]==='/rest/v1/students'),'أضاف بدون موافقة');await p.check('#ok');await p.click('#add button');await until(p,'الطلاب (2)');
 await p.click('[data-a=create]');await until(p,'temp12345');await p.click('[data-a=hide]');assert(!(await text(p)).includes('temp12345'));assert.strictEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mlportal')).length),0);
 assert(t.log.every(l=>l[3].apikey.startsWith('sb_publishable_')));const x=await p.evaluate(()=>document.documentElement.scrollWidth);assert(x<=360);assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P3 المزامنة: المختارون فقط، معاينة ثم تأكيد، وبيانات الهاتف لا تتغير',async()=>{const t=await open('teacher.html'),p=t.p;
 const phone=JSON.stringify({real_students:{items:[{id:'a',name:'مختار'},{id:'b',name:'غير مختار'}]},real_tests:{items:[{id:'t',name:'ا',date:'2026-12-01',skills:[{n:'م',m:10}],marks:{a:[7],b:[2]}}]},real_att:{items:[{id:'d',date:'2026-12-02',p:{a:true,b:false}}]},real_exam:{items:[{id:'q',ans:'سر'}]}});
 await p.evaluate(v=>localStorage.setItem('mathlab',v),phone);await p.fill('#em','a@b.co');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'مزامنة من التطبيق');
 assert.strictEqual(await p.locator('.pk:checked').count(),0);await p.click('[data-a=preview]');await until(p,'اختار طالب');assert(!t.log.some(l=>l[1].endsWith('/sync_from_app')));
 await p.check('.pk[value=a]');await p.click('[data-a=preview]');await until(p,'هيحصل على الخادم');await p.click('[data-a=sync]');await until(p,'تمت المزامنة');
 const calls=t.log.filter(l=>l[1].endsWith('/sync_from_app'));assert.deepStrictEqual(calls.map(c=>c[2].dry_run),[true,false]);const sent=JSON.stringify(calls[1][2]);assert(!sent.includes('غير مختار')&&!sent.includes('سر')&&!sent.includes('"b"'),sent);
 assert.strictEqual(await p.evaluate(()=>localStorage.getItem('mathlab')),phone);
 await p.selectOption('#src','demo');assert(await p.locator('.pk').count()>0);await p.locator('.pk').first().check();await p.click('[data-a=preview]');await until(p,'هيحصل على الخادم');const d=t.log.filter(l=>l[1].endsWith('/sync_from_app')).pop()[2].p;assert(d.students[0].id.startsWith('demo:'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P4 نسخة احتياطية: الصفان في ملف واحد',async()=>{const t=await open('teacher.html'),p=t.p;await p.fill('#em','a@b.co');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'تنزيل نسخة');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-a=backup]')]);assert(/^mathlab-backup-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()));
 const f=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.deepStrictEqual(f.grades.map(g=>g.grade),['p1','g6']);assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P5 تسليم الواجب يتحفظ، واختبار قادم ينشر ثم يختفي',async()=>{const t=await open('teacher.html'),p=t.p;await p.fill('#em','a@b.co');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'تسليم الواجب');
 await p.fill('#ht','واجب النسبة');await p.fill('#hd','2027-01-03');await p.click('#hw button');await p.waitForSelector('#hs');await p.selectOption('#hs','h0');await p.check('.hwk[value=u]');await p.waitForFunction(()=>!document.querySelector('.hwk').disabled);
 assert.strictEqual(t.db.st.u,true);await p.selectOption('#hs','');await p.selectOption('#hs','h0');await p.waitForSelector('.hwk:checked');
 await p.fill('#tn','اختبار التناسب');await p.fill('#td','2027-01-06');await p.fill('#tm','20');await p.click('#tst button');await p.waitForSelector('[data-a=unpub]');assert.deepStrictEqual(t.db.tests[0].skills,[{n:'الاختبار',m:20}]);
 await p.selectOption('#qs','l1-3');await until(p,'تساوي');assert((await text(p)).includes('{1, 2}'));
 await p.click('[data-a=unpub]');await p.waitForSelector('[data-a=unpub]',{state:'detached'});assert.strictEqual(t.db.tests[0].published,false);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);assert.deepStrictEqual(t.errs,[]);
 await p.screenshot({path:process.env.SHOT||'/tmp/claude-0/p5.png',fullPage:true});await t.c.close()});
await test('P6 اختبار الدرس، الإنجاز، المحاولات',async()=>{const t=await open('student.html'),p=t.p;t.db.must=false;await p.fill('#code','MLAB2');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'إنجاز المنهج');await until(p,'0 من 16');
 await p.click('#nav [data-v=les]');await p.click('[data-v="q-l1-1"]');await p.waitForSelector('#quiz');await p.click('#quiz button.go');assert.strictEqual(t.db.tries.length,0,'سلّم بدون إجابات');
 await p.check('[name=q0][value="0"]');await p.check('[name=q1][value="0"]');await p.click('#quiz button.go');await until(p,'برافو');await p.click('#main [data-v=les]');await until(p,'1 من 16');await p.click('#nav [data-v=res]');await until(p,'محاولات اختبارات الدروس');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P7 الشهادة بعد إتمام الوحدة',async()=>{const t=await open('student.html'),p=t.p;t.db.must=false;await p.fill('#code','MLAB2');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'إنجاز المنهج');
 await p.evaluate(()=>{for(const l of BOOK.filter(l=>l.unit===1))S.quiz[l.id]={n:1,tries:[{score:1,total:1,at:'2026-12-30T10:00:00Z'}]};location.hash='cert-1'});await p.waitForSelector('a.dl');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('a.dl')]);await dl.saveAs((process.env.SHOT||'/tmp/claude-0/p5.png')+'.cert.png');await p.screenshot({path:(process.env.SHOT||'/tmp/claude-0/p5.png')+'.les.png'});assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P8 سادسة: اختبار الدرس والإنجاز والشهادة',async()=>{const t=await open('student.html'),p=t.p;t.db.must=false;await p.fill('#code','MLAB2');await p.fill('#pw','temp12345');await p.click('#login button');await until(p,'إنجاز المنهج');
 await p.evaluate(()=>{S.profile.grade='السادس الابتدائي';S.quiz={};for(const i of[1,2,3,4])S.quiz['s1-'+i]={n:5,tries:i<4?[{score:5,total:5,at:'2026-12-31T10:00:00Z'}]:[]};render()});
 await p.click('#nav [data-v=les]');await until(p,'3 من 33');await p.waitForSelector('[data-v="q-s1-4"]');
 await p.evaluate(()=>{S.quiz['s1-4'].tries=[{score:3,total:5,at:'2026-12-31T11:00:00Z'}];location.hash='cert-1'});await p.waitForSelector('a.dl');assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('P9 تفعيل التلقائية وإيقافها',async()=>{const t=await open('teacher.html'),p=t.p;await p.fill('#em','a@b.co');await p.fill('#pw','temp12345');await p.click('#login button');await p.click('[data-a=autoon]');await p.waitForSelector('[data-a=autooff]');
 assert(await p.evaluate(()=>!!localStorage.getItem('mlportal_t')&&!sessionStorage.getItem('mlportal_t')));await p.reload();await p.click('[data-a=autooff]');
 assert(await p.evaluate(()=>!localStorage.getItem('mlportal_t')&&!!sessionStorage.getItem('mlportal_t')&&!localStorage.getItem('mathlab_autosync')));assert.deepStrictEqual(t.errs,[]);await t.c.close()});
console.log(res.join('\n'));console.log(res.filter(r=>r[0]==='P').length+'/'+res.length);await b.close()})();
