import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
const start=process.argv[2]??'2026-07-01', lightweight=process.argv.includes('--lightweight')
globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const {clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(), settings={'ENG.1':'detailed','ENG.2':'detailed'}
 const t=saves.create('Lightweight bench',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v8')
 const prep=await saves.prepareSimulation(t,db,true)
 const initial=saves.change(prep.timeline,{type:'begin',reserve:prep.reserve,realRosters:prep.realRosters}).snapshot.simulation.state
 const levels={...initial.settings,'ENG.1':'detailed','ENG.2':lightweight?'background':'detailed'}
 const base={...initial,options:{...initial.options,compactReports:lightweight?true:undefined}}
 let expectedHash
 for(let i=0;i<3;i++){
  global.gc?.();const before=performance.now(); const next=clubEngine.apply(base,{type:'advance',through:'2027-06-30'},levels); const ms=performance.now()-before
  const scoreHash=createHash('sha256');let named=0,compact=0,details=0
  for(const e of next.editions)for(const f of e.fixtures){scoreHash.update(JSON.stringify([e.competition,e.season,f.id,f.score,f.winner]));if(f.players)named++;if(f.compact)compact++;if(f.detail)details++}
  scoreHash.update(JSON.stringify(next.ratingHistory)); const serialize=performance.now();const bytes=Buffer.byteLength(JSON.stringify(next));const serializeMs=performance.now()-serialize
  const hash=scoreHash.digest('hex');if(expectedHash)assert.equal(hash,expectedHash);expectedHash=hash
  global.gc?.();console.log(JSON.stringify({start,lightweight,ms,serializeMs,bytes,named,compact,details,hash,heapMiB:process.memoryUsage().heapUsed/2**20,peakRSS:process.resourceUsage().maxRSS/1024}));
 }
 db.close()
}finally{globalThis.fetch=original;await server.close()}
