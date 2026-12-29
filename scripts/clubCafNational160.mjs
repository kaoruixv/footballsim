import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 const cup=(s,c,label)=>s.editions.find(e=>e.competition===c&&e.season===label)
 for(const start of ['2026-01-01','2026-07-01']){
  for(const code of ['RSA.Cup','NGA.Cup']){
   assert(generatedEntries(start,true).some(e=>e.competition===code))
   assert(!generatedEntries(start,false).some(e=>e.competition===code))
  }
  const settings=resolveSelection({'RSA.Cup':'background','RSA.2':'background','NGA.Cup':'background'},start)
  const packs=await db.load(start,settings)
  const initial=create(packs,73,settings,opts)
  const ngArchive=cup(initial,'NGA.Cup','2025')
  assert(ngArchive?.complete&&ngArchive.fixtures.length===29&&Object.keys(ngArchive.clubs).length===32)
  assert(ngArchive.fixtures.every(f=>f.source==='historical'&&f.date<start))
  if(start==='2026-01-01'){
   const ng=cup(initial,'NGA.Cup','2026'),rs=cup(initial,'RSA.Cup','2025-26')
   assert(ng?.deferred&&!ng.fixtures.length)
   assert(rs?.deferred&&rs.fixtures.length===8&&rs.fixtures.every(f=>f.source==='historical'&&f.date<start))
   const rsaArchive=cup(initial,'RSA.Cup','2024-25')
   assert(rsaArchive.complete&&rsaArchive.fixtures.length===30&&Object.keys(rsaArchive.clubs).length===32)
   assert(rsaArchive.fixtures.every(f=>f.source==='historical'&&f.date<start))
  }else{
   const archive=cup(initial,'RSA.Cup','2025-26')
   assert(archive.complete&&archive.champion==='92e3a20df12ec3bc1d43')
   assert.equal(archive.fixtures.length,31)
   assert.equal(Object.keys(archive.clubs).length,32)
   assert(archive.fixtures.every(f=>f.source==='historical'&&f.date<start))
   assert(settledCup(archive,start,32),'complete archived main bracket must be settled')
   const nigeria=cup(initial,'NGA.Cup','2026')
   assert.equal(nigeria.fixtures.length,31)
   assert.equal(Object.keys(nigeria.clubs).length,32)
   assert.equal(nigeria.fixtures.filter(f=>f.source==='historical').length,30)
   assert.equal(nigeria.fixtures.filter(f=>!f.counts).length,1)
   const award=nigeria.fixtures.find(f=>!f.counts)
   assert(award.stage==='R32'&&award.score.hg===0&&award.score.ag===3&&award.winner===award.away)
   const f=nigeria.fixtures.at(-1)
   assert(f.publishedPairing&&f.publishedDate&&f.date==='2026-07-11'&&!f.score)
   assert.equal(f.home,'3b1b7751fbe4d0bbf67c')
   assert.equal(f.away,'8f5a43ca9b6c08ebe264')
   assert(cup(initial,'RSA.Cup','2026-27').deferred)
   const next=apply(initial,{type:'advance',through:'2026-07-12'})
   const result=cup(next,'NGA.Cup','2026')
   assert(result.complete&&result.champion&&result.fixtures.at(-1).source==='simulated')
   assert.deepEqual(result.fixtures.slice(0,30),nigeria.fixtures.slice(0,30))
   assert(!settledCup(result,'2027-01-01',64),'truncated historical field must not masquerade as full national qualification')
   clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
   const end=apply(next,{type:'advance',through:'2027-08-01'})
   assert(cup(end,'NGA.Cup','2027').deferred)
   assert(cup(end,'RSA.Cup','2027-28').deferred)
   assert.deepEqual(cup(end,'NGA.Cup','2026').fixtures,result.fixtures)
  }
  console.log('PASS',start,'CAF national registry, cutoff archive, qualification boundary and replay')
 }
 // Structural tests only: synthetic identities are never persisted or distributed.
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {cafNational160}=await server.ssrLoadModule('/src/engine/club/cafNational160.ts')
 for(const [host,total,year,label] of [['NGA',64,2027,'2027'],['RSA',40,2027,'2027-28']]){
  const start='2026-07-01',code=host+'.Cup'
  const cs=Array.from({length:total},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA only '+i,association:host,elo:null,estimate:1450}))
  const ids=cs.map(c=>c.id),ng=host==='NGA'
  const groups=ng?[ids]:[ids.slice(0,16),ids.slice(16,24),ids.slice(32)]
  const current=new Map(ng?[]:[[host+'.1',{clubs:Object.fromEntries(cs.slice(0,16).map(c=>[c.id,c]))}],[host+'.2',{clubs:Object.fromEntries(cs.slice(16,32).map(c=>[c.id,c]))}]])
  const p={competition:code,season:label,title:code,start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
  const run=(packet)=>cafNational160(new Calendar({start,date:'2028-06-30',seed:61,packs:[p],options:{domesticVersion:7,reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}}),p,year,current)
  const packet={source:'QA only, not historical evidence',knownBy:start,groups}
  const e=run(packet)
  assert(e.complete&&e.champion)
  assert.equal(e.fixtures.length,ng?63:31)
  for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,knownBy:'2026-02-30'},{...packet,groups:[groups[0].slice(1),...groups.slice(1)]},{...packet,groups:[[groups[0][1],...groups[0].slice(1)],...groups.slice(1)]}]){
   const held=run(bad)
   assert(held.deferred&&!held.fixtures.length)
  }
  if(!ng){
   const held=run({...packet,groups:[groups[0],groups[2],groups[1]]})
   assert(held.deferred&&!held.fixtures.length)
  }
  console.log('PASS',code,'full declared future field and invalid packet rejection')
 }
} finally {globalThis.fetch=original;await server.close()}
