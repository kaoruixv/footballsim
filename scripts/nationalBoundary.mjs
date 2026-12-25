import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({cacheDir:'node_modules/.vite-national-'+process.pid,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
const load=x=>server.ssrLoadModule('/src/'+x+'.ts')
const clone=x=>JSON.parse(JSON.stringify(x))
const banned=/^(?:gen_|db_|olpro_|amateur_|u23(?:oa)?_)|\/cover\//
const seed=20301231
try{
 const [sim,sq,mg,ctx,world,save,commands,records,workshop,presets,sources,lu]=await Promise.all([
 'engine/simulator','engine/squads','engine/management','engine/simulationContext','engine/worldBuilder',
 'save/normalize','engine/timelineCommands','engine/alternateHistory','workshop/simulate','workshop/presets','workshop/sources','engine/lineups'].map(load))
 const start=year=>ctx.startTimeline(()=>world.createCustomYearState(year),seed)
 const state=start(2026),nor=state.nations.norway
 const {reviewNationalHistory}=await load('save/nationalIdentities')
 const savedWorld=structuredClone(state)
 delete savedWorld.abandonedTournaments
 const reviewedWorld=reviewNationalHistory(savedWorld)
 assert.equal(Object.hasOwn(reviewedWorld,'abandonedTournaments'),false)
 assert.deepEqual(reviewNationalHistory(structuredClone(reviewedWorld)),reviewedWorld)
 const roster=year=>sq.getSquadForNation(nor,year,'WORLD_CUP',{})
 const before=roster(2030)
 const {canonicalPlayerId}=await load('engine/nationalRoster')
 for(const managed of [false,true]){
   const nations={...state.nations,union:{...nor,id:'union',constituentIds:['norway','france']}}
   const options={...state.settings,management:{enabled:managed,teams:{union:{formation:'4-3-3'}}}}
   const playUnion=()=>sim.simulateMatch({id:'union',stage:'FINAL',homeId:'union',awayId:'norway',matchYear:2026},nations,[],2026,options,true,'WORLD_CUP').updatedMatch
   ctx.runCommand(state,()=>{
     const m=playUnion()
     const apps=Object.values(m.stats.lineups).flat()
     assert.equal(new Set(apps.map(a=>canonicalPlayerId(a.playerId))).size,apps.length)
     assert(m.stats.lineups.union.every(a=>sq.getSquadForNation(nations.france,2026,'WORLD_CUP').some(p=>p.id===a.playerId)))
     nations.union.constituentIds=['norway']
     assert(playUnion().stats.teamOnly)
     return state
   })
 }
 const historical=start(1969)
 const prior=historical.nations.rhodesia
 assert(sq.getSquadForNation(prior,1969).some(p=>p.id==='glb_zim_shaya'))
 assert(!sq.getSquadForNation(state.nations.zimbabwe,1969).some(p=>p.id==='glb_zim_shaya'))
 // An expired career can be recorded only on a different spelling.
 for(const [team,id] of [['hong_kong','nt57965'],['saudi_arabia','fafc_ksa_9']]){
   for(const year of [2027,2030]){
     const ids=sq.datedIdentities(state.nations[team],year)
     assert(!Array.from(ids.keys()).some(other=>canonicalPlayerId(other)===canonicalPlayerId(id)),id)
   }
 }
 const islands=sq.getSquadForNation(state.nations.cook_islands,2030)
 assert(mg.hasStartingXI(islands))
 const base=sq.getSquadForNation(state.nations.cook_islands,2026)
 assert.deepEqual(islands.map(p=>p.id).sort(),base.map(p=>p.id).sort())
 assert(islands.every(p=>p.source==='reconstructed'&&p.isReal))
 assert(!sq.getSquadForNation(state.nations.cook_islands,2028,'OLYMPICS').some(p=>!p.birthDate))
 const bannedForwards=new Set(islands.filter(p=>p.position==='FW').map(p=>'cook_islands::'+p.name))
 const alternate=sq.getSquadForNation(state.nations.cook_islands,2030,undefined,{},bannedForwards)
 assert(alternate.some(p=>canonicalPlayerId(p.id)===canonicalPlayerId('nft94578')&&p.position==='FW'&&p.birthDate==='2003-11-19'))
 assert(sq.datedIdentities(state.nations.cook_islands,2030).has('nt90159'))
 assert.equal(islands.filter(p=>canonicalPlayerId(p.id)===canonicalPlayerId('nt77056')).length,1)
 const unavailableMids=new Set(islands.filter(p=>p.position==='MF').map(p=>'cook_islands::'+p.name))
 const replacements=sq.getSquadForNation(state.nations.cook_islands,2030,undefined,{},unavailableMids)
 assert([...islands,...replacements].some(p=>canonicalPlayerId(p.id)===canonicalPlayerId('nft95626')&&p.source==='reconstructed'))
 assert(!replacements.some(p=>unavailableMids.has('cook_islands::'+p.name)))
 const eritrea=sq.getSquadForNation(state.nations.eritrea,2025)
 assert(mg.hasStartingXI(eritrea))
 const future=roster(2031)
 assert(future.some(p=>!p.isReal))
 assert.deepEqual(roster(2030),before)
 const forged={...before[0],id:'verified-999',isReal:true,source:'documented'}
 assert.equal(mg.registerRoster,undefined)
 const fakeRegistry=(await load('engine/nationalRoster')).createRosterRegistry()
 assert.throws(()=>fakeRegistry.registerRoster('norway',2030,[forged]),/Synthetic/)
 const impersonators=fakeRegistry.registerRoster('france',2025,clone(before))
 assert.equal(mg.selectTeam('france',impersonators,{},0,{},undefined,2025).pool.length,0)
 assert.equal(mg.selectTeam('n:france',before,{},0,{},undefined,2030).pool.length,0)
 for(const row of [forged,{...before[0],name:'Not the keeper'},...future]){
   assert.equal(mg.selectTeam('norway',[row],{},0,{},undefined,2030).pool.length,0)
 }
 assert.equal(mg.selectTeam('france',before,{},0,{},undefined,2030).pool.length,0)
 assert.equal(lu.buildLineup('norway',2030,'WORLD_CUP',0,clone(before),()=>.6).appearances.length,0)
 const pool=roster(2026)
 const auto=mg.selectTeam('norway',pool,{formation:'4-3-3'})
 assert.equal(auto.starters.length,11)
 assert.equal(auto.sheet.formation,'4-3-3')
 assert(auto.bench.length>0)
 for(const p of auto.pool)assert(p.isReal&&!banned.test(p.id)&&!['Magnus Olsen','Sander Solberg','Oskar Nilsson'].includes(p.name))
 const plan={formation:'4-3-3',starters:auto.starters.map(p=>p.id),bench:auto.bench.map(p=>p.id),captain:auto.starters[0].id,penaltyTaker:'nor_haaland'}
 const badPlan={...plan,captain:'gen_norway_253_15',penaltyTaker:'verified-999',omitted:['db_norway_2025_0'],bench:['norway/cover/MF1'],substitution:{in:'gen_norway_253_16',out:'nor_haaland',minute:60}}
 const settings={...state.settings,management:{enabled:true,teams:{norway:plan}}}
 function play(y,date,options=settings){
   let match
   ctx.runCommand(state,()=>{
     match=sim.simulateMatch({id:'cutoff',stage:'QUAL',homeId:'norway',awayId:'france',fixtureDate:date,matchYear:y},state.nations,[],y,options,false,'WORLD_CUP').updatedMatch
     return state
   })
   return match
 }
 assert(!mg.selectTeam('norway',pool,badPlan).sheet.penaltyTaker)
 const match=play(2026,'2026-06-22')
 assert.deepEqual(match,play(2026,'2026-06-22',clone(settings)))
 assert.deepEqual(match.stats.lineups.norway.filter(p=>p.on===0).map(p=>p.playerId),plan.starters)
 assert.equal(match.sheets.norway.captain,plan.captain)
 const qualifier=play(2031,'2030-12-31')
 assert(qualifier.stats.lineups.norway.every(a=>before.some(p=>p.id===a.playerId&&p.name===a.name)))
 assert(play(2030,'2031-01-01').stats.lineups.norway.some(a=>a.generated))
 assert.deepEqual(play(2031,'2030-12-31'),qualifier)
 const eleven=mg.selectTeam('norway',pool.filter(p=>plan.starters.includes(p.id)),plan)
 assert.equal(eleven.starters.length,11);assert.equal(eleven.bench.length,0)
 assert(!mg.selectTeam('norway',pool.filter(p=>p.position!=='GK')).starters.length)
 assert(!mg.selectTeam('norway',pool.filter(p=>!['DF','MF'].includes(p.position))).starters.length)
 const unavailable={...settings,management:{enabled:true,teams:{norway:{omitted:pool.map(p=>p.id)}}}}
 const noXI=play(2026,'2026-06-22',unavailable)
 assert(noXI.stats.teamOnly&&!noXI.stats.manOfTheMatch&&!noXI.stats.lineups&&!noXI.sheets&&!noXI.cards.length)
 const legacy=ctx.runCommand(state,s=>({...s,settings,activeTournament:sim.createEdition({type:'WORLD_CUP',year:2026,
   drawMode:'HISTORICAL_DRAW',withQualifications:false,nations:s.nations,settings,completedTournaments:[]})}))
 const complete=commands.applyFixture(legacy,{mode:'instant'}).state
 assert.equal(complete.activeTournament.status,'FINISHED')
 const original=clone(complete)
 const m=sim.getAllTournamentMatches(original.activeTournament).find(f=>f.stats?.lineups&&f.goals?.length)
 assert(m)
 const team=m.homeId
 original.settings.management.teams.norway=badPlan
 original.playerRatingOffsets={...original.playerRatingOffsets,'verified-999':4,'db_norway_2025_0':2}
 original.yearlyPlayerPerf={'verified-999':{goals:20,assists:0,apps:5,motm:2}}
 const name='Fictional imported credit'
 m.stats.lineups[team][0]={...m.stats.lineups[team][0],name,playerId:forged.id,generated:false}
 m.goals[0]={...m.goals[0],scorerName:name,scorerId:forged.id,isReal:true,assistId:'gen_norway_253_15',assistName:'Magnus Olsen'}
 original.activeTournament.goldenBall={nationId:team,playerName:name,isReal:true,rating:90}
 original.activeTournament.highlights.push('Golden Ball: '+name)
 delete original.nationalPolicy
 const untouched=JSON.stringify(original)
 // Check a freshly loaded archive, including saves that falsely claim the
 // current identity policy. Repairs must leave the prior reports intact.
 const {parseArchivedEdition}=await load('engine/archiveStats')
 const packed=parseArchivedEdition(JSON.stringify(original.activeTournament))
 const packedText=JSON.stringify(packed)
 const source={...original,activeTournament:null,tournaments:[packed],nationalPolicy:2}
 const checkedPacked=reviewNationalHistory(source)
 const repaired=sim.getAllTournamentMatches(checkedPacked.tournaments[0]).find(x=>x.id===m.id)
 assert(repaired.stats.teamOnly&&repaired.legacyDetailsUnavailable)
 assert.equal(JSON.stringify(packed),packedText)
 assert.deepEqual(structuredClone(packed),JSON.parse(packedText))
 const restored=save.normalizeTimelineState(original)
 assert.equal(JSON.stringify(original),untouched)
 const recovered=sim.getAllTournamentMatches(restored.activeTournament).find(x=>x.id===m.id)
 assert(recovered.stats.teamOnly&&recovered.legacyDetailsUnavailable)
 assert.equal(recovered.homeScore,m.homeScore);assert.equal(recovered.awayScore,m.awayScore)
 assert.equal(restored.activeTournament.championId,original.activeTournament.championId)
 const clean=x=>assert(!/Fictional imported credit|verified-999|gen_norway_253_|norway\/cover\/|db_norway_2025_0/.test(JSON.stringify(x)))
 clean(restored)
 clean(sim.computeTournamentLeaderboards(restored.activeTournament))
 clean([...records.playerRecords([restored])[0].players.values()])
 assert.deepEqual(clone(save.normalizeTimelineState(clone(restored))),clone(restored))
 // Tamper each structure independently so another invalid field cannot
 // accidentally mask a missing check.
 const probe=(alter)=>{
   const copy=clone(complete)
   const t=copy.activeTournament
   const game=sim.getAllTournamentMatches(t).find(x=>x.id===m.id)
   alter(game,t,copy)
   const bytes=JSON.stringify(copy)
   const reviewed=reviewNationalHistory(copy)
   assert.equal(JSON.stringify(copy),bytes)
   const after=sim.getAllTournamentMatches(reviewed.activeTournament).find(x=>x.id===game.id)
   for(const k of ['homeScore','awayScore','homePen','awayPen','winnerId'])assert.equal(after[k],game[k])
   clean(reviewed)
   clean(sim.computeTournamentLeaderboards(reviewed.activeTournament))
   clean([...records.playerRecords([reviewed])[0].players.values()])
   assert.deepEqual(clone(reviewNationalHistory(clone(reviewed))),clone(reviewed))
   return after
 }
 const badCredit={playerId:forged.id,name,teamId:team}
 for(const alter of [
   game=>game.stats.teamOnly=true,
   game=>game.stats.lineups[team][1]={...game.stats.lineups[team][0]},
   game=>game.stats.manOfTheMatch={...badCredit,rating:9},
   game=>game.stats.incidents=[{...badCredit,player:name,kind:'corner'}],
   game=>game.stats.savedShots=[{...badCredit,player:name}],
   game=>game.goals[0]={...game.goals[0],assistId:forged.id,assistName:name},
   game=>game.cards=[{...badCredit,playerName:name,type:'YELLOW',minute:8}],
   game=>game.penalties=[{teamId:team,taker:name,takerId:forged.id}],
   game=>game.shootout=[{teamId:team,taker:name,takerId:forged.id}],
   game=>game.shootoutPools=[{teamId:team,keeperId:forged.id,order:[],excluded:[]}],
   game=>game.sheets={[team]:{captain:game.stats.lineups[team][0].playerId,penaltyTaker:forged.id}},
   game=>{
     const list=game.stats.lineups[team]
     const absent=sq.getSquadForNation(state.nations[team],2026,'WORLD_CUP',{}).find(p=>!list.some(a=>a.playerId===p.id))
     assert(absent)
     game.stats.manOfTheMatch={teamId:team,playerId:absent.id,name:absent.name,rating:9}
   },
 ]){
   const after=probe(alter)
   assert(after.stats.teamOnly&&after.legacyDetailsUnavailable&&!after.stats.lineups)
 }
 probe((game,t)=>t.groups[0].rankingShootout={matchId:'missing',kicks:[{taker:name,takerId:forged.id}]})
 probe((game,t)=>t.groups[0].rankingShootout={matchId:game.id,kicks:[{taker:name,takerId:forged.id}]})
 probe((game,t)=>t.groups[0].cancelledPlayoffFixture={...clone(game),id:'unused',cards:[badCredit]})
 probe(game=>game.replay={...clone(game),id:'second',replayOf:game.id,cards:[badCredit]})
 probe((game,t)=>t.initialDiscipline={suspendedPlayerKeys:{[team+'::'+name]:2}})
 probe((game,t)=>t.sharedGoldenBoot=[{playerName:name,nationId:team,goals:99,isReal:true}])
 probe((game,t)=>t.highlights.push('Golden Ball: '+name+' (Norway)'))
 const orphan=clone(complete)
 orphan.chronicle.push({year:2026,kind:'TOURNAMENT',tournamentId:orphan.activeTournament.id,
   highlights:['Golden Boot: '+name+' (Norway) — 4 goals']})
 clean(reviewNationalHistory(orphan))
 const {encodeTimeline}=await load('engine/timelineTasks')
 for(const field of ['tournaments','ongoingTournaments','abandonedTournaments']){
   const branch=clone(original)
   branch[field]=[branch.activeTournament]
   branch.activeTournament=null
   const reviewed=reviewNationalHistory(branch)
   clean(reviewed)
   clean([...records.playerRecords([reviewed])[0].players.values()])
   if(field==='tournaments'){
     const encoded=encodeTimeline(reviewed,[null])
     clean(encoded.body)
     clean([...encoded.additions.values()])
   }
 }
 const oldFuture=clone(start(2031))
 delete oldFuture.nationalPolicy
 const generated=future.find(p=>!p.isReal).id
 oldFuture.settings.management={enabled:true,teams:{norway:{starters:[generated]}}}
 assert.equal(reviewNationalHistory(oldFuture).settings.management.teams.norway.starters[0],'')
 assert.throws(()=>reviewNationalHistory({...oldFuture,nationalPolicy:99}),/Unsupported/)
 for(const [a,b] of [['isl_gudmundsson','nt11316'],['nt37400','wc_china_P-50519_2002'],['ca1926_chile_3','wc_chile_P-97943_1930']])
   assert.equal(canonicalPlayerId(a),canonicalPlayerId(b))
 const injury=mg.formFrom([{key:'ban',day:100,players:[['nt11316',10,90,7,0,0]]}])
 assert.equal(injury[canonicalPlayerId('isl_gudmundsson')].until,107)
 console.log('Legacy event isolation, orphan shootouts, invalid awards, replay, archives, workload and cross-source alias checks passed')
 const template=presets.build('league',['n:norway','n:france','n:italy','n:spain'],'2030-12-29','Boundary')
 const input=sources.snapshot(template,{...state,currentYear:2031,settings})
 input.plans['n:norway'].roster=[forged,...clone(future)]
 const season=workshop.simulate(template,input)
 assert.deepEqual(clone(workshop.simulate(template,clone(input))),clone(season))
 const games=season.results[0].games
 assert(games.some(g=>g.date.startsWith('2030')&&g.players))
 assert(games.some(g=>g.date.startsWith('2031')&&Object.values(g.players?.lineups??{}).flat().some(p=>p.generated)))
 for(const g of games.filter(g=>g.date.startsWith('2030'))){
   clean(g.players)
   for(const p of Object.values(g.players.lineups).flat())assert(!p.generated&&!banned.test(p.playerId))
 }
 const {reviewArchive}=await load('workshop/library')
 const saved=clone(season)
 saved.results[0].games.find(g=>g.date.startsWith('2030')&&g.players).players.award=forged.id
 const intact=JSON.stringify(saved)
 const checked=reviewArchive({season:saved}).season
 assert(checked.results[0].games.some(g=>g.legacyDetailsUnavailable&&!g.players))
 assert.equal(JSON.stringify(saved),intact)
 assert.equal(checked.initial.plans['n:norway'].roster.length,0)
 console.log('Norway, provenance, coverage, rewind, qualifier, legacy restore and Workshop replay passed',plan)
}finally{await server.close()}
