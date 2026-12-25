import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {performance} from 'node:perf_hooks'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const fetchBefore=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {view}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const db=new ClubDatabase()
  for(const start of ['2026-01-01','2026-07-01']){
    const settings={'ENG.1':'background','ENG.2':'background'}
    const packs=await db.load(start,settings)
    for(const seed of [42,1701,402,0,4294967295]){
      let t=saves.create('Winter',start,packs,settings,seed,'half-year-v4')
      const fixture=view(t.snapshot,packs[0]).fixtures.find(f=>f.score&&f.counts)
      if(fixture)t=saves.change(t,{type:'edit',competition:'ENG.1',match:fixture.id,score:{hg:12,ag:0}})
      t=saves.change(t,{type:'level',competition:'ENG.1',level:'detailed'})
      t=saves.change(t,{type:'level',competition:'ENG.1',level:'background'})
      t=saves.branch(t,'Alternative')
      t={...t,revision:1}
      const begin=performance.now()
      const prepared=await saves.prepareSimulation(t,db,true)
      const preparedMs=performance.now()-begin
      const action={type:'begin',reserve:prepared.reserve,realRosters:prepared.realRosters}
      const job=projectionJob(prepared.timeline,action)
      const transfer=structuredClone({timeline:job.timeline,action:job.action})
      const started=job.restore(structuredClone(saves.change(transfer.timeline,transfer.action)))
      const ms=performance.now()-begin
      assert(started.snapshot.simulation)
      assert.equal(started.eloPolicy,'half-year-v4')
      assert.equal(started.snapshot.simulation.state.options.eloPolicy,'half-year-v4')
      assert.equal(started.snapshot.simulation.state.ratingHistory.length,1)
      assert.equal(t.snapshot.simulation,undefined)
      if(fixture){
        const edited=started.snapshot.simulation.state.editions.find(e=>e.competition==='ENG.1').fixtures
          .find(f=>f.source==='edited'&&f.home===fixture.home&&f.away===fixture.away&&f.date===fixture.date)
        assert.deepEqual(edited?.score,{hg:12,ag:0})
      }
      assert.deepEqual(started,saves.change(prepared.timeline,action))
      saves.validate(saves.storageCopy(started))
      const first=started.snapshot.simulation.state.editions.find(e=>e.competition==='ENG.1').fixtures.find(f=>!f.score&&!f.historicalUnknown&&f.date)
      if(first){
        const job=projectionJob(started,{type:'simulate',competition:'ENG.1',match:first.id})
        const updated=job.restore(saves.change(job.timeline,job.action))
        assert(updated.snapshot.simulation.state.editions.find(e=>e.competition==='ENG.1').fixtures.find(f=>f.id===first.id).score)
      }
      console.log(start,seed,'prepare',Math.round(preparedMs)+'ms','begin',Math.round(ms)+'ms','validation and replay passed')
    }
  }
}finally{globalThis.fetch=fetchBefore;await server.close()}
