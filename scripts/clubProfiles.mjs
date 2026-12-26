import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const base=new URL('../club-data/profiles/',import.meta.url);
const json=async path=>JSON.parse(await readFile(new URL(path,base),'utf8'));
const coverage=await json('coverage.json'),verified=await json('verified-grounds.json');
const records={};
for(const f of await readdir(new URL('records/',base))){
 const shard=await json('records/'+f);
 for(const [id,c] of Object.entries(shard)){
  assert.equal(id,c.id);assert.equal(id.slice(0,2)+'.json',f);assert(!records[id]);records[id]=c;
  assert(!('elo' in c));assert(!('rating' in c));
  for(const g of c.providerGrounds??[]){assert(g.name&&g.source.startsWith('https://www.transfermarkt.com/'));if(g.capacity)assert(g.capacity>0);}
  for(const g of c.grounds??[])assert(verified.venues[g.venue]);
 }
}
assert.equal(Object.keys(records).length,4152);
assert.equal(coverage.providerGroundClubs,Object.values(records).filter(c=>c.providerGrounds?.length).length);
assert.equal(coverage.providerCapacityClubs,Object.values(records).filter(c=>c.providerGrounds?.some(g=>g.capacity)).length);
const pack=async(start,code)=>JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url)));
const ids=new Set();
for(const start of ['2026-01-01','2026-07-01']){
 const core=new URL('../club-data/c0-18/'+start+'/core/',import.meta.url);
 for(const f of await readdir(core)){const p=await pack(start,f.replace('.json',''));for(const id of Object.keys(p.clubs))ids.add(id);}
}
assert.deepEqual([...ids].sort(),Object.keys(records).sort());
const arsenal=records['86a9ae95ecb537448aa5'],spurs=records['7675657a08058bfbef22'];
assert.equal(arsenal.founded,1886);assert(spurs.grounds.some(g=>g.kind==='temporary'));
assert.equal(records['074db183ea3f352bdc58'].grounds[0].venue,records['bfbd1dde8e9b89dbe4e9'].grounds[0].venue);
assert(Object.values(records).some(c=>!c.identitySource&&!c.providerGrounds&&!c.grounds));
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {referenceGround}=await server.ssrLoadModule('/src/club/profiles/data.ts');
 const {clubProfileRecord}=await server.ssrLoadModule('/src/club/profiles/model.ts');
 const {create}=await server.ssrLoadModule('/src/club/saves.ts');
 const {ClubProfile}=await server.ssrLoadModule('/src/club/profiles/ClubProfile.tsx');
 assert.equal(referenceGround({profile:arsenal,venues:verified.venues},'2026-01-01').name,'Emirates Stadium');
 assert.equal(referenceGround({profile:spurs,venues:verified.venues},'2017-12-01'),undefined); // season precision only
 assert.equal(referenceGround({profile:{id:'x',name:'X',association:'ENG',providerGrounds:[{name:'Unknown date'}]},venues:{}},'2026-01-01'),undefined);
 for(const start of ['2026-01-01','2026-07-01']){
   const league=await pack(start,'ENG.1'),europe=await pack(start,'UEFA.cl');
   const id=arsenal.id;
   const t=create('R6 profile QA',start,[league,europe],{'ENG.1':'background','UEFA.cl':'background'},42,'half-year-v6');
   const before=JSON.stringify(t);
   const r=clubProfileRecord(t,id);
   const expected=[league,europe].flatMap(p=>p.results.filter(f=>f.counts&&(f.home===id||f.away===id)));
   assert.equal(r.played.length,expected.length);
   assert.equal(r.current[0]?.competition,'ENG.1');
   assert(r.rows.length>=1);
   assert.equal(JSON.stringify(t),before,'profile read mutated timeline');
   const html=renderToStaticMarkup(React.createElement(ClubProfile,{club:league.clubs[id],scope:{timeline:t,db:{}}}));
   for(const text of ['Current competition','Recent form','Home ground reference','Stadium','UEFA','Squad','Fixtures','History'])assert(html.includes(text));
   assert(!/\bElo\b|rating estimate/.test(html));
 }
 console.log('PASS: 4,152 IDs, shard coverage, provenance, shared/temporary venues, missing data, both cutoffs, cross-competition records, read-only SSR and rating privacy');
}finally{await server.close()}
