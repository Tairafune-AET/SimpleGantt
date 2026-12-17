'use strict';
(() => {
 const $=id=>document.getElementById(id),model=window.iDeskParameterModel,key='idesk.calculator.parameters';
 let items=[];try{items=model.readParameters(JSON.parse(localStorage.getItem(key)));}catch{}
 let editing=null;
 const section=document.createElement('details');section.id='myParameters';section.className='calcTools';section.open=true;
 section.innerHTML='<summary>My parameters</summary><div class="parameterScroll"><div class="parameterTable" role="table" aria-label="My parameters"><div class="parameterRow parameterHead" role="row"><span>Parameter Name</span><span>Expression (TeX)</span><span>Value</span><span>Description</span><span>Add</span></div><div id="parameterRows" role="rowgroup"></div><div id="parameterDraft" class="parameterRow" role="row"></div></div></div><p id="parameterError" class="parameterError" role="status"></p>';
 $('calcKeys').after(section);
 const valueText=value=>Number(value.toPrecision(12)).toString(),t=text=>window.iDeskLanguage?.translate(text)||text;
 const makeInput=(name,value,max)=>{const n=document.createElement('input');n.type='text';n.value=value;n.maxLength=max;n.setAttribute('aria-label',name);n.spellcheck=false;n.autocomplete='off';return n;};
 function evaluate(name,raw,description,old=null){return model.evaluateParameter({name,raw,description},items,window.iDeskCalculatorSession.environment(),window.iDeskCalculatorSession.mode().angle,old);}
 function persist(next){try{localStorage.setItem(key,JSON.stringify(next));}catch{throw Error('パラメータを保存できませんでした。入力内容は保持しています。');}}
 function editControls(row,item=null){
  const name=makeInput('Parameter Name',item?.name||'',20),raw=makeInput('Expression (TeX)',item?.raw||'',400),description=makeInput('Description',item?.description||'',300),value=document.createElement('output'),actions=document.createElement('span');
  name.className='parameterNameInput';raw.className='mono parameterExpressionInput';description.className='parameterDescriptionInput';value.className='parameterValue';actions.className='parameterActions';
  row.append(name,raw,value,description,actions);let candidate=null;
  const save=document.createElement('button');save.type='button';save.className=item?'parameterEditAction':'btn';save.setAttribute('aria-label',item?'変更を保存':'パラメータを保存');
  save.innerHTML=item?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12l4 4 8-8"/></svg>':'Save';actions.append(save);
  function preview(){candidate=null;value.textContent='—';row.removeAttribute('data-valid');
   if(!raw.value.trim()){save.disabled=true;$('parameterError').textContent='';return;}
   try{let candidateName=name.value.trim(),n=0;if(!candidateName){do{candidateName='draft'+n++;}while(items.some(p=>p.name===candidateName));}candidate=evaluate(candidateName,raw.value,description.value,item?.name||null);value.textContent=valueText(candidate.value);value.title=String(candidate.value);row.dataset.valid='true';save.disabled=!name.value.trim();$('parameterError').textContent='';}
   catch(error){save.disabled=true;value.title=error.message;$('parameterError').textContent=t(error.message);}
  }
  function commit(){try{const next=evaluate(name.value,raw.value,description.value,item?.name||null),proposed=[...items];if(item)proposed[items.findIndex(p=>p.name===item.name)]=next;else{if(items.length>=100)throw Error('パラメータは100件まで登録できます。');proposed.push(next);}persist(proposed);items=proposed;editing=null;renderRows();if(!item){name.value=raw.value=description.value='';preview();name.focus();}$('parameterError').textContent='';}catch(error){$('parameterError').textContent=t(error.message);}}
  for(const control of [name,raw,description]){control.addEventListener('input',preview);control.addEventListener('keydown',event=>{if(event.isComposing)return;if(event.key==='Escape'&&item){event.preventDefault();cancel();}else if(event.key==='Enter'){event.preventDefault();if(!save.disabled)commit();}});}
  function cancel(){editing=null;renderRows();$('parameterError').textContent='';document.querySelector('[data-parameter-name="'+item.name+'"]')?.focus({preventScroll:true});}
  if(item){const cancelButton=document.createElement('button');cancelButton.type='button';cancelButton.className='parameterEditAction';cancelButton.setAttribute('aria-label','変更を取り消す');cancelButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8l8 8M16 8l-8 8"/></svg>';cancelButton.onclick=cancel;actions.append(cancelButton);}
  save.onclick=commit;preview();return {name,raw,description,preview};
 }
 function renderRows(){const rows=$('parameterRows');rows.replaceChildren();
  for(const item of items){const row=document.createElement('div');row.className='parameterRow';row.setAttribute('role','row');row.dataset.parameterName=item.name;
   if(editing===item.name){row.classList.add('parameterEditing');rows.append(row);const controls=editControls(row,item);requestAnimationFrame(()=>controls.name.focus({preventScroll:true}));continue;}
   row.tabIndex=0;const name=document.createElement('span'),formula=document.createElement('span'),value=document.createElement('span'),description=document.createElement('span'),add=document.createElement('button');
   name.textContent=item.name;name.dataset.userContent='true';formula.className='parameterFormula';formula.dataset.userContent='true';paintTex(formula,formatMathSource(item.raw));value.className='parameterValue';value.textContent=valueText(item.value);value.title=String(item.value);description.className='parameterDescription';description.dataset.userContent='true';description.textContent=item.description;description.title=item.description;add.type='button';add.className='btn';add.textContent='Add';add.setAttribute('aria-label',item.name+'を挿入');add.onclick=()=>window.iDeskCalculatorSession.insert(item.name);
   row.append(name,formula,value,description,add);
   const begin=()=>{editing=item.name;renderRows();};row.ondblclick=event=>{if(!event.target.closest('button'))begin();};row.onkeydown=event=>{if(event.target===row&&['Enter','F2'].includes(event.key)){event.preventDefault();begin();}};rows.append(row);
  }
 }
 const draft=editControls($('parameterDraft'));renderRows();
 document.addEventListener('click',event=>{if(event.target.closest('[data-angle],[data-energy-unit],[data-temperature-unit]')){draft.preview();document.querySelector('.parameterEditing .parameterExpressionInput')?.dispatchEvent(new Event('input'));}});
 window.iDeskMyParameters=Object.freeze({values:()=>Object.fromEntries(items.map(item=>[item.name,item.value])),list:()=>items.map(item=>({...item}))});
 // Preserve the existing controls and handlers while giving only the lower tools
 // a scroll region in short windows.
 const body=document.querySelector('.calcInput>.body'),core=document.createElement('div'),extras=document.createElement('div');core.className='calcInputCore';extras.className='calcExtras';
 for(const node of [...body.children]){if(node===section||node.classList.contains('calcTools'))extras.append(node);else core.append(node);}body.replaceChildren(core,extras);
 const height=()=>{const bar=document.querySelector('.toolbar').getBoundingClientRect();document.querySelector('.calcInput').style.setProperty('--calc-available',Math.max(220,innerHeight-Math.max(0,bar.bottom)-28)+'px');};
 window.addEventListener('resize',height);new ResizeObserver(height).observe(document.querySelector('.toolbar'));height();
 window.addEventListener('idesk-language-change',()=>{draft.preview();});
})();
