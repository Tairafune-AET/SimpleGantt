'use strict';
(() => {
 const $=id=>document.getElementById(id),reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Only presentation geometry is interpolated. Domains and series samples stay
 // in the original renderer and are never numerically blended.
 let right=0,target=0;const labels={x:{color:null,size:null,font:null},left:{color:null,size:null,font:null},right:{color:null,size:null,font:null}};
 window.iDeskGraphLayout=Object.freeze({
  geometry(visible){const next=visible?1:0;if(next!==target){target=next;if(reduced()){window.iDeskMotion.cancel('plot-right-space');right=next;}else window.iDeskMotion.tween('plot-right-space',{right},{right:next},value=>{right=value.right;renderPlot();},200);}return 513-43*right;},
  width:()=>513-43*right,progress:()=>right,
  decorate(svg){for(const axis of ['x','left','right']){const node=svg.querySelector(axis==='x'?'[data-axis-label="x"]':'[data-y-label="'+axis+'"]');if(!node)continue;const settings=labels[axis];if(settings.color)node.setAttribute('fill',settings.color);if(settings.size)node.setAttribute('font-size',settings.size);if(settings.font)node.setAttribute('font-family',settings.font);}},
  labels:()=>structuredClone(labels),resize:()=>layout()
 });
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{if(event.matches){window.iDeskMotion.cancel('plot-right-space');right=target;renderPlot();}});
 const axes=document.querySelector('.plotAxes'),table=document.querySelector('.axisTable');
 table.querySelector('.axisHead').lastElementChild.remove();
 const labelPanel=document.createElement('section');labelPanel.className='graphLabelSettings';labelPanel.setAttribute('aria-label','Axes and labels');
 const head=document.createElement('div');head.className='graphLabelRow graphLabelHead';for(const text of ['Axis','Text','Color','Size','Font']){const cell=document.createElement('span');cell.textContent=text;head.append(cell);}labelPanel.append(head);
 const buttons={};
 function updateButton(axis){const b=buttons[axis],color=labels[axis].color;b.textContent=color?'Color':'Auto';b.style.background=color||'';b.style.color=color?window.iDeskUI.contrastText(color):'';b.setAttribute('aria-label',axis+' label color');}
 function displayColor(axis){const label=$('plotSvg').querySelector(axis==='x'?'[data-axis-label="x"]':'[data-y-label="'+axis+'"]'),canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');ctx.fillStyle=label?getComputedStyle(label).fill:getComputedStyle(document.documentElement).getPropertyValue('--ink');ctx.fillRect(0,0,1,1);return '#'+[...ctx.getImageData(0,0,1,1).data].map(v=>v.toString(16).padStart(2,'0')).join('');}
 for(const [axis,title,id] of [['x','X','xl'],['left','Left Y','yl'],['right','Right Y','rl']]){
  const row=document.createElement('div');row.className='graphLabelRow';row.dataset.labelAxis=axis;const name=document.createElement('strong');name.textContent=title;
  const input=$(id),old=input.closest('label');row.append(name,input);if(old&&!old.querySelector('input,select'))old.remove();
  const color=document.createElement('button');color.type='button';color.className='btn labelColor';color.dataset.labelColor=axis;buttons[axis]=color;
  color.onclick=()=>{const original=labels[axis].color;window.iDeskUI.openColor(original||displayColor(axis),value=>{labels[axis].color=value;updateButton(axis);plot();},color,{cancel:()=>{labels[axis].color=original;updateButton(axis);plot();}});};
  const size=document.createElement('input');size.type='number';size.min='9';size.max='36';size.value=$('ps').value;size.setAttribute('aria-label',title+' label size');size.dataset.labelSize=axis;size.oninput=()=>{if(size.valueAsNumber>=9&&size.valueAsNumber<=36){labels[axis].size=size.valueAsNumber;plot();}};
  const font=document.createElement('select');font.dataset.labelFont=axis;font.setAttribute('aria-label',title+' label font');font.replaceChildren(new Option('Auto',''),new Option('Sans','system-ui'),new Option('Serif','serif'),new Option('Mono','monospace'));font.oninput=()=>{labels[axis].font=font.value||null;plot();};row.append(color,size,font);labelPanel.append(row);updateButton(axis);
 }
 table.after(labelPanel);
 for(const id of ['pc','ps','pf'])$(id).closest('label').hidden=true;
 // Keep range controls in their existing table; labels have independent state.
 const article=document.querySelector('#plot>article'),display=$('plotSvg').closest('.body');article.classList.add('graphSplitPanel');display.classList.add('plotDisplay');
 const divider=document.createElement('div');divider.id='plotDivider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-orientation','horizontal');divider.setAttribute('aria-label','Graph and axes divider');axes.before(divider);
 let split=null,fraction=null,drag=null;
 function available(){return Math.max(260,article.clientHeight-article.querySelector('.panelhead').offsetHeight-article.querySelector('.status').offsetHeight-divider.offsetHeight);}
 function bounds(){const all=available();return {min:Math.min(180,all*.5),max:all-(axes.open?110:34),all};}
 function apply(value){const b=bounds();split=Math.max(b.min,Math.min(b.max,value));fraction=split/b.all;display.style.flexBasis=split+'px';axes.style.height=Math.max(34,b.all-split)+'px';divider.setAttribute('aria-valuemin',Math.round(b.min));divider.setAttribute('aria-valuemax',Math.round(b.max));divider.setAttribute('aria-valuenow',Math.round(split));window.iDeskMotion.frame('plot-split-size',()=>renderPlot());}
 function layout(){const toolbar=document.querySelector('.toolbar');article.style.setProperty('--graph-height',Math.max(380,innerHeight-toolbar.getBoundingClientRect().height-42)+'px');if($('plot').hidden)return;const b=bounds();apply(fraction!==null?b.all*fraction:axes.open?b.all*.62:b.max);}
 divider.onpointerdown=event=>{if(event.button!==0)return;axes.open=true;layout();drag={id:event.pointerId,y:event.clientY,value:split};divider.setPointerCapture(event.pointerId);event.preventDefault();};
 divider.onpointermove=event=>{if(drag&&event.pointerId===drag.id)apply(drag.value+event.clientY-drag.y);};
 divider.onpointerup=()=>{drag=null;};divider.onpointercancel=()=>{if(drag)apply(drag.value);drag=null;};
 divider.onkeydown=event=>{if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)){event.preventDefault();axes.open=true;const b=bounds();apply(event.key==='Home'?b.min:event.key==='End'?b.max:split+(event.key==='ArrowUp'?-20:20));}else if(event.key==='Escape'&&drag){apply(drag.value);drag=null;}};
 axes.addEventListener('toggle',()=>{if($('plot').hidden){fraction=axes.open?.62:null;return;}const b=bounds();apply(axes.open?b.all*.62:b.max);});window.addEventListener('resize',layout);
 $('resetPlot').addEventListener('click',()=>{for(const axis of Object.keys(labels)){labels[axis]={color:null,size:null,font:null};updateButton(axis);labelPanel.querySelector('[data-label-size="'+axis+'"]').value=$('ps').value;labelPanel.querySelector('[data-label-font="'+axis+'"]').value='';}plot();});
 for(const [mode,text] of [['massive','m > 0'],['massless','m = 0']]){const button=document.querySelector('[data-conv="'+mode+'"]'),old=button.querySelector('svg,.convGlyph');const glyph=document.createElement('span');glyph.className='convGlyph';glyph.setAttribute('aria-hidden','true');glyph.textContent=text;if(old)old.replaceWith(glyph);}
 document.addEventListener('DOMContentLoaded',()=>{layout();renderPlot();});
})();
