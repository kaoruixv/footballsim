import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import supplement from '../src/engine/club/extraLeagueScoresV6.json' with {type:'json'}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
 const load=path=>server.ssrLoadModule('/src/club/'+path+'.ts')
 const {ClubDatabase}=await load('database')
 const {create,change,validate,storageCopy,currentEloPolicy,prepareSimulation}=await load('saves')
 const {leagueResults}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
 globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1].replace(/catalogue\/(20\d\d-\d\d-\d\d)\.json$/,'$1/index.json')),{headers:{'Content-Type':'application/json'}})
 const db=new ClubDatabase()
 for(const [key,rows] of Object.entries(supplement)){
   const [competition,season]=key.split('/')
   const start=season==='2025-26'?'2026-01-01':'2026-07-01'
   const settings={[competition]:'background'}
   const packs=await db.load(start,settings)
   const pack=packs.find(p=>p.competition===competition)
   assert(pack&&pack.season===season)
   const keys=new Set(pack.results.map(r=>r.date+'/'+r.home+'/'+r.away))
   const busy=new Set(pack.results.flatMap(r=>[r.date+'/'+r.home,r.date+'/'+r.away]))
   for(const [day,home,away,hg,ag] of rows){
     assert((day>=start||key==='UKR.2/2025-26'&&day==='2025-09-28')&&home!==away&&pack.clubs[home]&&pack.clubs[away]&&Number.isInteger(hg)&&Number.isInteger(ag)&&hg>=0&&ag>=0,key)
     assert(!keys.has(day+'/'+home+'/'+away),key+' duplicate')
     keys.add(day+'/'+home+'/'+away)
     for(const id of [home,away]){assert(!busy.has(day+'/'+id),key+' same-day collision');busy.add(day+'/'+id)}
   }
   const old=leagueResults(competition,season,'europe-v3')
   assert.deepEqual(leagueResults(competition,season,'europe-v4'),old)
   assert.equal(leagueResults(competition,season,'europe-v6').length,old.length+rows.length)
   const first=create('Historical completion',start,packs,settings,69,currentEloPolicy)
   const {timeline,reserve}=await prepareSimulation(first,db)
   for(const date of [rows[Math.floor(rows.length/2)][0],start==='2026-01-01'?'2026-06-30':'2027-01-01']){
     const t=change(timeline,{type:'begin',startDate:date,reserve})
     assert.equal(t.snapshot.simulation.state.options.resultPolicy,'europe-v6')
     const e=t.snapshot.simulation.state.editions.find(x=>x.competition===competition&&x.season===season)
     assert(e,key)
     for(const [day,home,away,hg,ag] of rows.filter(r=>r[0]<date)){
       const f=e.fixtures.find(f=>f.date===day&&f.home===home&&f.away===away)
       assert(f,key+' '+day+' '+home+' '+away)
       assert.equal(f.source,'historical',key+' '+day)
       assert.deepEqual(f.score,{hg,ag},key+' '+day)
     }
     assert(e.fixtures.every(f=>f.date<date||!f.score),key+' future leakage')
     const copy=JSON.parse(JSON.stringify(storageCopy(t)));validate(copy)
     assert.deepEqual(copy.snapshot.simulation.state.editions,t.snapshot.simulation.state.editions)
   }
   console.log('PASS',key,rows.length,'validated occurrences, cutoffs, save replay')
 }
}finally{globalThis.fetch=original;await server.close()}
