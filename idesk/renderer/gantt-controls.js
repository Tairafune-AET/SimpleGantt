'use strict';
(() => {
  const byId=id=>document.getElementById(id),frame=byId('researchGantt'),dialog=byId('ganttImportDialog');
  let candidate=null;
  let busy=false;
  const message=(text,error=false)=>{byId('ganttImportMessage').textContent=text;byId('ganttImportMessage').hidden=!error;};
  function lock(value){
    frame.inert=value;
  }
  function setBusy(value){
    busy=value;
    for(const id of ['ganttImport','ganttLegacy','ganttImportConfirm','ganttImportCancel','ganttDialogClose'])byId(id).disabled=value;
  }
  function open(){
    if(dialog.open)return;
    candidate=null;message('');lock(true);
    byId('ganttImportReview').hidden=true;byId('ganttImportChoose').hidden=false;
    try{byId('ganttLegacy').hidden=localStorage.getItem('labdesk.simplegantt.preview.v1')===null;}catch{byId('ganttLegacy').hidden=true;}
    dialog.showModal();byId('ganttImport').focus();window.iDeskMotion.enter(dialog);
  }
  async function close(){
    if(busy)return;
    try{if(candidate)await window.labDeskGantt.cancelImport(candidate.token);}
    finally{candidate=null;byId('ganttImportReview').hidden=true;await window.iDeskMotion.leave(dialog);dialog.close();lock(false);}
  }
  function status(flush=false){
    return new Promise((resolve,reject)=>{
      const id=crypto.randomUUID();
      const receive=event=>{
        if(event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!=='labdesk-gantt-status-reply'||event.data.id!==id)return;
        clearTimeout(timer);window.removeEventListener('message',receive);resolve(event.data);
      };
      const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error('Ganttの応答を確認できません。タブを開き直してください。'));},3000);
      window.addEventListener('message',receive);
      frame.contentWindow.postMessage({channel:'labdesk-gantt-status',id,flush},'*');
    });
  }
  async function waitSaved(flush=false){
    for(let i=0;i<40;i++){
      const state=await status(flush);
      if(state.status==='error'||state.saveState==='error')throw Error('Ganttの読込・保存エラーを解消してから取り込んでください。');
      if(state.creating)throw Error('作成中の項目の名前を確定してから取り込んでください。');
      if(state.status==='ready'&&state.saveState==='saved'&&!state.unsaved)return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error('保存が完了してから、もう一度取り込んでください。');
  }
  async function prepare(legacy){
    if(busy)return;
    open();setBusy(true);message('');
    try{
      await waitSaved(true);
      if(legacy){
        const text=localStorage.getItem('labdesk.simplegantt.preview.v1');
        if(text===null)throw Error('旧プレビューの保存データはありません。');
        candidate=await window.labDeskGantt.previewLegacy(text);
      }else candidate=await window.labDeskGantt.chooseImport();
      if(!candidate){dialog.close();lock(false);return;}
      byId('ganttImportSummary').textContent=candidate.label+' → '+candidate.workspace+'（テーマ '+candidate.themes+'件／タスク '+candidate.tasks+'件）。現在：'+candidate.previousWorkspace;
      byId('ganttImportReview').hidden=false;
      byId('ganttImportChoose').hidden=true;
    }catch(error){candidate=null;message('取込エラー：'+error.message,true);}
    finally{setBusy(false);if(candidate)byId('ganttImportConfirm').focus();}
  }
  Object.defineProperty(window,'labDeskFinishGantt',{value:()=>waitSaved(true)});
  byId('ganttImport').onclick=()=>prepare(false);
  byId('ganttLegacy').onclick=()=>prepare(true);
  byId('ganttImportCancel').onclick=close;
  byId('ganttDialogClose').onclick=close;
  dialog.addEventListener('cancel',event=>{event.preventDefault();void close();});
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!=='labdesk-gantt-command'||event.data.op!=='import')return;
    open();
  });
  byId('ganttImportConfirm').onclick=async()=>{
    if(!candidate||busy)return;
    setBusy(true);
    try{
      await window.labDeskGantt.commitImport(candidate.token);
      candidate=null;byId('ganttImportReview').hidden=true;
      await new Promise((resolve,reject)=>{
        const loaded=()=>{clearTimeout(timer);resolve();};
        const timer=setTimeout(()=>{frame.removeEventListener('load',loaded);reject(Error('画面の再読込が完了しません。データは保存済みです。'));},8000);
        frame.addEventListener('load',loaded,{once:true});frame.srcdoc=frame.srcdoc;
      });
      await waitSaved();message('コピーを取り込みました。');dialog.close();
    }catch(error){message('取込エラー：'+error.message,true);}
    finally{
      candidate=null;byId('ganttImportReview').hidden=true;byId('ganttImportChoose').hidden=false;lock(dialog.open);
      setBusy(false);
    }
  };
})();
