'use strict';
(() => {
  const $=id=>document.getElementById(id),unitChoices=new Map(),resultChoices=new Map();
  const energy=[['eV',1e-6],['keV',1e-3],['MeV',1],['GeV',1e3],['TeV',1e6],['J',1/1.602176634e-13]];
  const mass=[...energy.filter(([u])=>u!=='J').map(([u,v])=>[u+'/c²',v]),...Object.entries({kg:1,g:1e-3,mg:1e-6,'μg':1e-9,ng:1e-12}).map(([u,v])=>[u,v/1.7826619216278976e-30])];
  const frequency=[['Hz',1],['kHz',1e3],['MHz',1e6],['GHz',1e9],['THz',1e12]];
  function options(id,kind){return id==='mass'?mass:kind==='g'||kind==='b'?[]:kind==='l'?Object.entries(window.iDeskPhysics.waveScales.l):kind==='f'?frequency:kind==='p'?energy.filter(([u])=>u!=='J').map(([u,v])=>[u+'/c',v]):energy;}
  function refreshInputUnits(){
    for(const id of ['mass','rv','mlValue']){
      const input=$(id);if(!input)continue;
      const kind=id==='rv'?$('kind').value:id==='mlValue'?$('mlKind').value:'mass';
      const list=options(id,kind),key=id+':'+kind;let select=$(id+'Scale');
      if(!select){select=document.createElement('select');select.id=id+'Scale';select.className='convInputUnit';select.setAttribute('aria-label','入力単位');input.closest('label').append(select);
        select.addEventListener('input',()=>{unitChoices.set(select.dataset.key,select.value);input.dispatchEvent(new Event('input',{bubbles:true}));});}
      if(select.dataset.key!==key){select.dataset.key=key;select.replaceChildren(...list.map(([u])=>new Option(u,u)));select.value=unitChoices.get(key)||(id==='mass'?'MeV/c²':kind==='p'?'MeV/c':kind==='l'?'mm':kind==='f'?'Hz':'MeV');}
      select.hidden=!list.length;
      let number=input.closest('.convNumber');
      if(!number){number=document.createElement('span');number.className='convNumber';input.before(number);number.append(input);}
      number.classList.add('unifiedNumber');if(select.parentElement!==number)number.append(select);
      if($(id+'Unit'))$(id+'Unit').hidden=!!list.length;
      if(list.length){input.setAttribute('aria-label','値 ('+select.value+')');input.parentElement.style.setProperty('--unit-space','9px');}
    }
  }
  function inputValue(id,value,kind='mass'){
    if(kind==='l')return window.iDeskPhysics.convertWave(value,'l',$('mlValueScale')?.value||'mm','f','Hz');
    const list=options(id,kind),unit=$(id+'Scale')?.value||unitChoices.get(id+':'+kind);
    return value*(list.find(([u])=>u===unit)?.[1]??1);
  }
  function resetMassUnit(){unitChoices.set('mass:mass','MeV/c²');if($('massScale'))$('massScale').value='MeV/c²';}
  function resultUnit(box,text,label){
    box.dataset.displayValue=text;
    const m=text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s+(eV|keV|MeV|GeV|J|Hz)(\/c)?$/i);
    if(!m){const parts=text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s+(.+)$/i);
      if(parts){box.querySelector('b').textContent=parts[1];const unit=document.createElement('span');unit.className='staticResultUnit';unit.textContent=parts[2];box.append(unit);}return;}
    const original=Number(m[1]),base=m[2],momentum=!!m[3];
    const list=base==='Hz'?frequency:base==='J'?[['J',1],['kJ',1e3],['MJ',1e6],['GJ',1e9],['mJ',1e-3],['μJ',1e-6],['nJ',1e-9]]:energy.filter(([u])=>u!=='J');
    const scale=list.find(([u])=>u===base)?.[1];if(!scale)return;
    const select=document.createElement('select');select.className='resultUnit';select.setAttribute('aria-label','結果の単位');select.replaceChildren(...list.map(([u])=>new Option(u+(momentum?'/c':''),u)));
    const key=label+':'+base+(momentum?'/c':'');select.value=resultChoices.get(key)||base;
    const update=()=>{resultChoices.set(key,select.value);const number=Number((original*scale/list.find(([u])=>u===select.value)[1]).toPrecision(10)).toString();box.querySelector('b').textContent=number;box.dataset.displayValue=number+' '+select.value+(momentum?'/c':'');box.querySelector('.convCopy')?.remove();box.append(window.iDeskCopy.button(number,label));};
    select.addEventListener('input',update);box.append(select);update();
  }
  let dialog,canvas,ctx,hue=205,saturation=.6,brightness=.8,alpha=1,commit,originalColor,anchor,cancelHook=null,applyHook=null;
  function rgb(h,s,v){const f=n=>{const k=(n+h/60)%6;return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1))));};return [f(5),f(3),f(1)];}
  const hex=values=>values.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  function color(){return '#'+hex([...rgb(hue,saturation,brightness),Math.round(alpha*255)]);}
  function draw(){
    const size=280,c=size/2,pixels=ctx.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=x-c,dy=y-c,r=Math.hypot(dx,dy)/c;if(r>1)continue;const h=(Math.atan2(dy,dx)*180/Math.PI+360)%360,i=(y*size+x)*4;pixels.data.set([...rgb(h,r,brightness),255],i);}
    ctx.putImageData(pixels,0,0);const a=hue*Math.PI/180,x=c+Math.cos(a)*saturation*(c-2),y=c+Math.sin(a)*saturation*(c-2);
    ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#222';ctx.lineWidth=1;ctx.stroke();
    $('colorHex').value=color();$('colorBrightness').value=brightness;$('colorOpacity').value=alpha; $('colorSample').style.background=color();
    if(dialog.open)commit(color());
  }
  function parse(value){
    if(!/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(value))return false;
    const [r,g,b]=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    hue=d===0?0:max===r?60*((g-b)/d%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4);hue=(hue+360)%360;saturation=max?d/max:0;brightness=max;alpha=value.length===9?parseInt(value.slice(7),16)/255:1;draw();return true;
  }
  function makeDialog(){
    dialog=document.createElement('dialog');dialog.id='colorDialog';dialog.setAttribute('aria-labelledby','colorHeading');
    dialog.innerHTML='<div class="colorTitle"><h2 id="colorHeading">Colors</h2><button type="button" class="btn" id="colorCancel" aria-label="閉じる">×</button></div><canvas id="colorWheel" class="colorWheel" width="280" height="280" tabindex="0" role="slider" aria-label="色相と彩度" aria-valuemin="0" aria-valuemax="360" aria-valuenow="205"></canvas><label>明るさ<input id="colorBrightness" type="range" min="0" max="1" step="0.01"></label><label>不透明度<input id="colorOpacity" type="range" min="0" max="1" step="0.01"></label><div class="colorFields"><label>HEX<input id="colorHex" maxlength="9" spellcheck="false"></label><div id="colorSample" style="height:36px;border-radius:10px;border:1px solid #888"></div></div><div class="colorSwatches"></div><div class="colorActions"><button class="btn primary" type="button" id="colorApply">適用</button></div>';
    document.body.append(dialog);canvas=$('colorWheel');ctx=canvas.getContext('2d');
    const advanced=document.createElement('details');advanced.id='colorAdvanced';advanced.innerHTML='<summary>Advanced</summary>';
    const fields=dialog.querySelector('.colorFields');
    for(const control of [canvas,$('colorBrightness').closest('label'),$('colorOpacity').closest('label')])advanced.append(control);
    dialog.insertBefore(dialog.querySelector('.colorSwatches'),fields);dialog.insertBefore(advanced,fields);
    const expand=()=>{advanced.open=true;positionColor();};
    for(const value of ['#405aba','#bf4c79','#2b958b','#d39429','#8968c9','#61a13f','#ee5544','#333333']){const b=document.createElement('button');b.type='button';b.style.background=value;b.setAttribute('aria-label',value);b.onclick=()=>{parse(value);expand();};dialog.querySelector('.colorSwatches').append(b);}
    fields.append($('colorApply'));
    dialog.querySelector('.colorSwatches').onclick=e=>{if(e.target.tagName!=='BUTTON')expand();};$('colorSample').onclick=expand;
    advanced.addEventListener('toggle',()=>{positionColor();setTimeout(positionColor,320);});
    $('colorCancel').onclick=cancelColor;$('colorApply').onclick=()=>{if(!parse($('colorHex').value)){$('colorHex').focus();return;}commit(color());applyHook?.(color());cancelHook=applyHook=null;dialog.close();};
    document.addEventListener('keydown',e=>{if(dialog.open&&e.key==='Escape'){e.preventDefault();cancelColor();}});
    document.addEventListener('click',e=>{if(dialog.open&&e.target.closest('[data-tab],[data-settings],#quickStage,.plotRowDelete'))cancelColor();},true);
    $('colorHex').onchange=()=>parse($('colorHex').value);
    $('colorBrightness').oninput=e=>{brightness=Number(e.target.value);draw();};$('colorOpacity').oninput=e=>{alpha=Number(e.target.value);draw();};
    const point=e=>{const r=canvas.getBoundingClientRect(),dx=(e.clientX-r.left)/r.width*280-140,dy=(e.clientY-r.top)/r.height*280-140;hue=(Math.atan2(dy,dx)*180/Math.PI+360)%360;saturation=Math.min(1,Math.hypot(dx,dy)/140);draw();canvas.setAttribute('aria-valuenow',String(Math.round(hue)));};
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);point(e);};canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))point(e);};
    canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft'||e.key==='ArrowRight')hue=(hue+(e.key==='ArrowLeft'?-3:3)+360)%360;else saturation=Math.max(0,Math.min(1,saturation+(e.key==='ArrowUp'?.03:-.03)));draw();canvas.setAttribute('aria-valuenow',String(Math.round(hue)));};
  }
  function positionColor(){
    if(!dialog?.open||!anchor?.isConnected)return;
    const r=anchor.getBoundingClientRect(),panel=anchor.closest('.panel').getBoundingClientRect();
    const left=Math.max(8,Math.min(r.left,panel.right-278,innerWidth-286))+'px';
    const top=Math.max(8,Math.min(r.bottom+8,innerHeight-dialog.offsetHeight-8))+'px';
    if(dialog.style.left!==left)dialog.style.left=left;
    if(dialog.style.top!==top)dialog.style.top=top;
  }
  function contrastText(value){const bytes=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255),a=value.length===9?parseInt(value.slice(7),16)/255:1,bg=document.documentElement.dataset.theme==='dark'?0.12:0.98;const channels=bytes.map(c=>c*a+bg*(1-a)).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4),l=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;return l>.179?'#17212b':'#ffffff';}
  function cancelColor(){if(!dialog?.open)return;commit(originalColor);cancelHook?.();cancelHook=applyHook=null;dialog.close();anchor?.focus({preventScroll:true});}
  function openColor(value,callback,button,hooks={}){if(!dialog)makeDialog();if(dialog.open&&anchor===button){cancelColor();return;}if(dialog.open)cancelColor();commit=callback;cancelHook=hooks.cancel||null;applyHook=hooks.apply||null;originalColor=value;anchor=button||document.activeElement;parse(value);$('colorAdvanced').open=false;dialog.show();positionColor();$('colorHex').focus({preventScroll:true});}
  document.addEventListener('pointerdown',e=>{if(dialog?.open&&!dialog.contains(e.target)&&!anchor?.contains(e.target))cancelColor();},true);
  window.addEventListener('resize',()=>requestAnimationFrame(positionColor));
  window.addEventListener('scroll',event=>{if(!dialog?.contains(event.target))positionColor();},true);
  window.iDeskUI=Object.freeze({inputValue,resultUnit,refreshInputUnits,resetMassUnit,openColor,cancelColor,contrastText});
  document.addEventListener('DOMContentLoaded',()=>{
    const bar=document.querySelector('.calcModeBar');bar?.append($('calcPrefixes'));refreshInputUnits();
    for(const unit of ['TeV','kJ','MJ','GJ','mJ','μJ','nJ'])$('energyFrom')?.append(new Option(unit,unit));
    for(const id of ['kind','mlKind'])$(id)?.addEventListener('input',refreshInputUnits);
  });
})();
