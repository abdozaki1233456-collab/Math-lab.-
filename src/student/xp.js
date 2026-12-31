/* النقاط والمستويات (عرض فقط؛ الحساب في الخادم). المستوى n يبدأ من 50×n×(n−1): 0، 100، 300، 600، 1000… */
var XPK={lesson:'دروس مكتملة',test:'اختبارات',high:'نتائج مرتفعة',homework:'واجبات متسلمة',attendance:'حضور حصص'};
function level(total){var n=1;while(total>=50*(n+1)*n)n++;var from=50*n*(n-1),next=50*(n+1)*n;return{n:n,from:from,next:next,pct:Math.floor((total-from)/(next-from)*100)}}
