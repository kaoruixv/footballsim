import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export function checkEuros(engine, createState) {
  const editions = JSON.parse(readFileSync(new URL('./fixtures/euros.json',import.meta.url)));
  for (const [edition, records] of Object.entries(editions)) {
    const year = Number(edition);
    const { nations } = createState(year);
    const cup = engine.createTournament(year,'EUROS',nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW',[],[],'ERA_DEFAULT',false,false,false,[],['EUROS/1992/albania/spain','EUROS/2008/armenia/azerbaijan','EUROS/2008/azerbaijan/armenia']);
    let zone = cup.qualificationZones[0];
    const assign = (match, record) => {
      assert.ok(record,year+' missing '+match.homeId+' v '+match.awayId);
      [match.homeId, match.awayId, match.homeScore, match.awayScore] = record;
      match.played = true;
    };
    assert.equal(zone.groups.flatMap(g=>g.matches).length,records.group.length,edition+' fixture count');
    for (const group of zone.groups) {
      for (const m of group.matches) {
        const result = records.group.find(([h,a])=>h===m.homeId && a===m.awayId);
        assign(m,result);
      }
    }
    if (records.playoffs.length) {
      zone = engine.advanceQualificationZoneRound(zone,nations,year,'EUROS');
      const n = records.playoffs.length/2;
      const pairs = records.playoffs.slice(0,n);
      assert.deepEqual(zone.groups.flatMap(g=>g.nationIds).sort(),pairs.flatMap(r=>r.slice(0,2)).sort());
      zone.groups.forEach((g,i)=>{
        const first = pairs[i];
        const second = records.playoffs.find(([h,a])=>h===first[1] && a===first[0]);
        g.nationIds = first.slice(0,2);
        assign(g.matches[0],first);
        assign(g.matches[1],second);
      });
    }
    const report = engine.qualifyingReplayReport('EUROS',year,zone,nations);
    assert.equal(report.finding,undefined,JSON.stringify(report.finding));
    assert.equal(report.pending,0);
    assert.deepEqual(engine.extractZoneSlotOutcomes(zone,nations,year,'EUROS').directIds.sort(),records.qualified.sort(),edition);
  }
  console.log('Euro qualification paths passed for 1980–1992 and 2004–2012.');
}
