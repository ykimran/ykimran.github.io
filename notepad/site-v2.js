document.documentElement.classList.add('js');
const root=document.documentElement,themeBtn=document.getElementById('theme'),header=document.getElementById('header'),menuBtn=document.getElementById('menu-btn'),menu=document.getElementById('nav-menu');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchLite=root.classList.contains('touch-lite')||matchMedia('(pointer: coarse)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
if(touchLite)root.classList.add('touch-lite');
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
    duration:720,easing:'cubic-bezier(.35,0,.25,1)',pseudoElement:'::view-transition-new(root)',fill:'both'
   });
   await reveal.finished;
  }catch(e){tr.skipTransition()}
  await tr.finished;
 }catch(e){applyTheme(next,true)}
 finally{root.classList.remove('theme-ripple');root.style.removeProperty('--rx');root.style.removeProperty('--ry');themeBtn.disabled=false}
});
function closeMenu(){menu.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');menuBtn.setAttribute('aria-label','Open menu')}
menuBtn.addEventListener('click',()=>{const opened=menu.classList.toggle('open');menuBtn.setAttribute('aria-expanded',String(opened));menuBtn.setAttribute('aria-label',opened?'Close menu':'Open menu');if(touchLite&&opened)updateTouchNav()});
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('click',e=>{if(!header.contains(e.target))closeMenu()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
const reveals=document.querySelectorAll('.reveal');
if('IntersectionObserver' in window&&!reducedMotion&&!touchLite){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.12});reveals.forEach(el=>observer.observe(el))}else reveals.forEach(el=>el.classList.add('visible'));
// Use one passive scroll listener and at most one update per frame.
// Section geometry is refreshed only when the layout changes, never on an ordinary scroll.
const localLinks=[...menu.querySelectorAll('a[href^="#"]')];
const sections=[document.querySelector('.hero'),document.getElementById('features'),document.getElementById('explore'),document.getElementById('download')].filter(Boolean);
// On touch screens use the browser's native intersection tracking for the
// sticky header, with no per-scroll JavaScript or forced layout reads.
// Active navigation is updated only on section intersections, not every scroll frame.
let lastTouchActive=-1;
function updateTouchNav(){
 if(!sections.length)return;
 let current=0;
 const threshold=innerHeight-Math.round(innerHeight*.65)+1;
 for(let i=0;i<sections.length;i++)if(sections[i].getBoundingClientRect().top<=threshold)current=i;
 if(current===lastTouchActive)return;
 lastTouchActive=current;
 localLinks.forEach((link,i)=>{
  const active=i===current;
  link.classList.toggle('active',active);
  if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
 });
}
if(touchLite){
 const setHeader=()=>header.classList.toggle('scrolled',window.scrollY>40);
 setHeader();
 if('IntersectionObserver' in window){
  const sentinel=document.createElement('span');
  sentinel.className='scroll-sentinel';sentinel.setAttribute('aria-hidden','true');
  document.body.append(sentinel);
  const headerObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)header.classList.toggle('scrolled',entry.boundingClientRect.bottom<=0);
  },{threshold:0});
  headerObserver.observe(sentinel);
  // Observe a viewport band ending at the same 35% activation threshold
  // used on desktop. Only intersection changes require layout reads.
  if(sections.length){
   let sectionObserver,observedWidth=innerWidth;
   const observeSections=()=>{
    if(sectionObserver)sectionObserver.disconnect();
    sectionObserver=new IntersectionObserver(updateTouchNav,{rootMargin:'0px 0px -'+Math.round(innerHeight*.65)+'px 0px',threshold:0});
    sections.forEach(section=>sectionObserver.observe(section));
    updateTouchNav();
   };
   observeSections();
   window.addEventListener('resize',()=>{
    if(innerWidth!==observedWidth){observedWidth=innerWidth;observeSections()}
   },{passive:true});
  }
 }else{
  let frame=0;
  window.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{setHeader();updateTouchNav();frame=0})},{passive:true});
 }
 window.addEventListener('pageshow',setHeader);
 const ticker=document.querySelector('.ticker');
 if(ticker){ticker.tabIndex=0;ticker.setAttribute('role','region');ticker.setAttribute('aria-label','App highlights — swipe or scroll horizontally')}
}else{
const sectionTops=[];
let scrollFrame=0,geometryDirty=true,layoutWidth=innerWidth,lastHeaderState=null,lastActive=-1;
function updateScroll(){
 scrollFrame=0;
 const y=window.scrollY;
 if(geometryDirty){
  sectionTops.length=0;
  for(const section of sections)sectionTops.push(section.getBoundingClientRect().top+y);
  geometryDirty=false;
 }
 const nextHeaderState=y>40;
 if(nextHeaderState!==lastHeaderState){
  header.classList.toggle('scrolled',nextHeaderState);
  lastHeaderState=nextHeaderState;
 }
 if(!sections.length)return;
 let current=0;
 const threshold=y+innerHeight*.35;
 for(let i=0;i<sectionTops.length;i++)if(sectionTops[i]<=threshold)current=i;
 if(current===lastActive)return;
 // Update only when the active section actually changes.
 localLinks.forEach((link,i)=>{
  const active=i===current;
  link.classList.toggle('active',active);
  if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
 });
 lastActive=current;
}
function scheduleScroll(){if(!scrollFrame)scrollFrame=requestAnimationFrame(updateScroll)}
function invalidateGeometry(){geometryDirty=true;scheduleScroll()}
window.addEventListener('scroll',scheduleScroll,{passive:true});
window.addEventListener('resize',()=>{
 // Mobile browser chrome can resize the viewport height while the user scrolls.
 // Re-measure only for a width/layout change; the height-based threshold is always current.
 if(innerWidth!==layoutWidth){layoutWidth=innerWidth;geometryDirty=true}
 scheduleScroll();
},{passive:true});
if('ResizeObserver' in window&&sections.length){
 const layoutObserver=new ResizeObserver(invalidateGeometry);
 layoutObserver.observe(header);
 sections.forEach(section=>layoutObserver.observe(section));
}
document.querySelectorAll('details').forEach(details=>details.addEventListener('toggle',invalidateGeometry));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(invalidateGeometry);
window.addEventListener('pageshow',invalidateGeometry);
updateScroll();
}

// Continuous decorative motion is paused outside the viewport, not removed.
// A small pre-roll margin resumes each animation smoothly as it approaches the screen.
const motionSurfaces=document.querySelectorAll('.ticker,.flow-illustration');
if(!touchLite&&'IntersectionObserver' in window&&motionSurfaces.length){
 root.classList.add('managed-motion');
 const motionObserver=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle('motion-visible',entry.isIntersecting);
 },{rootMargin:'64px 0px',threshold:0});
 motionSurfaces.forEach(surface=>motionObserver.observe(surface));
 const suspendMotion=()=>root.classList.toggle('motion-suspended',document.hidden);
 document.addEventListener('visibilitychange',suspendMotion);
 suspendMotion();
}
const tabs=[...document.querySelectorAll('.tab')];
function selectTab(tab,focus=false){tabs.forEach(t=>{const yes=t===tab;t.setAttribute('aria-selected',String(yes));t.tabIndex=yes?0:-1;const screen=document.getElementById('demo-'+t.dataset.screen);screen.hidden=!yes;screen.classList.toggle('active',yes)});if(focus)tab.focus()}
tabs.forEach((t,i)=>{t.addEventListener('click',()=>selectTab(t));t.addEventListener('keydown',e=>{let next;if(e.key==='ArrowRight')next=(i+1)%tabs.length;else if(e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();selectTab(tabs[next],true)}})});
document.querySelectorAll('.btn').forEach(el=>el.addEventListener('pointerdown',e=>{if(reducedMotion)return;const r=el.getBoundingClientRect(),size=Math.max(r.width,r.height)*2,span=document.createElement('span');span.className='ripple';Object.assign(span.style,{width:size+'px',height:size+'px',left:e.clientX-r.left-size/2+'px',top:e.clientY-r.top-size/2+'px'});el.append(span);span.addEventListener('animationend',()=>span.remove())}));

// Resolve platform-specific assets only when the download section approaches
// the viewport. The static links always lead to GitHub's latest release.
function applyLatestRelease(release){
 if(!release||release.draft||release.prerelease||!/^v\d+\.\d+\.\d+$/.test(release.tag_name)||!Array.isArray(release.assets))return false;
 const tag=release.tag_name,version=tag.slice(1),prefix='https://github.com/ykimran/Notepad/releases/download/'+tag+'/';
 const targets=[
  ['download-android','Notepad-'+tag+'.apk'],
  ['download-windows','Notepad-'+version+'-windows-x64-setup.exe'],
  ['download-portable','Notepad-'+version+'-windows-x64-portable.exe'],
  ['download-checksums','SHA256SUMS.txt']
 ];
 const matches=targets.map(([id,name])=>{
  const a=release.assets.find(asset=>asset.name===name&&asset.state==='uploaded'&&asset.browser_download_url===prefix+name);
  const link=document.getElementById(id);
  return {a,link};
 });
 // A partial or unusual release must not display a misleading version.
 if(matches.slice(0,3).some(({a,link})=>!a||!link))return false;
 matches.forEach(({a,link})=>{if(a&&link)link.href=a.browser_download_url});
 document.getElementById('release-status').textContent='Latest stable release · '+tag;
 return true;
}
const downloadSection=document.getElementById('download');
let releaseRequested=false;
async function resolveLatestRelease(){
 if(releaseRequested)return;
 releaseRequested=true;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
 try{
  const response=await fetch('https://api.github.com/repos/ykimran/Notepad/releases/latest',{credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/vnd.github+json'},signal:controller.signal});
  if(response.ok)applyLatestRelease(await response.json());
 }catch(e){/* Offline, rate-limited, or blocked: keep the static release links. */}
 finally{clearTimeout(timeout)}
}
if(downloadSection){
 if('IntersectionObserver' in window){
  const downloadObserver=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){downloadObserver.disconnect();resolveLatestRelease()}
  },{rootMargin:'240px 0px'});
  downloadObserver.observe(downloadSection);
 }else resolveLatestRelease();
}
