/* دخول الطالب: كود + كلمة سر، وتغيير المؤقتة أول مرة */
var view='login',msg='',temp='';
var mail=function(c){return c.trim().toLowerCase()+'@students.mathlab.invalid'};
function field(id,label,type,auto){return'<label>'+label+'<input id="'+id+'" type="'+type+'" autocomplete="'+auto+'" autocapitalize="off" spellcheck="false" required></label>'}
window.authView=function(){var note=msg?'<p class="bad" role="alert">'+esc(msg)+'</p>':'';
 $('main').innerHTML=view==='wait'?card('<p>جاري التحميل…</p>'):view==='change'?
  card('<h2>غيّر كلمة السر</h2><p class="mut">8 حروف أو أرقام على الأقل.</p><form id="chg" style="display:contents">'+field('p1','كلمة السر الجديدة','password','new-password')+field('p2','أعد كتابتها','password','new-password')+note+'<button class="go">حفظ</button></form>'+btn('logout','خروج','')):
  view==='retry'?card('<p class="bad" role="alert">'+esc(msg)+'</p>'+btn('retry','حاول تاني','','go')+btn('logout','خروج','')):
  card('<h2>دخول الطالب</h2><form id="login" style="display:contents">'+field('code','كود الطالب','text','username')+field('pw','كلمة السر','password','current-password')+note+'<button class="go">دخول</button></form>')+'<p style="text-align:center"><a href="../?switch">مش طالب؟ غيّر الاختيار</a></p>'};
function show(v,m){view=v;msg=m||'';S=null;render()}
window.signOut=function(){return Api.logout().then(function(){temp='';location.hash='';show('login')})};
function loadPortal(){show('wait');
 return Api.rpc('my_portal').then(function(p){
  if(p){temp='';return Api.rpc('quiz_portal').catch(function(){return{}}).then(function(q){p.quiz=q||{};return Api.rpc('my_xp').catch(function(){return null}).then(function(x){p.xp=x;return Api.rpc('my_challenges').catch(function(){return null}).then(function(ch){p.ch=ch;return Api.rpc('leaderboard').catch(function(){return null}).then(function(bd){p.board=bd;return Api.call('/rest/v1/study_plans?select=skill,lesson,lesson_title,task,target,due&status=eq.open&order=due').catch(function(){return[]}).then(function(pl){p.plans=pl||[];S=p;view='login';route()})})})})})}
  return Api.call('/rest/v1/students?select=must_change_password&user_id=eq.'+encodeURIComponent(Api.uid())).then(function(rows){
   if(rows[0]&&rows[0].must_change_password)show('change');else return Api.logout().then(function(){show('login','الحساب غير مفعّل. كلّم المدرس.')})})
 }).catch(function(e){if(!Api.signedIn())show('login','سجل الدخول من جديد.');else show('retry',errText(e))})}
document.addEventListener('submit',function(e){e.preventDefault();var f=e.target,b=f.querySelector('button');
 if(f.id==='login'){var code=$('code').value,pw=$('pw').value;b.disabled=true;temp=pw;
  Api.login(mail(code),pw).then(loadPortal,function(x){show('login',errText(x))})}
 if(f.id==='chg'){var a=$('p1').value;if(a.length<8)return show('change','كلمة السر قصيرة.');if(a!==$('p2').value)return show('change','الكلمتين مش زي بعض.');
  b.disabled=true;var id=Api.uid();
  Api.fn('change-password',{password:a,temporary:temp}).then(function(){return Api.call('/rest/v1/students?select=code&user_id=eq.'+id)}).then(function(r){
   return Api.login(mail(r[0].code),a).then(loadPortal)}).catch(function(x){show('change',x.code==='same_password'?'اختار كلمة غير المؤقتة.':errText(x))})}});
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;if(b.dataset.a==='logout')signOut();if(b.dataset.a==='retry')loadPortal()});
