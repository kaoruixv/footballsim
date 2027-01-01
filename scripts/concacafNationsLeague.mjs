import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {createCustomYearState}=await load('engine/worldBuilder');
  const {startTimeline,withWorld,runCommand}=await load('engine/simulationContext');
  const {processEventsUpToYear,calendarPlan}=await load('engine/calendarAdvance');
  const {createEdition,completeEdition,getEligibleNations,getAllTournamentMatches,buildCnlGoldCup}=await load('engine/simulator');
  const {nationalFixtureDate}=await load('engine/nationalFixtureDates');
  const {propagateCnlExtras}=await load('engine/concacafNationsLeague');
  const semi=(id,homeId,awayId,winnerId)=>({id,stage:'PLAYOFF',homeId,awayId,played:false,homeScore:null,awayScore:null,
    predetermined:{id,stage:'PLAYOFF',homeId,awayId,played:true,homeScore:winnerId===homeId?1:0,awayScore:winnerId===awayId?1:0,winnerId}});
  const provisional=[semi('CNL_B_SF0','haiti','jamaica','haiti'),semi('CNL_B_SF1','cuba','canada','canada'),
    {id:'CNL_B_FINAL',stage:'PLAYOFF',homeId:null,awayId:null,played:false,homeScore:null,awayScore:null}];
  const projected=propagateCnlExtras(provisional);
  assert.deepEqual([projected[2].homeId,projected[2].awayId],['haiti','canada']);
  assert.deepEqual([propagateCnlExtras(projected,false)[2].homeId,propagateCnlExtras(projected,false)[2].awayId],[null,null]);
  const reserved={...projected[2],predetermined:{...projected[2],played:true,homeScore:2,awayScore:0,winnerId:'haiti'}};
  const revised=propagateCnlExtras([semi('CNL_B_SF0','haiti','jamaica','jamaica'),projected[1],reserved]);
  assert.equal(revised[2].homeId,'jamaica');
  assert.equal(revised[2].predetermined,undefined,'Changed CNL finalist cannot inherit old reservation');

  const {validateTimeline}=await load('save/validate');
  const base=startTimeline(()=>createCustomYearState(2026),19);
  assert(!calendarPlan(base,2026,true).some(a=>a.type==='CONCACAF_NATIONS_LEAGUE'));
  const enabled=processEventsUpToYear({...base,settings:{...base.settings,enableConcacafNationsLeague:true}},2026);
  assert.equal(getEligibleNations(enabled.nations,'WORLD_CUP',2026).length,getEligibleNations(base.nations,'WORLD_CUP',2026).length);
  assert.equal(getEligibleNations(enabled.nations,'CONCACAF_NATIONS_LEAGUE',2027).length,41);
  assert(calendarPlan(enabled,2026,true).some(a=>a.type==='CONCACAF_NATIONS_LEAGUE'&&a.phase==='LEAGUE_PHASE'));
  const make=(state,year)=>withWorld(state,()=>createEdition({year,type:'CONCACAF_NATIONS_LEAGUE',nations:state.nations,settings:state.settings,drawMode:'HISTORICAL_DRAW',completedTournaments:state.tournaments}));
  let result;
  const world=runCommand(enabled,state=>{
    const t=make(state,2027);assert(t);assert.equal(new Set(t.participantIds).size,41);
    assert.deepEqual(['A','B','C'].map(tier=>t.groups.filter(g=>g.leagueTier===tier).length),[2,4,3]);
    assert.equal(t.groups.flatMap(g=>g.matches).length,90);
    assert(t.groups.flatMap(g=>g.matches).every(m=>m.projectedFixtureDate===false));
    for(const g of t.groups)for(const id of g.nationIds){
      const home=g.matches.filter(m=>m.homeId===id),away=g.matches.filter(m=>m.awayId===id);
      if(g.leagueTier==='A'){assert.equal(home.length,2);assert.equal(away.length,2);assert.equal(new Set([...home.map(m=>m.awayId),...away.map(m=>m.homeId)]).size,3)}
      else assert.equal(home.length+away.length,g.leagueTier==='B'?6:4);
      assert(g.matches.every(m=>nationalFixtureDate(t,m)>='2026-09-01'&&nationalFixtureDate(t,m)<'2027-01-01'));
    }
    result=completeEdition(t,state.nations,state.settings,state.tournaments);
    assert(result,'CNL must finish');
    return {...state,nations:result.updatedNations,tournaments:[result.tournament],currentYear:2027,customStadiums:result.allCustomStadiums};
  });
  validateTimeline(world);
  const finished=result.tournament;
  const {leaguePresentation}=await load('components/nationsLeagueStandings');
  const {rows,summary}=leaguePresentation(finished,world.nations);
  assert.equal(rows.size,37);
  assert.equal([...rows.values()].filter(r=>r.kind==='RELEGATED').length,8);
  assert.equal(summary.promotedIds.length,8);
  assert.equal(finished.knockoutMatches.filter(m=>m.stage==='QF').length,8);
  assert(getAllTournamentMatches(finished).every(m=>m.played));
  assert.deepEqual(['A','B','C'].map(tier=>finished.nationsLeagueStandings.leagueMembers[tier].length),[16,16,9]);
  assert.equal(finished.nationsLeagueStandings.promotedIds.length,8);
  assert.equal(finished.nationsLeagueStandings.relegatedIds.length,8);
  assert.equal(finished.knockoutMatches.filter(m=>m.id.startsWith('CNL_GC_')).length,14);
  assert.equal(finished.knockoutMatches.filter(m=>/^CNL_[BC]_FINAL$/.test(m.id)&&m.played).length,2);
  const gold=runCommand(world,state=>{const t=buildCnlGoldCup(finished,state.nations);assert(t);assert.equal(t.qualificationRoutes.filter(r=>r.kind==='Direct').length,8);assert.equal(t.qualificationRoutes.filter(r=>r.kind==='Playoff').length,7);assert.equal(new Set(t.participantIds).size,16);for(const g of t.groups)for(const id of g.nationIds){assert.equal(g.matches.filter(m=>m.homeId===id).length,2);assert.equal(g.matches.filter(m=>m.awayId===id).length,2)}const result=completeEdition(t,state.nations,state.settings,state.tournaments);assert(result);assert.equal(result.tournament.knockoutMatches.filter(m=>m.stage==='QF').length,4);return {...state,tournaments:[...state.tournaments,result.tournament],nations:result.updatedNations}});
  validateTimeline(JSON.parse(JSON.stringify(gold)));
  const next=runCommand(world,state=>{const t=make(state,2029);assert(t);assert.equal(new Set(t.participantIds).size,41);for(const g of t.groups.filter(g=>g.leagueTier==='A'))for(const id of g.nationIds){assert.equal(g.matches.filter(m=>m.homeId===id).length,2);assert.equal(g.matches.filter(m=>m.awayId===id).length,2)}return {...state,activeTournament:t,currentYear:2029}});
  validateTimeline(JSON.parse(JSON.stringify(next)));
  const {startCombinedNational,advanceCombinedNational}=await load('engine/combinedNational');
  for(const start of ['2026-01-01','2026-07-01']){
    const initial=startCombinedNational(start,start,19,true);
    const advanced=advanceCombinedNational(initial,start,'2030-01-01');
    const cnl=advanced.world.tournaments.find(t=>t.type==='CONCACAF_NATIONS_LEAGUE');
    assert(cnl,'combined calendar must complete CNL '+start);
    const gold=advanced.world.tournaments.find(t=>t.type==='GOLD_CUP'&&t.year===2027);
    assert(gold?.cnlGoldCup,'combined calendar must complete linked Gold Cup '+start);
    const nextCnl=advanced.world.tournaments.find(t=>t.type==='CONCACAF_NATIONS_LEAGUE'&&t.year===2029);
    const nextGold=advanced.world.tournaments.find(t=>t.type==='GOLD_CUP'&&t.year===2029);
    assert(nextCnl?.nationsLeagueStandings&&nextGold?.cnlGoldCup&&nextGold.guestIds===undefined,'projected 2029 continuation '+start);
    validateTimeline(advanced.world);
  }
  console.log('PASS modern CNL 41 teams, matches, two-leg QF, movement, next field, saved validation and unchanged FIFA eligibility');
}finally{await server.close()}
