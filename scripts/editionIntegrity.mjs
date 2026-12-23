import {createServer} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
 const {createCustomYearState}=await load('engine/worldBuilder');
 const sim=await load('engine/simulator');
 const {validateTimeline}=await load('save/validate');
 const draws=await load('data/historicalDraws');
 let seed=1922,played=0,completed=0,failed=0;
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const path of process.argv.slice(2)){
  const state=JSON.parse(fs.readFileSync(path));
  validateTimeline(state);
  console.log('legacy OK',path);
 }
 for(const qual of [true,false])for(const {year,competition} of qual?draws.getAllCuratedQualifyingDraws():draws.getAllCuratedFinalsDraws()){
  const state=createCustomYearState(year);
  const cup=sim.createTournament(year,competition,state.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
  assert(cup,'Missing '+competition+' '+year+' qualifying='+qual);
  try{
   const res=sim.runFixtures(cup,state.nations,state.settings,{mode:'instant'});
   const t=res.updatedTournament;
   assert.equal(t.status,'FINISHED');
   assert.ok(t.championId);
   validateTimeline({...state,tournaments:[t],nations:res.updatedNations});
   for(const m of sim.getAllTournamentMatches(t)){
    if(!m.played||m.awardedScore||!m.homeId||!m.awayId)continue;
    played++;
    assert.ok(m.effects&&m.ratingContext);
    for(const [id,n,r] of [[m.homeId,m.homeScore,m.regulation[0]],[m.awayId,m.awayScore,m.regulation[1]]]){
      assert.equal(m.goals.filter(g=>g.teamId===id).length,n);
      assert.equal(m.goals.filter(g=>g.teamId===id&&g.minute<=90).length,r);
    }
   }
   assert.deepEqual(sim.restoreDiscipline(t).suspendedPlayerKeys,t.suspendedPlayerKeys);
   assert.deepEqual(sim.restoreDiscipline(t).yellowCardCounts,t.yellowCardCounts);
   completed++;
  }catch(e){failed++;console.log('failed',competition,year,qual,e.message.slice(0,230),e.stack.split('\n').find(l=>l.includes('editionIntegrity')))}
 }
 console.log({played,completed,failed});
 assert.equal(failed,0);
 assert.ok(completed>=264);
}finally{await server.close()}
