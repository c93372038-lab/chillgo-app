(function(){var base=window.fx,prev,ease='cubic-bezier(0.16,1,0.3,1)';
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
window.fx=function(k,n){if(base)base(k,n);var app=document.getElementById('app'),ph=app.parentNode;app.dataset.scr=k;
var bg=document.getElementById('mesh');if(!bg){bg=document.createElement('div');bg.id='mesh';bg.innerHTML='<i></i><i></i><i></i>';ph.insertBefore(bg,app)}bg.hidden=k!=='homehome';
if(k!=='homehome'){prev=null;return}
var box=app.querySelector('.cat-grid-scroll'),on=box&&box.querySelector('.cat-pill.on');
if(on){var r=document.createElement('span');r.className='cat-ring';var p={left:on.offsetLeft+'px',top:on.offsetTop+'px',width:on.offsetWidth+'px',height:on.offsetHeight+'px'};Object.assign(r.style,p);box.appendChild(r);
if(prev&&!calm&&prev.left+prev.top!==p.left+p.top)r.animate([prev,p],{duration:360,easing:ease});prev=p}}})();