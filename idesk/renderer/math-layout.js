'use strict';
(() => {
  const namespace='http://www.w3.org/1998/Math/MathML',states=new WeakMap(),queue=new Set(),observed=new Set();
  let frame=0;
  const element=name=>document.createElementNS(namespace,name);
  const operator=node=>node.localName==='mo'&&/^[+−=⋅×,;]$/.test(node.textContent.trim());
  function wrap(row,available,align='left'){
    const nodes=[...row.children];
    if(nodes.length<3||!nodes.some(operator))return;
    const chunks=[];let chunk=[];
    for(const node of nodes){if(operator(node)&&chunk.length){chunks.push(chunk);chunk=[];}chunk.push(node);}
    if(chunk.length)chunks.push(chunk);if(chunks.length<2)return;
    const table=element('mtable');table.setAttribute('columnalign',align);table.setAttribute('rowspacing','.3em');row.replaceChildren(table);
    const next=()=>{const tr=element('mtr'),cell=element('mtd'),content=element('mrow');cell.append(content);tr.append(cell);table.append(tr);return content;};
    let current=next(),count=0;
    for(const term of chunks){
      current.append(...term);
      if(count&&current.getBoundingClientRect().width>available){current=next();current.append(...term);count=0;}
      count++;
    }
  }
  function fit(node,force=false){
    const state=states.get(node);if(!state||!node.isConnected||node.closest('[hidden]')||!node.getClientRects().length)return;
    const style=getComputedStyle(node),available=node.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0);
    if(available<12)return;
    if(!force&&Math.abs(available-state.width)<.5)return;
    state.width=available;node.innerHTML=state.html;
    const content=document.createElement('span');content.className='math-layout';content.append(...node.childNodes);node.append(content);
    const math=content.querySelector('math');if(!math)return;
    const width=()=>Math.max(math.getBoundingClientRect().width,math.scrollWidth);
    const initial=width();let scale=Math.min(1,available/Math.max(initial,1));
    scale=Math.max(.72,scale);content.style.fontSize=scale+'em';
    if(width()>available+1){
      for(const row of [...math.querySelectorAll('mrow')].reverse())if(row.getBoundingClientRect().width>available)wrap(row,available,node.dataset.mathAlign||'left');
      node.dataset.mathWrapped=String(!!math.querySelector('mtable'));
      if(width()>available+1){scale*=available/width();content.style.fontSize=scale+'em';}
    }else delete node.dataset.mathWrapped;
    node.dataset.mathScale=String(scale);
  }
  function schedule(node){
    queue.add(node);if(frame)return;
    frame=requestAnimationFrame(()=>{frame=0;const batch=[...queue];queue.clear();for(const item of batch)fit(item);
      for(const item of observed)if(!item.isConnected){observer.unobserve(item);observed.delete(item);}
    });
  }
  const observer=new ResizeObserver(entries=>{for(const entry of entries)schedule(entry.target);});
  function register(node){
    node.classList.add('mathHost');if(node.parentElement.closest('[data-math-align]'))node.dataset.mathAlign=node.parentElement.closest('[data-math-align]').dataset.mathAlign;states.set(node,{html:node.innerHTML,width:-1});observer.observe(node);observed.add(node);fit(node,true);schedule(node);
  }
  function fitAll(){for(const node of document.querySelectorAll('.mathHost'))fit(node,true);}
  document.addEventListener('DOMContentLoaded',()=>{document.fonts.ready.then(fitAll);});
  window.iDeskMathLayout=Object.freeze({register,fitAll});
})();
