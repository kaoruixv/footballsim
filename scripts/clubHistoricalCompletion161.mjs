import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import v4 from '../src/engine/club/extraLeagueScoresV4.json' with {type:'json'}
import v5 from '../src/engine/club/extraLeagueScoresV5.json' with {type:'json'}
import openV4 from '../src/engine/club/publicLeagueScoresV4.json' with {type:'json'}
import openV5 from '../src/engine/club/publicLeagueScoresV5.json' with {type:'json'}
import supplement from '../src/engine/club/extraLeagueScoresV6.json' with {type:'json'}
import agent1 from '../src/engine/club/extraLeagueScoresV7.json' with {type:'json'}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
 const load=path=>server.ssrLoadModule('/src/club/'+path+'.ts')
 const {ClubDatabase}=await load('database')
 const {create,change,validate,storageCopy,currentEloPolicy,prepareSimulation}=await load('saves')
 const {leagueResults,resultPolicyForDate}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
 globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1].replace(/catalogue\/(20\d\d-\d\d-\d\d)\.json$/,'$1/index.json')),{headers:{'Content-Type':'application/json'}})
 const db=new ClubDatabase()
 // V8 deliberately unites two independently versioned branches. Exact V5,
 // V6, V7 and public score rows remain unchanged and no private rows leak.
 const oldKeys=new Set([...Object.keys(v4),...Object.keys(v5),...Object.keys(openV4),...Object.keys(openV5)])
 const newKeys=new Set([...Object.keys(supplement),...Object.keys(agent1)])
 let added=0
 for(const key of new Set([...oldKeys,...newKeys])){
   const [competition,season]=key.split('/')
   const prev=leagueResults(competition,season,'europe-v5')
   const rows=[...(supplement[key]??[]),...(agent1[key]??[])]
   const merged=[...prev,...rows].sort(([a],[b])=>a<b?-1:a>b?1:0)
   const keys=new Set(merged.map(r=>r.slice(0,3).join('/')))
   assert.equal(keys.size,merged.length,key+' V8 occurrence collision')
   assert.deepEqual(leagueResults(competition,season,'europe-v8'),merged,key+' V8 union')
   assert.deepEqual(leagueResults(competition,season,'europe-open-v8'),leagueResults(competition,season,'europe-open-v5'),key+' public V8 isolation')
   added+=rows.length
 }
 assert.equal(added,1152)
 for(const date of ['2025-07-01','2026-01-01','2026-07-01','2027-01-01'])assert.equal(resultPolicyForDate(date),'europe-v8')
 console.log('PASS V8 occurrence union',oldKeys.size,newKeys.size,added,'new private records; public archive unchanged')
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
     assert.equal(t.snapshot.simulation.state.options.resultPolicy,'europe-v8')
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
 // Agent 1 independently confirmed corrections already made in V3.
 for(const policy of ['europe-v3','europe-v6','europe-v7','europe-v8']){
   const esp=leagueResults('ESP.1','2026-27',policy)
   assert.deepEqual(esp.filter(r=>r[1]==='d0526a0e5e78f5c686e7'&&r[2]==='3684f39506774935461a'),[['2026-12-09','d0526a0e5e78f5c686e7','3684f39506774935461a',0,5]])
   const rus=leagueResults('RUS.1','2026-27',policy)
   assert.deepEqual(rus.filter(r=>r[0]==='2026-08-23'&&r[1]==='8588537a95842e76b54a'&&r[2]==='69f279875aa326562e88'),[['2026-08-23','8588537a95842e76b54a','69f279875aa326562e88',3,1]])
   assert.deepEqual(rus.filter(r=>r[0]==='2026-12-06'&&r[1]==='a337f8b29ad5b7afaf02'&&r[2]==='8588537a95842e76b54a'),[['2026-12-06','a337f8b29ad5b7afaf02','8588537a95842e76b54a',1,3]])
 }
 for(const [key,rows] of Object.entries(agent1)){
   const [competition,season]=key.split('/')
   const start='2026-07-01',settings={[competition]:'background'}
   const packs=await db.load(start,settings),pack=packs.find(p=>p.competition===competition)
   assert(pack&&pack.season===season)
   const keys=new Set(pack.results.map(r=>r.date+'/'+r.home+'/'+r.away))
   const busy=new Set(pack.results.flatMap(r=>[r.date+'/'+r.home,r.date+'/'+r.away]))
   for(const [day,home,away,hg,ag] of rows){
     assert(home!==away&&pack.clubs[home]&&pack.clubs[away]&&Number.isInteger(hg)&&Number.isInteger(ag)&&hg>=0&&ag>=0,key)
     assert(!keys.has(day+'/'+home+'/'+away),key+' duplicate')
     keys.add(day+'/'+home+'/'+away)
     for(const id of [home,away]){assert(!busy.has(day+'/'+id),key+' same-day collision');busy.add(day+'/'+id)}
   }
   assert.equal(leagueResults(competition,season,'europe-v6').length,0)
   assert.equal(leagueResults(competition,season,'europe-open-v3').length,0)
   assert.deepEqual(leagueResults(competition,season,'europe-v7'),rows)
   const first=create('Agent 1 historical completion',start,packs,settings,69,currentEloPolicy)
   const {timeline,reserve}=await prepareSimulation(first,db)
   for(const date of ['2026-09-15','2027-01-01']){
     const t=change(timeline,{type:'begin',startDate:date,reserve})
     assert.equal(t.snapshot.simulation.state.options.resultPolicy,'europe-v8')
     const e=t.snapshot.simulation.state.editions.find(x=>x.competition===competition&&x.season===season)
     assert(e,key)
     const stage=competition==='ARG.1'?'Clausura':'league'
     for(const [day,home,away,hg,ag] of rows.filter(r=>r[0]<date)){
       const f=e.fixtures.find(f=>f.stage===stage&&f.date===day&&f.home===home&&f.away===away)
       assert(f,key+' '+day+' '+home+' '+away)
       assert.equal(f.source,'historical',key+' '+day)
       assert.deepEqual(f.score,{hg,ag},key+' '+day)
     }
     assert(e.fixtures.every(f=>f.date<date||!f.score),key+' future leakage')
     if(date==='2027-01-01'){
       const expected=competition==='CAN.1'?112:rows.length
       assert.equal(e.fixtures.filter(f=>f.stage===stage).length,expected,key+' scored field')
       assert(e.fixtures.filter(f=>f.stage===stage).every(f=>f.source==='historical'),key+' fictional match')
     }
     const copy=JSON.parse(JSON.stringify(storageCopy(t)));validate(copy)
     assert.deepEqual(copy.snapshot.simulation.state.editions,t.snapshot.simulation.state.editions)
   }
   console.log('PASS',key,rows.length,'agent1 validated stage, scores, cutoffs, save replay')
 }
}finally{globalThis.fetch=original;await server.close()}
