import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const api=await server.ssrLoadModule('/src/engine/club/index.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const {localRegulationReview,localSelectorApproved}=api
  const db=new ClubDatabase()
  let errors=0
  for(const year of [2026,2027]){
    const missing=localRegulationReview.filter(r=>!localSelectorApproved(r.host,year,{qualificationPolicy:'annex-v2'})).map(r=>r.host)
    if(missing.length){errors++;console.log('UNREADY',year,'local sporting regulations:',missing.join(' '))}
  }
  for(const start of process.argv.slice(2).length?process.argv.slice(2):['2026-01-01','2026-07-01']){
    const settings={'ENG.1':'background','UEFA.cl':'background','UEFA.el':'background','UEFA.co':'background'}
    try{
      const packs=await db.load(start,settings,undefined,true)
      let t=saves.create('R5 real readiness',start,packs,settings,19,'half-year-v8',undefined,'annex-v2')
      t=await saves.startSimulation(t,db,true)
      const state=t.snapshot.simulation.state
      const competition='ENG.1',season=api.current(state,competition).season
      const boundary=String(parseInt(season)+1)+'-06-30'
      const action={type:'advanceSeason',competition,season}
      console.log(start,'real save created; attempting',season,'rollover')
      const job=projectionJob(t,action)
      try{
        const rolled=job.restore(saves.change(job.timeline,job.action))
        const next=rolled.snapshot.simulation.state
        const awards=api.qualifiedClubs(next,parseInt(season)+1)
        assert.equal(new Set(awards.map(a=>a.association)).size,54)
        assert(awards.every(a=>a.stage==='access'))
        console.log('PASS',start,'access',awards.length)
      }catch(error){
        errors++;console.log('UNREADY',start,error.message)
        // Inspect the non-transactional projection to expose the cause without
        // saving it or pretending advanceSeason succeeded.
        try{
          const projected=api.clubEngine.apply(state,{type:'advance',through:boundary},t.settings)
          console.log('Incoming warnings:',JSON.stringify(api.current(projected,'UEFA.cl').warnings))
        }catch(inspect){console.log('Diagnostic projection:',inspect.message)}
      }
    }catch(error){errors++;console.log('UNREADY',start,error.stack)}
  }
  if(errors){console.log('DEFAULT BLOCKED:',errors,'readiness failures');process.exitCode=1}
}finally{globalThis.fetch=original;await server.close()}
