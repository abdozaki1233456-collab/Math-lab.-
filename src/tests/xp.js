// النقاط والمستويات بخادم وهمي (بيانات اختبار وهمية فقط). الاستخدام: node xp.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=f=>fs.readFileSync(path.join(__dirname,'../../portal',f),'utf8');
const XP={total:130,items:{lesson:{n:2,points:40},test:{n:2,points:30},high:{n:2,points:50},homework:{n:1,points:10},attendance:{n:0,points:0}},badges:{first_test:{have:2,need:1},xp100:{have:130,need:100},diligent:{have:1,need:5},champion:{have:2,need:3},week:{have:2,need:5},unit:{have:0,need:1}}};
const rules=Object.entries({lesson:20,test:15,high:25,homework:10,attendance:10,high_pct:85}).map(([key,value])=>({key,value}));
const soon=h=>new Date(Date.now()+h*36e5).toISOString();
const mkCh=()=>[{id:'c1',level:2,q:'ما قيمة س إذا كان 2س = 10 ؟',options:['4','5','6'],starts:soon(-1),ends:soon(23),open:true,mine:null},{id:'c0',level:1,q:'تحدي قديم',options:['1','2'],starts:soon(-50),ends:soon(-26),open:false,mine:0,answer:1}];
const BOARD={period:'month',count:12,top:[{rank:1,name:'أحمد',points:200,me:false},{rank:2,name:'منى',points:180,me:false},{rank:3,name:'يوسف',points:150,me:false}],mine:{rank:4,points:130}};
let myCh=mkCh();const tch=[{id:'c1',grade:'p1',level:2,q:'سؤال وهمي',options:['4','5'],answer:1,starts:soon(-1),ends:soon(23)}];const attempts=[{challenge_id:'c1',student_id:'s1',answer:1}];
const students=[{id:'s1',name:'وهمي أول',grade:'p1',legacy_id:'a',active:true},{id:'s2',name:'وهمي تاني',grade:'g6',legacy_id:'b',active:true}];
(async()=>{const b=await chromium.launch();let fail=0,off=false;const posts=[],errs=[];
async function open(who,theme){const c=await b.newContext({viewport:{width:360,height:740},colorScheme:theme||'light'});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:P(who+'.html')});if(!u.host.includes('supabase'))return r.abort();
  const t=u.pathname.split('/').pop(),m=r.request().method();
  if(off&&['my_xp','xp_all','xp_rules'].includes(t))return r.fulfill({status:404,json:{code:'PGRST202'}});
  if(t==='xp_rules'&&m==='POST'){posts.push(r.request().postDataJSON());return r.fulfill({status:201,json:[]})}
  if(t==='challenge_submit'){posts.push(r.request().postDataJSON());myCh[0].mine=r.request().postDataJSON().a;return r.fulfill({status:204})}
  if(t==='challenges'&&m==='POST'){posts.push(r.request().postDataJSON());return r.fulfill({status:201,json:[]})}
  if(off&&['my_challenges','challenges','challenge_attempts'].includes(t))return r.fulfill({status:404,json:{code:'PGRST202'}});
  if(t==='board_settings'&&m==='POST'){posts.push(r.request().postDataJSON());return r.fulfill({status:201,json:[]})}
  if(off&&['leaderboard','board_settings'].includes(t))return r.fulfill({status:404,json:{code:'PGRST202'}});
  const res={leaderboard:BOARD,board_settings:[{grade:'p1',enabled:false,period:'month'},{grade:'g6',enabled:false,period:'month'}],my_challenges:myCh,challenges:tch,challenge_attempts:attempts,is_teacher:true,my_portal:{profile:{name:'وهمي',code:'C1',grade:'الأول الإعدادي'},homework:[],exams:[],attendance:[],skills:[]},quiz_portal:{},my_xp:XP,xp_all:{s1:{total:45,items:XP.items,badges:{}},s2:XP},xp_rules:rules,students}[t];
  r.fulfill({json:res===undefined?[]:res})});
 await c.addInitScript(w=>{const s='{"a":"x","r":"y","u":"z"}';w==='student'?localStorage.setItem('mlportal_s',s):sessionStorage.setItem('mlportal_t',s)},who);
 const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://app.test/');return{c,p}}
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
const fits=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
for(const theme of['light','dark'])await test('V1 الطالب: المستوى وشريط التقدم ('+theme+')',async()=>{const{c,p}=await open('student',theme);await p.waitForSelector('text=المستوى 2');const card=p.locator('section.card',{hasText:'المستوى 2'});
 const t=await card.innerText();assert(t.includes('130 XP')&&t.includes('باقي 170')&&t.includes('15%'),t);await card.locator('summary').click();assert((await card.innerText()).includes('نتائج مرتفعة'));assert(await fits(p));
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/xp-student-'+theme+'.png'});await c.close()});
await test('V2 المدرس: ترتيب ومستويات وتعديل القواعد',async()=>{const{c,p}=await open('teacher');await p.waitForSelector('text=النقاط والمستويات');const card=p.locator('section.card',{hasText:'النقاط والمستويات'});
 const t=await card.innerText();assert(t.indexOf("وهمي تاني")<t.indexOf("وهمي أول")&&t.includes("مستوى 2"),JSON.stringify(t));await card.locator('summary').click();await p.fill('#xp_lesson','30');await p.click('#xpr button');await p.waitForSelector('text=اتحفظت القواعد');
 assert.strictEqual(posts[0].length,6);assert.deepStrictEqual(posts[0][0],{key:'lesson',value:30});assert(await fits(p));await card.locator('summary').click();if(process.env.SHOTS)await card.screenshot({path:process.env.SHOTS+'/xp-teacher.png'});await c.close()});
await test('V5 الشارات تظهر فقط لما الشرط يتحقق',async()=>{for(const theme of['light','dark']){const{c,p}=await open('student',theme);await p.waitForSelector('text=شاراتي (2 من 6)');assert.strictEqual(await p.locator('.bdg.on').count(),2);const t=await p.locator('.bdgs').innerText();assert(t.includes('1 / 5')&&t.includes('0 / 1'),t);assert(await fits(p));
 if(process.env.SHOTS)await p.locator('section.card',{hasText:'شاراتي'}).screenshot({path:process.env.SHOTS+'/badges-'+theme+'.png'});await c.close()}
 const{c,p}=await open('teacher');await p.waitForSelector('text=أول 100 نقطة');await c.close()});
await test('V6 الطالب يحل التحدي مرة والنتيجة مخفية',async()=>{for(const theme of['light','dark']){myCh=mkCh();posts.length=0;const{c,p}=await open('student',theme);await p.waitForSelector('text=التحديات');const card=p.locator('section.card',{hasText:'محاولة واحدة'});
 await p.waitForTimeout(700);const bx=await p.locator('.chf input').first().boundingBox();assert(bx.width<=24,JSON.stringify(bx)+await p.locator('.chf input').first().evaluate(e=>{const s=getComputedStyle(e);return[s.width,s.height,s.padding,s.minHeight,s.appearance].join()}));if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/ch-'+theme+'.png'});await p.locator('.chf label').nth(1).click();await p.click('.chf button');await p.waitForSelector('text=النتيجة والنقاط يوم');assert.deepStrictEqual(posts[0],{c:'c1',a:1});assert.strictEqual(await p.locator('.chf').count(),0);assert(await fits(p));await c.close()}});
await test('V7 المدرس يضيف تحدي ويتابع المشاركة',async()=>{posts.length=0;const{c,p}=await open('teacher');await p.waitForSelector('text=شارك 1 · صح 1');await p.locator('summary',{hasText:'تحدي جديد'}).click();await p.fill('#ct','ضرب');await p.fill('#cq','7 × 8 = ؟');await p.fill('#co0','54');await p.fill('#co1','56');await p.selectOption('#ca',{value:'1'});await p.selectOption('#cl','3');await p.click('#chnew button');await p.waitForSelector('text=التحدي اتنشر');
 const x=posts[0];assert.strictEqual(x.answer,1);assert.deepStrictEqual(x.options,['54','56']);assert.strictEqual(x.level,3);assert(Math.abs(new Date(x.ends)-new Date(x.starts)-864e5)<1000);assert(await fits(p));await c.close()});
await test('V8 المتصدرين: أول 3 وترتيبي، والمدرس يفعّل',async()=>{for(const theme of['light','dark']){const{c,p}=await open('student',theme);await p.waitForSelector('text=متصدرين الشهر');const card=p.locator('section.card',{hasText:'متصدرين'});const t=await card.innerText();assert(t.includes('أحمد')&&t.includes('ترتيبك')&&t.includes('12'),t);assert(await fits(p));if(process.env.SHOTS)await card.screenshot({path:process.env.SHOTS+'/board-'+theme+'.png'});await c.close()}
 posts.length=0;const{c,p}=await open('teacher');await p.waitForSelector('text=لوحة المتصدرين');const card=p.locator('section.card',{hasText:'لوحة المتصدرين'});await p.check('#be_p1');await p.selectOption('#bp_p1','week');if(process.env.SHOTS)await card.screenshot({path:process.env.SHOTS+'/board-teacher.png'});await p.click('#bdf button');await p.waitForTimeout(400);
 assert.deepStrictEqual(posts[0][0],{grade:'p1',enabled:true,period:'week'});assert.strictEqual(posts[0][1].enabled,false);assert(await fits(p));await c.close()});
await test('V3 قبل تشغيل ملف 005: المنصة تعمل عادي',async()=>{off=true;let{c,p}=await open('student');await p.waitForSelector('text=إنجاز المنهج');assert(!(await p.innerText('#main')).includes('XP'));await c.close();
 ({c,p}=await open('teacher'));await p.waitForSelector('text=005_xp.sql');await c.close();off=false});
await test('V4 لا أخطاء في الصفحة',async()=>assert.deepStrictEqual(errs,[]));
await b.close();process.exit(fail)})();
