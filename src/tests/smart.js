// التحديات الذكية بخادم وهمي (بيانات اختبار وهمية فقط). الاستخدام: node smart.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=f=>fs.readFileSync(path.join(__dirname,'../../portal',f),'utf8');
const soon=h=>new Date(Date.now()+h*36e5).toISOString();
const base={options:['4','5','6'],starts:soon(-1),ends:soon(23),open:true,mine:null,level:2,instant:true};
const mk=()=>[{...base,id:'c1',title:'تحدي تجريبي للاختبار',description:'وصف وهمي',category:'ratio',lesson:'l1-1',reward:50,q:'سؤال وهمي ؟'},
 {...base,id:'c0',title:'تحدي قديم',category:'mental',reward:10,q:'قديم ؟',open:false,mine:0,answer:1,ends:soon(-26),at:soon(-40)}];
let mine=mk(),xp=100;const posts=[],errs=[];let v2=true;
(async()=>{const b=await chromium.launch();let fail=0;
async function open(who,theme){const c=await b.newContext({viewport:{width:360,height:740},colorScheme:theme||'light'});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:P(who+'.html')});if(!u.host.includes('supabase'))return r.abort();
  const t=u.pathname.split('/').pop(),m=r.request().method(),d=()=>r.request().postDataJSON();
  if(t==='challenge_submit'){posts.push(d());Object.assign(mine[0],{mine:d().a,answer:1,explanation:'شرح وهمي',at:soon(0)});xp+=50;return r.fulfill({status:204})}
  if(t==='challenges'&&(m==='POST'||m==='PATCH')){posts.push([m,d()]);return r.fulfill({status:201,json:[]})}
  if(t==='challenges'&&!v2&&u.search.includes('select=active'))return r.fulfill({status:400,json:{code:'42703'}});
  const res={my_challenges:mine,challenges:[{id:'c1',grade:'p1',level:2,title:'تحدي وهمي',q:'س',options:['4','5'],answer:1,starts:soon(-1),ends:soon(23),active:true,category:'ratio',reward:50}],challenge_attempts:[],is_teacher:true,my_portal:{profile:{name:'وهمي',code:'C1',grade:'الأول الإعدادي'},homework:[],exams:[],attendance:[],skills:[]},quiz_portal:{},my_xp:{total:xp,items:{},badges:{}}}[t];
  r.fulfill({json:res===undefined?[]:res})});
 await c.addInitScript(w=>{const s='{"a":"x","r":"y","u":"z"}';w==='student'?localStorage.setItem('mlportal_s',s):sessionStorage.setItem('mlportal_t',s)},who);
 const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://app.test/');return{c,p}}
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
const fits=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const shot=async(p,n,sel)=>{if(process.env.SHOTS)await p.locator('section.card',{hasText:sel}).first().screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
for(const theme of['light','dark'])await test('SC1 الطالب: حل فوري وشرح وسجل ('+theme+')',async()=>{mine=mk();xp=100;posts.length=0;const{c,p}=await open('student',theme);await p.waitForSelector('text=تحدي تجريبي للاختبار');
 const card=p.locator('section.card',{hasText:'التحديات'}).first();let t=await card.innerText();assert(t.includes('النسب والتناسب')&&t.includes('50 نقطة')&&t.includes('درس:')&&!t.includes('شرح وهمي'),t);
 await p.locator('.chf label').nth(1).click();await p.click('.chf button');await p.waitForSelector('text=الشرح: شرح وهمي');assert.deepStrictEqual(posts[0],{c:'c1',a:1});assert.strictEqual(await p.locator('.chf').count(),0);
 await p.waitForSelector('text=150 XP');await p.locator('.chh > summary').click();t=await card.innerText();assert(t.includes('أفضل نتائجك')&&t.includes('تطور أدائك')&&t.includes('50 من 50')&&t.includes('0 من 10'),t);assert(await fits(p));await shot(p,'sc-student-'+theme,'التحديات');await c.close()});
await test('SC2 المدرس: إضافة تحدي كامل وإيقافه',async()=>{posts.length=0;const{c,p}=await open('teacher');await p.waitForSelector('text=تحدي وهمي');await p.locator('summary',{hasText:'تحدي جديد'}).click();
 await p.selectOption('#cg','g6');await p.selectOption('#cls','s1-1');await p.selectOption('#cg','p1');await p.selectOption('#cls','l1-1');await p.selectOption('#cc','geometry');await p.fill('#ct','عنوان');await p.fill('#cq','س ؟');await p.fill('#co0','1');await p.fill('#co1','2');await p.fill('#cx','شرح');await p.fill('#cr','40');assert(await fits(p));await shot(p,'sc-teacher','تحدي جديد');await p.click('#chnew button');await p.waitForSelector('text=التحدي اتنشر');
 const x=posts[0][1];assert.deepStrictEqual([x.title,x.category,x.grade,x.lesson,x.explanation,x.reward,x.instant],['عنوان','geometry','p1','l1-1','شرح',40,true]);
 await p.click('[data-a=choff]');await p.waitForTimeout(400);assert.deepStrictEqual(posts[1],['PATCH',{active:false}]);await c.close()});
await test('SC3 قبل ملف 010: القائمة تشتغل والإضافة تطلب الملف',async()=>{v2=false;const{c,p}=await open('teacher');await p.waitForSelector('text=010_smart_challenges');assert.strictEqual(await p.locator('#chnew').count(),0);await p.waitForSelector('text=تحدي وهمي');v2=true;await c.close()});
await b.close();if(errs.length){fail=1;console.log('page errors',errs)}process.exit(fail)})();
