import assert from 'node:assert/strict';
import {createServer} from 'vite';

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const {startCombinedNational,advanceCombinedNational,activeNationalFixtures,nationalFixtureDate}=await load('engine/combinedNational');
  const {playSharedNationalFixture,changeNational}=await load('club/combinedSaves');
  const {simulateTimeline,encodeTimeline}=await load('engine/timelineTasks');
  const {validateTimeline}=await load('save/validate');
  const {normalizeTimelineState}=await load('save/normalize');
  const {getAllTournamentMatches}=await load('engine/simulator');
  const start='2026-07-01',date='2026-07-02',after='2026-07-03';
  const national=startCombinedNational(start,start,42);
  national.world.settings.matchDynamics='shared-v1';
  const input={date:start,national,snapshot:{}};
  const edition=national.world.ongoingTournaments.find(t=>t.type==='WORLD_CUP');
  const target=activeNationalFixtures(edition).find(m=>!m.played&&m.homeId&&m.awayId&&nationalFixtureDate(edition,m)===date);
  assert(target,'Expected a ready fixture after the start day');
  const lookup=world=>{
    const t=[world.activeTournament,...world.ongoingTournaments,...world.tournaments].find(t=>t?.id===edition.id);
    return getAllTournamentMatches(t).find(m=>m.id===target.id);
  };
  function reload(world){
    const {body,additions}=encodeTimeline(world,world.tournaments.map(()=>null));
    const backup={...JSON.parse(body),tournaments:[...additions.values()].map(s=>JSON.parse(s))};
    const original=JSON.stringify(backup);
    const restored=normalizeTimelineState(backup);
    assert(JSON.stringify(backup)===original,'Import mutated the backup');
    validateTimeline(restored);
    return restored;
  }
  const queued=playSharedNationalFixture(input,edition.id,target.id);
  assert.throws(()=>playSharedNationalFixture(queued,edition.id,target.id),/remaining ready|not playable/);
  const world=queued.national.world;
  const fixture=lookup(world);
  assert(!fixture.played&&fixture.predetermined?.played);
  assert.equal(fixture.homeScore,null);
  assert.equal(fixture.predetermined.effects,undefined);
  assert.equal(fixture.predetermined.workloadKey,undefined);
  assert.deepEqual(world.nations,national.world.nations);
  assert(!target.predetermined,'Queueing mutated the source');
  const bypass=structuredClone(world);
  const slot=lookup(bypass);
  Object.assign(slot,slot.predetermined);
  delete slot.predetermined;
  delete slot.predictionRevision;
  assert.throws(()=>changeNational(input,bypass),/must remain predetermined/);
  const active={...world,activeTournament:world.ongoingTournaments.find(t=>t.id===edition.id),
    ongoingTournaments:world.ongoingTournaments.filter(t=>t.id!==edition.id)};
  const sharedCalendar={cutoff:start,date:start};
  const duplicate=simulateTimeline(active,{kind:'fixtures',command:{mode:'instant',id:target.id},sharedCalendar});
  assert.equal(duplicate.playedCount,0);
  const score=fixture.predetermined.homeScore===4?[0,3]:[4,0];
  const edited=simulateTimeline(active,{kind:'edit',id:target.id,result:{score},regenerate:false,sharedCalendar});
  const saved=changeNational(queued,edited.state).national;
  assert.deepEqual(saved.world.nations,national.world.nations);
  const restored={...saved,world:reload(saved.world)};
  const pending=lookup(restored.world);
  assert.deepEqual([pending.predetermined.homeScore,pending.predetermined.awayScore],score);
  assert.equal(pending.fixtureDate,date);
  const stale=structuredClone(restored.world);
  const staleReport=lookup(stale).predetermined;
  staleReport.stats.lineups[target.homeId][0].generated=true;
  const reviewed=lookup(reload(stale)).predetermined;
  assert.deepEqual([reviewed.homeScore,reviewed.awayScore],score);
  assert(reviewed.legacyDetailsUnavailable&&!reviewed.stats.lineups);
  for(const damage of [
    m=>m.played=true,
    m=>m.homeScore=1,
    m=>m.predictionRevision=0,
    m=>m.predetermined.predictionRevision=1,
    m=>m.predetermined.id='wrong id',
    m=>m.predetermined.fixtureDate=start,
    m=>m.predetermined.homeScore=-1,
    m=>m.predetermined.effects={order:1,home:1,away:-1,homePrestige:0,awayPrestige:0},
    m=>m.predetermined.workloadKey='duplicate',
    m=>m.predetermined.predetermined={...m.predetermined},
  ]){
    const corrupted=structuredClone(restored.world);
    damage(lookup(corrupted));
    assert.throws(()=>validateTimeline(corrupted),/Invalid (predetermined fixture|prediction revision|score)/);
  }

  const before=advanceCombinedNational(restored,start,date);
  assert(!lookup(before.world).played&&lookup(before.world).predetermined);
  const advanced=advanceCombinedNational(before,date,after);
  const played=lookup(advanced.world);
  assert(played.played&&!played.predetermined&&played.effects&&played.workloadKey);
  assert.deepEqual([played.homeScore,played.awayScore],score);
  const direct=advanceCombinedNational(saved,start,after);
  const json=value=>JSON.parse(JSON.stringify(value));
  assert.deepEqual(json(played),json(lookup(direct.world)));
  assert.deepEqual(advanced.world.simulation,direct.world.simulation);
  for(const id of [target.homeId,target.awayId]){
    const team=advanced.world.nations[id];
    assert.deepEqual(json(team),json(direct.world.nations[id]));
    assert.equal(team.workloads.filter(w=>w.key===played.workloadKey).length,1);
  }

  // Journals were optional on older saves. An already played fixture must
  // stay realised even when import cannot find its exact Elo deltas.
  const legacy=structuredClone(advanced.world);
  delete lookup(legacy).effects;
  const resumed=advanceCombinedNational({...advanced,world:reload(legacy)},after,'2026-07-04');
  const retained=lookup(resumed.world);
  assert(retained.played&&!retained.predetermined&&!retained.effects);
  for(const id of [target.homeId,target.awayId]){
    const team=resumed.world.nations[id];
    assert.equal(team.elo,legacy.nations[id].elo);
    assert.equal(team.workloads.filter(w=>w.key===played.workloadKey).length,1);
  }
  console.log('Temporal saves passed: queue, edit, validation, resume, activation, deterministic replay and legacy journals.');
}finally{
  await server.close();
}
