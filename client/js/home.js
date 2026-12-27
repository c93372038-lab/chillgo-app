(function(){var base=window.fx,prev,io,seen={},ease='cubic-bezier(0.16,1,0.3,1)';
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
window.fx=function(k,n){if(base)base(k,n);var app=document.getElementById('app'),ph=app.parentNode;app.dataset.scr=k;
var bg=document.getElementById('mesh');if(!bg){bg=document.createElement('div');bg.id='mesh';bg.innerHTML='<i></i><i></i><i></i>';ph.insertBefore(bg,app)}bg.hidden=k!=='homehome';
if(io)io.disconnect();if(k!=='homehome'){prev=null;seen={};return}
var box=app.querySelector('.cat-grid-scroll'),on=box&&box.querySelector('.cat-pill.on');
if(on){var r=document.createElement('span');r.className='cat-ring';var p={left:on.offsetLeft+'px',top:on.offsetTop+'px',width:on.offsetWidth+'px',height:on.offsetHeight+'px'};Object.assign(r.style,p);box.appendChild(r);
if(prev&&!calm&&prev.left+prev.top!==p.left+p.top)r.animate([prev,p],{duration:450,easing:ease});prev=p}
if(calm||!window.IntersectionObserver)return;
io=new IntersectionObserver(function(l){l.forEach(function(x){if(!x.isIntersecting)return;io.unobserve(x.target);var id=x.target.firstChild.dataset.id;if(seen[id])return;seen[id]=1;x.target.animate([{opacity:0,translate:'0 30px'},{opacity:1,translate:'0 0'}],{duration:600,easing:ease})})},{threshold:.12});
app.querySelectorAll('.vblock').forEach(function(v){io.observe(v)})}})();