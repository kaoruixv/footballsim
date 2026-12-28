import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
const state=t=>t.snapshot.simulation.state
const results=s=>s.editions.map(e=>({competition:e.competition,season:e.season,table:e.table,movements:e.movements,champion:e.champion,fixtures:e.fixtures.map(f=>[f.id,f.score,f.winner,f.source])}))
globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const {clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {fixtureScorers}=await server.ssrLoadModule('/src/engine/club/lightweight.ts')
 const {clubMatchReport}=await server.ssrLoadModule('/src/engine/club/report.ts')
 const {projectionJob,projectionReply}=await server.ssrLoadModule('/src/club/projectionJob.ts')
 const db=new ClubDatabase()
 const requested={'ENG.2':'background'}
 const created=saves.create('New lightweight','2026-07-01',await db.load('2026-07-01',requested),requested,19,saves.currentEloPolicy,undefined,undefined,false,true)
 const prepared=await saves.prepareSimulation(created,db,true)
 assert(Object.keys(prepared.realRosters).length>0,'Explicitly selected lightweight league loads available real scorers')
 const started=saves.change(prepared.timeline,{type:'begin',reserve:prepared.reserve,realRosters:prepared.realRosters})
 const played=saves.change(started,{type:'advance',through:'2026-09-01'})
 assert(state(played).editions.some(e=>e.competition==='ENG.2'&&e.fixtures.some(f=>f.compact?.scorers.length)))
 saves.validate(JSON.parse(JSON.stringify(played)))
 for(const start of ['2026-01-01','2026-07-01']){
  const settings={'ENG.1':'detailed','ENG.2':'detailed'}
  const t=saves.create('Lightweight QA',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v8')
  const prep=await saves.prepareSimulation(t,db,true)
  const initial=saves.change(prep.timeline,{type:'begin',reserve:prep.reserve,realRosters:prep.realRosters})
  const full=saves.change(initial,{type:'advance',through:'2027-06-30'})
  const light=saves.change(full,{type:'level',competition:'ENG.2',level:'background'})
  assert.deepEqual(results(state(light)),results(state(full)))
  assert.deepEqual(state(light).ratingHistory,state(full).ratingHistory)
  const old=new Map(state(full).editions.flatMap(e=>e.fixtures.map(f=>[e.competition+'/'+e.season+'/'+f.id,f])))
  let scorers=0,compact=0,main=0
  for(const e of state(light).editions)for(const f of e.fixtures){
   if(f.source==='historical')assert.deepEqual(f,old.get(e.competition+'/'+e.season+'/'+f.id))
   if(e.competition==='ENG.1'&&f.players)main++
   if(f.compact){
    compact++;assert(!f.players&&!f.detail&&!f.kickoff)
    assert.equal(clubMatchReport(f,e,state(light)),undefined)
    const expected=fixtureScorers(old.get(e.competition+'/'+e.season+'/'+f.id))
    assert.deepEqual(fixtureScorers(f).map(g=>[g.teamId,g.name,g.id]),expected.map(g=>[g.teamId,g.name,g.id]));scorers+=expected.length
   }
  }
  assert(compact>0&&scorers>0&&main>0)
  saves.validate(JSON.parse(JSON.stringify(light)))
  const upgraded=saves.change(light,{type:'level',competition:'ENG.2',level:'detailed'})
  assert.deepEqual(results(state(upgraded)),results(state(light)))
  const retained=state(upgraded).editions.flatMap(e=>e.fixtures.filter(f=>f.compact)).length
  assert.equal(retained,compact);saves.validate(JSON.parse(JSON.stringify(upgraded)))
  const command={type:'advance',through:'2028-07-01'}
  const job=projectionJob(upgraded,command)
  const advanced=job.restore(structuredClone(projectionReply(saves.change(job.timeline,job.action),command)))
  const fullLater=clubEngine.apply(state(full),command)
  assert.deepEqual(results(state(advanced)),results(fullLater));assert.deepEqual(state(advanced).ratingHistory,fullLater.ratingHistory)
  assert(state(advanced).editions.some(e=>e.competition==='ENG.2'&&e.fixtures.some(f=>f.players)))
  assert(state(advanced).editions.flatMap(e=>e.fixtures).every(f=>!f.score||f.source==='historical'||f.date>='2027-01-01'||f.compact))
  saves.validate(JSON.parse(JSON.stringify(advanced)))
  const migratedJob=projectionJob(full,command)
  const migrated=migratedJob.restore(structuredClone(projectionReply(saves.change(migratedJob.timeline,migratedJob.action),command)))
  assert(migrated.compactReports&&state(migrated).options.compactReports)
  assert.deepEqual(results(state(migrated)),results(fullLater));saves.validate(JSON.parse(JSON.stringify(migrated)))
  console.log('PASS',start,{compact,scorers,retained,legacyMigration:true,scoreAndEloReplay:true})
 }
 db.close()
}finally{globalThis.fetch=original;await server.close()}
