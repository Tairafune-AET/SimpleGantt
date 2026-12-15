'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { decodeGantt, initialGantt, parseGantt } = require('./gantt-model.cjs');

function createGanttStorage(directory, deps = {}) {
  const filePath = path.join(directory,'gantt.json');
  const backupDir = path.join(directory,'backups');
  const now = deps.now || (()=>Date.now());
  const rename = deps.rename || ((from,to)=>fs.rename(from,to));
  const sleep = deps.sleep || (ms=>new Promise(resolve=>setTimeout(resolve,ms)));
  const pending = new Map();
  let queue = Promise.resolve();
  const serial = fn => { const result=queue.then(fn,fn);queue=result.catch(()=>{});return result; };
  const encode = data => {
    const text=JSON.stringify(parseGantt(data),null,2)+'\n';
    if(Buffer.byteLength(text,'utf8')>8*1024*1024)throw Error('整形後のGanttファイルが8 MiBを超えています。');
    return text;
  };
  async function retry(fn) {
    const delays=[50,100,200,400];
    for(let attempt=0;;attempt++)try{return await fn();}catch(error){
      if(!['EPERM','EBUSY','EACCES'].includes(error.code)||attempt===delays.length)throw error;
      await sleep(delays[attempt]);
    }
  }
  async function readFile() {
    try {
      if((await fs.stat(filePath)).size>8*1024*1024)throw Error('Ganttファイルは8 MiB以内にしてください。');
      return decodeGantt(await retry(()=>fs.readFile(filePath,'utf8')));
    } catch(error){ if(error.code==='ENOENT')return null;throw error; }
  }
  async function atomic(data) {
    await fs.mkdir(directory,{recursive:true});
    const temp=path.join(directory,'.gantt-'+randomUUID()+'.tmp');
    try {
      await fs.writeFile(temp,encode(data),{encoding:'utf8',flag:'wx'});
      await retry(()=>rename(temp,filePath));
    } finally { await fs.unlink(temp).catch(error=>{if(error.code!=='ENOENT')throw error;}); }
  }
  async function current() {
    const existing=await readFile();if(existing)return existing;
    const initial=initialGantt(new Date(now()).toISOString());await atomic(initial);return initial;
  }
  async function backup(data, force=false) {
    await fs.mkdir(backupDir,{recursive:true});
    const names=(await fs.readdir(backupDir)).filter(n=>/^gantt-\d{13}-[a-f\d-]+\.json$/.test(n)).sort();
    const latest=names.at(-1);
    if(!force&&latest&&now()-Number(latest.split('-')[1])<600000)return;
    const name='gantt-'+now()+'-'+randomUUID()+'.json';
    await fs.writeFile(path.join(backupDir,name),encode(data),{encoding:'utf8',flag:'wx'});
    names.push(name);names.sort();
    for(const old of names.slice(0,Math.max(0,names.length-50)))await fs.unlink(path.join(backupDir,old));
  }
  return {
    filePath,
    read:()=>serial(current),
    write:(text,expected)=>serial(async()=>{
      const incoming=decodeGantt(text),existing=await current();
      if(!Number.isSafeInteger(expected)||expected!==existing.revision)throw Error('CONFLICT');
      if(incoming.revision!==expected+1)throw Error('不正な保存revisionです。');
      await backup(existing);
      const next={...incoming,workspace:{...incoming.workspace,updatedAt:new Date(now()).toISOString()}};
      await atomic(next);return {revision:next.revision};
    }),
    prepare:(text,label)=>serial(async()=>{
      pending.clear();
      const parsed=decodeGantt(text),existing=await current();
      const token=randomUUID(),stageDir=path.join(directory,'imports');
      await fs.mkdir(stageDir,{recursive:true});
      const staged=path.join(stageDir,token+'.json');
      await fs.writeFile(staged,encode(parsed),{encoding:'utf8',flag:'wx'});
      const restored=decodeGantt(await fs.readFile(staged,'utf8'));
      if(encode(restored)!==encode(parsed))throw Error('コピーの試験復元に失敗しました。');
      pending.set(token,{staged,canonical:encode(restored),revision:existing.revision,expires:now()+600000});
      return {token,label,workspace:restored.workspace.name,themes:restored.themes.length,tasks:restored.tasks.length,
        destination:filePath,previousWorkspace:existing.workspace.name};
    }),
    commit:token=>serial(async()=>{
      const staged=pending.get(token);
      if(!staged||staged.expires<now())throw Error('取込確認が期限切れです。ファイルを選び直してください。');
      pending.delete(token);
      const restored=decodeGantt(await fs.readFile(staged.staged,'utf8'));
      if(encode(restored)!==staged.canonical)throw Error('確認後に取込コピーが変更されました。');
      const existing=await current();
      if(existing.revision!==staged.revision)throw Error('CONFLICT: 確認中に保存内容が変わりました。選び直してください。');
      const next={...restored,revision:existing.revision+1,workspace:{...restored.workspace,updatedAt:new Date(now()).toISOString()}};
      await backup(existing,true);
      await atomic(next);
      return {revision:next.revision};
    }),
    cancel:token=>{pending.delete(token);},
  };
}
module.exports={createGanttStorage};
