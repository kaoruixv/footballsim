import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=value=>JSON.parse(JSON.stringify(value))
try {
  const [ctx,cmd,s,w,edits,calendar,venues,players,save]=await Promise.all([
    'engine/simulationContext','engine/timelineCommands','engine/simulator','engine/worldBuilder',
    'engine/matchChanges','engine/calendarAdvance','data/stadiums','engine/squads','save/validate'
  ].map(load))
  const {startTimeline,runCommand,simulationRules,simulationRandom}=ctx
  const start=(seed,year=2022)=>startTimeline(()=>w.createCustomYearState(year),seed)
  const draw=state=>runCommand(state,prev=>({...prev,activeTournament:s.createTournament(
    prev.currentYear,'WORLD_CUP',prev.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')}))
  const original=Math.random
  const a=start(729),b=start(32)
  assert.deepEqual(start(729),a)
  const id=players.getSquadForNation(a.nations.france,2022,'WORLD_CUP')[0].id
  for(const [world,mode,offset] of [[a,'GOAL_DIFF',-25],[b,'H2H_FIRST',20]]){
    world.settings.tiebreakerOverride=mode
    world.playerRatingOffsets={[id]:offset}
    world.customStadiums=[{...venues.HISTORICAL_STADIUMS[0],id:mode,nationId:'france'}]
  }
  const check=state=>{
    assert.equal(simulationRules().ranking,state.settings.tiebreakerOverride)
    assert.equal(venues.getActiveCustomStadiums()[0].id,state.settings.tiebreakerOverride)
    const squad=players.getSquadForNation(state.nations.france,2022,'WORLD_CUP')
    assert.deepEqual(squad,players.getSquadForNation(state.nations.france,2022,'WORLD_CUP',state.playerRatingOffsets))
  }
  const nested=runCommand(a,state=>{
    check(a)
    const first=simulationRandom()
    assert.throws(()=>runCommand(b,()=>{check(b);simulationRandom();throw Error('abort')}),/abort/)
    check(a)
    return {...state,values:[first,simulationRandom()]}
  })
  assert.deepEqual(nested,runCommand(a,state=>({...state,values:[simulationRandom(),simulationRandom()]})))
  assert.equal(simulationRules(),undefined)
  assert.throws(()=>runCommand(a,async()=>a),/synchronously/)
  const cup=draw(a),before=JSON.stringify(cup)
  const play=(state,mode='day')=>cmd.applyFixture(state,{mode}).state
  const first=play(cup)
  const other=play(draw(b))
  assert.equal(first.activeTournament.groups[0].rankingMode,'GOAL_DIFF')
  assert.equal(other.activeTournament.groups[0].rankingMode,'H2H_FIRST')
  assert.equal(JSON.stringify(cup),before)
  assert.deepEqual(play(cup),first)
  const restored=json(first)
  save.validateTimeline(restored)
  assert.deepEqual(json(play(restored)),json(play(first)))
  assert.throws(()=>cmd.applyFixture(first,{mode:'group',group:999}),/current round/)
  assert.throws(()=>cmd.applyFixture(first,{mode:'window',maxYear:NaN}),/year/)
  assert.equal(runCommand(first,v=>{simulationRandom();return v}),first)
  const fixture=first.activeTournament.groups[0].matches.find(m=>m.played)
  for(const score of [[3,1],[0,0]]){
    const regen=state=>runCommand(state,x=>edits.changeResult(x,fixture.id,{score},true))
    const report=state=>state.activeTournament.groups[0].matches.find(m=>m.id===fixture.id)
    const start=regen(first),snapshot=JSON.stringify(start)
    const next=regen(start),again=regen(next)
    assert.equal(JSON.stringify(start),snapshot)
    assert.deepEqual(json(next),json(regen(json(start))))
    save.validateTimeline(json(again))
    for(const [prev,current] of [[start,next],[next,again]]){
      const old=report(prev),m=report(current)
      assert.deepEqual([m.homeScore,m.awayScore],score)
      assert.equal(m.goals.length,score[0]+score[1])
      if(m.goals.length)assert.notDeepEqual(m.goals,old.goals)
      const table=s=>[s.homePossession,s.homeXg,s.awayXg,s.homeShots,s.awayShots,s.homeCorners,s.awayCorners]
      assert.notDeepEqual(table(m.stats),table(old.stats))
      assert.deepEqual(m.stats.lineups,old.stats.lineups)
      assert.equal(prev.nations,current.nations)
      assert.equal(edits.changeResult(current,m.id,{score}),current)
    }
  }
  console.log('Repeated fixed-score and goalless regeneration, saved reports and seeded replay passed.')
  const edit=state=>runCommand(state,x=>edits.changeResult(x,fixture.id,{score:[fixture.homeScore?0:1,0]}))
  const changed=edit(first)
  assert.deepEqual(changed,edits.changeResult(first,fixture.id,{score:[fixture.homeScore?0:1,0]}))
  assert.throws(()=>cmd.applyFixture(first,{mode:'invalid'}),/Unknown fixture/)
  const templateId=cmd.nextTemplateId(first)
  assert.equal(templateId,cmd.nextTemplateId(restored))
  assert.notEqual(templateId,cmd.nextTemplateId({...first,customTemplates:[{id:templateId}]}))
  assert.notDeepEqual(changed.activeTournament,first.activeTournament)
  assert.deepEqual(json(changed),json(edit(restored)))
  assert.deepEqual(json(play(first,'instant')),json(play(restored,'instant')))
  const legacy=json(first)
  delete legacy.simulation
  save.validateTimeline(legacy)
  assert.deepEqual(play(legacy),play(json(legacy)))
  for(const patch of [{version:2},{cursor:-1},{sequence:1.5},{seed:2**32}]){
    assert.throws(()=>save.validateTimeline({...first,simulation:{...first.simulation,...patch}}),/simulation stream/)
  }
  const base=start(42,1906)
  assert.deepEqual(json(calendar.simulateCalendarYear(base)),json(calendar.simulateCalendarYear(json(base))))
  const checkpoint={...base,forward:{start:1906,end:1908,seed:1234}}
  const season=calendar.advanceSeason(checkpoint)
  assert.deepEqual(json(season),json(calendar.advanceSeason(json(checkpoint))))
  assert.deepEqual(json(calendar.advanceSeason(season)),json(calendar.advanceSeason(json(season))))
  assert.equal(Math.random,original)
  console.log('Same-seed branches, edits, failed commands, nested worlds, saved cursors and season restart passed.')

  // Editing Switzerland–Italy used to remove nine completed fixtures, including
  // matches between other sides. Check the whole save rather than only the table.
  {
    const cup=runCommand(start(45),prev=>({...prev,activeTournament:s.createEdition({
      type:'WORLD_CUP',year:2022,nations:prev.nations,settings:prev.settings,drawMode:'HISTORICAL_DRAW',
      withQualifications:true,completedTournaments:[]})}))
    const zone=cup.activeTournament.qualificationZones.findIndex(z=>z.id==='zone_UEFA')
    const groups=x=>x.activeTournament.qualificationZones[zone].groups
    const group=groups(cup).findIndex(g=>g.nationIds.includes('italy')&&g.nationIds.includes('switzerland'))
    const matches=x=>groups(x)[group].matches
    const done=cmd.applyFixture(cup,{mode:'group',zone,group}).state
    const snap=JSON.stringify(done)
    const m=matches(done).find(x=>x.homeId==='switzerland'&&x.awayId==='italy')
    const correct=x=>edits.changeResult(x,m.id,{score:[m.homeScore+1,m.awayScore]})
    const after=correct(done)
    assert.equal(JSON.stringify(done),snap)
    assert.deepEqual(json(after),json(correct(json(done))))
    assert.equal(correct(after),after)
    assert.equal(matches(after).find(x=>x.id===m.id).homeScore,m.homeScore+1)
    assert.ok(matches(after).some((x,i)=>x.id!==m.id&&x.ratingContext.home!==matches(done)[i].ratingContext.home))
    const legacy=json(done)
    for(const x of matches(legacy)){delete x.effects;delete x.ratingContext}
    delete legacy.activeTournament.resultSequence
    for(const state of [after,correct(legacy),edits.changeResult(json(after),m.id),
        edits.changeResult(after,m.id,{score:[0,0]})]){
      save.validateTimeline(json(state))
      assert.equal(matches(state).filter(x=>x.played).length,20)
      for(const [i,x] of matches(state).entries()){
        if(x.id!==m.id) assert.deepEqual([x.homeScore,x.awayScore],[matches(done)[i].homeScore,matches(done)[i].awayScore])
        assert.equal(x.goals.length,x.homeScore+x.awayScore)
      }
      const table=s.computeGroupStandings(groups(state)[group],state.nations,2022,'WORLD_CUP','UEFA')
      assert.ok(table.every(row=>row.played===8))
      const restored=s.restoreDiscipline(state.activeTournament)
      for(const key of ['suspendedPlayerKeys','yellowCardCounts']) assert.deepEqual(restored[key],state.activeTournament[key])
      const rolled=edits.rollbackTournament(state)
      for(const id of groups(state)[group].nationIds){
        assert.equal(rolled.nations[id].elo,cup.nations[id].elo)
        if(state===after)assert.equal(rolled.nations[id].tempPrestigeBoost??0,cup.nations[id].tempPrestigeBoost??0)
      }
    }
    console.log('Switzerland–Italy corrections retained all 20 matches, including repeated edits, regeneration, legacy saves and rating rollback.')
  }

  // Full qualifying fields with independent edition sizes, automatic places and route membership.
  for(const [type,year,size,hosts] of [
    ['WORLD_CUP',1934,16,[]],['WORLD_CUP',1990,24,['italy','argentina']],
    ['WORLD_CUP',2022,32,['qatar']],['WORLD_CUP',2026,48,['usa','canada','mexico']],
    ['EUROS',2024,24,['germany']],['AFCON',2015,16,['equatorial_guinea']],
  ]){
    const state=start(753+year,year)
    const initial=runCommand(state,prev=>({...prev,activeTournament:s.createTournament(year,type,prev.nations,
      'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')}))
    const result=cmd.finishTournament(play(initial,'instant'))
    assert.equal(cmd.finishTournament(result),result)
    const [t]=result.tournaments
    const routes=t.qualificationRoutes.filter(r=>!r.vacated).map(r=>r.nationId)
    assert.equal(routes.length,size)
    assert.equal(new Set(routes).size,size)
    assert.deepEqual(new Set(routes),new Set(s.getAllTournamentMatches(t,false).flatMap(m=>[m.homeId,m.awayId]).filter(Boolean)))
    assert(routes.includes(t.championId))
    for(const host of hosts) assert(routes.includes(host),year+' missing '+host)
    save.validateTimeline(result)
    console.log(type,year,size,'qualification routes and finals checked')
  }
} finally {await server.close()}
