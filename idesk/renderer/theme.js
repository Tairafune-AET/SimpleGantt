'use strict';
(() => {
  const key='idesk.appearance',media=matchMedia('(prefers-color-scheme: dark)');
  let stored=null;
  try{stored=localStorage.getItem(key);}catch{}
  let preference=['light','dark'].includes(stored)?stored:'system',changed=false;
  const icons={
    light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.1A8.5 8.5 0 0 1 9.9 3.5 8.5 8.5 0 1 0 20.5 14.1Z"/></svg>',
    dark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>',
  };
  function notify(){
    const frame=document.getElementById('researchGantt');
    if(frame?.hasAttribute('srcdoc'))frame.contentWindow.postMessage({channel:'idesk-theme',theme:document.documentElement.dataset.theme},'*');
  }
  function apply(){
    const theme=preference==='system'?(media.matches?'dark':'light'):preference;
    document.documentElement.dataset.theme=theme;
    const button=document.getElementById('themeToggle');
    if(button){
      button.innerHTML=icons[theme];
      const label=theme==='dark'?'ライトモードに切り替え':'ダークモードに切り替え';
      button.setAttribute('aria-label',label);button.title=label;
      button.setAttribute('aria-pressed',String(theme==='dark'));
    }
    notify();
  }
  function set(theme){
    if(!['light','dark'].includes(theme))return;
    changed=true;preference=theme;
    try{localStorage.setItem(key,theme);}catch{}
    apply();
  }
  window.iDeskTheme=Object.freeze({set});
  window.addEventListener('message',event=>{
    const frame=document.getElementById('researchGantt');
    if(event.source!==frame?.contentWindow||event.origin!=='null'||event.data?.channel!=='idesk-theme-request')return;
    notify();
  });
  media.addEventListener('change',()=>{if(preference==='system')apply();});
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    document.getElementById('themeToggle').onclick=()=>set(document.documentElement.dataset.theme==='dark'?'light':'dark');
    document.getElementById('researchGantt').addEventListener('load',notify);
    apply();
  });
  // Seed the app preference from the old Gantt choice only on first adoption.
  if(!['light','dark'].includes(stored)&&window.labDeskGantt)window.labDeskGantt.read().then(text=>{
    const appearance=JSON.parse(text).settings.appearance;
    if(!changed&&['light','dark'].includes(appearance))set(appearance);
  }).catch(()=>{});
})();
