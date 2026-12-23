import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export async function checkHistoricalElo(server, createState) {
  const {getHistoricalEraTargetElo, calibrateNationsForYear, getCalibratedEloForYear, applyAnnualEloDrift, getAnnualEloPullback} = await server.ssrLoadModule('/src/data/historicalStrengths.ts');
  const {getSquadForNation} = await server.ssrLoadModule('/src/engine/squads.ts');
  const {simulateMatch, squadEloAdjustment} = await server.ssrLoadModule('/src/engine/simulator.ts');

  const {openingElo2027}=await server.ssrLoadModule('/src/data/elo2027.ts');
  const {createBaseNations}=await server.ssrLoadModule('/src/data/nations.ts');
  const baseline=createBaseNations();
  const modern=Object.values(baseline).filter(n=>!n.isHistorical);
  assert.equal(modern.length,211);
  assert.deepEqual(Object.keys(openingElo2027).sort(),modern.map(n=>n.id).sort());
  const start=createState(2027);
  const approved = Object.fromEntries(readFileSync(new URL('./fixtures/elo-2027-approved.csv', import.meta.url), 'utf8')
    .trim().split(/\r?\n/).slice(1).map(row=>{
      const [id,y2022,y2026,y2027]=row.split(',');
      return [id,[Number(y2022),Number(y2026),Number(y2027)]];
    }));
  assert.deepEqual(Object.keys(approved).sort(),modern.map(n=>n.id).sort());
  let previous=800;
  for(const n of modern.sort((a,b)=>openingElo2027[a.id]-openingElo2027[b.id])){
    const target=getCalibratedEloForYear(n,2027);
    const [y2022,y2026,y2027]=approved[n.id];
    assert.equal(getHistoricalEraTargetElo(n.id,2022),y2022,n.id+' 2022 anchor');
    assert.equal(getHistoricalEraTargetElo(n.id,2026),y2026,n.id+' 2026 anchor');
    assert.equal(getCalibratedEloForYear(n,2026),y2026,n.id+' 2026 lookup');
    assert.equal(openingElo2027[n.id],y2027,n.id+' approved 2027 table');
    assert.equal(target,y2027,n.id+' exact 2027 lookup');
    assert.ok(target>=previous && target<=2200,n.id);
    previous=target;
    assert.equal(getCalibratedEloForYear(n,2026,n.elo),n.elo,n.id);
    assert.equal(getCalibratedEloForYear(n,2030),target);
    assert.ok(Math.abs(start.nations[n.id].elo-target)<=12,n.id);
  }
  assert.equal(getCalibratedEloForYear(baseline.england,2027),2024);
  assert.equal(getCalibratedEloForYear(baseline.france,2027),2035);
  assert.equal(getCalibratedEloForYear({...baseline.france,id:'custom_unlisted'},2027,1578),1578);
  const {normalizeTimelineState}=await server.ssrLoadModule('/src/save/normalize.ts');
  start.nations.england.elo=1666;
  assert.equal(normalizeTimelineState(JSON.parse(JSON.stringify(start))).nations.england.elo,1666);
  for (const id of ['macau','bhutan','brunei','tonga']) {
    assert.ok(openingElo2027[id]>openingElo2027.us_virgin,id+' versus US Virgin Islands');
  }
  console.log('211 approved 2022/2026/2027 ratings, future targets, custom fallback and saved 2027 Elo passed');

  // Exact historical observations and predecessor mappings, not modern strength proxies.
  for (const [id, year, elo] of [
    ['poland',1974,1966],['poland',1975,2082],['poland',1977,1913],
    ['west_germany',1974,2114],['east_germany',1974,1912],
    ['ussr',1974,1893],['japan',1974,1457],['zaire',1974,1761],
    ['denmark',2014,1747],['denmark',2022,1910],
  ]) assert.equal(getHistoricalEraTargetElo(id,year),elo,`${id} ${year}`);
  assert.equal(getHistoricalEraTargetElo('poland',1976),(2082+1913)/2);
  const historic=createState(1975);
  assert.ok(Math.abs(historic.nations.poland.elo-2082)<=12);
  calibrateNationsForYear(historic.nations,1975);
  assert.equal(historic.nations.poland.elo,2082);

  assert.equal(squadEloAdjustment(1600,95,0),0);
  assert.equal(squadEloAdjustment(1600,95,1),24);
  assert.equal(squadEloAdjustment(2000,50,1),-24);
  assert.equal(squadEloAdjustment(2000,50,0.25),-6);

  // Match-strength regressions for nations with many synthetic roster entries.
  const s=createState(2014);
  calibrateNationsForYear(s.nations,2014);
  for (const id of ['bosnia','cyprus','estonia','latvia','lithuania','denmark']) {
    const nat=s.nations[id];
    const sq=getSquadForNation(nat,2014,'WORLD_CUP');
    if(id !== 'bosnia') assert.ok(sq.some(p=>p.id.startsWith('db_')) || sq.filter(p=>p.isReal).length>=10,id);
    assert.ok(sq.filter(p=>p.id.startsWith('db_')).every(p=>!p.isReal),id);
    const top=[...sq].sort((a,b)=>b.rating-a.rating).slice(0,11);
    const overall=top.reduce((sum,p)=>sum+p.rating,0)/top.length;
    const coverage=top.filter(p=>p.isReal).length/top.length;
    const adjustment=squadEloAdjustment(nat.elo,overall,coverage);
    assert.ok(Math.abs(adjustment)<=24*coverage+1e-9,id);
  }

  const fixture={id:'elo-regression',stage:'GROUP',homeId:'poland',awayId:'brazil'};
  const run=(score,reversion,unrated=false)=>simulateMatch({...fixture,unrated},historic.nations,[],1975,
    {...historic.settings,eloMeanReversion:reversion},false,'WORLD_CUP',undefined,undefined,{}, {score});
  for (const result of [[3,0],[0,3],[1,1]]) {
    const damped=run(result,true);
    const full=run(result,false);
    assert.equal(damped.eloDeltaHome+damped.eloDeltaAway,0);
    assert.equal(full.eloDeltaHome+full.eloDeltaAway,0);
    assert.ok(Math.abs(damped.eloDeltaHome)<=Math.abs(full.eloDeltaHome));
  }
  assert.equal(run([3,0],true,true).eloDeltaHome,0);
  assert.equal(run([3,0],true,true).eloDeltaAway,0);
  // Tunisia screenshot: a large sustained departure should gradually settle,
  // including saves started a century earlier. Legitimate modest rises survive.
  const t=createState(1988), base=getCalibratedEloForYear(t.nations.tunisia,1988);
  assert.equal(t.settings.strengthDriftRate,60);
  assert.equal(getAnnualEloPullback(2074,base,1988,0.60),-21);
  assert.ok(Math.abs(getAnnualEloPullback(base+60,base,1988,0.60))<3);
  assert.ok(getAnnualEloPullback(base-300,base,1988,0.60)>0);
  assert.equal(getAnnualEloPullback(2074,base,1988,0),0);
  assert.ok(Math.abs(getAnnualEloPullback(2074,base,1988,0.60))>
    Math.abs(getAnnualEloPullback(2074,base,1988,0.45)));
  assert.equal(getAnnualEloPullback(2000,1700,2051,0.60),getAnnualEloPullback(2000,1700,2026,0.60)/2);
  assert.ok(Math.abs(getAnnualEloPullback(2000,1700,2100,0.60))<=4.2);
  let inflated={tunisia:{...t.nations.tunisia,active:true,elo:2074}};
  const noDrift=applyAnnualEloDrift(inflated,1989,{...t.settings,eloMeanReversion:false},1904);
  assert.equal(noDrift.updatedNations.tunisia.elo,2074);
  const oldRandom=Math.random;
  try {
    Math.random=()=>0.5;
    const host0=applyAnnualEloDrift(inflated,1989,{...t.settings,historicalDrift:0},1904);
    const host100=applyAnnualEloDrift(inflated,1989,{...t.settings,historicalDrift:100},1904);
    assert.equal(host0.updatedNations.tunisia.elo,host100.updatedNations.tunisia.elo);
    for(let y=1989;y<=1994;y++) inflated=applyAnnualEloDrift(inflated,y,t.settings,1904).updatedNations;
    assert.ok(inflated.tunisia.elo<1970,inflated.tunisia.elo);
    assert.ok(inflated.tunisia.elo>base+45,inflated.tunisia.elo);
  } finally { Math.random=oldRandom; }

  // A frozen pitch rating must not award recurring stale Elo gains.
  const teams=structuredClone(t.nations);
  teams.tunisia.elo=1700;
  teams.egypt.elo=1700;
  const snapshot={tunisia:1700,egypt:1700};
  const match={id:'live-elo',stage:'GROUP',homeId:'tunisia',awayId:'egypt'};
  const win=()=>simulateMatch(match,teams,[],1988,t.settings,false,'AFCON',undefined,snapshot,{}, {score:[2,0]});
  const first=win();
  teams.tunisia.elo+=150;
  const later=win();
  assert.equal(later.updatedMatch.ratingContext.liveGapCorrection,140);
  assert.ok(later.eloDeltaHome<first.eloDeltaHome);
  assert.equal(later.eloDeltaHome+later.eloDeltaAway,0);
  const corrected=simulateMatch(later.updatedMatch,teams,[],1988,t.settings,false,'AFCON',undefined,snapshot,{}, {score:[2,0]});
  assert.equal(corrected.eloDeltaHome,later.eloDeltaHome);
  console.log('Long-run drift, stronger defaults, alternate generations and live Elo expectation passed.');
  console.log('Historical Elo sources, Polish peak, roster confidence and balanced Elo transfers passed.');
}
