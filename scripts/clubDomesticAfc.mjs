import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const originalFetch=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try {
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion,leaguePhases}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {expansionPack,expansionRules}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const jan='2026-01-01',jul='2026-07-01'
  const db=new ClubDatabase()
  for(const code of ['CHN.3','KOR.3','KOR.4','JPN.4'])assert.equal(expansionPack(jan,code),undefined)
  const open=async codes=>{
    const settings=resolveSelection(codes,jul)
    return create(await db.load(jul,settings),41,settings,opts)
  }
  const ed=(s,c,y)=>s.editions.find(e=>e.competition===c&&e.season===y)
  const china=await open({'CHN.3':'detailed'})
  const first=ed(china,'CHN.3','2026')
  assert(first.deferred&&!first.champion&&!first.movements.length)
  assert(first.fixtures.every(f=>f.date>=jul&&f.source!=='historical'&&['north','south'].includes(f.stage)))
  const end=apply(china,{type:'advance',through:'2028-12-31'})
  const regions=expansionRules(jul)['CHN.3'].regionalGroups
  for(const y of ['2027','2028']){
    const e=ed(end,'CHN.3',y)
    assert(e.complete&&e.champion&&e.table.length===24)
    assert.equal(e.fixtures.length,360);assert(e.table.every(r=>r.played===30))
    assert.equal(e.fixtures.filter(f=>f.stage==='north').length,132)
    assert.equal(e.fixtures.filter(f=>f.stage==='south').length,132)
    for(const stage of ['championship','retention-a','retention-b']){
      assert.equal(e.fixtures.filter(f=>f.stage===stage).length,32)
      assert(e.fixtures.filter(f=>f.stage===stage).every(f=>regions[0].includes(f.home)!==regions[0].includes(f.away)))
      const rows=e.phaseTables[stage]
      assert.equal(rows.length,8)
      assert(rows.every(r=>r.played===30))
    }
    assert.deepEqual(e.splits.map(g=>g.length),[8,8,8])
    assert.equal(new Set(e.splits.flat()).size,24)
    assert.equal(e.champion,e.phaseTables.championship[0].club)
    assert.equal(e.movements.length,0)
    assert.equal(leaguePhases(e).completedRounds[0].groups.length,2)
    assert.equal(leaguePhases(e).current.groups.length,3)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  assert.deepEqual(apply(apply(china,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,end.editions)
  console.log('PASS China regional games, carried points, three final pools, opening cutoff and save replay')
  const korea=await open({'KOR.4':'detailed','KOR.K34Championship':'detailed'})
  const k=apply(korea,{type:'advance',through:'2029-12-31'})
  for(const tier of [3,4]){
    const c='KOR.'+tier
    assert(ed(korea,c,'2026').deferred)
    for(const year of ['2027','2028']){
      const e=ed(k,c,year)
      assert(e.complete&&e.table.length===(tier===3?14:13))
      assert(e.table.every(r=>r.played===(tier===3?26:24)))
      assert(!e.movements.length)
    }
  }
  assert(ed(korea,'KOR.K34Championship','2026').deferred)
  for(const y of ['2027','2028']){
    const cup=ed(k,'KOR.K34Championship',y)
    assert(cup.complete&&cup.champion&&Object.keys(cup.clubs).length===27)
    assert.equal(cup.fixtures.length,26)
    for(const [stage,count] of [['R1',11],['R16',8],['QF',4],['SF',2],['final',1]])
      assert.equal(cup.fixtures.filter(f=>f.stage===stage).length,count)
    assert.equal(cup.movements.length,0)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(k)),k.start,k.settings)
  const j=apply(await open({'JPN.4':'detailed'}),{type:'advance',through:'2029-07-01'})
  for(const y of ['2026-27','2027-28','2028-29']){
    const e=ed(j,'JPN.4',y)
    assert(e.complete&&e.table.length===16&&e.table.every(r=>r.played===30))
    assert(!e.movements.length)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(j)),j.start,j.settings)
  console.log('PASS K3/K4 and JFL full seasons, licence holds and save validation')
} finally{globalThis.fetch=originalFetch;await server.close()}
