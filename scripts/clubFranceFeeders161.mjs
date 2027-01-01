import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  const settings=Object.fromEntries(Object.entries(resolveSelection({'FRA.4.a':'detailed'},start)).filter(([c])=>/^FRA\.\d/.test(c)))
  const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
  const pools=packs.filter(p=>p.tier===5);assert.equal(pools.length,8);assert.equal(pools.flatMap(p=>Object.keys(p.clubs)).length,24)
  assert(pools.every(p=>settings[p.competition]==='database-only'&&p.results.length===0))
  const initial=create(packs,73,settings,options),end=apply(initial,{type:'advance',through:'2028-07-01'})
  const editions=(tier,y)=>end.editions.filter(e=>e.competition.startsWith(`FRA.${tier}.`)&&e.season===`${y}-${String(y+1).slice(-2)}`)
  if(start==='2026-01-01')assert(editions(5,2025).every(e=>e.deferred&&!e.movements.length))
  for(const y of [2026,2027]){
   const upper=editions(4,y),lower=editions(5,y),nextU=editions(4,y+1),nextL=editions(5,y+1)
   const up=lower.flatMap(e=>e.movements.filter(m=>m.kind==='promotion')),down=upper.flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith('FRA.5.')))
   const contraction=start==='2026-07-01'&&y===2026
   assert.equal(up.length,8);assert.equal(down.length,contraction?9:8)
   assert(lower.every(e=>e.fixtures.length===0&&!e.table&&!e.champion&&e.movements.filter(m=>m.kind==='promotion').length===1))
   assert(nextU.every(e=>Object.keys(e.clubs).length===16));assert.equal(nextL.flatMap(e=>Object.keys(e.clubs)).length,start==='2026-07-01'?25:24)
   for(const m of up){assert(nextU.find(e=>e.competition===m.target)?.clubs[m.club]);assert(!nextL.some(e=>e.clubs[m.club]))}
   for(const m of down){assert(nextL.find(e=>e.competition===m.target)?.clubs[m.club]);assert(!nextU.some(e=>e.clubs[m.club]))}
   const all=[...nextL,...nextU].flatMap(e=>Object.keys(e.clubs));assert.equal(all.length,new Set(all).size)
  }
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'}).editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS France 24-club opening feeder pool, eight admissions, eligible exchange and two rollovers',start)
 }
}finally{await server.close()}
