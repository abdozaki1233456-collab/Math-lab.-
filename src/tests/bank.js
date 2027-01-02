// بنك الأسئلة بخادم وهمي (بيانات وهمية فقط). الاستخدام: node bank.js   (QB=ملف.json لتجربة ملف حقيقي محليًا)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=fs.readFileSync(path.join(__dirname,'../../portal/teacher.html'),'utf8');
const q=(id,t)=>({id,grade:'صف وهمي',term:'ترم',unit:'وحدة',lesson:'درس',question_type:'short_answer',difficulty:'easy',question_text:t,options:[],correct_answer:'n = ٥/٢',solution_steps:['إذن ٦n - ١٢ = ٣، ومنه ٦n = ١٥.'],skill_tags:['وهمي'],source:{document:'ملف وهمي.pdf',page:1,question_number:1}});
const sample=process.env.QB?fs.readFileSync(process.env.QB,'utf8'):JSON.stringify({schema_version:'1.0',items:[q('a','إذا كان (n - ٢)/٣ = ٣/١٨، أوجد قيمة n.'),q('b','كم ١+١ ؟'),q('a','سؤال تاني'),{id:'x'}]});
(async()=>{const b=await chromium.launch();let fail=0,bank=[],ready=true;const errs=[];
async function open(theme){const c=await b.newContext({viewport:{width:360,height:740},colorScheme:theme});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='app.test')return r.fulfill({contentType:'text/html;charset=utf-8',body:P});if(!u.host.includes('supabase'))return r.abort();
  const t=u.pathname.split('/').pop(),m=r.request().method();
  if(t==='question_bank'){if(!ready)return r.fulfill({status:404,json:{}});if(m==='PATCH'){bank[0].review_status='reviewed'}if(m==='DELETE')bank.shift();return r.fulfill({json:bank})}
  if(t==='qb_import'){const it=r.request().postDataJSON().items;bank=bank.concat(it);return r.fulfill({json:{added:it.length,skipped:0}})}
  r.fulfill({json:t==='is_teacher'?true:[]})});
 await c.addInitScript(()=>sessionStorage.setItem('mlportal_t','{"a":"x","r":"y","u":"z"}'));
 const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://app.test/');return{c,p}}
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
const load=p=>p.setInputFiles('#qbf',{name:'q.json',mimeType:'application/json',buffer:Buffer.from(sample)});
for(const theme of['light','dark'])await test('QB1 معاينة واستيراد ومنع تكرار واعتماد وحذف ('+theme+')',async()=>{bank=[];const{c,p}=await open(theme);await p.locator('summary',{hasText:'استيراد وعرض'}).click();await load(p);
 const want=process.env.QB?JSON.parse(sample).items.length:2;await p.waitForSelector('text=معاينة: جديد '+want);const card=p.locator('section.card',{hasText:'بنك الأسئلة'});
 if(!process.env.QB)assert((await card.innerText()).includes('مكرر 1 · فيه خطأ 1'));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.SHOTS){await card.locator('summary',{hasText:'الإجابة والحل'}).nth(process.env.QB?2:0).click();await card.screenshot({path:process.env.SHOTS+'/qb-'+theme+'.png'})}
 await p.click('[data-a=qb_import]');await p.waitForSelector('text=بنك الأسئلة ('+want+')');await load(p);await p.waitForSelector('text=معاينة: جديد 0');assert.strictEqual(await p.locator('[data-a=qb_import]').count(),0);await p.click('[data-a=qb_cancel]');
 await p.selectOption('#qbs',{index:1});await p.locator('[data-a=qb_ok]').first().click();await p.waitForSelector('text=معتمد');await p.locator('[data-a=qb_del]').first().click();await p.waitForSelector('text=بنك الأسئلة ('+(want-1)+')');await c.close()});
await test('QB2 قبل ملف 011',async()=>{ready=false;const{c,p}=await open('light');await p.waitForSelector('text=011_question_bank');await c.close()});
await b.close();if(errs.length){fail=1;console.log('page errors',errs)}process.exit(fail)})();
