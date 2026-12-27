import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const old=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const engine=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {copyVersions}=await server.ssrLoadModule('/src/workshop/schema.ts')
  for(const start of ['2026-01-01','2026-07-01']){
    const db=new ClubDatabase()
    const settings={'ENG.1':'background','NIR.LeagueCup':'background','FIFA.ic':'background','FIFA.cwc':'background','UEFA.cl':'background','UEFA.el':'background','UEFA.co':'background'}
    const packs=await db.load(start,settings)
    let t=saves.create('Recovered R1–R7',start,packs,settings,19,saves.currentEloPolicy,undefined,'annex-v3')
    t=await saves.startSimulation(t,db,true)
    const state=t.snapshot.simulation.state
    for(const [key,value] of Object.entries({registryPolicy:'registry-v1',reservePolicy:'reserves-v2',qualificationPolicy:'annex-v3',globalPolicy:'global-v1'}))assert.equal(state.options[key],value,key)
    assert.equal(engine.versionFor(state.options),state.version)
    assert(['NIR.LeagueCup','FIFA.ic','FIFA.cwc','UEFA.cl'].every(c=>state.editions.some(e=>e.competition===c)))
    assert(Object.hasOwn(copyVersions,state.version),'Workshop cannot copy combined save version '+state.version)
    const cup=engine.current(state,'NIR.LeagueCup')
    const fixture=cup.fixtures.find(f=>f.date>=start&&!f.score&&!f.historicalUnknown)
    assert(fixture,'Missing playable Northern Ireland League Cup fixture')
    const unrelated=s=>s.editions.filter(e=>e.competition!=='NIR.LeagueCup').flatMap(e=>e.fixtures.filter(f=>f.score).map(f=>[e.competition,e.season,f.id,f.score]))
    const next=saves.change(t,{type:'simulate',competition:cup.competition,match:fixture.id})
    assert.deepEqual(unrelated(next.snapshot.simulation.state),unrelated(state))
    saves.validate(JSON.parse(JSON.stringify(next)))
    console.log(start,state.version,'combined policy, workshop, independent simulation, save round trip PASS')
    db.close()
  }
}finally{globalThis.fetch=old;await server.close()}
