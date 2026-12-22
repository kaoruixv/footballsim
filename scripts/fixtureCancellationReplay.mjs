import assert from 'node:assert/strict';

export function checkFixtureCancellations(engine, createState) {
  const {createTournament, setHistoricalFixtureCancellation, computeGroupStandings, extractZoneSlotOutcomes, isZoneQualifyingDone} = engine;
  const start = (year, keys = [], ignore = false) => createTournament(year, 'EUROS', createState(year).nations,
    'AUTO', undefined, true, undefined, [], 35, 'ERA_AUTO', 'HISTORICAL_DRAW', [], [],
    'ERA_DEFAULT', false, ignore, false, [], keys);
  const key = 'EUROS/1992/albania/spain';
  const group = t => t.qualificationZones[0].groups.find(g => g.name === 'Group 1');
  const fixture = g => g.matches.find(m => m.homeId === 'albania' && m.awayId === 'spain');
  const nations = createState(1992).nations;
  const normal = start(1992);
  assert.equal(group(normal).matches.length,20);
  assert.ok(fixture(group(normal)));
  assert.ok(fixture(group(start(1992,[key],true))));
  let legacy = start(1992,[key]);
  assert.equal(group(legacy).matches.length,19);
  delete legacy.qualificationZones[0].cancelledFixtureKeys;
  const scores = {
    'czechoslovakia/spain':[1,1], 'czechoslovakia/france':[1,0],
    'czechoslovakia/iceland':[3,0], 'czechoslovakia/albania':[3,0],
    'spain/czechoslovakia':[1,1], 'spain/france':[1,0], 'spain/iceland':[2,0], 'spain/albania':[2,0],
    'france/czechoslovakia':[2,0], 'france/spain':[1,2], 'france/iceland':[4,1], 'france/albania':[5,0],
    'iceland/czechoslovakia':[0,1], 'iceland/spain':[0,0], 'iceland/france':[0,5], 'iceland/albania':[2,0],
    'albania/czechoslovakia':[1,5], 'albania/france':[0,1], 'albania/iceland':[2,2],
  };
  for (const g of legacy.qualificationZones[0].groups) for (const m of g.matches) {
    const [homeScore,awayScore] = scores[m.homeId+'/'+m.awayId] ?? [0,0];
    Object.assign(m,{played:true,homeScore,awayScore});
  }
  assert.ok(isZoneQualifyingDone(legacy.qualificationZones[0]));
  const standings = t => computeGroupStandings(group(t),nations,1992,'EUROS','UEFA');
  assert.deepEqual(standings(legacy).slice(0,2).map(r => [r.nationId,r.points]),[['czechoslovakia',12],['spain',11]]);
  const restored = setHistoricalFixtureCancellation(legacy,0,key,false);
  assert.equal(group(restored).matches.length,20);
  assert.deepEqual(group(restored).matches.slice(0,19),group(legacy).matches);
  assert.ok(!isZoneQualifyingDone(restored.qualificationZones[0]));
  assert.equal(group(setHistoricalFixtureCancellation(restored,0,key,false)).matches.length,20);
  assert.equal(group(setHistoricalFixtureCancellation(restored,0,key,true)).matches.length,19);
  Object.assign(fixture(group(restored)),{played:true,homeScore:0,awayScore:2});
  assert.equal(standings(restored)[0].nationId,'spain');
  assert.equal(standings(restored)[0].points,13);
  assert.ok(extractZoneSlotOutcomes(restored.qualificationZones[0],nations,1992,'EUROS').directIds.includes('spain'));
  assert.equal(setHistoricalFixtureCancellation(restored,0,key,true),restored);
  const a = 'EUROS/2008/armenia/azerbaijan', b = 'EUROS/2008/azerbaijan/armenia';
  const pair = t => t.qualificationZones[0].groups.flatMap(g => g.matches)
    .filter(m => [m.homeId,m.awayId].sort().join('/') === 'armenia/azerbaijan');
  assert.equal(pair(start(2008)).length,2);
  assert.equal(pair(start(2008,[a])).length,1);
  assert.equal(pair(start(2008,[a,b])).length,0);
  console.log('Optional historical fixtures: launch policy, existing-save recovery, Spain qualification and individual 2008 cancellations passed.');
}
