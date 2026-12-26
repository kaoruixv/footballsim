// Run with node --expose-gc. --baseline needs only the 1.3.1 engine.
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
const read=file=>JSON.parse(readFileSync('club-data/c0-18/'+file+'.json'))
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const baseline=process.argv.includes('--baseline')
const seed=1404
try{
 const {playMatch}=await load('club/match')
 const {calibratedClub}=await load('club/eloCalibration')
 const {clubMatchReport,clubMatchStats}=baseline?{}:await load('club/report')
 const {startTimeline,runCommand}=await load('simulationContext')
 const {createCustomYearState}=await load('worldBuilder')
 const {simulateMatch}=await load('simulator')
 const world=startTimeline(()=>createCustomYearState(2026),seed)
 function distribution(label,games){
   const n=games.length
   const fraction=fn=>+(games.reduce((sum,g)=>sum+Number(fn(g)),0)/n).toFixed(4)
   console.log(label,{n,goals:fraction(([h,a])=>h+a),home:fraction(([h,a])=>h>a),draw:fraction(([h,a])=>h===a),
     away:fraction(([h,a])=>h<a),nilNil:fraction(([h,a])=>!h&&!a),fourPlus:fraction(([h,a])=>h+a>=4)})
 }
 function bench(name,count,run){
   let checksum,bytes
   const times=[]
   for(let i=0;i<6;i++){
     global.gc?.()
     const t=performance.now()
     const rows=Array.from({length:count},(_,j)=>run(j))
     const elapsed=performance.now()-t
     if(i)times.push(+elapsed.toFixed(2))
     const hash=digest(rows)
     if(i)assert.equal(hash,checksum)
     checksum=hash
     bytes=Math.round(Buffer.byteLength(JSON.stringify(rows))/count)
   }
   console.log(name,{count,times:times.sort((a,b)=>a-b),bytes,checksum})
 }
 const actual=[],club=[],international=[]
 for(const [start,codes] of [['2026-01-01',['ENG.1','ESP.1','ITA.1','GER.1','FRA.1']],['2026-07-01',['SWE.1','NOR.1']]]){
   const rows=[]
   for(const competition of codes){
     const {clubs,season,results}=read(start+'/core/'+competition)
     for(const id of Object.keys(clubs))clubs[id]=calibratedClub(clubs[id],start,'half-year-v6')
     for(const {home,away,id,date,hg,ag,counts} of results)if(counts){
       actual.push([hg,ag])
       rows.push({f:{home,away,id,date,stage:'League',counts,source:'scheduled'},e:{clubs,competition,season},key:[competition,season,id].join('/')})
     }
   }
   const options={chaos:55,realRosters:{},naturalPositions:true}
   // Counterfactual samples only. Never write a result into a historical pack.
   const play=(i,detailed=false,opts=options)=>{
     const {f,e,key}=rows[i%rows.length]
     return playMatch(f,e.clubs,seed+Math.floor(i/rows.length),key,opts,detailed)
   }
   const n=rows.length*6
   for(let i=0;i<n;i++){
     const {score:s}=play(i)
     assert.deepEqual(s,play(i,true).score)
     club.push([s.hg,s.ag])
   }
   console.log(start)
   bench('background',n,i=>play(i))
   bench('team detail',n,i=>play(i,true))
   const rosters=read('slices/'+start+'/'+codes[0]).rosters
   const pinned={...options,realRosters:rosters}
   const named=rows.slice(0,60).map((_,i)=>play(i,true,pinned))
   console.log('named reports',named.filter(f=>f.players).length)
   bench('squad detail',named.length,i=>play(i,true,pinned))
   if(!baseline){
     const sample=rows.map((_,i)=>play(i))
     // Benchmark the view at the simulation boundary. Historical dates are protected.
     const project=(f,i)=>clubMatchReport({...f,date:start},rows[i].e,{seed,options,start})
     assert(project(sample[0],0)?.stats&&project(named[0],0)?.stats?.lineups)
     bench('standings stats',sample.length,i=>clubMatchStats({...sample[i],date:start},rows[i].e,{seed,options,start}))
     bench('open background report',sample.length,i=>project(sample[i],i))
     bench('open squad report',named.length,i=>project(named[i],i))
   }
 }
 const ids=['england','france','italy','spain','germany','netherlands','portugal','belgium']
 runCommand(world,()=>{
   for(let i=0;i<club.length;i++){
     const homeId=ids[i%8],awayId=ids[(i+1+Math.floor(i/8)%7)%8]
     const m=simulateMatch({id:String(i),stage:'GROUP',homeId,awayId},world.nations,[homeId],2026,world.settings,false).updatedMatch
     international.push([m.homeScore,m.awayScore])
   }
   return world
 })
 distribution('C0.18 observed',actual)
 distribution('club',club)
 distribution('2026 international',international)
 // Golden score vectors from cca00f31, including international RNG consumption between matches.
 assert.equal(digest(club),'2c70980a7adcdd706cf772d74ceeb8589aa053178e986c1894f864e4c6d2a5d4')
 assert.equal(digest(international),'310868fb6253c114c1eced648633f490d6efd98c851654913ae884829b443a24')
 console.log('scores',digest(club),digest(international),'peak RSS KiB',process.resourceUsage().maxRSS)
}finally{await server.close()}
