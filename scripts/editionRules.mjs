import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const original=Math.random
try{
  let seed=300
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const [s,w,r,c,schedule,edits,validate,dec,clock,fields,stats]=await Promise.all([
    'engine/simulator','engine/worldBuilder','engine/editionRules','engine/calendarAdvance','engine/schedule',
    'engine/matchChanges','save/validate','engine/resultRules','engine/matchDuration','engine/competitionFormats','engine/timelineStats'
  ].map(load))
  const state=w.createCustomYearState
  function start(type,y,forced=[],qual=false){
    const st=state(y)
    const t=s.createTournament(y,type,st.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW',[],[],'ERA_DEFAULT',false,false,false,forced)
    assert(t,type+' '+y)
    return {...st,activeTournament:t}
  }
  function finish(st){
    const {updatedTournament:t,updatedNations}=s.runFixtures(st.activeTournament,st.nations,st.settings,{mode:'instant'})
    assert.equal(t.status,'FINISHED',t.name)
    validate.validateTimeline(JSON.parse(JSON.stringify({...st,nations:updatedNations,activeTournament:null,tournaments:[t]})))
    return t
  }
  for(const [type,year] of [['EUROS',2016],['EUROS',2020],['EUROS',2024],['ASIAN_CUP',2023],['AFCON',2023],['AFCON',2025],...([1986,1990,1994,2026].map(y=>['WORLD_CUP',y]))]){
    const n=year===2026?12:6
    let count=0
    for(let i=0;i<2**n;i++){
      const thirds=Array.from({length:n},(_,j)=>j).filter(j=>i&(1<<j))
      if(thirds.length!==n*2/3) continue
      const slots=r.thirdPlaceSlots(type,year,n,thirds)
      const id=j=>String.fromCharCode(65+j)
      assert.deepEqual(new Set(slots),new Set([...Array.from({length:n},(_,j)=>['1'+id(j),'2'+id(j)]).flat(),...thirds.map(j=>'3'+id(j))]))
      for(let j=0;j<slots.length;j+=2) assert.notEqual(slots[j][1],slots[j+1][1])
      count++
    }
    assert.equal(count,n===12?495:15)
  }
  assert.equal(r.thirdPlaceSlots('EUROS',2024,6,[2,3,4,5]).join(' '),'1B 3F 1A 2C 1F 3C 2D 2E 1E 3D 1D 2F 1C 3E 2A 2B')
  assert.equal(r.thirdPlaceSlots('WORLD_CUP',2026,12,[4,5,6,7,8,9,10,11]).join(' '),'1E 3F 1I 3G 2A 2B 1F 2C 2K 2L 1H 2J 1D 3I 1G 3H 1C 2F 2E 2I 1A 3E 1L 3K 1J 2H 2D 2G 1B 3J 1K 3L')
  console.log('495 Annex C combinations and 15 subsets across nine 24-team brackets passed')
  for(const [type,y,count] of [['WORLD_CUP',2026,104],['EUROS',2024,51],['ASIAN_CUP',2023,51],['GOLD_CUP',2023,31],
    ['AFF_CUP',2016,18],['NATIONS_LEAGUE',2025,188],['OFC_CUP',2004,17],['AFCON',1957,2],['ASIAN_CUP',2015,32],['AFF_CUP',2004],['GULF_CUP',2024,15],['AFF_CUP',2024]]){
    const st=start(type,y),t=finish(st),matches=s.getAllTournamentMatches(t),ko=t.knockoutMatches
    if(count) assert.equal(stats.matchTotals(matches.filter(m=>!m.replayOf)).played,count,t.name)
    assert(matches.every(m=>m.played&&m.homeId!==m.awayId))
    if(type==='NATIONS_LEAGUE'){
      assert.equal(ko.filter(m=>m.stage==='QF').length,8)
      assert.equal(ko.filter(m=>m.stage==='PLAYOFF').length,20)
    }
    for(const m of ko.filter(m=>m.leg===2)){
      const first=ko.find(x=>x.id===m.firstLegId)
      assert.deepEqual([first.homeId,first.awayId],[m.awayId,m.homeId])
      assert(m.tieWinnerId)
      if(m.stage==='FINAL') assert.equal(t.championId,m.tieWinnerId)
      if(m.stage==='SF') assert(ko.some(x=>x.stage==='FINAL'&&[x.homeId,x.awayId].includes(m.tieWinnerId)))
    }
    if(y===1957) assert(t.thirdPlaceId&&!ko.some(x=>x.stage==='THIRD'))
    if(y===2015) assert(t.participantIds.includes('kuwait')&&st.nations.kuwait.bannedUntilYear===2018)
    if(y===2016) assert(t.participantIds.includes('indonesia')&&st.nations.indonesia.bannedUntilYear===2017)
    if(y===2024&&['GULF_CUP','AFF_CUP'].includes(type)) assert(ko.filter(x=>x.stage==='FINAL').every(x=>x.matchYear===2025&&x.fixtureDate.startsWith('2025-01')))
  }
  for(const year of [1904,1905,1906,1907,1908,1909,1910,1916,1917,1919,1920,1921,1922]){
    const type=year<1916?'BRITISH_HOME':'COPA_AMERICA'
    assert(schedule.isCompetitionScheduledInYear(type,year),type+' '+year)
    const t=finish(start(type,year))
    assert.equal(t.groups[0].matches.length,year===1922?10:6)
  }
  for(const [type,y,size] of [['FINALISSIMA',2022,2],['ARAB_CUP',1963,5],['CONFED_CUP',1995,6]]) assert.equal(fields.historicalField(type,y).size,size)
  for(const [type,y] of [['OFC_CUP',2020],['FINALISSIMA',2026],['COSAFA_CUP',2011]]){
    assert(!schedule.isCompetitionScheduledInYear(type,y))
    assert(start(type,y).activeTournament.editionNote.includes('Fictional'))
  }
  for(const y of [1994,1996]) assert(schedule.isCompetitionScheduledInYear('BALTIC_CUP',y)&&finish(start('BALTIC_CUP',y)))
  for(const forced of [[],['WORLD_CUP/1938/austria']]){
    const t=finish(start('WORLD_CUP',1938,forced))
    assert.equal(t.participantIds.includes('austria'),!!forced.length)
  }
  console.log('Reference counts, active fields, historical launches, spill dates, cancellations and Austria reversal passed')
  const both=c.simulateCalendarYear(state(1959)).tournaments.filter(t=>t.type==='COPA_AMERICA')
  assert.deepEqual(both.map(t=>[t.hostId,t.teamCount,t.groups[0].matches.length]),[['argentina',7,21],['ecuador',5,10]])
  assert.equal(new Set(both.map(t=>t.editionId)).size,2)
  for(const id of ['uruguay','argentina']) assert.equal(state(1960).nations[id].titles.COPA_AMERICA,state(1959).nations[id].titles.COPA_AMERICA+1)
  const legacy={...both[0],editionId:undefined}
  assert.equal(c.calendar({...state(1959),tournaments:[legacy]},1959).filter(t=>t==='COPA_AMERICA').length,1)
  const st=state(2024)
  st.customTemplates=[{id:'one',enabled:true,name:'Big Cup',shortLabel:'Big',cycleYears:2,firstYear:2024,eligibilityMode:'ALL_FIFA',
    teamCount:128,finalsFormat:'STRAIGHT_KNOCKOUT',hasQualifications:false,hostMode:'AUTO_VOTE',affectRatings:false}]
  assert(!c.calendar(st,2024).includes('CUSTOM'))
  assert(c.calendar(st,2024,true).includes('CUSTOM'))
  st.settings.disabledCompetitions=['EUROS']
  st.forward={start:2024,end:2025,seed:1,allEnabled:true,background:false}
  validate.validateTimeline(st)
  const big=performance.now()
  const next=c.advanceSeason(structuredClone(st))
  console.log('Full 2024 calendar with custom cup',Math.round(performance.now()-big),'ms')
  assert(!next.tournaments.some(t=>t.type==='EUROS'))
  assert.equal(next.tournaments.find(t=>t.type==='CUSTOM')?.knockoutMatches.filter(m=>m.stage!=='THIRD').length,127)
  assert.deepEqual(next.tournaments.map(t=>t.type),c.calendarPlan(st,2024,true,false).filter(x=>!x.reason).map(a=>a.type))
  console.log('1959 titles, legacy key, majors, full and background calendars, 128-team custom cup passed')
  const teams=st.nations
  const fitted=s.fitRecordedGroups([['brazil','england'],['japan','france']],['brazil','japan','argentina','iran'],teams,'WORLD_CUP',2026)
  assert.equal(fitted.get('england'),'iran')
  assert.equal(fitted.get('france'),'argentina')
  assert(!s.fitRecordedGroups([['spain','italy']],['spain','gibraltar'],teams,'EUROS',2024))
  for(const stage of ['QF','SF','THIRD','FINAL']){
    const t=start('COPA_AMERICA',2024).activeTournament
    const m={id:stage+'_0',stage,played:false,homeId:'brazil',awayId:'argentina',homeScore:null,awayScore:null}
    const {match}=s.playFixture(t,m,teams,st.settings,undefined,undefined,{score:[1,1],kicks:[5,4]})
    assert.equal(clock.matchDuration(match),stage==='FINAL'?120:90)
  }
  for(const [type,year,final] of [['AFCON',2025,'2026-01-18'],['AFCON',2023,'2024-02-11'],['ASIAN_CUP',2023,'2024-02-10'],['AFF_CUP',2020,'2022-01-01']]){
    const t=finish(start(type,year))
    assert.equal(t.knockoutMatches.find(m=>m.stage==='FINAL'&&m.leg!==1).fixtureDate,final)
    assert.equal(t.groups[0].matches[0].matchYear,year===2025?year:year+1)
  }
  const euro=start('EUROS',1968)
  const semi=euro.activeTournament.knockoutMatches.find(m=>m.stage==='SF')
  const toss=edits.changeResult(euro,semi.id,{score:[0,0],lots:semi.homeId}).activeTournament.knockoutMatches.find(m=>m.id===semi.id)
  assert.equal(toss.lotWinnerId,semi.homeId)
  assert(!toss.replay&&toss.decidedBy==='LOTS'&&clock.matchDuration(toss)===120)
  const nl=start('NATIONS_LEAGUE',2025)
  const league=nl.activeTournament
  // The recorded group arrays are ordered by finishing place.
  for(const g of league.groups){
    const rows=s.computeGroupStandings(g,nl.nations,2025,league.type)
    g.officialTable=g.nationIds.map(id=>rows.find(r=>r.nationId===id))
  }
  const qf=s.buildKnockoutBracket(league,nl.nations).filter(m=>m.leg===1)
  assert.deepEqual(qf.map(m=>[m.homeId,m.awayId]),[['italy','germany'],['denmark','portugal'],['netherlands','spain'],['croatia','france']])
  const movement=[]
  s.computeNationsLeagueStandings(league,nl.nations,movement)
  assert.deepEqual(movement.filter(m=>m.matchday===1).slice(0,8).map(m=>[m.homeId,m.awayId]),
    [['greece','scotland'],['ukraine','belgium'],['turkey','hungary'],['austria','serbia'],
      ['armenia','georgia'],['bulgaria','ireland'],['slovakia','slovenia'],['kosovo','iceland']])
  const aff=start('AFF_CUP',2016)
  const result=s.runFixtures(aff.activeTournament,aff.nations,aff.settings,{mode:'instant'})
  const final=result.updatedTournament.knockoutMatches.find(m=>m.stage==='FINAL'&&m.leg===2)
  const reopen=edits.changeResult({...aff,nations:result.updatedNations,activeTournament:result.updatedTournament},final.firstLegId,{score:[9,0]})
  assert.equal(reopen.activeTournament.championId,final.awayId)
  assert.equal(reopen.activeTournament.status,'FINISHED')
  assert.deepEqual(reopen.activeTournament.knockoutMatches.find(m=>m.id===final.id).regulation,final.regulation)
  assert.ok(reopen.activeTournament.knockoutMatches.every(m=>m.played))
  const decider=edits.changeResult(reopen,final.id,{score:[1,0]})
  assert.equal(decider.activeTournament.championId,final.awayId)
  validate.validateTimeline(JSON.parse(JSON.stringify(decider)))
  const eight=fields.recordedField('OFC_CUP',2024)
  assert.deepEqual([eight.active,eight.capacity],[7,8])
  const cup=finish(start('OFC_CUP',2004))
  const ocean=start('OFC_CUP',2004)
  const pool=s.runFixtures(ocean.activeTournament,ocean.nations,ocean.settings,{mode:'all'})
  const finalSeries=s.startFinalRounds(pool.updatedTournament,pool.updatedNations)
  const underdog=finalSeries.groups[0].officialTable[1].nationId
  assert.equal(finalSeries.knockoutMatches[0].homeId,underdog)
  const lead=edits.changeResult({...ocean,nations:pool.updatedNations,activeTournament:finalSeries},'FINAL_first_0',{score:[3,0]})
  const won=edits.changeResult(lead,'FINAL_0',{score:[1,0]})
  assert.equal(won.activeTournament.championId,underdog)
  const wc=start('WORLD_CUP',2006,[],true)
  const zone=wc.activeTournament.qualificationZones.find(z=>z.zoneStageType==='OFC_2006')
  for(const g of zone.groups) {
    const rows=s.computeGroupStandings(g,wc.nations,2006)
    g.officialTable=g.nationIds.map(id=>rows.find(r=>r.nationId===id))
    for(const m of g.matches) Object.assign(m,{played:true,homeScore:0,awayScore:0})
  }
  const shared=s.advanceQualificationZoneRound(zone,wc.nations,2006,'WORLD_CUP',undefined,[cup])
  assert.equal(shared.groups[0].matches.filter(m=>m.sharedFrom===cup.id&&m.unrated&&m.played&&!m.effects).length,15)
  console.log('Coin toss, historical Nations League feeders, aggregate editing and shared Oceanian pool passed')
  const base=start('WORLD_CUP',1934)
  const m=base.activeTournament.knockoutMatches[0]
  const played=edits.changeResult(base,m.id,{score:[1,1],replay:[2,2],lots:m.awayId})
  const parent=played.activeTournament.knockoutMatches[0]
  assert.equal(parent.replay.lotWinnerId,m.awayId)
  assert.equal(parent.replay.goals.length,4)
  assert.equal(parent.replay.effects.order,parent.effects.order+1)
  validate.validateTimeline(JSON.parse(JSON.stringify(played)))
  const back=edits.rollbackTournament(played)
  for(const id of [m.homeId,m.awayId]) assert.equal(back.nations[id].elo,base.nations[id].elo)
  const changed=edits.changeResult(played,m.id,{score:[1,1],replay:[3,0]})
  assert.equal(changed.activeTournament.knockoutMatches[0].winnerId,m.homeId)
  assert.equal(stats.matchTotals(s.getAllTournamentMatches(changed.activeTournament)).goals,5)
  const old=structuredClone(played)
  delete old.activeTournament.knockoutMatches[0].replay
  validate.validateTimeline(old)
  console.log('Constrained replacements, shootout clocks, replay, lots, legacy display and rollback passed')
  const draws=await load('data/historicalDraws')
  for(const year of [1982,1986,1990,1994,2006]){
    const template=draws.getHistoricalFinalsDraw('WORLD_CUP',year).groups.map(g=>g.nationIds)
    assert.equal(s.fitRecordedGroups(template,template.flat(),state(year).nations,'WORLD_CUP',year)?.size,0,String(year))
  }
  const {qualifiedTeams}=await load('engine/qualifiedTeams')
  const {qualificationStatus}=await load('engine/qualificationStatus')
  const wc26=start('WORLD_CUP',2026,[],true)
  // A simulated preliminary winner takes the place drawn for that tie.
  const asia=wc26.activeTournament.qualificationZones.find(z=>z.zoneStageType==='AFC_2026')
  const winners=asia.groups.map(g=>g.nationIds.includes("laos")?"laos":g.nationIds[0])
  const preliminary={...asia,groups:asia.groups.map((g,i)=>({...g,matches:g.matches.map(m=>({
    ...m,played:true,homeScore:m.homeId===winners[i]?2:0,awayScore:m.awayId===winners[i]?2:0
  }))}))}
  const advance=(zone,round,historical)=>s.advanceQualificationZoneRound({
    ...zone,historicalDraws:{...zone.historicalDraws,[round]:historical}
  },wc26.nations,2026)
  const second=advance(preliminary,2,true)
  assert.deepEqual(second.groups[7].nationIds,['uae','bahrain','yemen','laos'])
  assert.deepEqual(second.groups[6].nationIds,['saudi_arabia','jordan','tajikistan','cambodia'])
  assert.deepEqual(second.groups.flatMap(g=>g.nationIds).sort(),[...asia.byeTeamIds,...winners].sort())
  assert.equal(second.groups.flatMap(g=>g.matches).length,108)
  assert.equal(second.completedRounds.length,1)
  assert.doesNotMatch(advance(preliminary,2,false).drawMethodLabel,/Historical/)
  assert.doesNotMatch(s.advanceQualificationZoneRound(preliminary,wc26.nations,2026).drawMethodLabel,/Historical/)
  let draw=wc26.activeTournament, nations=wc26.nations
  const confirmed=()=>qualifiedTeams(draw,nations).map(r=>r.nationId)
  const play=cmd=>({updatedTournament:draw,updatedNations:nations}=s.runFixtures(draw,nations,wc26.settings,cmd))
  const map=()=>qualificationStatus(draw,nations)
  const checkMap=remaining=>{
    const before=seed
    const status=map()
    assert.equal(seed,before,'Reading the map must not advance the simulation')
    assert.equal(status.size,209)
    assert.deepEqual([...status.keys()].filter(id=>status.get(id)==='QUALIFIED').sort(),confirmed().sort())
    assert.equal([...status.values()].filter(v=>v==='CONTENDING').length,remaining)
    assert(!status.has('russia'),'Non-entrants should be neutral')
  }
  assert.deepEqual(confirmed().sort(),['canada','mexico','usa'])
  checkMap(206)
  assert.equal(map().get('japan'),'CONTENDING','Teams with byes are still in contention')
  const uefa=draw.qualificationZones.findIndex(z=>z.confederation==='UEFA')
  const afc=draw.qualificationZones.findIndex(z=>z.confederation==='AFC')
  play({mode:'group',zone:afc,group:0})
  assert.equal(confirmed().length,3,'AFC preliminary winner only advances a round')
  checkMap(205)
  const tie=draw.qualificationZones[afc].groups[0]
  const loser=s.computeGroupStandings(tie,nations,2026,'WORLD_CUP','AFC')[1].nationId
  assert.equal(map().get(loser),'ELIMINATED')
  assert.equal(qualificationStatus(wc26.activeTournament,wc26.nations).get(loser),'CONTENDING')
  play({mode:'group',zone:uefa,group:0})
  const winner=s.computeGroupStandings(draw.qualificationZones[uefa].groups[0],nations,2026,'WORLD_CUP','UEFA')[0].nationId
  assert.equal(confirmed().length,4)
  assert(confirmed().includes(winner))
  play({mode:'zone',zone:uefa})
  assert.equal(confirmed().length,15)
  checkMap(167)
  for(const id of draw.qualificationZones[uefa].unlPlayoffIds)assert.equal(map().get(id),'CONTENDING')
  play({mode:'all'})
  assert.equal(confirmed().length,46)
  checkMap(6)
  assert.equal(map().get(loser),'ELIMINATED','Prior round exits remain on the map')
  const {recordedPlayoffRoutes,recordedStage}=await load('data/historical/qualifyingStages')
  assert.deepEqual(recordedPlayoffRoutes(draw),[['OFC','CONCACAF','CAF'],['CONMEBOL','CONCACAF','AFC']])
  const bracket2026=s.drawQualificationPlayoffs({...draw,pendingHistoricalPlayoffs:true},nations)
  const route=id=>draw.qualificationZones.find(z=>s.extractZoneSlotOutcomes(z,nations,2026).icPoIds.includes(id))?.confederation
  assert.deepEqual(bracket2026.playoffMatches.map(m=>[route(m.homeId),route(m.awayId)]),
    [['OFC','CONCACAF'],['CONMEBOL','CONCACAF'],['CAF',undefined],['AFC',undefined]])
  assert.equal(bracket2026.pendingHistoricalPlayoffs,undefined)
  assert.equal(bracket2026.usedHistoricalPlayoffs,true)
  assert.equal(s.drawQualificationPlayoffs({...draw,pendingHistoricalPlayoffs:false},nations).usedHistoricalPlayoffs,false)
  draw=s.drawQualificationPlayoffs(draw,nations)
  checkMap(6)
  play({mode:'round'})
  assert.equal(confirmed().length,46,'playoff semifinals do not award finals places')
  checkMap(4)
  play({mode:'round'})
  assert.equal(confirmed().length,48)
  checkMap(0)
  const field=confirmed().sort()
  draw=s.finalizeQualificationsAndDrawFinals({...draw,useRecordedFinals:true},nations)
  checkMap(0)
  for(const cup of [draw,s.redrawFinalsGroups(draw,nations).updatedTournament]){
    assert.deepEqual(cup.groups.flatMap(g=>g.nationIds).sort(),field)
    assert.deepEqual(cup.finalsDrawPots.flatMap(p=>p.nationIds).sort(),field)
    assert(cup.finalsDrawPots.every(p=>p.seedMetricLabel && p.nationIds.length===12))
    for(const g of cup.groups)for(const p of cup.finalsDrawPots)
      assert.equal(g.nationIds.filter(id=>p.nationIds.includes(id)).length,1)
    assert.deepEqual(qualifiedTeams(cup,nations).map(r=>r.nationId).sort(),field)
  }
  // Reproduce an alternate field with Italy qualifying in Jordan's place.
  const actual=draws.getHistoricalFinalsDraw('WORLD_CUP',2026).groups.flatMap(g=>g.nationIds)
  const alternate=actual.map(id=>id==='jordan'?'italy':id)
  const testNations={...wc26.nations,italy:{...wc26.nations.italy,elo:2500}}
  for(const drawMode of ['HISTORICAL_POTS','HISTORICAL_DRAW','SEEDED_POTS']){
    const ready={...wc26.activeTournament,drawMode,
      playoffSlots:0,playoffPhase:'NONE',useRecordedFinals:true,
      qualificationZones:[{id:'direct',name:'Direct',slots:45,groups:[],qualifiedIds:[],
        lockedQualifiedIds:alternate.filter(id=>!wc26.activeTournament.hostIds.includes(id))}]}
    const cup=s.finalizeQualificationsAndDrawFinals(ready,testNations)
    for(const result of [cup,s.redrawFinalsGroups(cup,testNations).updatedTournament]){
      assert(result.finalsDrawPots[0].nationIds.includes('italy'))
      assert.deepEqual(result.groups.flatMap(g=>g.nationIds).sort(),[...alternate].sort())
    }
    const choice=JSON.parse(JSON.stringify({...ready,pendingHistoricalFinals:true}))
    const historical=s.finalizeQualificationsAndDrawFinals(choice,testNations)
    assert.equal(historical.useRecordedFinals,true)
    assert.equal(historical.pendingHistoricalFinals,undefined)
    assert.deepEqual(historical.groups.flatMap(g=>g.nationIds),alternate)
    assert(historical.finalsDrawPots[3].nationIds.includes('italy'))
    assert.deepEqual(historical.qualificationRoutes,cup.qualificationRoutes)
    assert.equal(s.redrawFinalsGroups(historical,testNations).updatedTournament.useRecordedFinals,false)
    assert.equal(s.finalizeQualificationsAndDrawFinals({...choice,pendingHistoricalFinals:false},testNations).useRecordedFinals,false)
    assert.equal(s.recordedFinalsOption({...ready,teamCount:32}),undefined)
  }
  for(const year of [1934,1938]){
    const st=start('WORLD_CUP',year,[],true)
    st.activeTournament.pendingHistoricalFinals=true
    const cup=finish(st)
    assert.equal(cup.useRecordedFinals,true)
    const pairs=draws.getHistoricalFinalsDraw('WORLD_CUP',year).initialKnockoutPairs
    for(const [i,pair] of pairs.entries())for(const side of ['homeId','awayId']){
      if(cup.participantIds.includes(pair[side]))assert.equal(cup.knockoutMatches[i][side],pair[side])
    }
  }
  console.log('Live qualification, playoffs and seeded redraw passed')
  let paths=0
  for(const {competition:type,year} of draws.getAllCuratedQualifyingDraws()){
    const universe=start(type,year,[],true)
    universe.activeTournament.useRecordedFinals=true // legacy save
    const t=finish(universe)
    assert.equal(t.useRecordedFinals,false,t.name)
    assert.doesNotMatch(t.finalsDrawMethodLabel,/Historical finals|Historical knockout|replacement/i)
    const pools=t.firstStageGroups??t.groups
    if(pools.length){
      assert.deepEqual(pools.flatMap(g=>g.nationIds).sort(),[...t.participantIds].sort(),t.name)
      assert(t.finalsDrawPots.every(p=>p.seedMetricLabel),t.name)
      for(const {nationIds:ids} of pools)for(const [i,id] of ids.entries()){
        assert(!ids.slice(i+1).some(other=>s.areTeamsDrawRestricted(id,other,year)),t.name)
        if(type==='WORLD_CUP'&&year>=1982){
          const conf=x=>x==='australia'&&year===2006?'OFC':s.getEffectiveConfederation(universe.nations[x],year)
          assert(ids.filter(x=>conf(x)===conf(id)).length<=(conf(id)==='UEFA'?(year<=1994?3:2):1),t.name)
        }
      }
    }
    paths++
  }
  // Check each archived later-round layout with simulated winners. Confirm
  // that selecting a draw changes places without admitting eliminated teams.
  let layouts=0, playoffEditions=0
  for(const {competition:type,year} of draws.getAllCuratedQualifyingDraws()){
    const universe=start(type,year,[],true)
    const cup=universe.activeTournament
    for(const z of cup.qualificationZones){
      for(let r=2;r<=z.totalRounds;r++)assert.equal(s.wantsRecordedRound(z,r),false,year+' '+z.name)
      z.historicalDraws=Object.fromEntries(Array.from({length:z.totalRounds-1},(_,i)=>[i+2,true]))
    }
    const route=recordedPlayoffRoutes(cup)
    cup.pendingHistoricalPlayoffs=true
    const result=finish(universe)
    if(route){
      assert.equal(result.usedHistoricalPlayoffs,true,year)
      playoffEditions++
    }
    for(const zone of result.qualificationZones) {
      for(const [index,entry] of [...(zone.completedRounds??[]),zone].entries()){
        if(!index)continue
        const before={...zone,...zone.completedRounds[index-1],currentRound:index}
        const template=recordedStage(type,year,before)
        if(!template)continue
        assert(s.roundDrawOptions(before,year,type).includes(index+1))
        // Withdrawals are applied after the draw (e.g. Eritrea, CAF 2010).
        const ids=entry.groups.flatMap(g=>[...g.nationIds,...g.withdrawnIds??[]])
        assert.match(entry.drawMethodLabel,/Historical draw/i,year+' '+zone.name+' R'+(index+1))
        assert.equal(new Set(ids).size,template.flat().length,year+' '+zone.name)
        assert.equal(ids.length,template.flat().length)
        for(const [i,row] of template.entries()){
          const g=entry.groups[i]
          for(const id of row)if(ids.includes(id))assert(g.nationIds.includes(id)||g.withdrawnIds?.includes(id),year+' '+zone.name+' '+id)
          if(type==='WORLD_CUP' && year===2010 && zone.confederation==='CAF' && index===1){
            // Ethiopia played four games before its results were annulled.
            const active=g.nationIds.filter(id=>!g.annulAfter?.[id])
            const schedule=g.matches.filter(m=>active.includes(m.homeId)&&active.includes(m.awayId))
            assert.equal(schedule.length,active.length*(active.length-1))
            assert.equal(new Set(schedule.map(m=>m.homeId+' '+m.awayId)).size,schedule.length)
            if(g.nationIds.includes('ethiopia'))assert.equal(g.annulAfter?.ethiopia,4)
          }
          assert(g.matches.every(m=>g.nationIds.includes(m.homeId)&&g.nationIds.includes(m.awayId)))
        }
        layouts++
      }
    }
  }
  assert(layouts>=68, 'Missing qualifying round templates: '+layouts)
  console.log({layouts,playoffEditions})
  // Returning players can displace generated slots in the current squad.
  // An earlier fixture must keep its recorded keeper and outfield player IDs.
  const {getSquadForNation}=await load('engine/squads')
  // The simulated substitute is only eligible after the real-player era.
  const sides=['italy','france']
  const displaced=id=>getSquadForNation(nations[id],2032,'EUROS').find(p=>p.position==='MF').id
  const lineups=Object.fromEntries(sides.map(id=>[id,[
    {name:'Recorded keeper',playerId:displaced(id),on:0,keeperFrom:0},
    {name:'Recorded substitute',playerId:id+'-sub',on:74},
    {name:'Replaced player',playerId:id+'-off',on:0,off:74},
  ]]))
  const [tied]=s.resolveFinalsGroupPlayoffs([{name:'Group A',nationIds:sides,matches:[
    {id:'last',matchday:3,homeId:sides[0],awayId:sides[1],played:true,homeScore:0,awayScore:0,stats:{lineups}}
  ]}],{type:'EUROS',year:2032},nations,wc26.settings)
  for(const pool of tied.rankingShootout.pools){
    assert.equal(pool.keeperId,displaced(pool.teamId))
    assert.deepEqual(pool.order.sort(),[displaced(pool.teamId),pool.teamId+'-sub'].sort())
  }
  console.log({paths})
}finally{Math.random=original;await server.close()}
