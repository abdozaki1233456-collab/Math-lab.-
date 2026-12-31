// اختيار «أنا مدرس / أنا طالب». الاستخدام: node role.js <مجلد فيه index.html و portal/>
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const DIR=path.resolve(process.argv[2]);
const srv=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f.endsWith('/'))f+='index.html';try{const d=fs.readFileSync(path.join(DIR,f));r.setHeader('content-type',f.endsWith('.html')?'text/html;charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');r.end(d)}catch(e){r.statusCode=404;r.end()}});
(async()=>{await new Promise(z=>srv.listen(0,z));const U='http://localhost:'+srv.address().port+'/',b=await chromium.launch(),errs=[];let fail=0;
async function open(){const c=await b.newContext({viewport:{width:360,height:740}});await c.route('https://**',r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);return{c,p}}
const role=p=>p.evaluate(()=>localStorage.getItem('mathlab_role'));
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
await test('R1 أول مرة: تظهر الشاشة، ومدرس يكمل بنفس البيانات',async()=>{const{c,p}=await open();assert(await p.isVisible('#r-t'));if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await p.evaluate(()=>localStorage.setItem('mathlab','{"real_students":{"items":[{"id":"a","name":"x"}]}}'));await p.reload();const before=await p.evaluate(()=>localStorage.getItem('mathlab'));
 await p.click('#r-t');assert(!(await p.isVisible('#role')));assert.strictEqual(await role(p),'teacher');assert.strictEqual(await p.evaluate(()=>localStorage.getItem('mathlab')),before);await p.reload();assert(!(await p.isVisible('#role')));await c.close()});
await test('R2 طالب: يدخل صفحة الطالب وتتفتح له كل مرة، ويقدر يغيّر',async()=>{const{c,p}=await open();await p.click('#r-s');await p.waitForURL('**/portal/student.html');await p.waitForSelector('#login');
 await p.goto(U);await p.waitForURL('**/portal/student.html');await p.click('a[href="../?switch"]');await p.waitForSelector('#r-t');await p.click('#r-t');assert.strictEqual(await role(p),'teacher');assert(!p.url().includes('switch'));await c.close()});
await test('R3 المدرس: «المزيد» فيه حسابات الطلاب وتغيير الاختيار',async()=>{const{c,p}=await open();await p.click('#r-t');await p.click('[data-a=tab][data-v=more]');await p.click('[data-a=go][data-v="?switch"]');await p.waitForSelector('#r-s');await p.click('#r-t');
 await p.click('[data-a=tab][data-v=more]');await p.click('[data-a=go][data-v="portal/teacher.html"]');await p.waitForURL('**/portal/teacher.html');await p.click('a[href="../"]');await p.waitForSelector('#nav button');assert(!(await p.isVisible('#role')));await c.close()});
await test('R4 بدون نت: الطالب يفتح صفحته من المخزن',async()=>{const{c,p}=await open();await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);await p.click('#r-s');await p.waitForSelector('#login');await c.setOffline(true);await p.goto(U);await p.waitForSelector('#login');await c.close()});
assert.deepStrictEqual(errs,[]);await b.close();srv.close();process.exit(fail)})();
