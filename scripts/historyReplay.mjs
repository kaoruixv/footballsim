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
  for (const [year,count] of [[1906,8],[1910,12],[1914,8],[1922,12],[1926,12],[1930,16]]) {
    const {nations} = createState(year);
    assert.equal(getHistoricalQualifyingDraw(wc,year),null);
    assert.equal(e.competitionSupportsQualifiersInYear(wc,year,'SEEDED_POTS'),false);
    const t = launch(year,nations,true,year===1930?'SEEDED_POTS':'HISTORICAL_DRAW');
    const ranking=t.invitationRanking;
    assert.deepEqual(t.participantIds,[t.hostId,...ranking.filter(r=>r.invited).map(r=>r.id)]);
    assert.ok(ranking.every(r=>r.weight>0&&r.weight<=1&&!('elo' in r)));
    assert.equal(t.invitationHostMode,'DRAW');
    assert.equal(new Set(t.participantIds).size,count);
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
  const {getAllCuratedFinalsDraws}=await server.ssrLoadModule('/src/data/historicalDraws.ts');
  const checkPots=(groups,pots,expected)=>{
    assert.deepEqual(pots.map(p=>[...p.nationIds].sort()),expected.map(row=>[...row].sort()));
    assert.deepEqual(groups.flatMap(g=>g.nationIds).sort(),expected.flat().sort());
    for (const g of groups) {
      for (const row of expected) assert.ok(g.nationIds.filter(id=>row.includes(id)).length<=1);
    }
  };
  for (const spec of getAllCuratedFinalsDraws().filter(s=>s.pots)) {
    const {nations}=createState(spec.year);
    for (const id of spec.pots[0]) if(nations[id]) nations[id]={...nations[id],elo:350};
    const fresh=e.createTournament(spec.year,spec.competition,nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_POTS');
    checkPots(fresh.groups,fresh.finalsDrawPots,spec.pots);
    let t=e.createTournament(spec.year,spec.competition,nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    for (let i=0;i<4;i++) {
      t=e.redrawFinalsGroups(t,nations).updatedTournament;
      checkPots(t.groups,t.finalsDrawPots,spec.pots);
    }
  }
  const euroWorld=createState(2024).nations;
  const euroQual=e.createTournament(2024,'EUROS',euroWorld,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
  const euroDraw=e.redrawQualificationZone(euroQual.qualificationZones[0],euroWorld,2024,'EUROS',[],undefined,true).updatedZone;
  checkPots(euroDraw.groups,euroDraw.drawPots,getHistoricalQualifyingDraw('EUROS',2024).zones[0].pots);
  assert.equal(euroDraw.drawPots[0].label,'Nations League pot');
  for (const year of [2014,2018,2022,2026]) {
    const {nations}=createState(year);
    let z=launch(year,nations).qualificationZones.find(z=>z.id==='zone_UEFA');
    const expected=getHistoricalQualifyingDraw(wc,year).zones.find(z=>z.id==='zone_UEFA').pots;
    nations.france={...nations.france,elo:400};
    nations.wales={...nations.wales,elo:3200};
    const seeded=launch(year,nations,true,'HISTORICAL_POTS');
    const seededZone=seeded.qualificationZones.find(zone=>zone.id==='zone_UEFA');
    checkPots(seededZone.groups,seededZone.drawPots,expected);
    const sizes=z.groups.map(g=>g.nationIds.length);
    z.drawPots=undefined; // A save from before pots were recorded.
    for(let i=0;i<8;i++){
      z=e.redrawQualificationZone(z,nations,year,wc,[],undefined,true).updatedZone;
      assert.deepEqual(z.groups.map(g=>g.nationIds.length),sizes);
      checkPots(z.groups,z.drawPots,expected);
    }
    if(year===2026) {
      assert.equal(z.drawPots[0].historicalRanks.denmark,21);
      assert.ok(z.drawPots[1].nationIds.includes('norway'));
    }
  }
  const modern=createState(2026);
  const {competitionMode} = await server.ssrLoadModule('/src/engine/competitionFormats.ts');
  const settings={...modern.settings,competitionFormats:{
    WORLD_CUP:{2026:'FIELD_32/STANDARD_GROUPS',2034:'HISTORICAL_DRAW'},
    EUROS:{2012:'HISTORICAL_DRAW'},NATIONS_LEAGUE:{2023:'HISTORICAL_DRAW'}
  }};
  const modeFor=(type,year)=>competitionMode({...modern,settings},type,year,'SEEDED_POTS');
  for (const [year,count] of [[2026,32],[2030,32],[2034,48]]) {
    const t=launch(year,modern.nations,true,modeFor(wc,year));
    assert.equal(t.teamCount,count);
  }
  const euros=e.createTournament(2016,'EUROS',modern.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO',modeFor('EUROS',2016));
  assert.equal(euros.teamCount,16);
  const league=e.createTournament(2025,'NATIONS_LEAGUE',modern.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO',modeFor('NATIONS_LEAGUE',2025));
  assert.equal(e.buildKnockoutBracket(league,modern.nations).filter(m=>m.stage==='QF').length,0);
  const earlySettings={competitionFormats:{WORLD_CUP:{1906:'FIELD_8/STANDARD_GROUPS'}}};
  const earlyState={startYear:1904,settings:earlySettings};
  const early=launch(1910,createState(1910).nations,true,competitionMode(earlyState,wc,1910,'SEEDED_POTS'));
  assert.equal(early.teamCount,8);
  assert.equal(early.drawMode,'INVITATIONS');
  assert.equal(early.hasQualifications,false);
  assert.equal(competitionMode(earlyState,wc,1930,'SEEDED_POTS'),'INVITATIONS');
  assert.equal(competitionMode(earlyState,wc,1934,'SEEDED_POTS'),'TIMELINE');
  const autoEra={...earlyState,settings:{...earlySettings,worldCupSizeMode:'HISTORICAL_ERA',useHistoricalSize:true}};
  assert.equal(competitionMode(autoEra,wc,2018,'SEEDED_POTS'),'SEEDED_POTS');
  assert.equal(competitionMode({...autoEra,settings:{...autoEra.settings,editionRules:{1982:'TIMELINE'}}},wc,2018,'SEEDED_POTS'),'TIMELINE');
  const swiss=launch(1958,createState(1958).nations,false,'FIELD_16/SEEDED_GROUPS_1954');
  assert.ok(swiss.groups.every(g=>g.matches.length===4));
  for (const affectRatings of [undefined,true]) {
    const template={name:'Test Cup',teamCount:8,eligibilityMode:'ALL_FIFA',hostMode:'AUTO_VOTE',finalsFormat:'STANDARD_GROUPS',affectRatings};
    const cup=e.createCustomTournamentFromTemplate(2026,template,modern.nations,settings);
    const played=e.simulateTournamentMatchesUpToYear(cup,2026,modern.nations,settings);
    assert.ok(played.playedCount>0);
    const games=e.getAllTournamentMatches(played.updatedTournament).filter(m=>m.played);
    assert.equal(games.some(m=>m.eloDeltaHome || m.eloDeltaAway),Boolean(affectRatings));
    if (!affectRatings) {
      assert.deepEqual(e.computeFifaRankingScores(modern.nations,2026,[played.updatedTournament]),e.computeFifaRankingScores(modern.nations,2026,[]));
      for (const n of Object.values(modern.nations)) assert.equal(played.updatedNations[n.id].elo,n.elo);
    }
  }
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
