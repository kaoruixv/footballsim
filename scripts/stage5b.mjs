import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try{
  const [mg,lu,sim,ctx,cmd,world,save,edits,fixtures,squads,exp,validate]=await Promise.all([
    'engine/management','engine/lineups',
    'engine/simulator','engine/simulationContext','engine/timelineCommands','engine/worldBuilder','save/normalize',
    'engine/matchChanges','engine/fixtures','engine/squads','engine/scoringExposure','save/validate'
  ].map(load))
  const {selectTeam,applyLoad,playerTotals,formFrom,matchDay}=mg
  const old=ctx.startTimeline(()=>world.createCustomYearState(2024),124)
  assert(!save.normalizeTimelineState(json(old)).settings.management)
  const nation=old.nations.france
  const pool=squads.getSquadForNation(nation,2024,'EUROS')
  const first=selectTeam('france',pool)
  for(const formation of Object.keys(mg.shapes)){
    for(const incomplete of [[],pool.slice(0,4),pool.filter(p=>p.position!=='GK'),pool]){
      const pick=selectTeam('x',incomplete,{formation,starters:['invalid','missing','missing']},matchDay(1906))
      if(incomplete!==pool){
        assert.equal(pick.starters.length,0)
        assert.ok(pick.pool.every(p=>p.isReal && !p.id.includes('/cover/')))
        continue
      }
      assert.equal(pick.starters.length,11)
      assert.equal(new Set(pick.squad.map(p=>p.id)).size,pick.squad.length)
      assert.equal(pick.starters[0].position,'GK')
      assert.equal(pick.bench.length,Math.min(9,pool.length-11))
    }
  }
  const keeper=first.starters[0],forward=first.starters.at(-1),replacement=first.bench.find(p=>p.position==='FW')
  const plan={starters:first.starters.map(p=>p.id),bench:first.bench.map(p=>p.id),captain:forward.id,
    substitution:{out:forward.id,in:replacement.id,minute:46},switchAt:70,late:{counter:1}}
  assert(mg.validPlan(plan))
  const rested=selectTeam('france',pool,{...plan,omitted:[keeper.id,forward.id]})
  assert(!rested.squad.some(p=>[keeper.id,forward.id].includes(p.id)))
  assert.notEqual(rested.sheet.captain,forward.id)
  const form={}
  applyLoad(form,{day:100,players:[[forward.id,40,90,0,0,0],[keeper.id,10,90,12,0,0],[replacement.id,20,55,0,1,0]]})
  const rotated=selectTeam('france',pool,plan,102,form,new Set(['france::'+first.starters[1].name]))
  assert(rotated.squad.every(p=>![keeper.id,first.starters[1].id,replacement.id].includes(p.id)))
  assert.equal(rotated.starters.at(-1).condition.fitness,72)
  assert.equal(rotated.starters.at(-1).condition.sharpness,94)
  applyLoad(form,{day:103,players:[]})
  assert(!selectTeam('france',pool,plan,113,form).pool.some(p=>p.reason))
  assert.equal(mg.recover(form[forward.id],120).fitness,100)
  const selection=selectTeam('france',pool,plan)
  const lineup=lu.buildLineup('france',2024,'EUROS',0,pool,()=>.6,selection)
  assert(lineup.incidents.some(e=>e.minute===46&&e.replacementId===replacement.id&&e.playerId===forward.id))
  assert.equal(selection.sheet.captain,forward.id)
  const side=(tactics,other={})=>lu.buildLineup('x',2026,undefined,0,pool,()=>.6,selectTeam('x',pool,{tactics,...other}))
  const rates=(a,b)=>exp.scoringExposure([a,b],[1,1]).regulation
  const even=side({})
  const base=rates(even,even)
  for(const k of Object.keys(mg.choices))assert.notDeepEqual(rates(side({[k]:1}),even),base)
  const later=rates(side({},{switchAt:65,late:{mentality:1}}),even)[0]
  assert(later>base[0]&&later<rates(side({mentality:1}),even)[0])
  for(const [style,target] of [['counter','line'],['pressing','possession']]){
    const margin=(a,b)=>{const [x,y]=rates(side({[style]:a}),side({[target]:b}));return x-y}
    assert(margin(1,1)>margin(-1,1)&&margin(1,-1)<margin(-1,-1))
  }
  const shapeRates=Object.keys(mg.shapes).map(formation=>rates(side({},{formation}),even))
  assert(shapeRates.every(([a,b])=>Math.abs(a-b)<.09))
  console.log('Availability, roster gaps, planned substitution, tactical trade-offs and shape rates',shapeRates)
  const source=ctx.runCommand(old,s=>({...s,settings:{...s.settings,management:{enabled:true,teams:{france:plan}}},
    activeTournament:sim.createEdition({type:'EUROS',year:2024,drawMode:'HISTORICAL_DRAW',withQualifications:false,
      nations:s.nations,settings:s.settings,completedTournaments:[]})}))
  const bannedState=json(source)
  const firstFixture=sim.getAllTournamentMatches(bannedState.activeTournament).find(m=>[m.homeId,m.awayId].includes('france'))
  bannedState.activeTournament.suspendedPlayerKeys={['france::'+keeper.name]:1}
  bannedState.nations.france.workloads=[{day:matchDay(2024,'2024-12-30'),key:'prior',players:[[forward.id,30,85,25,0,0]]}]
  const one=cmd.applyFixture(bannedState,{mode:'all',id:firstFixture.id}).state
  const played=sim.getAllTournamentMatches(one.activeTournament).find(m=>m.id===firstFixture.id)
  assert(!played.stats.lineups.france.some(a=>a.playerId===keeper.id||a.playerId===forward.id))
  assert(!one.activeTournament.suspendedPlayerKeys['france::'+keeper.name])
  const refreshed=edits.changeResult(one,played.id,{score:[played.homeScore,played.awayScore]},true)
  const replacementReport=sim.getAllTournamentMatches(refreshed.activeTournament).find(m=>m.id===played.id)
  assert.deepEqual(replacementReport.sheets,played.sheets)
  assert.equal(refreshed.nations.france.workloads.length,2)
  const loadEntry=refreshed.nations.france.workloads[1]
  assert.deepEqual(loadEntry,mg.workload(played.workloadKey,loadEntry.day,'france',fixtures.nationalReport(replacementReport)))
  validate.validateTimeline(json(refreshed))
  const revised=edits.changeResult(one,played.id,{score:[7,2]})
  assert.equal(revised.nations.france.workloads.length,2)
  assert.equal(revised.nations.france.workloads[1].key,played.workloadKey)
  assert.equal(bannedState.nations.france.workloads.length,1)
  // Combined 0.8.0 regression: earlier edits retain the other managed fixtures
  // and rebuild workload entries once, including calendar-projected dates.
  const franceGroup=source.activeTournament.groups.findIndex(g=>g.nationIds.includes('france'))
  // The missing side cannot erase the opponent's recorded XI, player
  // events or workloads, including on save import and fixture edit.
  const depleted=json(source)
  depleted.settings.management.teams.france={omitted:pool.map(p=>p.id)}
  const partial=json(cmd.applyFixture(depleted,{mode:'group',group:franceGroup}).state)
  const scoreOnly=partial.activeTournament.groups[franceGroup].matches.find(m=>m.stats?.teamOnly&&[m.homeId,m.awayId].includes('france'))
  assert(scoreOnly)
  const opponent=scoreOnly.homeId==='france'?scoreOnly.awayId:scoreOnly.homeId
  assert(!scoreOnly.stats.lineups.france&&!scoreOnly.sheets.france)
  assert.equal(scoreOnly.stats.lineups[opponent].filter(a=>!a.on).length,11)
  assert(partial.nations[opponent].workloads.some(r=>r.key===scoreOnly.workloadKey))
  assert(!partial.nations.france.workloads?.some(r=>r.key===scoreOnly.workloadKey))
  validate.validateTimeline(partial)
  const reapplied=edits.changeResult(partial,scoreOnly.id,{score:[2,2]},true)
  const report=reapplied.activeTournament.groups[franceGroup].matches.find(m=>m.id===scoreOnly.id)
  assert.equal(report.stats.lineups[opponent].filter(a=>!a.on).length,11)
  assert(report.goals.filter(g=>g.teamId===opponent).every(g=>g.isReal&&g.scorerId))
  assert(report.goals.filter(g=>g.teamId==='france').every(g=>g.teamOnly&&!g.scorerId))
  validate.validateTimeline(json(reapplied))
  const groupState=json(cmd.applyFixture(source,{mode:'group',group:franceGroup}).state)
  const groupBefore=groupState.activeTournament.groups[franceGroup].matches
  const targetGroupMatch=groupBefore.find(m=>m.played&&m.sheets)
  assert(targetGroupMatch)
  targetGroupMatch.fixtureDate='2024-06-16'
  targetGroupMatch.projectedFixtureDate=true
  targetGroupMatch.originalFixtureDate='2024-06-15'
  const groupSnapshot=JSON.stringify(groupState)
  const changedGroup=edits.changeResult(groupState,targetGroupMatch.id,{score:[9,0]})
  assert.equal(JSON.stringify(groupState),groupSnapshot)
  const groupAfter=changedGroup.activeTournament.groups[franceGroup].matches
  for(const previous of groupBefore.filter(m=>m.played)){
    const actual=groupAfter.find(m=>m.id===previous.id)
    assert(actual?.played)
    if(previous.id!==targetGroupMatch.id)assert.deepEqual([actual.homeScore,actual.awayScore],[previous.homeScore,previous.awayScore])
    else {
      assert.equal(actual.projectedFixtureDate,true)
      assert.equal(actual.originalFixtureDate,previous.originalFixtureDate)
      assert.equal(actual.fixtureDate,previous.fixtureDate)
    }
  }
  const managedKeys=groupAfter.filter(m=>m.sheets&&[m.homeId,m.awayId].includes('france')).map(m=>m.workloadKey)
  const workloadKeys=changedGroup.nations.france.workloads.map(w=>w.key)
  assert.deepEqual([...workloadKeys].sort(),[...managedKeys].sort())
  assert.equal(new Set(workloadKeys).size,workloadKeys.length)
  assert.deepEqual(json(changedGroup),json(edits.changeResult(json(groupState),targetGroupMatch.id,{score:[9,0]})))
  console.log('0.8.0 managed group correction preserves completed scores, calendar fields and unique workloads')
  const original=JSON.stringify(source)
  const play=s=>cmd.applyFixture(s,{mode:'instant'}).state
  const result=play(source)
  assert.equal(original,JSON.stringify(source))
  assert.deepEqual(json(result),json(play(json(source))))
  const backup=save.normalizeTimelineState(json(result))
  assert.deepEqual(backup.nations.france.workloads,json(result.nations.france.workloads))
  assert(result.nations.france.workloads.length>=3)
  const managed=sim.getAllTournamentMatches(result.activeTournament).filter(m=>m.sheets)
  assert.equal(managed.length,result.nations.france.workloads.length)
  for(const m of managed){
    for(const shot of m.stats.savedShots){
      const opposition=shot.teamId===m.homeId?m.awayId:m.homeId
      assert(m.stats.lineups[opposition].some(a=>a.playerId===shot.keeperId&&a.keeperFrom<=shot.minute&&(a.off??121)>shot.minute))
    }
  }
  const reports=managed.map(fixtures.nationalReport)
  const rows=playerTotals('france',reports)
  assert.equal(rows.reduce((s,r)=>s+r.starts,0),11*managed.length)
  assert.equal(rows.reduce((s,r)=>s+r.goals,0),reports.flatMap(r=>r.goals).filter(g=>g.teamId==='france'&&!g.isOwnGoal).length)
  assert(!edits.rollbackTournament(backup).nations.france.workloads.length)
  assert(Object.keys(formFrom(result.nations.france.workloads)).length>=11)
  const branch=structuredClone(source)
  branch.settings.management.teams.france.formation='5-3-2'
  assert.notDeepEqual(play(branch).nations.france.workloads,result.nations.france.workloads)
  const malformed=json(source)
  malformed.settings.management.teams.france.tactics={line:80}
  assert.throws(()=>validate.validateTimeline(malformed))
  console.log('National migration, timeline independence, deterministic play, rollback and totals passed')
}finally{await server.close()}
