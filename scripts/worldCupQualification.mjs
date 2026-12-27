import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [s,w,ctx,q,save,dates,ranking,changes]=await Promise.all([
    'engine/simulator','engine/worldBuilder','engine/simulationContext','engine/qualifiedTeams',
    'save/validate','engine/nationalFixtureDates','engine/seeding','engine/matchChanges'
  ].map(load));
  const copy=x=>JSON.parse(JSON.stringify(x));
  const start=(year,seed,drawMode='SEEDED_POTS')=>{
    const world=ctx.startTimeline(()=>w.createCustomYearState(year),seed);
    return ctx.runCommand(world,st=>({...st,activeTournament:s.createEdition({
      year,type:'WORLD_CUP',nations:st.nations,settings:st.settings,
      explicitSize:48,withQualifications:true,drawMode,completedTournaments:[]
    })}));
  };
  const play=(world,mode)=>ctx.runCommand(world,st=>{
    const {updatedTournament,updatedNations}=s.runFixtures(st.activeTournament,st.nations,st.settings,{mode});
    return {...st,activeTournament:updatedTournament,nations:updatedNations};
  });
  const draw=world=>ctx.runCommand(world,st=>({...st,activeTournament:s.drawQualificationPlayoffs(st.activeTournament,st.nations)}));
  const allocations=t=>Object.fromEntries(t.qualificationZones.map(z=>[z.confederation,[z.directSlots,z.playoffBerths]]));
  const finish=world=>{
    const done=play(world,'instant');
    const t=done.activeTournament;
    assert.equal(t.status,'FINISHED');
    assert.equal(new Set(t.participantIds).size,48);
    assert.equal(t.groups.length,12);
    assert(t.groups.every(g=>g.nationIds.length===4));
    assert.equal(t.knockoutMatches.length,32);
    assert.equal(q.qualifiedTeams(t,done.nations).length,48);
    save.validateTimeline(copy(done));
    return done;
  };
  const wc26={UEFA:[16,0],CAF:[9,1],AFC:[8,1],CONMEBOL:[6,1],CONCACAF:[3,2],OFC:[1,1]};
  const wc30={UEFA:[14,1],CAF:[8,2],AFC:[8,1],CONMEBOL:[3,2],CONCACAF:[6,1],OFC:[1,1]};
  for(const seed of [17,2030,731]){
    const state=start(2026,seed);
    assert.deepEqual(copy(state),copy(start(2026,seed)));
    const t=state.activeTournament;
    assert.deepEqual([...t.hostIds].sort(),['canada','mexico','usa']);
    assert.deepEqual(allocations(t),wc26);
    const u=t.qualificationZones.find(z=>z.confederation==='UEFA');
    assert.deepEqual(u.groups.map(g=>g.nationIds.length),[4,4,4,4,4,4,5,5,5,5,5,5]);
    const o=t.qualificationZones.find(z=>z.confederation==='OFC');
    assert(o.groups.every(g=>g.matches.length===1));
    assert.equal(o.byeTeamIds.length,7);
    const a=t.qualificationZones.find(z=>z.confederation==='AFC');
    assert.equal(a.totalRounds,5);
    assert.equal(a.groups.length,10);
    assert.equal(a.byeTeamIds.length,26);
    const played=play(state,'all');
    assert.equal(q.qualifiedTeams(played.activeTournament,played.nations).length,46);
    const p=draw(played), po=p.activeTournament.playoffMatches;
    assert.equal(po.length,4);
    const route=id=>played.activeTournament.qualificationZones.find(z=>s.extractZoneSlotOutcomes(z,played.nations,2026).icPoIds.includes(id))?.confederation;
    for(let i=0;i<2;i++){
      const semi=po.find(m=>m.id==='PS_'+i),final=po.find(m=>m.id==='PF_'+i);
      assert.equal(new Set([route(semi.homeId),route(semi.awayId),route(final.homeId)]).size,3);
    }
    finish(p);
  }
  for(const seed of [17,2030,731]){
    const state=start(2030,seed),t=state.activeTournament;
    assert.deepEqual([...t.participantIds].sort(),['argentina','morocco','paraguay','portugal','spain','uruguay']);
    assert.deepEqual(allocations(t),wc30);
    assert.match(t.qualificationFormatName,/provisional/);
    const g=t.qualificationZones[0].groups[0];
    const tied={...g,matches:g.matches.map(m=>({...m,played:true,homeScore:0,awayScore:0})),
      drawLots:Object.fromEntries(g.nationIds.map(id=>[id,-g.ranking[id]]))};
    assert.deepEqual(s.computeGroupStandings(tied,state.nations,2030,'WORLD_CUP','UEFA').map(r=>r.nationId),
      [...g.nationIds].sort((a,b)=>g.ranking[a]-g.ranking[b]));
    const played=play(state,'all');
    assert.equal(q.qualifiedTeams(played.activeTournament,played.nations).length,46);
    const entrants=played.activeTournament.qualificationZones.flatMap(z=>s.extractZoneSlotOutcomes(z,played.nations,2030).icPoIds.map(id=>({id,conf:z.confederation})));
    assert.equal(new Set(entrants.map(e=>e.id)).size,8);
    const seedScores=ranking.resolveSeedingSystem({competitionType:'WORLD_CUP',year:2030,phase:'IC_PLAYOFF',nations:played.nations,currentTournament:played.activeTournament}).scores;
    const top=[...entrants].sort((a,b)=>seedScores[b.id]-seedScores[a.id]).slice(0,2);
    const p=draw(played),po=p.activeTournament.playoffMatches;
    assert.equal(po.length,6);
    const conf=id=>entrants.find(e=>e.id===id)?.conf;
    for(let i=0;i<2;i++){
      const semis=po.filter(m=>m.id.startsWith('PS_'+i));
      assert.equal(semis.length,2);
      const ids=semis.flatMap(m=>[m.homeId,m.awayId]);
      assert(ids.includes(top[i].id));
      assert.equal(new Set(ids.map(conf)).size,4);
      for(const m of [...semis,po.find(m=>m.id==='PF_'+i)]){
        assert.equal(m.centralVenue,true);
        assert.match(dates.nationalFixtureDate(p.activeTournament,m),/^2030-03-/);
      }
    }
    const semis=play(p,'round');
    assert.equal(q.qualifiedTeams(semis.activeTournament,semis.nations).length,46);
    assert(semis.activeTournament.playoffMatches.filter(m=>m.id.startsWith('PF_')).every(m=>m.homeId&&m.awayId&&!m.played));
    save.validateTimeline(copy(semis));
    const finals=play(semis,'round');
    assert.equal(q.qualifiedTeams(finals.activeTournament,finals.nations).length,48);
    const semi=finals.activeTournament.playoffMatches.find(m=>m.id==='PS_0b');
    assert([...changes.planChange(finals.activeTournament,semi).affected].some(m=>m.id==='PF_0'));
    assert.deepEqual(copy(finish(finals)),copy(finish(copy(finals))));
  }
  const historical2030=start(2030,123,'HISTORICAL_DRAW');
  assert.deepEqual(allocations(historical2030.activeTournament),wc30);
  finish(historical2030);
  // The stored old six-team format is not expanded retroactively.
  const old=copy(start(2030,42));old.activeTournament.ruleVersion=1;
  for(const z of old.activeTournament.qualificationZones)z.playoffBerths=({UEFA:0,CAF:1,AFC:1,CONMEBOL:1,CONCACAF:2,OFC:1})[z.confederation];
  const oldDraw=draw(play(old,'all'));
  assert.equal(oldDraw.activeTournament.playoffMatches.length,4);
  finish(oldDraw);
  console.log('PASS 2026 random qualification and 2030 eight-team playoffs: 3 seeds per edition, path separation, ranking, March dates, edit dependency, save/reload and legacy six-team bracket');
}finally{await server.close()}
