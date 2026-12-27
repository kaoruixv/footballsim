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
  const {annexRows,localSelectorApproved}=api
  const db=new ClubDatabase()
  let errors=0
  for(const year of [2026,2027]){
    const missing=annexRows(2026).filter(r=>!localSelectorApproved(r.host,year,{qualificationPolicy:'annex-v3'})).map(r=>r.host)
    if(missing.length){errors++;console.log('UNREADY',year,'local sporting regulations:',missing.join(' '))}
  }
  const russia=process.argv.includes('--russia')
  const requested=process.argv.slice(2).filter(a=>a!=='--russia')
  for(const start of requested.length?requested:russia?['2026-07-01']:['2026-01-01','2026-07-01']){
    const settings={'ENG.1':'background','UEFA.cl':'background','UEFA.el':'background','UEFA.co':'background'}
    try{
      const packs=await db.load(start,settings,undefined,true)
      let t=saves.create('R5 real readiness',start,packs,settings,19,'half-year-v8',russia?'from-2027-v1':undefined,'annex-v3')
      t=await saves.startSimulation(t,db,true)
      const state=t.snapshot.simulation.state
      if(start==='2026-01-01'){
        // New cutoff inputs must not invent pre-start fixtures or leak results
        // of rounds played after the selected starting date.
        for(const [code,clubs,known,fixtures] of [
          ['CRO.Cup',8,0,4],['UKR.Cup',8,0,4],['SWE.Cup',32,0,48],
          ['ROU.Cup',24,24,36],['TUR.Cup',24,12,48]
        ]){
          const e=api.current(state,code)
          assert.equal(Object.keys(e.clubs).length,clubs,code)
          assert.equal(e.fixtures.length,fixtures,code)
          assert.equal(e.fixtures.filter(f=>f.score&&f.source==='historical'&&f.date<start).length,known,code)
          assert(e.fixtures.every(f=>f.date<start?f.source==='historical'&&f.score:!f.score),code)
          assert(!e.deferred,code)
        }
        const malta=api.current(state,'MLT.1')
        assert.equal(malta.fixtures.filter(f=>f.source==='historical'&&f.date<start).length,84)
        assert.equal(malta.fixtures.filter(f=>f.publishedDate&&f.date>=start).length,12)
        const nir=api.current(state,'NIR.LeagueCup')
        assert.deepEqual(nir.fixtures.map(f=>f.date),['2026-01-27','2026-01-28'])
        assert(nir.fixtures.every(f=>f.publishedDate&&!f.score))
        const nor=api.current(state,'NOR.Cup')
        assert.equal(nor.fixtures.length,8)
        assert(nor.fixtures.every(f=>f.publishedPairing&&!f.score&&f.date>=start))
      }
      const competition='ENG.1',season=api.current(state,competition).season
      const boundary=String(parseInt(season)+1)+'-06-30'
      const action={type:'advanceSeason',competition,season}
      console.log(start,'real save created; attempting',season,'rollover')
      const job=projectionJob(t,action)
      try{
        const rolled=job.restore(saves.change(job.timeline,job.action))
        const next=rolled.snapshot.simulation.state
        for(const code of start==='2026-01-01'?['CRO.Cup','UKR.Cup','SWE.Cup','ROU.Cup','TUR.Cup']:['CRO.Cup','UKR.Cup']){
          const cup=next.editions.find(e=>e.competition===code&&e.season===season)
          assert(cup?.complete&&cup.champion&&cup.clubs[cup.champion]&&!cup.clubs[cup.champion].placeholder,code)
          if(code==='TUR.Cup')for(const q of cup.fixtures.filter(f=>f.stage==='QF'))assert(!cup.fixtures.some(f=>f.stage.startsWith('group-')&&(f.home===q.home&&f.away===q.away||f.home===q.away&&f.away===q.home)))
          if(start==='2026-07-01'){
            assert.equal(Object.keys(cup.clubs).length,code==='CRO.Cup'?48:68,code)
            assert(cup.warnings.some(w=>w.includes('Projected 2026/27')),code)
            assert(cup.fixtures.every(f=>f.date>=start&&f.source!=='historical'),code)
          }
        }
        const awards=api.qualifiedClubs(next,parseInt(season)+1)
        const restoredRussia=russia&&parseInt(season)+1>=2027
        assert.equal(new Set(awards.map(a=>a.association)).size,restoredRussia?55:54)
        assert(awards.every(a=>a.stage==='access'))
        assert.equal(new Set(awards.map(a=>a.club)).size,awards.length)
        const entrants=new Map(next.editions.filter(e=>e.competition.startsWith('UEFA.')&&e.season===api.current(next,'UEFA.cl').season).flatMap(e=>Object.entries(e.clubs)))
        assert(awards.every(a=>entrants.has(a.club)&&!entrants.get(a.club).placeholder))
        assert.equal(awards.some(a=>a.association==='RUS'),restoredRussia)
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
