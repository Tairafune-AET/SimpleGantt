// Generated from core/calculator-parameters.ts
(function(){"use strict";
const {parseExpression,normalizeConstants,fn}=window.iDeskExpression;
const reservedNames=new Set(['pi','e','logbase','constructor','prototype','__proto__','c','h','hbar','kB','m_e','q_e','epsilon_0','mu_0',...Object.keys(fn)]);
function validateParameterName(name       ){
 if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(name)||reservedNames.has(name)||normalizeConstants(name)!==name)throw Error('名前は英字で始まる20文字以内の英数字・_にしてください。定数・関数名は使えません。');
 return name;
}
function evaluateParameter(entry    ,existing      ,constants    ,angle            ='rad',editingName            =null){
 const name=validateParameterName(String(entry.name||'').trim()),raw=String(entry.raw||'').trim(),description=String(entry.description||'').trim();
 if(existing.some(item=>item.name===name&&item.name!==editingName))throw Error('同じ名前のパラメータがあります。');
 if(!raw||raw.length>400||description.length>300)throw Error('式は1〜400文字、説明は300文字以内で入力してください。');
 const env=Object.assign(Object.create(null),constants);
 for(const item of existing)if(item.name!==editingName)env[item.name]=item.value;
 const expression=parseExpression(normalizeConstants(raw),angle,true);
 if(expression.vars.some(key=>!Object.hasOwn(env,key)||key===name))throw Error('未定義または自己参照のパラメータがあります。');
 const value=expression.evalFn(env);if(!Number.isFinite(value))throw Error('有限の実数として計算できません。');
 return {name,raw,value,description};
}
function readParameters(value    ){
 if(!Array.isArray(value))return [];
 const result      =[],names=new Set();
 for(const item of value.slice(0,100))try{
  const name=validateParameterName(item.name);
  if(names.has(name)||typeof item.raw!=='string'||!item.raw.trim()||item.raw.length>400||!Number.isFinite(item.value)||typeof item.value!=='number'||typeof item.description!=='string'||item.description.length>300)continue;
  parseExpression(normalizeConstants(item.raw));names.add(name);result.push({name,raw:item.raw,value:item.value,description:item.description});
 }catch{}
 return result;
}

window.iDeskParameterModel={validateParameterName,evaluateParameter,readParameters};
})();
