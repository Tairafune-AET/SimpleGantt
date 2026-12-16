const {test}=require('node:test'),assert=require('node:assert/strict');
const {parseTouchstone:parse,renormalizeTouchstone:renorm}=require('../core/touchstone.ts');
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-12,`${a} != ${b}`);
test('one-port renormalization uses physical impedance and preserves open/short/source',()=>{
 const s=parse('# Hz S RI R 50\n1 0 0\n2 1 0\n3 -1 0','test.s1p'),before=JSON.stringify(s),r=renorm(s,75);
 near(r.traces.S11[0].re,-.2);near(r.traces.S11[1].re,1);near(r.traces.S11[2].re,-1);
 assert.equal(JSON.stringify(s),before);assert.equal(r.reference,75);assert.equal(r.fileReference,50);
 const back=renorm(r,50);for(let k=0;k<3;k++)near(back.traces.S11[k].re,s.traces.S11[k].re);
});
test('all coupled two-port entries transform as a matrix rather than independent traces',()=>{
 const s=parse('# Hz S RI R 50\n1 .1 .05 .6 -.1 .7 .1 -.15 .1','coupled.s2p');
 const r=renorm(s,75),back=renorm(r,50);
 for(const key of Object.keys(s.traces)){near(back.traces[key][0].re,s.traces[key][0].re);near(back.traces[key][0].im,s.traces[key][0].im);}
 const scalar=(.1-.2)/(1-.2*.1);assert.ok(Math.abs(r.traces.S11[0].re-scalar)>.01);
 const thru=renorm(parse('# Hz S RI R 50\n1 0 0 1 0 1 0 0 0','thru.s2p'),75);
 near(thru.traces.S11[0].re,0);near(thru.traces.S21[0].re,1);
});
test('four-port complex data round trips; invalid references/singular transforms preserve input',()=>{
 const values=Array.from({length:16},(_,i)=>`${i%5===0?.1:.025} ${i%3===0?.03:-.01}`).join(' ');
 const s=parse('# Hz S RI R 50\n1 '+values+'\n2 '+values,'four.s4p'),before=JSON.stringify(s),back=renorm(renorm(s,75),50);
 for(const key of Object.keys(s.traces))for(let k=0;k<2;k++){near(back.traces[key][k].re,s.traces[key][k].re);near(back.traces[key][k].im,s.traces[key][k].im);}
 for(const bad of [0,-1,NaN,Infinity])assert.throws(()=>renorm(s,bad));
 assert.throws(()=>renorm(parse('# Hz S RI R 50\n1 5 0','singular.s1p'),75));assert.equal(JSON.stringify(s),before);
});
