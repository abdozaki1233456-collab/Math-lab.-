# يبني نسخة معاينة لواجهة الطالب من نفس نظام التصميم (لا تُنشر مع تطبيق المدرس)
import os,re,sys
D=os.path.dirname(os.path.abspath(__file__))
rd=lambda f:open(os.path.join(D,f),encoding='utf-8').read()
head,app,seed=rd('../head.html'),rd('../app.js'),rd('../seed.js')
css=head[head.index('<style>'):head.index('</style>')]+'''body{margin:0}h1{font-size:17px}
.chip{flex:none;border-radius:99px;padding:0 var(--s3);font-size:var(--t-sm);font-weight:700;background:var(--sunken)}.chip.ok{background:var(--ok-soft);color:var(--ok)}.chip.no{background:var(--no-soft);color:var(--no)}.chip.warn{background:var(--demo);color:var(--demofg)}
.score{font-size:var(--t-lg);color:var(--pri-ink)}
summary{cursor:pointer;min-height:var(--tap);display:flex;align-items:center;justify-content:space-between;list-style:none}summary::after{content:"+";font-size:var(--t-xl);color:var(--pri-ink)}details[open]>summary::after{content:"−"}
#me{flex:none;background:rgba(255,255,255,.14);border-color:transparent;color:#fff;font-size:var(--t-sm)}#me[aria-pressed=true]{background:#fff;color:#0d1b36}
.tools{display:flex;gap:var(--s2)}
.dl{display:flex;align-items:center;justify-content:center;min-height:var(--tap);font-weight:700;color:var(--pri-ink)}fieldset label.chk span,.chf label.chk span{flex:1}fieldset label.chk input[type=radio],.chf label.chk input[type=radio]{flex:none;width:22px;height:22px;min-width:0;min-height:0;padding:0;margin:0}fieldset label.chk,.chf label.chk{min-height:var(--tap)}
.bdgs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--s2);list-style:none;margin:0;padding:0}.bdg{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:var(--s3);border-radius:12px;background:var(--sunken)}.bdg svg{width:40px;height:40px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.45}.bdg.on{background:var(--ok-soft)}.bdg.on svg{stroke:var(--ok);opacity:1}.bdg .st{font-weight:700;font-size:var(--t-sm)}.bdg.on .st{color:var(--ok)}
textarea{min-height:80px}.card .card{box-shadow:none;border:1px solid var(--sunken)}
@media print{header,.demo,.noprint,#toast,#nav,.wrap>p{display:none!important}.card{break-inside:avoid;box-shadow:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style>'''
def cut(s,a,b): return s[s.index(a):s.index(b)]
line=lambda p:re.search(p,app,re.M).group(0)
shared='\n'.join([line(r'^var \$=.*$'),cut(app,'function esc(','function mx('),line(r'^function card\(.*$'),line(r'^function btn\(.*$'),line(r'^function tg\(.*$'),cut(app,'function toast(','/* المظهر'),line(r'^var toastT.*$') if re.search(r'^var toastT.*$',app,re.M) else 'var toastT;',
 cut(app,'function seg(','function del('),line(r'^var IC=.*$'),line(r'^function ico\(.*$')])
# UNITS و BOOK: فهرس الكتاب (محتوى عام)
data=seed
if not re.search(r'\bUNITS\s*=',data): data+='\n'+line(r'^var UNITS=.*$')
if not re.search(r'\bBOOK\s*=',data): data+='\n'+line(r'^var BOOK=.*$')
for v in('UNITS6','BOOK6'): data+='\n'+line(r'^var %s=.*$'%v)
demo='''window.STUDENT={profile:{name:'طالب تجريبي',code:'ST-000',grade:'الأول الإعدادي'},
homework:[{title:'تمارين مفهوم التناسب',due:'2027-01-03',done:false},{title:'مراجعة النسبة',due:'2026-12-27',done:true}],
exams:[{title:'اختبار التناسب',date:'2027-01-06',max:20,score:null},{title:'اختبار النسبة',date:'2026-12-20',max:20,score:16}],
attendance:[{date:'2026-12-23',present:true},{date:'2026-12-27',present:false}],
skills:[{name:'مفهوم التناسب',pct:85},{name:'حل التناسب',pct:60}]};'''
def build(with_demo,key='mathlab'):
    js=data+'\n'+shared.replace('mathlab_theme',key+'_theme')+'\n'+(demo if with_demo else '')+'\nIC.hw="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9";\n'+rd('xp.js')+rd('revision.js')+rd('student.js')
    body='''<div class="wrap"><header><div class="top"><div><h1><bdi dir="ltr" class="brand"><svg viewBox="4 10 94 82" fill="none" stroke-width="9" aria-hidden="true"><path stroke="#fff" d="M8 60L20 54L36 86H94M36 86L54 16H94"/><path stroke="#cbae6e" d="M45 51H82"/></svg>ENG MATH</bdi></h1><p>حساب الطالب، BY ABDO ZAKI</p></div><div class="tools"><button type="button" id="me" data-a="tab" data-v="me">ملفي</button><button type="button" id="thm" data-a="theme" data-v="toggle"></button></div></div></header>
'''+('<div class="demo">معاينة ببيانات تجريبية، وليست حساب طالب حقيقي</div>\n' if with_demo else '')+'''<div id="toast" hidden></div><nav id="nav" aria-label="الأقسام"></nav><main id="main" style="display:flex;flex-direction:column;gap:12px"></main></div>'''
    return '<title>واجهة طالب ENG MATH</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n'+css+'\n'+body+'\n<script>\n'+js+'\n</script>'
out=sys.argv[1]
os.makedirs(out,exist_ok=True)
page=lambda b:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'+b+'</body></html>'
open(os.path.join(out,'demo.html'),'w',encoding='utf-8').write(page(build(True)))
open(os.path.join(out,'empty.html'),'w',encoding='utf-8').write(page(build(False)))
open(os.path.join(out,'preview.html'),'w',encoding='utf-8').write(build(True,'mlpreview'))

# صفحات الربط الحقيقي بـ Supabase (portal/)
P=os.path.join(D,'..','..','portal')
if '--portal' in sys.argv:
    os.makedirs(P,exist_ok=True)
    full=lambda b:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#0d1b36"><link rel="icon" href="../icon-192.png"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Sora:wght@600;700&display=swap">'+b.replace('<div class="wrap">','</head><body><div class="wrap">',1)+'</body></html>'
    api=rd('api.js')
    mark=lambda f:'window.TEACHER=%s;\n'%f
    student=build(False).replace('\n/* واجهة الطالب.','\n'+mark('false')+api+rd('xp.js')+rd('auth.js')+'\n/* واجهة الطالب.')+'\n<script>if(Api.signedIn())loadPortal();</script>'
    open(os.path.join(P,'student.html'),'w',encoding='utf-8').write(full(student))
    teacher=('<title>لوحة حسابات الطلاب</title>'+css+'<div class="wrap"><header><div class="top"><div><h1><bdi dir="ltr" class="brand"><svg viewBox="4 10 94 82" fill="none" stroke-width="9" aria-hidden="true"><path stroke="#fff" d="M8 60L20 54L36 86H94M36 86L54 16H94"/><path stroke="#cbae6e" d="M45 51H82"/></svg>ENG MATH</bdi></h1><p>حسابات الطلاب (تجريبي)، BY ABDO ZAKI</p></div><button type="button" id="thm" data-a="theme" data-v="toggle"></button></div></header>'
      '<div class="demo">للتجربة: أضف طلابًا وهميين فقط</div><main id="main" style="display:flex;flex-direction:column;gap:12px"></main><p style="text-align:center"><a href="../">رجوع للتطبيق</a></p><div id="toast" hidden></div></div><script>\n'+shared+'\n'+mark('true')+data+'\n'+cut(rd('student.js'),'function ltr(','function lessonRow(')+'\n'+api+rd('xp.js')+rd('track.js')+rd('bank.js')+rd('teacher.js')+'</script>')
    open(os.path.join(P,'teacher.html'),'w',encoding='utf-8').write(full(teacher))
