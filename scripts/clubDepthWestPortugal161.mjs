import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  const lower=['POR.4.a','POR.4.b','POR.4.c','POR.4.d']
  const upper=['POR.3.a','POR.3.b']
  for(const start of ['2026-01-01','2026-07-01']){
    assert.deepEqual(expansionEntries(start).filter(e=>lower.includes(e.competition)).map(e=>e.teams),[14,14,14,14])
    for(const code of lower){
      const pack=validatePack(expansionPack(start,code),start,code)
      assert.equal(pack.results.length,0)
      assert.equal(Object.keys(pack.clubs).length,14)
      assert(pack.rules.sources.length>0)
    }
    const settings=Object.fromEntries(Object.entries(resolveSelection({'POR.4.a':'detailed'},start)).filter(([c])=>/^POR\.\d/.test(c)))
    for(const code of [...lower,...upper])assert.notEqual(settings[code],'database-only','Shared leagues must not be database-only: '+code)
    for(const code of [...lower,...upper])assert(settings[code],'Shared league missing: '+code)
    const packs=Object.keys(settings).map(code=>validatePack(expansionPack(start,code)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${code}.json`)),start,code))
    const members=packs.flatMap(p=>Object.keys(p.clubs))
    assert.equal(new Set(members).size,members.length)
    const initial=create(packs,73,settings,options)
    const end=apply(initial,{type:'advance',through:'2028-07-01'})
    const edition=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===`${y}-${String(y+1).slice(-2)}`)
    if(start==='2026-01-01')for(const code of lower){
      const opening=edition(code,2025)
      assert(opening.deferred)
      assert(opening.fixtures.every(f=>f.source!=='historical'))
      assert.equal(opening.movements.length,0)
    }
    for(const y of [2026,2027]){
      const low=lower.map(c=>edition(c,y)),high=upper.map(c=>edition(c,y))
      const up=low.flatMap(e=>e.movements.filter(m=>m.kind==='promotion'&&upper.includes(m.target)))
      const down=high.flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&lower.includes(m.target)))
      assert(low.every(e=>e.complete&&e.table.length===14),JSON.stringify(low.map(e=>({code:e.competition,complete:e.complete,warnings:e.warnings}))))
      assert.equal(low.flatMap(e=>e.fixtures).filter(f=>f.stage==='final-pool').length,24)
      assert.equal(low.flatMap(e=>e.fixtures).filter(f=>f.stage==='regional-final').length,1)
      assert.equal(low.filter(e=>e.champion).length,1)
      const survival=low.flatMap(e=>e.fixtures).filter(f=>f.stage==='district-survival')
      assert.equal(survival.length,8)
      assert(survival.every(f=>f.score))
      const district=low.flatMap(e=>e.feederDecision.relegated)
      assert.equal(new Set(district).size,12)
      assert(low.every(e=>e.feederDecision.admitted.length===0))
      assert(low.every(e=>e.movements.every(m=>m.target!=='POR.5')))
      for(const [i,host] of [low[0],low[2]].entries()){
        const qualifiers=host.finalPool.map(r=>r.club)
        const expected=low.slice(i*2,i*2+2).flatMap(e=>e.table.slice(0,2).map(r=>r.club))
        assert.deepEqual(new Set(qualifiers),new Set(expected))
        const ups=up.filter(m=>m.target===upper[i])
        if(ups.length===2){
          assert.deepEqual(new Set(ups.map(m=>m.club)),new Set(qualifiers.slice(0,2)))
          assert(down.filter(m=>lower.slice(i*2,i*2+2).includes(m.target)).length===2)
          for(const id of high[i].phaseTables.retention.slice(-2).map(r=>r.club))
            assert(down.some(m=>m.club===id)||high[i].warnings.some(w=>/reserve/.test(w)),'Relegation from retention table')
        }else assert.equal(ups.length,0,'No invented pass-down')
      }
      assert(up.length===4,'Expected 4 valid promotion places under seed 73')
      assert.equal(down.length,up.length)
      for(const m of [...up,...down])assert(edition(m.target,y+1)?.table?.some(r=>r.club===m.club)??!!edition(m.target,y+1)?.clubs[m.club])
      const next=[...lower,...upper,'POR.1','POR.2'].flatMap(code=>{
        const e=edition(code,y+1);return e?.table?.map(r=>r.club)??Object.keys(e?.clubs??{})
      })
      assert.equal(new Set(next).size,next.length)
    }
    const replay=apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'})
    assert.deepEqual(replay.editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    console.log('PASS Portugal',start,'56 opening placements, two promotion pools and title, reciprocal Liga 3 rollovers, district relegation decisions and deterministic replay')
  }
}finally{await server.close()}
