from PIL import Image,ImageDraw,ImageFont
import glob
head=open('head.html').read(); seed=open('seed.js').read(); app=open('app.js').read()
i=head.index('<style>'); j=head.index('</style>')+8
css=head[i:j]; body=head[j:]
def rep(s,o,n):
    assert s.count(o)==1,o; return s.replace(o,n)
# التنزيل المباشر خارج كلود
app=rep(app,"async function boot(){\n","""async function boot(){
 if(!window.claude){dl={save:function(o){var u=URL.createObjectURL(new Blob([o.data],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=o.filename;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},10000);if(/real-all-[0-9-]+\\.json$/.test(o.filename)){try{localStorage.setItem('mathlab_backup_'+grade,today())}catch(e){}backupNote()}return Promise.resolve()}};
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();backupNote()}
""")
app=rep(app,"render();boot();","""function backupNote(){var d=null;try{d=localStorage.getItem('mathlab_backup_'+grade)}catch(e){}$('bk').textContent=d?'آخر نسخة احتياطية حقيقية لهذا الصف: '+d:'لا توجد نسخة احتياطية حقيقية مسجلة لهذا الصف. من «النسخ والاستيراد» اختار «كل البيانات JSON».'}
render();boot();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});""")
CHOOSER='''<div id="role" hidden role="dialog" aria-modal="true" aria-labelledby="rolet" style="position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto">
<div style="width:100%;max-width:360px;display:flex;flex-direction:column;gap:12px;text-align:center"><img src="icon-192.png" alt="" width="88" height="88" style="align-self:center;border-radius:20px">
<h2 id="rolet" style="margin:0">أهلاً بيك في Math Lab</h2><p class="mut" style="margin:0 0 8px">هتستخدم التطبيق إزاي؟</p>
<button type="button" id="r-s" class="go" style="min-height:60px;font-size:1.15rem">أنا طالب</button>
<button type="button" id="r-t" style="min-height:60px;font-size:1.15rem">أنا مدرس</button></div></div>
<script>
(function(){var d=document.getElementById('role'),r=null;try{r=localStorage.getItem('mathlab_role')}catch(e){}
 if(!r||/[?&]switch\\b/.test(location.search)){d.hidden=false}
 function set(v){try{localStorage.setItem('mathlab_role',v)}catch(e){}}
 document.getElementById('r-s').onclick=function(){set('student');location.href='portal/student.html'};
 document.getElementById('r-t').onclick=function(){set('teacher');d.hidden=true;if(location.search)history.replaceState(history.state,'',location.pathname)};
})();
</script>'''
body=body+CHOOSER
sync_js='<script>\n(function(){window.TEACHER=true;\n'+open('student/api.js').read()+open('autosync.js').read()+'})();\n</script>'
body=body.replace('<main ','<p class="mut" id="bk"></p>\n<main ')
html=('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>MATH LAB</title><meta name="theme-color" content="#1457a8"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png">\n<script>try{if(localStorage.getItem(\'mathlab_role\')===\'student\'&&!/[?&]switch\\b/.test(location.search))location.replace(\'portal/student.html\')}catch(e){}</script>\n<script>try{var t=localStorage.getItem(\'mathlab_theme\');if(t===\'light\'||t===\'dark\')document.documentElement.setAttribute(\'data-theme\',t)}catch(e){}</script>\n'
 '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap">\n'+css.replace('<style>','<style>\nbody{margin:0}')+'\n</head><body>'+body+'\n<script>\n'+seed+app+'\n</script>'+sync_js+'</body></html>')
open('pwa/index.html','w').write(html)
import json
json.dump({"name":"MATH LAB","short_name":"MATH LAB","lang":"ar","dir":"rtl","start_url":"./","scope":"./","display":"standalone","background_color":"#f2f6fb","theme_color":"#1457a8","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png","purpose":"any maskable"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open('pwa/manifest.webmanifest','w'),ensure_ascii=False,indent=1)
open('pwa/sw.js','w').write("""var C='mathlab-v11',FILES=['./','index.html','portal/student.html','portal/teacher.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(FILES)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('mathlab-')===0&&k!==C}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
/* من النت أولاً عشان التحديثات توصل، ومن المخزن لو مفيش نت */
self.addEventListener('fetch',function(e){if(e.request.method!=='GET')return;if(e.request.headers.has('apikey')||e.request.headers.has('authorization'))return;e.respondWith(fetch(e.request).then(function(r){if(r.ok||r.type==='opaque'){var k=r.clone();caches.open(C).then(function(c){c.put(e.request,k)})}return r}).catch(function(){return caches.open(C).then(function(c){return c.match(e.request,{ignoreSearch:true})})}))});
""")
f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'DejaVuSans-Bold' in p or 'LiberationSans-Bold' in p][0]
for s in (192,512):
    im=Image.new('RGB',(s,s),'#1457a8');d=ImageDraw.Draw(im)
    for k in range(1,6): d.line([(s*k/6,0),(s*k/6,s)],fill='#2a69b5',width=max(1,s//200)); d.line([(0,s*k/6),(s,s*k/6)],fill='#2a69b5',width=max(1,s//200))
    d.text((s/2,s*.46),'x÷',font=ImageFont.truetype(f,int(s*.34)),fill='white',anchor='mm')
    d.rectangle([s*.3,s*.68,s*.7,s*.72],fill='#d92d6a')
    im.save(f'pwa/icon-{s}.png')
