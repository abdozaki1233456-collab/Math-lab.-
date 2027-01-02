/* واجهة الطالب. بتقرأ من كائن واحد يخص طالب واحد (S) وبس؛ مفيش أي قراءة من بيانات المدرس.
   بعد تفعيل الحسابات، الكائن ده هييجي من الخادم بعد تسجيل الدخول:
   {profile:{name,code,grade}, homework:[{title,due,done}], exams:[{title,date,max,score|null}], attendance:[{date,present}], skills:[{name,pct}]} */
var tab='home',param='',S=window.STUDENT||null;
var NAV=[['home','الرئيسية','home'],['les','الدروس','cur'],['hw','الواجبات','hw'],['ex','الاختبارات','pap'],['res','النتائج','rep']];
var TITLES={les:'الدروس والمنهج',hw:'الواجبات',ex:'الاختبارات',res:'نتائجي',me:'ملفي',quiz:'اختبار الدرس',rev:'المراجعة الذكية',revq:'مراجعة درس',cert:'شهادتي'};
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
/* الإنجاز: الدرس بيتحسب لما أعلى محاولة في اختباره تبقى 60% أو أكتر */
var PASS=.6,UNAME=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة'],QZ=null;
function isG6(){return/السادس/.test(S.profile.grade)}
/* دروس صف الطالب: سادسة معرفاتها s1-1 … وأولى l1-1 … */
function units(){return isG6()?UNITS6:UNITS}
function book(){return isG6()?BOOK6:BOOK}
function quiz(id){return S.quiz&&S.quiz[id]||null}
function best(q){return q.tries.reduce(function(b,t){return!b||t.score/t.total>b.score/b.total?t:b},null)}
function passed(id){var q=quiz(id),b=q&&best(q);return!!b&&b.score/b.total>=PASS}
function lessons(u){return book().filter(function(l){return u==='all'||l.unit===+u})}
function doneCount(L){return L.filter(function(l){return passed(l.id)}).length}
function progress(label,L){var n=doneCount(L);return bar(label+' ('+n+' من '+L.length+' دروس)',Math.round(n/L.length*100))}
function ltr(t){return'<bdi dir="ltr">'+t+'</bdi>'}
function mathQ(t){var C='[A-Za-z0-9(){}|−+×÷=<>\\/.,%∈∉⊂⊄∪∩ϕ∠°⊥≤≥²]';
 return esc(t).replace(new RegExp(C+'+(?: '+C+'+)*','g'),function(m){return/[A-Za-z−+×÷=|{∈∉⊂∪∩\/∠°≤≥]|\(\d|\d, /.test(m)?(m.length<=18?'<span style="white-space:nowrap">'+ltr(m)+'</span>':ltr(m)):m})}
function opt(t){return/[\u0621-\u064A]/.test(t)?mathQ(t):ltr(esc(t))}
function lessonRow(l){var q=quiz(l.id),b=q&&best(q),sub=(l.page?'كتاب الطالب صفحة '+esc(l.page):'')+(b?' <span style="display:inline-block">· أعلى درجة '+ltr(b.score+' / '+b.total)+'</span>':'');
 return row(l.num+' '+l.title,sub,!q?'':'<div style="flex:none;display:flex;flex-direction:column;align-items:center;gap:var(--s2)">'+(passed(l.id)?chip('تم','ok'):'')+btn('tab',q.tries.length>=3?'مراجعة':q.tries.length?'إعادة':'اختبار','q-'+l.id,passed(l.id)?'':'go')+'</div>')}
function tries(){var out=[];Object.keys(S.quiz||{}).forEach(function(id){S.quiz[id].tries.forEach(function(t){out.push({id:id,t:t})})});
 return out.sort(function(a,b){return a.t.at<b.t.at?1:-1})}
function certs(){var got=units().map(function(u,i){return String(i+1)}).concat('all').filter(function(u){return doneCount(lessons(u))===lessons(u).length});
 return got.map(function(u){return btn('tab',u==='all'?'شهادة إتمام المنهج':'شهادة الوحدة '+UNAME[u-1],'cert-'+u,'go')}).join('')}
/* اختبار الدرس: الأسئلة من الخادم بدون الإجابات، والتصحيح هناك */
function openQuiz(id){QZ={id:id};Api.rpc('quiz_get',{l:id}).then(function(d){if(QZ&&QZ.id===id){QZ.data=d;render()}},function(e){if(QZ&&QZ.id===id){QZ.err=errText(e);render()}})}
function quizView(){var l=book().find(function(x){return x.id===QZ.id}),d=QZ.data,r=QZ.result;
 if(QZ.err)return card('<p class="bad" role="alert">'+esc(QZ.err)+'</p>'+btn('tab','رجوع للدروس','les','go'));
 if(r)return card('<h2>'+(r.score/r.total>=PASS?'برافو، نجحت':'محتاج تحاول تاني')+'</h2><p>درجتك '+ltr(r.score+' / '+r.total)+'</p><p class="mut">'+(r.left?'فاضلك '+r.left+' محاولة.':'خلصت المحاولات. تقدر تراجع الإجابات.')+'</p>'+(r.left&&r.score<r.total?btn('again','حاول تاني','','go'):'')+(!r.left?btn('again','مراجعة الإجابات',''):'')+btn('tab','رجوع للدروس','les'));
 if(!d)return card('<p>جاري التحميل…</p>');
 var review=!d.left;
 return'<form id="quiz" style="display:contents">'+card('<h2>'+esc(l?l.title:'')+'</h2><p class="mut">'+(review?'الإجابة الصحيحة متعلّمة.':'محاولاتك الباقية: '+d.left+'. النجاح من 60%.')+'</p>')+
  d.questions.map(function(q,i){return card('<fieldset style="border:0;padding:0;margin:0"><legend><b>'+(i+1)+'. '+mathQ(q.q)+'</b></legend>'+q.options.map(function(o,j){return'<label class="chk"><input type="radio" name="q'+i+'" value="'+j+'"'+(review?' disabled'+(q.answer===j?' checked':''):' required')+'><span>'+opt(o)+'</span></label>'}).join('')+'</fieldset>')}).join('')+
  (review?'':'<button class="go">تسليم الإجابات</button>')+'</form>'}
/* الشهادة: صورة يقدر الطالب ينزلها */
if(window.document&&document.fonts){document.fonts.load("700 40px 'IBM Plex Sans Arabic'",'شهادة');document.fonts.load('700 40px Sora','ENG')}
function certImage(u){var c=document.createElement('canvas');c.width=1200;c.height=850;var x=c.getContext('2d'),L=lessons(u),when='';
 L.forEach(function(l){var t=quiz(l.id).tries.find(function(t){return t.score/t.total>=PASS});if(t&&t.at>when)when=t.at});
 function text(t,y,s,col){x.fillStyle=col||'#0d1b36';x.font='700 '+s+"px "+(/^[A-Z ]+$/.test(t)?'Sora,':'')+"'IBM Plex Sans Arabic',system-ui,sans-serif";x.fillText(t,600,y,1060)}
 x.fillStyle='#fff';x.fillRect(0,0,1200,850);x.strokeStyle='#0d1b36';x.lineWidth=16;x.strokeRect(30,30,1140,790);x.strokeStyle='#9a7b3c';x.lineWidth=3;x.strokeRect(55,55,1090,740);
 x.direction='rtl';x.textAlign='center';
 x.save();x.translate(549,66);x.lineWidth=9;x.lineCap='butt';x.lineJoin='miter';x.strokeStyle='#0d1b36';x.stroke(new Path2D('M8 60L20 54L36 86H94M36 86L54 16H94'));x.strokeStyle='#9a7b3c';x.stroke(new Path2D('M45 51H82'));x.restore();
 text('شهادة إنجاز',225,66);text('تُمنح للطالب/ة',295,34);text(S.profile.name,385,60);
 text(u==='all'?'لإتمام منهج الرياضيات كاملًا':'لإتمام الوحدة '+UNAME[u-1]+': '+units()[u-1],470,36);
 text(S.profile.grade,535,30);text(new Date(when).toLocaleDateString('en-CA'),620,28);x.direction='ltr';text('ENG MATH',705,40);text('BY ABDO ZAKI',735,20,'#7a6230');x.direction='rtl';text('الرياضيات بعقلية مهندس',775,24,'#146c73');
 return c.toDataURL('image/png')}
function certView(u){if(!(u==='all'||units()[u-1])||doneCount(lessons(u))!==lessons(u).length)return card(empty('الشهادة لسه','خلّص كل دروس الوحدة الأول.'));
 var src=certImage(u);return card('<img alt="شهادة إنجاز '+esc(S.profile.name)+'" src="'+src+'" style="width:100%;height:auto"><a class="dl" download="mathlab-certificate.png" href="'+src+'">تنزيل الشهادة</a>')}
/* المستوى والنقاط: لو ملف 005 لسه ما اتشغلش الكارت ما بيظهرش */
/* المتصدرين: أول 3 وترتيبي فقط، وبتظهر لما المدرس يفعّلها */
function boardCard(){var b=S.board;if(!b||!b.top)return'';var m=b.mine,inTop=b.top.some(function(x){return x.me});
 return card('<h2>متصدرين '+PER[b.period]+'</h2>'+(b.top.length?b.top.map(function(x){return row((+x.rank)+'. '+x.name+(x.me?' (انت)':''),'','<b>'+ltr(+x.points+' XP')+'</b>')}).join(''):'<p class="mut">لسه محدش جمع نقاط. ابدأ انت.</p>')+
  (inTop?'':'<p class="mut">'+(m?'ترتيبك '+ltr(+m.rank)+' من '+ltr(+b.count)+'، ومعاك '+ltr(+m.points+' XP')+'.':'حل اختبار درس أو احضر الحصة عشان تدخل الترتيب.')+'</p>'))}
function xpCard(){var x=S.xp;if(!x)return'';var t=+x.total||0,l=level(t);
 return card('<div class="ln" style="border:0;padding:0"><h2>المستوى '+l.n+'</h2><b class="score">'+ltr(t+' XP')+'</b></div>'+bar('للمستوى '+(l.n+1)+': باقي '+(l.next-t)+' نقطة',l.pct)+
  '<details><summary>نقاطي جت منين؟</summary>'+Object.keys(XPK).filter(function(k){return x.items&&x.items[k]}).map(function(k){var i=x.items&&x.items[k]||{};return row(XPK[k],'العدد '+(+i.n||0),'<b>'+ltr(+i.points||0)+'</b>')}).join('')+'</details>')}
function badgeCard(){var b=S.xp&&S.xp.badges;if(!b)return'';var got=earned(b);
 return card('<h2>شاراتي ('+got.length+' من '+Object.keys(BDG).length+')</h2><ul class="bdgs">'+Object.keys(BDG).map(function(k){var on=got.indexOf(k)>=0,i=b[k]||{};
  return'<li class="bdg'+(on?' on':'')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2l4 6 4-6M12 8a7 7 0 1 0 0 14 7 7 0 0 0 0-14z"/>'+(on?'<path d="M9 15l2 2 4-4"/>':'')+'</svg><b>'+BDG[k][0]+'</b><span class="mut">'+BDG[k][1]+'</span><span class="st">'+(on?'حصلت عليها':ltr(Math.min(+i.have||0,+i.need)+' / '+(+i.need)))+'</span></li>'}).join('')+'</ul>')}
/* التحديات الذكية: محاولة واحدة. النتيجة والشرح تظهر لما الخادم يبعت الإجابة */
function chWhere(id){if(!id)return'';if(id.charAt(0)==='u')return'الوحدة '+(+id.slice(1));var l=book().filter(function(x){return x.id===id})[0];return l?'درس: '+esc(l.title):''}
function chOne(c){var shown=c.answer!==undefined,ok=shown&&c.mine===c.answer;
 var head='<div class="ln" style="border:0;padding:0"><b>'+(c.title?esc(c.title):span(c))+'</b>'+chip(LVL[c.level]||'',c.level===1?'ok':c.level===2?'warn':'no')+'</div>'+
  '<div class="mut">'+[CAT[c.category],chWhere(c.lesson),c.reward?(+c.reward)+' نقطة':''].filter(Boolean).join(' · ')+'</div>'+(c.description?'<div class="mut">'+esc(c.description)+'</div>':'')+'<p><b>'+mathQ(c.q)+'</b></p>';
 if(shown)return'<div class="chd">'+head+c.options.map(function(o,i){return'<div class="'+(i===c.answer?'ok':'mut')+'">'+opt(o)+(i===c.answer?' ✓':'')+(i===c.mine?' (اختيارك)':'')+'</div>'}).join('')+'<p role="status">'+(c.mine===null?chip('ما شاركتش','warn'):ok?chip('إجابتك صح','ok')+(c.reward?' <b>+'+(+c.reward)+' نقطة</b>':''):chip('إجابتك غلط','no'))+'</p>'+(c.explanation?'<p class="mut">الشرح: '+mathQ(c.explanation)+'</p>':'')+'</div>';
 if(c.mine!==null)return'<div class="chd">'+head+'<p class="ok" role="status">اتسجلت إجابتك. النتيجة والنقاط يوم '+esc(until(c.ends))+'</p></div>';
 if(!c.open)return'<div class="chd">'+head+'<p>'+chip('متوقف','warn')+'</p></div>';
 return'<form class="chf" data-id="'+esc(c.id)+'">'+head+'<div class="mut">ينتهي '+esc(until(c.ends))+' · محاولة واحدة'+(c.instant?' · النتيجة فورًا':'')+'</div>'+c.options.map(function(o,i){return'<label class="chk"><input type="radio" name="a" value="'+i+'" required><span>'+opt(o)+'</span></label>'}).join('')+'<button class="go">إرسال الإجابة</button></form>'}
function chPct(A){return Math.round(A.filter(function(c){return c.mine===c.answer}).length/A.length*100)}
/* السجل: الدرجة لكل تحدي، أفضل النتائج لكل نوع، وتطور الأداء شهريًا */
function chHistory(L){var old=L.filter(function(c){return c.mine!==null||!c.open});if(!old.length)return'';
 var done=L.filter(function(c){return c.mine!==null&&c.answer!==undefined}),ok=done.filter(function(c){return c.mine===c.answer}),pts=ok.reduce(function(t,c){return t+(+c.reward||0)},0);
 var by=function(key){var g={};done.forEach(function(c){var k=key(c);if(k)(g[k]=g[k]||[]).push(c)});return g},cats=by(function(c){return c.category}),months=by(function(c){return String(c.at||c.ends).slice(0,7)});
 var best=Object.keys(cats).sort(function(a,b){return chPct(cats[b])-chPct(cats[a])});
 return'<details class="chh"><summary>سجل التحديات ('+old.length+')</summary>'+(done.length?'<div class="stats">'+stat(ok.length,'نجحت')+stat(done.length-ok.length,'ما نجحتش')+stat(pts,'نقاط التحديات')+'</div>':'')+
  (best.length?'<h3>أفضل نتائجك</h3>'+best.map(function(k){return bar(CAT[k]||k,chPct(cats[k]))}).join(''):'')+
  (done.length?'<h3>تطور أدائك</h3>'+Object.keys(months).sort().slice(-6).map(function(m){return bar(new Date(m+'-15').toLocaleDateString('ar-EG-u-nu-latn',{month:'long',year:'numeric'}),chPct(months[m]))}).join(''):'')+
  '<h3>التحديات</h3>'+old.map(function(c){var shown=c.answer!==undefined,win=shown&&c.mine===c.answer;
   return'<details><summary><span>'+(c.title?esc(c.title):span(c))+'</span>'+(c.mine===null?chip('ما شاركتش','warn'):!shown?chip('في الانتظار','warn'):win?chip((+c.reward||0)+' من '+(+c.reward||0),'ok'):chip('0 من '+(+c.reward||0),'no'))+'</summary>'+chOne(c)+'</details>'}).join('')+'</details>'}
function chCard(){var L=S.ch;if(!L)return'';var now=L.filter(function(c){return c.open});
 return card('<h2>التحديات</h2>'+(now.length?now.map(chOne).join(''):empty('مفيش تحدي دلوقتي'))+chHistory(L))}
document.addEventListener('submit',function(e){var f=e.target;if(!f.classList.contains('chf'))return;e.preventDefault();var b=f.querySelector('button'),v=f.querySelector('input:checked');if(!v)return;b.disabled=true;
 var reload=function(){return Api.rpc('my_challenges').then(function(c){S.ch=c;render()})};
 Api.rpc('challenge_submit',{c:f.dataset.id,a:+v.value}).then(function(){return reload().then(function(){toast('اتسجلت إجابتك');if(Api.rpc)Api.rpc('my_xp').then(function(v){S.xp=v;render()},function(){})})},function(x){
  if(x.code==='network'){b.disabled=false;return toast(errText(x),true)}toast(x.message==='closed'?'التحدي خلص.':'الإجابة دي متسجلة قبل كده.',true);return reload()})});
var V={
 quiz:function(){return quizView()},
  rev:revView,revq:revLesson,
 cert:function(){return certView(tab==='cert'?location.hash.slice(6):'')},
 home:function(){var due=S.homework.filter(function(h){return!h.done}).sort(byDate('due')),next=S.exams.filter(function(e){return typeof e.score!=='number'&&e.date>=new Date().toLocaleDateString('en-CA')}).sort(byDate('date'))[0],a=avg(),p=S.attendance.filter(function(x){return x.present}).length;
  return card('<div class="who"><span class="av" aria-hidden="true">'+esc(S.profile.name.charAt(0))+'</span><h2>أهلاً '+esc(S.profile.name)+'</h2></div>')+chCard()+revCard()+xpCard()+boardCard()+badgeCard()+
  '<div class="stats">'+stat(a===null?'—':a+'%','متوسط درجاتي')+stat(S.attendance.length?p+'/'+S.attendance.length:'—','حضوري')+'</div>'+
  card('<h2>إنجاز المنهج</h2>'+progress('الدروس',book())+btn('tab','كمّل الدروس','les')+certs())+
  ((S.plans||[]).length?card('<h2>خطة المتابعة</h2>'+S.plans.map(function(p){return'<div><b>'+esc(p.skill)+'</b><div class="mut">الهدف '+(+p.target)+'% · المتابعة يوم '+esc(p.due)+'</div>'+(p.lesson_title?'<p>راجع درس: '+esc(p.lesson_title)+'</p>':'')+(p.task?'<p>المطلوب: '+esc(p.task)+'</p>':'')+(p.lesson&&quiz(p.lesson)?btn('tab','اختبار الدرس','q-'+p.lesson):'')+'</div>'}).join('')):'')+
  card('<h2>واجبات مطلوبة</h2>'+(due.length?due.slice(0,3).map(hwRow).join('')+btn('tab','كل الواجبات','hw'):empty('مفيش واجبات مطلوبة')))+
  card('<h2>الاختبار القادم</h2>'+(next?exRow(next):empty('مفيش اختبار محدد')))},
 les:function(){
  var c=certs();return card(progress('إنجاز المنهج',book())+c)+units().map(function(u,i){var L=lessons(i+1);return'<details class="card"'+(i?'':' open')+'><summary><h2>الوحدة '+(i+1)+': '+esc(u)+'</h2></summary>'+progress('إنجاز الوحدة',L)+L.map(lessonRow).join('')+'</details>'}).join('')},
 hw:function(){var L=S.homework.slice().sort(byDate('due'));return card(L.length?L.map(hwRow).join(''):empty('لا توجد واجبات بعد','هتظهر هنا لما المدرس يضيفها.'))},
 ex:function(){var L=S.exams.slice().sort(byDate('date')).reverse();return card(L.length?L.map(exRow).join(''):empty('لا توجد اختبارات بعد'))},
 res:function(){var a=avg();return card('<h2>متوسطي: '+(a===null?'—':a+'%')+'</h2>'+graded().map(function(e){return bar(e.title,Math.round(e.score/e.max*100))}).join(''))+
  (S.skills.length?card('<h2>المهارات</h2>'+S.skills.map(function(s){return bar(s.name,s.pct)}).join('')):'')+
  (tries().length?card('<h2>محاولات اختبارات الدروس</h2>'+tries().map(function(x){var l=book().find(function(b){return b.id===x.id});return row(l?l.num+' '+l.title:x.id,day(x.t.at.slice(0,10)),'<b class="score">'+ltr(x.t.score+' / '+x.t.total)+'</b>')}).join('')):'')+
  card('<h2>سجل الحضور</h2>'+(S.attendance.length?S.attendance.slice().sort(byDate('date')).reverse().map(function(x){return'<div class="ln">'+day(x.date)+chip(x.present?'حاضر':'غائب',x.present?'ok':'no')+'</div>'}).join(''):empty('لا يوجد تسجيل حضور')))},
 me:function(){return card(row(S.profile.name,'كود الطالب '+day(S.profile.code))+row('الصف',esc(S.profile.grade)))+card('<h3>المظهر</h3>'+seg(THEMES.map(function(t){return tg('theme',t[1],t[0],theme===t[0])}).join(''),'المظهر'))+(window.signOut?btn('logout','تسجيل الخروج','','bad'):'')}
};
function render(){
 $('nav').hidden=$('me').hidden=!S;
 if(!S&&window.authView){window.authView();paintTheme();return}
 if(!S){$('main').innerHTML=card(empty('حساب الطالب لم يُفعّل بعد','تسجيل الدخول هيشتغل بعد ربط التطبيق بقاعدة بيانات آمنة.'));paintTheme();return}
 var sec=tab==='quiz'||tab==='cert'?'les':tab==='rev'||tab==='revq'?'home':tab;
 $('nav').innerHTML=NAV.map(function(t){return'<button data-a="tab" data-v="'+t[0]+'" aria-pressed="'+(sec===t[0])+'">'+ico(t[2])+'<span>'+t[1]+'</span></button>'}).join('');
 $('me').setAttribute('aria-pressed',tab==='me');
 $('main').innerHTML=(tab==='home'?'':pageHead(TITLES[tab],tab==='me'?'home':tab==='revq'?'rev':tab==='rev'?'home':sec!==tab?'les':''))+V[tab]();paintTheme()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;
 if(b.dataset.a==='theme'){setTheme(b.dataset.v);return}
 if(b.dataset.a!=='tab')return;var v=b.dataset.v;if(v!==tab){location.hash=v==='home'?'':v}});
/* التنقل بالرابط، فزر الرجوع في الموبايل يشتغل */
function route(){var h=location.hash.slice(1);var m3=/^r-([\w-]+)$/.exec(h);
 if(S&&window.Api&&(m3||h==='rev')){tab=m3?'revq':'rev';openRev(m3&&m3[1]);render();scrollTo(0,0);return}
 var m2=/^(q|cert)-([\w-]+)$/.exec(h);
 if(S&&m2&&(m2[1]==='cert'||window.Api&&quiz(m2[2]))){tab=m2[1]==='q'?'quiz':'cert';if(tab==='quiz')openQuiz(m2[2])}else tab=S&&V[h]&&h!=='quiz'&&h!=='cert'&&h!=='revq'?h:'home';render();scrollTo(0,0);var m=$('main');m.classList.remove('enter');void m.offsetWidth;m.classList.add('enter')}
document.addEventListener('submit',function(e){if(e.target.id!=='quiz')return;e.preventDefault();var f=e.target,b=f.querySelector('button'),id=QZ.id;b.disabled=true;
 var a=QZ.data.questions.map(function(q,i){return+f.querySelector('[name=q'+i+']:checked').value});
 Api.rpc('quiz_submit',{l:id,a:a}).then(function(r){return Promise.all([Api.rpc('quiz_portal'),Api.rpc('my_xp').catch(function(){return S.xp})]).then(function(z){S.quiz=z[0]||{};S.xp=z[1];if(QZ&&QZ.id===id){QZ.result=r;render();scrollTo(0,0)}})}).catch(function(x){b.disabled=false;toast(errText(x),true)})});
document.addEventListener('click',function(e){var b=e.target.closest('[data-a=again]');if(b){openQuiz(QZ.id);render();scrollTo(0,0)}});
window.addEventListener('hashchange',route);route();
