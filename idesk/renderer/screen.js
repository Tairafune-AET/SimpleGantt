'use strict';
(() => {
 const $=id=>document.getElementById(id);
 // Keep the original input elements and handlers; only regroup their containers.
 function axisRow(name,ids){
   const row=document.createElement('div');row.className='axisRow';
   const title=document.createElement('strong');title.textContent=name;row.append(title);
   for(const id of ids){const control=$(id);const label=document.createElement('label');label.className='axisCell';
     const caption=document.createElement('span');caption.className='srOnly';caption.textContent=control.closest('label')?.firstChild.textContent||id;
     label.append(caption,control);row.append(label);}
   return row;
 }
 const axes=document.querySelector('.plotAxes>.body'),originals=[...axes.querySelectorAll('label')];
 const table=document.createElement('div');table.className='axisTable';
 const head=document.createElement('div');head.className='axisRow axisHead';
 for(const text of ['Axis','Scale','Min','Max','Label']){const cell=document.createElement('span');cell.textContent=text;head.append(cell);}table.append(head);
 table.append(axisRow('X',['xs','xmin','xmax','xl']),axisRow('Left Y',['ys','ymin','ymax','yl']));
 const right=$('rightBox');const rightRow=axisRow('Right Y',['rs','rmin','rmax','rl']);right.replaceChildren(rightRow,$('rightHint'));table.append(right);
 axes.prepend(table);for(const label of originals)if(!label.querySelector('input,select'))label.remove();
 for(const fields of axes.querySelectorAll('.fields'))if(!fields.querySelector('input,select'))fields.remove();
 const body=document.querySelector('.analysisInput>.body'),settings=document.createElement('div');settings.className='analysisSettings';
 for(const node of [$('analysisVar').closest('label'),$('analysisTaylor'),$('analysisFourier'),$('analysisOrderLabel'),$('analysisMin').closest('.fields')])settings.append(node);
 body.querySelector('.analysisPreview').after(settings);
 for(const [valueId,unitId] of [['energyValue','energyFrom'],['temperatureValue','temperatureFrom'],['waveValue','waveUnit']]){
   const input=$(valueId),select=$(unitId),old=select.closest('label');let group=input.closest('.convNumber');
   if(!group){group=document.createElement('span');group.className='convNumber';input.before(group);group.append(input);}
   group.classList.add('unifiedNumber');group.append(select);old.hidden=true;$(valueId+'Unit')?.setAttribute('hidden','');
 }
 // Each selected mass kind identifies the physical interpretation independently of Z.
 $('elNumber').classList.add('atomicNumber');$('elMassName').classList.add('massKind');
})();
