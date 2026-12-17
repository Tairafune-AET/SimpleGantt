'use strict';
// Explicit, one-shot copy. Never called automatically by the application.
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {decodeGantt}=require('../desktop/gantt-model.cjs');
const {createGanttStorage}=require('../desktop/gantt-storage.cjs');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const content=data=>({...data,revision:0,workspace:{...data.workspace,updatedAt:''}});
async function main(){
  const [sourceArg,destinationArg]=process.argv.slice(2);
  if(!sourceArg||!destinationArg)throw Error('source JSON and destination data directory are required');
  const source=path.resolve(sourceArg),destination=path.resolve(destinationArg),target=path.join(destination,'gantt.json');
  if(source.toLowerCase()===target.toLowerCase())throw Error('Source and destination must differ');
  const original=await fs.readFile(source),data=decodeGantt(original.toString('utf8'));
  const previous=await fs.readFile(target),previousData=decodeGantt(previous.toString('utf8'));
  const storage=createGanttStorage(destination);
  const staged=await storage.prepare(original.toString('utf8'),path.basename(source));
  assert.deepEqual(content(decodeGantt(await fs.readFile(path.join(destination,'imports',staged.token+'.json'),'utf8'))),content(data));
  assert.equal(hash(await fs.readFile(source)),hash(original),'Source changed during staging');
  assert.equal(hash(await fs.readFile(target)),hash(previous),'Destination changed during staging');
  const saved=await storage.commit(staged.token);
  const restored=decodeGantt(await fs.readFile(target,'utf8'));
  assert.deepEqual(content(restored),content(data),'Imported contents differ');
  assert.equal(hash(await fs.readFile(source)),hash(original),'Source changed');
  const backups=await fs.readdir(path.join(destination,'backups'));
  let backup;
  for(const name of backups){
    const file=path.join(destination,'backups',name);
    if(name.endsWith('.json')){
      const candidate=decodeGantt(await fs.readFile(file,'utf8'));
      if(JSON.stringify(candidate)===JSON.stringify(previousData))backup=file;
    }
  }
  assert.ok(backup,'Previous workspace backup was not found');
  console.log(JSON.stringify({workspace:restored.workspace.name,themes:restored.themes.length,tasks:restored.tasks.length,
    revision:saved.revision,sourceUnchanged:true,contentVerified:true,sourceSha256:hash(original),backup},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
