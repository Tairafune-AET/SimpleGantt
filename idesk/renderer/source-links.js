'use strict';
// Copy official source URLs on explicit activation; no external navigation.
(() => {
  const hosts=new Set(['www.bipm.org','physics.nist.gov','pdg.lbl.gov','pdglive.lbl.gov','ciaaw.org','www.ciaaw.org']);
  function source(anchor){
    if(!(anchor instanceof HTMLAnchorElement))return null;
    try{const url=new URL(anchor.href);return url.protocol==='https:'&&hosts.has(url.hostname)?url.href:null;}catch{return null;}
  }
  function decorate(anchor){
    if(!source(anchor))return;
    anchor.title='出典URLをコピー';anchor.dataset.sourceCopy='';
  }
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelectorAll('a[href]').forEach(decorate);
    new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes')decorate(record.target);
        for(const node of record.addedNodes){if(node.nodeType!==1)continue;if(node.matches('a'))decorate(node);node.querySelectorAll?.('a').forEach(decorate);}
      }
    }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
  });
  document.addEventListener('click',async event=>{
    const anchor=event.target.closest?.('a'),url=source(anchor);if(!url)return;
    event.preventDefault();
    try{
      if(window.iDeskClipboard)await window.iDeskClipboard.copyText(url);else await navigator.clipboard.writeText(url);
      anchor.title='出典URLをコピーしました';
      let feedback=document.getElementById('sourceCopyFeedback');
      if(!feedback){feedback=document.createElement('span');feedback.id='sourceCopyFeedback';feedback.className='copyFeedback';feedback.setAttribute('role','status');document.body.append(feedback);}
      feedback.textContent='出典URLをコピーしました。';
    }catch{anchor.title='出典URLをコピーできませんでした。再度選択してください。';}
  });
})();
