import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const original=Math.random
try{
  let seed=300
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const [s,w,edits,combined]=await Promise.all(['engine/simulator','engine/worldBuilder','engine/matchChanges','engine/combinedNational'].map(load))
  const start=(y,history=[],mode='HISTORICAL_DRAW')=>{
    const st=w.createCustomYearState(y)
    return {...st,activeTournament:s.createTournament(y,'NATIONS_LEAGUE',st.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO',mode,[],history)}
  }
  const {leaguePresentation}=await load('components/nationsLeagueStandings')
  const {unlAccess}=await load('data/historical/unlAccess')
  for(const [year,order] of Object.entries(unlAccess)){
    const {activeTournament:t,nations}=start(+year)
    assert.deepEqual(new Set(t.groups.flatMap(g=>g.nationIds)),new Set(order))
    const redrawn=s.redrawFinalsGroups(t,nations,[]).updatedTournament
    for(const g of t.groups){
      for(const id of g.nationIds){
        assert.equal(g.ranking[id],order.indexOf(id)+1)
        assert(redrawn.groups.some(x=>x.leagueTier===g.leagueTier&&x.nationIds.includes(id)))
      }
    }
  }
  const recorded=start(2027)
  const real=s.startRecordedUnlKnockouts(recorded.activeTournament)
  const projection=s.leagueProjection(real,recorded.nations)
  assert.deepEqual(projection.standings,real.movementBaseline)
  const tiers=['A','B','C','D']
  const unique=ids=>assert.equal(new Set(ids).size,ids.length)
  const members=(t,tier)=>t.groups.filter(g=>g.leagueTier===tier).flatMap(g=>g.nationIds)
  const checkField=(t,prior)=>{
    for(const tier of tiers) assert.deepEqual(new Set(members(t,tier)),new Set(prior.leagueMembers[tier]))
  }
  const ui=leaguePresentation(real,recorded.nations)
  for(const id of projection.bands.C[1]) assert.equal(ui.rows.get(id).kind,'PLAYOFF')
  for(const id of projection.bands.C[3]) assert.equal(ui.rows.get(id).kind,'NONE')
  for(const id of members(real,'D')) assert.match(ui.rows.get(id).label,/restructure/)
  assert.deepEqual(projection.bands.A[2].map(id=>ui.rows.get(id).kind),['NONE','NONE','BUBBLE','BUBBLE'])
  assert.deepEqual(projection.bands.A[3].map(id=>ui.rows.get(id).kind),['BUBBLE','BUBBLE','RELEGATED','RELEGATED'])
  const modern=start(2025)
  const group=modern.activeTournament.groups.find(g=>g.leagueTier==='C')
  const leader=group.nationIds[0]
  const view=()=>leaguePresentation(modern.activeTournament,modern.nations)
  assert.match(view().rows.get(leader).label,/Pending|Provisional/)
  for(const m of group.matches){
    if(m.matchday===6) continue
    Object.assign(m,{played:true,homeScore:Number(m.homeId===leader),awayScore:Number(m.awayId===leader)})
  }
  assert.match(view().rows.get(leader).label,/Confirmed · Promoted/)
  const table=s.computeGroupStandings(group,modern.nations,2025,'NATIONS_LEAGUE')
  assert.equal(table[0].points,15)
  assert.match(view().rows.get(table[3].nationId).label,/Provisional/)
  // A complete group is still provisional at a cross-group boundary.
  for(const m of group.matches) if(!m.played) Object.assign(m,{played:true,homeScore:0,awayScore:0})
  const bottom=s.computeGroupStandings(group,modern.nations,2025,'NATIONS_LEAGUE')[3].nationId
  assert.match(view().rows.get(bottom).label,/Provisional/)
  const old=start(2023)
  const bGroups=old.activeTournament.groups.filter(g=>g.leagueTier==='B')
  for(const g of bGroups){
    for(const m of g.matches) Object.assign(m,{played:true,homeScore:0,awayScore:0})
    g.officialTable=s.computeGroupStandings(g,old.nations,2023,'NATIONS_LEAGUE')
  }
  assert(s.placeRows(bGroups,0,old.nations,2023,'NATIONS_LEAGUE','UEFA').every(r=>r.played===4))
  const {validateTimeline}=await load('save/validate')
  const {competitionMode}=await load('engine/competitionFormats')
  const saved=start(2025)
  saved.settings={...saved.settings,competitionFormats:{NATIONS_LEAGUE:{2027:'HISTORICAL_DRAW'}}}
  assert.equal(competitionMode(saved,'NATIONS_LEAGUE',2029,'SEEDED_POTS'),'HISTORICAL_DRAW')
  // Equal results leave access order as the last criterion. An edit before
  // the draw must move the winner into C and replace the D play-off entrant.
  const tied=saved.activeTournament
  for(const g of tied.groups){
    g.ranking=Object.fromEntries(g.nationIds.map((id,i)=>[id,i+1]))
    for(const m of g.matches) Object.assign(m,{played:true,homeScore:0,awayScore:0})
  }
  const d=tied.groups.find(g=>g.leagueTier==='D')
  const [winner,runner,last]=d.nationIds
  assert.deepEqual(s.computeGroupStandings(d,saved.nations,2025,tied.type).map(r=>r.nationId),d.nationIds)
  const target=d.matches.findLast(m=>m.homeId===last&&m.awayId===runner)
  const corrected=edits.changeResult(saved,target.id,{score:[2,0]})
  const ko=s.startFinalRounds(corrected.activeTournament,corrected.nations)
  assert(ko.nationsLeagueStandings.promotedIds.includes(last))
  assert(!ko.nationsLeagueStandings.promotedIds.includes(winner))
  assert(ko.knockoutMatches.some(m=>m.id.startsWith('UNL_C_')&&m.matchday===1&&m.homeId===winner))
  const replay=s.startFinalRounds(JSON.parse(JSON.stringify(corrected.activeTournament)),corrected.nations)
  assert.deepEqual(replay.knockoutMatches,ko.knockoutMatches)
  let history=[]
  for(const [y,legs,sizes] of [[2019,0,[16,16,16,7]],[2021,4,[16,16,16,7]],[2023,2,[16,16,16,6]],
    [2025,20,[16,16,16,6]],[2027,16,[18,18,18,0]],[2029,24,[18,18,18,0]],[2031,24,[18,18,18,0]]]){
    const st=start(y,history)
    const {activeTournament:t,nations,settings}=st
    if(history.length&&y!==2023) checkField(t,history[0].nationsLeagueStandings)
    if(y>=2029){
      assert.equal(t.groups.length,9)
      for(const g of t.groups) for(const [i,id] of g.nationIds.entries()){
        const games=g.matches.filter(m=>[m.homeId,m.awayId].includes(id))
        assert.equal(games.filter(m=>m.homeId===id).length,3)
        assert.equal(games.length,6)
        unique(games.map(m=>m.matchday))
        assert.equal(new Set(games.flatMap(m=>[m.homeId,m.awayId])).size,6)
        assert.equal(games.filter(m=>[m.homeId,m.awayId].includes(g.nationIds[i^1])).length,2)
      }
    }
    const {updatedTournament:done,updatedNations}=s.runFixtures(t,nations,settings,{mode:'instant'})
    const summary=done.nationsLeagueStandings
    assert.equal(done.status,'FINISHED')
    validateTimeline(JSON.parse(JSON.stringify({...st,nations:updatedNations,activeTournament:null,tournaments:[done]})))
    assert.deepEqual(Object.values(summary.leagueMembers).map(a=>a.length),sizes)
    unique(Object.values(summary.leagueMembers).flat())
    unique([...summary.promotedIds,...summary.relegatedIds])
    assert.equal(summary.leagueMembers.A[0],done.championId)
    const po=done.knockoutMatches.filter(m=>m.stage==='PLAYOFF')
    const qf=done.knockoutMatches.filter(m=>m.stage==='QF')
    assert.equal(po.length,legs)
    assert.equal(qf.length,y>=2025?8:0)
    const second=[...po,...qf].filter(m=>m.matchday===2)
    unique(second.flatMap(m=>[m.homeId,m.awayId]))
    const semis=done.knockoutMatches.filter(m=>m.stage==='SF').flatMap(m=>[m.homeId,m.awayId])
    const {bands,routes}=s.leagueProjection(done,nations)
    assert.deepEqual(new Set(semis),new Set(qf.length?qf.filter(m=>m.matchday===2).map(m=>m.tieWinnerId):bands.A[0]))
    for(const m of second){
      const first=[...po,...qf].find(x=>x.homeId===m.awayId&&x.awayId===m.homeId)
      assert.equal(first.matchday,1)
      const margin=m.homeScore+first.awayScore-m.awayScore-first.homeScore
      assert(m.tieWinnerId)
      if(margin)assert.equal(m.tieWinnerId,margin>0?m.homeId:m.awayId)
      if(m.stage==='QF'){
        assert(!t.groups.some(g=>g.nationIds.includes(m.homeId)&&g.nationIds.includes(m.awayId)))
        for(const id of [m.homeId,m.awayId]) assert.equal(routes.get(id),'quarter')
      }else{
        assert.equal(routes.get(m.homeId),'downTie')
        assert.equal(routes.get(m.awayId),y<2025?'downTie':'upTie')
        const tier=m.id.split('_')[1]
        assert(summary.leagueMembers[tier].includes(m.tieWinnerId))
        assert(summary.leagueMembers[tiers[tiers.indexOf(tier)+1]].includes(m.homeId===m.tieWinnerId?m.awayId:m.homeId))
      }
    }
    if(y===2025){
      const before={...done,status:'GROUPS',knockoutMatches:[],nationsLeagueStandings:undefined}
      const rows=leaguePresentation(before,nations).rows
      assert.deepEqual(bands.C[3].map(id=>rows.get(id).kind),['BUBBLE','BUBBLE','RELEGATED','RELEGATED'])
      for(const id of bands.C[1])assert.equal(rows.get(id).kind,'PLAYOFF')
      for(const i of [0,1,2])for(const id of bands.D[i])assert.equal(rows.get(id).kind,['DIRECT','PLAYOFF','NONE'][i])
      const first=po.find(m=>m.matchday===1)
      const secondId=first.id.replace(/1$/,'2')
      let edit={...st,activeTournament:done,nations:updatedNations}
      for(const score of [[12,0],[0,12],[12,0]]){
        edit=edits.changeResult(edit,first.id,{score})
        const cup=edit.activeTournament
        assert.equal(cup.status,'FINISHED')
        assert.equal(cup.knockoutMatches.find(m=>m.id===secondId).tieWinnerId,score[0]?first.homeId:first.awayId)
        assert.equal(cup.nationsLeagueStandings.promotedIds.includes(first.homeId),!!score[0])
        unique(Object.values(cup.nationsLeagueStandings.leagueMembers).flat())
        checkField(start(2027,[cup]).activeTournament,cup.nationsLeagueStandings)
      }
    }
    history=[done]
  }
  const date='2026-07-01'
  let national=combined.startCombinedNational(date,date,42)
  national=combined.advanceCombinedNational(national,date,'2026-12-30')
  const cup=national.world.ongoingTournaments.find(t=>t.type==='NATIONS_LEAGUE')
  assert.equal(cup.status,'KNOCKOUT')
  assert.equal(cup.knockoutMatches.filter(m=>m.stage==='PLAYOFF').length,16)
  national=combined.advanceCombinedNational(national,'2026-12-30','2028-12-30')
  const prior=national.world.tournaments.find(t=>t.type==='NATIONS_LEAGUE'&&t.year===2027)
  const next=national.world.ongoingTournaments.find(t=>t.type==='NATIONS_LEAGUE'&&t.year===2029)
  checkField(next,prior.nationsLeagueStandings)
  assert.equal(next.knockoutMatches.filter(m=>m.stage==='PLAYOFF').length,24)
  // A smaller 2029 field retains four groups per tier without a League D.
  const reduced=start(2025,[],'SEEDED_POTS')
  const draw={...reduced.activeTournament,year:2029,
    groups:reduced.activeTournament.groups.filter(g=>g.leagueTier!=='D')}
  const {bands,routes}=s.leagueProjection(draw,reduced.nations)
  assert.equal(bands.A.length,4)
  const qualifiers=[...routes].filter(([,route])=>route==='quarter').map(([id])=>id)
  assert.equal(qualifiers.length,8)
  assert.deepEqual(qualifiers,bands.A.slice(0,2).flat())
  console.log('UNL 2019–31, recorded 2027, cross-group ranking, clinches, aggregate edits and combined 2027 → 2029 passed')
}finally{Math.random=original;await server.close()}
