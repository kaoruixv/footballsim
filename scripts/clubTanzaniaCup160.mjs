import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
const cacheDir=await mkdtemp(join(tmpdir(),'tan-cup-vite-'))
const server=await createServer({cacheDir,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {tanzaniaCup160,tanzaniaCup160Clubs,tanzaniaCup160Reservations}=await server.ssrLoadModule('/src/engine/club/tanzaniaCup160.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection,view}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,current,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const code='TAN.Cup',db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 const find=(s,label)=>s.editions.find(e=>e.competition===code&&e.season===label)
 for(const start of ['2026-01-01','2026-07-01']){
  assert(generatedEntries(start,true).some(e=>e.competition===code))
  const settings=resolveSelection({[code]:'background'},start),packs=await db.load(start,settings)
  const p=packs.find(p=>p.competition===code);assert(p)
  assert.deepEqual(p.clubs,tanzaniaCup160Clubs(start))
  assert(!p.results.length)
  const initial=create(packs,77,settings,opts)
  if(start==='2026-01-01'){
   const previous=find(initial,'2024-25'),active=find(initial,'2025-26')
   assert(settledCup(previous,start,32)&&active.deferred)
   assert.equal(previous.champion,'ea933b75fce100270efd')
   assert.equal(previous.fixtures.length,31)
   assert(previous.fixtures.every(f=>f.date<start&&f.source==='historical'))
   assert(!active.fixtures.length&&!active.champion)
   assert.deepEqual(tanzaniaCup160Reservations(start,packs),[])
   assert.equal(current(initial,code).season,'2025-26')
   const next=apply(initial,{type:'advanceSeason',competition:code,season:'2025-26'})
   assert(find(next,'2026-27').deferred)
   assert.deepEqual(find(next,'2024-25').fixtures,previous.fixtures)
   clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
  }else{
   const previous=find(initial,'2025-26'),active=find(initial,'2026-27')
   assert.equal(previous.calendarEnd,'2026-07-05')
   assert.equal(Object.keys(previous.clubs).length,16)
   assert.equal(Object.keys(p.clubs).length,16)
   assert.equal(previous.fixtures.length,15)
   assert(!previous.complete&&!previous.champion)
   const history=previous.fixtures.slice(0,-1),final=previous.fixtures.at(-1)
   assert.equal(history.length,14)
   assert(history.every(f=>f.date<start&&f.source==='historical'))
   assert.deepEqual(history.at(-1).score,{hg:3,ag:2,regulation:[2,2]})
   assert.equal(final.date,'2026-07-04')
   assert.equal(final.home,'1ed8d9db7a32c65e5a9e')
   assert.equal(final.away,'25b16d2509fb13131083')
   assert(final.publishedDate&&final.publishedPairing&&final.neutral&&final.source==='scheduled'&&!final.score)
   assert(active.deferred&&!active.fixtures.length&&!active.champion)
   assert.equal(current(initial,code).season,'2025-26')
   assert.equal(view({packs,edits:{},simulation:{version:initial.version,state:initial}},p).season,'2025-26')
   assert.deepEqual(tanzaniaCup160Reservations(start,packs),[{date:final.date,home:final.home,away:final.away}])
   assert.deepEqual(tanzaniaCup160Reservations(start,[]),[])
   const completed=apply(initial,{type:'advanceSeason',competition:code,season:'2025-26'})
   assert.equal(completed.date,'2026-07-05')
   assert.equal(current(completed,code).season,'2026-27')
   assert.equal(view({packs,edits:{},simulation:{version:completed.version,state:completed}},p).season,'2026-27')
   const settled=find(completed,'2025-26')
   assert(settledCup(settled,'2026-07-05',16))
   assert(!settledCup(settled,'2026-07-05',32))
   assert(settled.fixtures.at(-1).source==='simulated')
   assert.deepEqual(settled.fixtures.slice(0,-1),history)
   assert.deepEqual(settled,find(apply(initial,{type:'advance',through:'2026-07-04'}),'2025-26'))
   assert(find(completed,'2026-27').deferred)
   const next=apply(completed,{type:'advance',through:'2027-08-01'})
   assert(find(next,'2027-28').deferred)
   assert.deepEqual(find(next,'2025-26').fixtures,settled.fixtures)
   clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
  }
  console.log('PASS',start,'TAN.Cup actual registry, selection, create, advance, cutoff and save validation')
 }
 // Test-only identities, not runtime entrants or evidence.
 const start='2026-07-01',year=2027,label='2027-28',p={start,competition:code,season:label,title:'Federation Cup',tier:null,clubs:{},results:[],status:'generated'}
 const cs=Array.from({length:34},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA only '+i,association:i===32?'RSA':'TAN',elo:null,...(i===33?{placeholder:true}:{})}))
 const ids=cs.map(c=>c.id)
 const packet={source:'QA only, not evidence',knownBy:start,groups:[ids.slice(0,32)]}
 const run=packet=>tanzaniaCup160(new Calendar({start,date:'2028-07-01',seed:77,packs:[p],settings:{[code]:'background'},options:{domesticVersion:7,reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},played:[],edits:{}}),p,year,new Map())
 assert(settledCup(run(packet),'2028-07-01',32))
 for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,knownBy:'2026-02-30'},{...packet,source:''},{...packet,groups:[ids.slice(1,32)]},{...packet,groups:[[...ids.slice(0,31),ids[0]]]},{...packet,groups:[[...ids.slice(0,31),ids[32]]]},{...packet,groups:[[...ids.slice(0,31),ids[33]]]},{...packet,groups:[[...ids.slice(0,31),'missing']]}]){
   const blocked=run(bad)
   assert(blocked.deferred&&!blocked.fixtures.length)
 }
 console.log('PASS TAN.Cup declared field validation')
} finally {globalThis.fetch=original;await server.close();await rm(cacheDir,{recursive:true,force:true})}
