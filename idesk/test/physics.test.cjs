'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const p=require('../core/physics.ts');
const close=(a,b,t=2e-14)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(b),Number.MIN_VALUE),`${a} != ${b}`);
test('relativistic 3-4-5 triangle agrees for every input and at rest',()=>{
 for(const [kind,input] of [['g',5/3],['b',.8],['e',5],['k',2],['p',4]]){
  const r=p.massiveParticle(3,input,kind);
  for(const [key,value] of Object.entries({energy:5,kinetic:2,momentum:4,beta:.8,gamma:5/3}))close(r[key],value);
 }
 for(const [k,v] of [['g',1],['b',0],['e',3],['k',0],['p',0]])assert.equal(p.massiveParticle(3,v,k).kinetic,0);
});
test('tiny kinetic energy survives cancellation and large finite masses avoid E+m overflow',()=>{
 const tiny=p.massiveParticle(1,1e-20,'k');assert.equal(tiny.kinetic,1e-20);close(tiny.momentum,Math.sqrt(2e-20));
 close(p.massiveParticle(1,tiny.momentum,'p').kinetic,1e-20);
 const large=p.massiveParticle(1e308,.1,'b');assert.ok(Number.isFinite(large.kinetic)&&large.kinetic>0);
});
test('massive and massless domain errors never produce a numeric result',()=>{
 for(const [m,v,k] of [[0,1,'g'],[-1,1,'g'],[1,0,'g'],[1,1,'b'],[1,-.1,'b'],[2,1,'e'],[1,-1,'k'],[1,-1,'p'],[Infinity,1,'g'],[1,NaN,'p'],[1,1,'unknown']])assert.throws(()=>p.massiveParticle(m,v,k));
 for(const x of [0,-1,NaN,Infinity,Number.MAX_VALUE])assert.throws(()=>p.masslessParticle(x,'e'));
});
test('photons use E=pc=hf without assigning gamma or treating a mass limit as mass',()=>{
 const r=p.masslessParticle(1,'e');close(r.frequency,2.417989242084918e20);assert.equal(r.gamma,null);assert.equal(r.velocity,299792458);assert.equal(r.momentum,1);
 close(p.masslessParticle(r.frequency,'f').energy,1);
});
test('frequency, angular frequency and wavelength use 2pi and every advertised scale',()=>{
 close(p.convertWave(1,'f','GHz','l','mm'),299.792458);
 close(p.convertWave(2*Math.PI,'w','Grad/s','l','mm'),299.792458);
 close(p.convertWave(1,'l','m','f','Hz'),299792458);
 for(const [kind,units] of Object.entries(p.waveScales))for(const unit of Object.keys(units)){
  const f=p.convertWave(2,kind,unit,'f','Hz');close(p.convertWave(f,'f','Hz',kind,unit),2);
 }
 assert.ok(Number.isFinite(p.convertWave(1e308,'f','THz','l','nm')));
 for(const args of [[0,'f','Hz','l','m'],[-1,'l','m','f','Hz'],[1,'f','bad','l','m'],[1,'bad','Hz','l','m']])assert.throws(()=>p.convertWave(...args));
});
test('energy conversion preserves exact defining factors, signs, zero and finite limits',()=>{
 assert.equal(p.convertEnergy(1,'eV','J'),1.602176634e-19);close(p.convertEnergy(1,'MeV','eV'),1e6);
 close(p.convertEnergy(p.convertEnergy(-7,'J','GeV'),'GeV','J'),-7);assert.equal(p.convertEnergy(0,'J','eV'),0);
 for(const [unit,scale] of Object.entries({kJ:1e3,MJ:1e6,GJ:1e9,mJ:1e-3,'μJ':1e-6,nJ:1e-9}))close(p.convertEnergy(2,unit,'J'),2*scale);
 close(p.convertEnergy(1,'TeV','GeV'),1000);
 assert.throws(()=>p.convertEnergy(Number.MAX_VALUE,'J','eV'));assert.throws(()=>p.convertEnergy(Number.MIN_VALUE,'eV','J'));assert.throws(()=>p.convertEnergy(1,'invalid','J'));
});
