import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
  const {startCombinedNational,activeNationalFixtures,nationalFixtureDate,advanceCombinedNational}=await server.ssrLoadModule('/src/engine/combinedNational.ts');
  const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts');
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
  const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts');
  const cupOf=s=>[...(s.world.ongoingTournaments??[]),...s.world.tournaments].find(t=>t.year===2026&&t.type==='WORLD_CUP');
  const s=startCombinedNational('2026-07-01','2026-07-01',42);
  validateTimeline(s.world);
  const cup=cupOf(s);
  const played=getAllTournamentMatches(cup).filter(m=>m.played);
  assert.equal(played.length,79);
  assert(played.every(m=>m.fixtureDate&&!m.projectedFixtureDate));
  assert(calendarView(s).editions.find(e=>e.id===cup.id).dates.every(m=>m.publishedDate));
  assert.equal(played.filter(m=>m.stage==='GROUP').length,72);
  const due=activeNationalFixtures(cup).filter(m=>!m.played&&m.homeId&&m.awayId).map(m=>[nationalFixtureDate(cup,m),[m.homeId,m.awayId].sort().join('/')]).sort();
  console.log(due);
  assert.deepEqual(due,[
    ['2026-07-01','belgium/senegal'],['2026-07-01','bosnia/usa'],['2026-07-01','dr_congo/england'],
    ['2026-07-02','algeria/switzerland'],['2026-07-02','austria/spain'],['2026-07-02','croatia/portugal'],
    ['2026-07-03','argentina/cape_verde'],['2026-07-03','australia/egypt'],['2026-07-03','colombia/ghana'],
    ['2026-07-04','canada/morocco'],['2026-07-04','france/paraguay'],['2026-07-05','brazil/norway'],
  ]);
  const july4=startCombinedNational('2026-07-01','2026-07-04',42);
  validateTimeline(july4.world);
  const round=cupOf(july4);
  assert.equal(getAllTournamentMatches(round).filter(m=>m.played).length,88);
  console.log(activeNationalFixtures(round).filter(m=>!m.played&&m.homeId&&m.awayId).map(m=>[nationalFixtureDate(round,m),m.homeId,m.awayId]));
  assert.deepEqual(activeNationalFixtures(round).filter(m=>!m.played&&m.homeId&&m.awayId&&nationalFixtureDate(round,m)==='2026-07-04').map(m=>[m.homeId,m.awayId].sort().join('/')).sort(),['canada/morocco','france/paraguay']);
  const finished=startCombinedNational('2026-07-01','2026-07-20',21);
  validateTimeline(finished.world);
  assert.equal(cupOf(finished).championId,'spain');
  assert.equal(getAllTournamentMatches(cupOf(finished)).filter(m=>m.played).length,104);
  const original=JSON.stringify(s);
  const after=advanceCombinedNational(JSON.parse(original),'2026-07-01','2026-07-20');
  assert.equal(getAllTournamentMatches(cupOf(after)).filter(m=>m.played).length,104);
  validateTimeline(after.world);
  assert.equal(JSON.stringify(s),original);
  console.log('Verified July 1 and July 4 historical starts, and alternate timeline completion.');
}finally{await server.close()}
