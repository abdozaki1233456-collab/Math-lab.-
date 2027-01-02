/* النقاط والمستويات (عرض فقط؛ الحساب في الخادم). المستوى n يبدأ من 50×n×(n−1): 0، 100، 300، 600، 1000… */
var XPK={lesson:'دروس مكتملة',test:'اختبارات',high:'نتائج مرتفعة',homework:'واجبات متسلمة',attendance:'حضور حصص',challenge:'تحديات',revision:'مراجعات'};
var LVL=['','سهل','متوسط','صعب'];
var CAT={mental:'الحساب الذهني',ops:'العمليات الحسابية',ratio:'النسب والتناسب',algebra:'الجبر',geometry:'الهندسة',logic:'التفكير المنطقي'};
var PER={week:'الأسبوع',month:'الشهر',all:'كل الوقت'};
function until(d){return new Date(d).toLocaleString('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'numeric',hour:'numeric',minute:'2-digit'})}
function span(c){return new Date(c.ends)-new Date(c.starts)<=864e5*1.5?'تحدي يومي':'تحدي أسبوعي'}
function level(total){var n=1;while(total>=50*(n+1)*n)n++;var from=50*n*(n-1),next=50*(n+1)*n;return{n:n,from:from,next:next,pct:Math.floor((total-from)/(next-from)*100)}}
/* الشارات: الشرط ظاهر للطالب، والتحقق في الخادم */
var BDG={first_test:['أول اختبار','اتسجلت درجتك في أول اختبار'],xp100:['أول 100 نقطة','اجمع 100 نقطة'],diligent:['الطالب المجتهد','سلّم 5 واجبات'],
 champion:['بطل الرياضيات','3 نتائج مرتفعة'],week:['أسبوع من الالتزام','5 أيام مذاكرة أو حضور خلال 7 أيام'],unit:['متفوق الوحدة','كل دروس وحدة بنتيجة مرتفعة']};
function earned(b){return Object.keys(BDG).filter(function(k){return b&&b[k]&&+b[k].have>=+b[k].need})}
