// المزامنة التلقائية بخادم وهمي. الاستخدام: node autosync.js <مجلد فيه index.html>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const HTML=fs.readFileSync(path.join(path.resolve(process.argv[2]),'index.html'),'utf8');
(async()=>{const b=await chromium.launch();let fail=0;
const data=m=>JSON.stringify({real_students:{items:[{id:'a',name:'وهمي أ'},{id:'b',name:'بدون موافقة'}]},real_tests:{items:[{id:'t1',name:'اختبار',date:'2026-12-30',skills:[{n:'م',m:10}],marks:m}]}});
async function open(o){const c=await b.newContext({serviceWorkers:'block'}),log=[],S={removed:0};
 await c.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://app.test/'))return r.fulfill({contentType:'text/html;charset=utf-8',body:HTML});
  if(!u.includes('supabase.co'))return r.abort();const body=r.request().postDataJSON&&r.request().postData()?r.request().postDataJSON():null;
  if(u.includes('/students'))return r.fulfill({json:[{grade:'p1',legacy_id:'a',guardian_consent_at:'2026-12-30'},{grade:'p1',legacy_id:'b',guardian_consent_at:null}]});
  log.push(body);return r.fulfill({json:{removed:S.removed}})});
 await c.addInitScript(o=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;localStorage.setItem('mathlab_role','teacher');localStorage.setItem('mathlab',o.d);if(o.on){localStorage.setItem('mathlab_autosync','1');localStorage.setItem('mlportal_t','{"a":"x","r":"y","u":"z"}')}},o);
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://app.test/');return{c,p,log,S,errs}}
async function test(n,f){try{await f();console.log('PASS',n)}catch(e){fail=1;console.log('FAIL',n,e.message.split('\n')[0])}}
const wait=p=>p.waitForTimeout(1500),applied=l=>l.filter(x=>x.dry_run===false);
await test('A1 مقفولة: ولا طلب للخادم',async()=>{const t=await open({d:data({a:[5]}),on:false});await wait(t.p);assert.strictEqual(t.log.length,0);assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await test('A2 ترفع الموافق عليهم فقط، ولا تعدل بيانات التليفون',async()=>{const d=data({a:[5],b:[7]}),t=await open({d,on:true});await wait(t.p);const s=applied(t.log);assert.strictEqual(s.length,1);
 assert.deepStrictEqual(s[0].p.students.map(x=>x.id),['a']);assert.deepStrictEqual(s[0].p.tests[0].marks,{a:[5]});assert.strictEqual(await t.p.evaluate(()=>localStorage.getItem('mathlab')),d);
 await t.p.reload();await wait(t.p);assert.strictEqual(applied(t.log).length,1,'أعاد الرفع بلا تغيير');await t.c.close()});
await test('A3 تعديل درجة يترفع لوحده',async()=>{const t=await open({d:data({a:[5]}),on:true});await wait(t.p);await t.p.evaluate(s=>localStorage.setItem('mathlab',s),data({a:[9]}));await t.p.waitForTimeout(6500);
 assert.deepStrictEqual(applied(t.log).at(-1).p.tests[0].marks,{a:[9]});await t.c.close()});
await test('A4 لو فيه مسح: لا يطبق ويطلب مراجعة',async()=>{const t=await open({d:data({a:[5]}),on:true});await wait(t.p);t.S.removed=2;await t.p.evaluate(s=>localStorage.setItem('mathlab',s),data({}));await t.p.waitForTimeout(6500);
 assert.strictEqual(applied(t.log).length,1);assert((await t.p.evaluate(()=>localStorage.getItem('mathlab_sync_status'))).includes('راجعهم'));await t.p.click('[data-a=tab][data-v=more]');assert((await t.p.innerText('#syncst')).includes('راجعهم'));assert.deepStrictEqual(t.errs,[]);await t.c.close()});
await b.close();process.exit(fail)})();
