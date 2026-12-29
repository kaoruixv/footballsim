import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
const cacheDir=await mkdtemp(join(tmpdir(),'caf-july-archives-'))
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
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const {cafJulyArchiveCodes:codes,cafJulyArchiveRule:rule,cafJulyArchiveEntries:entries,cafJulyArchiveClubs:clubs,cafJulyArchive:build}=await server.ssrLoadModule('/src/engine/club/cafJulyArchives160.ts')
 const {egyptCupField}=await server.ssrLoadModule('/src/engine/club/egyptCup.ts')
 const {ghanaCupField,ghanaCupAmateurs}=await server.ssrLoadModule('/src/engine/club/ghanaCup.ts')
 const {algeriaCupField}=await server.ssrLoadModule('/src/engine/club/algeriaCup.ts')
 const fields={'EGY.Cup':egyptCupField(),'GHA.Cup':ghanaCupField(),'ALG.Cup':algeriaCupField()}
 const champs={'EGY.Cup':'e0a3991feaa07032b618','GHA.Cup':'daafa90dd1ff4cb5ab5f','ALG.Cup':'704a059f4929db8ec8e7'}
 const start='2026-07-01'
 assert.deepEqual(entries('2026-01-01'),[])
 assert.deepEqual(entries(start).map(e=>e.competition),codes)
 for(const e of entries(start))assert.equal(e.season,'2025-26')
 for(const code of codes){
  const record=entries(start).find(e=>e.competition===code)
  const leagues=rule(code).from.map(c=>expansionPack(start,c)).filter(Boolean)
  const supplemental=clubs(code,start)
  assert.deepEqual(clubs(code,'2026-01-01'),{})
  const pack={...record,start,clubs:supplemental,results:[],details:[],releaseReady:false,source:'QA',rules:{}}
  const create=(p=pack,seed=77,year=2026)=>{
   const packs=[p,...leagues]
   const cal=new Calendar({start,date:start,seed,packs,options:{domesticVersion:7},settings:Object.fromEntries(packs.map(p=>[p.competition,'background'])),played:[],edits:{}})
   return {cal,current:build(cal,p,year)}
  }
  const {cal,current}=create()
  assert.equal(current.season,'2026-27'); assert(current.deferred && current.fixtures.length===0)
  const past=cal.editions.find(e=>e.season==='2025-26')
  assert(past&&past.complete&&!past.deferred)
  assert(settledCup(past,start,fields[code].length))
  assert.equal(past.champion,champs[code])
  assert.deepEqual(Object.keys(past.clubs).sort(),fields[code].slice().sort())
  assert(past.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.counts))
  assert.deepEqual(past.fixtures,create(pack,991).cal.editions.find(e=>e.season==='2025-26').fixtures)
  const future=create(pack,77,2027)
  assert(future.current.deferred&&!future.current.fixtures.length&&future.cal.editions.length===1)
  const missing=Object.keys(supplemental)[0];assert(missing)
  const {cal:bad}=create({...pack,clubs:Object.fromEntries(Object.entries(supplemental).filter(([id])=>id!==missing))})
  const held=bad.editions.find(e=>e.season==='2025-26');assert(held.deferred&&!held.complete&&!held.fixtures.length&&!held.champion)
  if(code==='EGY.Cup'){
   assert(past.clubs['d2f95e97715ae165c2fe'])
   assert.equal(past.fixtures.find(f=>f.away==='d2f95e97715ae165c2fe').date,'2025-12-26')
   assert(past.fixtures.some(f=>f.date==='2026-02-14'&&f.score.kicks?.join('-')==='2-4'))
  }
  if(code==='GHA.Cup'){
   for(const [id,c] of Object.entries(ghanaCupAmateurs))assert.equal(past.clubs[id].name,c.name)
   assert(past.fixtures.some(f=>f.score.kicks?.join('-')==='14-13'))
   assert.equal(past.fixtures.at(-1).date,'2026-05-31')
  }
  if(code==='ALG.Cup'){
   assert.equal(past.fixtures.filter(f=>f.stage==='R64').length,32)
   assert.equal(past.fixtures.filter(f=>f.stage==='R32').length,16)
   assert(past.fixtures.some(f=>f.score.regulation?.join('-')==='2-2'&&f.score.kicks?.join('-')==='3-1'))
  }
  console.log(code,fields[code].length+' clubs',past.fixtures.length+' scored historical results',past.champion,'settled; absent future field deferred')
 }

 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 const find=(s,code,label)=>s.editions.find(e=>e.competition===code&&e.season===label)
 const historic=(past)=>past.fixtures.filter(f=>f.source==='historical').map(({home,away,score,date,stage})=>({home,away,score,date,stage}))
 const january=new Map()
 for(const anchor of ['2026-01-01','2026-07-01']){
  for(const code of codes){
   assert(generatedEntries(anchor,true).some(e=>e.competition===code))
   assert(!generatedEntries(anchor,false).some(e=>e.competition===code))
  }
  const settings=resolveSelection(Object.fromEntries(codes.map(c=>[c,'background'])),anchor)
  const packs=await db.load(anchor,settings)
  const initial=create(packs,73,settings,opts)
  for(const code of codes){
   const past=find(initial,code,'2025-26');assert(past,code+' '+anchor)
   const p=packs.find(p=>p.competition===code);assert(p)
   const count=fields[code].length
   if(anchor==='2026-01-01'){
    assert(!past.complete&&!past.deferred)
    const source=historic(past)
    assert.equal(source.length,code==='EGY.Cup'?18:code==='GHA.Cup'?10:48)
    assert(source.every(f=>f.date<anchor))
    january.set(code,source)
    assert(!past.fixtures.some(f=>f.source==='historical'&&f.date>=anchor))
   }else{
    assert.deepEqual(p.clubs,clubs(code,anchor))
    assert(settledCup(past,anchor,count),code)
    assert.equal(past.champion,champs[code])
    assert(find(initial,code,'2026-27').deferred)
    assert.deepEqual(historic(past).length,count-1)
    for(const f of january.get(code))assert(historic(past).some(g=>JSON.stringify(g)===JSON.stringify(f)),code+' January historical regression '+JSON.stringify(f))
   }
  }
  const next=apply(initial,{type:'advance',through:anchor==='2026-01-01'?'2026-06-30':'2027-08-01'})
  for(const code of codes){
   const past=find(next,code,'2025-26')
   if(anchor==='2026-01-01'){
    assert(past.complete)
    assert.equal(historic(past).length,january.get(code).length)
   }else{
    assert.deepEqual(past.fixtures,find(initial,code,'2025-26').fixtures)
    assert(find(next,code,'2027-28').deferred)
   }
  }
  clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
  console.log('PASS',anchor,'actual catalogue, bridge, create, advance, no Jan leakage, archive preservation and save validation')
 }
} finally {globalThis.fetch=original;await server.close();await rm(cacheDir,{recursive:true,force:true})}
