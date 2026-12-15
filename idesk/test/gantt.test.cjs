'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {initialGantt,decodeGantt,parseGantt}=require('../core/gantt-model.ts');
const {createGanttStorage}=require('../desktop/gantt-storage.cjs');
const json=data=>JSON.stringify(data);
const fixture=()=>({...initialGantt(),workspace:{name:'研究計画',createdAt:'2026-12-15',updatedAt:'2026-12-15'},
  themes:[{id:'th1',name:'テーマ1',color:'c4',order:0,collapsed:false}],
  tasks:[{id:'t1',themeId:'th1',name:'解析',kind:'task',start:'2028-02-29',end:'2028-03-02',status:'doing',order:0,notes:'日本語'}]});
const temporary=()=>fs.mkdtemp(path.join(os.tmpdir(),'labdesk-gantt-test-'));

test('Gantt schema validates real dates, references, IDs, kinds and future fields',()=>{
  assert.deepEqual(decodeGantt('\uFEFF'+json(fixture())),fixture());
  const mutate=[
    d=>{d.schemaVersion=1;},d=>{d.revision=-1;},d=>{d.tasks[0].start='2027-02-29';},
    d=>{d.tasks[0].start='2028-04-01';},d=>{d.tasks[0].kind='milestone';},
    d=>{d.tasks[0].themeId='absent';},d=>{d.tasks.push({...d.tasks[0]});},
    d=>{d.themes.push({...d.themes[0]});},d=>{d.settings.zoom='year';},
    d=>{d.themes[0].color='red';},d=>{d.tasks[0].futureField=1;},
  ];
  for(const change of mutate){const data=fixture();change(data);assert.throws(()=>parseGantt(data));}
  assert.throws(()=>decodeGantt(' '.repeat(8*1024*1024+1)),/8 MiB/);
});

test('Gantt persists across storage instances and serializes competing saves',async()=>{
  const directory=await temporary(),store=createGanttStorage(directory);
  const initial=await store.read();assert.equal(initial.workspace.name,'Workspace1');
  const incoming={...fixture(),revision:initial.revision+1};
  const results=await Promise.allSettled([store.write(json(incoming),initial.revision),store.write(json(incoming),initial.revision)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.match(results.find(r=>r.status==='rejected').reason.message,/CONFLICT/);
  assert.equal((await createGanttStorage(directory).read()).tasks[0].name,'解析');
  const backups=await fs.readdir(path.join(directory,'backups'));
  assert.equal(backups.length,1);
  assert.deepEqual(decodeGantt(await fs.readFile(path.join(directory,'backups',backups[0]),'utf8')),initial);
});

test('Gantt import validates, copies, restores and confirms without changing the source',async()=>{
  const directory=await temporary(),store=createGanttStorage(path.join(directory,'Lab Desk'));
  const source=path.join(directory,'元 Gantt.json'),text=json(fixture());
  await fs.writeFile(source,text);
  const before=await store.read();
  const candidate=await store.prepare(await fs.readFile(source,'utf8'),'元 Gantt.json');
  assert.equal(candidate.tasks,1);assert.deepEqual(await store.read(),before);
  await store.commit(candidate.token);
  assert.equal(await fs.readFile(source,'utf8'),text);
  assert.equal((await store.read()).workspace.name,'研究計画');
  assert.equal((await store.read()).revision,before.revision+1);
  assert.equal((await fs.readdir(path.join(directory,'Lab Desk','backups'))).length,1);
});

test('cancel, stale revision, expired token and changed staged copy do not replace data',async()=>{
  const directory=await temporary();let clock=Date.now();
  const store=createGanttStorage(directory,{now:()=>clock});
  const before=await store.read();
  let prepared=await store.prepare(json(fixture()),'cancel');store.cancel(prepared.token);
  await assert.rejects(store.commit(prepared.token),/期限切れ/);
  prepared=await store.prepare(json(fixture()),'stale');
  await store.write(json({...before,revision:2}),1);
  await assert.rejects(store.commit(prepared.token),/CONFLICT/);
  prepared=await store.prepare(json(fixture()),'expired');clock+=600001;
  await assert.rejects(store.commit(prepared.token),/期限切れ/);
  prepared=await store.prepare(json(fixture()),'tampered');
  await fs.writeFile(path.join(directory,'imports',prepared.token+'.json'),json({...fixture(),tasks:[]}));
  await assert.rejects(store.commit(prepared.token),/変更されました/);
  assert.deepEqual((await store.read()).tasks,[]);
  await assert.rejects(store.prepare('{bad','invalid'));
  assert.equal((await store.read()).revision,2);
});

test('rename failures leave the current data intact and transient Windows failures retry',async()=>{
  const directory=await temporary(),normal=createGanttStorage(directory);
  const before=await normal.read();let attempts=0;
  const broken=createGanttStorage(directory,{rename:async()=>{throw Object.assign(Error('locked'),{code:'EIO'});}});
  await assert.rejects(broken.write(json({...fixture(),revision:2}),1),/locked/);
  assert.deepEqual(await normal.read(),before);
  assert.equal((await fs.readdir(directory)).some(n=>n.endsWith('.tmp')),false);
  const recovering=createGanttStorage(directory,{sleep:async()=>{},rename:async(from,to)=>{
    if(attempts++<2)throw Object.assign(Error('busy'),{code:'EBUSY'});await fs.rename(from,to);
  }});
  await recovering.write(json({...fixture(),revision:2}),1);
  assert.equal(attempts,3);assert.equal((await normal.read()).tasks.length,1);
});

test('corrupt existing data is never silently reset or replaced by an import',async()=>{
  const directory=await temporary();await fs.writeFile(path.join(directory,'gantt.json'),'{broken');
  const store=createGanttStorage(directory);
  await assert.rejects(store.read());await assert.rejects(store.prepare(json(fixture()),'data'));
  assert.equal(await fs.readFile(path.join(directory,'gantt.json'),'utf8'),'{broken');
});

test('automatic backups run at ten-minute intervals and retain fifty snapshots',async()=>{
  const directory=await temporary();let clock=Date.now();
  const store=createGanttStorage(directory,{now:()=>clock});
  await store.read();
  for(let i=0;i<52;i++){
    const current=await store.read();
    await store.write(json({...current,revision:current.revision+1}),current.revision);
    if(i>0)clock+=600001;
  }
  const names=(await fs.readdir(path.join(directory,'backups'))).sort();
  assert.equal(names.length,50);
  assert.equal(decodeGantt(await fs.readFile(path.join(directory,'backups',names[0]),'utf8')).revision,3);
});

test('a compact input that exceeds the limit when formatted cannot break the saved file',async()=>{
  const directory=await temporary(),store=createGanttStorage(directory);
  const before=await store.read(),data=fixture();data.revision=2;data.tasks[0].notes='';
  data.tasks[0].notes='a'.repeat(8*1024*1024-Buffer.byteLength(json(data))-10);
  await assert.rejects(store.write(json(data),1),/整形後/);
  assert.deepEqual(await store.read(),before);
});
