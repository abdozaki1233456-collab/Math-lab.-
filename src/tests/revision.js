// Smart Revision بخادم وهمي (بيانات اختبار وهمية فقط). الاستخدام: node revision.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(path.join(__dirname,'../../portal/student.html'),'utf8');
const P={profile:{name:'وهمي',code:'C1',grade:'الأول الإعدادي'},homework:[],exams:[],attendance:[],skills:[]};
(async()=>{const b=await chromium.launch();let fail=0,done=false;const errs=[],posts=[];
for(const theme of['light','dark']){done=false;posts.length=0;const c=await b.newContext({viewport:{width:360,height:740},colorScheme:theme});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:html});if(!u.host.includes('supabase'))return r.abort();const t=u.pathname.split('/').pop();
  if(t==='revision_submit'){posts.push(r.request().postDataJSON());done=true;return r.fulfill({json:{score:4,total:4,before:40,after:100,left:2}})}
  const res={my_portal:P,quiz_portal:{'l1-1':{n:5,tries:[{score:2,total:5,at:'2027-01-01'}]},'l1-2':{n:5,tries:[{score:5,total:5,at:'2027-01-01'}]}},
   revision_list:[{lesson:'l1-1',before:40,after:done?100:null,done,left:3,ready:true}],revision_get:{practice:[{q:'حل: x/4 = 9/12',options:['3','4'],answer:0}],check:[{q:'حل: 7/x = 21/12',options:['4','3']}]},my_xp:null,study_plans:[]}[t];
  r.fulfill({json:res===undefined?null:res})});
 await c.addInitScript(()=>localStorage.setItem('mlportal_s','{"a":"x","r":"y","u":"z"}'));
 const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));
 const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),shot=n=>process.env.SHOTS&&p.screenshot({path:process.env.SHOTS+'/rv-'+n+'-'+theme+'.png'});
 try{await p.goto('http://app.test/');await p.waitForSelector('text=عندك 1 من الدروس');await p.click('text=افتح المراجعة');await p.waitForSelector('text=ابدأ المراجعة');assert(await fits());await shot(1);
  await p.click('text=ابدأ المراجعة');await p.waitForSelector('text=ابدأ الاختبار القصير');await p.check('[name=p0][value="1"]');assert((await p.innerText('#pf0')).includes('مش صح'));await p.check('[name=p0][value="0"]');assert((await p.innerText('#pf0')).includes('صحيحة'));await shot(2);
  await p.click('text=ابدأ الاختبار القصير');await p.check('[name=c0][value="0"]');await p.click('#rvf button');await p.waitForSelector('text=اتحسنت 60%');assert.deepStrictEqual(posts[0],{l:'l1-1',a:[0]});assert(await fits());await shot(3);
  await p.click('text=رجوع للمراجعة');await p.waitForSelector('text=تمت المراجعة');console.log('PASS المراجعة من أولها لآخرها ('+theme+')')}catch(e){fail=1;console.log('FAIL',theme,e.message.split('\n')[0])}
 await c.close()}
{const c=await b.newContext();await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:html});if(!u.host.includes('supabase'))return r.abort();const t=u.pathname.split('/').pop();if(t==='revision_list')return r.fulfill({status:404,json:{code:'PGRST202'}});r.fulfill({json:t==='my_portal'?P:t==='study_plans'?[]:null})});
 await c.addInitScript(()=>localStorage.setItem('mlportal_s','{"a":"x","r":"y","u":"z"}'));const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
 try{await p.goto('http://app.test/');await p.waitForSelector('text=إنجاز المنهج');await p.waitForTimeout(500);assert(!(await p.innerText('#main')).includes('المراجعة الذكية'));console.log('PASS قبل تشغيل ملف 009: الكارت مخفي')}catch(e){fail=1;console.log('FAIL 009',e.message.split('\n')[0])}await c.close()}
if(errs.length){fail=1;console.log('FAIL',errs)}await b.close();process.exit(fail)})();
