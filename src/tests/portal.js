// اختبار صفحتي portal/ بخادم Supabase وهمي (لا يتصل بالإنترنت)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const D=path.join(__dirname,'..','..','portal');
const P={profile:{name:'<img src=x onerror=window.x=1>',code:'MLAB2',grade:'الأول الإعدادي'},homework:[{title:'واجب',due:'2027-01-03',done:false}],exams:[],attendance:[],skills:[]};
(async()=>{const b=await chromium.launch(),res=[];
async function open(file){const c=await b.newContext({viewport:{width:360,height:740}}),p=await c.newPage(),errs=[],log=[],db={must:true,pw:'temp12345',students:[{id:'u',name:'وهمي',code:null,user_id:null,active:true}]};p.setDefaultTimeout(3000);p.on('pageerror',e=>errs.push(e.message));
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
console.log(res.join('\n'));console.log(res.filter(r=>r[0]==='P').length+'/'+res.length);await b.close()})();
