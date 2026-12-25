// Audit every available pack and the complete playable shared-calendar selection.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts');
 const {hasFormat,requiredBackground}=await server.ssrLoadModule('/src/club/bridge.ts');
 const {combinedCompetition}=await server.ssrLoadModule('/src/club/contract.ts');
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts');
 const {schedule}=await server.ssrLoadModule('/src/club/CalendarControls.tsx');
 for(const [anchor,cutoff,later] of [['2026-01-01','2026-06-30','2026-07-15'],['2026-07-01','2026-12-25','2027-01-15']]){
  const root=new URL('../club-data/c0-18/'+anchor+'/',import.meta.url);
  const read=async path=>JSON.parse(await readFile(new URL(path,root)));
  const catalogue=await read('index.json');
  const reserve=(await read('reserve.json')).clubs;
  const packs=await Promise.all((await readdir(new URL('core/',root))).filter(p=>p.endsWith('.json')).map(async p=>validatePack(await read('core/'+p),anchor,p.slice(0,-5))));
  const settings=Object.fromEntries(catalogue.competitions.filter(e=>combinedCompetition(e)&&hasFormat(e.competition,anchor)).map(e=>[e.competition,'background']));
  Object.assign(settings,requiredBackground(settings,anchor));
  const selected=packs.filter(p=>settings[p.competition]);
  assert.equal(selected.length,Object.keys(settings).length);
  const source=new Map(selected.flatMap(p=>p.results.map(r=>[p.competition+'/'+p.season+'/'+r.id,r])));
  function audit(state){
   let historical=0,unknown=0,simulated=0;
   for(const e of state.editions)for(const f of e.fixtures){
    const key=e.competition+'/'+e.season+'/'+f.id;
    if(f.historicalUnknown){assert(!f.score,key);unknown++}
    if(f.date<cutoff&&f.score){
     assert.equal(f.source,'historical',key);
     const original=source.get(key);assert(original,key);
     assert.deepEqual([f.home,f.away,f.date,f.score.hg,f.score.ag],[original.home,original.away,original.date,original.hg,original.ag],key);
     historical++;
    }
    if(f.date>=cutoff&&f.score&&f.source==='simulated')simulated++;
   }
   const upcoming=schedule(state,undefined,'','all','',Number.MAX_SAFE_INTEGER);
   assert(upcoming.shown.every(f=>f.date>=cutoff));
   return {historical,unknown,simulated,editions:state.editions.length};
  }
  let state=create(selected,42,settings,{reserve,historicalCutoff:cutoff,eloPolicy:'half-year-v1'});
  state=apply(state,{type:'advance',through:new Date(Date.parse(cutoff)-86400000).toISOString().slice(0,10)});
  const before=audit(state);
  state=apply(state,{type:'advance',through:later});
  const after=audit(state);
  assert(after.simulated>0);
  assert.equal(before.historical,after.historical);
  console.log(JSON.stringify({anchor,cutoff,validatedPacks:packs.length,selected:selected.length,before,after}));
 }
}finally{await server.close()}
