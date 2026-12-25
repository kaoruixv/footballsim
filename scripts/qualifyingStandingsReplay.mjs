import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

// Compare the rendered colors and destinations with the engine's next draw.
export async function checkQualifyingStandings(server, engine, createState) {
  const {TournamentView} = await server.ssrLoadModule('/src/components/TournamentView.tsx');
  for (const year of [2006, 2010, 2014, 2018, 2022, 2026]) {
    const state = createState(year);
    const cup = engine.createTournament(year, 'WORLD_CUP', state.nations, 'AUTO', undefined, true,
      undefined, [], 35, 'ERA_AUTO', 'HISTORICAL_DRAW');
    let zone = cup.qualificationZones.find(z => z.confederation === 'AFC');
    while (zone.currentRound <= ([2010, 2014, 2026].includes(year) ? 4 : 3)) {
      if (year === 2022 && zone.currentRound === 3) {
        // Install the historical draw at this checkpoint, then replay all 60 results.
        const scores = JSON.parse(readFileSync(new URL('./fixtures/afc2022-third-round.json', import.meta.url)));
        const groups = [['iran','south_korea','uae','iraq','syria','lebanon'],
          ['saudi_arabia','japan','australia','oman','china','vietnam']];
        for (const [i, group] of zone.groups.entries()) {
          group.nationIds = groups[i];
          const games = scores.filter(([,home]) => group.nationIds.includes(home));
          assert.equal(group.matches.length, games.length);
          games.forEach(([,homeId,awayId,homeScore,awayScore], j) =>
            Object.assign(group.matches[j], {homeId,awayId,homeScore,awayScore,played:true}));
        }
      }
      for (const group of zone.groups) {
        for (const m of group.matches) {
          if (m.played) continue;
          Object.assign(m, {played: true, homeScore: Number(group.nationIds.indexOf(m.homeId) < group.nationIds.indexOf(m.awayId)),
            awayScore: Number(group.nationIds.indexOf(m.homeId) > group.nationIds.indexOf(m.awayId))});
        }
      }
      const next = engine.advanceQualificationZoneRound(zone, state.nations, year);
      assert.ok(next.currentRound > zone.currentRound);
      if (year === 2022 && zone.currentRound === 3) {
        assert.deepEqual(new Set(next.lockedQualifiedIds), new Set(['iran','south_korea','saudi_arabia','japan']));
        assert.deepEqual(new Set(next.groups[0].nationIds), new Set(['uae','australia']));
      }
      if ([2018, 2022].includes(year) && zone.currentRound === 2) {
        state.activeTournament = {...cup, qualificationZones: [zone]};
        const html = renderToStaticMarkup(createElement(TournamentView, {state}));
        const rows = [...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)].map(match => match[0]);
        const marked = rows.filter(row => row.includes('border-l-emerald-400'));
        const entrants = next.groups.flatMap(group => group.nationIds);
        assert.equal(marked.length, entrants.length);
        for (const id of entrants) assert.ok(marked.some(row => row.includes('data-nation-id="' + id + '"')), year + ' ' + id);
      }
      if (zone.currentRound >= ([2010,2014].includes(year) ? 4 : 3)) {
        state.activeTournament = {...cup, qualificationZones: [zone]};
        const html = renderToStaticMarkup(createElement(TournamentView, {state}));
        const direct = new Set(next.lockedQualifiedIds.filter(id => !zone.lockedQualifiedIds?.includes(id)));
        const playoff = new Set(next.groups.flatMap(group => group.nationIds));
        const rows = [...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)].map(match => match[0]);
        for (const [ids, color, label] of [[direct, 'emerald', 'Qualification for'], [playoff, 'sky', 'Advance to AFC Round']]) {
          const highlighted = rows.filter(row => row.includes('data-nation-id=') && row.includes('border-l-' + color + '-400'));
          assert.equal(highlighted.length, ids.size, year + ' round ' + zone.currentRound + ' ' + color);
          for (const id of ids) assert.ok(highlighted.some(row => row.includes('data-nation-id="' + id + '"') && row.includes(label)), year + ' ' + id);
        }
      }
      zone = next;
    }
  }
  const state = createState(2026);
  const cup = engine.createTournament(2026, 'WORLD_CUP', state.nations, 'AUTO', undefined, true,
    undefined, [], 35, 'ERA_AUTO', 'HISTORICAL_DRAW');
  for (const [region, targetRound, color, count] of [['OFC',3,'emerald',4], ['CAF',1,'sky',4], ['CONCACAF',3,'sky',2]]) {
    let zone = cup.qualificationZones.find(z => z.confederation === region);
    for (;;) {
      for (const group of zone.groups) for (const m of group.matches) {
        if (!m.played) Object.assign(m, {played:true, homeScore:Number(m.homeId < m.awayId), awayScore:Number(m.homeId > m.awayId)});
      }
      if (zone.currentRound === targetRound) break;
      zone = engine.advanceQualificationZoneRound(zone, state.nations, 2026);
    }
    state.activeTournament = {...cup, qualificationZones:[zone]};
    const html = renderToStaticMarkup(createElement(TournamentView, {state}));
    const expected = region === 'CONCACAF' ? engine.extractZoneSlotOutcomes(zone, state.nations, 2026).icPoIds
      : engine.advanceQualificationZoneRound(zone, state.nations, 2026).groups.flatMap(g => g.nationIds);
    assert.equal(expected.length, count);
    const rows = [...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)].map(m => m[0])
      .filter(row => row.includes('data-nation-id=') && row.includes('border-l-' + color + '-400'));
    assert.equal(rows.length, count, region + ' cutoff');
    for (const id of expected) assert.ok(rows.some(row => row.includes('data-nation-id="' + id + '"')), region + ' ' + id);
  }
  console.log('OFC semifinalists, CAF playoff teams and CONCACAF intercontinental playoff teams match the rendered tables.');
  console.log('AFC standings colors and destinations agree with advancement in six World Cups.');
}
