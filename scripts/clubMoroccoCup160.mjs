import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({cacheDir:'node_modules/.vite-mar160-qa',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {moroccoCup160,moroccoCup160Clubs,moroccoCup160Entries}=await server.ssrLoadModule('/src/engine/club/moroccoCup160.ts')
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const code='MAR.Cup'
 const pack=(start)=>({competition:code,season:'2024-25',title:'Coupe du Trône',start,releaseReady:false,status:'generated',source:'simulation',tier:null,rules:{},clubs:moroccoCup160Clubs(start),results:[],estimates:{},details:[]})
 const run=(start,date,year,packet,cs=[])=>{
  const p=pack(start),options={domesticVersion:7,reserve:cs,regulations:{...(packet?{[code+'/2025-26']:{registryField:packet}}:{})}}
  const packs=[p,...['MAR.1','MAR.2'].map(c=>expansionPack(start,c)).filter(Boolean)]
  const c=new Calendar({start,date,seed:73,packs,options,settings:{[code]:'background'},played:[],edits:{}})
  const e=moroccoCup160(c,p,year,new Map())
  return {e,c}
 }
 for(const start of ['2026-01-01','2026-07-01']){
  const january=start==='2026-01-01',year=january?2025:2026
  assert(moroccoCup160Entries(start).some(e=>e.competition===code&&e.season==='2024-25'))
  const {e,c}=run(start,start,year)
  const archive=c.editions[0]
  assert.equal(archive.season,'2023-24')
  assert.equal(archive.champion,'78bd7c3e669a23f6aa95')
  assert.equal(archive.fixtures.length,31)
  assert(archive.fixtures.every(f=>f.source==='historical'&&f.date<start))
  assert(settledCup(archive,start,32))
  assert.equal(e.season,'2024-25')
  assert.equal(e.calendarEnd,(year+1)+'-07-01')
  if(january){
   assert(e.deferred&&!e.fixtures.length)
   assert(!Object.hasOwn(pack(start).clubs,'73e0eb09a41d9ae9c3ac'),'2026 draw-only identity must not leak into Jan archive')
  }else{
   assert(!e.deferred&&!e.complete)
   assert.equal(Object.keys(e.clubs).length,32)
   assert.equal(e.fixtures.filter(f=>f.source==='historical').length,15)
   const pending=e.fixtures.filter(f=>!f.score)
   assert.equal(pending.length,8)
   const far=pending.find(f=>f.stage==='R32')
   assert(far.home==='051f5fedc2fb41dde8df'&&far.away==='509b56f6abb8d8f98cb5'&&far.publishedPairing&&!far.publishedDate)
   assert(pending.filter(f=>f.stage==='R16').every(f=>f.publishedPairing&&!f.publishedDate))
   assert.equal(e.fixtures.find(f=>f.tie==='R16.17')?.home,'7a8182c2c1a055857e78')
   assert.equal(e.fixtures.find(f=>f.tie==='R16.17')?.away,'3a11e320ce47457c87ba')
   const rolled=run(start,'2027-01-01',year).e
   assert(rolled.complete&&settledCup(rolled,'2027-01-01',32))
   assert.equal(rolled.fixtures.length,31)
   assert.deepEqual(rolled.fixtures.slice(0,6),e.fixtures.slice(0,6))
   assert.deepEqual(rolled.fixtures.filter(f=>f.source==='historical'),e.fixtures.filter(f=>f.source==='historical'))
   const last=run(start,'2027-01-01',year).e
   assert.deepEqual(last,rolled)
   assert(run(start,'2027-07-01',2027).e.deferred)
  }
  console.log('PASS',start,'Morocco cup archive, cutoff, delayed edition and draw progression')
 }
 // Future declared-field tests use structural identities only; not part of
 // the real competition pack or any historical dataset.
 const start='2026-07-01'
 const cs=Array.from({length:32},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA only '+i,association:'MAR',elo:null}))
 const groups=[cs.slice(0,16).map(c=>c.id),cs.slice(16).map(c=>c.id)]
 const packet={source:'QA only',knownBy:start,groups}
 const next=run(start,'2028-07-01',2027,packet,cs).e
 assert(settledCup(next,'2028-07-01',32)&&next.season==='2025-26')
 for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,groups:[groups[0],groups[1].slice(1)]},{...packet,groups:[groups[0],[groups[0][0],...groups[1].slice(1)]]}]){
  const held=run(start,'2028-07-01',2027,bad,cs).e
  assert(held.deferred&&!held.fixtures.length)
 }
 console.log('PASS complete declared prospective field and invalid-packet holds')
 // Runtime integration: generated catalogue, selection, loaded packs, engine
 // commands and save validation. July needs no domestic league registration.
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,current,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  assert(generatedEntries(start,true).some(e=>e.competition===code))
  assert(!generatedEntries(start,false).some(e=>e.competition===code))
  const settings=resolveSelection({[code]:'background'},start)
  if(start==='2026-07-01')assert(!settings['MAR.1']&&!settings['MAR.2'],'cup-only selection must not introduce absent July leagues')
  const packs=await db.load(start,settings)
  const initial=create(packs,73,settings,opts)
  const cup=current(initial,code)
  assert.equal(cup.season,'2024-25')
  assert.equal(initial.editions.find(e=>e.competition===code&&e.season==='2023-24').fixtures.length,31)
  if(start==='2026-01-01')assert(cup.deferred&&!cup.fixtures.length)
  else{
   assert(cup.fixtures.filter(f=>f.source==='historical').length===15)
   const next=apply(initial,{type:'advance',through:'2027-01-01'})
   assert(current(next,code).complete&&settledCup(current(next,code),'2027-01-01',32))
   const rolled=apply(next,{type:'advanceSeason',competition:code,season:'2024-25'})
   assert(current(rolled,code).season==='2025-26'&&current(rolled,code).deferred)
   clubEngine.validate(JSON.parse(JSON.stringify(rolled)),rolled.start,rolled.settings)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(initial)),initial.start,initial.settings)
  console.log('PASS',start,'Morocco generated catalogue, selection, engine and save validation')
 }
}finally{globalThis.fetch=original;await server.close()}
