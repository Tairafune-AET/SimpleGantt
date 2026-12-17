// Generated from core/physics.ts
(function(){"use strict";

const speedOfLight=299792458;
const joulesPerEV=1.602176634e-19;
const planckMeVSeconds=6.62607015e-34/(joulesPerEV*1e6);
const waveScales={w:{'rad/s':1,'krad/s':1e3,'Mrad/s':1e6,'Grad/s':1e9,'Trad/s':1e12},f:{Hz:1,kHz:1e3,MHz:1e6,GHz:1e9,THz:1e12},l:{m:1,cm:1e-2,mm:1e-3,'μm':1e-6,nm:1e-9}};

function finite(values         ){if(!values.every(Number.isFinite))throw Error('計算可能な数値範囲を超えています。');}
function massiveParticle(m       ,value       ,kind                    ){
 finite([m,value]);
 if(!(m>0)||!['g','b','e','k','p'].includes(kind)||(kind==='g'&&value<1)||(kind==='b'&&(value<0||value>=1))||(kind==='e'&&value<m)||(['p','k'].includes(kind)&&value<0))throw Error('質量・入力値の範囲を確認してください。');
 const gamma=({g:()=>value,b:()=>1/Math.sqrt((1-value)*(1+value)),e:()=>value/m,k:()=>1+value/m,p:()=>Math.hypot(1,value/m)})[kind]();
 const energy=kind==='p'?Math.hypot(m,value):kind==='k'?m+value:kind==='e'?value:m*gamma;
 const momentum=kind==='p'?value:kind==='b'?energy*value:kind==='k'?Math.sqrt(value)*Math.sqrt(value/2+m)*Math.SQRT2:kind==='e'?Math.sqrt(value-m)*Math.sqrt(value/2+m/2)*Math.SQRT2:m*Math.sqrt(gamma-1)*Math.sqrt(gamma+1);
 const beta=kind==='b'?value:momentum/energy;
 // The scaled denominator avoids overflow in E+m and cancellation in E-m.
 const kinetic=kind==='k'?value:kind==='e'?value-m:momentum*((momentum/energy)/(1+m/energy));
 finite([gamma,energy,momentum,beta,kinetic]);
 return {gamma,beta,energy,momentum,kinetic,velocity:beta*speedOfLight};
}
function masslessParticle(value       ,kind            ){
 if(!['e','p','f'].includes(kind)||!(value>0)||!Number.isFinite(value))throw Error('正の値を入力してください。');
 const energy=kind==='f'?value*planckMeVSeconds:value,frequency=kind==='f'?value:energy/planckMeVSeconds;
 finite([energy,frequency]);if(!(energy>0)||!(frequency>0))throw Error('計算可能な数値範囲を下回っています。');
 return {beta:1,velocity:speedOfLight,gamma:null,energy,momentum:energy,frequency};
}
function convertEnergy(value       ,from       ,to       ){
 const factors={eV:joulesPerEV,keV:1e3*joulesPerEV,MeV:1e6*joulesPerEV,GeV:1e9*joulesPerEV,TeV:1e12*joulesPerEV,J:1,kJ:1e3,MJ:1e6,GJ:1e9,mJ:1e-3,'μJ':1e-6,nJ:1e-9};
 if(!Object.hasOwn(factors,from)||!Object.hasOwn(factors,to))throw Error('未対応のエネルギー単位です。');
 finite([value]);const result=value*(factors[from]/factors[to]);finite([result]);
 if(value!==0&&result===0)throw Error('計算可能な数値範囲を下回っています。');return result;
}
function convertWave(value       ,kind            ,unit       ,target            ,outUnit       ){
 if(!Object.hasOwn(waveScales,kind)||!Object.hasOwn(waveScales,target)||!Object.hasOwn(waveScales[kind],unit)||!Object.hasOwn(waveScales[target],outUnit))throw Error('未対応の波動の単位です。');
 if(!(value>0)||!Number.isFinite(value))throw Error('正の値と単位を確認してください。');
 const inputScale=waveScales[kind][unit],outputScale=waveScales[target][outUnit];
 const a=value*inputScale;
 const frequency=kind==='f'?a:kind==='w'?a/(2*Math.PI):speedOfLight/a;
 let result=kind===target?value*(inputScale/outputScale):(target==='f'?frequency:target==='w'?frequency*2*Math.PI:speedOfLight/frequency)/outputScale;
 if(!(result>0)||!Number.isFinite(result)){
  const logA=Math.log(value)+Math.log(inputScale),logF=kind==='f'?logA:kind==='w'?logA-Math.log(2*Math.PI):Math.log(speedOfLight)-logA;
  const logOut=target==='f'?logF:target==='w'?logF+Math.log(2*Math.PI):Math.log(speedOfLight)-logF;
  result=Math.exp(logOut-Math.log(outputScale));
 }
 if(!(result>0)||!Number.isFinite(result))throw Error('計算可能な数値範囲を超えています。');return result;
}

window.iDeskPhysics={speedOfLight,joulesPerEV,planckMeVSeconds,waveScales,massiveParticle,masslessParticle,convertEnergy,convertWave};
})();
