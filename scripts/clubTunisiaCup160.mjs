import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
const cacheDir=await mkdtemp(join(tmpdir(),'tun-cup-vite-'))
const server=await createServer({cacheDir,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {tunisiaCup160,tunisiaCup160Clubs}=await server.ssrLoadModule('/src/engine/club/tunisiaCup160.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const leagueCodes=['TUN.1','TUN.2.a','TUN.2.b','TUN.3.1','TUN.3.2','TUN.3.3','TUN.3.4']
 const code='TUN.Cup'
 const pack=(start,label,clubs)=>({start,competition:code,season:label,title:'Tunisian Cup',tier:null,clubs,results:[],status:'generated',releaseReady:false,source:'QA'})
 const build=(start,date,year,options={})=>{
  const leagues=leagueCodes.map(c=>expansionPack(start,c)).filter(Boolean)
  const clubs=tunisiaCup160Clubs(start),p=pack(start,year+'-'+String(year+1).slice(-2),clubs)
  const settings=Object.fromEntries([p,...leagues].map(x=>[x.competition,'background']))
  const cal=new Calendar({start,date,seed:77,packs:[p,...leagues],options:{domesticVersion:7,...options},settings,played:[],edits:{}})
  const current=new Map(leagues.map(p=>[p.competition,{clubs:p.clubs}]))
  const result=tunisiaCup160(cal,p,year,current)
  return {cal,result,clubs}
 }
 const jan=build('2026-01-01','2026-01-01',2025)
 assert(!jan.result.complete&&!jan.result.deferred)
 assert.equal(Object.keys(jan.result.clubs).length,113)
 assert.equal(jan.result.fixtures.length,48)
 assert.equal(jan.result.fixtures.filter(f=>f.stage==='Preliminary 1 – Ligue II').length,13)
 assert.equal(jan.result.fixtures.filter(f=>f.stage==='Preliminary 1 – amateur').length,35)
 assert(jan.result.fixtures.every(f=>f.publishedPairing&&!f.publishedDate&&f.date>='2026-01-01'&&!f.score))
 const completed=build('2026-01-01','2026-06-30',2025)
 assert(settledCup(completed.result,'2026-07-01',113))
 assert.equal(completed.result.fixtures.filter(f=>f.stage==='Preliminary 2 – amateur').length,17)
 assert.equal(completed.result.fixtures.filter(f=>f.stage==='Final preliminary').length,16)
 assert.equal(completed.result.fixtures.filter(f=>f.stage==='R32').length,16)
 assert.equal(completed.result.fixtures.length,112)
 assert.deepEqual(completed.result,build('2026-01-01','2026-06-30',2025).result)
 const july=build('2026-07-01','2026-07-01',2026)
 assert(july.result.deferred&&july.result.fixtures.length===0)
 const archive=july.cal.editions.find(e=>e.season==='2025-26')
 assert.equal(archive.fixtures.length,31)
 assert(settledCup(archive,'2026-07-01',32))
 assert(archive.fixtures.every(f=>f.source==='historical'&&f.date<'2026-07-01'))
 assert.equal(archive.champion,'500532becce9d0aaf3f8')
 assert.equal(archive.fixtures.find(f=>f.home==='3b16bf7599d8cffcea7e').date,'2026-03-22')
 assert(Object.keys(july.clubs).length<Object.keys(jan.clubs).length)
 // Structural test-only identities, not runtime entrants or evidence.
 const start='2026-07-01',year=2027,label='2027-28',p=pack(start,label,{})
 const cs=Array.from({length:115},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA only '+i,association:'TUN',elo:null}))
 const ids=cs.map(c=>c.id)
 const current=new Map([['TUN.1',cs.slice(0,16)],['TUN.2.a',cs.slice(16,30)],['TUN.2.b',cs.slice(30,44)]].map(([key,clubs])=>[key,{clubs:Object.fromEntries(clubs.map(c=>[c.id,c]))}]))
 const packet={source:'QA structural fixture, not evidence',knownBy:start,groups:[ids.slice(16,44),ids.slice(44)]}
 const run=packet=>tunisiaCup160(new Calendar({start,date:'2028-06-30',seed:61,packs:[p],options:{domesticVersion:7,reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}}),p,year,current)
 const future=run(packet)
 assert(settledCup(future,'2028-07-01',115))
 assert.equal(future.fixtures.filter(f=>f.stage==='Preliminary 2 – amateur').length,18)
 for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,knownBy:'2026-02-30'},{...packet,groups:[packet.groups[0].slice(1),packet.groups[1]]},{...packet,groups:[packet.groups[1].slice(0,28),packet.groups[1]]}]){
  const blocked=run(bad);assert(blocked.deferred&&!blocked.fixtures.length)
 }
 console.log('PASS TUN.Cup January published draw and rollover; July 32-club archive; future qualifier validation and deterministic replay')
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 const find=(s,label)=>s.editions.find(e=>e.competition===code&&e.season===label)
 for(const start of ['2026-01-01','2026-07-01']){
  assert(generatedEntries(start,true).some(e=>e.competition===code))
  assert(!generatedEntries(start,false).some(e=>e.competition===code))
  const settings=resolveSelection({[code]:'background'},start)
  const packs=await db.load(start,settings)
  assert(packs.some(p=>p.competition==='TUN.1'))
  const p=packs.find(p=>p.competition===code);assert(p)
  assert.deepEqual(p.clubs,tunisiaCup160Clubs(start))
  assert(p.results.length===0)
  const initial=create(packs,77,settings,opts)
  if(start==='2026-01-01'){
   assert(leagueCodes.every(c=>packs.some(p=>p.competition===c)))
   const opening=find(initial,'2025-26');assert(opening&&!opening.deferred)
   assert.equal(Object.keys(opening.clubs).length,113)
   assert.equal(opening.fixtures.length,48)
   assert(opening.fixtures.every(f=>f.publishedPairing&&!f.publishedDate&&f.date>=start&&!f.score&&f.source!=='historical'))
   const end=apply(initial,{type:'advance',through:'2026-06-30'})
   assert(settledCup(find(end,'2025-26'),'2026-07-01',113))
   assert(find(end,'2025-26').fixtures.every(f=>f.source!=='historical'))
   clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
   const next=apply(end,{type:'advance',through:'2026-08-01'})
   assert(find(next,'2026-27').deferred)
   assert.deepEqual(find(next,'2025-26').fixtures,find(end,'2025-26').fixtures)
  }else{
   const previous=find(initial,'2025-26'),active=find(initial,'2026-27')
   assert(settledCup(previous,start,32)&&active.deferred)
   assert(previous.fixtures.every(f=>f.source==='historical'&&f.date<start))
   assert(previous.champion==='500532becce9d0aaf3f8')
   const next=apply(initial,{type:'advance',through:'2027-08-01'})
   assert(find(next,'2027-28').deferred)
   assert.deepEqual(find(next,'2025-26').fixtures,previous.fixtures)
   clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
  }
  console.log('PASS',start,'TUN.Cup actual registry, selection, create, advance, cutoff and save validation')
 }
} finally {globalThis.fetch=original;await server.close();await rm(cacheDir,{recursive:true,force:true})}
