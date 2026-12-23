import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [s,w,ctx,bids,calendar,save,players,stadiums]=await Promise.all([
    'engine/simulator','engine/worldBuilder','engine/simulationContext','engine/hostVoting',
    'engine/calendarAdvance','save/validate','engine/squads','data/stadiums'].map(load));
  const start=year=>ctx.startTimeline(()=>w.createCustomYearState(year),57);
  const copy=x=>JSON.parse(JSON.stringify(x));
  const type='WORLD_CUP';
  let built=0;
  for(const [year,ids,drawMode] of [
    [1906,['england'],'INVITATIONS'],[1930,['uruguay'],'HISTORICAL_DRAW'],
    [2022,['qatar'],'HISTORICAL_DRAW'],[2026,['usa','canada','mexico'],'SEEDED_POTS'],
    [1958,['sweden'],'SEEDED_POTS'],[2030,['germany'],'SEEDED_POTS']
  ]){
    const state=start(year), {nations,settings}=state;
    const vote=bids.runHostVote(year,type,nations,[],35,undefined,[ids]);
    assert.deepEqual(vote?.winnerIds,ids,String(year));
    const legacy={...stadiums.HISTORICAL_STADIUMS[0],id:'legacy_'+year};
    state.customStadiums=[legacy];
    const manual=ctx.runCommand(state,()=>{
      const t=s.createEdition({year,type,nations,settings,preferredHostIdOrIds:ids,
        hostVote:vote,drawMode,completedTournaments:[]});
      assert(t,String(year));
      const plan=s.prepareVenues(state,t);
      built+=plan.newStadiums.length;
      const world={...state,customStadiums:plan.allCustomStadiums};
      const {updatedTournament,updatedNations}=ctx.withWorld(world,()=>s.runFixtures(t,nations,settings,{mode:'instant'}));
      s.creditTitle(updatedTournament,updatedNations);
      return {...world,tournaments:[updatedTournament],nations:updatedNations};
    });
    const instant=ctx.runCommand(state,()=>{
      const r=s.runFullTournamentInstant(year,type,nations,settings,ids,false,[],drawMode,undefined,[],[],undefined,vote);
      return {...state,tournaments:[r.tournament],nations:r.updatedNations,customStadiums:r.allCustomStadiums};
    });
    const t=instant.tournaments[0];
    assert.deepEqual(t.hostVote,vote);
    assert.deepEqual(s.getTournamentHostIds(t),ids);
    assert.equal(instant.customStadiums[0].id,legacy.id);
    assert.deepEqual(instant,manual);
    if(year===1958) assert(s.getAllTournamentMatches(t).some(m=>m.venueId?.startsWith('exp_')));
    save.validateTimeline(copy(instant));
    assert.deepEqual(state.customStadiums,[legacy]);
    assert.equal(ctx.simulationRules(),undefined);
    console.log(year,ids.join('/'),instant.customStadiums.length-1,'new stadiums, identical fixtures and ballot');
  }
  assert(built>0);
  const base=start(2026);
  const two={usa:base.nations.usa,germany:base.nations.germany};
  const winners=new Set();
  for(let seed=1;seed<500&&winners.size<2;seed++){
    const ballot=()=>ctx.runCommand({...base,simulation:ctx.stream(seed)},()=>({
      vote:bids.runHostVote(2026,type,two,[],100,['usa','germany'])})).vote;
    const vote=ballot();
    const round=vote?.rounds.at(-1);
    if(!round?.lot) continue;
    assert.deepEqual(vote,ballot());
    assert.match(vote.summary,/decided by lot/);
    assert.equal(round.lot.selectedBidId,round.votes[0].bidId);
    assert.equal(round.lot.purpose,'winner');
    assert.equal(round.votes[0].votes,round.votes[1].votes);
    winners.add(vote.winnerId);
  }
  assert.equal(winners.size,2);
  const checkpoint={...base,forward:{start:2026,end:2027,seed:1234}};
  const events=[];
  const progressed=calendar.advanceSeason(checkpoint,(name,count)=>events.push([name,count]));
  assert(events.some(([,n])=>n>0));
  assert.deepEqual(copy(progressed),copy(calendar.advanceSeason(copy(checkpoint))));
  const union={...base.nations.england,id:'union',constituentIds:['england','england','scotland']};
  const squad=()=>players.getSquadForNation(union,2022,type);
  const row=squad().find(p=>p.originNationId);
  assert(row);
  assert(!players.getSquadForNation(union,2022,type,{},new Set(['union::'+row.name])).some(p=>p.id===row.id));
  assert.notDeepEqual(players.getSquadForNation(union,2022,type,{[row.id]:-10}),squad());
  assert.notDeepEqual(players.getSquadForNation(union,2010,type),squad());
  union.constituentIds=['brazil'];
  assert(!squad().some(p=>p.id===row.id));
  console.log('Both seeded tie winners, checkpoint restart, bans, ratings, year and union edits passed.');
} finally {await server.close()}
