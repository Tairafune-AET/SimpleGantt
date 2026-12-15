'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {parseAsciiData:parse,projectComplex:project}=require('../core/graph-data.ts');
test('Graph imports real/complex columns with headers, comments, BOM and Fortran exponents',()=>{
  assert.deepEqual(parse('\uFEFFx,y\r\n1,2 # first\r\n2,3'),[[1,2],[2,3]]);
  assert.deepEqual(parse('freq real imag\n1D9 3 4\n2D9 -3 -4'),[[1e9,3,4],[2e9,-3,-4]]);
  assert.deepEqual(parse('2 1\n1 2'),[[2,1],[1,2]]);
});
test('Graph rejects header mismatch, missing columns, non-numbers and resource overflow',()=>{
  for(const text of ['x,y,z\n1,2\n2,3','1,2\n2,3,4','1,\n2,3','1 NaN\n2 3','1 1e999\n2 3','1 2','周波数,値\n1,2\n2,3'])assert.throws(()=>parse(text),undefined,text);
  assert.throws(()=>parse(Array.from({length:15001},(_,i)=>`${i} 1`).join('\n')),/15,000/);
  assert.throws(()=>parse(' '.repeat(8*1024*1024+1)),/8 MiB/);
});
test('complex projections preserve magnitude, phase in degrees and zero dB behavior',()=>{
  assert.equal(project(3,4,'Mag'),5);assert.equal(project(3,4,'Re'),3);assert.equal(project(3,4,'Im'),4);
  assert.equal(project(0,1,'Phase'),90);assert.equal(project(0,-1,'Phase'),-90);
  assert.ok(Math.abs(project(3,4,'dB')-20*Math.log10(5))<1e-12);
  assert.equal(project(0,0,'dB'),-Infinity);assert.throws(()=>project(1,2,'unknown'));
});
