import {checkMapProjection} from './mapProjectionReplay.mjs';
import {checkNationProfiles} from './nationProfileReplay.mjs';
import {checkHistoricalElo} from './historicalEloReplay.mjs';
import {checkInvitationDraw} from './drawReplay.mjs';
import {checkFixtureCancellations} from './fixtureCancellationReplay.mjs';
import {checkIntegrity} from './integrityReplay.mjs';
import {checkVenues} from "./venueReplay.mjs";
import {checkSaves} from "./saveReplay.mjs";
import {checkMatchday} from "./matchdayReplay.mjs";
import {checkHistory} from './historyReplay.mjs';
import {checkQualifyingStandings} from './qualifyingStandingsReplay.mjs';
import {checkEligibility} from './eligibilityReplay.mjs';
import {checkRegionalRoutes} from './regionalRoutes.mjs';
import {checkHexagonal} from './concacafHex.mjs';
import {checkFormats} from './formatReplay.mjs';
import { checkEuros } from './euroReplay.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

// Scores from github.com/martj42/international_results. Expected routes from
// https://www.rsssf.org/tables/2022q.html. The suspended Brazil–Argentina game
// was never replayed and contributed no points.
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
try {
  const { createCustomYearState } = await server.ssrLoadModule('/src/engine/worldBuilder.ts');
  const { createTournament, advanceQualificationZoneRound, extractZoneSlotOutcomes, computeGroupStandings, simulateMatch } =
    await server.ssrLoadModule('/src/engine/simulator.ts');
  const fixtureEngine = await server.ssrLoadModule('/src/engine/simulator.ts');
  {
    const {nations,settings}=createCustomYearState(2027);
    const create=(year,type,quals,archive=[])=>createTournament(year,type,nations,'AUTO',undefined,quals,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW',[],archive);
    const start=fixtureEngine.startRecordedUnlKnockouts(create(2027,'NATIONS_LEAGUE',false));
    assert.equal(start.groups.flatMap(g=>g.matches).filter(m=>m.played).length,156);
    assert.equal(start.knockoutMatches.filter(m=>m.stage==='PLAYOFF').length,16);
    assert.equal(start.knockoutMatches.filter(m=>m.stage==='QF').length,8);
    const finished=fixtureEngine.runFixtures(start,nations,settings,{mode:'instant'}).updatedTournament;
    assert.equal(finished.status,'FINISHED');
    assert.ok(finished.knockoutMatches.every(m=>m.played));
    assert.deepEqual(Object.values(finished.nationsLeagueStandings.leagueMembers).map(ids=>ids.length),[18,18,18,0]);
    const cup=create(2028,'EUROS',true,[finished]);
    const groups=cup.qualificationZones[0].groups;
    assert.deepEqual(groups.map(g=>g.nationIds.length),[4,4,4,4,4,4,5,5,5,5,5,5]);
    assert.equal(new Set(groups.flatMap(g=>g.nationIds)).size,54);
    assert.equal(cup.linkedNationsLeague.year,2027);
    const spainTie=finished.knockoutMatches.find(m=>m.stage==='QF'&&m.matchday===2&&m.homeId==='france');
    assert.equal(groups[0].nationIds[0],spainTie.tieWinnerId);
    const direct=fixtureEngine.runFixtures(cup,nations,settings,{mode:'instant'}).updatedTournament;
    assert.equal(new Set(direct.participantIds).size,24);
    console.log('Recorded UNL 2027 knockouts and EURO 2028 Belfast draw passed.');
  }
  checkFixtureCancellations(fixtureEngine, createCustomYearState);
  const {qualifyingReplayReport} = await server.ssrLoadModule('/src/engine/replayReport.ts');
  await checkHistoricalElo(server,createCustomYearState);
  await checkNationProfiles(server,createCustomYearState);
  await checkVenues(server);
  await checkMatchday(server,createCustomYearState);
  await checkHistory(server, createCustomYearState);
  await checkQualifyingStandings(server, {createTournament, advanceQualificationZoneRound, extractZoneSlotOutcomes}, createCustomYearState);
  checkEligibility({roundDrawOptions:fixtureEngine.roundDrawOptions,qualifyingReplayReport,simulateMatch,createTournament,advanceQualificationZoneRound,extractZoneSlotOutcomes,computeGroupStandings},createCustomYearState);
  const {getAllCuratedQualifyingDraws} = await server.ssrLoadModule('/src/data/historicalDraws.ts');
  checkHexagonal(fixtureEngine,createCustomYearState);
  checkRegionalRoutes(fixtureEngine,createCustomYearState,getAllCuratedQualifyingDraws());
  checkFormats({qualifyingReplayReport,createTournament,computeGroupStandings,advanceQualificationZoneRound},createCustomYearState,getAllCuratedQualifyingDraws());
  checkEuros({qualifyingReplayReport,createTournament,advanceQualificationZoneRound,extractZoneSlotOutcomes},createCustomYearState);
  // Advance the historical entrants through the normal draw, then replay all 150 group fixtures.
  const cafArchive = JSON.parse(readFileSync(new URL('./fixtures/caf2006.json',import.meta.url)));
  const cafNations = createCustomYearState(2006).nations;
  const cafPrelim = createTournament(2006,'WORLD_CUP',cafNations,'AUTO',undefined,true,
    undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW').qualificationZones.find(z => z.id === 'zone_CAF');
  const cafEntrants = new Set(cafArchive.flatMap(g => g.standings));
  const openingSample = JSON.parse(readFileSync(new URL('./fixtures/format-groups.json',import.meta.url)))
    .find(([c,y,,id]) => c==='WORLD_CUP' && y===2006 && id==='zone_CAF')[5];
  for (const group of cafPrelim.groups) {
    assert.equal(group.nationIds.filter(id => cafEntrants.has(id)).length,1);
    for (const match of group.matches) {
      const recorded = openingSample.find(([h,a]) => h===match.homeId && a===match.awayId);
      const homeWins = cafEntrants.has(match.homeId);
      Object.assign(match,{played:true,homeScore:recorded?.[2] ?? Number(homeWins),
        awayScore:recorded?.[3] ?? Number(!homeWins)});
    }
  }
  const cafZone = advanceQualificationZoneRound({...cafPrelim,historicalDraws:{2:true}},cafNations,2006);
  for (const ref of cafArchive) {
    const group = cafZone.groups.find(g => g.name===ref.name);
    assert.deepEqual([...group.nationIds].sort(),[...ref.standings].sort());
    assert.equal(group.matches.length,30);
    for (const [h,a,x,y] of ref.scores) {
      const m = group.matches.find(m => m.homeId===h && m.awayId===a && !m.played);
      assert.ok(m,ref.name+' '+h+' v '+a);
      Object.assign(m,{played:true,homeScore:x,awayScore:y});
    }
  }
  const cafReport = qualifyingReplayReport('WORLD_CUP',2006,cafZone,cafNations);
  assert.equal(cafReport.finding,undefined,JSON.stringify(cafReport.finding));
  assert.deepEqual(extractZoneSlotOutcomes(cafZone,cafNations,2006).directIds.sort(),
    ['angola','ghana','ivory_coast','togo','tunisia']);
  assert.equal(cafReport.pending,0);
  const group4 = cafZone.groups.find(g => g.name==='Group 4');
  assert.equal(computeGroupStandings(group4,cafNations,2010,'WORLD_CUP','CAF')[0].nationId,'nigeria');
  const alternative = structuredClone(group4);
  alternative.matches.find(m => m.homeId==='angola' && m.awayId==='nigeria').homeScore = 0;
  assert.equal(computeGroupStandings(alternative,cafNations,2006,'WORLD_CUP','CAF')[0].nationId,'nigeria');
  console.log('2006 African final round: all 150 results, 30 standings positions and five qualifiers passed.');
  const { nations } = createCustomYearState(2022);
  const tournament = createTournament(2022, 'WORLD_CUP', nations, 'AUTO', undefined, true,
    undefined, [], 35, 'ERA_AUTO', 'HISTORICAL_DRAW');
  const scores = new Map(readFileSync(new URL('./fixtures/wc2022.csv', import.meta.url), 'utf8')
    .trim().split('\n').map(line => {
      const [h,a,x,y] = line.split(',');
      return [[h,a].join(','), [Number(x),Number(y)]];
    }));
  const replay = zone => {
    for (const group of zone.groups) {
      for (const m of group.matches) {
        const key = [m.homeId,m.awayId].join(',');
        if (key === 'brazil,argentina') continue;
        const score = scores.get(key);
        assert.ok(score, 'Missing score for ' + key);
        [m.homeScore,m.awayScore] = score;
        m.played = true;
      }
    }
  };
  const zone = conf => tournament.qualificationZones.find(z => z.confederation === conf);
  const uefa = zone('UEFA');
  replay(uefa);
  const report = z => qualifyingReplayReport('WORLD_CUP',2022,z,nations);
  assert.equal(report(uefa).finding,undefined);
  const paths = advanceQualificationZoneRound({...uefa,historicalDraws:{2:true}},nations,2022);
  const same = (actual, expected) => assert.deepEqual([...actual].sort(),expected.split(' ').sort());
  same(paths.qualifiedIds,'serbia spain switzerland france belgium denmark netherlands croatia england germany');
  same(paths.drawPots[0].nationIds,'portugal scotland italy russia sweden wales');
  same(paths.drawPots[1].nationIds,'turkey poland north_macedonia ukraine austria czechia');
  same(paths.unlPlayoffIds,'austria czechia');
  assert.equal(paths.groups.find(g => g.nationIds.includes('russia')).cancelledPlayoffFixture.homeId,'russia');
  const { forkRussiaPlayoff } = await server.ssrLoadModule('/src/engine/decisionBranch.ts');
  const checkpoint = { nations, activeTournament: { ...tournament, qualificationZones:[paths] } };
  const fork = forkRussiaPlayoff(checkpoint,0);
  assert.equal(fork.allow,true);
  const other = fork.branch.activeTournament.qualificationZones[0];
  assert.deepEqual(other.completedRounds,paths.completedRounds);
  assert.deepEqual(other.groups.map(g=>g.nationIds),paths.groups.map(g=>g.nationIds));
  assert.deepEqual(other.groups.find(g=>g.nationIds.includes('russia')).matches,
    [paths.groups.find(g=>g.nationIds.includes('russia')).cancelledPlayoffFixture]);
  assert.deepEqual(forkRussiaPlayoff(fork.branch,0).branch,checkpoint);
  assert.deepEqual(paths.groups.map(g=>g.nationIds),[
    ['wales','austria'],['scotland','ukraine'],['russia','poland'],
    ['sweden','czechia'],['italy','north_macedonia'],['portugal','turkey']
  ])
  replay(paths);
  assert.equal(report(paths).finding,undefined);
  const drawn = structuredClone(paths);
  [drawn.groups[0].nationIds,drawn.groups[2].nationIds] = [drawn.groups[2].nationIds,drawn.groups[0].nationIds];
  assert.equal(report(drawn).finding.kind,'Draw');
  const earlier = drawn.completedRounds[0].groups[0].matches[0];
  earlier.homeScore += 1;
  assert.equal(report(drawn).finding.kind,'Fixture');
  assert.match(report(drawn).finding.location,/Round 1/);
  const finals = advanceQualificationZoneRound({...paths,historicalDraws:{2:true,3:true}},nations,2022)
  assert.deepEqual(finals.groups.map(g=>g.nationIds),[['wales','ukraine'],['poland','sweden'],['portugal','north_macedonia']])
  replay(finals);
  assert.equal(report(finals).finding,undefined);
  same(finals.groups.map(g=>computeGroupStandings(g,nations,2022)[0].nationId),'wales poland portugal');
  same(extractZoneSlotOutcomes(finals,nations,2022).directIds,
    'serbia spain switzerland france belgium denmark netherlands croatia england germany wales poland portugal');
  const sa = zone('CONMEBOL');
  assert.ok(report(sa).pending > 0);
  replay(sa);
  assert.equal(report(sa).finding,undefined);
  const unexpected = structuredClone(sa);
  const abandoned = unexpected.groups[0].matches.find(m => !m.played);
  Object.assign(abandoned,{played:true,homeScore:0,awayScore:1});
  assert.equal(report(unexpected).finding.kind,'Fixture');
  const annulled = structuredClone(sa);
  annulled.groups[0].annulAfter = {brazil:1};
  assert.equal(report(annulled).finding.kind,'Standings');
  assert.match(report(annulled).finding.location,/position 1/);
  const table = computeGroupStandings(sa.groups[0],nations,2022,'WORLD_CUP','CONMEBOL');
  same(table.slice(0,sa.directSlots).map(r=>r.nationId),'brazil argentina uruguay ecuador');
  assert.equal(table[sa.directSlots].nationId,'peru');
  const islandTie = zone('OFC');
  assert.deepEqual(islandTie.groups[0].withdrawnIds,['tonga']);
  assert.equal(islandTie.groups[0].matches.length,0);
  const oceania = advanceQualificationZoneRound({...islandTie,historicalDraws:{2:true}},nations,2022);
  const ofcResults = [
    ['cook_islands','solomon_islands',0,2], ['solomon_islands','tahiti',3,1],
    ['papua_new_guinea','new_zealand',0,1], ['fiji','new_caledonia',2,1],
    ['papua_new_guinea','new_caledonia',1,0], ['new_zealand','fiji',4,0],
    ['new_zealand','new_caledonia',7,1], ['fiji','papua_new_guinea',1,2],
    ['solomon_islands','papua_new_guinea',3,2], ['new_zealand','tahiti',1,0],
    ['new_zealand','solomon_islands',5,0],
  ];
  for (const [h,a,x,y] of ofcResults) {
    scores.set(h+','+a,[x,y]);
    scores.set(a+','+h,[y,x]);
  }
  replay(oceania);
  assert.equal(oceania.groups[0].matches.length,2);
  const semis = advanceQualificationZoneRound(oceania,nations,2022);
  same(semis.groups[0].nationIds,'solomon_islands papua_new_guinea');
  same(semis.groups[1].nationIds,'new_zealand tahiti');
  replay(semis);
  const ofcFinal = advanceQualificationZoneRound(semis,nations,2022);
  same(ofcFinal.groups[0].nationIds,'solomon_islands new_zealand');
  replay(ofcFinal);
  assert.equal(computeGroupStandings(ofcFinal.groups[0],nations,2022)[0].nationId,'new_zealand');
  assert.deepEqual(extractZoneSlotOutcomes(ofcFinal,nations,2022).icPoIds,['new_zealand']);
  const leagues = [
    [1998,'argentina paraguay colombia chile'],
    [2002,'argentina ecuador brazil paraguay','uruguay'],
    [2006,'brazil argentina ecuador paraguay','uruguay'],
    [2010,'brazil chile paraguay argentina','uruguay'],
    [2014,'argentina colombia chile ecuador','uruguay'],
    [2018,'brazil uruguay argentina colombia','peru'],
  ];
  const recorded = readFileSync(new URL('./fixtures/conmebol.csv',import.meta.url),'utf8').trim().split('\n');
  for (const [year,direct,playoff] of leagues) {
    const {nations: roster} = createCustomYearState(year);
    const cup = createTournament(year,'WORLD_CUP',roster,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    const league = cup.qualificationZones.find(z=>z.confederation==='CONMEBOL');
    const results = new Map(recorded.filter(line=>line.startsWith(year+',')).map(line=>{
      const [,h,a,x,y] = line.split(',');
      return [h+','+a,[Number(x),Number(y)]];
    }));
    for (const m of league.groups[0].matches) {
      const key = [m.homeId,m.awayId].join(',');
      assert.ok(results.has(key),year+' missing '+key);
      [m.homeScore,m.awayScore] = results.get(key);
      results.delete(key);
      m.played = true;
    }
    assert.equal(results.size,0);
    const rows = computeGroupStandings(league.groups[0],roster,year,'WORLD_CUP','CONMEBOL');
    assert.equal(qualifyingReplayReport('WORLD_CUP',year,league,roster).finding,undefined);
    const berths = extractZoneSlotOutcomes(league,roster,year);
    same(berths.directIds,direct);
    assert.deepEqual(berths.icPoIds,playoff ? [playoff] : []);
    same(rows.slice(0,league.directSlots).map(r=>r.nationId),direct);
    assert.equal(league.playoffBerths,playoff ? 1 : 0);
    if (playoff) assert.equal(rows[league.directSlots].nationId,playoff);
  }
  console.log('CONMEBOL 1998–2018 recorded qualification places passed.');
  console.log('2022 UEFA group routes, playoff pots and CONMEBOL places passed.');
  await checkSaves(server);
  await checkIntegrity(server);
  checkMapProjection();
  await checkInvitationDraw(server);
} finally {
  await server.close();
}
