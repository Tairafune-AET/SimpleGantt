// Generated from core/calculator-units.ts
(function(){"use strict";

/** CODATA 2022 / SI defining constants; eV is exactly 1.602176634e-19 J. */
function calculatorConstants(energy          ) {
  const q=1.602176634e-19,h=6.62607015e-34;
  const ev=energy==='eV';
  return [
    {id:'kB',symbol:'kB',tex:'k_B',description:'Boltzmann定数',value:1.380649e-23/(ev?q:1),unit:energy+'/K',texUnit:energy+'/K',exact:true},
    {id:'c',symbol:'c',tex:'c',description:'真空中の光速',value:299792458,unit:'m/s',texUnit:'m/s',exact:true},
    {id:'epsilon_0',symbol:'ε₀',tex:'\\epsilon_0',description:'真空の誘電率',value:8.8541878188e-12*(ev?q:1),unit:ev?'C²/(eV·m)':'F/m',texUnit:ev?'C^2/(eV\\,m)':'F/m',exact:false},
    {id:'mu_0',symbol:'μ₀',tex:'\\mu_0',description:'真空の透磁率',value:1.25663706127e-6/(ev?q:1),unit:ev?'eV·s²/(C²·m)':'H/m',texUnit:ev?'eV\\,s^2/(C^2\\,m)':'H/m',exact:false},
    {id:'h',symbol:'h',tex:'h',description:'Planck定数',value:h/(ev?q:1),unit:energy+'·s',texUnit:energy+'\\,s',exact:true},
    {id:'hbar',symbol:'ℏ',tex:'\\hbar',description:'換算Planck定数',value:h/(2*Math.PI)/(ev?q:1),unit:energy+'·s',texUnit:energy+'\\,s',exact:true},
    {id:'q_e',symbol:'q_e',tex:'q_e',description:'電気素量',value:q,unit:'C',texUnit:'C',exact:true},
    {id:'m_e',symbol:'mₑ',tex:'m_e',description:ev?'電子の静止エネルギー mₑc²':'電子質量',value:ev?0.51099895069:9.1093837139e-31,unit:ev?'MeV':'kg',texUnit:ev?'MeV':'kg',exact:false},
  ];
}

function convertTemperature(value        , from         , to         ) {
  if(!Number.isFinite(value))throw Error('温度には有限の数値が必要です。');
  const kelvin=from==='C'?value+273.15:value;
  if(kelvin < -1e-10)throw Error('絶対零度より低い温度には変換できません。');
  if(from===to)return value;
  return to==='K'?Math.max(0,kelvin):Math.max(0,kelvin)-273.15;
}

window.iDeskCalculatorUnits={constants:calculatorConstants,convertTemperature};
})();
