import assert from 'node:assert/strict';
import {createServer} from 'vite';

const server = await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load = name => server.ssrLoadModule('/src/engine/'+name+'.ts');
  const [sim,ctx,builder,projection] = await Promise.all(['simulator','simulationContext','worldBuilder','qualificationProjection'].map(load));
  const {projectQualificationStep} = projection;
  const reserve = m => {
    if (m.played || m.predetermined || !m.homeId || !m.awayId) return m;
    const winnerId = m.homeId < m.awayId ? m.homeId : m.awayId;
    const score = [Number(winnerId === m.homeId), Number(winnerId === m.awayId)];
    return {...m, predictionRevision:1, predetermined:{...m, played:true, homeScore:score[0], awayScore:score[1], winnerId}};
  };
  for (const year of [2026,2030]) {
    const initial = ctx.startTimeline(()=>builder.createCustomYearState(year),year);
    const world = ctx.runCommand(initial,w=>({...w,activeTournament:sim.createEdition({
      year,type:'WORLD_CUP',nations:w.nations,settings:w.settings,explicitSize:48,
      withQualifications:true,drawMode:'SEEDED_POTS',completedTournaments:[]
    })}));
    let t = world.activeTournament;
    const initialCopy = structuredClone(t);
    const originalNations = structuredClone(world.nations), originalStream = structuredClone(world.simulation);
    const reservePhase = t => ({...t,
      qualificationZones:t.qualificationZones.map(z=>({...z,groups:z.groups.map(g=>({...g,matches:g.matches.map(reserve)}))})),
      playoffMatches:t.playoffMatches?.map(reserve)});
    const rounds = new Set();
    for (let i = 0; i<30 && t.status==='QUALIFYING'; i++) {
      const reserved=reservePhase(t);
      const before=structuredClone(reserved);
      const snapshot=ctx.runCommand(world,w=>({...w,activeTournament:projectQualificationStep(reserved,w.nations,[],true)}));
      const next=snapshot.activeTournament;
      assert.deepEqual(snapshot.simulation,originalStream);
      assert.deepEqual(snapshot.nations,originalNations);
      assert.deepEqual(reserved,before);
      assert.notEqual(next,reserved,'Projection must advance once all current fixtures are reserved');
      assert.deepEqual(next,ctx.runCommand(world,w=>({...w,activeTournament:projectQualificationStep(reserved,w.nations,[],true)})).activeTournament);
      rounds.add(next.playoffPhase);
      for(const z of next.qualificationZones) for(const g of [...(z.completedRounds??[]).flatMap(r=>r.groups), ...z.groups]) {
        for(const m of g.matches) if(m.predetermined) assert(!m.played && m.homeScore===null && m.awayScore===null);
      }
      t=next;
    }
    assert.equal(t.status,'GROUPS');
    assert.equal(t.participantIds.length,48);
    assert.equal(t.groups.length,12);
    assert(rounds.has('ACTIVE') && rounds.has('DONE'));
    assert.deepEqual(t.playoffMatches.filter(m=>m.id.startsWith('PF_')).map(m=>m.predetermined.winnerId).sort(),
      t.qualificationRoutes.filter(r=>r.kind==='Playoff').map(r=>r.nationId).sort());
    assert(t.playoffMatches.every(m=>m.predetermined && !m.played));
    assert.deepEqual(world.activeTournament,initialCopy);
  }
  // A projected eligibility review is an explicit barrier unless the command
  // elects automatic handling. No live played state is needed in either case.
  const initial=ctx.startTimeline(()=>builder.createCustomYearState(2022),2022);
  const world=ctx.runCommand(initial,w=>({...w,activeTournament:sim.createEdition({
    year:2022,type:'WORLD_CUP',nations:w.nations,settings:w.settings,withQualifications:true,
    drawMode:'HISTORICAL_DRAW',completedTournaments:[]
  })}));
  const uefa=world.activeTournament.qualificationZones.find(z=>z.confederation==='UEFA');
  assert(uefa.reviewPlayoffEligibility);
  const review={...world.activeTournament,qualificationZones:[{...uefa,
    groups:uefa.groups.map(g=>({...g,matches:g.matches.map(reserve)}))}]};
  assert.equal(projectQualificationStep(review,world.nations,[]),review);
  const advanced=projectQualificationStep(review,world.nations,[],true);
  assert.equal(advanced.qualificationZones[0].currentRound,2);
  assert.equal(advanced.qualificationZones[0].eligibilityResolution,'AUTOMATIC');
  assert(advanced.qualificationZones[0].completedRounds[0].groups.every(g=>g.matches.every(m=>m.predetermined&&!m.played)));
  console.log('PASS detached qualification projection: 2026 and 2030 rounds, both playoff brackets, finals routes, determinism, raw reports, eligibility review and unchanged live effects');
} finally { await server.close(); }
