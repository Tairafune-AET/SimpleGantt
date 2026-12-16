// Generated from core/expression.ts
(function(){"use strict";
const normalizeMathInput=window.iDeskMathInput.normalize;

const fn=Object.freeze({logTen:Math.log10,sin:Math.sin,cos:Math.cos,tan:Math.tan,arcsin:Math.asin,arccos:Math.acos,arctan:Math.atan,asin:Math.asin,acos:Math.acos,atan:Math.atan,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,exp:Math.exp,ln:Math.log,log:Math.log10,sqrt:Math.sqrt,abs:Math.abs});
function parseExpression(raw        ,angle             ="rad",strictLog=false,ops    =null){
 raw=normalizeMathInput(raw);
 raw=raw.replace(/\\log_\{([^{}]+)\}/g,(_,b)=>"logbase{"+b+"}");
 if(raw.length>400) throw Error('式は400文字以内で入力してください。');
 const tokens=[]; let i=0;
 while(i<raw.length){
  let s=raw.slice(i),m;
  if(m=s.match(/^\s+/)){i+=m[0].length;continue}
  if(m=s.match(/^\\([A-Za-z]+|[,;! ])/)){
   i+=m[0].length;const k=m[1];
   if(['left','right',',',';','!',' '].includes(k))continue;
   if(k==='cdot'||k==='times')tokens.push('*');
   else if(k==='frac')tokens.push('@frac');
   else if(Object.hasOwn(fn,k)||['pi','alpha','beta','gamma','omega','theta'].includes(k)) tokens.push(k);
   else throw Error('未対応のTeXコマンド：'+m[0]);
   continue;
  }
  m=s.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)||s.match(/^[A-Za-z][A-Za-z0-9_]{0,19}/)||s.match(/^[+\-*/^(){}]/);
  if(!m)throw Error('未対応の文字または記法：'+s[0]);
  tokens.push(m[0]);i+=m[0].length;
 }
 if(tokens.length>120)throw Error('式が複雑すぎます。');
 let p=0;const vars=new Set(),peek=()=>tokens[p],pop=()=>tokens[p++];
 function group(){const k=pop();if(k!=='('&&k!=='{')throw Error('関数の引数は ( ) または { } で囲んでください。');const a=sum();if(pop()!==(k==='('?')':'}'))throw Error('括弧の対応を確認してください。');return a}
 function atom(){
  const k=peek(); if(k==='('||k==='{')return group();
  pop();
  if(k==='log'&&strictLog)throw Error('対数の底を指定してください。使用できる形式：ln、log₁₀、\\log_{a}{x}。');
  if(k==='logbase'){const b=group(),a=group();return ops?e=>ops.bin('/',ops.call('ln',a(e)),ops.call('ln',b(e))):e=>b(e)>0&&b(e)!==1?Math.log(a(e))/Math.log(b(e)):NaN}
  if(k==='@frac'){const l=group(),r=group();return ops?e=>ops.bin('/',l(e),r(e)):e=>l(e)/r(e)}
  if(Object.hasOwn(fn,k)){const arg=group();if(ops)return e=>ops.call(k,arg(e));return e=>fn[k](arg(e)*(angle==="deg"&&["sin","cos","tan"].includes(k)?Math.PI/180:1))*(angle==="deg"&&["arcsin","arccos","arctan","asin","acos","atan"].includes(k)?180/Math.PI:1)}
  if(k==='pi')return ()=>ops?.symbol?ops.symbol('pi'):Math.PI;
  if(k==='e')return ()=>ops?.symbol?ops.symbol('e'):Math.E;
  if(k&&/^[\d.]/.test(k)){const n=Number(k);if(!Number.isFinite(n))throw Error('定数が大きすぎます。');return ()=>n}
  if(k&&/^[A-Za-z]/.test(k)){vars.add(k);return e=>Object.hasOwn(e,k)?e[k]:NaN}
  throw Error('数式の構文を確認してください。');
 }
 function power(){const l=atom();if(peek()==='^'){pop();const r=unary();return ops?e=>ops.bin('^',l(e),r(e)):e=>l(e)**r(e)}return l}
 function unary(){const k=peek();if(k==='+'||k==='-'){pop();const a=unary();return k==='-'?(ops?e=>ops.bin('*',-1,a(e)):e=>-a(e)):a}return power()}
 function prod(){let a=unary();for(;;){const k=peek();if(!k||(!['*','/','(','{','@frac'].includes(k)&&!/^[A-Za-z\d.]/.test(k)))break;
  const l=a; if(k==='*'||k==='/')pop();const r=unary();a=ops?e=>ops.bin(k==='/'?'/':'*',l(e),r(e)):k==='/'?e=>l(e)/r(e):e=>l(e)*r(e)}return a}
 function sum(){let a=prod();while(peek()==='+'||peek()==='-'){const k=pop(),l=a,r=prod();a=ops?e=>ops.bin(k,l(e),r(e)):k==='+'?e=>l(e)+r(e):e=>l(e)-r(e)}return a}
 const evalFn=sum();if(p!==tokens.length)throw Error('式の末尾に解釈できない記号があります。');return {evalFn,vars:[...vars]};
}
function normalizeConstants(raw        ){
 return raw.replace(/\bm_\{e\}/g,'m_e').replace(/\bq_\{e\}|\be_charge\b/g,'q_e').replace(/(?:\\epsilon_\{0\}|\\epsilon_0|ε₀)/g,'epsilon_0')
  .replace(/(?:\\mu_\{0\}|\\mu_0|μ₀)/g,'mu_0').replace(/(?:\\hbar|ℏ)/g,'hbar')
  .replace(/\bk_(?:\{B\}|B)\b|\bk_\{B\}/g,'kB');
}

function compileAsciiExpression(raw        ,angle             ='rad',strictLog=false){
 if(/[^\x09\x0a\x0d\x20-\x7e]/.test(raw)||raw.includes('\\'))throw Error('ASCII数式にはASCII記号のみを使ってください。');
 return parseExpression(raw,angle,strictLog);
}
function compileTexExpression(raw        ,angle             ='rad',strictLog=false){
 return parseExpression(raw,angle,strictLog);
}

window.iDeskExpression={fn,parseExpression,normalizeConstants,compileAsciiExpression,compileTexExpression};
})();
