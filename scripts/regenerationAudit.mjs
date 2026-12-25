import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
try{
  const [s,w,ctx,cmd,edits,save,mg,fx,clock,events,shoot]=await Promise.all([
    'engine/simulator','engine/worldBuilder','engine/simulationContext','engine/timelineCommands',
    'engine/matchChanges','save/validate','engine/management','engine/fixtures','engine/matchDuration',
    'engine/matchEvents','engine/shootout'
  ].map(load))
  const totals={reports:0,goals:0,assists:0,cards:0,scored:0,saved:0,missed:0,shootouts:0,kicks:0,injuryConflicts:0}
  const create=(year,type,qual=false,managed=false)=>ctx.startTimeline(()=>{
    const state=w.createCustomYearState(year)
    const activeTournament=s.createEdition({year,type,withQualifications:qual,drawMode:'HISTORICAL_DRAW',
      nations:state.nations,settings:state.settings,completedTournaments:[]})
    if(managed)state.settings.management={enabled:true,teams:Object.fromEntries(activeTournament.groups.flatMap(g=>g.nationIds.map(id=>[id,{}])))}
    return {...state,activeTournament}
  },year)
  const all=state=>s.getAllTournamentMatches(state.activeTournament)
  const results=state=>all(state).map(m=>[m.id,m.played,m.homeId,m.awayId,m.homeScore,m.awayScore,m.regulation,
    m.homePen,m.awayPen,m.winnerId,m.tieWinnerId,m.decidedBy,m.replayScore,m.effects,m.venueId,m.stats?.attendance])
  const fixed=m=>({score:[m.homeScore,m.awayScore],regulation:m.wentToExtraTime?m.regulation:undefined,
    kicks:m.homePen!=null?[m.homePen,m.awayPen]:undefined})
  function check(m){
    const end=clock.matchDuration(m),stats=m.stats
    totals.reports++
    assert.equal(stats.homePossession+stats.awayPossession,100)
    assert.equal([...stats.possessionSequence].filter(x=>x==='H').length,stats.homePossession)
    const live=events.liveMatchStats(m,end,end+1)
    if(stats.teamOnly){
      assert(!stats.lineups&&!stats.manOfTheMatch&&!m.sheets&&!stats.savedShots&&!stats.incidents)
      assert(!m.penalties?.length&&!m.shootout?.length&&!m.cards?.length)
      assert(m.goals.every(g=>g.teamOnly&&!g.scorerId&&!g.scorerName&&!g.assistId&&!g.assistName))
      assert.equal(m.goals.length,m.homeScore+m.awayScore)
      assert(live.slice(1,4).every(row=>row.home==null&&row.away==null))
      return
    }
    assert.deepEqual(live.slice(1),events.liveMatchStats(m,end,end).slice(1))
    for(const e of events.matchHighlights(m))assert(e.minute<=end&&e.minute>=1,JSON.stringify(e))
    const award=stats.manOfTheMatch
    assert(stats.lineups[award.teamId].some(p=>p.playerId===award.playerId))
    const stops=[...m.penalties,...m.shootout].filter(k=>k.keeperId===award.playerId&&k.teamId!==award.teamId&&k.outcome==='saved')
    assert.equal(Number(award.reason.match(/(\d+) penalty stops/)?.[1]??0),stops.length)
    const ids=[m.homeId,m.awayId]
    const active=(id,minute,pid)=>stats.lineups[id].find(a=>a.playerId===pid&&a.on<=minute&&(a.off??Infinity)>minute)
    for(const [side,id] of ids.entries()){
      const prefix=side?'away':'home'
      const goals=m.goals.filter(g=>g.teamId===id)
      totals.goals+=goals.length
      assert.equal(goals.length,m[prefix+'Score'])
      assert.equal(goals.filter(g=>g.minute<=90).length,m.regulation[side])
      for(const g of goals){
        const scorer=active(g.responsibleTeamId??id,g.minute,g.scorerId)
        assert.equal(scorer?.name,g.scorerName)
        if(!g.isPenalty&&!g.isOwnGoal)assert(!(scorer.keeperFrom<=g.minute))
        if(g.assistName){
          totals.assists++
          assert(!g.isPenalty&&!g.isOwnGoal&&g.assistId!==g.scorerId)
          const assist=active(id,g.minute,g.assistId)
          assert.equal(assist?.name,g.assistName)
          assert(!(assist.keeperFrom<=g.minute))
        }
      }
      const penalties=m.penalties.filter(k=>k.teamId===id)
      for(const k of penalties){
        totals[k.outcome]++
        assert.equal(active(id,k.minute,k.takerId)?.name,k.taker)
        assert(active(ids[1-side],k.minute,k.keeperId)?.keeperFrom<=k.minute)
        assert.equal(goals.some(g=>g.isPenalty&&g.minute===k.minute&&g.scorerId===k.takerId),k.outcome==='scored')
      }
      assert.equal(goals.filter(g=>g.isPenalty).length,penalties.filter(k=>k.outcome==='scored').length)
      const rows=mg.playerTotals(id,[fx.nationalReport(m)])
      const sum=key=>rows.reduce((n,r)=>n+r[key],0)
      assert.equal(sum('goals'),goals.filter(g=>!g.isOwnGoal).length)
      assert.equal(sum('assists'),goals.filter(g=>g.assistId).length)
      assert.equal(sum('yellow'),stats[prefix+'Yellows'])
      assert.equal(sum('red'),stats[prefix+'Reds'])
      for(const c of m.cards.filter(c=>c.teamId===id)){
        totals.cards++
        const a=stats.lineups[id].find(a=>a.playerId===c.playerId)
        assert(a.on<=c.minute&&c.minute<=(a.off??end))
        if(c.type==='RED')assert.equal(a.off,c.minute)
        if(c.secondYellow)assert(m.cards.some(y=>y.playerId===c.playerId&&y.type==='YELLOW'&&y.minute<c.minute))
      }
      assert(Number.isFinite(stats[prefix+'Xg'])&&stats[prefix+'Xg']>=0)
      if(m.homePen!=null){
        const kicks=m.shootout.filter(k=>k.teamId===id)
        assert.equal(kicks.filter(k=>k.outcome==='scored').length,m[prefix+'Pen'])
        for(const k of kicks){
          assert.equal(active(id,end,k.takerId)?.name,k.taker)
          assert(active(ids[1-side],end,k.keeperId)?.keeperFrom<=end)
        }
      }
    }
    totals.shootouts+=Number(m.homePen!=null)
    totals.kicks+=m.shootout.length
  }

  // Independently enumerate both kicking orders, including early finishes.
  const possible=new Set()
  function visit(h,a,n){
    const left=5-Math.ceil(n/2),right=5-Math.floor(n/2)
    if(h>a+right||a>h+left){possible.add(h+','+a);possible.add(a+','+h);return}
    if(n===10)return
    visit(h,a,n+1)
    visit(h+1-n%2,a+n%2,n+1)
  }
  visit(0,0,0)
  for(let i=0;i<100;i++)for(let j=0;j<100;j++)
    assert.equal(shoot.reachableShootout([i,j]),possible.has(i+','+j)||Math.abs(i-j)===1)
  console.log('10,000 shootout score pairs checked')

  const base=cmd.applyFixture(create(2024,'EUROS',false,true),{mode:'group',group:0}).state
  const played=all(base).filter(m=>m.played)
  const target=played[0],before=JSON.stringify(base)
  for(let seed=1;seed<=200;seed++){
    const next=edits.changeResult({...base,simulation:ctx.stream(seed)},target.id,fixed(target),true)
    assert.deepEqual(results(next),results(base))
    const t=next.activeTournament
    const rebuilt=s.restoreDiscipline(t,(prior,m)=>{
      for(const [team,players] of Object.entries(m.stats.lineups)){
        const log=next.nations[team].workloads
        const index=log.findIndex(w=>w.key===m.workloadKey)
        assert(index>=0)
        const form=mg.formFrom(log.slice(0,index))
        const available=p=>!(form[p.playerId]?.until>log[index].day)
        for(const a of players){
          assert(available(a),m.id+' injured '+a.name)
          assert(!prior.suspendedPlayerKeys[team+'::'+a.name])
        }
        const original=played.find(x=>x.id===m.id)
        totals.injuryConflicts+=original.stats.lineups[team].filter(p=>!available(p)).length
      }
      return m
    })
    assert.deepEqual(t.suspendedPlayerKeys,rebuilt.suspendedPlayerKeys)
    assert.deepEqual(t.yellowCardCounts,rebuilt.yellowCardCounts)
    check(all(next).find(m=>m.id===target.id))
    save.validateTimeline(next)
  }
  assert(totals.injuryConflicts>0)
  assert.equal(JSON.stringify(base),before)

  for(const [year,type] of [[1998,'WORLD_CUP'],[2004,'EUROS'],[2024,'COPA_AMERICA'],[2022,'WORLD_CUP']]){
    const state=cmd.applyFixture(create(year,type),{mode:'instant'}).state
    const snapshot=JSON.stringify(state)
    for(const m of state.activeTournament.knockoutMatches.filter(m=>m.played&&m.homeId&&m.awayId)){
      const next=edits.changeResult(state,m.id,fixed(m),true)
      assert.deepEqual(results(next),results(state))
      assert.equal(next.activeTournament.championId,state.activeTournament.championId)
      check(all(next).find(x=>x.id===m.id))
      save.validateTimeline(next)
    }
    const final=state.activeTournament.knockoutMatches.find(m=>m.stage==='FINAL')
    const edit=(x,f,regen=false)=>edits.changeResult(x,final.id,f,regen)
    const report=x=>all(x).find(m=>m.id===final.id)
    const draw={score:[0,0],kicks:[4,3]}
    const first=edit(state,draw)
    check(report(first))
    assert.equal(edit(first,draw),first)
    assert.throws(()=>edit(first,{...draw,kicks:[6,3]},true),/ended earlier/)
    const changed=edit(first,{...draw,kicks:[3,5]})
    check(report(changed))
    assert.deepEqual(report(first).stats.lineups,report(changed).stats.lineups)
    assert.equal(report(changed).winnerId,final.awayId)
    save.validateTimeline(JSON.parse(JSON.stringify(changed)))
    const legacy=structuredClone(first)
    Object.assign(report(legacy),{homePen:6,shootout:[],shootoutPools:undefined})
    const old={...draw,kicks:[6,3]}
    assert.equal(edit(legacy,old),legacy)
    const kept=edit(legacy,old,true)
    assert.deepEqual(results(kept),results(legacy))
    assert.equal(report(kept).shootout.length,0)
    if(year===2022){
      const tied=edit(state,{score:[2,2],regulation:[1,1],kicks:[4,3]})
      const {updatedMatch}=ctx.runCommand(tied,()=>s.regenerateMatchForFixedScore(report(tied),2,2,4,3,
        tied.nations,s.getTournamentHostIds(tied.activeTournament),year,tied.settings,true,type))
      assert.deepEqual(updatedMatch.regulation,[1,1])
      check(updatedMatch)
    }
    if(year===2004){
      const silver=edit(state,{score:[2,1],regulation:[1,1]})
      report(silver).decidedBy='SILVER_GOAL'
      const fresh=report(edit(silver,fixed(report(silver)),true))
      assert.equal(clock.matchDuration(fresh),105)
      check(fresh)
    }
    assert.equal(JSON.stringify(state),snapshot)
  }
  // Group ranking kicks settle places, never match goals or match winners.
  const euro=create(2024,'EUROS')
  const group=euro.activeTournament.groups[0]
  const last=group.matches.find(m=>m.matchday===3)
  const pair=[last.homeId,last.awayId]
  let tied=euro
  for(const m of group.matches){
    const same=pair.includes(m.homeId)===pair.includes(m.awayId)
    const score=same?[0,0]:pair.includes(m.homeId)?[1,0]:[0,1]
    tied=edits.changeResult(tied,m.id,{score})
  }
  const decider=tied.activeTournament.groups[0].rankingShootout
  assert(decider)
  const rerolled=edits.changeResult(tied,decider.matchId,{score:[0,0]},true)
  const refreshed=rerolled.activeTournament.groups[0].rankingShootout
  assert.deepEqual(results(rerolled),results(tied))
  for(const key of ['home','away','winnerId'])assert.equal(refreshed[key],decider[key])
  assert.notDeepEqual(refreshed.kicks,decider.kicks)
  save.validateTimeline(rerolled)
  console.log('EURO group ranking shootout retained places and scores')

  const qualifier=cmd.applyFixture(create(2026,'WORLD_CUP',true),{mode:'day',zone:0}).state
  const sample=all(qualifier).filter(m=>m.played&&!m.awardedScore&&m.stats&&!edits.planChange(qualifier.activeTournament,m).reason)
  assert(sample.length)
  for(const m of sample.slice(0,16)){
    const next=edits.changeResult(qualifier,m.id,fixed(m),true)
    assert.deepEqual(results(next),results(qualifier))
    assert.deepEqual(next.activeTournament.participantIds,qualifier.activeTournament.participantIds)
    check(all(next).find(x=>x.id===m.id))
    save.validateTimeline(next)
  }
  console.log('2026 qualifying reports checked',Math.min(sample.length,16))
  console.log(totals)
}finally{await server.close()}
