// Generated from core/math-analysis.ts
(function(){"use strict";
const {fn,parseExpression}=window.iDeskExpression;

function checkedSeries(raw        ,variable        ,center        ,degree        ){
 if(!Number.isInteger(degree)||degree<0||degree>12||!Number.isFinite(center))throw Error('展開点または次数が不正です。');
 if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(variable)||['pi','e','logbase'].includes(variable)||Object.hasOwn(fn,variable))throw Error('独立変数が不正です。');
 const ops=jetOps(degree),parsed=parseExpression(raw,'rad',false,ops);
 if(parsed.vars.some(name=>name!==variable))throw Error('未定義の記号があります。');
 const env=Object.assign(Object.create(null),{[variable]:ops.variable(center)});
 const values=ops.values(parsed.evalFn(env));
 if(!values.every(Number.isFinite))throw Error('この点では指定次数の係数を計算できません。');
 return values;
}
function taylorCoefficients(raw        ,variable        ,center        ,degree        ){
 return checkedSeries(raw,variable,center,degree);
}
function derivativeAt(raw        ,variable        ,point        ,order        ){
 if(!Number.isInteger(order)||order<1||order>6)throw Error('微分の階数は1〜6です。');
 let factorial=1;for(let k=2;k<=order;k++)factorial*=k;
 return checkedSeries(raw,variable,point,order)[order]*factorial;
}
function integrateFourier(real                   ,n       ,from       ,to       ){
 const T=to-from;
 if(!Number.isInteger(n)||n<0||n>40||!Number.isFinite(from)||!Number.isFinite(to)||!(T>0)||!Number.isFinite(T)||!Number.isFinite(2*Math.PI/T))throw Error('周期または調波数が不正です。');
 function estimate(m       ){
  const A=Array(n+1).fill(0),B=Array(n+1).fill(0);let avgAbs=0;
  for(let i=0;i<m;i++){
   const u=(i+.5)/m,y=real(from+u*T);
   if(!Number.isFinite(y))throw Error('指定した周期区間に実数値を計算できない点があります。');
   const w=y/m;A[0]+=w;avgAbs+=Math.abs(w);
   for(let k=1;k<=n;k++){const t=k*2*Math.PI*u;A[k]+=2*w*Math.cos(t);B[k]+=2*w*Math.sin(t);}
  }
  if(!A.concat(B,avgAbs).every(Number.isFinite))throw Error('係数が計算可能な範囲を超えました。');
  return {A,B,avgAbs};
 }
 const coarse=estimate(2048),fine=estimate(4096),{A,B,avgAbs}=fine;
 const delta=Math.max(Math.abs(avgAbs-coarse.avgAbs),...A.map((a,k)=>Math.abs(a-coarse.A[k])),...B.map((b,k)=>Math.abs(b-coarse.B[k])));
 if(delta>0.055*Math.max(avgAbs,coarse.avgAbs,Number.MIN_VALUE))throw Error('積分の分割数を増やしても結果が安定しません。周期区間内の特異点・振動を確認してください。');
 return {...fine,delta};
}

const asNode=x=>typeof x==='number'?{type:'number',x}:x;
const isNum=(n,x)=>n.type==='number'&&n.x===x;
const canonicalMemo=new WeakMap();
function sKey(t){
 if(canonicalMemo.has(t))return canonicalMemo.get(t);
 const k=t.type==='binary'?'B('+t.op+','+sKey(t.a)+','+sKey(t.b)+')':t.type==='call'?'F('+t.op+','+sKey(t.a)+')':t.type+':'+t.x;
 canonicalMemo.set(t,k);return k;
}
const sRaw=(op,a,b)=>({type:'binary',op,a:asNode(a),b:asNode(b)});
function sMultiply(a,b){
 let scalar=1;
 const pieces=new Map();
 function ingest(t){
  if(t.type==='number'){scalar*=t.x;return}
  if(t.type==='binary'&&t.op==='*'){ingest(t.a);ingest(t.b);return}
  const isPower=t.type==='binary'&&t.op==='^'&&t.b.type==='number'&&Number.isInteger(t.b.x)&&t.b.x>0;
  const base=isPower?t.a:t,key=sKey(base),count=isPower?t.b.x:1;
  const prev=pieces.get(key);if(prev)prev.count+=count;else pieces.set(key,{base,count});
 }
 ingest(a);ingest(b);
 if(!Number.isFinite(scalar))return sRaw('*',a,b);
 if(scalar===0)return asNode(0);
 const factors=[...pieces.values()].map(({base,count})=>count===1?base:sRaw('^',base,count));
 const value=factors.reduce((p,q)=>p?sRaw('*',p,q):q,null);
 if(scalar===1&&value)return value;
 if(!value)return asNode(scalar);
 return sRaw('*',scalar,value);
}
function collectAdditive(a,b,op){
 const terms=new Map();let numeric=0,length=0;
 function take(t,sgn){
  if(++length>1300)throw Error('式が長すぎるため表示できません。');
  if(t.type==='binary'&&(t.op==='+'||t.op==='-')){take(t.a,sgn);take(t.b,t.op==='-'?-sgn:sgn);return}
  if(t.type==='binary'&&t.op==='*'&&t.a.type==='number'){const r=t.a.x;take(t.b,sgn*r);return}
  if(t.type==='number'){numeric+=sgn*t.x;return}
  const key=sKey(t),prev=terms.get(key);if(prev)prev.coeff+=sgn;else terms.set(key,{base:t,coeff:sgn});
 }
 take(a,1);take(b,op==='+'?1:-1);
 if(!Number.isFinite(numeric)||[...terms.values()].some(x=>!Number.isFinite(x.coeff)))return sRaw(op,a,b);
 let result=null;
 for(const {base,coeff} of terms.values())if(coeff){
  const positive=sMultiply(asNode(Math.abs(coeff)),base);
  result=result?sRaw(coeff<0?'-':'+',result,positive):coeff<0?sMultiply(asNode(-1),positive):positive;
 }
 if(!result)return asNode(numeric);
 if(!numeric)return result;
 return sRaw(numeric<0?'-':'+',result,Math.abs(numeric));
}
function sBin(op,x,y){
 const a=asNode(x),b=asNode(y);
 if(op==='*')return sMultiply(a,b);
 if(op==='+'||op==='-')return collectAdditive(a,b,op);
 if(op==='/'&&isNum(b,1))return a;
 if(op==='^'&&isNum(b,0))return asNode(1);
 if(op==='^'&&isNum(b,1))return a;
 if(a.type==='number'&&b.type==='number'){
  const v=op==='/'?a.x/b.x:a.x**b.x;
  if(Number.isFinite(v)&&(op!=='/'||Number.isInteger(v)))return asNode(v);
 }
 return sRaw(op,a,b);
}

const sCall=(op,x)=>({type:'call',op,a:asNode(x)});
const sLeaf=(x,isVar=false)=>({type:isVar?'var':'symbol',x});
const sOps={bin:sBin,call:sCall,symbol:x=>sLeaf(x)};
function differentiated(node,order){
 const add=(a,b)=>sBin('+',a,b),sub=(a,b)=>sBin('-',a,b),mul=(a,b)=>sBin('*',a,b);
 const div=(a,b)=>sBin('/',a,b),pow=(a,b)=>sBin('^',a,b);
 const neg=a=>mul(-1,a);
 function once(root){
  const seen=new WeakMap();
  function d(x){
   if(seen.has(x))return seen.get(x);
   let r;
   if(x.type==='var')r=asNode(1);
   else if(x.type==='number'||x.type==='symbol')r=asNode(0);
   else if(x.type==='binary'){
    const {a,b,op}=x,u=d(a),v=d(b);
    if(op==='+')r=add(u,v);
    if(op==='-')r=sub(u,v);
    if(op==='*')r=add(mul(u,b),mul(a,v));
    if(op==='/')r=isNum(v,0)?div(u,b):div(sub(mul(u,b),mul(a,v)),pow(b,2));
    if(op==='^'){
     if(isNum(v,0))r=mul(mul(b,pow(a,sub(b,1))),u);
     else if(isNum(u,0))r=mul(mul(pow(a,b),sCall('ln',a)),v);
     else r=mul(pow(a,b),add(mul(v,sCall('ln',a)),div(mul(b,u),a)));
    }
   }else{
    const a=x.a,k=x.op,u=d(a),call=(s,x=a)=>sCall(s,x);let q;
    if(k==='sin')q=call('cos');
    if(k==='cos')q=neg(call('sin'));
    if(k==='tan')q=div(1,pow(call('cos'),2));
    if(k==='exp')q=x;
    if(k==='ln')q=div(1,a);
    if(k==='log'||k==='logTen')q=div(1,mul(a,call('ln',10)));
    if(k==='sqrt')q=div(1,mul(2,x));
    if(k==='abs')q=div(a,x);
    if(k==='sinh')q=call('cosh');
    if(k==='cosh')q=call('sinh');
    if(k==='tanh')q=div(1,pow(call('cosh'),2));
    if(['asin','arcsin','acos','arccos','atan','arctan'].includes(k))q=k.endsWith('tan')?div(1,add(1,pow(a,2))):div(k.endsWith('cos')?-1:1,call('sqrt',sub(1,pow(a,2))));
    if(!q)throw Error('この関数の記号微分には未対応。');
    r=mul(q,u);
   }
   seen.set(x,r);return r;
  }
  return d(root);
 }
 for(let j=0;j<order;j++){
  node=once(node);
  // Traverse before the next round to stop exponential output growth.
  toMath(node);
 }
 return node;
}
const unicodePower=n=>String(n).replace(/[0-9-]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁻'[c==='-'?10:Number(c)]);
function toMath(root){
 let budget=1300;
 function write(n){
  if(--budget<=0)throw Error('式が長すぎるため、この階数の記号式は表示できません。');
  if(n.type==='number')return {s:String(n.x).replace(/^-/,'−'),p:n.x<0?2:9};
  if(n.type==='var'||n.type==='symbol')return {s:n.x==='pi'?'π':n.x,p:9};
  if(n.type==='call'){
   const u=write(n.a).s;
   return {s:n.op==='sqrt'?'√('+u+')':n.op==='abs'?'|'+u+'|':(n.op==='logTen'?'log₁₀':n.op)+'('+u+')',p:9};
  }
  const a=write(n.a),b=write(n.b),p={'+':1,'-':1,'*':2,'/':2,'^':3}[n.op],put=(x,l,eq=false)=>x.p<l||(eq&&x.p===l)?'('+x.s+')':x.s;
  if(n.op==='^')return {s:put(a,p,true)+(n.b.type==='number'&&Number.isInteger(n.b.x)?unicodePower(n.b.x):'^('+b.s+')'),p};
  if(n.op==='*'&&isNum(n.a,-1))return {s:'−'+put(b,2),p};
  const op={'+':' + ','-':' − ','*':' · ','/':' / '}[n.op];
  return {s:put(a,p)+op+put(b,p,n.op==='/'||n.op==='-'),p};
 }
 return write(root).s;
}
function jetOps(n        ){
 const values=a=>Array.isArray(a)?a:[a,...Array(n).fill(0)];
 const variable=x=>[x,...Array.from({length:n},(_,i)=>i===0?1:0)];
 const add=(A,B,sign=1)=>values(A).map((v,k)=>v+sign*values(B)[k]);
 const scale=(A,k)=>values(A).map(v=>v*k);
 const mul=(A,B)=>{const a=values(A),b=values(B);return a.map((_,k)=>a.slice(0,k+1).reduce((v,x,j)=>v+x*b[k-j],0))};
 const div=(A,B)=>{const a=values(A),b=values(B),r=[];for(let k=0;k<=n;k++){let z=a[k];for(let j=1;j<=k;j++)z-=b[j]*r[k-j];r.push(z/b[0])}return r};
 const derivative=A=>values(A).map((_,k)=>(k+1)*(values(A)[k+1]??0));
 const integral=(A,at)=>[at,...values(A).slice(0,n).map((v,k)=>v/(k+1))];
 const expon=A=>{const a=values(A),r=[Math.exp(a[0])];for(let k=1;k<=n;k++){let z=0;for(let j=1;j<=k;j++)z+=j*a[j]*r[k-j];r.push(z/k)}return r};
 const log=A=>{const a=values(A);return integral(div(derivative(a),a),Math.log(a[0]))};
 const sqrt=A=>{const a=values(A),r=[Math.sqrt(a[0])];if(a.slice(1).every(x=>x===0))return values(r[0]);for(let k=1;k<=n;k++){let z=a[k];for(let j=1;j<k;j++)z-=r[j]*r[k-j];r.push(z/(2*r[0]))}return r};
 const power=(A,B)=>{
  const b=values(B), k=b[0],a=values(A);
  if(b.slice(1).every(x=>x===0)&&Number.isInteger(k)&&Math.abs(k)<=4096){
   let t=Math.abs(k),r=values(1),x=a;
   while(t){if(t%2)r=mul(r,x);t=Math.floor(t/2);if(t)x=mul(x,x)}
   return k<0?div(1,r):r;
  }
  if(a.slice(1).every(x=>x===0)&&b.slice(1).every(x=>x===0))return values(a[0]**k);
  return expon(mul(b,log(a)));
 };
 function trig(A,hyper){const a=values(A),s=[hyper?Math.sinh(a[0]):Math.sin(a[0])],c=[hyper?Math.cosh(a[0]):Math.cos(a[0])];
  for(let k=1;k<=n;k++){let vs=0,vc=0;for(let j=1;j<=k;j++){vs+=j*a[j]*c[k-j];vc+=j*a[j]*s[k-j]}s.push(vs/k);c.push((hyper?1:-1)*vc/k)}return [s,c]
 }
 return {variable,values,bin(op,a,b){return {'+':()=>add(a,b),'-':()=>add(a,b,-1),'*':()=>mul(a,b),'/':()=>div(a,b),'^':()=>power(a,b)}[op]()},
 call(k,A){
  const a=values(A),x=a[0];
  if(a.slice(1).every(v=>v===0))return values(fn[k](x));
  if(k==='exp')return expon(a);
  if(k==='ln'||k==='log'||k==='logTen')return scale(log(a),k==='ln'?1:1/Math.LN10);
  if(k==='sqrt')return sqrt(a);
  if(k==='abs')return x===0?values(NaN):scale(a,Math.sign(x));
  if(['sin','cos','tan','sinh','cosh','tanh'].includes(k)){
   const [s,c]=trig(a,k.endsWith('h'));return k.startsWith('sin')?s:k.startsWith('cos')?c:div(s,c)
  }
  const t=k.replace('arc','a'),isTan=t==='atan',d=isTan?add(1,mul(a,a)):sqrt(add(1,mul(a,a),-1));
  return integral(scale(div(derivative(a),d),t==='acos'?-1:1),fn[k](x));
 }};
}

window.iDeskAnalysis={asNode,isNum,sLeaf,sOps,differentiated,unicodePower,toMath,jetOps,taylorCoefficients,derivativeAt,integrateFourier};
})();
