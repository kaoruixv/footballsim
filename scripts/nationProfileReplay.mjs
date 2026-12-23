import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

export async function checkNationProfiles(server, createState) {
  const {makeRankingSnapshot} = await server.ssrLoadModule('/src/engine/rankingHistory.ts');
  const {processEventsUpToYear} = await server.ssrLoadModule('/src/engine/calendarAdvance.ts');
  const {getActiveStadiumsForNation} = await server.ssrLoadModule('/src/data/stadiums.ts');
  const {getSquadForNation} = await server.ssrLoadModule('/src/engine/squads.ts');
  const {getHistoricalEraTargetElo} = await server.ssrLoadModule('/src/data/historicalStrengths.ts');
  const {validateTimeline} = await server.ssrLoadModule('/src/save/validate.ts');
  const initial=createState(2014);
  const expected=makeRankingSnapshot(initial.nations,2014,initial.tournaments);
  const next=processEventsUpToYear({...initial,currentYear:2015},2015);
  assert.deepEqual(next.rankingHistory,[expected]);
  const again=processEventsUpToYear({...next,currentYear:2016},2016);
  assert.deepEqual(again.rankingHistory.map(s=>s.year),[2014,2015]);
  assert.equal(initial.rankingHistory,undefined);
  validateTimeline(JSON.parse(JSON.stringify(again)));
  assert.ok(!expected.ranks.ussr);
  assert.ok(expected.ranks.chile<expected.ranks.ecuador);
  assert.equal(getHistoricalEraTargetElo('chile',2016),2041);
  assert.equal(getHistoricalEraTargetElo('chile',2018)-getHistoricalEraTargetElo('ecuador',2018),122);
  assert.equal(getHistoricalEraTargetElo('mexico',2014),1812);
  assert.ok(getHistoricalEraTargetElo('mexico',2018)<1850);
  for (const id of ['estonia','latvia','lithuania']) for(let yr=2009;yr<=2025;yr++)
    assert.ok(Math.abs(getHistoricalEraTargetElo(id,yr+1)-getHistoricalEraTargetElo(id,yr))<=42,id+' '+yr);
  const modern=createState(2026);
  for(const [id,min] of [['kazakhstan',8],['bosnia',5],['tunisia',6],['cyprus',8]]) {
    const venues=getActiveStadiumsForNation(modern.nations[id],2026,modern.nations);
    assert.ok(venues.length>=min,id+' '+venues.length);
    assert.equal(new Set(venues.map(v=>v.id)).size,venues.length);
    assert.ok(venues.every(v=>v.openedYear<=2026&&!v.id.startsWith('nat_ground_')));
  }
  assert.ok(!getActiveStadiumsForNation(modern.nations.kazakhstan,1998,modern.nations).some(s=>s.id==='fifa_400118938'));
  for(const [id,year] of [['poland',1974],['tunisia',1978],['chile',2014],['bosnia',2014],['kazakhstan',2014],['england',1950]]) {
    const nation=createState(year).nations[id];
    const squad=getSquadForNation(nation,year);
    assert.ok(squad.filter(p=>p.isReal).length>=10,id+' '+year);
    assert.equal(new Set(squad.map(p=>p.name)).size,squad.length);
  }

  const { flagEras } = await server.ssrLoadModule('/src/data/flagEras.ts');
  const { NationFlag } = await server.ssrLoadModule('/src/components/NationFlag.tsx');
  for (const eras of Object.values(flagEras)) {
    for (const [index, [start, end, asset]] of eras.entries()) {
      assert.ok(start < end && (!index || eras[index - 1][1] <= start), asset);
      assert.ok(existsSync(new URL(`../public/flags/era/${asset}.svg`, import.meta.url)), asset);
    }
  }
  for (const [id, year, expectedFlag] of [
    ['hungary', 1948, '/kossuth.svg'], ['hungary', 1949, '/rakosi.svg'],
    ['hungary', 1956, '/rakosi.svg'], ['hungary', 1957, '/hu.svg'],
    ['east_germany', 1949, '/ddde.svg'], ['west_germany', 1949, '/frg.svg'],
    ['afghanistan', 1978, '/af--khalq.svg'], ['afghanistan', 1980, '/af--democratic-republic.svg'],
    ['afghanistan', 1987, '/af--republic-1987.svg'], ['afghanistan', 1992, '/af.svg'],
    ['albania', 1946, '/al--peoples-republic.svg'], ['albania', 1992, '/al.svg'],
    ['bulgaria', 1948, '/bg--peoples-republic-1948.svg'], ['bulgaria', 1967, '/bg--peoples-republic-1967.svg'],
    ['bulgaria', 1971, '/bg--peoples-republic-1971.svg'], ['bulgaria', 1990, '/bg.svg'],
    ['romania', 1948, '/ro--peoples-republic-1948.svg'], ['romania', 1952, '/ro--peoples-republic-1952.svg'],
    ['romania', 1965, '/ro--socialist-republic.svg'], ['romania', 1989, '/ro.svg'],
    ['angola', 1975, '/ao--independence.svg'], ['congo', 1970, '/cg--peoples-republic.svg'],
    ['congo', 1991, '/cg.svg'], ['dr_congo', 1970, '/cd.svg'],
    ['mongolia', 1991, '/mn--peoples-republic.svg'], ['mozambique', 1982, '/mz--independence.svg'],
    ['mozambique', 1983, '/mz.svg'], ['gold_coast', 1956, '/gold-coast.svg'],
    ['dutch_guiana', 1958, '/nl.svg'], ['dutch_guiana', 1959, '/sr--dutch-guiana.svg'],
    ['suriname', 1975, '/sr.svg'],
  ]) {
    const markup = renderToStaticMarkup(createElement(NationFlag, { nation: modern.nations[id], year }));
    assert.ok(markup.includes(expectedFlag), `${id} in ${year} should render ${expectedFlag}`);
  }
}
