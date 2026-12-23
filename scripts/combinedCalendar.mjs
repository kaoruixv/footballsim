import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {createServer} from 'vite';

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [{create,change,validate,branch},{catalogueForDate},{getAllTournamentMatches}]=await Promise.all([
    load('club/saves'),load('club/contract'),load('engine/simulator'),
  ]);
  const {changeCombined}=await load('club/combinedSaves');
  const {databaseVersion}=await load('club/database');
  const pack=(start,code)=>JSON.parse(readFileSync('public/clubs/'+databaseVersion+'/'+start+'/core/'+code+'.json','utf8'));
  const settings={'ENG.1':'detailed'};
  const start=catalogueForDate('2027-01-01');
  assert.equal(start,'2026-07-01');
  assert.equal(catalogueForDate('2026-06-30'),'2026-01-01');
  const initial=create('Shared calendar',start,[pack(start,'ENG.1')],settings,19);
  const begin=date=>changeCombined(initial,{type:'beginCombined',date,reserve:[]});
  assert.throws(()=>begin('2026-06-30'),/date supported/i);
  const shared=begin('2027-01-01');
  const earlier=begin('2026-11-01');
  const resumed=changeCombined(JSON.parse(JSON.stringify(earlier)),{type:'advance',through:'2026-12-31'});
  assert(JSON.stringify(shared.snapshot)===JSON.stringify(resumed.snapshot),'Split club replay differs');
  const savedState=value=>JSON.parse(JSON.stringify(value));
  assert(isDeepStrictEqual(savedState(shared.national),savedState(resumed.national)),'Split national replay differs');
  assert.equal(shared.date,'2027-01-01');
  assert.equal(shared.national.world.currentYear,2027);
  const nationalMatches=timeline=>[
    ...timeline.national.world.tournaments,...timeline.national.world.ongoingTournaments,
  ].flatMap(tournament=>getAllTournamentMatches(tournament));
  const played=nationalMatches(shared).filter(match=>match.played&&match.fixtureDate);
  assert(played.length>0);
  assert(played.every(match=>match.fixtureDate<shared.date));
  assert(played.every(match=>match.matchYear===Number(match.fixtureDate.slice(0,4))));
  const appearances=played.filter(match=>!match.awardedScore).flatMap(match=>
    [match.homeId,match.awayId].map(team=>team+'/'+match.fixtureDate));
  assert.equal(new Set(appearances).size,appearances.length,'A nation played twice on one day');
  const clubResults=shared.snapshot.simulation.state.editions.flatMap(edition=>edition.fixtures).filter(match=>match.score);
  assert(clubResults.some(match=>match.source==='simulated'));
  assert(clubResults.every(match=>match.date<shared.date));
  const copy=JSON.parse(JSON.stringify(shared));
  validate(copy);
  const original=JSON.stringify(copy);
  const fork=branch(copy,'Combined fork');
  const advanced=changeCombined(fork,{type:'advance',through:'2027-03-30'});
  assert.equal(advanced.date,'2027-03-31');
  assert(nationalMatches(advanced).some(match=>match.played&&match.fixtureDate>=shared.date));
  assert(advanced.snapshot.simulation.state.editions.flatMap(edition=>edition.fixtures).some(match=>match.score&&match.date>=shared.date));
  assert(JSON.stringify(copy)===original,'Advancing the fork changed the original');
  validate(advanced);
  assert.throws(()=>validate({...advanced,national:{...advanced.national,calendarYear:2026}}),/out of sync/);
  const ordinary=change(initial,{type:'begin'});
  assert.equal(ordinary.date,start);
  assert.equal(ordinary.national,undefined);
  validate(ordinary);

  const january='2026-01-01';
  const codes=['ENG.1','UEFA.cl','UEFA.el','UEFA.co'];
  const official=codes.map(code=>pack(january,code));
  const officialSettings=Object.fromEntries(codes.map(code=>[code,'background']));
  const dated=create('Published dates',january,official,officialSettings,19);
  const reserve=JSON.parse(readFileSync('public/clubs/'+databaseVersion+'/'+january+'/reserve.json','utf8')).clubs;
  const projected=changeCombined(dated,{type:'beginCombined',date:'2026-01-21',reserve});
  const championsLeague=projected.snapshot.simulation.state.editions.find(edition=>edition.competition==='UEFA.cl');
  for(const scheduled of official.find(entry=>entry.competition==='UEFA.cl').scheduled){
    const match=championsLeague.fixtures.find(match=>match.home===scheduled.home&&match.away===scheduled.away);
    assert.equal(match?.date,scheduled.date);
    assert.equal(Boolean(match?.score),scheduled.date<projected.date);
  }
  console.log('Custom starts, published UEFA fixtures, shared date cutoffs, replay, branches and legacy club starts passed.');
}finally{await server.close()}
