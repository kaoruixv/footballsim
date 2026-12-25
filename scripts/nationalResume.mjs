import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
const server=await createServer({cacheDir:'node_modules/.vite-national-'+process.pid,server:{middlewareMode:true,hmr:false,watch:null,ws:false},optimizeDeps:{noDiscovery:true}})
const load=x=>server.ssrLoadModule('/src/'+x+'.ts')
try{
 const [ctx,world,calendar,sim,{reviewNationalHistory:review},tasks]=await Promise.all(
   ['engine/simulationContext','engine/worldBuilder','engine/calendarAdvance','engine/simulator','save/nationalIdentities','engine/timelineTasks'].map(load))
 const start=year=>ctx.startTimeline(()=>world.createCustomYearState(year),20301231)
 let state={...start(2022),forward:{start:2022,end:2034,seed:4088104635,allEnabled:false,background:true}}
 while(state.forward){
   state=calendar.advanceSeason(state)
   const saved=review(structuredClone(state))
   if(!isDeepStrictEqual(state,saved)){
     console.error('Reload drift',state.currentYear,Object.keys(state).filter(k=>!isDeepStrictEqual(state[k],saved[k])))
     for(const [i,t] of state.tournaments.entries()){
       const newer=saved.tournaments[i]
       if(!isDeepStrictEqual(t,newer))console.error(t.name,Object.keys(t).filter(k=>!isDeepStrictEqual(t[k],newer[k])))
     }
     throw Error('Reload changed a new timeline')
   }
 }
 assert.equal(state.currentYear,2034)
 const mixed=state.tournaments.filter(t=>t.year>=2031&&sim.getAllTournamentMatches(t).some(m=>m.matchYear<=2030))
 assert(mixed.length>0)
 console.log('Fast-forward through 2034 and reload after each season',state.tournaments.length,'editions',mixed.length,'mixed')
 const next=calendar.simulateCalendarYear(start(1958),true)
 const cup=next.tournaments.find(t=>t.type==='WORLD_CUP')
 const tie=cup.playoffMatches[0]
 assert(tie.played&&cup.championId&&cup.participantIds.includes(tie.winnerId))
 tasks.encodeTimeline(next,next.tournaments.map(()=>null))
 // Exercise the withdrawal branch independently of changes to the seeded draw.
 const qualificationZones=cup.qualificationZones.map(z=>z.zoneStageType==='AFRO_ASIA_1958'
   ? {...z,groups:z.groups.map(g=>({...g,nationIds:[],matches:[],officialTable:[],withdrawnIds:['sudan']}))} : z)
 const pending={...cup,status:'QUALIFYING',playoffPhase:'PENDING',playoffMatches:[],qualificationZones}
 const result=sim.drawQualificationPlayoffs(pending,next.nations)
 const walk=result.playoffMatches.find(m=>m.resolution==='WALKOVER')
 assert(walk?.winnerId&&walk.played&&!walk.stats&&!walk.goals?.length&&!walk.awayId)
 assert.equal(walk.winnerId,walk.homeId)
 tasks.encodeTimeline({...next,tournaments:[],activeTournament:result},[])
 qualificationZones.find(z=>z.zoneStageType==='AFRO_ASIA_1958').groups[0].withdrawnIds=[]
 assert.throws(()=>sim.drawQualificationPlayoffs(pending,next.nations),/playoff draw stopped/)
 console.log('1958 playoff walkover, finals and save passed',walk.winnerId)
}finally{await server.close()}
