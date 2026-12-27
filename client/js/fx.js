(function(){var key,qty=0,had=false,last,t,ease='cubic-bezier(0.16,1,0.3,1)';
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('click',function(e){var b=e.target.closest('[data-act=inc]');if(b)last=b.dataset.id},true);
window.fx=function(k,n){var r=document.getElementById('app');if(calm)return;
if(k!==key){key=k;r.classList.add('enter');clearTimeout(t);t=setTimeout(function(){r.classList.remove('enter')},900)}
var m=r.querySelector('.dish-sheet');if(m&&!had)m.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:450,easing:ease,composite:'add'});had=!!m;
var id=last;last=null;var q=n>qty;qty=n;
if(id&&q)requestAnimationFrame(function(){r.querySelectorAll('[data-act=inc][data-id="'+id+'"]').forEach(function(b){b.animate([{scale:.92},{scale:1.15},{scale:1}],{duration:420,easing:ease})});
var c=r.querySelector('.cart-pill-cnt');if(c)c.animate([{scale:1},{scale:1.45},{scale:1}],{duration:420,easing:ease})})}})();