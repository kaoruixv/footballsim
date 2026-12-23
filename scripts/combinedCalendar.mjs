import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {createServer} from 'vite';

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [{create,change,validate,branch,prepareSimulation},{catalogueForDate,combinedCompetition},{getAllTournamentMatches}]=await Promise.all([
    load('club/saves'),load('club/contract'),load('engine/simulator'),
  ]);
  const {changeCombined}=await load('club/combinedSaves');
  const {ClubDatabase,databaseVersion,generatedEntries}=await load('club/database');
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

  const db=new ClubDatabase();
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>{
    const path=new URL(url,'https://local.invalid').pathname;
    assert(path.startsWith('/clubs/'+databaseVersion+'/'+start+'/') ||
      path.startsWith('/clubs/'+databaseVersion+'/legacy/c0-7/'+start+'/'));
    return new Response(readFileSync('public'+path),{headers:{'content-type':'application/json'}});
  };
  try {
    const catalogue=await db.index(start);
    const selection=[...catalogue.competitions,...generatedEntries(start)].filter(combinedCompetition);
    const selectedSettings=Object.fromEntries(selection.map(entry=>[entry.competition,'background']));
    const previousVersion='c0-7';
    const previousCatalogue=await db.index(start,previousVersion);
    const previousSelection=[...previousCatalogue.competitions,...generatedEntries(start)].filter(combinedCompetition);
    assert.deepEqual(selection.map(entry=>entry.competition).sort(),previousSelection.map(entry=>entry.competition).sort());
    const topFlights=selection.filter(entry=>entry.tier===1);
    const additionalTiers=selection.filter(entry=>entry.tier===2||entry.tier===3);
    assert.equal(new Set(topFlights.map(entry=>entry.competition.split('.')[0])).size,54);
    assert.equal(additionalTiers.length,13);
    assert.deepEqual([...new Set(additionalTiers.map(entry=>entry.competition.split('.')[0]))].sort(),['ENG','ESP','FRA','GER','ITA']);
    const uefaCodes=['UEFA.cl','UEFA.el','UEFA.co'];
    assert.deepEqual(selection.filter(entry=>entry.competition.startsWith('UEFA.')).map(entry=>entry.competition).sort(),[...uefaCodes].sort());
    const packs=await db.load(start,selectedSettings);
    const previousPacks=await db.load(start,selectedSettings,previousVersion);
    for(const code of uefaCodes){
      const published=entries=>entries.find(entry=>entry.competition===code).ties;
      assert.deepEqual(published(packs),published(previousPacks));
    }
    const prepared=await prepareSimulation(create('January 2027 integration',start,packs,selectedSettings,19),db);
    const january=changeCombined(prepared.timeline,{type:'beginCombined',date:'2027-01-01',reserve:prepared.reserve});
    validate(savedState(january));
    assert.equal(january.database,databaseVersion);
    assert.equal(january.date,'2027-01-01');
    assert.equal(january.national.world.currentYear,2027);
    assert.equal(january.snapshot.packs.length,70);
    const spring=changeCombined(savedState(january),{type:'advance',through:'2027-03-31'});
    validate(spring);
    assert.equal(spring.date,'2027-04-01');
    const clubState=timeline=>timeline.snapshot.simulation.state;
    const october=changeCombined(prepared.timeline,{type:'beginCombined',date:'2026-10-01',reserve:prepared.reserve});
    const replay=changeCombined(savedState(october),{type:'advance',through:'2026-12-31'});
    assert(JSON.stringify(january.snapshot)===JSON.stringify(replay.snapshot),'Full-scope club replay differs');
    assert(isDeepStrictEqual(savedState(january.national),savedState(replay.national)),'Full-scope national replay differs');
    for(const timeline of [january,spring]){
      assert(clubState(timeline).editions.flatMap(edition=>edition.fixtures).every(fixture=>!fixture.score||fixture.date<timeline.date));
      assert(nationalMatches(timeline).every(fixture=>!fixture.played||!fixture.fixtureDate||fixture.fixtureDate<timeline.date));
    }
    const uefaEdition=(timeline,code)=>clubState(timeline).editions.find(edition=>
      edition.competition===code&&edition.season==='2026-27');
    const publishedTies=new Map();
    for(const code of uefaCodes){
      const edition=uefaEdition(january,code);
      const league=edition.fixtures.filter(fixture=>fixture.stage==='league');
      assert.equal(league.filter(fixture=>fixture.score).length,108,code+' league scores at the cutoff');
      assert.equal(league.filter(fixture=>!fixture.score).length,code==='UEFA.co'?0:36,code+' remaining league fixtures');
      const after=uefaEdition(spring,code);
      assert.equal(after.fixtures.filter(fixture=>fixture.stage==='R16'&&fixture.score).length,16,code+' March round-of-16 results');
      assert.equal(after.fixtures.filter(fixture=>fixture.stage==='QF'&&!fixture.score).length,8,code+' scheduled quarter-finals');
      const fixturesById=new Map(after.fixtures.map(fixture=>[fixture.id,fixture]));
      for(const fixture of edition.fixtures.filter(fixture=>fixture.score)){
        assert(isDeepStrictEqual(savedState(fixturesById.get(fixture.id)),savedState(fixture)),code+' changed an already played fixture');
      }
      for(const tie of packs.find(entry=>entry.competition===code).ties){
        const first=edition.fixtures.find(fixture=>fixture.tie===tie.id&&fixture.leg===1);
        const second=edition.fixtures.find(fixture=>fixture.tie===tie.id&&fixture.leg===2);
        assert(first?.score&&second?.score&&second.winner,tie.id+' has both simulated legs');
        assert.deepEqual([second.home,second.away],[first.away,first.home],tie.id+' leg orientation');
        publishedTies.set(tie.id,{tie,first,winner:second.winner,loser:second.winner===first.home?first.away:first.home});
      }
    }
    assert.equal(publishedTies.size,118);
    for(const {tie,first} of publishedTies.values()){
      const entrant=slot=>slot.club??publishedTies.get(slot.tie)?.[slot.take];
      assert.deepEqual([first.home,first.away],[entrant(tie.first),entrant(tie.second)],tie.id+' published entrant order');
    }
    console.log('January 2027 full selection: 67 domestic leagues, all 3 UEFA competitions and 118 published qualifying ties passed.');
    console.log('All three UEFA competitions advanced through March. Both calendars validated and replayed the January cutoff.');

    const legacySettings={...officialSettings,'ENG.1':'detailed'};
    const legacyPacks=previousPacks.filter(pack=>Object.hasOwn(legacySettings,pack.competition));
    const legacyPreview={...create('C0.7 combined save',start,legacyPacks,legacySettings,19),database:previousVersion};
    const legacy=await prepareSimulation(legacyPreview,db);
    const prior=changeCombined(legacy.timeline,{type:'beginCombined',date:'2027-01-01',reserve:legacy.reserve});
    const reopened=savedState(prior);
    validate(reopened);
    const resumed=changeCombined(reopened,{type:'advance',through:'2027-03-31'});
    validate(resumed);
    assert.equal(resumed.database,previousVersion);
    assert.equal(resumed.date,'2027-04-01');
    assert.deepEqual(resumed.snapshot.packs,reopened.snapshot.packs);
    const oneStep=changeCombined(legacy.timeline,{type:'beginCombined',date:'2027-04-01',reserve:legacy.reserve});
    assert(isDeepStrictEqual(savedState(resumed.snapshot),savedState(oneStep.snapshot)),'C0.7 club replay differs');
    assert(isDeepStrictEqual(savedState(resumed.national),savedState(oneStep.national)),'C0.7 national replay differs');
    console.log('A C0.7 combined save resumed with its original database and matched a direct replay.');
  }finally{
    db.close();
    globalThis.fetch=originalFetch;
  }
}finally{await server.close()}
