import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {calibratedRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  const {create,apply,current,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {create:createSave,change,storageCopy,branch,validate,playableClubSave,currentEloPolicy}=await server.ssrLoadModule('/src/club/saves.ts')
  const {reserveRulesEnabled}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const {currentScoringPolicy}=await server.ssrLoadModule('/src/engine/club/match.ts')
  const read=path=>JSON.parse(readFileSync(path))
  const base=read('src/engine/club/eloRatingsV6.json'), changes=read('src/engine/club/eloRatingsV7.json')
  assert.equal(currentEloPolicy,'half-year-v7')
  assert.equal(Object.keys(changes).length,4)
  assert(reserveRulesEnabled({eloPolicy:currentEloPolicy}))
  for(const [i,start] of ['2026-01-01','2026-07-01'].entries()){
    for(const [id,values] of Object.entries(base)){
      assert.equal(calibratedRating(id,start,'half-year-v6'),values[i])
      assert.equal(calibratedRating(id,start,currentEloPolicy),(changes[id]??values)[i])
    }
    for(const code of ['ENG.1','ENG.2']){
      const pack=read('club-data/c0-18/'+start+'/core/'+code+'.json'), settings={[code]:'background'}
      const totals={}
      for(const policy of ['half-year-v6',currentEloPolicy]){
        const preview=createSave('Rating QA',start,[pack],settings,42,policy)
        validate(preview);assert(playableClubSave(preview))
        const begun=change(preview,{type:'begin',realRosters:{}})
        const after=change(begun,{type:'advance',through:i===0?'2026-02-01':'2026-08-01'})
        const restored=JSON.parse(JSON.stringify(storageCopy(after)))
        validate(restored)
        const continued=change(branch(restored,'Continuation'),{type:'advance',through:i===0?'2026-03-01':'2026-09-01'})
        const direct=change(after,{type:'advance',through:i===0?'2026-03-01':'2026-09-01'})
        assert.deepEqual(continued.snapshot.simulation.state,direct.snapshot.simulation.state)
        const options={eloPolicy:policy,scoringPolicy:currentScoringPolicy,realRosters:{}}
        const fresh=create([pack],42,settings,options)
        for(const id of Object.keys(changes).filter(id=>pack.clubs[id]))
          assert.equal(fresh.ratingHistory[0].changes[id].before,calibratedRating(id,start,policy))
        clubEngine.validate(JSON.parse(JSON.stringify(fresh)),start,settings)
        assert.deepEqual(create([pack],42,settings,options),fresh)
        const historical=current(fresh,code).fixtures.filter(f=>f.source==='historical'&&f.score)
        if(policy==='half-year-v6')totals.historical=historical
        else assert.deepEqual(historical,totals.historical)
        if(i===1){
          const sums={}
          for(let seed=1;seed<=24;seed++){
            const s=create([pack],seed,settings,options)
            const e=current(apply(s,{type:'simulateCompetition',competition:code,season:current(s,code).season}),code)
            assert(e.complete)
            for(const r of e.table)if(changes[r.club])sums[r.club]=(sums[r.club]??0)+r.points
          }
          totals[policy]=sums
        }
      }
      if(i===1)for(const [id,sum] of Object.entries(totals[currentEloPolicy])){
        const previous=totals['half-year-v6'][id]
        const direction=Math.sign(changes[id][i]-base[id][i])
        assert((sum-previous)*direction>0,pack.clubs[id].name+' mean points moved in wrong direction')
        console.log(pack.clubs[id].name, '24-seed mean points:',(previous/24).toFixed(1),'→',(sum/24).toFixed(1))
      }
    }
  }
  console.log('All 8,304 old rating values retained; exactly eight new rating cells, both seed cutoffs and historical fixtures verified.')
}finally{await server.close()}
