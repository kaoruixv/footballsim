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
