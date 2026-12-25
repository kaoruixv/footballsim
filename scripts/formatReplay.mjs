import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export function checkFormats(engine, createState, specs) {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/format-groups.json',import.meta.url)));
  const covered = new Set(cases.map(([c,,stage]) => c+'/'+stage));
  covered.add('WORLD_CUP/AFRO_ASIA_1958'); // Replayed through the walkovers in eligibilityReplay.mjs.
  for (const spec of specs.filter(s => s.year >= 1934)) {
    for (const zone of spec.zones) assert.ok(covered.has(spec.competition+'/'+zone.zoneStageType),
      'Missing recorded qualifying sample for '+spec.competition+'/'+zone.zoneStageType);
  }
  for (const [competition,year,format,zoneId,name,records] of cases) {
    const {nations} = createState(year);
    const cup = engine.createTournament(year,competition,nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    let zone = cup.qualificationZones.find(z => z.id === zoneId);
    if(year===1986 && competition==='AFCON'){
      const winners=['sierra_leone','mauritania','mali','mozambique','kenya','tanzania','zaire','zimbabwe']
      for(const [i,g] of zone.groups.entries())for(const m of g.matches){
        Object.assign(m,{played:true,homeScore:Number(m.homeId===winners[i]),awayScore:Number(m.awayId===winners[i])})
      }
      zone=engine.advanceQualificationZoneRound({...zone,historicalDraws:{2:true}},nations,year,competition)
    }
    if(year===2022 && zoneId==='zone_OFC'){
      zone=engine.advanceQualificationZoneRound({...zone,historicalDraws:{2:true}},nations,year)
    }
    assert.equal(zone.zoneStageType,format);
    const group = zone.groups.find(g => g.name === name);
    assert.ok(group,year+' '+zoneId+' '+name+' '+zone.groups[0]?.name);
    for (const [h,a,x,y,date] of records) {
      const match = group.matches.find(m => !m.played && m.homeId === h && m.awayId === a);
      assert.ok(match, year+' '+name+' '+date+' '+h+' v '+a);
      Object.assign(match,{played:true,homeScore:x,awayScore:y});
    }
    const report = engine.qualifyingReplayReport(competition,year,zone,nations);
    assert.equal(report.finding,undefined,JSON.stringify(report.finding));
    assert.ok(report.covered && report.checked > 0);
    const table = engine.computeGroupStandings(group,nations,year,competition,zone.confederation);
    for (const id of group.nationIds) {
      const row = table.find(r => r.nationId === id);
      const games = records.filter(([h,a]) => h === id || a === id)
        .map(([h,,x,y]) => h === id ? [x,y] : [y,x]);
      assert.deepEqual([row.played,row.gf,row.ga,row.won,row.drawn], [
        games.length,games.reduce((s,[x]) => s+x,0),games.reduce((s,[,y]) => s+y,0),
        games.filter(([x,y]) => x>y).length,games.filter(([x,y]) => x===y).length
      ], year+' '+format+' '+id);
    }
  }
  console.log(cases.length+' qualifying format samples passed.');
}
