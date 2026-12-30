/* واجهة الطالب. بتقرأ من كائن واحد يخص طالب واحد (S) وبس؛ مفيش أي قراءة من بيانات المدرس.
   بعد تفعيل الحسابات، الكائن ده هييجي من الخادم بعد تسجيل الدخول:
   {profile:{name,code,grade}, homework:[{title,due,done}], exams:[{title,date,max,score|null}], attendance:[{date,present}], skills:[{name,pct}]} */
var tab='home',S=window.STUDENT||null;
var NAV=[['home','الرئيسية','home'],['les','الدروس','cur'],['hw','الواجبات','hw'],['ex','الاختبارات','pap'],['res','النتائج','rep']];
var TITLES={les:'الدروس والمنهج',hw:'الواجبات',ex:'الاختبارات',res:'نتائجي',me:'ملفي'};
function graded(){return S.exams.filter(function(e){return typeof e.score==='number'})}
function avg(){var g=graded(),x=g.reduce(function(a,e){return a+e.max},0);return x?Math.round(g.reduce(function(a,e){return a+e.score},0)/x*100):null}
function byDate(k){return function(a,b){return a[k]<b[k]?-1:1}}
function day(d){return'<bdi dir="ltr">'+esc(d)+'</bdi>'}
function row(title,sub,end){return'<div class="ln"><div><b>'+esc(title)+'</b><div class="mut">'+sub+'</div></div>'+(end||'')+'</div>'}
function chip(t,c){return'<span class="chip '+c+'">'+t+'</span>'}
function bar(n,p){return'<div><div class="ln" style="border:0;padding:0"><span>'+esc(n)+'</span><b>'+p+'%</b></div><div class="bar"><i style="width:'+Math.max(0,Math.min(100,+p||0))+'%"></i></div></div>'}
function stat(v,l){return'<div class="stat"><b>'+v+'</b><span>'+l+'</span></div>'}
function hwRow(h){return row(h.title,'التسليم '+day(h.due),h.done?chip('تم','ok'):chip('مطلوب','warn'))}
function exRow(e){var done=typeof e.score==='number';return row(e.title,day(e.date),done?'<b class="score"><bdi dir="ltr">'+esc(e.score)+' / '+esc(e.max)+'</bdi></b>':chip('قادم','warn'))}
var V={
 home:function(){var due=S.homework.filter(function(h){return!h.done}).sort(byDate('due')),next=S.exams.filter(function(e){return typeof e.score!=='number'&&e.date>=new Date().toLocaleDateString('en-CA')}).sort(byDate('date'))[0],a=avg(),p=S.attendance.filter(function(x){return x.present}).length;
  return card('<div class="who"><span class="av" aria-hidden="true">'+esc(S.profile.name.charAt(0))+'</span><h2>أهلاً '+esc(S.profile.name)+'</h2></div>')+
  '<div class="stats">'+stat(a===null?'—':a+'%','متوسط درجاتي')+stat(S.attendance.length?p+'/'+S.attendance.length:'—','حضوري')+'</div>'+
  card('<h2>واجبات مطلوبة</h2>'+(due.length?due.slice(0,3).map(hwRow).join('')+btn('tab','كل الواجبات','hw'):empty('مفيش واجبات مطلوبة')))+
  card('<h2>الاختبار القادم</h2>'+(next?exRow(next):empty('مفيش اختبار محدد')))},
 les:function(){return UNITS.map(function(u,i){var L=BOOK.filter(function(l){return l.unit===i+1});return'<details class="card"'+(i?'':' open')+'><summary><h2>الوحدة '+(i+1)+': '+esc(u)+'</h2></summary>'+L.map(function(l){return row(l.num+' '+l.title,l.page?'كتاب الطالب صفحة '+esc(l.page):'')}).join('')+'</details>'}).join('')},
 hw:function(){var L=S.homework.slice().sort(byDate('due'));return card(L.length?L.map(hwRow).join(''):empty('لا توجد واجبات بعد','هتظهر هنا لما المدرس يضيفها.'))},
 ex:function(){var L=S.exams.slice().sort(byDate('date')).reverse();return card(L.length?L.map(exRow).join(''):empty('لا توجد اختبارات بعد'))},
 res:function(){var a=avg();return card('<h2>متوسطي: '+(a===null?'—':a+'%')+'</h2>'+graded().map(function(e){return bar(e.title,Math.round(e.score/e.max*100))}).join(''))+
  (S.skills.length?card('<h2>المهارات</h2>'+S.skills.map(function(s){return bar(s.name,s.pct)}).join('')):'')+
  card('<h2>سجل الحضور</h2>'+(S.attendance.length?S.attendance.slice().sort(byDate('date')).reverse().map(function(x){return'<div class="ln">'+day(x.date)+chip(x.present?'حاضر':'غائب',x.present?'ok':'no')+'</div>'}).join(''):empty('لا يوجد تسجيل حضور')))},
 me:function(){return card(row(S.profile.name,'كود الطالب '+day(S.profile.code))+row('الصف',esc(S.profile.grade)))+card('<h3>المظهر</h3>'+seg(THEMES.map(function(t){return tg('theme',t[1],t[0],theme===t[0])}).join(''),'المظهر'))+(window.signOut?btn('logout','تسجيل الخروج','','bad'):'')}
};
function render(){
 $('nav').hidden=$('me').hidden=!S;
 if(!S&&window.authView){window.authView();paintTheme();return}
 if(!S){$('main').innerHTML=card(empty('حساب الطالب لم يُفعّل بعد','تسجيل الدخول هيشتغل بعد ربط التطبيق بقاعدة بيانات آمنة.'));paintTheme();return}
 $('nav').innerHTML=NAV.map(function(t){return'<button data-a="tab" data-v="'+t[0]+'" aria-pressed="'+(tab===t[0])+'">'+ico(t[2])+'<span>'+t[1]+'</span></button>'}).join('');
 $('me').setAttribute('aria-pressed',tab==='me');
 $('main').innerHTML=(tab==='home'?'':pageHead(TITLES[tab],tab==='me'?'home':''))+V[tab]();paintTheme()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;
 if(b.dataset.a==='theme'){setTheme(b.dataset.v);return}
 if(b.dataset.a!=='tab')return;var v=b.dataset.v;if(v!==tab){location.hash=v==='home'?'':v}});
/* التنقل بالرابط، فزر الرجوع في الموبايل يشتغل */
function route(){var h=location.hash.slice(1);tab=S&&V[h]?h:'home';render();scrollTo(0,0);var m=$('main');m.classList.remove('enter');void m.offsetWidth;m.classList.add('enter')}
window.addEventListener('hashchange',route);route();
