/* الاتصال بـ Supabase. المفتاح publishable عام بطبيعته؛ الحماية من سياسات RLS في الخادم. */
var SB_URL='https://bdnwoljuycuhvvutzioq.supabase.co',SB_KEY='sb_publishable_3EfC6fixkxiFP8kiZ_jNgQ_7_jFbIH0';
var Api=(function(){
 function keep(){try{return localStorage.getItem('mathlab_autosync')==='1'}catch(e){return false}}
 var TEACHER=!!window.TEACHER,store=TEACHER&&!keep()?sessionStorage:localStorage,K=TEACHER?'mlportal_t':'mlportal_s',ses=null;
 try{ses=JSON.parse(store.getItem(K))}catch(e){}
 function save(s){ses=s?{a:s.access_token,r:s.refresh_token,u:s.user&&s.user.id}:null;try{s?store.setItem(K,JSON.stringify(ses)):store.removeItem(K)}catch(e){}}
 function send(path,opt){var h={apikey:SB_KEY,'Content-Type':'application/json'};if(ses)h.Authorization='Bearer '+ses.a;if(opt.prefer)h.Prefer=opt.prefer;
  return fetch(SB_URL+path,{method:opt.method||'GET',headers:h,cache:'no-store',body:opt.body===undefined?undefined:JSON.stringify(opt.body)})
   .then(function(r){return r.text().then(function(t){var d=null;try{d=t?JSON.parse(t):null}catch(e){}return{s:r.status,ok:r.ok,d:d}})},function(){throw{code:'network'}})}
 /* التطبيق وصفحة المدرس بيشتركوا في الجلسة؛ خد آخر توكن قبل التجديد */
 function reload(){try{var x=JSON.parse(store.getItem(K));if(x&&ses&&x.r!==ses.r){ses=x;return true}}catch(e){}return false}
 function fail(r){throw{status:r.s,code:r.d&&(r.d.error_code||r.d.error||r.d.code)||String(r.s),message:r.d&&(r.d.msg||r.d.message)||''}}
 function token(type,body){ses=null;return send('/auth/v1/token?grant_type='+type,{method:'POST',body:body}).then(function(r){if(!r.ok)fail(r);save(r.d);return r.d})}
 function call(path,opt){opt=opt||{};return send(path,opt).then(function(r){
   if(r.s===401&&ses&&ses.r){if(reload())return send(path,opt).then(function(r2){if(!r2.ok)fail(r2);return r2.d});var old=ses;return token('refresh_token',{refresh_token:old.r}).then(function(){return send(path,opt)},function(e){if(e.code==='network')ses=old;else save(null);throw e}).then(function(r2){if(!r2.ok)fail(r2);return r2.d})}
   if(!r.ok)fail(r);return r.d})}
 return{login:function(email,password){return token('password',{email:email,password:password})},
  logout:function(){var p=ses?send('/auth/v1/logout?scope=local',{method:'POST'}).catch(function(){}):Promise.resolve();return p.then(function(){save(null)})},
  signedIn:function(){return!!ses},
  keepSignedIn:function(y){try{store.removeItem(K);y?localStorage.setItem('mathlab_autosync','1'):localStorage.removeItem('mathlab_autosync');store=y?localStorage:sessionStorage;if(ses)store.setItem(K,JSON.stringify(ses))}catch(e){}},uid:function(){return ses&&ses.u},call:call,
  rpc:function(n,a){return call('/rest/v1/rpc/'+n,{method:'POST',body:a||{}})},
  fn:function(n,b){return call('/functions/v1/'+n,{method:'POST',body:b})}};
})();
function errText(e){var c=e&&e.code;return c==='network'?'ما قدرتش أوصل للخادم. اتأكد من النت، ولو شغال يبقى الخدمة دي مش متفعلة على Supabase.':c==='invalid_credentials'?'البيانات أو كلمة السر غير صحيحة.':c==='over_request_rate_limit'?'محاولات كتير. استنى شوية.':c==='PGRST202'?'لازم تشغل ملف المزامنة على Supabase الأول.':c==='404'||c==='NOT_FOUND'?'الخدمة دي لسه مش متفعلة على الخادم.':'حصل خطأ ('+c+')'}
