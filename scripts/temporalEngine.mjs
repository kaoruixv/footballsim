import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try {
  const {activateResult,activateResults,nationalResultPhase,clubResultPhase}=await load('temporal')
  const rows=[['2026-03-02','a'],['2026-03-01','z'],['2026-03-01','b'],['2026-03-01','b']]
  const log=[],ledger=new Set()
  const through=cursor=>activateResults(rows,cursor,r=>r[0],r=>r[1],r=>log.push(r[1]),ledger)
  assert.equal(through('2026-03-02'),ledger)
  assert.deepEqual(log,['b','z'])
  through('2026-03-03')
  through('2026-03-03')
  assert.deepEqual(log,['b','z','a'])
  assert.throws(()=>activateResult('failed',ledger,()=>{throw Error('abort')}),/abort/)
  assert(!ledger.has('failed'))
  assert.equal(clubResultPhase({date:'2026-03-02',score:{}},'2026-03-02'),'predetermined')
  assert.equal(clubResultPhase({date:'2026-03-02'},'2026-03-03'),'scheduled')

  const {startTimeline,runCommand}=await load('simulationContext')
  const {createCustomYearState}=await load('worldBuilder')
  const {createTournament,getAllTournamentMatches,recordFixture,propagateKnockoutWinners,computeTournamentLeaderboards}=await load('simulator')
  const {applyFixture,activateNationalResults}=await load('timelineCommands')
  const {changeResult}=await load('matchChanges')
  const {simulateTimeline}=await load('timelineTasks')
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
  const world=startTimeline(()=>createCustomYearState(2022),317)
  const base=runCommand(world,w=>({...w,settings:{...w.settings,matchDynamics:'shared-v1'},
    activeTournament:createTournament(2022,'WORLD_CUP',w.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')}))
  const group=base.activeTournament.groups[0]
  const later=group.matches.find(m=>m.matchday===2)
  const play=(state,id)=>applyFixture(state,{mode:'day',id}).state
  const get=(state,id=later.id)=>getAllTournamentMatches(state.activeTournament).find(m=>m.id===id)
  const snapshot=JSON.stringify(base)
  const reserved=play(base,later.id)
  assert.equal(nationalResultPhase(get(reserved)),'predetermined')
  assert.equal(JSON.stringify(base),snapshot)
  assert.deepEqual(reserved.nations,base.nations)
  assert.deepEqual(reserved.simulation,base.simulation)
  assert.deepEqual(computeTournamentLeaderboards(reserved.activeTournament),computeTournamentLeaderboards(base.activeTournament))
  assert.equal(play(reserved,later.id),reserved)
  const changed=changeResult(reserved,later.id,{score:[5,1]})
  assert.equal(changeResult(changed,later.id,{score:[5,1]}),changed)
  assert.deepEqual(changed.simulation,base.simulation)
  assert.deepEqual(changed.nations,base.nations)
  assert.deepEqual(changed.activeTournament.suspendedPlayerKeys,base.activeTournament.suspendedPlayerKeys)
  validateTimeline(json(changed))
  const first=group.matches.filter(m=>m.matchday===1)
  const partial=play(changed,first[0].id)
  const control=play(base,first[0].id)
  assert.deepEqual(partial.nations,control.nations)
  assert.deepEqual(get(partial,first[0].id),get(control,first[0].id))
  assert(!get(partial).played)
  const activated=play(partial,first[1].id)
  const live=get(activated)
  assert.equal(nationalResultPhase(live),'realised')
  assert(!live.predetermined&&live.effects.order===3)
  assert.deepEqual([live.homeScore,live.awayScore],[5,1])
  validateTimeline(activated)
  assert.deepEqual(json(activated),json(play(json(partial),first[1].id)))
  assert.equal(play(activated,later.id),activated)
  const nations=structuredClone(activated.nations)
  assert.equal(recordFixture(activated.activeTournament,live,nations),activated.activeTournament)
  assert.deepEqual(nations,activated.nations)
  assert.equal(activateNationalResults(activated,'2023-01-01'),activated)
  for(const team of [live.homeId,live.awayId]){
    const loads=activated.nations[team].workloads
    assert.equal(loads.filter(w=>w.key===live.workloadKey).length,1)
    assert(loads.at(-1).day>=loads.at(-2).day)
  }

  // Reserved finals cannot silently inherit a different finalist on correction.
  const final={...get(changed),id:'FINAL_0',stage:'FINAL'}
  const bracket=propagateKnockoutWinners([
    {id:'SF_0',winnerId:later.awayId},{id:'SF_1',winnerId:later.homeId},final
  ])
  assert(!bracket[2].predetermined&&!bracket[2].predictionRevision)
  assert(final.predetermined&&final.predictionRevision)

  // A parked future edition is still subject to the year boundary on Skip.
  const early={...base,currentYear:2021,lastDriftYear:2021,settings:{...base.settings,autoSimDisabledToArchive:false}}
  const future=changeResult(early,first[0].id,{score:[2,0]})
  assert(get(future,first[0].id).predetermined)
  assert.deepEqual(future.nations,early.nations)
  const parked={...future,ongoingTournaments:[future.activeTournament],activeTournament:null}
  const advanced=simulateTimeline(parked,{kind:'skip',year:2022}).state
  const due=getAllTournamentMatches(advanced.ongoingTournaments[0]).filter(m=>m.played)
  assert.equal(due.length,1)
  assert.deepEqual([due[0].homeScore,due[0].awayScore],[2,0])
  assert.equal(activateNationalResults(advanced,'2023-01-01'),advanced)
  console.log('PASS exclusive cursor, stable activation order, standalone matchdays, edits, yearly rollover and duplicate journals')
} finally {
  await server.close()
}
