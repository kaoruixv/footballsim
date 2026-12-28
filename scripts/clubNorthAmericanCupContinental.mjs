import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {reviewedDomesticPool,resolveContinentalAccess}=await server.ssrLoadModule('/src/engine/club/global/continental.ts')
 const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  const settings={'USA.Cup':'background','CAN.Cup':'background','USA.USLCup':'background','CAN.1':'background','CCAF.cc':'background'}
  const packs=await new ClubDatabase().load(start,settings),cup=packs.find(p=>p.competition==='CCAF.cc')
  const initial=create(packs,381,settings,opts)
  const finished=apply(initial,{type:'advance',through:'2027-01-01'})
  const cal=new Calendar(finished);cal.editions.push(...finished.editions)
  const early=new Calendar(initial);early.editions.push(...initial.editions)
  for(const competition of ['USA.Cup','CAN.Cup']){
   const source=finished.editions.find(e=>e.competition===competition&&e.season==='2026')
   const final=source.fixtures.find(f=>f.stage==='final')
   const winner=source.champion,runner=final.home===winner?final.away:final.home
   const route=reviewedDomesticPool(start,competition,'2026','cup-qualifiers','cup')
   assert(route)
   const plan={competition:'CCAF.cc',year:2027,confederation:'CONCACAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only: cup winner with runner-up fallback',
    pools:[route.pool],slots:[{stage:'first round',pool:'cup',rank:1,source:'QA',passDown:true}],domestic:{cup:route.link}}
   assert.equal(resolveContinentalAccess(early,cup,plan),undefined)
   assert.deepEqual(resolveContinentalAccess(cal,cup,plan).map(x=>x.club),[winner])
   assert.deepEqual(resolveContinentalAccess(cal,cup,{...plan,excluded:[winner]}).map(x=>x.club),[runner])
   // A prior route taking the winner triggers the explicit runner-up fallback.
   assert.deepEqual(resolveContinentalAccess(cal,cup,{...plan,expected:2,slots:[{...plan.slots[0],passDown:false},plan.slots[0]]}).map(x=>x.club),[winner,runner])
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,excluded:[winner,runner]}),undefined)
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,licensed:[]}),undefined)
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,year:2026}),undefined)
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,pools:[{...route.pool,members:route.pool.members.slice(1)}]}),undefined)
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,affiliations:{[winner]:'UEFA'}}),undefined)
   const direct=reviewedDomesticPool(start,competition,'2026','champion','cup')
   assert.equal(resolveContinentalAccess(cal,cup,{...plan,excluded:[winner],pools:[direct.pool],domestic:{cup:direct.link}}),undefined)
  }
  const cpl=finished.editions.find(e=>e.competition==='CAN.1'&&e.season==='2026')
  const canadian=finished.editions.find(e=>e.competition==='CAN.Cup'&&e.season==='2026')
  const final=canadian.fixtures.find(f=>f.stage==='final')
  const cplChampion=reviewedDomesticPool(start,'CAN.1','2026','champion','playoff')
  const canadaCup=reviewedDomesticPool(start,'CAN.Cup','2026','cup-qualifiers','cup')
  const cplTable=reviewedDomesticPool(start,'CAN.1','2026','table','shield')
  const routes=[cplChampion,canadaCup,cplTable]
  const priority={competition:'CCAF.cc',year:2027,confederation:'CONCACAF',policy:'explicit-frozen-scenario',expected:3,ruleSource:'QA: reported 2027 Canadian priority, not a complete access list',
    pools:routes.map(r=>r.pool),domestic:Object.fromEntries(routes.map(r=>[r.pool.id,r.link])),
    slots:routes.map((r,i)=>({stage:'round_one',pool:r.pool.id,rank:1,source:'QA',passDown:i>0}))}
  const canNominee=canadian.champion===cpl.champion?(final.home===canadian.champion?final.away:final.home):canadian.champion
  const tableNominee=cpl.table.find(r=>![cpl.champion,canNominee].includes(r.club)).club
  assert.deepEqual(resolveContinentalAccess(cal,cup,priority).map(x=>x.club),[cpl.champion,canNominee,tableNominee])
  assert.equal(reviewedDomesticPool(start,'USA.USLCup','2026','champion'),undefined)
  clubEngine.validate(JSON.parse(JSON.stringify(finished)),start,settings)
  console.log('PASS',start,'actual Open Cup / Canadian Championship champions, runner-up fallback, stable affiliation, cutoff, licence, USL Cup exclusion')
 }
}finally{await server.close()}
