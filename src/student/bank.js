/* بنك الأسئلة (للمدرس): استيراد JSON بمعاينة، ومنع التكرار، وعرض حسب الصف والترم والوحدة والدرس */
var qbL,qbPrev=null,qbSel='',qbOpen=false;
var QBD={easy:'سهل',medium:'متوسط',hard:'صعب'};
function qbKey(x){return x.grade.trim()+'|'+(x.question_text+JSON.stringify(x.options||[])).replace(/[٠-٩]/g,function(d){return d.charCodeAt(0)-1632}).replace(/[\u064B-\u0652\u0640\s]/g,'')}
/* المعادلة اللي فيها حروف إنجليزية تتعرض من الشمال لليمين؛ الباقي زي ما هو */
function qbMath(t){return esc(t).replace(/\(?[A-Za-z0-9٠-٩][A-Za-z0-9٠-٩()+\-−×÷=\/ .^²³√]*[A-Za-z0-9٠-٩)²³]/g,function(m){return/[A-Za-z]/.test(m)&&/[=+\-−×÷\/^]/.test(m)?'<bdo dir="ltr">'+m+'</bdo>':m})}
function qbCheck(x){var bad=[];if(!x||typeof x!=='object')return['ليس سؤالًا'];
 ['id','grade','term','unit','lesson','question_type','question_text','correct_answer'].forEach(function(k){if(typeof x[k]!=='string'||!x[k].trim())bad.push('ناقص '+k)});
 if(!QBD[x.difficulty])bad.push('difficulty لازم easy أو medium أو hard');
 ['options','solution_steps','skill_tags'].forEach(function(k){if(x[k]!=null&&!(Array.isArray(x[k])&&x[k].every(function(s){return typeof s==='string'})))bad.push(k+' لازم قائمة نصوص')});
 if(x.question_type==='multiple_choice'&&!(x.options&&x.options.length>1))bad.push('اختيار من متعدد بدون اختيارات');
 if(x.source!=null&&(typeof x.source!=='object'||Array.isArray(x.source)))bad.push('source غير صحيح');
 if(typeof x.id==='string'&&x.id.trim().length>100)bad.push('id طويل');return bad}
function qbRead(text){var d;try{d=JSON.parse(text.replace(/^\uFEFF/,''))}catch(e){return{error:'الملف مش JSON صحيح.'}}
 if(!d||!Array.isArray(d.items)||!d.items.length)return{error:'الملف لازم يحتوي على قائمة items.'};
 if(String(d.schema_version).split('.')[0]!=='1')return{error:'إصدار الملف (schema_version) غير مدعوم.'};
 if(d.items.length>500)return{error:'أقصى عدد 500 سؤال في الملف.'};
 var ids={},keys={};(qbL||[]).forEach(function(q){ids[q.id]=1;keys[qbKey(q)]=1});
 return{rows:d.items.map(function(x,i){var bad=qbCheck(x),state='bad';
  if(!bad.length){var k=qbKey(x),id=x.id.trim();state=ids[id]||keys[k]?'dup':'new';ids[id]=1;keys[k]=1}
  return{n:i+1,x:x,state:state,bad:bad}})}}
function qbItem(q,extra){var src=q.source||{};
 return'<div style="border-top:1px solid var(--sunken);padding-top:var(--s3)"><div><b>'+qbMath(q.question_text)+'</b></div>'+((q.options||[]).length?'<ol>'+q.options.map(function(o){return'<li>'+qbMath(o)+'</li>'}).join('')+'</ol>':'')+
  '<div class="mut">'+[QBD[q.difficulty],esc((q.skill_tags||[]).join('، '))].filter(Boolean).join(' · ')+'</div><details><summary>الإجابة والحل</summary><p><b>'+qbMath(q.correct_answer)+'</b></p>'+(q.solution_steps||[]).map(function(s){return'<p>'+qbMath(s)+'</p>'}).join('')+
  (src.document?'<p class="mut">المصدر: <bdi>'+esc(src.document)+'</bdi>'+(src.page?' · صفحة '+esc(src.page):'')+(src.question_number?' · سؤال '+esc(src.question_number):'')+'</p>':'')+'</details>'+(extra||'')+'</div>'}
function qbWhere(q){return[q.grade,q.term,q.unit,q.lesson].join(' ← ')}
function bankCard(){if(qbL===undefined)return'';if(!qbL)return card('<h2>بنك الأسئلة</h2>'+empty('لسه مش متفعل','شغّل ملف 011_question_bank.sql على Supabase.'));
 var pv='';
 if(qbPrev){var R=qbPrev.rows,c=function(s){return R.filter(function(r){return r.state===s}).length},n=c('new');
  pv='<h3>معاينة: جديد '+n+' · مكرر '+c('dup')+' · فيه خطأ '+c('bad')+'</h3>'+R.map(function(r){return r.state==='bad'?'<p class="bad">سؤال '+r.n+': '+esc(r.bad.join('، '))+'</p>':qbItem(r.x,'<div class="mut">'+esc(qbWhere(r.x))+'</div>'+(r.state==='new'?'<span class="chip ok">جديد</span>':'<span class="chip warn">مكرر، مش هيتضاف</span>'))}).join('')+
   '<div class="row">'+(n?btn('qb_import','استيراد '+n,'','go'):'')+btn('qb_cancel','إلغاء','')+'</div>'}
 var G={};qbL.forEach(function(q){var k=qbWhere(q);(G[k]=G[k]||[]).push(q)});var K=Object.keys(G).sort(function(a,b){return a.localeCompare(b,'ar',{numeric:true})});if(!G[qbSel])qbSel='';
 return card('<h2>بنك الأسئلة ('+qbL.length+')</h2><details id="qbd"'+(qbOpen?' open':'')+'><summary>استيراد وعرض</summary><label>استيراد ملف JSON<input type="file" id="qbf" accept=".json,application/json"></label>'+pv+
  (K.length?'<label>الدرس<select id="qbs"><option value="">اختار الدرس</option>'+K.map(function(k){return'<option value="'+esc(k)+'"'+(k===qbSel?' selected':'')+'>'+esc(k)+' ('+G[k].length+')</option>'}).join('')+'</select></label>'+(qbSel?G[qbSel].map(function(q){var ok=q.review_status==='reviewed';
    return qbItem(q,'<div class="row">'+(ok?'<span class="chip ok">معتمد</span>':'<span class="chip warn">يحتاج مراجعة</span>'+btn('qb_ok','اعتماد',q.id))+btn('qb_del','حذف',q.id,'bad')+'</div>')}).join(''):''):'<p class="mut">البنك فاضي.</p>')+'</details>')}
function loadBank(){var all=[],page=function(){return Api.call('/rest/v1/question_bank?select=*&order=created_at,id&limit=1000&offset='+all.length).then(function(r){all=all.concat(r);return r.length===1000?page():all})};
 return page().then(function(r){qbL=r},function(){qbL=null}).then(function(){if(!busy)draw()})}
document.addEventListener('toggle',function(e){if(e.target.id==='qbd')qbOpen=e.target.open},true);
document.addEventListener('change',function(e){var t=e.target;
 if(t.id==='qbs'){qbSel=t.value;return draw()}
 if(t.id!=='qbf'||!t.files[0])return;var f=t.files[0];if(f.size>2e6)return toast('الملف أكبر من 2 ميجا.',true);
 var rd=new FileReader();rd.onload=function(){var p=qbRead(rd.result);if(p.error){qbPrev=null;draw();return toast(p.error,true)}qbPrev=p;draw()};rd.readAsText(f)});
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b||b.dataset.a.indexOf('qb_')!==0)return;var a=b.dataset.a,v=b.dataset.v;
 if(a==='qb_cancel'){qbPrev=null;return draw()}
 if(a==='qb_del'&&!confirm('تحذف السؤال من البنك؟'))return;
 b.disabled=true;var err=function(x){b.disabled=false;toast(errText(x),true)},path='/rest/v1/question_bank?id=eq.'+encodeURIComponent(v);
 if(a==='qb_import')return Api.rpc('qb_import',{items:qbPrev.rows.filter(function(r){return r.state==='new'}).map(function(r){return r.x})}).then(function(r){qbPrev=null;return loadBank().then(function(){toast('اتضاف '+r.added+(r.skipped?' · مكرر '+r.skipped:''))})},err);
 Api.call(path,a==='qb_ok'?{method:'PATCH',body:{review_status:'reviewed'}}:{method:'DELETE'}).then(loadBank,err)});
