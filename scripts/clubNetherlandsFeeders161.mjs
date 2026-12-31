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
  const lower=['NED.5.a','NED.5.b','NED.5.c','NED.5.d'],upper=['NED.4.a','NED.4.b']
  for(const start of ['2026-01-01','2026-07-01']){
    assert.deepEqual(expansionEntries(start).filter(e=>lower.includes(e.competition)).map(e=>e.teams),[6,6,6,6])
    for(const c of lower){
      const pack=validatePack(expansionPack(start,c),start,c)
      assert.equal(pack.results.length,0);assert.equal(Object.keys(pack.clubs).length,6)
      assert(pack.rules.sources.length>=3)
    }
    assert(expansionPack(start,'NED.5.a').clubs['west-NED-8369350daa1d30f9aa05'])
    assert(!expansionPack(start,'NED.5.a').clubs['west-NED-4556da027c71775d1b2a'])
    const settings=Object.fromEntries(Object.entries(resolveSelection({'NED.4.a':'detailed'},start)).filter(([c])=>/^NED\.\d/.test(c)))
    for(const c of lower)assert.equal(settings[c],'database-only')
    const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
    const all=packs.flatMap(p=>Object.keys(p.clubs))
    assert.equal(new Set(all).size,all.length)
    const initial=create(packs,73,settings,options)
    const end=apply(initial,{type:'advance',through:'2028-07-01'})
    const edition=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===`${y}-${String(y+1).slice(-2)}`)
    if(start==='2026-01-01')for(const c of lower){
      assert(edition(c,2025).deferred);assert.equal(edition(c,2025).movements.length,0)
    }
    const exchangeCounts=[]
    for(const year of [2026,2027]){
      const high=upper.map(c=>edition(c,year)),low=lower.map(c=>edition(c,year))
      assert(high.every(e=>e.complete&&e.table.length===18))
      assert(low.every(e=>e.complete&&Object.keys(e.clubs).length===6&&e.fixtures.length===0))
      const annual=[]
      for(const [i,group] of [[0,3],[1,2]].entries()){
        const e=high[i],sources=group.map(j=>low[j])
        const up=sources.flatMap(g=>g.movements.filter(m=>m.kind==='promotion'&&m.target===e.competition))
        const down=e.movements.filter(m=>m.kind==='relegation'&&group.map(j=>lower[j]).includes(m.target))
        assert(up.length>=2&&up.length<=4);assert.equal(down.length,up.length);annual.push(up.length)
        assert.equal(e.fixtures.filter(f=>f.stage==='district-SF').length,8)
        assert.equal(e.fixtures.filter(f=>f.stage==='district-final').length,4)
        assert(e.table.slice(-2).every(r=>down.some(m=>m.club===r.club)))
        for(const m of [...down,...up])assert(edition(m.target,year+1).table?.some(r=>r.club===m.club)??!!edition(m.target,year+1).clubs[m.club])
        for(const g of sources)assert(g.movements.some(m=>m.kind==='promotion'&&m.target===e.competition))
      }
      exchangeCounts.push(annual)
      const members=Object.keys(settings).flatMap(c=>edition(c,year+1)?.table?.map(r=>r.club)??Object.keys(edition(c,year+1)?.clubs??{}))
      assert.equal(new Set(members).size,members.length)
    }
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'}).editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    console.log('PASS Netherlands feeders',start,'24 candidates, pair-geographic direct + two-legged playoff paths, two reciprocal rollovers, deterministic replay',JSON.stringify(exchangeCounts))
  }
}finally{await server.close()}
