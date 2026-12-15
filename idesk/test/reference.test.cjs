'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const r=require('../data/reference.json'),m=require('../core/reference-model.ts');
test('offline reference contains nine unique particles and all 118 ordered elements',()=>{
 assert.deepEqual(m.validateReference(r),{particles:9,elements:118});
 const bad=structuredClone(r);bad.elements[1][0]=1;assert.throws(()=>m.validateReference(bad));
});
test('particle numeric values match pinned upstream edition without reapplying display powers',()=>{
 for(const p of r.catalog){
  const upstream=require('../data/upstream/pdg-2026-'+p.pid+'.json');assert.equal(upstream.edition,'2026');
  for(const prop of [p.m,p.t].filter(Boolean))assert.ok(upstream.summaries.properties.some(x=>(x.pdg_values||[]).some(v=>v.value===prop.value&&v.unit===prop.unit_text)),p.pid);
 }
 const mu=r.catalog.find(p=>p.mcid===13);assert.ok(mu.t.value>2e-6&&mu.t.value<3e-6);assert.match(m.particleValue(mu.t,'t'),/10\^-6/);
 const photon=r.catalog.find(p=>p.mcid===22);assert.equal(m.particleConverterInput(photon).kind,'massless');assert.ok(photon.m.limit_type);
 for(const p of r.catalog.filter(p=>p.mcid!==22))assert.equal(m.particleConverterInput(p).massMeV,p.m.value);
 assert.equal(m.particleConverterInput({mcid:1,m:{value:3,unit_text:'MeV',limit_type:'U'}}),null);
});
test('neutral isotopes, nuclei and approximate molecules retain different semantics',()=>{
 const h=r.elements[0][6];const neutral=m.relatedEntity(1,h.find(x=>x[1]==='2H')),nucleus=m.relatedEntity(1,h.find(x=>x[1]==='d⁺')),molecule=m.relatedEntity(1,h.find(x=>x[1]==='D₂'));
 assert.equal(neutral.neutral,true);assert.equal(neutral.massNumber,2);assert.equal(nucleus.neutral,false);assert.equal(nucleus.massNumber,2);assert.notEqual(neutral.value,nucleus.value);
 assert.equal(molecule.atomicNumber,null);assert.equal(molecule.massNumber,null);assert.equal(molecule.approximate,true);
 for(const e of r.elements)for(const item of e[6])assert.equal(m.relatedEntity(e[0],item).kind,item[0]);
 assert.ok(r.elements.some(e=>e[4]===null));
});
test('branch charts exclude limits and inclusive channels, reject duplicates and never normalize excess totals',()=>{
 assert.equal(m.branchPartition(r.branches.S009,r.pieFractions.S009).reason,'sum');
 for(const id of ['S008','S010','S035']){const q=m.branchPartition(r.branches[id],r.pieFractions[id]);assert.equal(q.available,true);assert.ok(Math.abs(q.total+q.residual-1)<1e-14);}
 const rows=[['p.1','a --> b','.6'],['p.2','a --> X','.7'],['p.3','a --> c','<.8']];
 assert.equal(m.branchPartition(rows,{'p.1':.6,'p.2':.7,'p.3':.8}).total,.6);
 assert.equal(m.branchPartition([rows[0],rows[0]],{'p.1':.6}).reason,'duplicate');
 assert.equal(m.branchPartition(rows,{'unknown':.2}).reason,'unknown');
});
test('downloaded reference snapshots retain their recorded SHA256 hashes',()=>{
 const manifest=require('../data/reference-manifest.json');
 for(const file of manifest.files){const bytes=fs.readFileSync(path.join(__dirname,'..',file.path));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256);}
});
