import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'node_modules/.vite-all-imports',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const [sim,ctx,w,save,{SCENARIO_PRESETS},mg,sq]=await Promise.all(['engine/simulator','engine/simulationContext','engine/worldBuilder','save/normalize','data/scenarios','engine/management','engine/nationalRoster'].map(x=>server.ssrLoadModule('/src/'+x+'.ts')))
 const clone=x=>JSON.parse(JSON.stringify(x))
 let runs=0
 function check(label,fn){
  const world=ctx.startTimeline(fn,20301231)
  const year=world.currentYear
  const [home,away]=Object.values(world.nations).filter(n=>n.active).slice(0,2)
  const play=state=>{let m;ctx.runCommand(state,b=>{
   m=sim.simulateFriendlyMatch(home.id,away.id,b.nations,year,b.settings)
   return b
  });return clone(m)}
  world.settings.management={enabled:true,teams:{[home.id]:{formation:'4-3-3'}}}
  const expected=play(structuredClone(world))
  assert(expected.played)
  for(const version of [6,7])for(const serialization of ['json','clone']){
   const x=serialization==='clone'?structuredClone(world):clone(world)
   x.backupVersion=version
   if(version===6)delete x.nationalPolicy
   const plan=x.settings.management.teams[home.id]
   plan.captain='gen_norway_253_15';plan.bench=['db_norway_2025_0','bad/cover/1'];plan.penaltyTaker='verified-999'
   const untouched=structuredClone(x)
   const result=save.normalizeTimelineState(x)
   assert.deepEqual(x,untouched)
   assert(!/gen_norway|db_norway|cover|verified-999/.test(JSON.stringify(result.settings.management)))
   const game=play(result)
   assert.deepEqual(game,expected)
   if(game.stats.teamOnly)assert(!game.stats.lineups&&!game.stats.manOfTheMatch)
   else for(const [team,apps] of Object.entries(game.stats.lineups)){
     const pool=new Map(sq.datedRoster(sq.fixtureAssociation(world.nations[team],world.nations[team===home.id?away.id:home.id]),year).map(p=>[p.id,p.name]))
     for(const p of apps)assert(!p.generated&&p.name===pool.get(p.playerId))
   }
   runs++
  }
  console.log(label,year,home.id,away.id,expected.homeScore,expected.awayScore,!!expected.stats.teamOnly)
 }
 for(const p of SCENARIO_PRESETS)check(p.id,()=>sim.createInitialState(p))
 for(let y=1904;y<=2027;y++)for(const disableWw2 of [true,false])for(const includeHistoricalBorders of [true,false])for(const all211Immediate of (y>=1993?[true,false]:[false])){
   check([disableWw2,includeHistoricalBorders,all211Immediate].map(Number).join(''),()=>w.createCustomYearState(y,{disableWw2,includeHistoricalBorders,all211Immediate}))
 }
 assert.equal(runs,2580)
 console.log('PASS',runs)
}finally{await server.close()}
