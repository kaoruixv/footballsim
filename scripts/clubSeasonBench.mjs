import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
// Exercise ClubDatabase's release validation, generated packs and roster
// slicing. Only replace the HTTP transport with the checked-in catalogue.
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  return new Response(await readFile('club-data/'+path),{headers:{'Content-Type':'application/json'}})
}
try{
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  // The same benchmark can be copied to a baseline with full worker replies.
  const {projectionJob,projectionReply=t=>t}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const db=new ClubDatabase()
  const state=t=>t.snapshot.simulation.state
  const run=(t,action)=>{
    const job=projectionJob(t,action)
    return job.restore(saves.change(job.timeline,job.action))
  }
  const open=async(start,settings,seed)=>{
    const packs=await db.load(start,settings)
    const initial=saves.create('Domestic QA',start,packs,settings,seed,'half-year-v1')
    return saves.startSimulation(initial,db,true)
  }
  const [start,mode,through,competition='ENG.1']=process.argv.slice(2).filter(arg=>arg!=='--clone-heap')
  if(mode==='club'||mode==='combined'){
    const combined=mode==='combined'
    const targets=['2027-07-01','2030-07-01','2050-07-01']
    const end=through??targets.at(-1)
    assert(targets.includes(end),'Expected a July 1 checkpoint in 2027, 2030 or 2050')
    const {createHash}=await import('node:crypto')
    const {schedule}=await server.ssrLoadModule('/src/club/CalendarControls.tsx')
    const {day}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
    const {changeCombined}=await server.ssrLoadModule('/src/club/combinedSaves.ts')
    const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts')
    const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
    const {reviewNationalHistory}=await server.ssrLoadModule('/src/save/nationalIdentities.ts')
    const settings={[competition]:'background'}
    const seed=19
    const begin=performance.now()
    const initial=saves.create('Season bench',start,await db.load(start,settings,undefined,true),settings,seed,'half-year-v8')
    const {timeline,reserve,realRosters}=await saves.prepareSimulation(initial,db,true)
    const loaded=performance.now()
    let current=combined?changeCombined(timeline,{type:'beginCombined',date:start,reserve,realRosters}):saves.change(timeline,{type:'begin',reserve,realRosters})
    const round=x=>Math.round(x*10)/10
    const report=fields=>console.log(JSON.stringify({start,combined,...fields,peakMiB:round(process.resourceUsage().maxRSS/1024)}))
    report({packs:state(current).packs.length,load:round(loaded-begin),begin:round(performance.now()-loaded)})
    function measure(row,key,fn){
      const before=performance.now(),value=fn()
      row[key]=round(performance.now()-before)
      return value
    }
    function validate(){
      saves.validate(current)
      if(combined)validateTimeline(reviewNationalHistory(current.national.world))
    }
    // The matchday is a probe. Preserve the same season-boundary state
    // for the next advance and collect retained heap after locals go away.
    function checkpoint(label){
      const row={label,date:current.date,editions:state(current).editions.length}
      measure(row,'validate',validate)
      const view=combined?measure(row,'archive',()=>calendarView(current.national)):undefined
      const first=measure(row,'schedule',()=>schedule(state(current),view,competition,'all','',1).shown[0])
      const action={type:'advance',through:first?.date??current.date}
      const job=combined?undefined:projectionJob(current,action)
      const input=measure(row,'request',()=>structuredClone(job?{timeline:job.timeline,action:job.action}:{id:current.id,revision:current.revision,action}))
      const next=measure(row,'matchday',()=>combined?changeCombined(current,input.action):saves.change(input.timeline,input.action))
      measure(row,'reply',()=>{
        if(job)return job.restore(structuredClone(projectionReply(next,input.action)))
        // Mirror combined.worker's lightweight calendar and 20-edition
        // messages. Excludes IndexedDB, browser dispatch and rendering.
        const {names,editions}=calendarView(next.national)
        structuredClone(names)
        for(const e of editions)structuredClone(e)
        const sim=next.snapshot.simulation
        const {editions:clubs,...rest}=sim.state
        for(let i=0;i<clubs.length;i+=20)structuredClone(clubs.slice(i,i+20))
        structuredClone({...next,national:undefined,snapshot:{...next.snapshot,simulation:{...sim,state:{...rest,editions:[]}}}})
      })
      const hash=createHash('sha256')
      for(const e of state(current).editions)hash.update(JSON.stringify(e))
      hash.update(JSON.stringify(state(current).ratingHistory))
      if(combined){
        const {tournaments,...world}=current.national.world
        for(const t of tournaments)hash.update(JSON.stringify(t))
        hash.update(JSON.stringify(world))
      }
      row.hash=hash.digest('hex')
      return row
    }
    function sample(label){
      const row=checkpoint(label)
      if(global.gc){global.gc();global.gc();row.heapMiB=round(process.memoryUsage().heapUsed/2**20)}
      report(row)
    }
    sample('start')
    for(const target of targets){
      if(target>end)break
      const row={target}
      const action={type:'advance',through:day(target,-1)}
      current=measure(row,'advance',()=>combined?changeCombined(current,action):run(current,action))
      assert.equal(current.date,target)
      report(row)
      sample(target)
    }
    // Optional isolated estimate after the final timed checkpoint. Keep each
    // clone reachable across GC and exclude the SSR loader's existing heap.
    if(process.argv.includes('--clone-heap')){
      assert(global.gc,'Use --expose-gc for clone measurements')
      const copies=[]
      const live=()=>{global.gc();global.gc();return process.memoryUsage().heapUsed}
      const cloneMiB=[]
      let before=live()
      for(let i=0;i<3;i++){
        copies.push(structuredClone(current))
        const after=live()
        cloneMiB.push(round((after-before)/2**20))
        before=after
      }
      assert(copies.every(t=>t.date===end))
      report({date:end,cloneMiB})
    }
  }else{
    const t=await open(start,{'UEFA.cl':'background'},19)
    const before=performance.now()
    const next=run(t,{type:'advance',through:'2028-06-30'})
    const advanced=performance.now()
    saves.validate(next)
    console.log(JSON.stringify({start,advanceMs:Math.round(advanced-before),replayMs:Math.round(performance.now()-advanced),
      peakMiB:Math.round(process.resourceUsage().maxRSS/1024),packs:state(t).packs.length}))
  }
  db.close()
}finally{globalThis.fetch=original;await server.close()}
