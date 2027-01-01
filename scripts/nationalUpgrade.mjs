import assert from 'node:assert/strict';
import path from 'node:path';
import { createServer } from 'vite';
// Pass an extracted public 0.8.3 tree with its dependencies available.
assert(process.argv[2],'Supply the path to the prior public release');
const baseline=path.resolve(process.argv[2]);
const old=await createServer({root:baseline,configFile:false,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const current=await createServer({root:process.cwd(),configFile:false,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const sim=await current.ssrLoadModule('/src/engine/simulator.ts');
  const load=(server,name)=>server.ssrLoadModule('/src/'+name+'.ts');
  const {validateTimeline}=await load(current,'save/validate');
  const {normalizeTimelineState}=await load(current,'save/normalize');
  const {checkNationalCopies}=await import('./stage5cNational.mjs');
  await checkNationalCopies(name=>load(current,name));
  const [oldWorld,oldCtx,oldSim,oldCommands,newCommands]=await Promise.all([
    old.ssrLoadModule('/src/engine/worldBuilder.ts'),old.ssrLoadModule('/src/engine/simulationContext.ts'),
    old.ssrLoadModule('/src/engine/simulator.ts'),old.ssrLoadModule('/src/engine/timelineCommands.ts'),
    current.ssrLoadModule('/src/engine/timelineCommands.ts')
  ]);
  let redacted=0;
  function verifyResult(tournament,original){
    const game=sim.getAllTournamentMatches(tournament).find(m=>m.id===original.id);
    assert(game);
    if(!game.legacyDetailsUnavailable)return assert.deepEqual(game,original);
    redacted++;
    for(const key of ['stage','matchYear','fixtureDate','homeId','awayId','homeScore','awayScore','homePen','awayPen','winnerId','played','extraTime','eloChange'])
      assert.deepEqual(game[key],original[key],original.id+' '+key);
    assert(!game.sheets&&!game.cards?.length&&!game.shootout?.length&&!game.penalties?.length);
    assert(!game.stats||game.stats.teamOnly&&!game.stats.manOfTheMatch&&!game.stats.lineups);
    assert(game.goals.every(g=>g.teamOnly&&!g.scorerName&&!g.assistName));
  }
  for(const year of [1934,2026]){
    const started=oldCtx.startTimeline(()=>{
      const state=oldWorld.createCustomYearState(year);
      const edition=oldSim.createTournament(year,'WORLD_CUP',state.nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW',[],[],'ERA_DEFAULT',false,false,false,[]);
      return {...state,activeTournament:edition};
    },19);
    const zone=started.activeTournament.qualificationZones.findIndex(z=>z.groups.length>0);
    const partial=JSON.parse(JSON.stringify(oldCommands.applyFixture(started,{mode:'group',zone,group:0}).state));
    const playedQualifiers=oldSim.getAllTournamentMatches(partial.activeTournament).filter(m=>m.played&&m.stage==='QUAL');
    assert(playedQualifiers.length>0,year+' old partially played qualifier fixture');
    const backup=JSON.stringify(partial);
    const restored=normalizeTimelineState(partial);
    assert.equal(JSON.stringify(partial),backup);
    validateTimeline(restored);
    const result=newCommands.applyFixture(restored,{mode:'instant'}).state.activeTournament;
    const second=newCommands.applyFixture(structuredClone(restored),{mode:'instant'}).state;
    validateTimeline(JSON.parse(JSON.stringify(second)));
    assert.deepEqual(result,second.activeTournament);
    assert.equal(result.status,'FINISHED');
    // Historical qualifying starts now default to historical later draws.
    // This applies only to future fixtures: every already-played legacy
    // qualifier must survive the upgrade below. Explicit opt-outs still
    // select a fresh draw and must survive JSON round trips.
    assert.equal(result.useRecordedFinals,true);
    assert.match(result.finalsDrawMethodLabel,/Historical finals|Historical knockout/i);
    const optedOut={...restored,activeTournament:{...restored.activeTournament,pendingHistoricalFinals:false}};
    const seeded=newCommands.applyFixture(JSON.parse(JSON.stringify(optedOut)),{mode:'instant'}).state;
    validateTimeline(JSON.parse(JSON.stringify(seeded)));
    assert.equal(seeded.activeTournament.status,'FINISHED');
    assert.equal(seeded.activeTournament.useRecordedFinals,false);
    assert.doesNotMatch(seeded.activeTournament.finalsDrawMethodLabel,/Historical finals|Historical knockout/i);
    for(const match of playedQualifiers)verifyResult(seeded.activeTournament,match);
    for(const match of playedQualifiers)
      verifyResult(result,match);
    console.log(year+' standalone legacy qualifiers: '+playedQualifiers.length+' existing results retained, historical default and explicit seeded opt-out verified.');
  }

  const legacy=oldCtx.startTimeline(()=>oldWorld.createCustomYearState(2024),124);
  legacy.settings.management={enabled:true,teams:{france:{formation:'4-3-3'},italy:{}}};
  legacy.activeTournament=oldSim.createEdition({type:'EUROS',year:2024,drawMode:'HISTORICAL_DRAW',
    withQualifications:false,nations:legacy.nations,settings:legacy.settings,completedTournaments:[]});
  const group=legacy.activeTournament.groups.findIndex(g=>g.nationIds.includes('france'));
  const partial=oldCommands.applyFixture(legacy,{mode:'group',group}).state;
  const before=JSON.parse(JSON.stringify(partial));
  const resumed=normalizeTimelineState(structuredClone(before));
  validateTimeline(resumed);
  const completed=newCommands.applyFixture(resumed,{mode:'instant'}).state;
  validateTimeline(JSON.parse(JSON.stringify(completed)));
  const prior=oldSim.getAllTournamentMatches(before.activeTournament).filter(m=>m.played);
  assert(prior.some(m=>m.sheets?.france));
  for(const game of prior)verifyResult(completed.activeTournament,game);
  console.log('Managed EURO upgrade retained',prior.length,'results. Legacy reports unavailable across all upgrades',redacted);
  if(process.argv[3]==='--expect-intact')assert.equal(redacted,0);
  else assert(redacted>0);
  const {build}=await load(old,'workshop/presets');
  const {snapshot}=await load(old,'workshop/sources');
  const {simulate}=await load(old,'workshop/simulate');
  const workshop=await load(current,'workshop/simulate');
  const definition=build('league',['n:france','n:italy','n:spain','n:england'],'2024-06-01','Replay');
  const archived=simulate(definition,snapshot(definition,legacy));
  const backup=JSON.stringify(archived);
  const updated=workshop.simulate(archived.template,archived.initial);
  assert.deepEqual(updated,workshop.simulate(archived.template,structuredClone(archived.initial)));
  assert.equal(JSON.stringify(archived),backup);
  for(const result of updated.results)for(const game of result.games)
    for(const app of Object.values(game.players?.lineups??{}).flat())
      assert(!app.generated&&!/^(gen_|db_)|\/cover\//.test(app.playerId));
  const {plan}=await load(current,'workshop/plan');
  const {catalog}=await load(current,'workshop/sources');
  const foreign=structuredClone(definition);
  // Mixed templates are public, but an old national save cannot supply clubs.
  const id='c:0123456789abcdef0123';
  foreign.teams[0].id=id;
  const {teams}=catalog(legacy);
  assert.throws(()=>plan(foreign,teams),/is unavailable. Open its source timeline/);
  const club={id,name:'Workshop FC',association:'ENG',elo:1500};
  assert.doesNotThrow(()=>plan(foreign,{...teams,[id]:club}));
  console.log('Managed Workshop resimulation deterministic. Original archive unchanged.');
} finally {await Promise.all([old.close(),current.close()])}
