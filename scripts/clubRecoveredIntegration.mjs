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
  const {copyVersions,decode,limits}=await server.ssrLoadModule('/src/workshop/schema.ts')
  const {clubFormat}=await server.ssrLoadModule('/src/workshop/copies.ts')
  const {plan}=await server.ssrLoadModule('/src/workshop/plan.ts')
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
    // Exercise the real Workshop export/plan path rather than only the map.
    const league=engine.current(state,'ENG.1')
    const pool=Object.fromEntries(Object.entries(league.clubs).map(([id,club])=>['c:'+id,{...club,id:'c:'+id}]))
    const template=await clubFormat({code:'ENG.1',season:league.season,title:league.title,league:true,ids:Object.keys(pool)},t)
    assert.equal(decode(JSON.stringify(template)).copiedFrom.version,state.version)
    assert.equal(plan(template,pool).reduce((sum,step)=>sum+step.matches,0),380)
    // Verify canonical suffix ordering for earlier 1.6.1 snapshots and
    // current Russian Cup/experimental versions, retaining provenance bounds.
    for(const overrides of [
      {survivalPolicy:undefined,rivalryPolicy:undefined,geographyPolicy:'geography-v1'},
      {survivalPolicy:undefined,rivalryPolicy:undefined},
      {survivalPolicy:undefined,rivalryPolicy:'city-derby-v1'},
      {survivalPolicy:undefined},
      {scoringPolicy:'club-goals-v6'},
      {russianCupDraw:'opening-field-v1'},
      {russianCupDraw:'opening-field-v1',scoringPolicy:'club-goals-v6'}
    ]){
      const version=engine.versionFor({...state.options,...overrides})
      assert(Object.hasOwn(copyVersions,version),'Missing Workshop rules '+version)
      assert(version.length<=limits.copyVersion)
    }
    const bad={...t,snapshot:{...t.snapshot,simulation:{...t.snapshot.simulation,version:state.version+'-unknown'}}}
    await assert.rejects(clubFormat({code:'ENG.1',season:league.season,title:league.title,league:true,ids:Object.keys(pool)},bad),/rules version is not supported/)
    const {copiedFrom,...rest}=template
    assert.throws(()=>decode(JSON.stringify({...rest,copiedFrom:{...copiedFrom,version:'x'.repeat(limits.copyVersion+1)}})),/plain text up to/)
    assert.throws(()=>decode(JSON.stringify({...rest,clubCopy:{code:'ENG.1',season:league.season,version:state.version+'-unknown',omitted:['calendar']}})),/not a supported club rules version/)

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
