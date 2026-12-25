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
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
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
  const start=process.argv[2]
  const t=await open(start,{'UEFA.cl':'background'},19)
  const before=performance.now()
  const next=run(t,{type:'advance',through:'2028-06-30'})
  const advanced=performance.now()
  saves.validate(next)
  console.log(JSON.stringify({start,advanceMs:Math.round(advanced-before),replayMs:Math.round(performance.now()-advanced),
    peakMiB:Math.round(process.resourceUsage().maxRSS/1024),packs:state(t).packs.length}))
  db.close()
}finally{globalThis.fetch=original;await server.close()}
