import {createServer} from 'vite'
import {mkdirSync,writeFileSync,appendFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'node_modules/.vite-rc-'+process.pid,server:{middlewareMode:true,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}})
const load=x=>server.ssrLoadModule('/src/'+x+'.ts')
const out=process.argv[2]||'matrix'
mkdirSync(out,{recursive:true})
const seed=20301231
const boundary=process.argv.includes('--boundary')
try{
 const [sim,{createCustomYearState:create},{SCENARIO_PRESETS:presets},sq,mg,ctx,{processEventsUpToYear:advance}]=await Promise.all(
 ['engine/simulator','engine/worldBuilder','data/scenarios','engine/squads','engine/management','engine/simulationContext','engine/calendarAdvance'].map(load))
 const timelines=new Map()
 const add=(name,create)=>timelines.set(name,ctx.startTimeline(create,seed))
 for(const p of presets)add(p.id,()=>sim.createInitialState(p))
 for(let y=1904;y<=2027;y++){
   add('start-'+y,()=>create(y))
   if(y>=1993)add('all211-'+y,()=>create(y,{all211Immediate:true}))
 }
 add('borders',()=>create(1927,{includeHistoricalBorders:true,disableWw2:true}))
 add('union',()=>{
   const state=create(2026),n=state.nations
   n.union={...n.norway,id:'union',constituentIds:['norway','sweden','norway']}
   n.empty={...n.norway,id:'empty',constituentIds:[]}
   return state
 })
 const rosterFile=out+'/pools.jsonl', usage=out+'/active.csv',games=out+'/matches.jsonl'
 writeFileSync(rosterFile,'');writeFileSync(games,'');writeFileSync(usage,'timeline,year,team,reference\n')
 let refs=0,checks=0,played=0,short=0,years=0
 const types=['WORLD_CUP','OLYMPICS','EUROS','COPA_AMERICA','GOLD_CUP','ASIAN_CUP','AFCON','OFC_CUP','NATIONS_LEAGUE','CUSTOM','GULF_CUP','BALTIC_CUP','CECAFA_CUP','ARAB_CUP','EAFF_CUP','COSAFA_CUP','AFF_CUP','BRITISH_HOME','CONFED_CUP','FINALISSIMA','FRIENDLY']
 for(let year=1904;year<=2030;year++){
   const seen=new Map(),rows=[],records=[],fixtures=[]
   for(const [name,old] of timelines){
     if(old.currentYear>year)continue
     const state=ctx.runCommand(old,s=>advance({...s,currentYear:year},year))
     timelines.set(name,state);years++
     if(boundary&&year<2026)continue
     const active=Object.values(state.nations).filter(n=>n.active)
     for(const [i,n] of active.entries()){
       const key=JSON.stringify([n.id,n.constituentIds,n.confederation])
       if(!seen.has(key)){
         const ref=++refs
         seen.set(key,ref)
         const rival=active[(i+1)%active.length]
         const picks={}
         for(const mode of ['WORLD_CUP','OLYMPICS',undefined]){
           const pool=sq.getSquadForNation(n,year,mode,{})
           if(year>2026){
             const base=sq.datedIdentities(n,2026)
             for(const p of pool){
               assert.equal(p.source,'reconstructed',p.id)
               if(mode==='OLYMPICS'){
                 assert(p.birthDate&&year-Number(p.birthDate.slice(0,4))<=(p.position==='GK'?40:36),p.id)
               }else{
                 assert.equal(base.get(p.id),p.name,p.id)
                 assert((p.internationalCareer?.finalCapYear??Infinity)>=year,p.id)
               }
             }
           }
           const auto=mg.selectTeam(n.id,pool,{},0,{},undefined,year)
           const manual=mg.selectTeam(n.id,pool,{formation:'4-3-3',starters:auto.starters.map(p=>p.id)},0,{},undefined,year)
           assert.equal(new Set(pool.map(p=>p.id)).size,pool.length)
           for(const team of [auto,manual]){
             assert.equal(team.pool.length,pool.length)
             assert.equal(team.starters.length,mg.hasStartingXI(pool)?11:0)
             for(const p of team.pool)assert(p.isReal&&['reconstructed','documented'].includes(p.source)&&!/^db_|^gen_|\/cover\//.test(p.id))
           }
           picks[mode??'senior']={pool:pool.map(p=>[p.id,p.source,p.position,p.birthDate??null]),auto:auto.squad.map(p=>p.id),managed:manual.squad.map(p=>p.id),xi:auto.starters.length,bench:auto.bench.length}
         }
         records.push(JSON.stringify({ref,year,team:n.id,members:n.constituentIds,picks}))
         for(const type of boundary?types:[types[ref%types.length]])for(const managed of [false,true]){
           const competition=type==='FRIENDLY'?'CUSTOM':type
           const settings={...state.settings,management:{enabled:managed,teams:{[n.id]:{formation:'4-3-3'}}}}
           const stage=ref%3===0?'QUAL':ref%3===1?'GROUP':'FINAL'
           const f={id:'rc-'+ref,homeId:n.id,awayId:rival.id,stage,matchYear:year}
           let m
           ctx.runCommand(state,()=>{
             m=type==='FRIENDLY'?sim.simulateFriendlyMatch(n.id,rival.id,state.nations,year,settings):
              sim.simulateMatch(f,state.nations,[],year,settings,stage==='FINAL',competition).updatedMatch
             return state
           })
           const teamOnly=!!m.stats.teamOnly
           assert(m.played&&Number.isInteger(m.homeScore)&&Number.isInteger(m.awayScore))
           if(teamOnly){
             assert(!m.stats.lineups&&!m.stats.manOfTheMatch&&!m.sheets&&!m.penalties?.length&&!m.shootout?.length&&!m.cards?.length)
             assert(m.goals.every(g=>g.teamOnly&&!g.scorerId&&!g.scorerName&&!g.assistId&&!g.assistName))
             short++
           }else{
             for(const side of [n,rival]){
               const known=new Map(sq.getSquadForNation(side,year,competition,{}).map(p=>[p.id,p.name]))
               const apps=m.stats.lineups[side.id]
               assert.equal(apps.filter(a=>a.on===0).length,11)
               for(const a of apps)assert(!a.generated&&a.name===known.get(a.playerId))
             }
             const ids=new Map(Object.values(m.stats.lineups).flat().map(a=>[a.playerId,a.name]))
             for(const e of [...m.goals,...m.cards,...m.penalties,...m.shootout??[],...m.stats.incidents,...m.stats.savedShots,m.stats.manOfTheMatch].filter(Boolean)){
               for(const [id,label] of [['scorerId','scorerName'],['playerId',e.playerName?'playerName':e.name?'name':'player'],['replacementId','replacement'],['assistId','assistName'],['takerId','taker'],['keeperId','keeper']])
                 if(e[id]||e[label])assert(e[id]&&ids.get(e[id])===e[label],JSON.stringify({name,year,e,id}))
             }
           }
           fixtures.push(JSON.stringify({ref,name,year,team:n.id,rival:rival.id,type,stage:m.stage,managed,teamOnly,score:[m.homeScore,m.awayScore],players:Object.values(m.stats.lineups??{}).flat().map(p=>p.playerId)}))
           played++
         }
       }
       rows.push([name,year,n.id,seen.get(key)].join(','));checks++
     }
   }
   for(const [file,data] of [[usage,rows],[rosterFile,records],[games,fixtures]])appendFileSync(file,data.join('\n')+'\n')
   if(boundary||year%10===0)console.log(year,checks,played,short)
 }
 console.log({seed,timelines:timelines.size,years,checks,refs,played,short})
}finally{await server.close()}
