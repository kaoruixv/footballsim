import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {reconcileRussianCup}=await server.ssrLoadModule('/src/club/russianPyramidCup.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const aliases=JSON.parse(await readFile(new URL('../src/engine/club/russianCupIdentities.json',import.meta.url)))
 assert.equal(Object.keys(aliases).length,61)
 assert.equal(new Set(Object.values(aliases).map(v=>v.id)).size,61)
 for(const start of ['2026-01-01','2026-07-01']){
  const old=JSON.parse(await readFile(new URL('../src/engine/club/russianCup-'+start+'.json',import.meta.url)))
  const original=JSON.stringify(old),canon=id=>aliases[id]?.id??id
  const p=reconcileRussianCup(old,[])
  validatePack(p,start,'RUS.Cup')
  assert.equal(JSON.stringify(old),original,'legacy cup pack unchanged')
  assert.equal(Object.keys(p.clubs).length,Object.keys(old.clubs).length)
  assert.deepEqual(p.rules.pool,old.rules.pool.map(canon));assert.equal(new Set(p.rules.pool).size,69)
  for(const key of ['groups','r1','r2','historicalGroups'])if(old.rules[key])assert.deepEqual(p.rules[key],old.rules[key].map(group=>group.map(canon)))
  if(old.rules.alternative)assert.equal(p.rules.alternative,canon(old.rules.alternative))
  assert.deepEqual(p.results,old.results.map(g=>({...g,home:canon(g.home),away:canon(g.away)})))
  assert.deepEqual(p.rules.historicalStages,old.rules.historicalStages)
  const id=Object.keys(aliases).find(id=>old.clubs[id]),target=canon(id)
  const member={id:target,name:aliases[id].name,association:'RUS',elo:null,estimate:1300}
  const shared=reconcileRussianCup(old,[{competition:'RUS.3.gold',clubs:{[target]:member},estimates:{[target]:1300}}])
  assert.deepEqual(shared.clubs[target],member);assert.equal(shared.estimates[target],1300);assert(!shared.clubs[id])
  assert.equal(JSON.stringify(old),original)
  console.log('PASS',start,'canonical Cup pool, unchanged fixed draw/results and shared league identity')
 }
 const {expansionPack,expansionRules}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {create,apply,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const jul='2026-07-01',codes=['RUS.4.1','RUS.4.2','RUS.4.3','RUS.4.4'],sizes=[15,15,16,12]
 const settings=Object.fromEntries(codes.map(c=>[c,'background']))
 const packs=await new ClubDatabase().load(jul,settings,undefined,false)
 assert.equal(new Set(packs.flatMap(p=>Object.keys(p.clubs))).size,58)
 for(const [i,code] of codes.entries()){
  assert.equal(expansionPack('2026-01-01',code),undefined)
  assert.equal(expansionRules(jul)[code].size,sizes[i]);assert(!expansionRules(jul)[code].promotion)
  assert.equal(Object.keys(packs[i].estimates).length,sizes[i]);assert.equal(packs[i].results.length,[98,99,112,84][i])
 }
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9'}
 const initial=create(packs,19,settings,options)
 assert(initial.editions.every(e=>!e.deferred&&!e.champion&&!e.movements.length))
 assert.equal(initial.editions.flatMap(e=>e.fixtures.filter(f=>f.source==='historical')).length,393)
 const advanced=apply(initial,{type:'advance',through:'2027-12-31'})
 for(const [i,code] of codes.entries()){
  const e=advanced.editions.find(e=>e.competition===code&&e.season==='2027')
  assert(e?.complete,e?.warnings.join('; '));assert.equal(e.table.length,sizes[i]);assert(!e.movements.length)
  assert(e.table.every(r=>r.played===(i===3?32:(sizes[i]-1)*2)))
  assert(e.fixtures.every(f=>f.source!=='historical'&&f.date>=jul))
 }
 const dual=await new ClubDatabase().load(jul,{...settings,'RUS.Cup':'background'},undefined,false)
 const linked=dual.find(p=>p.competition==='RUS.Cup');assert(linked.rules.pool.some(id=>packs.some(p=>Object.hasOwn(p.clubs,id))))
 assert(!linked.rules.pyramid,'full-pyramid dynamic cup remains gated until Division A fields join')
 const {russianFirstLeagueCandidates}=await server.ssrLoadModule('/src/engine/club/russianDivisionA.ts')
 const spring=['a','b','c','d','e','f','g','h','i','j']
 assert.deepEqual(russianFirstLeagueCandidates(['d','e','f'],spring,()=>true),{direct:['a','b'],tie:['d','c']})
 assert.deepEqual(russianFirstLeagueCandidates(['a','c','e'],spring,()=>true),{direct:['a','b','c'],tie:[]})
 assert.deepEqual(russianFirstLeagueCandidates(['d','e','f'],spring,id=>id!=='c'),{direct:['a','b'],tie:['d','e']})
 assert.deepEqual(russianFirstLeagueCandidates(['d','e','f'],spring,id=>id!=='a'),{direct:['b','c','d'],tie:[]})
 const aCodes=['RUS.3.gold','RUS.3.silver']
 const aSettings=Object.fromEntries(aCodes.map(c=>[c,'background']))
 const aPacks=await new ClubDatabase().load(jul,aSettings,undefined,false)
 assert.equal(aPacks.reduce((n,p)=>n+Object.keys(p.estimates).length,0),18)
 const aInitial=create(aPacks,19,aSettings,options)
 const autumn=apply(aInitial,{type:'advance',through:'2026-12-31'})
 const gs=autumn.editions.filter(e=>aCodes.includes(e.competition)&&e.season==='2026-27')
 assert.equal(gs.length,2)
 const gold=gs.find(e=>e.competition===aCodes[0]),silver=gs.find(e=>e.competition===aCodes[1])
 assert.equal(gold.phaseTables.autumn.length,10);assert.equal(silver.phaseTables.autumn.length,8)
 assert.equal(gold.phaseTables.spring.length,10);assert.equal(silver.phaseTables.spring.length,8)
 assert.equal(gold.movements.length,4);assert.equal(silver.movements.length,4)
 assert(gold.phaseTables.autumn.slice(-4).every(r=>silver.phaseTables.spring.some(s=>s.club===r.club)))
 assert(silver.phaseTables.autumn.slice(0,4).every(r=>gold.phaseTables.spring.some(s=>s.club===r.club)))
 const aAdvanced=apply(aInitial,{type:'advance',through:'2027-12-31'})
 const aStepped=apply(autumn,{type:'advance',through:'2027-12-31'})
 for(const code of aCodes){
   const e=aAdvanced.editions.find(e=>e.competition===code&&e.season==='2026-27')
   const n=aAdvanced.editions.find(e=>e.competition===code&&e.season==='2027-28')
   assert(e.complete);assert(n);assert.equal(n.field.length,e.field.length)
   assert.deepEqual(e,aStepped.editions.find(x=>x.competition===code&&x.season===e.season))
 }
 console.log('PASS July Division A: 18 opening clubs, both phases, four-for-four exchanges and stepped replay')
 const allSettings={...settings,...aSettings,'RUS.Cup':'background'}
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const resolved=resolveSelection(allSettings,jul)
 const feederCodes=['RUS.5.golden-ring','RUS.5.siberia','RUS.5.ural-west-siberia']
 for(const c of feederCodes)assert.equal(resolved[c],'database-only')
 const originalFetch=globalThis.fetch
 globalThis.fetch=async url=>new Response(await readFile(new URL('../club-data/'+String(url).split('/clubs/')[1],import.meta.url)),{headers:{'Content-Type':'application/json'}})
 try{
   const allPacks=await new ClubDatabase().load(jul,resolved,undefined,false)
   assert(allPacks.find(p=>p.competition==='RUS.Cup').rules.pyramid)
   assert.equal(allPacks.filter(p=>feederCodes.includes(p.competition)).reduce((n,p)=>n+Object.keys(p.clubs).length,0),30)
   const allInitial=create(allPacks,19,resolved,{...options,russianCupDraw:'opening-field-v1'})
   const later=apply(allInitial,{type:'advance',through:'2027-12-31'})
   const goldFirst=later.editions.find(e=>e.competition==='RUS.3.gold'&&e.season==='2026-27')
   const firstLeague=later.editions.find(e=>e.competition==='RUS.2'&&e.season==='2026-27')
   const up=goldFirst.movements.filter(m=>m.target==='RUS.2')
   const down=firstLeague.movements.filter(m=>m.target==='RUS.3.gold')
   assert(up.length>=2&&up.length<=3);assert.equal(down.length,up.length)
   const nextGold=later.editions.find(e=>e.competition==='RUS.3.gold'&&e.season==='2027-28')
   assert(down.every(m=>nextGold.field.includes(m.club))&&up.every(m=>!nextGold.field.includes(m.club)))
   console.log('PASS linked T2 exchange',up.length,'promotions and relegations, three dated database-only feeder fields')
   const cup=later.editions.find(e=>e.competition==='RUS.Cup'&&e.season==='2027-28')
   assert(cup?.fixtures.some(f=>f.stage==='regions-qual-1')&&!cup.deferred,'projected Cup Regions field')
 }finally{globalThis.fetch=originalFetch}
 const {russianPyramidEntrants,russianProfessionalRegions,russianPyramidSenior}=await server.ssrLoadModule('/src/engine/club/russianCup.ts')
 // A controlled test uses the provisional Division A evidence without exposing it in the runtime catalogue.
 const evidence=(await readFile(new URL('../research/russia160/membership-fields.csv',import.meta.url),'utf8')).split(/\r?\n/).slice(1).map(l=>l.split(',').slice(0,5))
 const prospective=russianProfessionalRegions.map(code=>({competition:code,clubs:Object.fromEntries(evidence.filter(([date,c,,,status])=>date===jul&&c===code&&['dated-field','declared-provisional'].includes(status)).map(([,,id,name])=>[id,{id,name,association:'RUS',elo:null}])),estimates:{}}))
 const old=JSON.parse(await readFile(new URL('../src/engine/club/russianCup-'+jul+'.json',import.meta.url)))
 const future=reconcileRussianCup(old,prospective)
 assert.equal(future.rules.pyramid.version,'regional-membership-v1')
 const clubs=Object.assign({},future.clubs,...prospective.map(p=>p.clubs)), current=new Map(prospective.map(p=>[p.competition,p]));
 const plan=future.rules.pyramid
 const entrants=russianPyramidEntrants(current,clubs,{},plan,[],[],19,'2027-28');assert(entrants&&entrants.length>=56&&new Set(entrants).size===entrants.length)
 const pro=prospective.flatMap(p=>Object.keys(p.clubs)).filter(id=>russianPyramidSenior(clubs[id],{}))
 assert(pro.every(id=>entrants.includes(id)));assert(entrants.every(id=>pro.includes(id)||plan.invited.includes(id)))
 assert(entrants.filter(id=>!pro.includes(id)).length<=16)
 assert.deepEqual(russianPyramidEntrants(current,clubs,{},plan,[],[],19,'2027-28'),entrants)
 const missing=new Map(current);missing.delete('RUS.3.gold');assert.equal(russianPyramidEntrants(missing,clubs,{},plan,[],[],19,'2027-28'),undefined)
 assert.equal(russianPyramidEntrants(current,clubs,{},plan,[pro[0]],[],19,'2027-28'),undefined,'duplicate tier membership must defer')
 console.log('PASS future cup field: all eligible professional main teams, <=16 specific invitations, deterministic; missing or duplicate fields rejected')
 console.log('PASS July Division B: 58 rated clubs, all four groups, projected next season incl. Group 4 split; no unverified exchanges')
}finally{await server.close()}
