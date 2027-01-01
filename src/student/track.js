/* المتابعة الذكية للمدرس: ملف الطالب، قواعد المتابعة، خطط التحسن، التقرير. كل الأرقام من بيانات الخادم. */
var T=null,tErr='',view=null,planErr=false,editRules=false;
var DEF={avg:60,abs:3,hw:2,drop:15};
function rules(){var r={};try{r=JSON.parse(localStorage.getItem('mathlab_follow_rules'))||{}}catch(e){}return{avg:r.avg||DEF.avg,abs:r.abs||DEF.abs,hw:r.hw||DEF.hw,drop:r.drop||DEF.drop}}
function today(){return new Date().toLocaleDateString('en-CA')}
function all(path){var out=[];function page(n){return Api.call('/rest/v1/'+path+'&limit=1000&offset='+n).then(function(r){out=out.concat(r);return r.length===1000?page(n+1000):out})}return page(0)}
function loadTrack(){tErr='';return Promise.all([
 all('marks?select=test_id,student_id,scores&order=test_id,student_id'),all('tests?select=id,grade,name,date,skills&order=date,id'),
 all('sessions?select=id,date&order=id'),all('attendance?select=session_id,student_id,present&order=session_id,student_id'),
 all('homework?select=id,grade,title,due&order=due,id'),all('homework_status?select=homework_id,student_id,done&order=homework_id,student_id'),
 all('quiz_attempts?select=student_id,lesson,score,total,created_at&order=created_at').catch(function(){return[]}),
 all('study_plans?select=*&order=created_at,id').then(function(r){planErr=false;return r},function(){planErr=true;return[]}),
 all('plan_notes?select=plan_id,note&order=plan_id').catch(function(){return[]})]).then(function(x){
 T={marks:x[0],tests:x[1],sessions:x[2],att:x[3],hw:x[4],hs:x[5],quiz:x[6],plans:x[7],notes:x[8]};draw()},function(e){tErr=errText(e);draw()})}
function mean(a){return a.length?Math.round(a.reduce(function(x,y){return x+y},0)/a.length):null}
function info(s){var tests=[],skills={},dates={},hwd={},tracked={};
 T.tests.forEach(function(t){var m=T.marks.find(function(x){return x.test_id===t.id&&x.student_id===s.id});if(!m)return;var sc=0,mx=0;
  t.skills.forEach(function(k,i){var v=m.scores[i];if(v===null||v===undefined||v==='')return;sc+=+v;mx+=+k.m;var o=skills[k.n]||(skills[k.n]={s:0,m:0});o.s+=+v;o.m+=+k.m});
  if(mx)tests.push({name:t.name,date:t.date,score:sc,max:mx,pct:Math.round(100*sc/mx)})});
 T.sessions.forEach(function(x){dates[x.id]=x.date});
 var att=T.att.filter(function(a){return a.student_id===s.id}).map(function(a){return{date:dates[a.session_id]||'',present:a.present}}).sort(function(a,b){return a.date<b.date?-1:1});
 /* الواجب بيتحسب متأخر بس لو المدرس سجّل تسليمه لحد على الأقل، عشان واجب لسه ما اتعلّمش ما يظلمش حد */
 T.hs.forEach(function(x){if(x.done)tracked[x.homework_id]=1;if(x.student_id===s.id&&x.done)hwd[x.homework_id]=1});
 var hw=T.hw.filter(function(h){return h.grade===s.grade}).map(function(h){return{title:h.title,due:h.due,state:hwd[h.id]?'done':h.due<today()&&tracked[h.id]?'late':'open'}});
 var p=tests.map(function(t){return t.pct}),recent=p.length>=3?mean(p.slice(-2)):null,prior=p.length>=3?mean(p.slice(0,-2)):null;
 var o={tests:tests,avg:mean(p),att:att,present:att.filter(function(a){return a.present}).length,absLast:att.slice(-8).filter(function(a){return!a.present}).length,
  hw:hw,done:hw.filter(function(h){return h.state==='done'}).length,late:hw.filter(function(h){return h.state==='late'}).length,
  skills:Object.keys(skills).map(function(n){return{n:n,pct:Math.round(100*skills[n].s/skills[n].m)}}).sort(function(a,b){return a.pct-b.pct}),recent:recent,prior:prior,why:[]};
 var R=rules();
 if(p.length>=2&&o.avg<R.avg)o.why.push('متوسطه '+o.avg+'% في '+p.length+' اختبارات');
 if(o.absLast>=R.abs)o.why.push('غاب '+o.absLast+' من آخر '+Math.min(8,att.length)+' حصص');
 if(o.late>=R.hw)o.why.push(o.late+' واجبات ما اتسلمتش');
 if(prior!==null&&prior-recent>=R.drop)o.why.push('تراجع من '+prior+'% إلى '+recent+'%');
 return o}
function pct(v){return v===null?'—':v+'%'}
function row(a,b,c){return'<div class="ln"><div><b>'+a+'</b>'+(c?'<div class="mut">'+c+'</div>':'')+'</div><span>'+b+'</span></div>'}
function meter(n,v){return'<div>'+row(esc(n),v+'%')+'<div style="height:8px;background:var(--sunken);border-radius:9px"><div style="height:8px;width:'+v+'%;border-radius:9px;background:var('+(v<60?'--no':'--ok')+')"></div></div></div>'}
function chart(L){if(L.length<2)return'<p class="mut">محتاج اختبارين على الأقل عشان يظهر التطور.</p>';
 var x=function(i){return 30+i*(280/(L.length-1))},y=function(v){return 110-v};
 return'<svg viewBox="0 0 330 130" direction="ltr" role="img" aria-label="تطور الدرجات من '+L[0].pct+'% إلى '+L[L.length-1].pct+'%" style="width:100%">'+
  [0,50,100].map(function(v){return'<line x1="30" x2="310" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".2"/><text x="2" y="'+(y(v)+4)+'" font-size="10" fill="currentColor">'+v+'</text>'}).join('')+
  '<polyline fill="none" stroke="var(--pri-ink)" stroke-width="2.5" points="'+L.map(function(t,i){return x(i)+','+y(t.pct)}).join(' ')+'"/>'+
  L.map(function(t,i){return'<circle cx="'+x(i)+'" cy="'+y(t.pct)+'" r="4" fill="var(--pri-ink)"/>'}).join('')+'</svg><p class="mut">من الأقدم (يسار) للأحدث (يمين)</p>'}
var HS={done:'<span class="chip ok">اتسلم</span>',late:'<span class="chip no">متأخر</span>',open:'<span class="chip">لسه</span>'};

/* ---------- قائمة المتابعة ---------- */
function followCard(){if(tErr)return card('<h2>يحتاجون متابعة</h2><p class="bad">'+esc(tErr)+'</p>'+btn('t_reload','حاول تاني',''));
 if(!T)return card('<h2>يحتاجون متابعة</h2><p class="mut">بنحسب…</p>');var R=rules();
 var L=list.map(function(s){return{s:s,i:info(s)}}).filter(function(x){return x.i.why.length}).sort(function(a,b){return b.i.why.length-a.i.why.length});
 var num=function(id,t,v,mn,mx){return'<label>'+t+'<input id="'+id+'" type="number" inputmode="numeric" min="'+mn+'" max="'+mx+'" value="'+v+'" required></label>'};
 return card('<h2>يحتاجون متابعة ('+L.length+')</h2>'+(L.length?L.map(function(x){return'<div class="ln"><div><b>'+esc(x.s.name)+'</b><div class="mut">'+x.i.why.map(esc).join('، ')+'</div></div>'+btn('t_file','الملف',x.s.id)+'</div>'}).join(''):empty('مفيش طلاب محتاجين متابعة دلوقتي'))+
  (editRules?'<form id="t_rules" style="display:contents">'+num('ra','متوسط أقل من % (من اختبارين فأكثر)',R.avg,1,100)+num('rb','غياب من آخر 8 حصص',R.abs,2,8)+num('rc','عدد واجبات ما اتسلمتش',R.hw,2,50)+num('rd','تراجع آخر اختبارين بنقاط %',R.drop,5,100)+'<button class="go">حفظ المعايير</button></form>':btn('t_edit','تعديل معايير المتابعة','')))}

/* ---------- ملف الطالب ---------- */
function lessonsOf(g){if(g==='g6')return BOOK6.map(function(l){return{id:l.id,t:l.num+' '+l.title}});return BOOK.map(function(l){return{id:l.id,t:l.num+' '+l.title}})}
function skillNow(s,name,from){var a=0,b=0;T.tests.forEach(function(t){if(t.date<from)return;var m=T.marks.find(function(x){return x.test_id===t.id&&x.student_id===s.id});if(!m)return;t.skills.forEach(function(k,i){var v=m.scores[i];if(k.n===name&&v!==null&&v!==undefined&&v!==''){a+=+v;b+=+k.m}})});return b?Math.round(100*a/b):null}
function planBox(s,i){if(planErr)return card('<h2>خطة التحسن</h2><p class="mut">لازم تشغّل ملف <span class="m">004_plans.sql</span> على Supabase الأول.</p>');
 var L=T.plans.filter(function(p){return p.student_id===s.id}),ls=lessonsOf(s.grade);
 return card('<h2>خطة التحسن</h2>'+(L.length?L.slice().reverse().map(function(p){var from=p.created_at.slice(0,10),now=skillNow(s,p.skill,from),n=T.notes.find(function(x){return x.plan_id===p.id}),
   q=T.quiz.filter(function(a){return a.student_id===s.id&&a.lesson===p.lesson&&a.created_at.slice(0,10)>=from}).map(function(a){return Math.round(100*a.score/a.total)});
  return'<div class="card">'+row(esc(p.skill),p.status==='done'?'<span class="chip ok">اتقفلت</span>':'<span class="chip warn">شغالة</span>','متابعة يوم '+esc(p.due))+
   '<p>'+(p.lesson_title?'مراجعة: '+esc(p.lesson_title)+'<br>':'')+(p.task?'التكليف: '+esc(p.task):'')+'</p>'+
   row('قبل الخطة',pct(p.baseline))+row('بعدها (من الاختبارات)',pct(now))+(q.length?row('أعلى درجة في اختبار الدرس',Math.max.apply(null,q)+'%'):'')+row('الهدف',p.target+'%',now===null?'لسه مفيش اختبار بعد الخطة':now>=p.target?'اتحقق الهدف':'لسه ما اتحققش')+
   (n?'<p class="mut">ملاحظاتك: '+esc(n.note)+'</p>':'')+(p.status==='open'?btn('t_close','قفل الخطة',p.id):'')+'</div>'}).join(''):'<p class="mut">مفيش خطط لسه.</p>')+
  '<form id="t_plan" style="display:contents"><h3>خطة جديدة</h3><label>المهارة الضعيفة<input id="ps" list="sk" required maxlength="120" value="'+esc(i.skills.length?i.skills[0].n:'')+'"></label><datalist id="sk">'+i.skills.map(function(k){return'<option value="'+esc(k.n)+'">'}).join('')+'</datalist>'+
  '<label>الدرس المطلوب مراجعته<select id="pl"><option value="">بدون</option>'+ls.map(function(l){return'<option value="'+l.id+'">'+esc(l.t)+'</option>'}).join('')+'</select></label>'+
  '<label>واجب أو اختبار إضافي<input id="pt" maxlength="300"></label><label>الهدف %<input id="pg" type="number" min="1" max="100" value="75" required></label><label>ميعاد المتابعة<input id="pd" type="date" min="'+today()+'" required></label>'+
  '<label>ملاحظاتك (الطالب مش بيشوفها)<textarea id="pn" maxlength="1000"></textarea></label><button class="go">حفظ الخطة</button></form>')}
function head(s){return row('الصف',GR[s.grade])+row('كود الدخول','<span class="m">'+esc(s.code||'لسه')+'</span>')+row('موافقة ولي الأمر',esc(s.guardian_consent_at||'مش مسجلة'))}
function sections(s,i){return card('<h2>تطور المستوى</h2>'+chart(i.tests)+(i.prior!==null?row('متوسط الاختبارات السابقة',pct(i.prior))+row('متوسط آخر اختبارين',pct(i.recent)):''))+
 card('<h2>تحليل المهارات</h2>'+(i.skills.length?i.skills.map(function(k){return meter(k.n,k.pct)}).join(''):empty('مفيش درجات مسجلة')))+
 card('<h2>الاختبارات</h2>'+(i.tests.length?i.tests.slice().reverse().map(function(t){return row(esc(t.name),'<bdi dir="ltr">'+t.score+' / '+t.max+'</bdi> ('+t.pct+'%)',esc(t.date))}).join(''):empty('مفيش اختبارات')))+
 card('<h2>الحضور</h2>'+(i.att.length?row('حضر',i.present)+row('غاب',i.att.length-i.present)+i.att.filter(function(a){return!a.present}).slice(-8).map(function(a){return row('غياب',esc(a.date))}).join(''):empty('مفيش حصص مسجلة')))+
 card('<h2>الواجبات</h2>'+(i.hw.length?row('اتسلم',i.done)+row('متأخر',i.late)+i.hw.slice().reverse().map(function(h){return row(esc(h.title),HS[h.state],esc(h.due))}).join(''):empty('مفيش واجبات')))}
function fileView(s){var i=info(s);return'<div class="row noprint">'+btn('t_back','رجوع','')+btn('t_report','تقرير الطالب',s.id,'go')+'</div>'+
 card('<h2>'+esc(s.name)+'</h2>'+head(s)+'<div class="stats"><div class="stat"><b>'+pct(i.avg)+'</b><span>متوسط الدرجات</span></div><div class="stat"><b>'+(i.att.length?i.present+'/'+i.att.length:'—')+'</b><span>الحضور</span></div></div>'+(i.why.length?'<p class="bad">محتاج متابعة: '+i.why.map(esc).join('، ')+'</p>':''))+sections(s,i)+planBox(s,i)}
/* ---------- التقرير ---------- */
function reco(id,v){try{if(v===undefined)return localStorage.getItem('mathlab_reco_'+id)||'';localStorage.setItem('mathlab_reco_'+id,v)}catch(e){return''}}
function reportView(s){var i=info(s),strong=i.skills.filter(function(k){return k.pct>=75}),weak=i.skills.filter(function(k){return k.pct<60}),names=function(a){return a.length?a.map(function(k){return esc(k.n)+' ('+k.pct+'%)'}).join('، '):'—'};
 return'<div class="row noprint">'+btn('t_file','رجوع للملف',s.id)+btn('t_print','حفظ PDF / طباعة','','go')+'</div>'+
 card('<h2><bdi dir="ltr" class="brand"><svg viewBox="4 10 94 82" fill="none" stroke-width="9" aria-hidden="true"><path stroke="var(--fg)" d="M8 60L20 54L36 86H94M36 86L54 16H94"/><path stroke="var(--acc)" d="M45 51H82"/></svg>ENG MATH | Abdo Zaki</bdi></h2><p class="mut">الرياضيات بعقلية مهندس</p><h3>تقرير الطالب: '+esc(s.name)+'</h3>'+row('تاريخ التقرير',today())+head(s)+row('متوسط الدرجات',pct(i.avg)))+
 card('<h2>نقاط القوة والضعف</h2><p><b>القوة:</b> '+names(strong)+'</p><p><b>محتاج تقوية:</b> '+names(weak)+'</p>')+sections(s,i)+
 card('<h2>توصيات المدرس</h2><label class="noprint">اكتب التوصيات<textarea id="rc_t" data-id="'+s.id+'" maxlength="1500">'+esc(reco(s.id))+'</textarea></label><p id="rc_p" style="white-space:pre-wrap">'+esc(reco(s.id))+'</p>')}
function trackView(){if(!view)return null;var s=list.find(function(x){return x.id===view.id});
 if(!s){view=null;return null}if(!T)return card('<p class="mut">'+esc(tErr||'بنجيب البيانات…')+'</p>'+btn('t_back','رجوع',''));
 return note()+(view.kind==='report'?reportView(s):fileView(s))}
function go(v){view=v;msg='';draw();scrollTo(0,0)}
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a,v=b.dataset.v;
 if(a==='t_file'){go({id:v,kind:'file'});if(!T)loadTrack()}
 else if(a==='t_report')go({id:v,kind:'report'});
 else if(a==='t_back')go(null);
 else if(a==='t_edit'){editRules=true;draw()}
 else if(a==='t_reload'){tErr='';draw();loadTrack()}
 else if(a==='t_print'){document.documentElement.setAttribute('data-theme','light');print();paintTheme()}
 else if(a==='t_close'){b.disabled=true;Api.call('/rest/v1/study_plans?id=eq.'+v,{method:'PATCH',body:{status:'done'}}).then(loadTrack,fail)}});
document.addEventListener('input',function(e){if(e.target.id==='rc_t'){reco(e.target.dataset.id,e.target.value);$('rc_p').textContent=e.target.value}});
document.addEventListener('submit',function(e){var id=e.target.id;if(id==='t_rules'){e.preventDefault();try{localStorage.setItem('mathlab_follow_rules',JSON.stringify({avg:+$('ra').value,abs:+$('rb').value,hw:+$('rc').value,drop:+$('rd').value}))}catch(x){}editRules=false;draw();toast('اتحفظت المعايير');return}
 if(id!=='t_plan')return;e.preventDefault();var s=list.find(function(x){return x.id===view.id}),i=info(s),skill=$('ps').value.trim(),k=i.skills.find(function(x){return x.n===skill}),sel=$('pl'),note_=$('pn').value.trim(),b=e.target.querySelector('button');b.disabled=true;
 Api.call('/rest/v1/study_plans',{method:'POST',prefer:'return=representation',body:{student_id:s.id,skill:skill,lesson:sel.value||null,lesson_title:sel.value?sel.options[sel.selectedIndex].text:null,task:$('pt').value.trim(),target:+$('pg').value,due:$('pd').value,baseline:k?k.pct:null}})
  .then(function(r){return note_?Api.call('/rest/v1/plan_notes',{method:'POST',body:{plan_id:r[0].id,note:note_}}):null}).then(function(){return loadTrack().then(function(){toast('اتحفظت الخطة')})},function(x){b.disabled=false;fail(x)})});
