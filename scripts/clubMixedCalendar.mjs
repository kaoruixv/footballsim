import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  return new Response(await readFile('club-data/'+path),{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const {current,effectiveClubState}=await load('engine/club/index')
  const {ClubDatabase}=await load('club/database')
  const {catalogueForDate}=await load('club/contract')
  const {prepareSimulation,create,change,currentEloPolicy,validate,storageCopy}=await load('club/saves')
  const db=new ClubDatabase()
  const date='2026-07-20',start=catalogueForDate(date)
  const settings={'UEFA.cl':'background','ENG.1':'background','SWE.1':'background','AND.1':'background'}
  const packs=await db.load(start,settings,undefined,true)
  const preview=create('Mixed calendar',start,packs,settings,19,currentEloPolicy,undefined,undefined,false,true)
  const {timeline,reserve,realRosters}=await prepareSimulation(preview,db,true)
  const state=t=>t.snapshot.simulation.state
  const initial=change(timeline,{type:'begin',startDate:date,reserve,realRosters})
  const finish=(t,competition)=>change(t,{type:'simulateCompetition',competition,season:current(state(t),competition).season})
  const domestic=['ENG.1','SWE.1','AND.1','AND.Cup']
  const european=['UEFA.cl','UEFA.el','UEFA.co']
  const projected=change(domestic.reduce(finish,initial),{type:'simulateUefa',competition:'UEFA.cl',season:'2026-27'})
  const s=state(projected)
  const count=s=>s.editions.reduce((n,e)=>n+e.fixtures.length,0)
  assert.equal(s.date,date)
  assert.equal(projected.date,date)
  assert(s.editions.length>=250&&count(s)>=19000)
  assert.equal(s.settings['ENG.1'],'background')
  assert.deepEqual(s.ratingHistory,state(initial).ratingHistory)
  const live=effectiveClubState(s)
  assert.equal(effectiveClubState(s),live)
  const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
  assert.equal(digest(live.editions),digest(state(initial).editions))
  for(const code of [...domestic,...european]){
    const e=current(s,code)
    assert(e.complete&&e.champion,code)
    const reserved=e.fixtures.filter(f=>f.score&&f.date>=date)
    assert(reserved.length>0&&reserved.every(f=>f.compact&&!f.players&&!f.kickoff),code)
    assert.equal(current(live,code).champion,undefined)
    console.log(code,e.season,reserved.length,'compact reservations')
  }
  assert(current(live,'SWE.1').fixtures.some(f=>f.source==='historical'&&f.date>=start&&f.date<date))
  console.log(date,s.editions.length,'editions',count(s),'fixtures')
  const copy=JSON.parse(JSON.stringify(storageCopy(projected)))
  validate(copy)
  const advance=(t,through)=>change(t,{type:'advance',through})
  const jan=advance(copy,'2026-12-31')
  const j=state(jan),mid=effectiveClubState(j)
  assert.equal(digest(j),digest(state(advance(projected,'2026-12-31'))))
  assert.equal(current(mid,'SWE.1').season,'2027')
  assert.equal(current(mid,'ENG.1').season,'2026-27')
  assert.equal(current(mid,'ENG.1').champion,undefined)
  const england=current(s,'ENG.1')
  const played=england.fixtures.filter(f=>f.date<j.date)
  assert(played.length>0&&played.length<england.fixtures.length)
  assert.equal(current(mid,'ENG.1').table.reduce((n,r)=>n+r.played,0),2*played.length)
  assert.deepEqual(current(mid,'ENG.1').fixtures.filter(f=>f.score),played)
  assert(mid.editions.every(e=>e.fixtures.every(f=>!f.score||f.date<j.date)))
  console.log(j.date,j.editions.length,'editions',count(j),'fixtures',played.length,'English matches effective')
  const july=state(advance(jan,'2027-06-30'))
  assert.equal(current(july,'ENG.1').season,'2027-28')
  assert.equal(current(july,'UEFA.cl').season,'2027-28')
  for(const code of [...domestic,...european]){
    const previous=current(s,code)
    const archive=july.editions.find(e=>e.competition===code&&e.season===previous.season)
    assert.equal(archive.champion,previous.champion,code)
  }
  console.log('PASS',july.date,july.editions.length,'editions',count(july),'fixtures, save replay and mixed rollovers')
  db.close()
}finally{globalThis.fetch=original;await server.close()}
