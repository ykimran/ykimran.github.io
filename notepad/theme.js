(() => {
 const root=document.documentElement;
 const system=window.matchMedia('(prefers-color-scheme: dark)');
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
 // Share the portfolio's preference, falling back to the device setting.
 let saved;
 try{saved=localStorage.getItem('theme')}catch{}
 let theme=saved==='light'||saved==='dark'?saved:system.matches?'dark':'light';
 root.dataset.theme=theme;
 const moon='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.7 13A8.3 8.3 0 0 1 11 3.3 8.4 8.4 0 1 0 20.7 13Z"/></svg>';
 const sun='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
 document.addEventListener('DOMContentLoaded',()=>{
  const toggle=document.querySelector('.theme-toggle');
  if(!toggle)return;
  const apply=t=>{
   theme=t;root.dataset.theme=t;
   toggle.innerHTML=t==='light'?moon:sun;
   const label='Switch to '+(t==='light'?'dark':'light')+' mode';
   toggle.title=label;toggle.setAttribute('aria-label',label);
   document.querySelector('meta[name="theme-color"]').content=t==='light'?'#fbfaf6':'#191815';
  };
  apply(theme);toggle.hidden=false;
  toggle.addEventListener('click',async()=>{
   if(toggle.disabled)return;
   toggle.disabled=true;
   const next=theme==='dark'?'light':'dark';
   const change=()=>{apply(next);try{localStorage.setItem('theme',next)}catch{}};
   try{
    if(reduce.matches||typeof document.startViewTransition!=='function'){change();return}
    const rect=toggle.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    root.style.setProperty('--theme-ripple-x',x+'px');
    root.style.setProperty('--theme-ripple-y',y+'px');
    root.classList.add('theme-ripple');
    const transition=document.startViewTransition(change);
    try{
     await transition.ready;
     await root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]},
      {duration:650,easing:'cubic-bezier(.4,0,.2,1)',pseudoElement:'::view-transition-new(root)',fill:'both'}).finished;
    }catch{transition.skipTransition()}
    await transition.finished;
   }catch{change()}
   finally{root.classList.remove('theme-ripple');root.style.removeProperty('--theme-ripple-x');root.style.removeProperty('--theme-ripple-y');toggle.disabled=false}
  });
  window.addEventListener('storage',event=>{if(event.key==='theme'&&(event.newValue==='light'||event.newValue==='dark'))apply(event.newValue)});
 });
})();
