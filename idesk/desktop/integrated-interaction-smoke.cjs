'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
module.exports=async(win,output)=>{
 win.show();win.focus();win.webContents.focus();
 const js=code=>win.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms)),checks={};
 await js(`(async()=>{window._quickEvents=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])document.addEventListener(type,e=>window._quickEvents.push([type,e.clientX,e.clientY,e.target.className?.baseVal??e.target.className]),true);await window.iDeskQuickStage.go('analysis');await window.iDeskQuickStage.go('calc');window.iDeskMotion.finish()})()`);await wait(400);
 const grip=async()=>js(`(()=>{const r=document.querySelector('.quickResize').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`);
 win.webContents.debugger.attach('1.3');let pressed=false;
 const mouse=async(type,p)=>{if(type==='mouseDown')pressed=true;if(type==='mouseUp')pressed=false;await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent',{type:({mouseMove:'mouseMoved',mouseDown:'mousePressed',mouseUp:'mouseReleased'})[type],x:p.x,y:p.y,button:pressed||type==='mouseUp'?'left':'none',buttons:pressed?1:0,clickCount:type==='mouseMove'?0:1});};
 async function drag(mode){const start=await grip();await mouse('mouseMove',start);await wait(100);await mouse('mouseDown',start);await wait(120);const far={x:Math.max(10,start.x-600),y:Math.max(160,start.y-250)};await mouse('mouseMove',far);await wait(250);
  const threshold=await js(`!document.querySelector('.quickThreshold').hidden`);if(!threshold)throw Error('Quick Stage did not reach threshold '+await js(`JSON.stringify({width:document.getElementById('quickStage').getBoundingClientRect().width,main:document.querySelector('main').clientWidth,events:window._quickEvents})`));
  if(mode==='escape')await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  if(mode==='cancel')await js(`document.querySelector('.quickResize').dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}))`);
  if(mode==='return'){await mouse('mouseMove',start);await wait(150);}
  await mouse('mouseUp',mode==='return'?start:far);await wait(400);
  for(let i=0;i<80;i++){if(await js(`!window.iDeskQuickStage.state().transitioning`))break;await wait(30);}
  const result=await js(`({tool:document.querySelector('[data-tab][aria-current="true"]').dataset.tab,width:document.getElementById('quickStage').getBoundingClientRect().width})`);console.log('Drag',mode,JSON.stringify(result));return result;
 }
 for(const mode of ['return','escape','cancel']){const result=await drag(mode);checks[mode]=result.tool==='calc'&&Math.abs(result.width-300)<1;}
 const exchanged=await drag('exchange');checks.dragSwap=exchanged.tool==='analysis'&&Math.abs(exchanged.width-300)<1;
 const small=await grip();await mouse('mouseMove',small);await mouse('mouseDown',small);await mouse('mouseMove',{x:small.x-200,y:small.y-70});await wait(120);await mouse('mouseUp',{x:small.x-200,y:small.y-70});await wait(450);
 checks.belowThresholdResizeOnly=await js(`window.iDeskQuickStage.state().active==='analysis'&&Math.abs(document.getElementById('quickStage').getBoundingClientRect().width-500)<1`);
 await js(`window.iDeskQuickStage.go('calc')`);
 await js(`document.querySelector('[data-settings]').click()`);await wait(400);
 const geometry=await js(`(()=>{const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};return {dpr:devicePixelRatio,closes:[...document.querySelectorAll('.iconClose,.plotRowDelete')].filter(b=>b.getClientRects().length).map(b=>({id:b.id||b.className,button:rect(b),svg:rect(b.querySelector('svg')),text:b.textContent,viewBox:b.querySelector('svg').getAttribute('viewBox')}))}})()`);
 checks.closeCenters=geometry.closes.length>=2&&geometry.closes.every(({button:b,svg:s,text,viewBox})=>!text.trim()&&viewBox==='0 0 22 22'&&Math.abs(b.x+b.w/2-s.x-s.w/2)<.01&&Math.abs(b.y+b.h/2-s.y-s.h/2)<.01);
 await fs.writeFile(path.join(output,'integrated-settings-'+geometry.dpr+'.png'),(await win.webContents.capturePage()).toPNG());
 await js(`document.getElementById('settingsClose').click();choose('plot');document.querySelector('.plotRowColor').click()`);await wait(400);
 geometry.graphCloses=await js(`[...document.querySelectorAll('#colorCancel,.plotRowDelete')].map(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();return {x:r.x+r.width/2-s.x-s.width/2,y:r.y+r.height/2-s.y-s.height/2,viewBox:b.querySelector('svg').getAttribute('viewBox')}})`);
 checks.graphAndColorCenters=geometry.graphCloses.every(r=>Math.abs(r.x)<.01&&Math.abs(r.y)<.01&&r.viewBox==='0 0 22 22');
 await fs.writeFile(path.join(output,'integrated-color-'+geometry.dpr+'.png'),(await win.webContents.capturePage()).toPNG());
 await js(`document.getElementById('colorCancel').click()`);
 for(const theme of ['light','dark'])for(const language of ['ja','en']){
  await js(`window.iDeskTheme.set('${theme}');window.iDeskLanguage.set('${language}')`);
  win.setSize(760,560);await wait(250);await js(`document.querySelector('[data-settings]').click()`);await wait(350);
  const fit=await js(`(()=>{const p=document.getElementById('settingsPanel').getBoundingClientRect(),buttons=[...document.querySelectorAll('.dock>button')],rows=new Set(buttons.map(b=>Math.round(b.getBoundingClientRect().top)));return p.left>=0&&p.top>=0&&p.right<=innerWidth+1&&p.bottom<=innerHeight+1&&buttons.every(b=>Math.abs(b.querySelector('.toolTile').getBoundingClientRect().width-50)<.1)&&document.documentElement.scrollWidth<=innerWidth+1&&rows.size<=2})()`);
  checks[theme+'-'+language+'-760x560']=fit;await js(`document.getElementById('settingsClose').click()`);
  checks[theme+'-'+language+'-settingsLanguage']=await js(`document.getElementById('settingsPanel').textContent.includes('${language==='en'?'Appearance':'外観'}')`);
 }
 checks.dpr=Math.abs(geometry.dpr-Number(process.env.IDESK_TEST_SCALE||1))<.001;
 if(Object.values(checks).some(value=>!value))throw Error('Integrated interaction: '+JSON.stringify(checks));
 await fs.writeFile(path.join(output,'integrated-interactions-'+geometry.dpr+'.json'),JSON.stringify({checks,geometry,osDisplaySettingChanged:false},null,2));
 console.log('Integrated interaction PASS',JSON.stringify(checks));
};
