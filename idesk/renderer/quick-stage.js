'use strict';
(() => {
 const closeSVG='<svg viewBox="0 0 22 22" aria-hidden="true" focusable="false"><path d="M7 7L15 15M15 7L7 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
 window.iDeskQuick={create({initial,beforeNavigate,navigate}){
  let active=initial,previous=null,enabled=true,drag=null,revision=0,prepared=null,pending=null,suppressUntil=0,transition=null,fallback=null;
  const snapshots=new Map(),$=id=>document.getElementById(id);
  try{enabled=JSON.parse(localStorage.getItem('idesk.quick-stage')??'true')!==false;}catch{}
  const card=document.createElement('div');card.id='quickStage';card.hidden=true;card.setAttribute('role','button');card.tabIndex=0;
  card.innerHTML='<div class="quickPreview" aria-hidden="true"><img class="quickImage" alt="" draggable="false"></div><span class="quickBadge toolTile" aria-hidden="true"><img alt="" draggable="false"></span><button type="button" class="iconClose quickClose" aria-label="閉じる">'+closeSVG+'</button><button type="button" class="quickResize" aria-label="Quick Stageのサイズ変更"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17V8a5 5 0 0 1 5-5h9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button><span class="quickThreshold" hidden></span>';document.body.append(card);
  const image=card.querySelector('.quickImage'),grip=card.querySelector('.quickResize'),threshold=card.querySelector('.quickThreshold');
  const area=()=>{const main=document.querySelector('main').getBoundingClientRect(),bar=document.querySelector('.toolbar').getBoundingClientRect();const left=Math.max(0,main.left),right=Math.min(innerWidth,main.right),top=Math.max(0,bar.bottom+8);return {left,right,top,bottom:innerHeight,width:Math.max(1,right-left),height:Math.max(1,innerHeight-top)};};
  function limits(){const work=area(),gap=innerWidth<800?12:20,bottom=innerHeight<600?12:18,max=Math.max(1,Math.min(document.documentElement.clientWidth-gap*2,(work.height-bottom-12)*16/9));return {gap,bottom,max,threshold:Math.min(work.width*.55,max)};}
  function fit(){const r=limits(),reserved=innerWidth-document.body.getBoundingClientRect().right;card.style.right=Math.max(0,r.gap-reserved)+'px';card.style.bottom=r.bottom+'px';card.style.maxWidth=r.max+'px';card.style.width=Math.min(parseFloat(card.style.width)||300,r.max)+'px';card.style.aspectRatio='16 / 9';card.style.maxHeight='none';}
  function reset(){card.style.width='300px';threshold.hidden=true;fit();}
  function show(){reset();const snapshot=snapshots.get(previous);card.hidden=!enabled||!previous||!snapshot;if(card.hidden)return;image.src=snapshot.png;const button=document.querySelector('[data-tab="'+previous+'"]'),badge=card.querySelector('.quickBadge'),style=getComputedStyle(button);badge.querySelector('img').src=button.querySelector('img').getAttribute('src');for(const name of ['--tool-top','--tool-deep','--tool-glow'])badge.style.setProperty(name,style.getPropertyValue(name));card.setAttribute('aria-label',button.getAttribute('aria-label'));card.dataset.previewTool=previous;card.dataset.staticSelects=String(snapshot.selects);}
  const nextPaint=()=>Promise.race([new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),new Promise(resolve=>setTimeout(resolve,60))]);
  async function capture(){
   if(!window.iDeskPreview)return null;
   if(pending)return pending;
   const source=active,section=$(source);if(!section||section.hidden)return null;
   snapshots.delete(source);
   pending=(async()=>{
    window.iDeskMotion.finish();
    document.documentElement.dataset.quickCapturing='true';
    try{
     await nextPaint();const r=section.getBoundingClientRect(),work=area();const rect={x:Math.max(work.left,r.left),y:Math.max(work.top,r.top),width:0,height:0};rect.width=Math.min(work.right,r.right)-rect.x;rect.height=Math.min(work.bottom,r.bottom)-rect.y;if(rect.width<1||rect.height<1)return null;
     // Only select controls are painted as static text. A physical unit named V is preserved.
     const selects=[...section.querySelectorAll('select,summary,[aria-haspopup="listbox"]')].filter(n=>n.getClientRects().length).map(n=>{const b=n.getBoundingClientRect(),style=getComputedStyle(n);return {x:b.x-rect.x,y:b.y-rect.y,width:b.width,height:b.height,text:n.tagName==='SELECT'?(n.selectedOptions[0]?.textContent||n.value):n.textContent.trim(),color:style.color,font:style.font,summary:n.tagName==='SUMMARY'};});
     const raw=await window.iDeskPreview.capture(rect);if(!raw||active!==source||!document.documentElement.hasAttribute('data-quick-capturing'))return null;
     const bitmap=new Image();bitmap.src=raw;await bitmap.decode();const canvas=document.createElement('canvas');canvas.width=Math.min(1400,bitmap.naturalWidth);canvas.height=Math.max(1,Math.round(bitmap.naturalHeight*canvas.width/bitmap.naturalWidth));const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);ctx.scale(canvas.width/rect.width,canvas.height/rect.height);
     for(const select of selects){if(select.x+select.width<0||select.y+select.height<0||select.y>rect.height)continue;const sx=canvas.width/rect.width,sy=canvas.height/rect.height,pixel=ctx.getImageData(Math.max(0,Math.min(canvas.width-1,Math.floor((select.x+(select.summary?select.width-3:4))*sx))),Math.max(0,Math.min(canvas.height-1,Math.floor((select.y+select.height/2)*sy))),1,1).data;ctx.save();ctx.beginPath();ctx.rect(select.x,select.y,select.width,select.height);ctx.clip();ctx.fillStyle='rgb('+pixel[0]+','+pixel[1]+','+pixel[2]+')';ctx.fillRect(select.x,select.y,select.width,select.height);ctx.fillStyle=select.color;ctx.font=select.font||'12px sans-serif';ctx.textBaseline='middle';ctx.fillText(select.text,select.x+7,select.y+select.height/2,Math.max(1,select.width-14));ctx.restore();}
     const snapshot={png:canvas.toDataURL('image/png'),width:rect.width,height:rect.height,selects:selects.length};snapshots.set(source,snapshot);return snapshot;
    }catch(error){console.warn('Quick Stage capture:',error.message);return null;}finally{delete document.documentElement.dataset.quickCapturing;}
   })();try{return await pending;}finally{pending=null;}
  }
  function clearNames(){for(const node of document.querySelectorAll('[data-quick-transition]')){node.style.viewTransitionName='';delete node.dataset.quickTransition;}}
  async function exchange(id,token){
   transition?.skipTransition();clearNames();const source=$(active),fromCard=card.getBoundingClientRect(),fromMain=source.getBoundingClientRect(),incomingImage=image.src;
   const commit=()=>{if(token!==revision||active===id)return;prepared=id;navigate(id);prepared=null;};
   if(card.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){commit();return;}
   document.documentElement.dataset.quickSwapping=String(token);
   if(document.startViewTransition){
    source.style.viewTransitionName='desk-main';source.dataset.quickTransition='';card.style.viewTransitionName='desk-peek';card.dataset.quickTransition='';
    try{let current;current=document.startViewTransition(()=>{if(transition!==current||token!==revision)return;clearNames();commit();$(id).style.viewTransitionName='desk-peek';$(id).dataset.quickTransition='';card.style.viewTransitionName='desk-main';card.dataset.quickTransition='';});transition=current;
     await current.ready;await current.finished;if(transition===current){transition=null;clearNames();}if(document.documentElement.dataset.quickSwapping===String(token))delete document.documentElement.dataset.quickSwapping;return;
    }catch{transition?.skipTransition();transition=null;clearNames();if(token!==revision){if(document.documentElement.dataset.quickSwapping===String(token))delete document.documentElement.dataset.quickSwapping;return;}}
   }
   // Bounded positional fallback; the original stateful tool remains mounted.
   const ghost=document.createElement('img');ghost.className='quickExchangeGhost';ghost.alt='';ghost.src=incomingImage;ghost.setAttribute('aria-hidden','true');Object.assign(ghost.style,{left:fromCard.left+'px',top:fromCard.top+'px',width:fromCard.width+'px',height:fromCard.height+'px'});document.body.append(ghost);commit();const end=$(id).getBoundingClientRect(),small=card.getBoundingClientRect();
   const options={duration:285,easing:'cubic-bezier(.2,.8,.2,1)'};const a=ghost.animate([{left:fromCard.left+'px',top:fromCard.top+'px',width:fromCard.width+'px',height:fromCard.height+'px',borderRadius:'16px'},{left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px',borderRadius:'13px'}],options);
   const outgoing=document.createElement('img');outgoing.className='quickExchangeGhost';outgoing.alt='';outgoing.src=snapshots.get(source.id)?.png||image.src;outgoing.setAttribute('aria-hidden','true');Object.assign(outgoing.style,{left:fromMain.left+'px',top:fromMain.top+'px',width:fromMain.width+'px',height:fromMain.height+'px',zIndex:'499'});document.body.append(outgoing);card.style.visibility='hidden';
   const b=outgoing.animate([{left:fromMain.left+'px',top:fromMain.top+'px',width:fromMain.width+'px',height:fromMain.height+'px',borderRadius:'0px'},{left:small.left+'px',top:small.top+'px',width:small.width+'px',height:small.height+'px',borderRadius:'16px'}],options);
   const current={ghosts:[ghost,outgoing],animations:[a,b]};fallback=current;await Promise.all([a.finished.catch(()=>{}),b.finished.catch(()=>{})]);ghost.remove();outgoing.remove();if(fallback===current){fallback=null;card.style.visibility='';}if(document.documentElement.dataset.quickSwapping===String(token))delete document.documentElement.dataset.quickSwapping;
  }
  function stopExchange(){transition?.skipTransition();if(fallback){fallback.animations.forEach(a=>a.cancel());fallback.ghosts.forEach(g=>g.remove());fallback=null;card.style.visibility='';}}
  async function go(id){if(!document.querySelector('[data-tab="'+id+'"]'))return;stopExchange();beforeNavigate();const token=++revision;if(id===active)return;const source=active;if(enabled)await capture();if(token!==revision||source!==active)return;await exchange(id,token);}
  // Capture before user navigation. Internal synchronous commits keep their existing API.
  document.addEventListener('click',event=>{const button=event.target.closest('[data-tab],#toRel');if(!button||event.defaultPrevented)return;event.preventDefault();event.stopImmediatePropagation();if(button.dataset.tab)void go(button.dataset.tab);else{const token=++revision;beforeNavigate();void (async()=>{if(enabled)await capture();if(token===revision)button.onclick?.call(button,event);})();}},true);
  function swap(){if(enabled&&previous)void go(previous);}
  card.onclick=event=>{if(performance.now()>=suppressUntil&&!event.target.closest('button'))swap();};card.onkeydown=event=>{if(event.target===card&&['Enter',' '].includes(event.key)){event.preventDefault();swap();}};
  card.querySelector('.quickClose').onclick=event=>{event.stopPropagation();++revision;stopExchange();card.hidden=true;};
  $('quickEnabled').checked=enabled;$('quickEnabled').oninput=event=>{enabled=event.target.checked;++revision;stopExchange();previous=null;card.hidden=true;cancelDrag();snapshots.clear();try{localStorage.setItem('idesk.quick-stage',JSON.stringify(enabled));}catch{}};
  function cancelDrag(){if(!drag)return;card.style.width=drag.width+'px';drag=null;threshold.hidden=true;suppressUntil=performance.now()+400;}
  function widthAt(event){return Math.max(Math.min(180,limits().max),Math.min(limits().max,drag.width+drag.x-event.clientX));}
  grip.onpointerdown=event=>{event.preventDefault();event.stopPropagation();drag={id:event.pointerId,x:event.clientX,width:card.getBoundingClientRect().width};grip.setPointerCapture(event.pointerId);};grip.onclick=event=>event.stopPropagation();
  document.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.id)return;const width=widthAt(event);card.style.width=width+'px';threshold.hidden=width<limits().threshold-.5;},true);
  document.addEventListener('pointerup',event=>{if(!drag||event.pointerId!==drag.id)return;const width=widthAt(event),ready=width>=limits().threshold-.5;card.style.width=width+'px';drag=null;threshold.hidden=true;suppressUntil=performance.now()+400;if(ready)swap();},true);
  document.addEventListener('pointercancel',cancelDrag,true);document.addEventListener('keydown',event=>{if(event.key==='Escape')cancelDrag();});window.addEventListener('resize',()=>{cancelDrag();fit();});
  const language=()=>{threshold.textContent=window.iDeskLanguage?.get()==='en'?'Release to switch':'離して切り替え';};window.addEventListener('idesk-language-change',language);language();fit();
  return Object.freeze({go,capture,cancelNavigation(){++revision;stopExchange();delete document.documentElement.dataset.quickCapturing;},beforeChoose(id){if(id===active)return;if(prepared!==id)++revision;cancelDrag();if(enabled)previous=active;},afterChoose(id){const changed=id!==active;active=id;if(changed)show();},state:()=>({active,previous,enabled,preview:card.dataset.previewTool,hasImage:!!image.getAttribute('src'),snapshots:snapshots.size,limits:limits(),transitioning:!!(pending||transition||fallback)})});
 }};
})();
