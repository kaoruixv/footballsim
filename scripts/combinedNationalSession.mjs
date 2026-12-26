import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
 const {startCombinedNational,advanceCombinedNational}=await server.ssrLoadModule('/src/engine/combinedNational.ts');
 const {changeNational,playSharedNationalFixture}=await server.ssrLoadModule('/src/club/combinedSaves.ts');
 const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts');
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
 const {simulateTimeline}=await server.ssrLoadModule('/src/engine/timelineTasks.ts');
 const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts');
 const report=world=>getAllTournamentMatches(world.activeTournament).find(m=>m.id===ready.match.id);
 const {runCommand}=await server.ssrLoadModule('/src/engine/simulationContext.ts');
 const date='2026-07-01',national=startCombinedNational(date,date,42);
 const input={date,national,snapshot:{clubSentinel:true},revision:7};
 const france=Object.values(national.world.nations).find(n=>n.name==='France');
 assert(france);
 const edited=runCommand(national.world,w=>({...w,nations:{...w.nations,[france.id]:{...france,elo:france.elo+50}}}));
 const saved=changeNational(input,edited);
 assert.equal(saved.national.world.nations[france.id].elo,france.elo+50);
 assert.equal(input.national.world.nations[france.id].elo,france.elo);
 assert.equal(saved.snapshot,input.snapshot);
 assert.equal(saved.revision,input.revision);
 assert.throws(()=>changeNational(input,{...edited,currentYear:2027}),/shared calendar/);
 const incomplete=national.world.ongoingTournaments.find(t=>t.historicalIncomplete);
 assert(incomplete);
 assert.throws(()=>changeNational(input,{...edited,ongoingTournaments:edited.ongoingTournaments.filter(t=>t.id!==incomplete.id)}),/must be preserved/);
 const ready=calendarView(national).editions.flatMap(e=>e.dates.filter(d=>d.scheduled&&!d.match.played).map(d=>({edition:e.id,...d}))).find(d=>d.date>=date);
 assert(ready,'Expected at least one playable post-start fixture');
 const played=playSharedNationalFixture(input,ready.edition,ready.match.id);
 assert.equal(played.snapshot,input.snapshot);
 const synced=calendarView(played.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id);
 assert(synced.match.played);
 assert.equal(synced.date,ready.date);
 const selected=national.world.ongoingTournaments.find(e=>e.id===ready.edition);
 assert(selected);
 const embeddedWorld={...national.world,activeTournament:selected,ongoingTournaments:national.world.ongoingTournaments.filter(e=>e.id!==selected.id)};
 const embedded=simulateTimeline(embeddedWorld,{kind:'fixtures',command:{mode:'instant',id:ready.match.id},sharedCalendar:{cutoff:date}});
 assert(embedded.playedCount>0);
 const embeddedSaved=changeNational(input,embedded.state);
 const embeddedMatch=calendarView(embeddedSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id);
 assert.equal(embeddedMatch.date,ready.date);
 assert.equal(embeddedMatch.match.played,true);
 // Explicit regeneration is distinct from bulk simulation of remaining fixtures.
 const originalReport=report(embeddedSaved.national.world);
 const stats=simulateTimeline(embeddedSaved.national.world,{kind:'edit',id:ready.match.id,result:{score:[originalReport.homeScore,originalReport.awayScore],regulation:originalReport.wentToExtraTime?originalReport.regulation:undefined,kicks:originalReport.homePen!=null?[originalReport.homePen,originalReport.awayPen]:undefined,lots:originalReport.tieWinnerId??originalReport.winnerId},regenerate:true,sharedCalendar:{cutoff:date}});
 const statsSaved=changeNational(embeddedSaved,stats.state);
 const refreshed=calendarView(statsSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id);
 assert.deepEqual([refreshed.match.homeScore,refreshed.match.awayScore],[embeddedMatch.match.homeScore,embeddedMatch.match.awayScore]);
 assert.equal(refreshed.date,ready.date);
 assert.notDeepEqual(report(statsSaved.national.world).stats,originalReport.stats);
 const full=simulateTimeline(statsSaved.national.world,{kind:'edit',id:ready.match.id,regenerate:false,sharedCalendar:{cutoff:date}});
 const fullSaved=changeNational(statsSaved,full.state);
 assert.equal(fullSaved.snapshot,input.snapshot);
 assert.equal(calendarView(fullSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id).match.played,true);
 assert.deepEqual(calendarView(JSON.parse(JSON.stringify(fullSaved.national))),calendarView(fullSaved.national));
 assert.throws(()=>playSharedNationalFixture(played,ready.edition,ready.match.id),/remaining ready|not playable/);
 const historical=calendarView(national).editions.flatMap(e=>e.dates.filter(d=>d.match.played&&d.date<date).map(d=>({edition:e.id,...d}))).find(d=>!d.match.id.includes('_source_'));
 assert(historical);
 assert.throws(()=>playSharedNationalFixture(input,historical.edition,historical.match.id),/remaining ready|not playable|Pre-start/);
 const historicalEdition=[...national.world.tournaments,...national.world.ongoingTournaments].find(e=>e.id===historical.edition);
 assert.throws(()=>simulateTimeline({...national.world,activeTournament:historicalEdition,
   tournaments:national.world.tournaments.filter(e=>e.id!==historical.edition),
   ongoingTournaments:national.world.ongoingTournaments.filter(e=>e.id!==historical.edition)},
   {kind:'edit',id:historical.match.id,regenerate:false,sharedCalendar:{cutoff:date}}),/read-only/);

 const parked=edited.ongoingTournaments.find(t=>!t.historicalIncomplete);
 assert(parked);
 const active=changeNational(saved,{...edited,activeTournament:parked,ongoingTournaments:edited.ongoingTournaments.filter(t=>t.id!==parked.id)});
 assert(calendarView(active.national).editions.some(e=>e.id===parked.id&&e.active));
 const advanced=advanceCombinedNational(active.national,date,'2026-07-03');
 validateTimeline(advanced.world);
 assert.equal(advanced.world.activeTournament,null);
 assert.equal([...advanced.world.tournaments,...advanced.world.ongoingTournaments].filter(e=>e.id===parked.id).length,1);
 const reopened=JSON.parse(JSON.stringify(advanced));
 assert.deepEqual(calendarView(reopened),calendarView(advanced));
 console.log('Shared national edit, isolated club snapshot, year guard, incomplete-history protection, active fixture projection, advance and replay passed.');
}finally{await server.close()}
