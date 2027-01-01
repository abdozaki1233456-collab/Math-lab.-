/* مزامنة تلقائية من تطبيق المدرس إلى الخادم (اتجاه واحد). تقرأ البيانات الحقيقية فقط ولا تعدلها.
   ترفع الطلاب اللي المدرس وافق عليهم قبل كده فقط، ولا تمسح شيئًا من الخادم من غير مراجعته. */
var busy=false,again=false,last=null;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}}
function on(){return ls('mathlab_autosync')==='1'&&Api.signedIn()}
function status(t){ls('mathlab_sync_status',t);var el=document.getElementById('syncst');if(el)el.textContent=t}
function now(){return new Date().toLocaleString('ar-EG-u-nu-latn',{hour:'numeric',minute:'2-digit',day:'numeric',month:'numeric'})}
function payload(g,server){var d={};try{d=JSON.parse(ls('mathlab'))||{}}catch(e){return null}
 var get=function(k){var x=d[(g==='g6'?'g6_':'')+'real_'+k];return x&&x.items||[]},ok={},ids={};
 server.forEach(function(s){if(s.grade===g&&s.guardian_consent_at)ok[s.legacy_id]=1});
 var st=get('students').filter(function(s){return ok[s.id]}).map(function(s){ids[s.id]=1;return{id:s.id,name:s.name}});
 function mine(o){var r={};for(var k in o||{})if(ids[k])r[k]=o[k];return r}
 return st.length?{grade:g,students:st,tests:get('tests').map(function(t){return{id:t.id,name:t.name,date:t.date,skills:t.skills,marks:mine(t.marks)}}),
  att:get('att').map(function(a){return{id:a.id,date:a.date,p:mine(a.p)}})}:null}
function one(g,server){var p=payload(g,server);if(!p)return Promise.resolve(0);
 var s=JSON.stringify(p),key='mathlab_sync_last_'+g;if(ls(key)===s)return Promise.resolve(0);
 return Api.rpc('sync_from_app',{p:p,dry_run:true}).then(function(r){
  if(+r.removed>0)return 1;
  return Api.rpc('sync_from_app',{p:p,dry_run:false}).then(function(){ls(key,s);return 0})})}
function run(){if(!on())return;if(busy){again=true;return}busy=true;status('بتتزامن…');
 Api.call('/rest/v1/students?select=grade,legacy_id,guardian_consent_at').then(function(server){
  return one('p1',server).then(function(a){return one('g6',server).then(function(b){return a+b})})
 }).then(function(review){var t=review?'في درجات أو حضور اتشالوا من التليفون. راجعهم من «حسابات الطلاب» ثم «معاينة».':'آخر مزامنة: '+now();
  if(review&&ls('mathlab_sync_status')!==t&&window.toast)window.toast('المزامنة محتاجة مراجعتك');status(t)
 },function(e){status(e&&e.code==='network'?'مفيش نت. هتتزامن لما النت يرجع.':Api.signedIn()?'المزامنة ما تمتش. جرب تاني من «حسابات الطلاب».':'محتاج تسجل دخول المدرس تاني من «حسابات الطلاب».')})
 .then(function(){busy=false;if(again){again=false;run()}})}
window.syncStatus=function(){return ls('mathlab_autosync')==='1'?ls('mathlab_sync_status')||'المزامنة التلقائية شغالة':'المزامنة التلقائية مقفولة. فعّلها من «حسابات الطلاب».'};
/* أي حفظ بيغيّر النص المخزن؛ بنستنى لما يهدى وبعدين نزامن */
last=ls('mathlab');var timer=null;
setInterval(function(){var v=ls('mathlab');if(v!==last){last=v;clearTimeout(timer);timer=setTimeout(run,3000)}},2000);
addEventListener('online',run);
document.addEventListener('visibilitychange',function(){if(!document.hidden)run()});
run();
