import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=value=>JSON.parse(JSON.stringify(value))
try {
  const [ctx,cmd,sim,world,calendar,save,edits]=await Promise.all([
    'engine/simulationContext','engine/timelineCommands','engine/simulator','engine/worldBuilder',
    'engine/calendarAdvance','save/validate','engine/matchChanges'
  ].map(load))
  const start=year=>ctx.startTimeline(()=>world.createCustomYearState(year),year)
  const draw=(state,year,type='WORLD_CUP',withQualifications=false,editionId,drawMode='SEEDED_POTS')=>sim.createEdition({
    year,type,nations:state.nations,settings:state.settings,drawMode,guestIds:[],
    completedTournaments:state.tournaments,withQualifications,editionId
  })
  const park=s=>({...s,ongoingTournaments:[...s.ongoingTournaments??[],s.activeTournament],activeTournament:null})
  const play=(s,mode='day')=>cmd.applyFixture(s,{mode}).state
  const advance=s=>ctx.runCommand(s,prev=>calendar.simulateCalendarYear(prev,true))
  const matches=sim.getAllTournamentMatches
  function checkRecorded(next,old){
    const copies=next.tournaments.filter(t=>t.id===old.id)
    assert.equal(copies.length,1,'archive the original '+old.name+' once')
    const [cup]=copies
    assert.equal(cup.status,'FINISHED')
    assert.ok(cup.championId)
    assert.equal(next.chronicle.filter(e=>e.tournamentId===old.id).length,1)
    assert.notEqual(next.activeTournament?.id,old.id)
    assert(!next.ongoingTournaments?.some(t=>t.id===old.id))
    const games=matches(cup)
    for(const m of matches(old).filter(m=>m.played)){
      assert.deepEqual(json(games.filter(g=>g.id===m.id)),[json(m)],'preserve played fixture '+m.id)
    }
    save.validateTimeline(json(next))
    return cup
  }

  const base=start(1906)
  const active=play(ctx.runCommand(base,s=>({...s,activeTournament:draw(s,1906),ongoingTournaments:[draw(s,1910)]})))
  const cup=active.activeTournament
  assert.equal(matches(cup).filter(m=>m.played).length,4)
  const future=active.ongoingTournaments[0]
  // Manual completion is the reference for ratings, titles, workloads and RNG.
  const manual=advance(cmd.finishTournament(play(json(active),'instant')))
  for(const input of [active,park(active)]){
    const before=JSON.stringify(input)
    const next=advance(input)
    assert.equal(next.currentYear,1907)
    const winner=checkRecorded(next,cup).championId
    assert.equal(next.nations[winner].titles.WORLD_CUP,(input.nations[winner].titles.WORLD_CUP??0)+1)
    assert.deepEqual(next.ongoingTournaments,[future])
    assert.deepEqual(next.tournaments.map(t=>t.type),['WORLD_CUP','BRITISH_HOME'])
    assert.deepEqual(json(next.nations),json(manual.nations))
    assert.deepEqual(next.playerRatingOffsets,manual.playerRatingOffsets)
    assert.deepEqual(next.simulation,manual.simulation)
    assert.equal(JSON.stringify(input),before)
    assert.deepEqual(json(next),json(advance(JSON.parse(before))))
    const later=advance(json(next))
    checkRecorded(later,cup)
    assert.equal(later.nations[winner].titles.WORLD_CUP,next.nations[winner].titles.WORLD_CUP)
  }
  console.log('Active and parked cups match manual completion, with future fixtures and saved scores intact')

  const legacy=json(park(active))
  delete legacy.simulation
  delete legacy.ongoingTournaments[1].editionId
  for(const m of matches(legacy.ongoingTournaments[1]))delete m.effects
  save.validateTimeline(legacy)
  const overdue=calendar.processEventsUpToYear({...legacy,currentYear:1907},1907)
  const caughtUp=advance(overdue)
  checkRecorded(caughtUp,overdue.ongoingTournaments[1])
  assert.equal(caughtUp.currentYear,1908)
  assert.deepEqual(json(caughtUp),json(advance(json(overdue))))

  const edited=edits.changeResult(active,matches(cup).find(m=>m.played).id,{score:[7,3]})
  checkRecorded(advance(park(edited)),edited.activeTournament)
  const bracket=ctx.runCommand(play(active,'all'),s=>({...s,activeTournament:sim.startFinalRounds(s.activeTournament,s.nations)}))
  const semifinal=play(bracket,'round')
  assert.equal(semifinal.activeTournament.status,'KNOCKOUT')
  assert(semifinal.activeTournament.knockoutMatches.some(m=>m.played))
  const concurrent=play(ctx.runCommand(park(semifinal),s=>({...s,activeTournament:draw(s,1906,'BRITISH_HOME')})))
  const completed=advance(concurrent)
  checkRecorded(completed,semifinal.activeTournament)
  checkRecorded(completed,concurrent.activeTournament)
  assert.deepEqual(completed.ongoingTournaments,[future])

  // A missing final must not partially commit earlier tournaments or advance
  // the year. The caller keeps the previous save if completion fails.
  const broken=json(concurrent)
  const pending=broken.ongoingTournaments.find(t=>t.id===cup.id)
  pending.knockoutMatches=pending.knockoutMatches.filter(m=>m.stage!=='FINAL')
  const snapshot=JSON.stringify(broken)
  assert.throws(()=>advance(broken),/Could not finish/)
  assert.equal(JSON.stringify(broken),snapshot)

  const finished=play(active,'instant')
  assert.deepEqual(json(advance(park(finished)).nations),json(manual.nations))
  // The 2022 historical draw includes matches played in 2020 that the
  // generic CONMEBOL schedule would move back to 2019 on the finals redraw.
  for(const year of [1934,2022]){
    const qualifications=play(ctx.runCommand(start(year),s=>({...s,
      activeTournament:draw(s,year,'WORLD_CUP',true,undefined,'HISTORICAL_DRAW')})))
    assert.equal(qualifications.activeTournament.status,'QUALIFYING')
    assert(matches(qualifications.activeTournament).some(m=>m.played))
    checkRecorded(advance(park(qualifications)),qualifications.activeTournament)
  }
  console.log('Overdue legacy save, edits, concurrent draws, partial knockout, failure rollback, unrecorded final and partial qualification passed')

  // Two different editions can share a competition and a year. The saved
  // December draw must not suppress or replace the March tournament.
  const {ecuador59}=await load('engine/editionCalendar')
  const december=play(ctx.runCommand(start(1959),s=>({...s,
    activeTournament:draw(s,1959,'COPA_AMERICA',false,ecuador59)})))
  const both=advance(park(december))
  checkRecorded(both,december.activeTournament)
  assert.deepEqual(both.tournaments.filter(t=>t.type==='COPA_AMERICA').map(t=>t.hostId),['argentina','ecuador'])

  const control=ctx.runCommand(start(2020),s=>({...s,
    ongoingTournaments:[draw(s,2020,'OFC_CUP'),draw(s,2022,'WORLD_CUP',true)]}))
  const after=advance(control)
  assert.deepEqual(after.ongoingTournaments,control.ongoingTournaments)
  assert(!after.tournaments.some(t=>t.type==='OFC_CUP'||t.type==='WORLD_CUP'))
  assert(after.tournaments.some(t=>t.type==='EUROS'&&t.status==='FINISHED'))
  console.log('Separate 1959 draws, cancelled 2020 OFC Cup and future qualifying campaign passed')

  // Optional wider sweep. Keep unrelated competition generation out of these
  // runs so the same test can cover every curated qualifying and finals draw.
  if(process.argv.includes('--historical')){
    const draws=await load('data/historicalDraws')
    const {cancellation}=await load('engine/editionCalendar')
    let completed=0,retained=0,cancelled=0
    for(const qual of [true,false]){
      const catalogue=qual?draws.getAllCuratedQualifyingDraws():draws.getAllCuratedFinalsDraws()
      for(const {year,competition:type} of catalogue){
        const state=ctx.startTimeline(()=>world.createCustomYearState(year),year*10+Number(qual))
        const plan=calendar.calendarPlan(state,year,true)
        const scheduled=plan.some(a=>!a.reason&&a.type===type)
        assert.equal(scheduled,!cancellation(type,year),type+' '+year)
        if(!scheduled){cancelled++;continue}
        state.settings={...state.settings,autoSimDisabledToArchive:false,
          disabledCompetitions:[...new Set(plan.map(a=>a.type).filter(other=>other!==type))]}
        const drawn=ctx.runCommand(state,s=>({...s,activeTournament:draw(s,year,type,qual,undefined,'HISTORICAL_DRAW')}))
        const parked=json(park(play(drawn)))
        const [old]=parked.ongoingTournaments
        checkRecorded(advance(parked),old)
        retained+=matches(old).filter(m=>m.played).length
        completed++
      }
    }
    assert(completed>=272)
    console.log({completed,retained,cancelled})
  }
} finally {await server.close()}
