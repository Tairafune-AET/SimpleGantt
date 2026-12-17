'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {parseExpression:parse,compileAsciiExpression:ascii,compileTexExpression:tex,normalizeConstants}=require('../core/expression.ts');
const {taylorCoefficients:taylor,derivativeAt,differentiated,sOps,sLeaf,asNode,integrateFourier:fourier}=require('../core/math-analysis.ts');
const {fn}=require('../core/expression.ts');
const close=(a,b,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const value=(source,env={},angle='rad',strict=false)=>parse(normalizeConstants(source),angle,strict).evalFn(Object.assign(Object.create(null),env));

test('expression precedence, implicit products and matching ASCII/TeX calculations',()=>{
  assert.equal(value('-2^2'),-4);assert.equal(value('2^3^2'),512);
  assert.equal(value('2(3+4)'),14);assert.equal(value('1/(1+3)'),.25);
  assert.equal(ascii('sqrt(3^2+4^2)').evalFn({}),5);
  assert.equal(tex('\\sqrt{3^2+4^2}').evalFn({}),5);
  assert.equal(value('\\sqrt(\\frac{9}{4})'),1.5);
  for(const op of ['*','\\*','\\cdot','\\times'])assert.equal(value('2'+op+'3'),6);
});
test('RAD/DEG and explicit logarithm bases preserve the established behavior',()=>{
  close(value('sin(30)',{},'deg'),.5);close(value('arcsin(.5)',{},'deg'),30);
  close(value('sin(pi/6)'),.5);close(value('arctan(1)',{},'deg'),45);
  assert.equal(value('\\log_{2}{8}',{},'rad',true),3);
  assert.throws(()=>parse('log(10)','rad',true),/底/);
});
test('variables are data, constants normalize, and inherited properties are not evaluated',()=>{
  const parsed=parse('a*x+b');assert.deepEqual(parsed.vars,['a','x','b']);assert.equal(parsed.evalFn({a:2,x:3,b:1}),7);
  assert.equal(normalizeConstants('k_B + m_{e} + \\epsilon_0 + \\hbar'),'kB + m_e + epsilon_0 + hbar');
  assert.ok(Number.isNaN(parse('constructor').evalFn({})));
  assert.ok(Number.isNaN(parse('x').evalFn(Object.create({x:10}))));
});
test('restricted grammar rejects executable strings, unknown commands and malformed input',()=>{
  for(const raw of ['process.exit()','x=1','x;2','globalThis["x"]','constructor(1).name','\\input{file}','\\href{a}{b}','\\newcommand{x}{1}','1+','(1+2','1,2','1e999'])assert.throws(()=>parse(raw),undefined,raw);
  assert.throws(()=>ascii('\\sin{x}'),/ASCII/);assert.throws(()=>ascii('π'),/ASCII/);
  assert.throws(()=>parse('1'.repeat(401)),/400/);
  assert.ok(!Number.isFinite(value('sqrt(-1)')));assert.ok(!Number.isFinite(value('1/0')));
});
test('Taylor coefficients match exp, sin, log and rational series',()=>{
  let factorial=1;const exp=taylor('exp(x)','x',0,12);
  for(let k=0;k<=12;k++){if(k)factorial*=k;close(exp[k],1/factorial,1e-12);}
  const sin=taylor('sin(x)','x',0,7);close(sin[1],1);close(sin[3],-1/6);close(sin[5],1/120);close(sin[7],-1/5040);
  const log=taylor('ln(x)','x',1,8);close(log[0],0);for(let k=1;k<=8;k++)close(log[k],(-1)**(k+1)/k);
  assert.deepEqual(taylor('1/(1-x)','x',0,6),Array(7).fill(1));
  close(taylor('exp(x)','x',1,3)[0],Math.E);
});
test('numeric derivatives use factorial-scaled series rather than finite differences',()=>{
  close(derivativeAt('x^4','x',2,1),32);close(derivativeAt('x^4','x',2,2),48);
  close(derivativeAt('x^4','x',2,4),24);
  close(derivativeAt('exp(-x^2)','x',.7,2),(4*.7**2-2)*Math.exp(-(.7**2)));
  close(derivativeAt('sin(x)','x',.3,6),-Math.sin(.3));
  assert.throws(()=>taylor('abs(x)','x',0,2));assert.throws(()=>taylor('x+y','x',0,3));
  assert.throws(()=>taylor('x','x',0,13));assert.throws(()=>derivativeAt('x','x',0,0));
});
function evaluate(node,x){
  if(node.type==='number')return node.x;if(node.type==='var')return x;
  if(node.type==='symbol')return node.x==='pi'?Math.PI:Math.E;
  if(node.type==='call')return fn[node.op](evaluate(node.a,x));
  const a=evaluate(node.a,x),b=evaluate(node.b,x);return {'+':()=>a+b,'-':()=>a-b,'*':()=>a*b,'/':()=>a/b,'^':()=>a**b}[node.op]();
}
test('symbolic derivatives obey product, quotient, power and inverse-function rules',()=>{
  const examples=[
    ['x*sin(x)',x=>Math.sin(x)+x*Math.cos(x)],['x/(1+x)',x=>1/(1+x)**2],
    ['x^x',x=>x**x*(Math.log(x)+1)],['sqrt(x)',x=>1/(2*Math.sqrt(x))],
    ['arctan(x)',x=>1/(1+x*x)],['arccos(x)',x=>-1/Math.sqrt(1-x*x)],
    ['exp(-x^2)',x=>-2*x*Math.exp(-x*x)],
  ];
  for(const [source,truth] of examples){
    const parsed=parse(source,'rad',false,sOps),tree=asNode(parsed.evalFn({x:sLeaf('x',true)})),derived=differentiated(tree,1);
    for(const x of [.2,.5,.8])close(evaluate(derived,x),truth(x));
  }
});
test('Fourier coefficients match a shifted periodic function and a sawtooth',()=>{
  const from=2,T=4,omega=2*Math.PI/T;
  const result=fourier(x=>3+2*Math.cos(omega*(x-from))-.5*Math.sin(2*omega*(x-from)),4,from,from+T);
  close(result.A[0],3);close(result.A[1],2);close(result.B[2],-.5);
  close(result.A[2],0);close(result.B[1],0);
  const saw=fourier(x=>x,4,-Math.PI,Math.PI);
  // The application's basis is sin(k*(x-from)), so theta=x+pi here.
  close(saw.A[0],0);for(let k=1;k<=4;k++)close(saw.B[k],-2/k,2e-6);
  assert.throws(()=>fourier(()=>NaN,3,0,1));assert.throws(()=>fourier(Math.sin,41,0,1));assert.throws(()=>fourier(Math.sin,3,1,1));
});
