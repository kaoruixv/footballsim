import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const original=globalThis.fetch;
globalThis.fetch=async url=>new Response(await readFile(new URL('../club-data/'+String(url).split('/clubs/')[1],import.meta.url)),{headers:{'Content-Type':'application/json'}});
try{
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts');
 const {create,startSimulation,change,validate}=await server.ssrLoadModule('/src/club/saves.ts');
 const db=new ClubDatabase();
 for(const start of ['2026-01-01','2026-07-01']){
  assert(generatedEntries(start).some(e=>e.competition==='RUS.Cup'));
  const settings={'RUS.Cup':'detailed'};
  let t=create('Russian Cup QA',start,await db.load(start,settings),settings,19,'half-year-v8');
  t=await startSimulation(t,db,true);
  assert(t.settings['RUS.1']&&t.settings['RUS.2']);
  const state=()=>t.snapshot.simulation.state;
  const cup=y=>state().editions.find(e=>e.competition==='RUS.Cup'&&e.season===`${y}-${String(y+1).slice(-2)}`);
  if(start.endsWith('01-01'))assert.equal(cup(2025).fixtures.filter(f=>f.source==='historical').length,60);
  if(start.endsWith('01-01'))assert.deepEqual(cup(2025).table.map(r=>r.points),[18,8,6,4,14,11,8,3,13,13,7,3,13,13,5,5]);
  // A spring table must never reshuffle the earlier autumn qualifiers.
  const winter=change(t,{type:'advance',through:'2026-12-31'});
  const autumn=timeline=>timeline.snapshot.simulation.state.editions
    .find(e=>e.competition==='RUS.Cup'&&e.season==='2026-27').fixtures
    .filter(f=>f.date<'2027-01-01');
  t=change(t,{type:'advance',through:'2027-06-30'});
  assert.deepEqual(autumn(t),autumn(winter));
  const e=cup(2026);
  assert(e?.complete&&e.champion,'2026 cup must settle');
  for(const [stage,n] of Object.entries({'rpl-R16':8,'rpl-QF':4,'rpl-SF':2,'regions-qual-2':28,'regions-qual-3':14,'regions-qual-4':16,'regions-qual-5':8,'regions-qual-6':4,'regions-R16-1':4,'regions-R16-2':4,'regions-QF-1':2,'regions-QF-2':2,'regions-SF':1,'final':1}))assert.equal(e.fixtures.filter(f=>f.stage===stage).length,n,stage);
  assert.equal(e.fixtures.filter(f=>f.stage.startsWith('group-')).length,48);
  assert.equal(e.splits.length,4);
  assert.equal(new Set(e.fixtures.filter(f=>f.stage==='regions-qual-4').flatMap(f=>[f.home,f.away])).size,32);
  const ids=(stage,loser=false)=>e.fixtures.filter(f=>f.stage===stage&&f.winner).map(f=>loser?(f.winner===f.home?f.away:f.home):f.winner).sort();
  const field=stage=>e.fixtures.filter(f=>f.stage===stage).flatMap(f=>[f.home,f.away]);
  for(const [s,d] of [['rpl-R16','regions-R16-2'],['rpl-QF','regions-QF-2']])for(const id of ids(s,true))assert(field(d).includes(id),s+' loser transfer');
  assert.deepEqual(field('final').sort(),[...ids('rpl-SF'),...ids('regions-SF')].sort());
  assert(e.fixtures.every(f=>f.source!=='simulated'||f.date>=start));
  validate(t);
  console.log('PASS',start,e.fixtures.length,'fixtures',e.clubs[e.champion].name);
 }
 db.close();
}finally{globalThis.fetch=original;await server.close()}
