document.documentElement.classList.add('js');
const root=document.documentElement,themeBtn=document.getElementById('theme'),header=document.getElementById('header'),menuBtn=document.getElementById('menu-btn'),menu=document.getElementById('nav-menu');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function applyTheme(theme,save=false){root.dataset.theme=theme;themeBtn.setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');document.querySelector('meta[name=theme-color]').content=theme==='dark'?'#171611':'#fbfaf5';if(save)try{localStorage.setItem('theme',theme)}catch(e){}}
applyTheme(root.dataset.theme);
window.addEventListener('storage',e=>{if(e.key==='theme'&&(e.newValue==='light'||e.newValue==='dark'))applyTheme(e.newValue)});
themeBtn.addEventListener('click',async e=>{
 if(themeBtn.disabled)return;
 const next=root.dataset.theme==='dark'?'light':'dark';
 if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){applyTheme(next,true);return}
 const rect=themeBtn.getBoundingClientRect(),x=e.clientX||rect.left+rect.width/2,y=e.clientY||rect.top+rect.height/2;
 const end=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
 root.style.setProperty('--rx',x+'px');root.style.setProperty('--ry',y+'px');root.classList.add('theme-ripple');themeBtn.disabled=true;
 try{
  const tr=document.startViewTransition(()=>applyTheme(next,true));
  try{
   await tr.ready;
   // Keep the fully revealed incoming snapshot visible until the view transition is removed.
   // Without fill, the clip path reverts to its initial zero-radius CSS value at the end.
   const reveal=root.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+end+'px at '+x+'px '+y+'px)']},{
    duration:560,easing:'cubic-bezier(.2,.7,.3,1)',pseudoElement:'::view-transition-new(root)',fill:'both'
   });
   await reveal.finished;
  }catch(e){tr.skipTransition()}
  await tr.finished;
 }catch(e){applyTheme(next,true)}
 finally{root.classList.remove('theme-ripple');root.style.removeProperty('--rx');root.style.removeProperty('--ry');themeBtn.disabled=false}
});
const updateHeader=()=>header.classList.toggle('scrolled',window.scrollY>40);updateHeader();window.addEventListener('scroll',updateHeader,{passive:true});
function closeMenu(){menu.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');menuBtn.setAttribute('aria-label','Open menu')}
menuBtn.addEventListener('click',()=>{const opened=menu.classList.toggle('open');menuBtn.setAttribute('aria-expanded',String(opened));menuBtn.setAttribute('aria-label',opened?'Close menu':'Open menu')});
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('click',e=>{if(!header.contains(e.target))closeMenu()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
const reveals=document.querySelectorAll('.reveal');
if('IntersectionObserver' in window&&!reducedMotion){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.12});reveals.forEach(el=>observer.observe(el))}else reveals.forEach(el=>el.classList.add('visible'));
const localLinks=[...menu.querySelectorAll('a[href^="#"]')];
const sections=[document.querySelector('.hero'),document.getElementById('features'),document.getElementById('explore'),document.getElementById('download')];
function updateNav(){let current=0;sections.forEach((s,i)=>{if(s&&s.getBoundingClientRect().top<=innerHeight*.35)current=i});localLinks.forEach((a,i)=>{a.classList.toggle('active',i===current);if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}
if(document.querySelector('.hero')){window.addEventListener('scroll',updateNav,{passive:true});updateNav();}
const tabs=[...document.querySelectorAll('.tab')];
function selectTab(tab,focus=false){tabs.forEach(t=>{const yes=t===tab;t.setAttribute('aria-selected',String(yes));t.tabIndex=yes?0:-1;const screen=document.getElementById('demo-'+t.dataset.screen);screen.hidden=!yes;screen.classList.toggle('active',yes)});if(focus)tab.focus()}
tabs.forEach((t,i)=>{t.addEventListener('click',()=>selectTab(t));t.addEventListener('keydown',e=>{let next;if(e.key==='ArrowRight')next=(i+1)%tabs.length;else if(e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();selectTab(tabs[next],true)}})});
document.querySelectorAll('.btn').forEach(el=>el.addEventListener('pointerdown',e=>{if(reducedMotion)return;const r=el.getBoundingClientRect(),size=Math.max(r.width,r.height)*2,span=document.createElement('span');span.className='ripple';Object.assign(span.style,{width:size+'px',height:size+'px',left:e.clientX-r.left-size/2+'px',top:e.clientY-r.top-size/2+'px'});el.append(span);span.addEventListener('animationend',()=>span.remove())}));
