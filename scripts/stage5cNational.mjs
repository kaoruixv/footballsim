// Rebuild the three 685ff7a audit cases without shipping a timeline snapshot.
import assert from 'node:assert/strict'

export const cases=[
  {teamCount:8,finalsFormat:'STANDARD_GROUPS',groupSize:8,host:'spain',matches:[28,1,1]},
  {teamCount:32,finalsFormat:'SWISS_LEAGUE',host:'spain',matches:[96,16]},
  {teamCount:16,finalsFormat:'STRAIGHT_KNOCKOUT',host:'anguilla',matches:[16]}
]

export async function nationalWorld(load){
  const {createCustomYearState}=await load('engine/worldBuilder')
  const {startTimeline}=await load('engine/simulationContext')
  const {validateTimeline,validateTemplate}=await load('save/validate')
  const world=startTimeline(()=>createCustomYearState(2026),9017)
  world.customTemplates=cases.map(({host,matches,...format})=>({
    ...format,id:'audit'+format.teamCount,name:'QA '+format.teamCount,shortLabel:'QA',
    eligibilityMode:'ALL_FIFA',hostMode:'MANUAL',manualHostIds:[host],hasQualifications:false,
    firstYear:2026,cycleYears:4,enabled:true,affectRatings:false
  }))
  validateTimeline(world)
  for(const source of world.customTemplates)validateTemplate(source,world.nations)
  return world
}

export function checkDefinition(copy,{host,teamCount}){
  assert.equal(copy.teams.length,teamCount)
  assert.equal(copy.neutral,true)
  assert.deepEqual(copy.hosts,['n:'+host])
  assert(copy.teams.some(e=>e.id==='n:'+host))
  assert(!copy.teams.some(e=>e.id==='n:russia'||e.id==='n:great_britain'))
  assert.equal(copy.frequency,4)
  assert.equal(copy.rated,false)
}

export async function checkNationalCopies(load){
  const world=await nationalWorld(load)
  const {createCustomTournamentFromTemplate}=await load('engine/simulator')
  const {runCommand}=await load('engine/simulationContext')
  const {applyFixture}=await load('engine/timelineCommands')
  const {copyFinals,nationalField}=await load('workshop/presets')
  const {catalog,snapshot}=await load('workshop/sources')
  const {plan,importTemplate}=await load('workshop/plan')
  const {simulate}=await load('workshop/simulate')
  const {teams}=catalog(world)
  const before=JSON.stringify(world)
  function playSource(source){
    const started=runCommand(structuredClone(world),s=>({...s,activeTournament:
      createCustomTournamentFromTemplate(source.firstYear,source,s.nations,s.settings)}))
    const official=applyFixture(started,{mode:'instant'}).state.activeTournament
    assert.equal(official.status,'FINISHED')
    return official
  }
  for(const [i,source] of world.customTemplates.entries()){
    const official=playSource(source)
    const copy=copyFinals(source,world)
    const restored=importTemplate(JSON.stringify(copy),teams)
    assert.deepEqual(restored,copy)
    checkDefinition(restored,cases[i])
    assert.deepEqual(restored.teams.map(e=>e.id).sort(),official.participantIds.map(id=>'n:'+id).sort())
    const season=simulate(restored,snapshot(restored,world))
    const {results}=season
    assert.deepEqual(plan(copy,teams).map(step=>step.matches),cases[i].matches)
    assert.deepEqual(results.map(r=>r.games.length),cases[i].matches)
    assert.equal(results.flatMap(r=>r.games).length,
      official.groups.flatMap(g=>g.matches).length+official.knockoutMatches.length)
    assert.equal(results.filter(r=>r.champion).length,1)
    assert.equal(results.at(-1).champion,results.at(-1).games.find(g=>g.label==='Final').winner)
    assert.deepEqual(simulate(copy,structuredClone(season.initial)),season)
    const [opening,second,final]=results
    if(source.teamCount===8){
      assert.deepEqual(second.field,opening.places.slice(2,4).flat())
      assert.deepEqual(final.field,opening.places.slice(0,2).flat())
      assert.equal(second.champion,undefined)
    }else{
      assert.equal(results.at(-1).games.filter(g=>g.label==='Third place').length,1)
      if(source.teamCount===32){
        assert.deepEqual(copy.stages.map(s=>s.kind),['phase','cup'])
        assert(opening.tables[0].every(row=>row.played===6))
        assert.deepEqual(second.field,opening.places.slice(0,16).flat())
      }
    }
  }
  // Include small league phases, best thirds and large groups that send
  // four teams to the knockout. Compare each part to a played source.
  const [group,phase,cup]=world.customTemplates
  let checked=0
  for(const teamCount of [4,8,12,16,24,32,48,64,96,128]){
    const formats=[phase,...[3,4,6,8].filter(size=>teamCount%size===0)
      .map(groupSize=>({...group,groupSize}))]
    if(Number.isInteger(Math.log2(teamCount)))formats.push(cup)
    for(const format of formats){
      const source={...format,teamCount}
      const official=playSource(source)
      const steps=plan(copyFinals(source,world),teams)
      const knockout=steps.filter(s=>s.stage.kind==='cup').reduce((sum,s)=>sum+s.matches,0)
      const total=steps.reduce((sum,s)=>sum+s.matches,0)
      assert.equal(total-knockout,official.groups.flatMap(g=>g.matches).length,JSON.stringify(source))
      assert.equal(knockout,official.knockoutMatches.length,JSON.stringify(source))
      checked++
    }
  }
  assert.equal(checked,42)
  console.log(checked,'national format and field-size combinations matched source fixture counts.')
  const contains=(draft,id)=>draft.teams.some(e=>e.id==='n:'+id)
  assert(teams['n:russia'],'manual selection must remain available')
  assert(!nationalField(world,2026,96).includes('n:russia'))
  assert(!contains(copyFinals({...phase,teamCount:96},world),'russia'))
  const expiry=world.nations.russia.bannedUntilYear
  assert(!contains(copyFinals({...phase,firstYear:expiry-1},world),'russia'))
  assert(contains(copyFinals({...phase,firstYear:expiry},world),'russia'))
  const relaxed={...world,settings:{...world.settings,ignoreHistoricalBans:true}}
  assert(contains(copyFinals(phase,relaxed),'russia'))
  assert.throws(()=>copyFinals({...phase,manualHostIds:['russia']},world),/eligible host/)
  const regional={...cup,teamCount:4,manualHostIds:['australia'],eligibilityMode:'CONFEDERATIONS',
    allowedConfederations:['OFC'],firstYear:2005}
  assert(contains(copyFinals(regional,world),'australia'))
  assert.throws(()=>copyFinals({...regional,firstYear:2006},world),/eligible host/)
  const selected={...cup,teamCount:4,eligibilityMode:'CUSTOM_NATIONS',
    customNationIds:['anguilla','germany','france','spain','russia','great_britain']}
  const restricted=structuredClone(world)
  restricted.nations.great_britain={...restricted.nations.spain,id:'great_britain',elo:3000}
  assert.deepEqual(copyFinals(selected,restricted).teams.map(e=>e.id).sort(),
    ['n:anguilla','n:france','n:germany','n:spain'])
  restricted.nations.france.active=false
  assert.throws(()=>copyFinals(selected,restricted),/Only 3 teams/)
  assert.throws(()=>copyFinals({...selected,manualHostIds:['brazil']},world),/eligible host/)
  const cohosts=copyFinals({...cup,manualHostIds:['anguilla','spain']},world)
  assert.deepEqual(cohosts.hosts,['n:anguilla','n:spain'])
  assert.equal(new Set(cohosts.teams.map(e=>e.id)).size,16)
  assert.equal(JSON.stringify(world),before)
  console.log('National copies matched 30, 112 and 16 games, medal paths, manual hosts, eligibility, replay and source isolation.')
}
