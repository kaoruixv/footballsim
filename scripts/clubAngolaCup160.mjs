import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({cacheDir:'node_modules/.vite-ang160-qa',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {angolaCup160,angolaCup160Clubs}=await server.ssrLoadModule('/src/engine/club/angolaCup160.ts')
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const code='ANG.Cup'
 function run(start,date=start,packet){
  const year=start==='2026-01-01'?2025:2026,label=year+'-'+String(year+1).slice(-2)
  const p={competition:code,season:label,title:'Taça de Angola',start,releaseReady:false,status:'generated',source:'simulation',tier:null,rules:{},clubs:angolaCup160Clubs(start),results:[],estimates:{},details:[]}
  const packs=[p,expansionPack(start,'ANG.1')].filter(Boolean)
  const options={domesticVersion:7,...(packet?{regulations:{[code+'/'+label]:{registryField:packet}}}:{})}
  const cal=new Calendar({start,date,seed:73,packs,options,settings:{[code]:'background'},played:[],edits:{}})
  const e=angolaCup160(cal,p,year,new Map())
  return {e,cal}
 }
 for(const start of ['2026-01-01','2026-07-01']){
  const {e,cal}=run(start),old=cal.editions[0]
  assert.equal(old.season,'2024-25')
  assert.equal(Object.keys(old.clubs).length,33)
  assert.equal(old.fixtures.length,32)
  assert.equal(old.champion,'350e7d2323c4c637ebc1')
  assert.deepEqual(old.fixtures.at(-1).score,{hg:1,ag:0})
  assert(old.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.counts))
  assert(settledCup(old,start,33))
  if(start==='2026-01-01'){
   assert.equal(cal.editions.length,2)
   assert.equal(e.season,'2025-26')
   assert(!angolaCup160Clubs(start)['70de385724725c3df822'],'July-only name leakage')
  }else{
   assert.equal(cal.editions.length,3)
   const newer=cal.editions[1]
   assert.equal(newer.season,'2025-26')
   assert.equal(Object.keys(newer.clubs).length,29)
   assert.equal(newer.fixtures.length,28)
   assert.equal(newer.champion,'7b5602fdc026a8cf2081')
   assert.deepEqual(newer.fixtures.at(-1).score,{hg:2,ag:1})
   assert(newer.fixtures.every(f=>f.source==='historical'&&f.date<start))
   assert.equal(newer.fixtures.filter(f=>!f.counts).length,6)
   assert(!settledCup(newer,start,29),'administrative awards are not played fixtures')
   assert.equal(e.season,'2026-27')
  }
  assert(e.deferred&&!e.fixtures.length)
  assert.deepEqual(run(start).cal.editions,cal.editions)
  console.log('PASS',start,'national-stage archives and unresolved next field')
 }
 const start='2026-07-01',base=run(start)
 const ids=Object.keys(base.cal.editions[1].clubs),field=ids.slice(0,24),groups=[field.slice(0,16),field.slice(16)]
 const packet={source:'QA only',knownBy:start,groups}
 const projected=run(start,'2027-07-01',packet).e
 assert.equal(projected.fixtures.length,23)
 assert(settledCup(projected,'2027-07-01',24))
 for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,groups:[groups[0],groups[1].slice(1)]},{...packet,groups:[groups[0],[groups[0][0],...groups[1].slice(1)]]}]){
  const held=run(start,'2027-07-01',bad).e
  assert(held.deferred&&!held.fixtures.length)
 }
 console.log('PASS prospective complete declaration and invalid field holds')
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,current,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  assert(generatedEntries(start,true).some(e=>e.competition===code))
  assert(!generatedEntries(start,false).some(e=>e.competition===code))
  const settings=resolveSelection({[code]:'background'},start)
  assert(settings['ANG.1'],'domestic dependency must load stable active league clubs')
  const packs=await db.load(start,settings)
  const initial=create(packs,73,settings,opts)
  const archive=initial.editions.find(e=>e.competition===code&&e.season==='2024-25')
  assert(archive.complete&&archive.fixtures.length===32&&archive.champion==='350e7d2323c4c637ebc1')
  const cup=current(initial,code)
  assert(cup.deferred&&!cup.fixtures.length)
  if(start==='2026-07-01'){
   const newer=initial.editions.find(e=>e.competition===code&&e.season==='2025-26')
   assert(newer.complete&&newer.fixtures.length===28&&newer.fixtures.filter(f=>!f.counts).length===6)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(initial)),initial.start,initial.settings)
  const advanced=apply(initial,{type:'advance',through:start==='2026-01-01'?'2026-08-01':'2027-08-01'})
  assert(current(advanced,code).deferred)
  assert.deepEqual(advanced.editions.find(e=>e.competition===code&&e.season==='2024-25').fixtures,archive.fixtures)
  clubEngine.validate(JSON.parse(JSON.stringify(advanced)),advanced.start,advanced.settings)
  console.log('PASS',start,'generated catalogue, selection, advance and save validation')
 }
}finally{globalThis.fetch=original;await server.close()}
