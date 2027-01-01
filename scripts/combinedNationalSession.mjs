import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
 const {startCombinedNational,advanceCombinedNational}=await server.ssrLoadModule('/src/engine/combinedNational.ts');
 const {changeNational,playSharedNationalFixture}=await server.ssrLoadModule('/src/club/combinedSaves.ts');
 const {nationalArchiveRequest,restoreNationalArchive,applyNationalReceipt}=await server.ssrLoadModule('/src/club/nationalUpdate.ts');
 const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts');
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
 const {simulateTimeline}=await server.ssrLoadModule('/src/engine/timelineTasks.ts');
 const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts');
 const report=world=>getAllTournamentMatches(world.activeTournament).find(m=>m.id===ready.match.id).predetermined;
 const {runCommand}=await server.ssrLoadModule('/src/engine/simulationContext.ts');
 const date='2026-07-01',national=startCombinedNational(date,date,42);
 const input={id:'national-session-test',date,national,snapshot:{clubSentinel:true},revision:7};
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
 assert(!synced.match.played&&synced.match.predetermined);
 assert.deepEqual(played.national.world.nations,national.world.nations);
 assert.deepEqual(played.national.world.simulation,national.world.simulation);
 assert.equal(synced.date,ready.date);
 const selected=national.world.ongoingTournaments.find(e=>e.id===ready.edition);
 assert(selected);
 const embeddedWorld={...national.world,activeTournament:selected,ongoingTournaments:national.world.ongoingTournaments.filter(e=>e.id!==selected.id)};
 const embedded=simulateTimeline(embeddedWorld,{kind:'fixtures',command:{mode:'instant',id:ready.match.id},sharedCalendar:{cutoff:date}});
 assert(embedded.playedCount>0);
 const embeddedSaved=changeNational(input,embedded.state);
 // The UI and worker own separate copies of the same committed base.
 const workerBase=structuredClone(input);
 const request=nationalArchiveRequest(input.national.world,embedded.state);
 assert(request.archivePrefix>0);
 const restored=restoreNationalArchive(workerBase,structuredClone(request.world),request.archivePrefix);
 assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(embedded.state)));
 const workerSaved=changeNational(workerBase,restored);
 const receipt={id:input.id,revision:input.revision+1,saved:10};
 const applied=applyNationalReceipt(input,embedded.state,receipt);
 assert.equal(applied.snapshot,input.snapshot);
 assert.deepEqual(JSON.parse(JSON.stringify(applied.national)),JSON.parse(JSON.stringify(workerSaved.national)));
 assert.throws(()=>applyNationalReceipt(input,embedded.state,{...receipt,revision:input.revision}),/receipt/);
 assert.throws(()=>restoreNationalArchive(workerBase,request.world,99999),/prefix/);
 const changedArchive={...embedded.state,tournaments:embedded.state.tournaments.map((t,i)=>i===0?{...t}:t)};
 assert.equal(nationalArchiveRequest(input.national.world,changedArchive).archivePrefix,0);
 const embeddedMatch=calendarView(embeddedSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id);
 assert.equal(embeddedMatch.date,ready.date);
 assert(!embeddedMatch.match.played&&embeddedMatch.match.predetermined);
 assert.deepEqual(embeddedMatch.match.predetermined,synced.match.predetermined);
 // Explicit regeneration is distinct from bulk simulation of remaining fixtures.
 const originalReport=report(embeddedSaved.national.world);
 const stats=simulateTimeline(embeddedSaved.national.world,{kind:'edit',id:ready.match.id,result:{score:[originalReport.homeScore,originalReport.awayScore],regulation:originalReport.wentToExtraTime?originalReport.regulation:undefined,kicks:originalReport.homePen!=null?[originalReport.homePen,originalReport.awayPen]:undefined,lots:originalReport.tieWinnerId??originalReport.winnerId},regenerate:true,sharedCalendar:{cutoff:date}});
 const statsSaved=changeNational(embeddedSaved,stats.state);
 const refreshed=calendarView(statsSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id);
 assert.deepEqual(refreshed.match.predetermined,embeddedMatch.match.predetermined);
 assert.equal(refreshed.date,ready.date);
 assert.notDeepEqual(report(statsSaved.national.world).stats,originalReport.stats);
 const full=simulateTimeline(statsSaved.national.world,{kind:'edit',id:ready.match.id,regenerate:false,sharedCalendar:{cutoff:date}});
 const fullSaved=changeNational(statsSaved,full.state);
 assert.equal(fullSaved.snapshot,input.snapshot);
 const reserved=calendarView(fullSaved.national).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id).match;
 assert(!reserved.played&&reserved.predetermined);
 assert.deepEqual(fullSaved.national.world.nations,national.world.nations);
 const due=advanceCombinedNational(fullSaved.national,date,'2026-07-03');
 const live=calendarView(due).editions.find(e=>e.id===ready.edition).dates.find(d=>d.match.id===ready.match.id).match;
 assert(live.played&&!live.predetermined);
 assert.deepEqual([live.homeScore,live.awayScore],[reserved.predetermined.homeScore,reserved.predetermined.awayScore]);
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

 // The July World Cup starts in the knockout round. Repeated Play next
 // round must reserve its whole bracket without advancing the common date.
 const wc=national.world.ongoingTournaments.find(t=>t.type==='WORLD_CUP'&&t.year===2026);
 assert(wc&&wc.status==='KNOCKOUT');
 const opening={...national.world,activeTournament:wc,ongoingTournaments:national.world.ongoingTournaments.filter(t=>t!==wc)};
 const roundJob={kind:'fixtures',command:{mode:'round'},sharedCalendar:{date,cutoff:date}};
 let projected=opening,rounds=0;
 const firstRound=simulateTimeline(projected,roundJob);assert(firstRound.playedCount>0);
 projected=firstRound.state;
 const secondRound=simulateTimeline(projected,roundJob);assert(secondRound.playedCount>0,'Second round must progress with projected entrants');
 projected=secondRound.state;rounds=2;
 for(let i=0;i<6;i++){
   const result=simulateTimeline(projected,roundJob);
   if(!result.playedCount)break;
   projected=result.state;rounds++;
 }
 assert(rounds>=3);
 const projectedBracket=projected.activeTournament.knockoutMatches;
 assert(projectedBracket.find(m=>m.stage==='FINAL').predetermined,'Final must be reserved through next-round commands');
 assert(!projectedBracket.some(m=>!wc.knockoutMatches.find(old=>old.id===m.id)?.played&&m.played));
 assert.deepEqual(projected.nations,opening.nations);
 assert.deepEqual(projected.simulation,opening.simulation);
 assert.equal(projected.activeTournament.status,'KNOCKOUT');
 assert(!projected.activeTournament.championId);
 validateTimeline(projected);
 const replayed=simulateTimeline(opening,{...roundJob,command:{mode:'all'}}).state;
 assert.deepEqual(replayed,projected,'Bulk and repeated round reservations must agree');
 const untouched=projectedBracket.find(m=>m.stage==='R16'&&m.predetermined&&m.homeId&&m.awayId);
 const editedSlot=projectedBracket.find(m=>m.stage==='R32'&&m.predetermined);
 assert(untouched&&editedSlot);
 const editedPredicted=simulateTimeline(projected,{kind:'edit',id:editedSlot.id,result:{score:editedSlot.predetermined.winnerId===editedSlot.homeId?[0,2]:[2,0]},regenerate:false,sharedCalendar:{date,cutoff:date}}).state;
 assert.deepEqual(editedPredicted.nations,opening.nations);
 const changed=editedPredicted.activeTournament.knockoutMatches;
 assert(changed.some(m=>m.stage==='R16'&&!m.predetermined),'Changing a winner invalidates dependent reservation');
 assert(changed.some(m=>m.stage==='R16'&&m.predetermined),'Unrelated round reservations are preserved');
 validateTimeline(editedPredicted);
 const projectedSave=changeNational(input,projected);
 const completed=advanceCombinedNational(projectedSave.national,date,'2026-07-21');
 const final=completed.world.tournaments.find(t=>t.id===wc.id);
 assert(final&&final.status==='FINISHED');
 const plannedFinal=projectedBracket.find(m=>m.stage==='FINAL').predetermined;
 const actualFinal=final.knockoutMatches.find(m=>m.stage==='FINAL');
 assert.deepEqual([actualFinal.homeId,actualFinal.awayId,actualFinal.homeScore,actualFinal.awayScore],[plannedFinal.homeId,plannedFinal.awayId,plannedFinal.homeScore,plannedFinal.awayScore]);
 validateTimeline(completed.world);
 console.log('PASS · successive World Cup reservations through final, correction dependency invalidation, actual date activation');
 // Synthetic test-only two-leg final: reserving leg two uses leg one's score,
 // but the stored match remains unrealised until the calendar reaches it.
 const home=Object.values(opening.nations).find(n=>n.id==='england').id;
 const away=Object.values(opening.nations).find(n=>n.id==='france').id;
 const twoLeg={...wc,type:'AFF_CUP',id:'projection-test-only',knockoutMatches:[
   {id:'FINAL_first_0',stage:'FINAL',matchday:1,leg:1,fixtureDate:'2026-07-10',homeId:home,awayId:away,homeScore:null,awayScore:null,played:false},
   {id:'FINAL_0',stage:'FINAL',matchday:2,leg:2,firstLegId:'FINAL_first_0',fixtureDate:'2026-07-14',homeId:away,awayId:home,homeScore:null,awayScore:null,played:false},
 ]};
 const twoLegOpening={...opening,activeTournament:twoLeg};
 const leg1=simulateTimeline(twoLegOpening,roundJob);
 assert.equal(leg1.playedCount,1);
 const leg2=simulateTimeline(leg1.state,roundJob);
 assert.equal(leg2.playedCount,1);
 assert(leg2.state.activeTournament.knockoutMatches.every(m=>m.predetermined&&!m.played));
 assert.deepEqual(leg2.state.nations,twoLegOpening.nations);


 const parked=edited.ongoingTournaments.find(t=>!t.historicalIncomplete);
 assert(parked);
 const active=changeNational(saved,{...edited,activeTournament:parked,ongoingTournaments:edited.ongoingTournaments.filter(t=>t.id!==parked.id)});
 assert(calendarView(active.national).editions.some(e=>e.id===parked.id&&e.active));
 const progress=[];
 const advanced=advanceCombinedNational(active.national,date,'2026-07-03',true,undefined,p=>progress.push(p));
 assert(progress.some(p=>p.date==='2026-07-03'&&p.target==='2026-07-03'));
 assert.deepEqual(advanced,advanceCombinedNational(active.national,date,'2026-07-03'));
 validateTimeline(advanced.world);
 assert.equal(advanced.world.activeTournament,null);
 assert.equal([...advanced.world.tournaments,...advanced.world.ongoingTournaments].filter(e=>e.id===parked.id).length,1);
 const reopened=JSON.parse(JSON.stringify(advanced));
 assert.deepEqual(calendarView(reopened),calendarView(advanced));
 console.log('Shared national edit, isolated club snapshot, year guard, incomplete-history protection, active fixture projection, advance and replay passed.');
}finally{await server.close()}
