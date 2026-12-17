'use strict';
// Capture the existing renderer; never create another tool, renderer or iframe.
module.exports=function installQuickPreview({ipcMain,getWindow,entryUrl}){
 let pending=null;
 ipcMain.handle('idesk:quick-preview',async(event,rect)=>{
  const win=getWindow(),contents=win?.webContents;
  if(!contents||event.sender!==contents||event.senderFrame!==contents.mainFrame||event.senderFrame.url.split('#')[0]!==entryUrl)throw Error('Untrusted preview request');
  if(!rect||!['x','y','width','height'].every(k=>Number.isFinite(rect[k]))||rect.width<1||rect.height<1)throw Error('Invalid preview bounds');
  if(pending)return null;
  const zoom=contents.getZoomFactor(),bounds=win.getContentBounds();
  const x=Math.max(0,Math.round(rect.x*zoom)),y=Math.max(0,Math.round(rect.y*zoom));
  const area={x,y,width:Math.max(1,Math.min(Math.round(rect.width*zoom),bounds.width-x)),height:Math.max(1,Math.min(Math.round(rect.height*zoom),bounds.height-y))};
  if(x>=bounds.width||y>=bounds.height)return null;
  const capture=contents.capturePage(area,{stayHidden:true,stayAwake:true}).then(image=>image.isEmpty()?null:image.toDataURL()).catch(()=>null);
  pending=capture;capture.finally(()=>{if(pending===capture)pending=null;});
  let timer;try{return await Promise.race([capture,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1600);})]);}finally{clearTimeout(timer);}
 });
};
