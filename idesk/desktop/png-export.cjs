'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const MAX_BYTES=32*1024*1024;
function pngBytes(value){
  if(!(value instanceof Uint8Array)||value.byteLength>MAX_BYTES||value.byteLength<45)throw Error('32 MiB以内のPNG画像を指定してください。');
  const bytes=Buffer.from(value);
  if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR')throw Error('PNG画像ではありません。');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if(!width||!height||width>16384||height>16384||width*height>64*1024*1024)throw Error('画像サイズが大きすぎます。期間や対象を絞ってください。');
  return {bytes,width,height};
}
function pngName(value){
  if(typeof value!=='string')return 'Gantt.png';
  const safe=value.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/g,'').replace(/\.png$/i,'').slice(0,160).trim();
  return (!safe||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe)?'Gantt':safe)+'.png';
}
async function writePng(filePath,bytes,io=fs){
  const temporary=path.join(path.dirname(filePath),'.idesk-png-'+randomUUID()+'.tmp');
  try{
    const handle=await io.open(temporary,'wx');
    try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
    await io.rename(temporary,filePath);
  }finally{await io.unlink(temporary).catch(()=>{});}
}
function createPngExporter({choose,decode,write=writePng}){
  let busy=false;
  return async(value,name)=>{
    if(busy)throw Error('画像の保存処理中です。');
    busy=true;
    try{
      const {bytes,width,height}=pngBytes(value);
      const decoded=decode(bytes);
      if(!decoded||decoded.width!==width||decoded.height!==height)throw Error('PNG画像を読み取れません。');
      const selected=await choose(pngName(name));
      if(selected.canceled||!selected.filePath)return null;
      // Only the native chooser provides a path; renderer input is a suggested name.
      if(path.extname(selected.filePath).toLowerCase()!=='.png')throw Error('拡張子を .png にして保存してください。');
      await write(selected.filePath,bytes);
      return null;
    }finally{busy=false;}
  };
}
module.exports={pngBytes,pngName,writePng,createPngExporter};
