// Compare equivalent calendar dates, seeds, and immutable V8 input ratings.
// League results are simulated, not claimed as historical observations.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {create,apply,current,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {calibratedRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {performanceSwing,ratingExpectation,settleRatings}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
 const {playMatch,competitionRates}=await server.ssrLoadModule('/src/engine/club/match.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const start='2026-07-01', old='half-year-v8', next='half-year-v9'
 const groups=[['FRA.1','Paris Saint-Germain',14],['ITA.1','FC Internazionale Milano',16],['DEN.1','FC København',17],['TUR.1','Fenerbahçe İstanbul',18],['HUN.1','Ferencvárosi TC',17],['AUT.1','TSV Hartberg',16],['ENG.2','Lincoln City FC',26],['ENG.2','Middlesbrough FC',26]]
 const load=(code,date=start)=>validatePack(JSON.parse(readFileSync('club-data/c0-18/'+date+'/core/'+code+'.json')),date,code)
 const ratings=JSON.parse(readFileSync('src/engine/club/eloRatingsV8.json'))
 assert.equal(saves.currentEloPolicy,'half-year-v11')
 for(const id of Object.keys(ratings))for(const date of ['2026-01-01',start])
   assert.equal(calibratedRating(id,date,next),calibratedRating(id,date,old))
 assert.equal(performanceSwing(1,'club',start,90,100,true),15)
 assert.equal(performanceSwing(1,'club',start,-90,100,true),-15)
 assert.equal(performanceSwing(1,'club',start,1,100,true),0)
 const mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length
 const stats={[old]:{rankError:[],delta:[],spread:[],goals:[]},[next]:{rankError:[],delta:[],spread:[],goals:[]}}
 for(const [code,name,rounds] of groups){
   const p=load(code),settings={[code]:'background'},id=Object.values(p.clubs).find(c=>c.name===name).id
   const columns={}
   for(const policy of [old,next]){
     const mid=[],final=[]
     for(let seed=1;seed<=64;seed++){
       const s=create([p],seed,settings,{eloPolicy:policy,scoringPolicy:'club-goals-v5',domesticPolicy:'selective-v9'})
       assert.equal(s.options.chaos,policy===next?25:55)
       const initial=s.ratingHistory[0].changes
       const dates=current(s,code).fixtures.filter(f=>f.counts&&(f.home===id||f.away===id)).map(f=>f.date).sort()
       const half=apply(s,{type:'advance',through:dates[rounds-1]})
       const table=current(half,code).table
       mid.push(table.findIndex(r=>r.club===id)+1)
       const end=apply(half,{type:'advance',through:'2027-06-30'})
       const e=end.editions.find(e=>e.competition===code&&e.season===current(s,code).season)
       assert(e.complete)
       final.push(e.table.findIndex(r=>r.club===id)+1)
       const finalRatings=end.ratingHistory.at(-1).changes
       const base=e.table.map(r=>initial[r.club]?.after)
       const observed=e.table.map(r=>finalRatings[r.club]?.after)
       const expected=e.table.slice().sort((a,b)=>initial[b.club].after-initial[a.club].after)
       const n=e.table.length
       stats[policy].rankError.push(mean(e.table.map((r,i)=>Math.abs(i-expected.findIndex(x=>x.club===r.club))/(n-1))))
       for(const period of end.ratingHistory.slice(1))for(const club of e.table){
         const c=period.changes[club.club];if(c?.played)stats[policy].delta.push(Math.abs(c.after-c.before))
       }
       stats[policy].spread.push((Math.max(...observed)-Math.min(...observed))/(Math.max(...base)-Math.min(...base)))
       stats[policy].goals.push(mean(e.fixtures.filter(f=>f.counts&&f.score).map(f=>f.score.hg+f.score.ag)))
       if(seed===1)assert.deepEqual(settleRatings(end),end.ratingHistory)
     }
     columns[policy]={mid:+mean(mid).toFixed(2),final:+mean(final).toFixed(2),bottomHalf:mid.filter(r=>r>Object.keys(p.clubs).length/2).length}
   }
   console.log(code,name,JSON.stringify(columns))
 }
 const summary={}
 for(const policy of [old,next])summary[policy]=Object.fromEntries(Object.entries(stats[policy]).map(([k,x])=>[k,+mean(x).toFixed(4)]))
 console.log('Aggregate',JSON.stringify(summary))
 assert(summary[next].rankError<summary[old].rankError,'strength should better predict final ranks in aggregate')
 assert(summary[next].delta<summary[old].delta,'less short-term rating churn')
 assert(Math.abs(summary[next].goals-summary[old].goals)<.15,'preserve overall scoring')
 // Match score calibration: the realised expected score should approximate Elo
 // and even a significant favourite must still be able to lose.
 const p=load('ITA.1')
 const fixture={id:'balance-probe',home:'h',away:'a',stage:'league',neutral:true,source:'scheduled',date:'2026-09-01'}
 let totalErrorOld=0,totalErrorNew=0
 for(const gap of [0,100,200,300]){
   const row={}
   for(const policy of [old,next]){
     const options=competitionRates({eloPolicy:policy,scoringPolicy:'club-goals-v5',chaos:policy===next?25:55},[p]).get('ITA.1')
     const clubs={h:{id:'h',elo:1700+gap},a:{id:'a',elo:1700}}
     let actual=0,loss=0
     for(let seed=1;seed<=8000;seed++){
       const {hg,ag}=playMatch(fixture,clubs,seed,fixture.id,options).score
       actual+=hg>ag?1:hg===ag?.5:0
       loss+=Number(hg<ag)
     }
     const error=Math.abs(actual/8000-ratingExpectation(1700+gap,1700,0))
     if(policy===next)totalErrorNew+=error;else totalErrorOld+=error
     assert(loss>0)
     row[policy]={score:actual/8000,loss:loss/8000,error}
   }
   console.log('Neutral gap',gap,JSON.stringify(row))
 }
 assert(totalErrorNew<totalErrorOld,'better match/Elo expectation alignment')
 // Both anchors, historical results and exact save continuations.
 for(const date of ['2026-01-01',start]){
   const pack=load('ITA.1',date),settings={'ITA.1':'background'}
   let historical
   for(const policy of [old,next]){
     const preview=saves.create('Balance QA',date,[pack],settings,402,policy)
     saves.validate(preview);assert(saves.playableClubSave(preview))
     const t=saves.change(preview,{type:'begin',realRosters:{}})
     const initial=t.snapshot.simulation.state
     const fixtures=current(initial,'ITA.1').fixtures.filter(f=>f.source==='historical'&&f.score)
     if(policy===old)historical=fixtures;else assert.deepEqual(fixtures,historical)
     assert.equal(initial.options.eloPolicy,policy)
     const mid=date===start?'2026-12-31':'2026-06-30'
     const end=date===start?'2027-06-30':'2026-12-31'
     const advanced=saves.change(t,{type:'advance',through:mid})
     const restored=JSON.parse(JSON.stringify(saves.storageCopy(advanced)))
     saves.validate(restored)
     const a=saves.change(saves.branch(restored,'Replay'),{type:'advance',through:end})
     const b=saves.change(advanced,{type:'advance',through:end})
     assert.deepEqual(a.snapshot.simulation.state,b.snapshot.simulation.state)
     clubEngine.validate(a.snapshot.simulation.state,date,settings)
   }
 }
 console.log('PASS V9 domestic balance, Elo expectancy, historical results, both save anchors and replay')
}finally{await server.close()}
