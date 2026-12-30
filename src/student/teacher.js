/* لوحة صغيرة لحسابات الطلاب. الصلاحية تتحقق في الخادم (RLS ودالة admin-accounts). */
var list=[],msg='',secret=null,busy=false;
function note(){return msg?'<p class="bad" role="alert">'+esc(msg)+'</p>':''}
function draw(){paintTheme();
 if(!Api.signedIn()){$('main').innerHTML=card('<h2>دخول المدرس</h2><form id="login" style="display:contents"><label>البريد<input id="em" type="email" autocomplete="username" required></label><label>كلمة السر<input id="pw" type="password" autocomplete="current-password" required></label>'+note()+'<button class="go">دخول</button></form>');return}
 $('main').innerHTML=(secret?card('<h2>بيانات دخول '+esc(secret.name)+'</h2><p>الكود: <b class="m">'+esc(secret.code)+'</b></p><p>كلمة السر المؤقتة: <b class="m">'+esc(secret.password)+'</b></p><p class="mut">بتظهر مرة واحدة. اكتبها دلوقتي.</p>'+btn('hide','تم','','go')):'')+note()+
 card('<h2>الطلاب ('+list.length+')</h2>'+(list.length?list.map(function(s){return'<div class="ln"><div><b>'+esc(s.name)+'</b><div class="mut">'+(s.user_id?'<span class="m">'+esc(s.code)+'</span>'+(s.active?'':' · موقوف'):'بدون حساب')+'</div></div><div class="row">'+(s.user_id?btn('reset','كلمة سر جديدة',s.id)+btn(s.active?'disable':'enable',s.active?'إيقاف':'تفعيل',s.id,s.active?'bad':''):btn('create','إنشاء حساب',s.id,'go'))+'</div></div>'}).join(''):empty('لا يوجد طلاب')))+
 card('<h2>إضافة طالب تجريبي</h2><form id="add" style="display:contents"><label>الاسم<input id="nm" required maxlength="80"></label><label>الصف<select id="gr"><option value="p1">الأول الإعدادي</option><option value="g6">السادس الابتدائي</option></select></label><label class="chk"><input type="checkbox" id="ok" required>ولي الأمر موافق</label><button class="go">إضافة</button></form>')+
 card('<h2>إضافة واجب</h2><form id="hw" style="display:contents"><label>العنوان<input id="ht" required maxlength="120"></label><label>الصف<select id="hg"><option value="p1">الأول الإعدادي</option><option value="g6">السادس الابتدائي</option></select></label><label>تاريخ التسليم<input id="hd" type="date" required></label><button class="go">إضافة</button></form>')+
 btn('logout','تسجيل الخروج','')}
function fail(e){busy=false;msg=errText(e);draw();scrollTo(0,0)}
function load(){return Api.rpc('is_teacher').then(function(ok){
  if(ok!==true)return Api.logout().then(function(){msg='الحساب ده مش حساب مدرس.';draw()});
  return Api.call('/rest/v1/students?select=id,name,code,user_id,active&order=name').then(function(r){list=r;busy=false;draw()})}).catch(fail)}
document.addEventListener('submit',function(e){e.preventDefault();if(busy)return;busy=true;msg='';var id=e.target.id;
 if(id==='login')return Api.login($('em').value.trim(),$('pw').value).then(load,fail);
 if(id==='add')return Api.call('/rest/v1/students',{method:'POST',body:{name:$('nm').value.trim(),grade:$('gr').value,legacy_id:'srv-'+Date.now().toString(36),guardian_consent_at:new Date().toISOString().slice(0,10)}}).then(load,fail);
 if(id==='hw')return Api.call('/rest/v1/homework',{method:'POST',body:{title:$('ht').value.trim(),grade:$('hg').value,due:$('hd').value}}).then(function(){busy=false;e.target.reset();toast('تم حفظ الواجب')},fail)});
document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a,v=b.dataset.v;
 if(a==='theme')return setTheme(v);
 if(a==='hide'){secret=null;draw();return}
 if(a==='logout')return Api.logout().then(function(){list=[];secret=null;msg='';draw()});
 if(busy)return;busy=true;msg='';b.disabled=true;var s=list.find(function(x){return x.id===v});
 Api.fn('admin-accounts',{action:a,studentId:v}).then(function(r){if(r.password)secret={name:s.name,code:r.code,password:r.password};scrollTo(0,0);return load()},fail)});
draw();if(Api.signedIn())load();
