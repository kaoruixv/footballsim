// Exercise the actual pinned regional/continental catalogue, V13 new-save
// policy, shared calendar and progress in a single serialized save.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const old=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const {ClubDatabase}=await load('club/database')
  const {resolveSelection}=await load('club/bridge')
  const saves=await load('club/saves')
  const {changeCombined}=await load('club/combinedSaves')
  const {validateTimeline}=await load('save/validate')
  for(const start of ['2026-01-01','2026-07-01']){
    const db=new ClubDatabase()
    const selection=resolveSelection({'KSA.2':'background','BRA.2':'background','AFC.elite':'background','CONM.lib':'background'},start)
    const packs=await db.load(start,selection)
    const initial=saves.create('1.5 integration smoke',start,packs,selection,19,saves.currentEloPolicy)
    const prepared=await saves.prepareSimulation(initial,db,true)
    const opened=changeCombined(prepared.timeline,{type:'beginCombined',date:start,reserve:prepared.reserve,realRosters:prepared.realRosters})
    const progress=[]
    const next=changeCombined(opened,{type:'advance',through:'2027-06-30'},p=>progress.push(p))
    const state=next.snapshot.simulation.state
    assert.equal(state.options.eloPolicy,'half-year-v15')
    assert.equal(state.options.geographyPolicy,'geography-v2')
    assert.equal(state.options.reservePolicy,'reserves-v2')
    assert.equal(state.options.chaos,25)
    for(const code of ['KSA.1','KSA.2','BRA.1','BRA.2','AFC.elite','CONM.lib'])
      assert(state.editions.some(e=>e.competition===code),code)
    assert(state.editions.some(e=>e.competition==='BRA.1'&&e.fixtures.some(f=>f.score&&f.source==='simulated')))
    assert(state.ratingHistory.length>1)
    assert(progress.some(p=>p.unit==='seasons'&&p.completed===p.total))
    assert(progress.some(p=>p.unit==='days'&&p.date==='2027-07-01'))
    assert.equal(next.date,'2027-07-01')
    assert.equal(next.national.world.currentYear,2027)
    const reopened=JSON.parse(JSON.stringify(next))
    saves.validate(reopened)
    validateTimeline(reopened.national.world)
    assert.deepEqual(reopened.snapshot.simulation.state.editions,JSON.parse(JSON.stringify(state.editions)))
    console.log(start,'PASS',packs.length,'packs,',state.editions.length,'editions,',progress.length,'progress events, V13 shared save replay')
    db.close()
  }
}finally{globalThis.fetch=old;await server.close()}
