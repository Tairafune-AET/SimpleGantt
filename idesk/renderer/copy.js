'use strict';
(() => {
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>';
  function announce(text){
    let node=document.getElementById('iDeskCopyFeedback');
    if(!node){node=document.createElement('span');node.id='iDeskCopyFeedback';node.className='copyFeedback';node.setAttribute('role','status');node.setAttribute('aria-live','polite');document.body.append(node);}
    node.textContent=text;
  }
  function button(value,label,kind='number'){
    const node=document.createElement('button');node.type='button';node.className='convCopy resultCopy';node.dataset.copyKind=kind;
    const caption=label+(kind==='text'?'をTeXでコピー':'の数値をコピー');
    node.innerHTML=icon;node.title=caption;node.setAttribute('aria-label',caption);
    let timer;
    node.onclick=async()=>{
      if(node.disabled)return;
      const text=String(typeof value==='function'?value():value);node.disabled=true;
      try{
        if(window.iDeskClipboard)await window.iDeskClipboard[kind==='text'?'copyText':'copyNumber'](text);
        else await navigator.clipboard.writeText(text);
        if(!node.isConnected)return;
        node.dataset.state='copied';node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
        node.title='コピーしました';node.setAttribute('aria-label',label+'をコピーしました');announce(label+'をコピーしました。');
        clearTimeout(timer);timer=setTimeout(()=>{if(node.isConnected){node.innerHTML=icon;delete node.dataset.state;node.title=caption;node.setAttribute('aria-label',caption);}},1400);
      }catch(error){
        if(node.isConnected){node.title='コピーできませんでした。もう一度お試しください。';node.setAttribute('aria-label',label+'のコピーに失敗しました。再試行');}
        announce('コピーできませんでした。');
      }finally{node.disabled=false;}
    };
    return node;
  }
  window.iDeskCopy=Object.freeze({button});
})();
