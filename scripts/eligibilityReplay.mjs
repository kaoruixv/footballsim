import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export function checkEligibility(engine, createState) {
  function edition(year, zoneId, reverse = []) {
    const {nations} = createState(year);
    const cup = engine.createTournament(year,'WORLD_CUP',nations,'AUTO',undefined,true,undefined,[],35,
      'ERA_AUTO','HISTORICAL_DRAW',[],[],'ERA_DEFAULT',false,false,false,reverse.map(id => 'WORLD_CUP/'+year+'/'+id));
    let zone = cup.qualificationZones.find(z => z.id === zoneId);
    zone.historicalDraws={2:true,3:true,4:true};
    return {
      get zone() {return zone;},
      report() {return engine.qualifyingReplayReport('WORLD_CUP',year,zone,nations);},
      advance() {zone = engine.advanceQualificationZoneRound(zone,nations,year);},
      places() {return engine.extractZoneSlotOutcomes(zone,nations,year);},
      table(g) {return engine.computeGroupStandings(g,nations,year,'WORLD_CUP',zone.confederation);}
    };
  }
  function score(group,h,a,x,y) {
    const m = group.matches.find(m => m.homeId === h && m.awayId === a);
    assert.ok(m,h+' v '+a);
    Object.assign(m,{homeScore:x,awayScore:y,played:true});
  }
  const korea = edition(1966,'zone_ASIA_OFC');
  assert.equal(korea.zone.groups.slice(0,6).flatMap(g => g.withdrawnIds).length,15);
  const playoff = korea.zone.groups[6];
  score(playoff,'north_korea','australia',6,1);
  score(playoff,'australia','north_korea',1,3);
  assert.deepEqual(korea.places().directIds,['north_korea']);
  const alternate = edition(1966,'zone_ASIA_OFC',['ghana']);
  score(alternate.zone.groups[6],'north_korea','australia',6,1);
  score(alternate.zone.groups[6],'australia','north_korea',1,3);
  alternate.advance();
  assert.deepEqual(alternate.zone.groups[0].nationIds,['ghana']);
  alternate.advance();
  assert.deepEqual(alternate.zone.groups[0].nationIds,['north_korea','ghana']);

  const restored = edition(1966,'zone_ASIA_OFC',['ghana','sudan','tunisia','morocco','ethiopia','egypt']);
  assert.deepEqual(engine.roundDrawOptions(restored.zone,1966,'WORLD_CUP'),[2]);
  for(const g of restored.zone.groups)for(const m of g.matches){
    Object.assign(m,{homeScore:1,awayScore:0,played:true});
  }
  restored.advance();
  assert.deepEqual(restored.zone.groups.map(g=>g.nationIds),[['ghana','ethiopia'],['sudan','morocco'],['tunisia','uar']]);

  const israel = edition(1958,'zone_AFRO_ASIAN');
  israel.advance();
  const [east,,,west] = israel.zone.groups;
  score(east,'indonesia','china',2,0);
  score(east,'china','indonesia',4,3);
  score(west,'sudan','syria',1,0);
  score(west,'syria','sudan',1,1);
  israel.advance();
  assert.deepEqual(israel.zone.groups.map(g => g.nationIds),[['israel'],['sudan']]);
  israel.advance();
  assert.deepEqual(israel.places().icPoIds,['israel']);
  assert.deepEqual([israel.report().finding,israel.report().pending],[undefined,0]);

  const rounds = JSON.parse(readFileSync(new URL('./fixtures/eligibility-rounds.json',import.meta.url)));
  for (const [editionYear,records] of Object.entries(rounds)) {
    const year = Number(editionYear);
    const route = edition(year,year === 2006 ? 'zone_AFC' : 'zone_CAF');
    for (const [h,a,x,y] of records) score(route.zone.groups.find(g => g.nationIds.includes(h)),h,a,x,y);
    route.advance();
    assert.equal(route.zone.currentRound,2);
    const entrants = route.zone.groups.flatMap(g => g.nationIds);
    if (year === 1998) {
      assert.ok(entrants.includes('sierra_leone') && !entrants.includes('burundi'));
      assert.equal(route.zone.completedRounds[0].groups.at(-1).matches.length,2);
    } else if (year === 2006) {
      assert.equal(new Set(entrants).size,32);
      assert.ok(entrants.includes('laos') && entrants.includes('sri_lanka'));
    } else {
      const group = route.zone.groups[0];
      score(group,'ivory_coast','libya',1,0);
      const award = group.matches.find(m => m.homeId === 'libya');
      Object.assign(award,engine.simulateMatch(award,{},[],year,{},false).updatedMatch);
      assert.deepEqual([award.awayId,award.homeScore,award.awayScore],['algeria',0,2]);
      assert.ok(route.table(group).every(r => r.played === 0));
    }
  }
  for (const reversed of [false,true]) {
    const afc = edition(2018,'zone_AFC',reversed ? ['kuwait'] : []);
    const legs = [[[2,0],[0,0]],[[3,1],[0,0]],[[4,1],[1,0]],[[3,0],[1,1]],[[0,1],[0,2]],[[0,1],[2,1]]];
    afc.zone.groups.forEach((g,i) => {
      const [h,a] = g.nationIds;
      score(g,h,a,...legs[i][0]);
      score(g,a,h,...legs[i][1]);
    });
    afc.advance();
    const g = afc.zone.groups.find(g => g.nationIds.includes('kuwait'));
    const awards = g.matches.filter(m => m.awardedScore).map(m => {
      assert.equal(m.played,false);
      assert.ok(m.matchday >= 8);
      const result = engine.simulateMatch(m,{},[],2018,{},false);
      assert.deepEqual([result.eloDeltaHome,result.eloDeltaAway],[0,0]);
      Object.assign(m,result.updatedMatch);
      return [m.homeId,m.awayId,m.homeScore,m.awayScore];
    });
    assert.deepEqual(awards.sort(),reversed ? [] : [
      ['myanmar','kuwait',3,0],['kuwait','laos',0,3],['south_korea','kuwait',3,0]].sort());
    if (!reversed) {
      score(g,'lebanon','kuwait',0,1);
      score(g,'kuwait','myanmar',9,0);
      score(g,'laos','kuwait',0,2);
      score(g,'kuwait','south_korea',0,1);
      score(g,'kuwait','lebanon',0,0);
      const row = afc.table(g).find(r => r.nationId === 'kuwait');
      assert.deepEqual([row.played,row.points,row.gf,row.ga],[8,10,12,10]);
    }
  }
}
