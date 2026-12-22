import assert from 'node:assert/strict';

export async function checkHistory(server, createState) {
  const e = await server.ssrLoadModule('/src/engine/simulator.ts');
  const calendar = await server.ssrLoadModule('/src/engine/schedule.ts');
  const {SCENARIO_PRESETS} = await server.ssrLoadModule('/src/data/scenarios.ts');
  const {getHistoricalQualifyingDraw} = await server.ssrLoadModule('/src/data/historicalDraws.ts');
  const wc = 'WORLD_CUP';
  const launch = (year,nations,qual=true,mode='HISTORICAL_DRAW',forced=[]) =>
    e.createTournament(year,wc,nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO',mode,[],[],
      'ERA_DEFAULT',false,false,false,forced);
  const activities = (year,disableWw1=false) => calendar.getScheduledActivitiesForYear(year,'birth_1904',
    false,{startYear:1904,disableWw1}).filter(a=>a.type===wc);
  assert.equal(activities(1918).length,0);
  assert.equal(activities(1918,true)[0].phase,'FINALS');
  for (let year=1904; year<=1932; year++) {
    assert.ok(activities(year).every(a=>a.phase==='FINALS'));
  }
  assert.equal(activities(1933)[0].finalsYear,1934);
  for (const [year,host,count] of [[1906,'netherlands',8],[1910,'switzerland',12],[1914,'sweden',8],
    [1922,'netherlands',12],[1926,'uruguay',12],[1930,'uruguay',16]]) {
    const {nations} = createState(year);
    assert.equal(getHistoricalQualifyingDraw(wc,year),null);
    assert.equal(e.competitionSupportsQualifiersInYear(wc,year,'SEEDED_POTS'),false);
    const t = launch(year,nations,true,year===1930?'SEEDED_POTS':'HISTORICAL_DRAW');
    const ranking=t.invitationRanking;
    assert.deepEqual(t.participantIds,[host,...ranking.filter(r=>r.invited).map(r=>r.id)]);
    assert.ok(ranking.every((r,i)=>r.score===r.elo-r.travel-r.hesitation && (!i || ranking[i-1].score>=r.score)));
    assert.equal(t.hostId,host);
    assert.equal(t.teamCount,count);
    assert.equal(t.hasQualifications,false);
    assert.equal(t.drawMode,'INVITATIONS');
    const eligible = new Set(e.getEligibleNations(nations,wc,year).map(n=>n.id));
    assert.ok(t.participantIds.every(id=>eligible.has(id)));
    for (const draw of [t,e.redrawFinalsGroups(t,nations).updatedTournament]) {
      assert.equal(draw.finalsDrawPots.length,0);
      assert.match(draw.finalsDrawMethodLabel,/open draw/i);
      assert.deepEqual(draw.groups.flatMap(g=>g.nationIds).sort(),[...t.participantIds].sort());
    }
  }
  const classic = e.createInitialState(SCENARIO_PRESETS.find(p=>p.id==='classic_1930'));
  assert.equal(calendar.editionMode(classic,1930),'INVITATIONS');
  for (const [startYear,scenarioId,expected] of [[1928,'custom_1928','INVITATIONS'],[1930,'custom_1930','HISTORICAL_DRAW'],[1930,'classic_1930','INVITATIONS']]) {
    const timeline={settings:{},startYear,scenarioId,tournaments:[]};
    assert.equal(calendar.editionMode(timeline,1930),expected);
    for (const mode of ['HISTORICAL_DRAW','INVITATIONS']) {
      assert.equal(calendar.editionMode({...timeline,settings:{worldCup1930Mode:mode}},1930),mode);
    }
  }
  const modern=createState(2026);
  for (const size of [24,32,48,64]) {
    const mode='FIELD_'+size;
    for (const qualifying of [false,true]) {
      const cup=launch(2026,modern.nations,qualifying,mode);
      assert.equal(cup.teamCount,size);
      assert.equal(cup.hasQualifications,qualifying);
    }
  }
  const real = launch(1930,classic.nations);
  assert.deepEqual(real.groups.map(g=>g.nationIds.length),[4,3,3,3]);
  assert.deepEqual(real.participantIds.slice().sort(),
    'argentina belgium bolivia brazil chile france mexico paraguay peru romania uruguay usa yugoslavia'.split(' '));
  assert.deepEqual(e.buildKnockoutBracket(real,classic.nations).map(m=>m.stage),['SF','SF','FINAL']);
  const old = {settings:{worldCup1930Mode:'SEEDED_POTS'},tournaments:[real]};
  assert.equal(calendar.editionMode(old,1930),'INVITATIONS');
  assert.equal(real.drawMode,'HISTORICAL_DRAW');
  const {nations} = createState(1934);
  const cup = launch(1934,nations);
  assert.ok(!cup.participantIds.includes('italy'));
  const europe = cup.qualificationZones.find(z=>z.id==='zone_UEFA');
  assert.deepEqual(europe.groups.flatMap(g=>g.matches.map(m=>[m.homeId,m.awayId,m.matchYear].join('/'))),
    ['sweden/estonia/1933','lithuania/sweden/1933','spain/portugal/1934','portugal/spain/1934',
      'italy/greece/1934','bulgaria/hungary/1934','austria/bulgaria/1934','hungary/bulgaria/1934',
      'poland/czechoslovakia/1933','yugoslavia/switzerland/1933','switzerland/romania/1933',
      'romania/yugoslavia/1934','ireland/belgium/1934','netherlands/ireland/1934',
      'belgium/netherlands/1934','luxembourg/germany/1934','luxembourg/france/1934']);
  const play = zone => zone.groups.flatMap(g=>g.matches).forEach(m=>Object.assign(m,
    {played:true,homeScore:0,awayScore:1,winnerId:m.awayId}));
  play(europe);
  const {directIds} = e.extractZoneSlotOutcomes(europe,nations,1934,wc);
  assert.ok(directIds.includes('greece') && !directIds.includes('italy'));
  let america = cup.qualificationZones.find(z=>z.id==='zone_CONCACAF');
  for (let round=1; round<=3; round++) {
    assert.equal(america.currentRound,round);
    assert.ok(america.groups[0].matches.every(m=>m.matchYear===1934));
    play(america);
    if (round<3) america=e.advanceQualificationZoneRound(america,nations,1934);
  }
  const bracket = launch(1934,nations,false).knockoutMatches;
  const winners = ['italy','spain','austria','hungary','czechoslovakia','switzerland','germany','sweden'];
  for (const m of bracket.filter(m=>m.stage==='R16')) m.winnerId=winners.find(id=>[m.homeId,m.awayId].includes(id));
  assert.deepEqual(e.propagateKnockoutWinners(bracket).filter(m=>m.stage==='QF').flatMap(m=>[m.homeId,m.awayId]),winners);
  const world = createState(1938).nations;
  world.austria.active=true;
  const bye = launch(1938,world,false);
  assert.equal(bye.knockoutMatches.find(m=>m.homeId==='sweden').winnerId,'sweden');
  assert.ok(!bye.participantIds.includes('austria'));
  const reversed = launch(1938,world,false,'HISTORICAL_DRAW',['WORLD_CUP/1938/austria']);
  assert.ok(reversed.knockoutMatches.some(m=>m.homeId==='sweden' && m.awayId==='austria' && !m.played));
  assert.ok(launch(1934,nations,true,'TIMELINE').qualificationZones.length);
  console.log('World Cup history checks passed (1906–1938)');
}
