import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const load=f=>server.ssrLoadModule('/src/engine/'+f+'.ts')
const original=Math.random
try{
 const [sim,sq,world,events,duration,rules,exposure]=await Promise.all(['simulator','squads','worldBuilder','matchEvents','matchDuration','resultRules','scoringExposure'].map(load))
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
 let seed=301483
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 Math.random=random
 const states=new Map()
 const state=y=>{if(!states.has(y))states.set(y,world.createCustomYearState(y));return states.get(y)}
 const squad=(id,y,c,susp)=>sq.getSquadForNation(state(y).nations[id],y,c,{},susp)
 for(const y of [2025,2026,2027,2028,2040,2100]){
  assert.equal(squad('portugal',y).some(p=>p.id==='por_cronaldo'),y<=2026)
  assert.equal(squad('argentina',y).some(p=>p.id==='arg_messi'),y<=2026)
  assert(!squad('france',y).some(p=>p.id==='fra_griezmann'))
 }
 assert(squad('france',2024).some(p=>p.id==='fra_griezmann'))
 assert.equal(squad('brazil',2002,'WORLD_CUP').filter(p=>p.sourceId==='P-62722').length,1)
 for(const [id,y,pid] of [['brazil',1950,'P-28983'],['argentina',1982,'P-15637'],['mexico',1986,'P-93110'],['brazil',2002,'P-29601'],['south_africa',2002,'P-99521']])
  assert(squad(id,y,'WORLD_CUP').some(p=>p.sourceId===pid),id+' '+y)
 assert.equal(squad('south_africa',2002,'WORLD_CUP').filter(p=>p.position==='MF').length,10)
 for(const y of [1936,1984,1988,1992,1996,2020,2021,2024,2028,2100]){
  for(const n of Object.values(state(y).nations).filter(n=>n.active)){
   const players=squad(n.id,y,'OLYMPICS')
   if(y>=2031)assert(players.length>=11 && players.some(p=>p.position==='GK'))
   else assert(players.every(p=>p.isReal&&p.source!=='generated'))
   if(y>=1992){
    assert(players.every(p=>p.birthDate))
    assert(players.filter(p=>p.birthDate<sq.olympicCutoff(y)).length<=(y===1992?0:3))
   }
  }
 }
 assert(!squad('argentina',1984,'OLYMPICS').some(p=>p.id==='arg_maradona'))
 assert(!squad('argentina',1988,'OLYMPICS').some(p=>p.id==='arg_maradona'))
 const banned=new Set(squad('france',2024).filter(p=>p.position==='GK').map(p=>'france::'+p.name))
 const back=squad('france',2024,undefined,banned)
 assert(back.every(p=>p.isReal&&!banned.has('france::'+p.name)))
 if(!back.some(p=>p.position==='GK'))assert(!sq.planLineup(state(2024).nations.france,2024,undefined,0,banned).appearances.length)
 const plan=off=>({appearances:off?[{off}]:[],incidents:[]})
 const rates=off=>exposure.scoringExposure([plan(off),plan()],[1,1])
 assert(rates(30).regulation[0]<rates(88).regulation[0])
 assert.equal(rates(30).extra[0],.86)
 const ids=['italy','france']
 const starters=ids.map(id=>sq.onPitch(sq.planLineup(state(2024).nations[id],2024,'EUROS',0),0))
 for(const short of [0,1]){
  const sides=starters.map((s,i)=>i===short?s.slice(0,-1):s)
  const kicks=[],pools=[]
  let kick=0
  Math.random=()=>{kick++;return kick===46?0:.5}
  sim.playShootout(ids,sides,kicks,pools)
  assert.equal(kicks.length,24)
  for(const [i,p] of pools.entries()){
   assert.equal(p.excluded.length,Number(i!==short))
   assert.equal(p.order.length,10)
   const taken=kicks.filter(k=>k.teamId===p.teamId)
   assert.equal(taken[0].takerId,taken[10].takerId)
  }
  Math.random=random
 }
 assert.throws(()=>sim.playShootout(ids,starters.map(s=>s.filter(p=>p.position!=='GK')),[]))
 console.log('Retirements, historical identities, Olympic limits, suspended keepers, dismissal exposure and forced sudden death passed')
 const cases=[['EUROS',2004],['WORLD_CUP',2002],['WORLD_CUP',2022],['EUROS',2024],['WORLD_CUP',1934],['WORLD_CUP',1994],['COPA_AMERICA',2024],['WORLD_CUP',2018],['EUROS',2004,true],['WORLD_CUP',2026,true]]
 const counts={matches:0,red:0,injuries:0,short:0,emergency:0,own:0,extra:0,silver:0,shootouts:0,repeats:0,misses:0,zeroCorners:0,zeroShots:0}
 for(let i=0;i<Number(process.argv[2]??100000);i++){
  const [type,y,legs]=cases[i%cases.length],{settings,nations}=state(y)
  const ids=['italy',i%20===2?'san_marino':'france']
  const m={id:'laws',homeId:ids[0],awayId:ids[1],stage:legs?'QUAL':'SF'}
  const tie=legs?{first:{...m,homeId:ids[1],awayId:ids[0],played:true,homeScore:i%3,awayScore:i%2},confederation:'UEFA'}:{}
  const {updatedMatch:r}=sim.simulateMatch(m,nations,[],y,{...settings,matchModel:i%3===0?'calibrated':'classic'},true,type,undefined,undefined,tie)
  const end=duration.matchDuration(r),stats=r.stats,law=rules.decision(m,type,y,true,tie)
  counts.matches++
  if(r.wentToExtraTime){assert.equal(law.margin(...r.regulation),0);counts.extra++}
  if(r.decidedBy==='SILVER_GOAL'){assert.equal(end,105);counts.silver++}
  if(y===2004&&end>105)assert.equal(law.margin(...ids.map(id=>r.goals.filter(g=>g.teamId===id&&g.minute<=105).length)),0)
  if(r.decidedBy==='GOLDEN_GOAL')assert.equal(r.goals.filter(g=>g.minute>90).length,1)
  if(stats.teamOnly){
   assert(!stats.lineups&&!stats.manOfTheMatch&&!r.cards.length&&!r.penalties.length&&!r.shootout.length)
   assert(r.goals.every(g=>g.teamOnly&&!g.scorerId&&!g.assistId))
   continue
  }
  for(const e of [...r.cards,...r.penalties,...r.goals,...stats.savedShots,...stats.incidents])assert(e.minute>=1&&e.minute<=end)
  for(const id of ids){
   const team=stats.lineups[id],pitch=t=>team.filter(p=>p.on<=t&&t<(p.off??121))
   const active=(pid,t)=>pitch(t).some(p=>p.playerId===pid)
   const changes=stats.incidents.filter(e=>e.kind==='substitution'&&e.teamId===id)
   const rule=sq.changeRules(y,type)
   const max=rule.limit+Number(end>90&&rule.extra)+Number(rule.reserveKeeper&&changes.some(e=>team.find(a=>a.playerId===e.replacementId)?.keeperFrom===e.minute))
   assert(changes.length<=max)
   assert(new Set(changes.filter(e=>e.minute!==46&&e.minute<=90).map(e=>e.minute)).size<=rule.windows)
   assert.equal(new Set(team.map(p=>p.playerId)).size,team.length)
   assert.equal(pitch(0).length,11)
   for(const p of team){
    assert(p.on<(p.off??121)&&p.on<=end)
    const field=pitch(p.off??p.on)
    assert(field.length>=7&&field.length<=11)
    assert.equal(field.filter(k=>k.keeperFrom<=(p.off??p.on)).length,1)
   }
   for(const e of changes)assert(active(e.replacementId,e.minute)&&!active(e.playerId,e.minute))
   for(const c of r.cards.filter(c=>c.teamId===id&&c.type==='RED')){counts.red++;assert(!active(c.playerId,c.minute))}
   for(const e of stats.incidents.filter(e=>e.teamId===id&&e.kind==='injury')){
    counts.injuries++
    if(e.forcedExit){assert(!active(e.playerId,e.minute));if(!changes.some(c=>c.playerId===e.playerId))counts.short++}
    if(e.emergencyKeeper)counts.emergency++
   }
   const goals=r.goals.filter(g=>g.teamId===id)
   assert.equal(goals.length,id===r.homeId?r.homeScore:r.awayScore)
   for(const g of goals){
    if(g.isOwnGoal){counts.own++;assert(g.responsibleTeamId!==id&&!g.assistName);continue}
    assert(active(g.scorerId,g.minute))
    if(g.assistName)assert(g.assistId!==g.scorerId&&active(g.assistId,g.minute))
   }
   for(const g of r.goals.filter(g=>g.responsibleTeamId===id))assert(active(g.scorerId,g.minute))
   const kicks=r.penalties.filter(k=>k.teamId===id)
   if(kicks.length>1)counts.repeats++
   for(const k of kicks){assert(active(k.takerId,k.minute));if(k.outcome!=='scored')counts.misses++}
   for(const k of r.penalties.filter(k=>k.teamId!==id))assert(pitch(k.minute).some(p=>p.playerId===k.keeperId&&p.keeperFrom<=k.minute))
   if(r.shootout.length){
    const pool=r.shootoutPools.find(p=>p.teamId===id)
    assert.equal(pool.order.length,r.shootoutPools.find(p=>p.teamId!==id).order.length)
    assert(pool.order.includes(pool.keeperId))
    assert.equal(new Set(pool.order).size,pool.order.length)
    r.shootout.filter(k=>k.teamId===id).forEach((k,j)=>assert(active(k.takerId,end)&&pool.order[j%pool.order.length]===k.takerId))
   }
  }
  if(r.shootout.length)counts.shootouts++
  if(!stats.homeCorners||!stats.awayCorners)counts.zeroCorners++
  if(!stats.homeShots||!stats.awayShots)counts.zeroShots++
  assert.deepEqual(events.liveMatchStats(r,end,end+1).slice(1),events.liveMatchStats(r,end,end).slice(1))
 }
 console.log(counts)
 const custom=state(2024)
 const cup=sim.createTournament(2024,'EUROS',custom.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')
 const final=sim.runFixtures(cup,custom.nations,custom.settings,{mode:'instant'})
 const snapshot=JSON.parse(JSON.stringify({...custom,settings:{...custom.settings,matchModel:'classic'},nations:final.updatedNations,tournaments:[final.updatedTournament]}))
 validateTimeline(snapshot)
 const fixture=snapshot.tournaments[0].groups[0].matches[0]
 const side=fixture.strengthBreakdown[0]
 side.effective='invalid'
 assert.throws(()=>validateTimeline(snapshot),/strength/)
 const poolSet=sim.getAllTournamentMatches(snapshot.tournaments[0]).find(m=>m.shootoutPools)
 if(poolSet){
   side.effective=1500
   poolSet.shootoutPools[0].order[0]='invalid'
   assert.throws(()=>validateTimeline(snapshot),/shootout/)
 }
 console.log('Result validation and invalid evidence checks passed')
 if(counts.matches>=100000)assert(Object.values(counts).every(n=>n>0))
}finally{Math.random=original;await server.close()}
