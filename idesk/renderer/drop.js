'use strict';
(() => {
  function bind(node,load){
    let depth=0;
    const clear=()=>{depth=0;node.classList.remove('over');};
    node.addEventListener('dragenter',event=>{event.preventDefault();depth++;node.classList.add('over');});
    node.addEventListener('dragover',event=>{event.preventDefault();node.classList.add('over');if(event.dataTransfer)event.dataTransfer.dropEffect='copy';});
    node.addEventListener('dragleave',event=>{event.preventDefault();depth=Math.max(0,depth-1);if(!depth||(event.relatedTarget&&!node.contains(event.relatedTarget)))clear();});
    node.addEventListener('drop',event=>{event.preventDefault();clear();const file=event.dataTransfer?.files?.[0];if(file)load(file);});
    document.addEventListener('dragend',clear);window.addEventListener('blur',clear);
  }
  window.iDeskDrop=Object.freeze({bind});
})();
