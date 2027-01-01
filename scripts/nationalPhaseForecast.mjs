import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
 const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts');
 const [s,c,w,p,dates]=await Promise.all(['simulator','simulationContext','worldBuilder','phaseForecast','nationalFixtureDates'].map(load));
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
 const {changeResult}=await load('matchChanges');
 const worldFor=(year,type,qual)=>c.startTimeline(()=>{
   const state=w.createCustomYearState(year);
   const activeTournament=s.createEdition({type,year,nations:state.nations,settings:state.settings,drawMode:'HISTORICAL_DRAW',withQualifications:qual,completedTournaments:[]});
   return {...state,activeTournament};
 },year);
 const run=(world,mode,firstUnplayed,other={})=>c.runCommand(world,v=>{
   const out=s.runFixtures(v.activeTournament,v.nations,v.settings,{mode,firstUnplayed,...other});
   return {...v,nations:out.updatedNations,activeTournament:out.updatedTournament};
 });
 const clock='1974-01-01';
 const start=worldFor(1974,'WORLD_CUP',false);
 const stage=run(start,'all',clock,{calendar:{through:'9998-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert(stage.activeTournament.projectedPath?.firstStageGroups?.length,'second-stage draw');
 assert.equal(stage.activeTournament.firstStageGroups,undefined);
 assert.deepEqual(stage.nations,start.nations);
 assert.deepEqual(stage.simulation,start.simulation);
 assert.equal(stage.activeTournament.groups.flatMap(g=>g.matches).filter(m=>m.predetermined?.historicalScore).length,24,'historical group scores automatically reserved');
 validateTimeline(stage);
 const path=stage.activeTournament.projectedPath;
 const pick=path.groups[0].matches[0];
 const future=run(stage,'instant',clock,{calendar:{through:'9998-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert(future.activeTournament.projectedPath.knockoutMatches.some(m=>m.predetermined),'knockout reservations');
 assert(future.activeTournament.projectedPath.groups.every(g=>g.matches.every(m=>m.predetermined)));
 assert.deepEqual(future.nations,start.nations);
 validateTimeline(future);
 assert.equal(future.activeTournament.projectedPath.groups.flatMap(g=>g.matches).filter(m=>m.predetermined?.historicalScore).length,12,'historical second-stage scores automatically reserved');
 const early=stage.activeTournament.groups[0].matches.find(m=>m.predetermined.homeScore!==m.predetermined.awayScore);
 const earlyPred=early.predetermined;
 const score=[earlyPred.homeScore+(earlyPred.homeScore>earlyPred.awayScore?1:0),earlyPred.awayScore+(earlyPred.awayScore>earlyPred.homeScore?1:0)];
 const earlyEdited=changeResult(future,early.id,{score},false,{firstUnplayed:clock,date:dates.nationalFixtureDate(stage.activeTournament,early)});
 validateTimeline(earlyEdited);
 const other=stage.activeTournament.groups[1].matches[0];
 assert.deepEqual(s.getAllTournamentMatches(earlyEdited.activeTournament).find(m=>m.id===other.id).predetermined,other.predetermined,'unrelated reservation preserved on correction');
 assert.deepEqual(earlyEdited.nations,future.nations);
 const edited=changeResult(future,pick.id,{score:[4,0]},false,{firstUnplayed:clock,date:dates.nationalFixtureDate(path,pick)});
 assert.equal(s.getAllTournamentMatches(edited.activeTournament).find(m=>m.id===pick.id).predetermined.homeScore,4);
 validateTimeline(edited);
 // Actual matchdays consume, never regenerate, the reserved reports.
 const reserved=s.getAllTournamentMatches(future.activeTournament).filter(m=>m.predetermined);
 const realised=run(future,'instant',undefined,{calendar:{through:'1974-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert.equal(realised.activeTournament.status,'FINISHED');
 for(const m of reserved){
   const actual=s.getAllTournamentMatches(realised.activeTournament).find(x=>p.phaseMatches(realised.activeTournament).includes(x)&&x.id===m.id);
   assert(actual?.played,m.id+' activated');
   assert.deepEqual([actual.homeScore,actual.awayScore],[m.predetermined.homeScore,m.predetermined.awayScore],m.id+' score retained');
 }
 console.log('PASS 1974 calendar-free second stage, bracket, save, edit and activation');
 // A short qualifying edition tests the actual wrapper rather than only the detached helper.
 const qual=worldFor(1980,'EUROS',true);
 const q=run(qual,'all','1975-01-01',{calendar:{through:'9998-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert.equal(q.activeTournament.status,'QUALIFYING');
 assert(q.activeTournament.projectedPath?.status==='GROUPS'||q.activeTournament.projectedPath?.status==='KNOCKOUT','qualification-to-finals draw');
 assert.deepEqual(q.nations,qual.nations);
 assert.deepEqual(q.simulation,qual.simulation);
 validateTimeline(q);
 const realisedQ=run(q,'instant',undefined,{calendar:{through:'1980-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert.equal(realisedQ.activeTournament.status,'FINISHED');
 assert.deepEqual([...realisedQ.activeTournament.participantIds].sort(),[...q.activeTournament.projectedPath.participantIds].sort());
 console.log('PASS 1980 calendar-free qualification-to-finals, save, live-state isolation and activation');
 const modern=worldFor(2026,'WORLD_CUP',true);
 const multi=run(modern,'all','2020-01-01',{calendar:{through:'9998-12-31',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert.equal(multi.activeTournament.status,'QUALIFYING');
 assert.equal(multi.activeTournament.projectedPath?.status,'GROUPS','2026 multi-round qualification to finals');
 assert(multi.activeTournament.projectedPath.playoffMatches.every(m=>m.predetermined||m.played));
 assert.deepEqual(multi.nations,modern.nations);
 assert.deepEqual(multi.simulation,modern.simulation);
 validateTimeline(multi);
 const liveMulti=run(multi,'instant',undefined,{calendar:{through:'2026-06-10',dateFor:dates.nationalFixtureDate,onPlayed:()=>{}}});
 assert.equal(liveMulti.activeTournament.status,'GROUPS');
 assert.deepEqual([...liveMulti.activeTournament.participantIds].sort(),[...multi.activeTournament.projectedPath.participantIds].sort());
 for(const m of s.getAllTournamentMatches(multi.activeTournament).filter(m=>m.predetermined&&m.stage==='QUAL')){
   const actual=s.getAllTournamentMatches(liveMulti.activeTournament).find(x=>x.id===m.id&&x.homeId===m.homeId&&x.awayId===m.awayId);
   assert(actual?.played,m.id+' activated');
   assert.deepEqual([actual.homeScore,actual.awayScore],[m.predetermined.homeScore,m.predetermined.awayScore],m.id+' score retained');
 }
 console.log('PASS 2026 multiple qualifying rounds and interconfederation playoffs to finals and activation');
}finally{await server.close()}
