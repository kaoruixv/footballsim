// Run with an optional extracted reference checkout, e.g. node scripts/longTimeline.mjs ../baseline
import {createServer} from 'vite'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const server=await createServer({root:resolve(process.argv[2]??'.'),configFile:false,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
  const [ctx,w,cal,save,sim]=await Promise.all(['engine/simulationContext','engine/worldBuilder','engine/calendarAdvance','save/validate','engine/simulator'].map(load))
  let state=ctx.startTimeline(()=>w.createCustomYearState(1986),729)
  let ms=0, matches=0
  for(let i=0;i<40;i++){
    const before=state.tournaments.length
    const start=performance.now()
    const next=ctx.runCommand(state,s=>cal.simulateCalendarYear(s,true))
    ms+=performance.now()-start
    assert.equal(next.currentYear,state.currentYear+1)
    const added=next.tournaments.slice(before)
    assert(added.every(t=>t.status==='FINISHED'))
    save.validateTimeline(next,t=>state.tournaments.includes(t))
    for(const t of added) matches+=sim.getAllTournamentMatches(t).filter(m=>m.played).length
    const hash=createHash('sha256')
    hash.update(JSON.stringify({...next,tournaments:added}))
    console.log(next.currentYear,next.tournaments.length,matches,hash.digest('hex'))
    state=next
    if(i===19){
      state={...state,tournaments:state.tournaments.map(t=>JSON.parse(JSON.stringify(t)))}
      state={...JSON.parse(JSON.stringify({...state,tournaments:[]})),tournaments:state.tournaments}
      save.validateTimeline(state)
    }
  }
  console.error('Simulation ms',Math.round(ms),'Peak RSS KiB',process.resourceUsage().maxRSS)
}finally{await server.close()}
