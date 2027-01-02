/* لوحة صغيرة لحسابات الطلاب. الصلاحية تتحقق في الخادم (RLS ودالة admin-accounts). */
var list=[],msg='',secret=null,busy=false;
var xp,xpRules={},chl,chAt=[],chV2=true,bds,bdv={};
var hws=[],tests=[],hwSel='',hwDone={},qz=[],qzSel='';
var GR={p1:'الأول الإعدادي',g6:'السادس الابتدائي'};
var gradeOpts='<option value="p1">'+GR.p1+'</option><option value="g6">'+GR.g6+'</option>';
/* المزامنة: تقرأ بيانات تطبيق المدرس من نفس الجهاز (قراءة فقط) وترفع الطلاب المختارين */
var sg='p1',src='real',picked={},preview=null,done='';
function local(k){var d={};try{d=JSON.parse(localStorage.getItem('mathlab'))||{}}catch(e){}
 var key=(sg==='g6'?'g6_':'')+src+'_'+k;if(d[key])return d[key].items||[];return src==='demo'&&sg==='p1'?demoSeed()[k]||[]:[]}
var pre=function(id){return(src==='demo'?'demo:':'')+id};
function onServer(id){return list.some(function(s){return s.grade===sg&&s.legacy_id===pre(id)&&s.guardian_consent_at})}
function isPicked(id){return id in picked?picked[id]:onServer(id)}
function payload(){var ids={};var st=local('students').filter(function(s){return isPicked(s.id)}).map(function(s){ids[s.id]=1;return{id:pre(s.id),name:s.name}});
 function mine(o){var r={};for(var k in o||{})if(ids[k])r[pre(k)]=o[k];return r}
 return{grade:sg,students:st,tests:local('tests').map(function(t){return{id:pre(t.id),name:t.name,date:t.date,skills:t.skills,marks:mine(t.marks)}}),
  att:local('att').map(function(a){return{id:pre(a.id),date:a.date,p:mine(a.p)}})}}
var LBL={students_new:'طلاب جدد',students_updated:'طلاب اتعدلوا',tests:'اختبارات',marks:'درجات',sessions:'حصص',attendance:'سجلات حضور',removed:'درجات أو حضور هيتشالوا'};
function autoOn(){try{return localStorage.getItem('mathlab_autosync')==='1'}catch(e){return false}}
function autoBox(){return autoOn()?'<p class="ok">المزامنة التلقائية شغالة على التليفون ده.</p>'+btn('autooff','إيقاف التلقائية',''):'<p class="mut">بعد ما تختار الطلاب وتعمل مزامنة مرة، فعّل التلقائية عشان أي درجة أو حضور يترفع لوحده. هتفضل مسجل دخول هنا، فما تفعّلهاش على تليفون مش بتاعك.</p>'+btn('autoon','تفعيل المزامنة التلقائية','')}
function syncCard(){var st=local('students');
 var opt=function(v,t,c){return'<option value="'+v+'"'+(v===c?' selected':'')+'>'+t+'</option>'};
 return card('<h2>مزامنة من التطبيق</h2><p class="mut">بيرفع درجات وحضور الطلاب المختارين بس. بيانات تليفونك ما بتتغيرش.</p><label>الصف<select id="sg">'+opt('p1','الأول الإعدادي',sg)+opt('g6','السادس الابتدائي',sg)+'</select></label><label>البيانات<select id="src">'+opt('real','بياناتي الحقيقية',src)+opt('demo','التجريبية (للاختبار)',src)+'</select></label>'+
  (st.length?'<p><b>علّم على اللي ولي أمره موافق:</b></p><div>'+st.map(function(s){return'<label class="chk"><input type="checkbox" class="pk" value="'+esc(s.id)+'"'+(isPicked(s.id)?' checked':'')+'>'+esc(s.name)+'</label>'}).join('')+'</div>'+btn('preview','معاينة','','go'):empty('مفيش طلاب في البيانات دي على الجهاز ده'))+
  (preview?'<h3>هيحصل على الخادم</h3>'+Object.keys(LBL).map(function(k){return'<div class="ln"><span>'+LBL[k]+'</span><b>'+(+preview[k]||0)+'</b></div>'}).join('')+btn('sync','تأكيد المزامنة','','go'):'')+
  (done?'<p class="ok" role="status">'+done+'</p>':'')+autoBox())}
function runSync(dry){var p=payload();if(!p.students.length){busy=false;msg='اختار طالب واحد على الأقل.';draw();return}
 Api.rpc('sync_from_app',{p:p,dry_run:dry}).then(function(r){if(dry){preview=r;busy=false;draw()}else{preview=null;done='تمت المزامنة '+new Date().toLocaleTimeString('ar-EG');load()}}).catch(fail)}
document.addEventListener('change',function(e){var t=e.target;
 if(t.classList.contains('pk')){picked[t.value]=t.checked;if(preview||done){preview=null;done='';draw()}}
 if(t.id==='sg'||t.id==='src'){if(t.id==='sg')sg=t.value;else src=t.value;picked={};preview=null;done='';draw()}});
/* نسخة احتياطية: تنزيل كل بيانات الخادم للصفين في ملف واحد (قراءة فقط) */
function backup(){var opt=function(t){return Api.call('/rest/v1/'+t+'?select=*').catch(function(){return[]})};
 /* الخطط: لو ملف 004 مش متشغل نكمل من غيرها، وأي خطأ تاني يوقف النسخة بدل ما تطلع ناقصة */
 var plans=function(t,k){return all(t+'?select=*&order='+k).catch(function(e){if(e.status===404)return[];throw e})};
 Promise.all(['p1','g6'].map(function(g){return Api.rpc('export_backup',{g:g})}).concat(opt('quiz_questions'),opt('quiz_attempts'),plans('study_plans','created_at,id'),plans('plan_notes','plan_id'),plans('xp_rules','key'),plans('challenges','ends,id'),plans('challenge_attempts','created_at,challenge_id,student_id'),plans('board_settings','grade'),plans('revision_questions','grade,lesson,kind,pos'),plans('revision_attempts','created_at,id'),plans('question_bank','id'))).then(function(x){var r=x.slice(0,2);
 var day=new Date().toLocaleDateString('en-CA'),u=URL.createObjectURL(new Blob([JSON.stringify({app:'MATH LAB',type:'server-backup',exportedAt:new Date().toISOString(),grades:r,quizQuestions:x[2],quizAttempts:x[3],studyPlans:x[4],planNotes:x[5],xpRules:x[6],challenges:x[7],challengeAttempts:x[8],boardSettings:x[9],revisionQuestions:x[10],revisionAttempts:x[11],questionBank:x[12]},null,1)],{type:'application/json'})),a=document.createElement('a');
 a.href=u;a.download='mathlab-backup-'+day+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000);
 busy=false;draw();toast('اتجهزت النسخة. هتلاقيها في التنزيلات')}).catch(fail)}
function backupCard(){return card('<h2>نسخة احتياطية</h2><p class="mut">بتنزّل اللي على الخادم في ملف. الملف فيه أسماء ودرجات، فاحفظه عندك ومتبعتوش لحد.</p>'+btn('backup','تنزيل نسخة','','go'))}
/* الواجبات: اختار واجب وعلّم على اللي سلّم؛ كل علامة بتتحفظ لوحدها */
function hwCard(){var h=hws.find(function(x){return x.id===hwSel}),st=h?list.filter(function(s){return s.grade===h.grade}):[];
 return card('<h2>تسليم الواجب</h2>'+(hws.length?'<label>الواجب<select id="hs"><option value="">اختار واجب</option>'+hws.map(function(x){return'<option value="'+x.id+'"'+(x.id===hwSel?' selected':'')+'>'+esc(x.title)+' · '+GR[x.grade]+' · '+esc(x.due)+'</option>'}).join('')+'</select></label>'+
  (h?(st.length?'<p class="mut">علّم على اللي سلّم. بيتحفظ على طول.</p><div>'+st.map(function(s){return'<label class="chk"><input type="checkbox" class="hwk" value="'+s.id+'"'+(hwDone[s.id]?' checked':'')+'>'+esc(s.name)+'</label>'}).join('')+'</div>':empty('مفيش طلاب في الصف ده')):''):empty('لا توجد واجبات بعد')))}
function testCard(){return card('<h2>اختبار قادم</h2><p class="mut">بيظهر لطلاب الصف كموعد. لما تسجل درجاته في التطبيق وتعمل مزامنة، دوس «إخفاء» هنا علشان ما يتكررش.</p><form id="tst" style="display:contents"><label>الاسم<input id="tn" required maxlength="120"></label><label>الصف<select id="tg">'+gradeOpts+'</select></label><label>التاريخ<input id="td" type="date" required></label><label>الدرجة النهائية<input id="tm" type="number" inputmode="numeric" min="1" max="1000" required></label><button class="go">نشر الموعد</button></form>'+
  tests.map(function(t){return'<div class="ln"><div><b>'+esc(t.name)+'</b><div class="mut">'+GR[t.grade]+' · '+esc(t.date)+'</div></div>'+btn('unpub','إخفاء',t.id,'bad')+'</div>'}).join(''))}
function quizCard(){var L=qz.map(function(q){return q.lesson}).filter(function(v,i,a){return a.indexOf(v)===i});
 return card('<h2>أسئلة الدروس</h2>'+(qz.length?'<label>الدرس<select id="qs"><option value="">اختار درس للمراجعة</option>'+L.map(function(l){return'<option'+(l===qzSel?' selected':'')+' value="'+l+'">'+l.slice(1)+'</option>'}).join('')+'</select></label>'+
  qz.filter(function(q){return q.lesson===qzSel}).map(function(q){return'<div><b>'+q.pos+'. '+mathQ(q.q)+'</b>'+q.options.map(function(o,i){return'<div class="'+(i===q.answer?'ok':'mut')+'">'+opt(o)+''+(i===q.answer?' ✓':'')+'</div>'}).join('')+'</div>'}).join(''):empty('لسه مفيش أسئلة','شغّل ملف الأسئلة على Supabase.')))}
/* النقاط: متابعة المدرس وقواعد التوزيع. الترتيب هنا للمدرس بس، الطلاب ما بيشوفوهوش */
var XPF={revision:'إتمام مراجعة درس',ch_easy:'تحدي سهل',ch_mid:'تحدي متوسط',ch_hard:'تحدي صعب',lesson:'إكمال درس (60% أو أكتر)',test:'إكمال اختبار',high:'نتيجة مرتفعة (إضافي)',homework:'تسليم واجب',attendance:'حضور حصة',high_pct:'النتيجة المرتفعة تبدأ من %'};
function xpCard(){if(xp===undefined)return'';if(!xp)return card('<h2>النقاط والمستويات</h2>'+empty('لسه مش متفعلة','شغّل ملف 005_xp.sql على Supabase.'));
 var L=list.slice().sort(function(a,b){return((xp[b.id]||{}).total||0)-((xp[a.id]||{}).total||0)});
 var nob=L.length&&!(xp[L[0].id]||{}).badges;
 return card('<h2>النقاط والمستويات</h2>'+(nob?'<p class="mut">الشارات لسه مش متفعلة: شغّل ملف 006_badges.sql.</p>':'')+L.map(function(s){var x=xp[s.id]||{},t=+x.total||0;return'<div class="ln"><div><b>'+esc(s.name)+'</b><div class="mut">'+GR[s.grade]+' · '+Object.keys(XPK).filter(function(k){return x.items&&x.items[k]&&x.items[k].n}).map(function(k){return XPK[k]+' '+(+x.items[k].n)}).join('، ')+'</div>'+(earned(x.badges).length?'<div>'+earned(x.badges).map(function(k){return'<span class="chip ok">'+BDG[k][0]+'</span>'}).join(' ')+'</div>':'')+'</div><div style="flex:none;text-align:center"><b class="score">'+ltr(t)+'</b><div class="mut">مستوى '+level(t).n+'</div></div></div>'}).join('')+
  '<details><summary>قواعد النقاط</summary><form id="xpr" style="display:contents">'+ruleKeys().map(function(k){var p=k==='high_pct';return'<label>'+XPF[k]+'<input id="xp_'+k+'" type="number" inputmode="numeric" required min="'+(p?50:0)+'" max="'+(p?100:1000)+'" value="'+(+xpRules[k]||0)+'"></label>'}).join('')+'<p class="mut">التعديل بيتحسب على النقاط القديمة كمان. حط 0 لإلغاء أي بند.</p><button class="go">حفظ القواعد</button></form></details>')}
/* لوحة المتصدرين: تفعيل لكل صف، والمعاينة هي نفس اللي الطالب هيشوفه */
function loadBoard(){return Api.call('/rest/v1/board_settings?select=grade,enabled,period&order=grade.desc').then(function(r){bds=r;return Promise.all(r.map(function(s){return Api.rpc('leaderboard',{g:s.grade}).then(function(d){bdv[s.grade]=d})}))}).catch(function(){bds=null})}
function boardCard(){if(bds===undefined)return'';if(!bds)return card('<h2>لوحة المتصدرين</h2>'+empty('لسه مش متفعلة','شغّل ملف 008_leaderboard.sql على Supabase.'));
 return card('<h2>لوحة المتصدرين</h2><p class="mut">الطالب يشوف أول 3 في صفه بالاسم الأول، وترتيبه هو.</p><form id="bdf" style="display:contents">'+bds.map(function(s){var g=s.grade,t=((bdv[g]||{}).top)||[];
  return'<h3>'+GR[g]+'</h3><label class="chk"><input type="checkbox" id="be_'+g+'"'+(s.enabled?' checked':'')+'>ظاهرة للطلاب</label><label>الفترة<select id="bp_'+g+'">'+Object.keys(PER).map(function(k){return'<option value="'+k+'"'+(k===s.period?' selected':'')+'>'+PER[k]+'</option>'}).join('')+'</select></label><p class="mut">'+(t.length?t.map(function(x){return(+x.rank)+'. '+esc(x.name)+' ('+(+x.points)+')'}).join('، '):'لا توجد نقاط في الفترة دي.')+'</p>'}).join('')+'<button class="go">حفظ</button></form>')}
function ruleKeys(){return Object.keys(XPF).filter(function(k){return k in xpRules})}
/* التحديات: إضافة، إنهاء، ومتابعة المشاركة */
function chalCard(){if(chl===undefined)return'';if(!chl)return card('<h2>التحديات</h2>'+empty('لسه مش متفعلة','شغّل ملف 007_challenges.sql على Supabase.'));
 var name={};list.forEach(function(s){name[s.id]=s.name});
 var f=function(i,req){return'<label>الاختيار '+(i+1)+(req?'':' (اختياري)')+'<input id="co'+i+'" maxlength="200"'+(req?' required':'')+'></label>'};
 return card('<h2>التحديات</h2>'+(!chV2?'<p class="mut">لإضافة تحديات جديدة شغّل ملف 010_smart_challenges.sql على Supabase.</p>':'<details><summary>تحدي جديد</summary><form id="chnew" style="display:contents"><label>العنوان<input id="ct" required maxlength="120"></label><label>وصف قصير (اختياري)<input id="cds" maxlength="300"></label><label>نوع التحدي<select id="cc">'+Object.keys(CAT).map(function(k){return'<option value="'+k+'">'+CAT[k]+'</option>'}).join('')+'</select></label><label>الصف<select id="cg">'+gradeOpts+'</select></label><label>الوحدة والدرس<select id="cls">'+lessonOpts('p1')+'</select></label><label>الصعوبة<select id="cl"><option value="1">سهل</option><option value="2">متوسط</option><option value="3">صعب</option></select></label><label>المدة<select id="cd"><option value="1">يومي (24 ساعة)</option><option value="3">3 أيام</option><option value="7">أسبوعي (7 أيام)</option></select></label><label>السؤال<textarea id="cq" required maxlength="500"></textarea></label>'+f(0,1)+f(1,1)+f(2)+f(3)+'<label>رقم الاختيار الصح<select id="ca"><option value="0">1</option><option value="1">2</option><option value="2">3</option><option value="3">4</option></select></label><label>شرح الإجابة (اختياري)<textarea id="cx" maxlength="1000"></textarea></label><label>المكافأة بالنقاط<input id="cr" type="number" min="1" max="200" inputmode="numeric" placeholder="فارغ = حسب الصعوبة"></label><label class="chk"><input type="checkbox" id="ci" checked>النتيجة والشرح فور الحل</label><button class="go">نشر التحدي</button></form></details>')+
  chl.map(function(c){var open=new Date(c.ends)>new Date(),A=chAt.filter(function(a){return a.challenge_id===c.id}),ok=A.filter(function(a){return a.answer===c.answer}).length;
   return'<div style="border-top:1px solid var(--sunken);padding-top:var(--s3)">'+(c.title?'<b>'+esc(c.title)+'</b>':'')+(c.active===false?' <span class="chip warn">متوقف</span>':'')+'<div><b>'+mathQ(c.q)+'</b></div><div class="mut">'+[GR[c.grade],CAT[c.category],LVL[c.level],c.reward?(+c.reward)+' نقطة':''].filter(Boolean).join(' · ')+' · '+(open?'ينتهي ':'خلص ')+esc(until(c.ends))+'</div><div>الإجابة: '+opt(c.options[c.answer])+'</div>'+
    (A.length?'<details><summary>شارك '+A.length+' · صح '+ok+'</summary>'+A.map(function(a){return'<div class="ln"><span>'+esc(name[a.student_id]||'—')+'</span>'+(a.answer===c.answer?'<span class="chip ok">صح</span>':'<span class="chip no">غلط</span>')+'</div>'}).join('')+'</details>':'<div class="mut">لسه محدش شارك</div>')+
    '<div class="row">'+(open?btn('chend','إنهاء الآن',c.id):'')+(chV2&&open?btn(c.active?'choff':'chon',c.active?'إيقاف':'تفعيل',c.id):'')+(A.length?'':btn('chdel','حذف',c.id,'bad'))+'</div></div>'}).join(''))}
/* وحدات ودروس الكتاب حسب الصف */
function lessonOpts(g){var U=g==='g6'?UNITS6:UNITS,B=g==='g6'?BOOK6:BOOK;return U.map(function(u,i){return'<optgroup label="الوحدة '+(i+1)+': '+esc(u)+'"><option value="u'+(i+1)+'">الوحدة كلها</option>'+B.filter(function(l){return l.unit===i+1}).map(function(l){return'<option value="'+l.id+'">'+esc(l.title)+'</option>'}).join('')+'</optgroup>'}).join('')}
function loadCh(){Api.call('/rest/v1/challenges?select=active&limit=1').then(function(){return true},function(){return false}).then(function(v){if(v!==chV2){chV2=v;if(chl!==undefined&&!busy)draw()}});
 return Promise.all([Api.call('/rest/v1/challenges?select=*&order=ends.desc&limit=30'),Api.call('/rest/v1/challenge_attempts?select=challenge_id,student_id,answer&order=created_at')]).then(function(x){chl=x[0];chAt=x[1]},function(){chl=null})}
function addChallenge(){var o=[0,1,2,3].map(function(i){return $('co'+i).value.trim()}),a=+$('ca').value,right=o[a];
 if(!right){busy=false;return toast('الاختيار الصح فاضي.',true)}
 var opts=o.filter(Boolean),now=new Date();
 return Api.call('/rest/v1/challenges',{method:'POST',body:{title:$('ct').value.trim(),description:$('cds').value.trim()||null,category:$('cc').value,lesson:$('cls').value,explanation:$('cx').value.trim()||null,reward:+$('cr').value||null,instant:$('ci').checked,grade:$('cg').value,level:+$('cl').value,q:$('cq').value.trim(),options:opts,answer:opts.indexOf(right),starts:now.toISOString(),ends:new Date(+now+864e5*$('cd').value).toISOString()}}).then(function(){return load().then(function(){toast('التحدي اتنشر')})},fail)}
function loadXp(){return Promise.all([Api.rpc('xp_all'),Api.call('/rest/v1/xp_rules?select=key,value')]).then(function(x){xp=x[0];xpRules={};x[1].forEach(function(r){xpRules[r.key]=r.value})},function(){xp=null})}
function loadDone(){hwDone={};if(!hwSel){draw();return Promise.resolve()}var id=hwSel;
 return Api.call('/rest/v1/homework_status?select=student_id,done&homework_id=eq.'+id).then(function(r){if(id!==hwSel)return;hwDone={};r.forEach(function(x){hwDone[x.student_id]=x.done});draw()}).catch(fail)}
document.addEventListener('change',function(e){var t=e.target;
 if(t.id==='cg'){$('cls').innerHTML=lessonOpts(t.value);return}
 if(t.id==='qs'){qzSel=t.value;return draw()}
 if(t.id==='hs'){hwSel=t.value;msg='';return loadDone()}
 if(!t.classList.contains('hwk'))return;var v=t.checked,s=t.value;t.disabled=true;
 Api.call('/rest/v1/homework_status?on_conflict=homework_id,student_id',{method:'POST',prefer:'resolution=merge-duplicates',body:{homework_id:hwSel,student_id:s,done:v}}).then(function(){hwDone[s]=v;t.disabled=false;toast('اتحفظ');loadXp().then(draw)},fail)});
function note(){return msg?'<p class="bad" role="alert">'+esc(msg)+'</p>':''}
function draw(){paintTheme();
 if(!Api.signedIn()){$('main').innerHTML=card('<h2>دخول المدرس</h2><form id="login" style="display:contents"><label>البريد<input id="em" type="email" autocomplete="username" required></label><label>كلمة السر<input id="pw" type="password" autocomplete="current-password" required></label>'+note()+'<button class="go">دخول</button></form>');return}
 var tk=trackView();if(tk!==null){$('main').innerHTML=tk;return}
 $('main').innerHTML=(secret?card('<h2>بيانات دخول '+esc(secret.name)+'</h2><p>الكود: <b class="m">'+esc(secret.code)+'</b></p><p>كلمة السر المؤقتة: <b class="m">'+esc(secret.password)+'</b></p><p class="mut">بتظهر مرة واحدة. اكتبها دلوقتي.</p>'+btn('hide','تم','','go')):'')+note()+followCard()+xpCard()+boardCard()+chalCard()+bankCard()+syncCard()+backupCard()+
 card('<h2>الطلاب ('+list.length+')</h2>'+(list.length?list.map(function(s){return'<div class="ln"><div><b>'+esc(s.name)+'</b><div class="mut">'+(s.user_id?'<span class="m">'+esc(s.code)+'</span>'+(s.active?'':' · موقوف'):'بدون حساب')+'</div></div><div class="row">'+btn('t_file','الملف',s.id)+(s.user_id?btn('reset','كلمة سر جديدة',s.id)+btn(s.active?'disable':'enable',s.active?'إيقاف':'تفعيل',s.id,s.active?'bad':''):btn('create','إنشاء حساب',s.id,'go'))+'</div></div>'}).join(''):empty('لا يوجد طلاب')))+
 card('<h2>إضافة طالب تجريبي</h2><form id="add" style="display:contents"><label>الاسم<input id="nm" required maxlength="80"></label><label>الصف<select id="gr"><option value="p1">الأول الإعدادي</option><option value="g6">السادس الابتدائي</option></select></label><label class="chk"><input type="checkbox" id="ok" required>ولي الأمر موافق</label><button class="go">إضافة</button></form>')+
 card('<h2>إضافة واجب</h2><form id="hw" style="display:contents"><label>العنوان<input id="ht" required maxlength="120"></label><label>الصف<select id="hg"><option value="p1">الأول الإعدادي</option><option value="g6">السادس الابتدائي</option></select></label><label>تاريخ التسليم<input id="hd" type="date" required></label><button class="go">إضافة</button></form>')+hwCard()+testCard()+quizCard()+
 btn('logout','تسجيل الخروج','')}
function fail(e){busy=false;msg=errText(e);draw();scrollTo(0,0)}
function load(){return Api.rpc('is_teacher').then(function(ok){
  if(ok!==true)return Api.logout().then(function(){msg='الحساب ده مش حساب مدرس.';draw()});
  return Api.call('/rest/v1/students?select=id,name,code,user_id,active,grade,legacy_id,guardian_consent_at&order=name').then(function(r){list=r;return Promise.all([Api.call('/rest/v1/homework?select=id,title,grade,due&order=due.desc'),Api.call('/rest/v1/tests?select=id,name,grade,date&published=eq.true&order=date')]).then(function(x){hws=x[0];tests=x[1];return Api.call('/rest/v1/quiz_questions?select=lesson,pos,q,options,answer&order=lesson,pos').catch(function(){return[]}).then(function(q){qz=q||[];return Promise.all([loadXp(),loadCh(),loadBoard()]).then(function(){busy=false;draw();loadTrack();if(qbL===undefined)loadBank()})})})})}).catch(fail)}
document.addEventListener('submit',function(e){e.preventDefault();if(e.target.id.indexOf('t_')===0)return;if(busy)return;busy=true;msg='';var id=e.target.id;
 if(id==='login')return Api.login($('em').value.trim(),$('pw').value).then(load,fail);
 if(id==='add')return Api.call('/rest/v1/students',{method:'POST',body:{name:$('nm').value.trim(),grade:$('gr').value,legacy_id:'srv-'+Date.now().toString(36),guardian_consent_at:new Date().toISOString().slice(0,10)}}).then(load,fail);
 if(id==='chnew')return addChallenge();
 if(id==='bdf')return Api.call('/rest/v1/board_settings?on_conflict=grade',{method:'POST',prefer:'resolution=merge-duplicates',body:bds.map(function(s){return{grade:s.grade,enabled:$('be_'+s.grade).checked,period:$('bp_'+s.grade).value}})}).then(function(){return load().then(function(){toast('اتحفظت')})},fail);
 if(id==='xpr')return Api.call('/rest/v1/xp_rules?on_conflict=key',{method:'POST',prefer:'resolution=merge-duplicates',body:ruleKeys().map(function(k){return{key:k,value:+$('xp_'+k).value}})}).then(function(){return load().then(function(){toast('اتحفظت القواعد')})},fail);
 if(id==='hw')return Api.call('/rest/v1/homework',{method:'POST',body:{title:$('ht').value.trim(),grade:$('hg').value,due:$('hd').value}}).then(function(){return load().then(function(){toast('تم حفظ الواجب')})},fail);
 if(id==='tst')return Api.call('/rest/v1/tests',{method:'POST',body:{name:$('tn').value.trim(),grade:$('tg').value,date:$('td').value,legacy_id:'srv-'+Date.now().toString(36),skills:[{n:'الاختبار',m:+$('tm').value}],published:true}}).then(function(){return load().then(function(){toast('الموعد اتنشر')})},fail)});
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a,v=b.dataset.v;
 if(a==='theme')return setTheme(v);
 if(a.indexOf('t_')===0||a.indexOf('qb_')===0)return;
 if(a==='hide'){secret=null;draw();return}
 if(a==='autoon'||a==='autooff'){Api.keepSignedIn(a==='autoon');draw();return}
 if(a==='logout')Api.keepSignedIn(false);
 if(a==='logout')return Api.logout().then(function(){T=null;view=null;list=[];xp=undefined;chl=undefined;chAt=[];qbL=undefined;qbPrev=null;qbSel='';bds=undefined;bdv={};hws=[];tests=[];hwSel='';hwDone={};qz=[];qzSel='';secret=null;msg='';draw()});
 if(busy)return;busy=true;msg='';b.disabled=true;
 if(a==='backup')return backup();
 if(a==='chend')return Api.call('/rest/v1/challenges?id=eq.'+v,{method:'PATCH',body:{ends:new Date().toISOString()}}).then(load,fail);
 if(a==='choff'||a==='chon')return Api.call('/rest/v1/challenges?id=eq.'+v,{method:'PATCH',body:{active:a==='chon'}}).then(load,fail);
 if(a==='chdel')return Api.call('/rest/v1/challenges?id=eq.'+v,{method:'DELETE'}).then(load,fail);
 if(a==='unpub')return Api.call('/rest/v1/tests?id=eq.'+v,{method:'PATCH',body:{published:false}}).then(load,fail);
 if(a==='preview'||a==='sync')return runSync(a==='preview');var s=list.find(function(x){return x.id===v});
 Api.fn('admin-accounts',{action:a,studentId:v}).then(function(r){if(r.password)secret={name:s.name,code:r.code,password:r.password};scrollTo(0,0);return load()},fail)});
draw();if(Api.signedIn())load();
