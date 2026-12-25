import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
try{
 const [{createInitialState,simulateMatch},{SCENARIO_PRESETS},{createCustomYearState},{getSquadForNation},{selectTeam},{startTimeline}]=await Promise.all(['engine/simulator','data/scenarios','engine/worldBuilder','engine/squads','engine/management','engine/simulationContext'].map(load))
 const {runCommand}=await load('engine/simulationContext')
 const {getPlayerIndex}=await load('data/players')
 const sources=new Set(getPlayerIndex().players.filter(p=>p.source!=='placeholder').map(p=>p.id))
 const raw=(await server.ssrLoadModule('/src/data/historical/nationalSelections.csv?raw')).default
 for(const line of raw.trim().split('\n').slice(1)){
   const id=line.split(',',3)[1]
   assert(!sources.has(id),'Duplicate evidence ID '+id)
   sources.add(id)
 }
 const output=process.argv[2]
 const startersByTeam=[]
 const identities=new Map()
 const actual=[]
 const rows=[['timeline','year','nation','pool','db_placeholder','generated_names','editor_reserves','generated_XI','generated_bench','real_GK','real_DF','real_MF','real_FW','generated_XI_433','generated_senior_pool_before_editor','generated_olympic_pool_before_editor','xi_size','bench_size']]
 const totals=[['timeline','year','teams','affected_pool','affected_XI','affected_bench','db_slots','name_slots','reserve_slots','no_legal_XI']]
 const fixtures=[['timeline','year','nation','opponent','competition','managed','both_sides_missing','home_XI','away_XI']]
 const {hasStartingXI}=await load('engine/management')

 function check(label,state){
   const year=state.currentYear
   const sum=[0,0,0,0,0,0,0,0]
   const active=Object.values(state.nations).filter(n=>n.active)
   for(const [i,n] of active.entries()){
     const roster=getSquadForNation(n,year,'WORLD_CUP',{})
     const {pool,starters,bench}=selectTeam(n.id,roster,{},0,{},undefined,year)
     const count=list=>list.filter(p=>!p.isReal||p.source==='generated'||p.source==='placeholder'||/^(db_|gen_|olpro_|amateur_|u23(?:oa)?_)|\/cover\//.test(p.id)).length
     const db=roster.filter(p=>p.id.startsWith('db_')).length
     const real=pool.filter(p=>p.isReal)
     const positions=['GK','DF','MF','FW'].map(pos=>real.filter(p=>p.position===pos).length)
     const xi=count(starters),sub=count(bench),reserve=pool.length-roster.length
     const forced=selectTeam(n.id,roster,{formation:'4-3-3'},0,{},undefined,year)
     const senior=getSquadForNation(n,year,undefined,{})
     const olympic=getSquadForNation(n,year,'OLYMPICS',{})
     for(const group of [roster,pool,starters,bench,forced.squad,senior,olympic]){
       assert.equal(count(group),0,label+' '+year+' '+n.id)
       assert(group.every(p=>sources.has(p.id)),'Untraceable player in '+n.id+' '+year)
       assert.equal(new Set(group.map(p=>p.id)).size,group.length)
     }
     assert.equal(starters.length,hasStartingXI(roster)?11:0)
     if(year>=2009||label==='birth_1904'||label==='early_1910')assert.equal(starters.length,11,label+' '+year+' '+n.id)
     assert.equal(forced.starters.length,starters.length)
     if(starters.length){
       assert.equal(starters[0].position,'GK')
       assert.equal(starters.slice(1).filter(p=>p.position==='GK').length,0)
     }
     if(n.id==='norway'&&year===2026){
       assert.equal(forced.bench.length,9)
       assert(forced.starters.some(p=>p.name==='Erling Haaland'))
       assert(forced.starters.some(p=>p.name==='Martin Ødegaard'))
       assert.equal(forced.starters.length,11)
       assert.equal(forced.sheet.formation,'4-3-3')
       assert.ok(!forced.pool.some(p=>['Magnus Olsen','Sander Solberg','Oskar Nilsson'].includes(p.name)))
     }
     // Exercise actual fixtures in both managed and automatic modes.
     const rival=active[(i+1)%active.length]
     const managed=i%2===0
     const type=i%7===0?'OLYMPICS':i%3===0?'EUROS':'WORLD_CUP'
     const settings={...state.settings,management:{enabled:managed,teams:{[n.id]:{formation:'4-3-3'}}}}
     const fixture={id:'audit-'+label+'-'+n.id,stage:'GROUP',homeId:n.id,awayId:rival.id,matchYear:year}
     let m
     runCommand(state,()=>{
       m=simulateMatch(fixture,state.nations,[],year,settings,false,type).updatedMatch
       return state
     })
     assert.ok(m.played && Number.isInteger(m.homeScore)&&Number.isInteger(m.awayScore))
     const eligible=[n,rival].filter(side=>hasStartingXI(getSquadForNation(side,year,type,{})))
     const detailed=eligible.length===2
     assert.equal(!!m.stats.lineups,eligible.length>0,label+' '+year+' '+n.id)
     assert.equal(!!m.stats.teamOnly,!detailed)
     if(label==='all211'&&year===1998&&n.id==='senegal')assert.ok(eligible.includes(n),'Reserve an overage place for the only eligible goalkeeper')
     for(const side of [n,rival]){
       const records=m.stats.lineups?.[side.id]??[]
       assert.equal(records.filter(a=>a.on===0).length,eligible.includes(side)?11:0)
       const allowed=new Set(getSquadForNation(side,year,type,{}).map(p=>p.id))
       for(const a of records)assert.ok(!a.generated&&allowed.has(a.playerId))
       assert.equal(!!m.sheets?.[side.id],managed&&eligible.includes(side))
       for(const goal of m.goals.filter(g=>g.teamId===side.id)){
         if(eligible.includes(side))assert.ok(goal.isReal===true&&!goal.teamOnly)
         else assert(goal.teamOnly&&!goal.scorerId&&!goal.scorerName&&!goal.assistId&&!goal.assistName)
       }
     }
     if(!detailed)assert(!m.stats.manOfTheMatch&&!m.penalties.length)
     if(!eligible.length)assert(!m.sheets&&!m.cards.length)
     for(const event of [...m.goals,...m.cards,...m.penalties,...m.shootout,...m.stats.incidents??[],...m.stats.savedShots??[],m.stats.manOfTheMatch]){
       if(!event)continue
       for(const key of ['scorerId','assistId','playerId','replacementId','takerId','keeperId']){
         if(event[key])assert.ok(sources.has(event[key]),'Untraceable '+key+' '+event[key])
       }
     }
     if(output){
       for(const team of [n,rival]){
         const xi=m.stats.lineups?.[team.id]?.filter(a=>a.on===0)??[]
         if(xi.length)actual.push([label,year,n.id,team.id,...xi.map(a=>a.playerId)])
       }
       for(const person of [...roster,...senior,...olympic]){
         identities.set(person.id,[person.id,person.name,person.position])
       }
       startersByTeam.push([label,year,n.id,...starters.map(p=>p.id)])
     }
     fixtures.push([label,year,n.id,rival.id,type,Number(managed),Number(!eligible.length),Number(eligible.includes(n)),Number(eligible.includes(rival))])
     rows.push([label,year,n.id,pool.length,db,count(roster)-db,reserve,xi,sub,...positions,count(forced.starters),count(senior),count(olympic),starters.length,bench.length])
     const stats=[1,+!!count(pool),+!!xi,+!!sub,db,count(roster)-db,reserve,Number(!starters.length)]
     stats.forEach((v,i)=>sum[i]+=v)
     if(n.id==='norway'&&year===2026&&label==='historical')console.log('Norway 4-3-3',forced.starters.map(p=>p.name))
   }
   totals.push([label,year,...sum])
 }
 for(const p of SCENARIO_PRESETS)check(p.id,startTimeline(()=>createInitialState(p),42))
 for(let y=1904;y<=2030;y++){
   check('historical',startTimeline(()=>createCustomYearState(y),42))
   if(y>=1993&&y<=2027)check('all211',startTimeline(()=>createCustomYearState(y,{all211Immediate:true}),42))
 }
 const empty={id:'unverified',name:'Reserve GK 1',isReal:false,position:'GK',rating:90,source:'generated'}
 const state=createCustomYearState(2030)
 const pool=getSquadForNation(state.nations.norway,2030)
 assert.ok(pool.length>=11)
 const keeper=pool.find(p=>p.position==='GK')
 assert(keeper)
 const banned=new Set(pool.filter(p=>p.position==='GK').map(p=>'norway::'+p.name))
 assert.equal(selectTeam('norway',pool,{},0,{},banned,2030).starters.length,0)
 const injured=Object.fromEntries(pool.filter(p=>p.position==='GK').map(p=>[p.id,{day:0,until:7,fitness:100,sharpness:85,ban:0,yellows:0}]))
 assert.equal(selectTeam('norway',pool,{},1,injured,undefined,2030).starters.length,0)
 const impostor={...empty,id:'db_legacy',isReal:true,source:'reconstructed'}
 assert.equal(selectTeam('norway',[impostor,...pool.filter(p=>p.position!=='GK')],{},0,{},undefined,2030).starters.length,0)
 const stale=selectTeam('norway',[empty,...pool],{starters:[empty.id],bench:['norway/cover/GK1'],captain:empty.id},0,{},undefined,2030,false,true)
 assert.equal(stale.starters.length,11)
 assert(!stale.pool.some(p=>!p.isReal))
 const depleted={...state.settings,management:{enabled:true,teams:{norway:{omitted:pool.map(p=>p.id)}}}}
 for(const [season,date,expected] of [[2031,'2030-12-31',true],[2030,'2031-01-01',false]]){
   const m=simulateMatch({id:'cutoff',stage:'FINAL',homeId:'norway',awayId:'france',fixtureDate:date,matchYear:season},
     state.nations,[],season,depleted,true,'WORLD_CUP',undefined,undefined,{}, {score:[2,2],regulation:[2,2],kicks:[5,4]}).updatedMatch
   assert.equal(!!m.stats.teamOnly,expected)
   if(expected){
     assert.equal(m.stats.lineups.norway,undefined)
     assert.equal(m.stats.lineups.france.filter(p=>p.on===0).length,11)
     assert(m.goals.filter(g=>g.teamId==='france').every(g=>g.scorerId&&g.isReal))
     assert(m.goals.filter(g=>g.teamId==='norway').every(g=>g.teamOnly&&!g.scorerId))
     assert.equal(m.shootout.length,0)
     assert.equal(m.homePen,5)
     assert.equal(m.goals.length,4)
   }else assert.ok(m.stats.lineups.norway.some(a=>a.generated))
 }
 // Import a pre-upgrade report and a saved plan without modifying the original.
 const {restoreRealPlayers}=await load('save/realPlayers')
 const {validateTimeline}=await load('save/validate')
 const oldMatch={id:'legacy',stage:'GROUP',homeId:'norway',awayId:'france',matchYear:2030,
   homeScore:1,awayScore:0,played:true,goals:[{scorerName:'Reserve GK 1',scorerId:'db_123',isReal:false,teamId:'norway',minute:8}],
   stats:{lineups:{norway:[{name:'Reserve GK 1',playerId:'db_123',generated:true,on:0}]}}}
 const archive={year:2030,groups:[{matches:[oldMatch]}],knockoutMatches:[],highlights:[]}
 const saved={...state,tournaments:[archive],settings:{...state.settings,management:{enabled:true,teams:{
   norway:{starters:['db_123'],bench:['norway/cover/GK1'],captain:'db_123',formation:'4-3-3'}}}}}
 restoreRealPlayers(saved)
 const restored=saved.tournaments[0].groups[0].matches[0]
 assert.equal(restored.homeScore,1)
 assert.equal(restored.goals[0].teamOnly,true)
 assert.equal(restored.stats.lineups,undefined)
 assert.equal(oldMatch.stats.lineups.norway.length,1)
 assert.deepEqual(saved.settings.management.teams.norway,{formation:'4-3-3',bench:[]})
 validateTimeline({...saved,tournaments:[]})
 assert.equal(totals.length-1,171)
 assert.equal(rows.length-1,23808)
 if(output){
   mkdirSync(output,{recursive:true})
   const ids=Array.from({length:11},(_,i)=>'player_'+(i+1))
   function cell(v){
     const str=String(v)
     return /[,"\r\n]/.test(str)?'"'+str.replaceAll('"','""')+'"':str
   }
   for(const [name,data] of [['summary',totals],['teams',rows],['fixtures',fixtures],
     ['players',[['id','player','unit'],...identities.values()]],
     ['senior-XIs',[['timeline','year','nation',...ids],...startersByTeam.map(r=>r.length===3?[...r,...ids.map(()=>'')]:r)]],
     ['match-XIs',[['timeline','year','fixture_home','nation',...ids],...actual]]]){
     writeFileSync(join(output,name+'.csv'),data.map(r=>r.map(cell).join(',')).join('\n')+'\n')
   }
 }
 console.log('171 cases passed.',rows.length-1,'teams and fixtures,',fixtures.slice(1).filter(r=>r[6]).length,'team-only matches.')
}finally{await server.close()}
