'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {normalizeMathInput:normalize,typesetMathInput:typeset}=require('../core/math-input.ts');
const {calculatorConstants:constants,convertTemperature:temperature}=require('../core/calculator-units.ts');
test('root correction groups parentheses, bare values and fractions',()=>{
  assert.equal(normalize('\\sqrt(1+\\sqrt(9))'),'\\sqrt{1+\\sqrt{9}}');
  assert.equal(normalize('\\sqrt 9'),'\\sqrt{9}');
  assert.equal(normalize('\\sqrt\\frac{1}{2}'),'\\sqrt{\\frac{1}{2}}');
  assert.equal(normalize('\\sqrt{9}'),'\\sqrt{9}');
  assert.equal(normalize('\\sqrt(9'),'\\sqrt(9');
});
test('parentheses stretch without duplicating explicit sizing or text punctuation',()=>{
  assert.equal(typeset('(\\frac{1}{2})'),'\\left(\\frac{1}{2}\\right)');
  const nested='\\left(1+\\sqrt{\\frac{1}{2}}\\right)';assert.equal(typeset(nested),nested);
  assert.equal(typeset('\\text{label (a)}'),'\\text{label (a)}');
  assert.equal(typeset(typeset('(1+(2))')),typeset('(1+(2))'));
  assert.equal(typeset('2\\*3'),'2\\cdot 3');
  assert.equal(typeset('2\\\\*3'),'2\\cdot 3');
  assert.equal(typeset('2¥*3'),'2\\cdot 3');
  assert.equal(typeset('2*3'),'2\\cdot 3');
  assert.equal(typeset('2\\times3'),'2\\times3');
  assert.equal(typeset('\\text{D\\^{}*(2010)+-}'),'\\text{D\\^{}*(2010)+-}');
  assert.equal(typeset('\\text{label * (a)}+2*3'),'\\text{label * (a)}+2\\cdot 3');
  assert.equal(typeset('IDESKLITERAL0END+\\text{literal}'),'IDESKLITERAL0END+\\text{literal}');
});
test('energy constants convert dimensions and retain the requested electron-mass units',()=>{
  const si=Object.fromEntries(constants('J').map(item=>[item.id,item]));
  const ev=Object.fromEntries(constants('eV').map(item=>[item.id,item]));
  const close=(a,b)=>assert.ok(Math.abs(a/b-1)<1e-12);
  assert.equal(si.m_e.value,9.1093837139e-31);assert.equal(si.m_e.unit,'kg');
  assert.equal(ev.m_e.value,.51099895069);assert.equal(ev.m_e.unit,'MeV');
  close(ev.kB.value,8.617333262145179e-5);close(ev.h.value,4.135667696923859e-15);
  close(ev.mu_0.value*si.q_e.value,si.mu_0.value);close(ev.epsilon_0.value/si.q_e.value,si.epsilon_0.value);
  assert.equal(ev.q_e.value,si.q_e.value);assert.equal(ev.c.value,si.c.value);
});
test('absolute temperatures preserve the 273.15 offset and reject values below absolute zero',()=>{
  assert.equal(temperature(273.15,'K','C'),0);assert.equal(temperature(0,'C','K'),273.15);
  assert.equal(temperature(-273.15,'C','K'),0);assert.equal(temperature(100,'C','C'),100);
  assert.throws(()=>temperature(-274,'C','K'));assert.throws(()=>temperature(Infinity,'K','C'));
});
