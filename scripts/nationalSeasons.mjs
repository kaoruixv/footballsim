import {createServer} from 'vite'
import {appendFileSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'node_modules/.vite-rc-'+process.pid,server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}})
const load=x=>server.ssrLoadModule('/src/'+x+'.ts')
const out=process.argv[2]||'seasons'
mkdirSync(out,{recursive:true})
const seed=20301231
try{
 const [sim,{createCustomYearState:create},{SCENARIO_PRESETS:presets},sq,mg,ctx,{simulateCalendarYear:advance}]=await Promise.all(
 ['engine/simulator','engine/worldBuilder','data/scenarios','engine/squads','engine/management','engine/simulationContext','engine/calendarAdvance'].map(load))
 const cases=new Map()
 const add=(id,fn)=>cases.set(id,fn)
 for(const p of presets)add(p.id,()=>sim.createInitialState(p))
 for(let y=2027;y>=1904;y--){
   add('start-'+y,()=>create(y))
   if(y>=1993)add('all211-'+y,()=>create(y,{all211Immediate:true}))
 }
 add('borders',()=>create(1927,{includeHistoricalBorders:true,disableWw2:true}))
 add('union',()=>{
   const state=create(2026)
   state.nations.norway={...state.nations.norway,constituentIds:['norway','sweden','norway']}
   return state
 })
 const manifest=JSON.parse(readFileSync(new URL('./nationalCalendars.json',import.meta.url)))
 assert.deepEqual(manifest.map(([name])=>name).sort(),[...cases.keys()].sort())
 const {canonicalPlayerId,datedRoster,fixtureAssociation}=await load('engine/nationalRoster')
 const {getOlympicEligibilityRule}=await load('engine/rules')
 const shard=Number(process.env.SHARD??0),count=Number(process.env.SHARDS??1)
 assert(Number.isInteger(shard)&&shard>=0&&shard<count)
 let ordinal=0
 const filter=process.argv[3]||'.'
 let total=0,short=0
 for(const [name,fn] of [...cases].sort(([a],[b])=>Number(b.startsWith('no_dissolution'))-Number(a.startsWith('no_dissolution')))){
   if(!new RegExp(filter).test(name)||ordinal++%count!==shard)continue
   try{
   let state=ctx.startTimeline(fn,seed)
   const identities=new Map()
   const log=out+'/'+name+'.csv'
   writeFileSync(log,'season,year,competition,stage,home,away,score,teamOnly,homePlayers,awayPlayers\n')
   while(state.currentYear<=2030){
     const y=state.currentYear,index=state.tournaments.length
     state=advance(state,true)
     assert.equal(state.currentYear,y+1)
     const rows=[]
     const editions=state.tournaments.slice(index)
     if(y===2030)editions.push(...state.ongoingTournaments??[],...state.activeTournament?[state.activeTournament]:[])
     for(const t of editions){
       if(t.type==='WORLD_CUP'&&t.year===1958&&/^start-(1936|1939|1940|1945|1948|1958)$/.test(name)){
         const region=t.qualificationZones.find(z=>z.zoneStageType==='AFRO_ASIA_1958')
         const finalists=region.groups[0].nationIds
         assert.equal(t.playoffMatches.length,1)
         const tie=t.playoffMatches[0]
         assert(tie.played&&tie.homeId&&t.championId&&t.participantIds.includes(tie.winnerId))
         if(finalists.length){
           assert(tie.awayId&&tie.awayId!==tie.homeId&&tie.resolution!=='WALKOVER')
           assert([tie.homeId,tie.awayId].some(id=>finalists.includes(id)))
           assert([tie.homeId,tie.awayId].includes(tie.winnerId))
         }else{
           assert(region.groups[0].withdrawnIds.includes('sudan'))
           assert(tie.resolution==='WALKOVER'&&tie.winnerId===tie.homeId&&!tie.awayId&&!tie.stats&&!tie.goals?.length)
         }
         assert.equal(t.participantIds.length,16)
         if(name==='start-1958'){
           assert.deepEqual([tie.homeId,tie.awayId,tie.winnerId],['france','china','france'])
           const {validateTimeline}=await load('save/validate')
           validateTimeline(JSON.parse(JSON.stringify(state)))
           // An empty route without withdrawal evidence must still stop the draw.
           const zones=t.qualificationZones.map(z=>z.zoneStageType==='AFRO_ASIA_1958'
             ? {...z,groups:z.groups.map(g=>({...g,nationIds:[],matches:[],officialTable:[],withdrawnIds:[]}))} : z)
           const pending={...t,status:'QUALIFYING',playoffPhase:'PENDING',playoffMatches:[],qualificationZones:zones}
           assert.throws(()=>sim.drawQualificationPlayoffs(pending,state.nations),/playoff draw stopped/)
         }
         assert.equal(new Set(t.participantIds).size,16)
         console.log('1958 playoff',name,tie.homeId,tie.awayId,tie.winnerId)
       }
       if(t.type==='EUROS'&&t.year===2020&&name==='all211-2001'){
         const zone=t.qualificationZones[0]
         const semis=zone.completedRounds[1].groups.flatMap(g=>g.nationIds)
         // Timeline mode reserves a place for the host, leaving three paths.
         assert.equal(semis.length,12)
         assert.equal(new Set(semis).size,12)
         const pathFinalists=zone.groups.flatMap(g=>g.nationIds)
         assert.equal(pathFinalists.length,6)
         assert.equal(new Set(pathFinalists).size,6)
         assert(pathFinalists.every(id=>semis.includes(id)))
         assert(!semis.some(id=>zone.lockedQualifiedIds.includes(id)))
         assert.equal(new Set(zone.lockedQualifiedIds).size,20)
         const viaPaths=zone.qualifiedIds.filter(id=>!zone.lockedQualifiedIds.includes(id))
         assert.equal(viaPaths.length,3)
         assert(zone.groups.every(g=>g.nationIds.filter(id=>viaPaths.includes(id)).length===1))
         assert.deepEqual([...t.participantIds].sort(),[...t.hostIds,...zone.qualifiedIds].sort())
         assert.equal(t.participantIds.length,24)
         assert.deepEqual([...semis].sort(),[...zone.unlPlayoffIds].sort())
         assert.equal(zone.lockedQualifiedIds.length,20)
         assert.equal(new Set(t.participantIds).size,24)
         assert(t.championId)
         console.log('Euro 2020 paths',semis.join(','),'finals',t.participantIds.join(','))
       }
       for(const zone of t.qualificationZones??[]){
         if(zone.zoneStageType==='EURO_PLAYOFF_24'){
           for(const round of [...zone.completedRounds??[],zone]){
             const teams=round.groups.flatMap(g=>g.nationIds)
             assert.equal(new Set(teams).size,teams.length,name+' duplicate playoff entrants '+t.year)
           }
         }
       }
       for(const m of sim.getAllTournamentMatches(t)){
         if(!m.played||m.sharedFrom)continue
         if(!m.stats){
           assert(!m.goals?.some(g=>g.scorerId||g.scorerName||g.assistName||g.assistId)&&!m.cards?.length&&!m.shootout?.length&&!m.penalties?.length)
           continue
         }
         const year=mg.fixtureYear(m,t.year)
         if(year>2030)continue
         const apps=Object.values(m.stats.lineups??{}).flat()
         if(m.stats.teamOnly){
           assert(!apps.length&&!m.stats.manOfTheMatch&&!m.cards?.length&&!m.penalties?.length&&!m.shootout?.length)
           assert(!m.stats.savedShots?.length&&!m.stats.incidents?.length&&!m.shootoutPools?.length&&!m.sheets)
           assert(m.goals.every(g=>g.teamOnly&&!g.scorerId&&!g.scorerName&&!g.assistId&&!g.assistName))
           short++
         }else{
           for(const [team,players] of Object.entries(m.stats.lineups??{})){
             assert(team===m.homeId||team===m.awayId)
             assert.equal(players.filter(a=>a.on===0).length,11)
             assert.equal(new Set(players.map(a=>canonicalPlayerId(a.playerId))).size,players.length)
             const nation=fixtureAssociation(state.nations[team],state.nations[team===m.homeId?m.awayId:m.homeId])
             const key=JSON.stringify([team,nation.constituentIds,year,t.type])
             if(identities.size>4096)identities.clear()
             if(!identities.has(key))identities.set(key,new Map(datedRoster(nation,year,t.type).map(p=>[p.id,p])))
             const pool=identities.get(key)
             if(t.type==='OLYMPICS')assert(players.filter(a=>pool.get(a.playerId)?.overAge).length<=getOlympicEligibilityRule(year).maxSeniorStars)
             for(const p of players)assert.equal(pool.get(p.playerId)?.name,p.name,[name,year,t.type,team,p.playerId,p.name].join(' '))
           }
           assert.equal(apps.filter(p=>p.on===0).length,22)
           assert.equal(new Set(apps.map(p=>canonicalPlayerId(p.playerId))).size,apps.length,[name,year,t.type,m.homeId,m.awayId,'duplicate player'].join(' '))
           const ids=new Map(apps.map(a=>[a.playerId,a.name]))
           for(const a of apps)assert(!a.generated&&a.playerId&&!/^(db_|gen_|olpro_|amateur_|u23(?:oa)?_)|\/cover\//.test(a.playerId))
           const check=(team,id,label)=>{
             assert(id&&label&&ids.get(id)===label&&m.stats.lineups[team]?.some(p=>p.playerId===id),
               [name,year,t.type,m.id,team,id,label].join(' '))
           }
           const rival=id=>id===m.homeId?m.awayId:m.homeId
           for(const pool of m.shootoutPools??[]){
             for(const id of [pool.keeperId,...pool.order,...pool.excluded])check(pool.teamId,id,ids.get(id))
           }
           for(const [team,sheet] of Object.entries(m.sheets??{})){
             check(team,sheet.captain,ids.get(sheet.captain))
             if(sheet.penaltyTaker){
               const nation=fixtureAssociation(state.nations[team],state.nations[team===m.homeId?m.awayId:m.homeId])
               assert(datedRoster(nation,year,t.type).some(p=>p.id===sheet.penaltyTaker))
             }
           }
           const award=m.stats.manOfTheMatch
           if(award)check(award.teamId,award.playerId,award.name)
           for(const event of [...m.stats.incidents??[],...m.stats.savedShots??[]]){
             check(event.teamId,event.playerId,event.player)
             if(event.replacement||event.replacementId)check(event.teamId,event.replacementId,event.replacement)
             if(event.keeper||event.keeperId)check(rival(event.teamId),event.keeperId,event.keeper)
           }
           for(const g of m.goals){
             assert(g.isReal)
             check(g.responsibleTeamId??g.teamId,g.scorerId,g.scorerName)
             if(g.assistId||g.assistName)check(g.teamId,g.assistId,g.assistName)
           }
           for(const c of m.cards)check(c.teamId,c.playerId,c.playerName)
           for(const k of [...m.shootout??[],...m.penalties??[]]){
             assert(k.isReal!==false)
             check(k.teamId,k.takerId,k.taker)
             check(rival(k.teamId),k.keeperId,k.keeper)
           }
         }
         rows.push([y,year,t.type,m.stage,m.homeId,m.awayId,m.homeScore+'-'+m.awayScore,Number(!!m.stats.teamOnly),...[m.homeId,m.awayId].map(team=>m.stats.lineups?.[team]?.map(a=>a.playerId).join('|')??'')].join(','))
         total++
       }
     }
     if(rows.length)appendFileSync(log,rows.join('\n')+'\n')
     console.log(name,y,rows.length,total,short,process.resourceUsage().maxRSS)
     if(y===2030)console.log('PASS',name,total,short)
   }
   }catch(error){console.error('BLOCKED',name,error.stack);process.exitCode=1}
 }
 assert(total>0&&short>0&&short<total)
}finally{await server.close()}
