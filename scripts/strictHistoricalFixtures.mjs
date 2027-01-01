import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
execFileSync(process.execPath,['scripts/buildWorldFinalArchive.mjs','--check'],{stdio:'inherit'});
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
 const {startCombinedNational,advanceCombinedNational,activeNationalFixtures}=await server.ssrLoadModule('/src/engine/combinedNational.ts');
 const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts');
 const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
 const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts');
 const {historicalResult}=await server.ssrLoadModule('/src/data/historical/combinedFixtureRecords.ts');
 for(const cutoff of ['2026-01-01','2026-04-01','2026-07-01','2026-12-25','2027-04-01']){
   const s=startCombinedNational(cutoff<'2026-07-01'?'2026-01-01':'2026-07-01',cutoff,42);
   validateTimeline(s.world);
   let count=0;
   for(const t of [...s.world.tournaments,...s.world.ongoingTournaments??[]]){
     for(const m of getAllTournamentMatches(t).filter(m=>m.played&&m.homeId&&m.awayId)){
       assert(m.fixtureDate&&m.fixtureDate<cutoff&&!m.projectedFixtureDate,JSON.stringify([t.type,m.id,m.fixtureDate]));
       const record=historicalResult(t,{...m,played:false},cutoff);
       assert(record,JSON.stringify([t.type,m.id]));
       assert.deepEqual([m.homeScore,m.awayScore],record.score,JSON.stringify([t.type,m.id]));
       count++;
     }
     if(t.historicalIncomplete)assert.equal(activeNationalFixtures(t).length,0);
   }
   const v=calendarView(s);
   for(const e of v.editions.filter(e=>e.historicalIncomplete))assert(e.dates.every(d=>d.publishedDate&&!d.scheduled));
   console.log(cutoff,count,v.editions.map(e=>[e.name,e.historicalIncomplete,e.dates.length]));
   if(cutoff==='2026-12-25'){
     assert.equal(v.editions.find(e=>e.name==='2027 Africa Cup of Nations').historicalIncomplete,false);
     const unl=v.editions.find(e=>e.name==='2027 UEFA Nations League');
     assert.equal(unl.historicalIncomplete,false);
     assert.equal(unl.dates.filter(d=>!d.match.played&&d.publishedDate).length,24);
     const after=advanceCombinedNational(JSON.parse(JSON.stringify(s)),cutoff,'2027-04-01');
     validateTimeline(after.world);
     for(const t of s.world.ongoingTournaments.filter(t=>t.historicalIncomplete)){
       const same=after.world.ongoingTournaments.find(x=>x.id===t.id);
       assert(same?.historicalIncomplete);
       assert.equal(JSON.stringify(getAllTournamentMatches(same)),JSON.stringify(getAllTournamentMatches(t)));
     }
   }
 }
 const {create,apply,validate}=await server.ssrLoadModule('/src/engine/club/index.ts');
 const {readFile}=await import('node:fs/promises');
 const pack=JSON.parse(await readFile(new URL('../club-data/c0-18/2026-07-01/core/ENG.1.json',import.meta.url)));
 let club=create([pack],42,{'ENG.1':'background'},{historicalCutoff:'2026-12-25',eloPolicy:'half-year-v1'});
 club=apply(club,{type:'advance',through:'2026-12-24'});
 const fixtures=club.editions.flatMap(e=>e.fixtures);
 assert(fixtures.some(f=>f.historicalUnknown));
 assert(fixtures.every(f=>f.date>='2026-12-25'||f.source==='historical'||!f.score));
 assert(fixtures.every(f=>!f.historicalUnknown||!f.score));
 const later=apply(club,{type:'advance',through:'2027-01-10'});
 assert(later.editions.flatMap(e=>e.fixtures).every(f=>!f.historicalUnknown||!f.score));
 assert(later.editions.flatMap(e=>e.fixtures).some(f=>f.source==='simulated'));
 console.log('Club historical cutoff and future play verified.');
}finally{await server.close()}
