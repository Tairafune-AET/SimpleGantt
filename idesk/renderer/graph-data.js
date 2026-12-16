// Generated from core/graph-data.ts
(function(){"use strict";

function parseAsciiData(s        ){
 if(s.length>8*1024*1024)throw Error('データは8 MiB以内にしてください。');
 s=s.replace(/^\uFEFF/,'');if(/[^\x09\x0a\x0d\x20-\x7e]/.test(s))throw Error('ASCII文字のみのテキストファイルを選択してください。');
 const rows=[];let header=false,cols=0,headerColumns=0;
 const isNumber=x=>/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[EeDd][-+]?\d+)?$/.test(x);
 for(const [i,row] of s.split(/\r\n?|\n/).entries()){
  const v=row.split('#',1)[0].trim();if(!v)continue;
  const parts=v.includes(',')?v.split(',').map(x=>x.trim()):v.split(/\s+/);
  if(!header&&!rows.length&&(parts.length===2||parts.length===3)&&parts.every(x=>/^[A-Za-z][A-Za-z0-9_ .()[\]/-]*$/.test(x))){header=true;headerColumns=parts.length;continue}
  if(headerColumns&&parts.length!==headerColumns)throw Error((i+1)+'行目：ヘッダーとデータの列数が一致しません。');
  if(!cols)cols=parts.length;
  if(![2,3].includes(cols)||parts.length!==cols||parts.some(x=>!isNumber(x)))throw Error((i+1)+'行目：他の行と同じ数値列を指定してください（2列または3列）。');
  const a=parts.map(x=>Number(x.replace(/[Dd]/,'e')));if(!a.every(Number.isFinite))throw Error((i+1)+'行目：数値が計算範囲外。');
  rows.push(a);if(rows.length>15000)throw Error('読み込める数値データは15,000行までです。');
 }
 if(rows.length<2)throw Error('数値データは2行以上必要です。');
 return rows;
}
function projectComplex(re        ,im        ,k                              ){
 const m=Math.hypot(re,im),values={Mag:m,Phase:Math.atan2(im,re)*180/Math.PI,Re:re,Im:im,dB:20*Math.log10(m)};
 if(!Object.hasOwn(values,k))throw Error('未対応の複素表示です。');return values[k];
}

window.iDeskGraphData={parseAsciiData,projectComplex};
})();
