import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try{
  const [mg,lu,club,coach,adapter,sim,ctx,cmd,world,save,edits,fixtures,squads,exp,validate]=await Promise.all([
    'engine/management','engine/lineups','engine/club/index','engine/club/coaching','engine/club/players',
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
      assert.equal(pick.starters.length,11)
      assert.equal(new Set(pick.squad.map(p=>p.id)).size,pick.squad.length)
      assert.equal(pick.starters[0].position,'GK')
      assert(pick.bench.length>=7)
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
  const side=(tactics,other={})=>lu.buildLineup('x',2026,undefined,0,[],()=>.6,selectTeam('x',[],{tactics,...other}))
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
  const start='2026-07-01'
  const read=p=>JSON.parse(readFileSync('public/clubs/'+release.version+'/'+start+'/'+p+'.json'))
  const packs=[read('core/ENG.1')]
  const settings={'ENG.1':'detailed'}
  const initial=club.create(packs,51,settings)
  const id=Object.keys(packs[0].clubs)[0]
  const row={player:'Test',source:'Transfermarkt',lastSeen:'2025-12-01',providerId:'25',position:'Goalkeeper',laterMove:false}
  const fallback=adapter.observedPlayers({asOf:start,evidence:[row,row,{...row,providerId:'26',laterMove:true},
    {...row,providerId:'27',lastSeen:start},{...row,providerId:'28',source:'Match report'}]})
  assert.deepEqual(fallback.map(p=>[p.id,p.position]),[['tm/25','GK']])
  const roster=adapter.referencePlayers(id,read('squad/'+id))
  assert(roster.length&&roster.every(p=>p.isReal))
  const manage=(s,p)=>club.apply(s,{type:'manage',club:id,enabled:true,selection:{roster,plan:p}})
  const advance=(s,through)=>club.apply(s,{type:'advance',through})
  // C0.6 evidence-only club on the C4 calendar, without an FC squad.
  const bul=read('core/BUL.1')
  const observedId='774e170cd2d513145bf5'
  assert(!bul.clubs[observedId].profile.squad)
  const observedRoster=adapter.observedPlayers(read('detail/'+observedId))
  assert(observedRoster.length>=11)
  const levels={'BUL.1':'detailed'}
  const bulManaged=club.apply(club.create([bul],51,levels),{type:'manage',club:observedId,
    enabled:true,selection:{roster:observedRoster,plan:{formation:'4-3-3'}}})
  const observedState=advance(bulManaged,'2026-11-30')
  assert(coach.clubHistory(observedState,observedId).reports.length>0)
  club.clubEngine.validate(json(observedState),start,levels)
  assert.deepEqual(json(observedState),json(advance(json(bulManaged),'2026-11-30')))
  const a=manage(initial,{formation:'3-5-2'})
  const b=advance(a,'2026-10-31')
  const history=s=>coach.clubHistory(s,id)
  assert(history(b).reports.length>=4)
  assert.deepEqual(json(b),json(advance(json(a),'2026-10-31')))
  assert(!initial.options.coaching)
  const c=advance(manage(b,{formation:'4-3-3'}),'2026-12-31')
  assert.deepEqual(history(c).reports.slice(0,history(b).reports.length),history(b).reports)
  assert.equal(history(c).reports.at(-1).sheets[id].formation,'4-3-3')
  club.clubEngine.validate(json(c),start,settings)
  const off=club.apply(c,{type:'manage',club:id,enabled:false})
  assert.deepEqual(history(advance(off,'2027-02-01')).reports,history(c).reports)
  const background=club.apply(a,{type:'advance',through:'2026-10-31'},{'ENG.1':'background'})
  assert.equal(history(background).reports.length,0)
  const target=c.editions[0].fixtures.find(f=>f.players)
  const corrected=club.apply(c,{type:'edit',competition:'ENG.1',match:target.id,score:{hg:3,ag:2}})
  club.clubEngine.validate(json(corrected),start,settings)
  assert.equal(history(corrected).reports.length,history(c).reports.length)
  assert.equal(history(corrected).reports[0].goals.length,5)
  console.log('C0.6 embedded squad, detailed replay, edits, switching and background passed')
  const both={...settings,'ENG.EFL':'detailed'}
  const linked=club.create([...packs,read('core/ENG.EFL')],51,both)
  const multi=advance(manage(linked,{formation:'4-3-3'}),'2027-06-01')
  club.clubEngine.validate(json(multi),start,both)
  assert(multi.editions.some(e=>e.competition==='ENG.EFL'&&e.fixtures.some(f=>f.players)))
  const playedAhead=club.apply(a,{type:'simulate',competition:'ENG.1',
    match:initial.editions[0].fixtures.filter(f=>f.home===id||f.away===id).at(-1).id})
  const after=advance(playedAhead,'2026-09-01')
  assert.deepEqual(history(after).reports[0],history(playedAhead).reports[0])
  club.clubEngine.validate(json(after),start,settings)
  console.log('League, cup and out-of-order club replay passed')
  const timings=[]
  for(const [mode,source] of [['automatic',linked],['managed',manage(linked,{formation:'4-3-3'})]]){
    const times=[]
    let bytes
    for(let run=0;run<5;run++){
      const start=performance.now()
      const season=advance(source,'2027-06-01')
      times.push(performance.now()-start)
      bytes=Buffer.byteLength(JSON.stringify(season))
    }
    timings.push({mode,ms:Math.round(times.sort((a,b)=>a-b)[2]),bytes})
  }
  console.log('League and cup projection and JSON size',timings)
  const counts={injury:0,red:0,extra:0,six:0}
  for(let seed=0;seed<5000;seed++){
    const f=club.playMatch({id:'final',home:'h',away:'a',date:start,stage:'final',deciding:true},
      {h:{id:'h',elo:1500},a:{id:'a',elo:1500}},seed,'sample',{},true,undefined,undefined,{day:1,teams:{},forms:{}})
    const r=f.players
    if(r.duration===120)counts.extra++
    for(const id of ['h','a']){
      const apps=r.lineups[id]
      const active=(pid,t)=>apps.some(a=>a.playerId===pid&&a.on<=t&&(a.off??121)>t)
      assert.equal(apps.length,new Set(apps.map(a=>a.playerId)).size)
      for(const a of apps){
        const m=a.off??a.on
        const field=apps.filter(p=>active(p.playerId,m))
        assert(field.length<=11&&field.length>=7)
        assert.equal(field.filter(p=>p.keeperFrom<=m).length,1)
      }
      const subs=r.incidents.filter(e=>e.teamId===id&&e.kind==='substitution')
      assert(subs.length<=5+Number(r.duration===120))
      assert(new Set(subs.map(e=>e.minute).filter(m=>m!==46&&m<91)).size<=3)
      if(subs.length===6)counts.six++
      for(const e of subs)assert(!active(e.playerId,e.minute)&&active(e.replacementId,e.minute))
      for(const g of r.goals.filter(g=>g.teamId===id)){
        assert(active(g.scorerId,g.minute))
        if(g.assistId)assert(active(g.assistId,g.minute)&&g.assistId!==g.scorerId)
      }
      for(const c of r.cards.filter(c=>c.teamId===id)){
        if(c.type==='RED'){counts.red++;assert(!active(c.playerId,c.minute))}
        else assert(active(c.playerId,c.minute))
      }
      for(const e of r.incidents.filter(e=>e.teamId===id&&e.kind==='injury'&&e.forcedExit)){
        counts.injury++;assert(!active(e.playerId,e.minute))
      }
    }
  }
  assert(Object.values(counts).every(n=>n>0))
  console.log('5,000 managed finals passed',counts)
}finally{await server.close()}
