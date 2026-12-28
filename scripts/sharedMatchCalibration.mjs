// Local, pinned historical inputs only; counterfactual scores never enter the archive.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const read=path=>JSON.parse(readFileSync('club-data/c0-18/'+path+'.json'))
const summary=rows=>({n:rows.length,goals:+(rows.reduce((n,[h,a])=>n+h+a,0)/rows.length).toFixed(3),home:+(rows.filter(([h,a])=>h>a).length/rows.length).toFixed(4),draw:+(rows.filter(([h,a])=>h===a).length/rows.length).toFixed(4),large:+(rows.filter(([h,a])=>Math.abs(h-a)>=3).length/rows.length).toFixed(4)})
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
try{
 const {simulateMatch}=await load('engine/simulator')
 const {createCustomYearState}=await load('engine/worldBuilder')
 const {runCommand,startTimeline}=await load('engine/simulationContext')
 const {calibratedClub}=await load('engine/club/eloCalibration')
 const {playMatch,competitionRates}=await load('engine/club/match')
 const {HISTORICAL_ERA_ANCHORS,EPOCH_YEARS}=await load('data/historicalStrengths')
 const {HISTORICAL_STADIUMS}=await load('data/stadiums')
 const clubs=[]
 for(const [start,codes] of [['2026-01-01',['ENG.1','ESP.1','ITA.1','GER.1','FRA.1']],['2026-07-01',['SWE.1','NOR.1']]])for(const code of codes){
   const pack=read(start+'/core/'+code)
   const ratings=Object.fromEntries(Object.entries(pack.clubs).map(([id,c])=>[id,calibratedClub(c,start,'half-year-v8')]))
   for(const f of pack.results)if(f.counts)clubs.push({f:{...f,stage:'league'},ratings,key:code+'/'+pack.season+'/'+f.id,pack})
 }
 const data=readFileSync('scripts/fixtures/calibration-conmebol.csv','utf8').trim().split(/\r?\n/).slice(1).map((r,i)=>{
   const [edition,date,home,away,city,h,a]=r.split(',');return {edition:+edition,date,home,away,city,h:+h,a:+a,i}
 }).filter(r=>r.edition>2014)
 const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 const worlds=new Map()
 for(const {edition,home,away} of data){
   const anchor=edition-4
   if(!worlds.has(anchor))worlds.set(anchor,startTimeline(()=>createCustomYearState(anchor),1500+anchor))
   for(const id of [home,away])worlds.get(anchor).nations[id].elo=HISTORICAL_ERA_ANCHORS[id][EPOCH_YEARS.indexOf(anchor)]
 }
 console.log('club observed',summary(clubs.map(({f})=>[f.hg,f.ag])))
 console.log('national observed',summary(data.map(r=>[r.h,r.a])))
 for(const experimental of [false,true]){
   const opts={scoringPolicy:experimental?'club-goals-v6':'club-goals-v5',eloPolicy:'half-year-v8',chaos:55}
   const packs=[...new Set(clubs.map(r=>r.pack))], rates=competitionRates(opts,packs)
   const c=[], national=[];let t=performance.now()
   for(const {f,ratings,key,pack} of clubs)for(let seed=0;seed<8;seed++){
     const s=playMatch(f,ratings,1500+seed,key,rates.get(pack.competition)??opts).score;c.push([s.hg,s.ag])
   }
   console.log(opts.scoringPolicy,summary(c),'ms',Math.round(performance.now()-t),'hash',hash(c))
   t=performance.now()
   for(const r of data){
     const world=worlds.get(r.edition-4), year=+r.date.slice(0,4)
     const stadium=HISTORICAL_STADIUMS.find(s=>s.nationId===r.home&&normalize(s.city)===normalize(r.city)&&s.openedYear<=year&&(!s.demolishedYear||s.demolishedYear>year))
     const fixture={id:String(r.i),stage:'QUAL',homeId:r.home,awayId:r.away,fixtureDate:r.date,matchYear:year,venueId:stadium?.id,played:false,homeScore:null,awayScore:null}
     const settings=experimental?{...world.settings,matchDynamics:'shared-v1'}:world.settings
     // Seed once per fixture and use the same stream contract in both policies.
     runCommand({...world,simulation:{version:1,seed:r.i+1500,cursor:r.i+1500,sequence:0}},()=>{
       for(let seed=0;seed<16;seed++){
         const m=simulateMatch(fixture,world.nations,[],year,settings,false).updatedMatch
         assert(m.played);national.push([m.homeScore,m.awayScore])
       }
       return world
     })
   }
   console.log(experimental?'national shared-v1':'national legacy',summary(national),'ms',Math.round(performance.now()-t),'hash',hash(national))
 }
}finally{await server.close()}
