import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const mode=process.argv[2]??'candidate'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  return new Response(await readFile('club-data/'+path),{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const saves=await load('club/saves')
  const {ClubDatabase}=await load('club/database')
  const {changeCombined,changeNational}=await load('club/combinedSaves')
  const {calendarView}=await load('club/calendarView')
  const {validateTimeline}=await load('save/validate')
  const {reviewNationalHistory}=await load('save/nationalIdentities')
  const {extractReports,restoreReports}=await load('engine/archiveStats')
  const {simulateTimeline}=await load('engine/timelineTasks')
  const delta=mode==='candidate'?await load('club/nationalUpdate'):null
  const db=new ClubDatabase(),start='2026-07-01',settings={'ENG.1':'background'}
  const initial=saves.create('Shared match bench',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v8')
  const prepared=await saves.prepareSimulation(initial,db,true)
  const begun=changeCombined(prepared.timeline,{type:'beginCombined',date:start,reserve:prepared.reserve,realRosters:prepared.realRosters})
  const base=changeCombined(begun,{type:'advance',through:'2026-12-31'})
  const world=base.national.world
  const ready=calendarView(base.national).editions.flatMap(e=>e.dates.filter(d=>d.scheduled&&!d.match.played).map(d=>({edition:e.id,...d}))).find(d=>d.date>=base.date)
  assert(ready)
  const selected=world.ongoingTournaments.find(e=>e.id===ready.edition)
  assert(selected)
  const input={...world,activeTournament:selected,ongoingTournaments:world.ongoingTournaments.filter(e=>e.id!==selected.id)}
  const outcome=simulateTimeline(input,{kind:'fixtures',command:{mode:'instant',id:ready.match.id},sharedCalendar:{cutoff:base.national.historicalCutoff}})
  assert(outcome.playedCount>0)
  const requestWorld=outcome.state
  const storageBase=saves.storageCopy(base)
  const workerBase=structuredClone(base)
  validateTimeline(workerBase.national.world)
  const sample=[]
  function measure(row,key,fn){const t=performance.now(),result=fn();row[key]=performance.now()-t;return result}
  function run(){
    const row={}
    const payload=measure(row,'requestClone',()=>structuredClone(delta?delta.nationalArchiveRequest(world,requestWorld):{world:requestWorld}))
    row.archivedInRequest=payload.world.tournaments.length
    const source=measure(row,'readAndValidate',()=>{
      if(delta)return workerBase // preceding confirmed revision
      const value=structuredClone(storageBase)
      saves.validate(value)
      value.national.world=reviewNationalHistory(value.national.world)
      validateTimeline(value.national.world)
      return value
    })
    const result=measure(row,'validateNewWorld',()=>changeNational(source,delta?delta.restoreNationalArchive(source,payload.world,payload.archivePrefix):payload.world))
    // Model IndexedDB storage serialization (not actual disk or strict transaction timing).
    const stored=measure(row,'storageClone',()=>structuredClone(saves.storageCopy(result)))
    measure(row,'replyClone',()=>{
      if(delta)return structuredClone({id:base.id,revision:base.revision+1,saved:1})
      // Match the old worker's full staged transfer, including packed reports.
      const {tournaments,ongoingTournaments,...header}=result.national.world
      structuredClone({...result.national,world:{...header,tournaments:[],ongoingTournaments:[]}})
      for(const t of tournaments){const reports=extractReports(t);const returned=structuredClone({tournament:t,reports});restoreReports(returned.reports)}
      for(const ongoing of ongoingTournaments??[])structuredClone(ongoing)
      const {national:_,snapshot,...summary}=result, state=snapshot.simulation.state
      for(let i=0;i<state.editions.length;i+=20)structuredClone(state.editions.slice(i,i+20))
      structuredClone({...summary,snapshot:{...snapshot,simulation:{...snapshot.simulation,state:{...state,editions:[]}}}})
    })
    const hash=createHash('sha256').update(JSON.stringify(stored.national.world)).digest('hex')
    return {row,hash}
  }
  run()
  let hash
  for(let i=0;i<5;i++){global.gc?.();const result=run();assert(!hash||hash===result.hash);hash=result.hash;sample.push(result.row)}
  const median=key=>sample.map(row=>row[key]).sort((a,b)=>a-b)[2]
  console.log(JSON.stringify({mode,date:base.date,fixture:ready.match.id,archive:world.tournaments.length,hash,
    ...Object.fromEntries(Object.keys(sample[0]).map(key=>[key,Math.round(median(key)*10)/10]))}))
}finally{await server.close()}
