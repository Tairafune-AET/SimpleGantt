// Generated from core/reference-model.ts
(function(){"use strict";

/** Reference-data semantics are independent of DOM and network access. */
function particleConverterInput(p    ){
 if(p.mcid===22)return {kind:'massless',massMeV:null};
 if(p.converterDisabled)return null;
 const mass=p.m;
 if(!mass||mass.limit_type||!(mass.value>0)||!Number.isFinite(mass.value))return null;
 const scales={eV:1e-6,MeV:1,GeV:1e3};
 if(!Object.hasOwn(scales,mass.unit_text))return null;
 return {kind:'massive',massMeV:mass.value*scales[mass.unit_text]};
}
function particleValue(property    ,kind            ){
 if(!property)return 'No data to show';
 const unit=property.unit_text==='years'?'年':property.unit_text+(kind==='m'?'/c²':'');
 return property.display_value_text.replaceAll('+-',' ± ')+(property.display_power_of_ten?' × 10^'+property.display_power_of_ten:'')+' '+unit;
}
function branchPartition(rows      ,fractions                      ){
 const seen=new Set        ();
 for(const [id] of rows){if(seen.has(id))return {available:false,total:0,residual:0,ids:[],reason:'duplicate'};seen.add(id);}
 if(Object.keys(fractions).some(id=>!seen.has(id)))return {available:false,total:0,residual:0,ids:[],reason:'unknown'};
 const candidates=rows.filter(([id,name,value,flags])=>{
  const number=fractions[id];
  return Number.isFinite(number)&&number>0&&number<=1&&!/[<>≤≥]/.test(value)&&!flags?.inclusive&&!flags?.limit&&!/inclusive|anything|包括|\bX\b/i.test(name);
 });
 const total=candidates.reduce((sum,[id])=>sum+fractions[id],0);
 const available=candidates.length>0&&total>0&&total<=1+1e-12;
 return {available,total,residual:available?Math.max(0,1-total):0,ids:available?candidates.map(([id])=>id):[],reason:available?'':total>1?'sum':'empty'};
}
function relatedEntity(z       ,item      ){
 const [kind,name,value]=item;
 if(!['isotope','nucleus','molecule'].includes(kind))throw Error('未対応の原子・原子核・分子の種類です。');
 const match=String(name).match(/^(\d+)[A-Z]/);
 return {kind,name,value,atomicNumber:kind==='molecule'?null:z,constituentElement:z,
   massNumber:kind==='molecule'?null:match?Number(match[1]):kind==='nucleus'&&name==='d⁺'?2:null,
   neutral:kind==='isotope',approximate:kind==='molecule',estimated:String(value).includes('#')};
}
function validateReference(data    ){
 if(data?.metadata?.schemaVersion!==1||!Array.isArray(data.catalog)||!Array.isArray(data.elements)||data.elements.length!==118)throw Error('参照データの構造が不正です。');
 const ids=new Set(),pdgIds=new Set(),symbols=new Set();
 for(const p of data.catalog){
  if(!Number.isInteger(p.mcid)||ids.has(p.mcid)||pdgIds.has(p.pid))throw Error('粒子IDが不正または重複しています。');ids.add(p.mcid);pdgIds.add(p.pid);
  for(const value of [p.m,p.t,p.w])if(value){
   if(!Number.isFinite(value.value)||!(value.value>=0)||typeof value.display_value_text!=='string'||!Number.isInteger(value.display_power_of_ten))throw Error('粒子の物理量が不正です。');
   if(value.limit_type&&!['U','L'].includes(value.limit_type))throw Error('上限・下限の種類が不正です。');
  }
 }
 for(const [index,e] of data.elements.entries()){
  if(e[0]!==index+1||symbols.has(e[1])||!Array.isArray(e[6]))throw Error('元素データが不正です。');symbols.add(e[1]);
  for(const item of e[6]){const entity=relatedEntity(e[0],item);if(entity.massNumber!==null&&entity.massNumber<e[0])throw Error('質量数と原子番号が整合しません。');}
 }
 for(const [pid,rows] of Object.entries(data.branches)                    ){
  if(!pdgIds.has(pid)||!Array.isArray(rows)||new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('分岐比の参照が不正です。');
  for(const row of rows)if(!row[0].startsWith(pid+'.')||typeof row[2]!=='string')throw Error('分岐比のID・表示が不正です。');
 }
 return {particles:ids.size,elements:symbols.size};
}

window.iDeskReferenceModel={particleConverterInput,particleValue,branchPartition,relatedEntity,validateReference};
})();
