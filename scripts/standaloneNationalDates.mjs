import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {startDatedNational,advanceDatedNational,nextDatedNationalEvent}=await server.ssrLoadModule('/src/engine/standaloneNational.ts');
 const {startCombinedNational,advanceCombinedNational}=await server.ssrLoadModule('/src/engine/combinedNational.ts');
 const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts');
 const {nationalFixtureDate}=await server.ssrLoadModule('/src/engine/nationalFixtureDates.ts');
 const {historicalResult}=await server.ssrLoadModule('/src/data/historical/combinedFixtureRecords.ts');
 const {simulateTimeline,encodeTimeline}=await server.ssrLoadModule('/src/engine/timelineTasks.ts');
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
 const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts');
 const {startTimeline}=await server.ssrLoadModule('/src/engine/simulationContext.ts');
 const {normalizeTimelineState}=await server.ssrLoadModule('/src/save/normalize.ts');
 const clone=v=>JSON.parse(JSON.stringify(v));
 for(const date of ['2025-07-01','2025-09-10','2025-12-31','2026-01-01','2026-06-11','2026-07-01','2026-07-20','2026-12-31','2027-01-01','2027-01-02']){
  const dated=startDatedNational(date,undefined,42);validateTimeline(dated);
  assert.equal(dated.nationalCalendar.date,date);assert.equal(dated.nationalCalendar.cutoff,date);
  const anchor=date>='2026-07-01'?'2026-07-01':'2026-01-01';const combined=startCombinedNational(anchor,date,42);
  const {nationalCalendar,scenarioName,...world}=dated;const {scenarioName:oldName,...baseline}=combined.world;
  assert.deepEqual(world,baseline,'shared replay parity '+date);
  for(const t of [...dated.tournaments,...dated.ongoingTournaments??[]])for(const m of getAllTournamentMatches(t)){
   if(!m.played||!m.homeId||!m.awayId)continue;
   assert(m.fixtureDate<date);assert.deepEqual([m.homeScore,m.awayScore],historicalResult(t,{...m,played:false},date)?.score);
  }
  const encoded=encodeTimeline(dated,dated.tournaments.map(()=>null));const restored={...JSON.parse(encoded.body),tournaments:[...encoded.additions.values()].map(s=>JSON.parse(s))};
  validateTimeline(restored);assert.deepEqual(restored.nationalCalendar,dated.nationalCalendar);assert.deepEqual(normalizeTimelineState(restored).nationalCalendar,dated.nationalCalendar);
  const next=nextDatedNationalEvent(dated);if(next)assert(next>date);
 }
 for(const date of ['2025-06-30','2027-01-03','2026-02-31','foo']) assert.throws(()=>startDatedNational(date),/Unsupported/);
 const date='2026-07-01';const start=startDatedNational(date,undefined,42);
 const t=start.ongoingTournaments.find(t=>t.type==='WORLD_CUP'&&!t.historicalIncomplete);assert(t);
 const fixture=getAllTournamentMatches(t).find(m=>!m.played&&m.homeId&&m.awayId&&nationalFixtureDate(t,m)>=date);assert(fixture);
 const active={...start,activeTournament:t,ongoingTournaments:start.ongoingTournaments.filter(x=>x.id!==t.id)};
 const future=simulateTimeline(active,{kind:'fixtures',command:{mode:'instant',id:fixture.id}}).state;
 const reserved=getAllTournamentMatches(future.activeTournament).find(m=>m.id===fixture.id);assert(reserved.predetermined&&!reserved.played);
 assert.deepEqual(future.nations,active.nations);assert.equal(future.nationalCalendar.date,date);
 const historical=getAllTournamentMatches(t).find(m=>m.played);assert(historical);
 assert.throws(()=>simulateTimeline(active,{kind:'edit',id:historical.id,result:{score:[20,0]},regenerate:false}),/read-only/);
 assert.throws(()=>simulateTimeline(active,{kind:'edit',id:historical.id,result:{score:[7,1]},regenerate:false,sharedCalendar:{date}}),/read-only/);
 const early=clone(future);
 const queued=getAllTournamentMatches(early.activeTournament).find(m=>m.id===fixture.id);
 queued.fixtureDate=queued.predetermined.fixtureDate='2026-06-01';
 assert.throws(()=>validateTimeline(early),/pre-start reservation/);
 const next='2026-07-03';const advanced=simulateTimeline(clone(future),{kind:'advance-date',date:next}).state;
 const scheduled=simulateTimeline(clone(future),{kind:'calendar',date:next}).state;
 assert.deepEqual(clone(scheduled),clone(advanced));
 assert.equal(scheduled.nationalDate,undefined);
 assert.throws(()=>validateTimeline({...advanced,nationalDate:next}),/calendar date/);
 validateTimeline(advanced);assert.equal(advanced.nationalCalendar.date,next);
 assert.deepEqual(clone(advanced),clone(advanceDatedNational(future,next)));
 assert.equal(advanced.activeTournament?.id,t.id)
 const finished=advanced.activeTournament;
 const realized=getAllTournamentMatches(finished).find(m=>m.id===fixture.id);
 assert(realized.played&&!realized.predetermined);assert.deepEqual([realized.homeScore,realized.awayScore],[reserved.predetermined.homeScore,reserved.predetermined.awayScore]);
 assert.throws(()=>simulateTimeline(advanced,{kind:'advance-date',date}),/valid forward/);
 assert.throws(()=>validateTimeline({...advanced,nationalCalendar:{...advanced.nationalCalendar,date:'2027-01-01'}}),/calendar cursor/);
 const nextYear=simulateTimeline(startDatedNational('2025-12-31',undefined,42),{kind:'advance',year:2026}).state;
 assert.equal(nextYear.nationalCalendar.date,'2026-01-01');validateTimeline(nextYear);
 const annual=startTimeline(()=>createCustomYearState(1970),42);assert.equal(annual.nationalCalendar,undefined);
 const annualNext=simulateTimeline(annual,{kind:'skip',year:1971}).state;assert.equal(annualNext.currentYear,1971);assert.equal(annualNext.nationalCalendar,undefined);validateTimeline(annualNext);
 console.log('PASS 10 standalone launch cutoffs, shared replay parity, historical locks, future-result activation, save roundtrip, date/year progression and unchanged annual mode');
}finally{await server.close();}
