import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {spanishFeederCodes,spanishFeederDirectory,spanishFeederRegion}=await server.ssrLoadModule('/src/engine/club/spainFeederData161.ts')
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
 const upperCodes=Array.from({length:5},(_,i)=>'ESP.4.'+(i+1))
 for(const start of ['2026-01-01','2026-07-01']){
  const settings=Object.fromEntries(Object.entries(resolveSelection({'ESP.4.1':'detailed'},start)).filter(([c])=>/^ESP\.\d/.test(c)))
  assert(spanishFeederCodes.every(c=>settings[c]==='database-only'))
  const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json')),start,c))
  const pools=packs.filter(p=>spanishFeederCodes.includes(p.competition)),directory=spanishFeederDirectory(start)
  assert.equal(pools.length,18);assert(pools.every(p=>Object.keys(p.clubs).length===5&&!p.results.length))
  assert.equal(directory.length,90)
  const initialIds=packs.flatMap(p=>Object.keys(p.clubs))
  assert.equal(new Set([...initialIds,...directory.map(c=>c.id)]).size,initialIds.length+directory.length)
  for(const p of pools)for(const id of Object.keys(p.clubs))assert.equal(spanishFeederRegion(id),Number(p.competition.split('.').at(-1)))
  for(const id of initialIds)assert(spanishFeederRegion(id),id)
  assert.equal(expansionEntries(start).filter(e=>spanishFeederCodes.includes(e.competition)).length,18)
  const initial=create(packs,73,settings,options),end=apply(initial,{type:'advance',through:'2029-07-01'})
  const get=(state,c,y)=>state.editions.find(e=>e.competition===c&&e.season===y+'-'+String(y+1).slice(-2))
  if(start==='2026-01-01')assert(spanishFeederCodes.every(c=>get(end,c,2025)?.deferred&&!get(end,c,2025)?.movements.length))
  let admissions=0
  for(const y of [2026,2027,2028]){
   const upper=upperCodes.map(c=>get(end,c,y)),lower=spanishFeederCodes.map(c=>get(end,c,y)),nextU=upperCodes.map(c=>get(end,c,y+1)),nextL=spanishFeederCodes.map(c=>get(end,c,y+1))
   const up=lower.flatMap(e=>e?.movements.filter(m=>m.kind==='promotion')??[])
   const down=end.editions.filter(e=>e.season===y+'-'+String(y+1).slice(-2)&&/^ESP\.[34]\./.test(e.competition)).flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&spanishFeederCodes.includes(m.target)))
   const fixtures=upper.flatMap(e=>e?.fixtures??[])
   assert.equal(up.length,27,JSON.stringify(upper.map(e=>e?.warnings)))
   assert.equal(down.length,27)
   assert.equal(fixtures.filter(f=>f.stage==='tercera-retention').length,4)
   assert.equal(fixtures.filter(f=>f.stage==='tercera-regional-SF').length,72)
   assert.equal(fixtures.filter(f=>f.stage==='tercera-regional-final').length,36)
   assert.equal(fixtures.filter(f=>f.stage==='tercera-national-final').length,18)
   assert(lower.every(e=>e.fixtures.length===0&&!e.table&&!e.champion&&[1,2].includes(e.movements.filter(m=>m.kind==='promotion').length)))
   assert(nextU.every(e=>e.table.length===18))
   for(const m of up){assert(nextU.find(e=>e.competition===m.target).table.some(r=>r.club===m.club));assert(!nextL.some(e=>e.clubs[m.club]))}
   for(const m of down){assert.equal(spanishFeederRegion(m.club),Number(m.target.split('.').at(-1)));assert(nextL.find(e=>e.competition===m.target).clubs[m.club]);assert(!nextU.some(e=>e.table.some(r=>r.club===m.club)))}
   for(const e of nextL){assert(Object.keys(e.clubs).length>=5);for(const id of Object.keys(e.clubs))assert.equal(spanishFeederRegion(id),Number(e.competition.split('.').at(-1)))}
   const all=[...nextL.flatMap(e=>Object.keys(e.clubs)),...nextU.flatMap(e=>e.table.map(r=>r.club))];assert.equal(all.length,new Set(all).size)
   admissions+=nextL.flatMap(e=>Object.keys(e.clubs)).filter(id=>directory.some(c=>c.id===id)).length
  }
  assert(admissions>0,'Regional directory must actually replenish depleted field')
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS Spain',start,'90 active, hidden reserve directory, actual 27-place format, exact territories and three rollovers')
 }
}finally{await server.close()}
