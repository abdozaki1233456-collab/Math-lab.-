/* Smart Revision: الدروس الأقل من 80%، تدريب بإجابة فورية، ثم اختبار قصير. التصحيح والنقاط في الخادم. */
var RV=null;
function rvTitle(id){var l=book().find(function(x){return x.id===id});return l?l.num+' '+l.title:id}
function rvNeed(){return Object.keys(S.quiz||{}).filter(function(k){var q=S.quiz[k];return q.tries.length&&best(q).score/best(q).total<.8}).length}
/* الكارت ما يظهرش قبل تشغيل ملف 009 على Supabase */
function revCard(){if(!window.Api)return'';var s=S;if(s.rvOk===undefined){s.rvOk=false;Api.rpc('revision_list').then(function(){s.rvOk=true;if(S===s&&tab==='home')render()},function(){})}if(!s.rvOk)return'';var n=rvNeed();return card('<h2>المراجعة الذكية</h2><p class="mut">'+(n?'عندك '+n+' من الدروس محتاجة مراجعة.':'مفيش دروس محتاجة مراجعة دلوقتي.')+'</p>'+btn('tab','افتح المراجعة','rev',n?'go':''))}
function openRev(id){var v=RV={id:id||null},done=function(k){return function(x){if(RV!==v)return;v[k]=x;if(k==='err')v.err=errText(x);render()}};
 Api.rpc('revision_list').then(done('list'),done('err'));if(id)Api.rpc('revision_get',{l:id}).then(done('data'),done('err'))}
function rvCompare(b,a){return bar('قبل المراجعة',b)+bar('بعد المراجعة',a)+'<p class="'+(a>b?'ok':'mut')+'">'+(a>b?'اتحسنت '+(a-b)+'%':a===b?'نفس المستوى':'راجع التدريبات وحاول تاني')+'</p>'}
function revView(){if(!RV||RV.err)return card('<p class="bad" role="alert">'+esc(RV&&RV.err||'تعذر التحميل')+'</p>');
 if(!RV.list)return card('<p>جاري التحميل…</p>');
 if(!RV.list.length)return card(empty('مفيش دروس محتاجة مراجعة','لما تجيب أقل من 80% في اختبار درس هيظهر هنا.'));
 return RV.list.map(function(x){return card('<h2>'+esc(rvTitle(x.lesson))+'</h2>'+(x.done?'<div>'+chip('تمت المراجعة','ok')+'</div>':'')+
  (x.after===null?'<p class="mut">أعلى درجة في اختبار الدرس '+ltr(x.before+'%')+'</p>':rvCompare(+x.before,+x.after))+
  (x.ready?btn('tab',x.done?'راجع تاني':'ابدأ المراجعة','r-'+x.lesson,x.done?'':'go'):'<p class="mut">تدريبات الدرس ده لسه بتتجهز. راجع كتاب الطالب.</p>'))}).join('')}
function rvQ(q,i,name){return'<fieldset style="border:0;padding:0;margin:0"><legend><b>'+(i+1)+'. '+mathQ(q.q)+'</b></legend>'+q.options.map(function(o,j){return'<label class="chk"><input type="radio" name="'+name+i+'" value="'+j+'" required><span>'+opt(o)+'</span></label>'}).join('')+'</fieldset>'}
function revLesson(){if(!RV||RV.err)return card('<p class="bad" role="alert">'+esc(RV&&RV.err||'تعذر التحميل')+'</p>'+btn('tab','رجوع','rev','go'));
 var d=RV.data,r=RV.result,x=(RV.list||[]).find(function(y){return y.lesson===RV.id});
 if(r)return card('<h2>'+(r.score/r.total>=PASS?'برافو، خلصت المراجعة':'محتاج تراجع تاني')+'</h2><p>درجتك '+ltr(r.score+' / '+r.total)+'</p>'+rvCompare(+r.before,+r.after)+btn('tab','رجوع للمراجعة','rev','go'));
 if(!d||!RV.list)return card('<p>جاري التحميل…</p>');
 var l=book().find(function(y){return y.id===RV.id}),head=card('<h2>'+esc(rvTitle(RV.id))+'</h2>'+(l&&l.page?'<p class="mut">ذاكر الأول من كتاب الطالب صفحة '+esc(l.page)+'.</p>':''));
 if(!x||!d.check.length)return head+card(empty('المراجعة مش متاحة للدرس ده','ارجع لقائمة المراجعة.'));
 if(!RV.quiz)return head+d.practice.map(function(q,i){return card(rvQ(q,i,'p')+'<p id="pf'+i+'" role="status"></p>')}).join('')+card(x.left?btn('rvcheck','ابدأ الاختبار القصير','','go'):'<p class="mut">خلصت محاولات النهارده. ارجع بكرة.</p>');
 return head+'<form id="rvf" style="display:contents">'+d.check.map(function(q,i){return card(rvQ(q,i,'c'))}).join('')+'<button class="go">تسليم الاختبار</button></form>'}
document.addEventListener('change',function(e){var t=e.target,m=/^p(\d+)$/.exec(t.name||'');if(!m||!RV||!RV.data)return;var q=RV.data.practice[+m[1]],ok=+t.value===q.answer,p=$('pf'+m[1]);p.className=ok?'ok':'bad';p.textContent=ok?'إجابة صحيحة':'مش صح، حاول تاني'});
document.addEventListener('click',function(e){if(e.target.closest('[data-a=rvcheck]')){RV.quiz=true;render();scrollTo(0,0)}});
document.addEventListener('submit',function(e){var f=e.target;if(f.id!=='rvf')return;e.preventDefault();var b=f.querySelector('button'),v=RV;b.disabled=true;
 var a=v.data.check.map(function(q,i){return+f.querySelector('[name=c'+i+']:checked').value});
 Api.rpc('revision_submit',{l:v.id,a:a}).then(function(r){return Api.rpc('my_xp').catch(function(){return S.xp}).then(function(x){S.xp=x;v.result=r;if(RV===v){render();scrollTo(0,0)}})}).catch(function(x){b.disabled=false;toast(errText(x),true)})});
