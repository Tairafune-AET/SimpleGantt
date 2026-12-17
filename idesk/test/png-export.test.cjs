'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {pngBytes,pngName,writePng,createPngExporter}=require('../desktop/png-export.cjs');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0xQAAAAASUVORK5CYII=','base64');
test('PNG validation rejects foreign formats, oversized dimensions and unbounded IPC payloads',()=>{
 assert.equal(pngBytes(png).width,1);
 for(const value of [null,[],Array.from(png),Buffer.from('<svg/>'),new Uint8Array(32*1024*1024+1)])assert.throws(()=>pngBytes(value));
 for(const [width,height] of [[0,1],[16385,1],[16384,16384]]){const bytes=Buffer.from(png);bytes.writeUInt32BE(width,16);bytes.writeUInt32BE(height,20);assert.throws(()=>pngBytes(bytes));}
});
test('suggested names are flat PNG names with Japanese preserved',()=>{
 assert.equal(pngName('研究 計画.PNG'),'研究 計画.png');assert.equal(pngName('CON'),'Gantt.png');
 assert.equal(pngName('../../x.svg'),'.._.._x.svg.png');assert.ok(!pngName('a\\b/c:?.png').includes('/'));
});
test('chooser cancellation does not write, invalid decodes do not open a dialog, and errors unlock retry',async()=>{
 let prompts=0,writes=0,mode='cancel';
 const save=createPngExporter({decode:()=>({width:1,height:1}),choose:async()=>{prompts++;return mode==='cancel'?{canceled:true}:{filePath:'/test.png'};},write:async()=>{writes++;if(mode==='fail')throw Error('disk');}});
 assert.equal(await save(png,'研究.png'),null);assert.equal(writes,0);
 mode='fail';await assert.rejects(save(png,'x'),/disk/);mode='ok';await save(png,'x');assert.equal(writes,2);
 const invalid=createPngExporter({decode:()=>null,choose:()=>{prompts++;}});await assert.rejects(invalid(png,'x'));assert.equal(prompts,3);
});
test('one pending chooser prevents duplicate writes',async()=>{
 let release;const save=createPngExporter({decode:()=>({width:1,height:1}),choose:()=>new Promise(r=>{release=r;})});
 const pending=save(png,'x');await assert.rejects(save(png,'y'),/保存処理中/);release({canceled:true});await pending;
});
test('PNG writes replace atomically and a rename failure preserves the previous file',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'idesk-png-test-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'研究 chart.png');await fs.writeFile(file,'previous');
 await assert.rejects(writePng(file,png,{...fs,rename:async()=>{throw Error('locked');}}),/locked/);
 assert.equal(await fs.readFile(file,'utf8'),'previous');assert.deepEqual(await fs.readdir(dir),['研究 chart.png']);
 await writePng(file,png);assert.deepEqual(await fs.readFile(file),png);assert.deepEqual(await fs.readdir(dir),['研究 chart.png']);
});
