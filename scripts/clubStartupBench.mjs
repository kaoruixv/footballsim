// Run the actual worker handler without a listening port. The small storage
// double models cloned records, strict transaction completion and abort;
// browser QA still verifies real IndexedDB and playback.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {clubBulkData} from './clubBulkData.mjs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const stores={list:new Map(),timelines:new Map()}
let timelineReads=0
globalThis.indexedDB={open(){
  const request={}
  queueMicrotask(()=>{
    request.result={close(){},transaction(names,mode,options){
      const staged=[]
      let aborted=false
      if(mode==='readwrite')assert.equal(options.durability,'strict')
      const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort())},objectStore(name){return {
        get(id){
          if(name==='timelines')timelineReads++
          const request={}
          queueMicrotask(()=>{
            request.result=structuredClone(stores[name].get(id))
            request.onsuccess()
            if(mode==='readwrite'&&!aborted){for(const [store,row] of staged)stores[store].set(row.id,row);tx.oncomplete()}
          })
          return request
        },
        put(row){staged.push([name,structuredClone(row)])}
      }}}
      return tx
    }}
    request.onsuccess()
  })
  return request
}}
let messages=[],cloneMs=0,marks={}
globalThis.self={postMessage(data){
  const before=performance.now();messages.push(structuredClone(data));cloneMs+=performance.now()-before;
  if(data.saving)marks.saving=performance.now();
  if(data.committed)marks.committed=performance.now();
}}
const requests=[];const delay=Number(process.env.BENCH_RTT??0);
let bulkMode=process.argv.includes('--individual')?'missing':'enabled';
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1];assert(path&&!path.includes('..'),url)
  const before=performance.now();if(delay)await new Promise(r=>setTimeout(r,delay));
  const bulk=/^([^/]+)\/bulk\/(2026-01-01|2026-07-01)\/(core|slices)\.json$/.exec(path)
  if(bulk&&bulkMode!=='enabled'){requests.push({path,bytes:0,elapsed:performance.now()-before});return bulkMode==='missing'?new Response('',{status:404}):new Response(JSON.stringify({start:'invalid',kind:bulk[3],entries:{}}),{headers:{'Content-Type':'application/json'}})}
  const data=bulk?Buffer.from(clubBulkData('club-data/'+bulk[1],bulk[2],bulk[3])):await readFile('club-data/'+path.replace(/catalogue\/(\d{4}-\d{2}-\d{2})\.json$/,'$1/index.json'));
  requests.push({path,bytes:data.length,elapsed:performance.now()-before});
  return new Response(data,{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const saves=await load('club/saves')
  const {ClubDatabase,generatedEntries}=await load('club/database')
  const {hasFormat}=await load('club/bridge')
  const {isFeederOnly}=await load('engine/club/domesticExpansion')
  const {calendarView}=await load('club/calendarView')
  const {restoreCombinedTransfer}=await load('club/combinedTransfer')
  const {createHash}=await import('node:crypto')
  const start=process.argv.slice(2).find(a=>!a.startsWith('--'))??'2026-07-01', db=new ClubDatabase();
  const settings=process.argv.includes('--all')?Object.fromEntries([...(await db.index(start)).competitions,...generatedEntries(start,true)].filter(e=>hasFormat(e.competition,start)).map(e=>[e.competition,isFeederOnly(e.competition)?'database-only':'background'])):Object.fromEntries(['ENG.1','ESP.1','ITA.1','FRA.1','GER.1','POR.1','NED.1','BEL.1','SCO.1','AUT.1','SUI.1','CZE.1','POL.1','NOR.1','SWE.1'].map(c=>[c,'background']))
  const openingDate=process.argv.find(a=>a.startsWith('--opening-date='))?.split('=')[1]??start;
  const stages=[];let last=performance.now(),cursor=requests.length;
  const mark=(name)=>{const now=performance.now(),batch=requests.slice(cursor);stages.push({name,ms:Math.round(now-last),requests:batch.length,bytes:batch.reduce((n,r)=>n+r.bytes,0)});last=now;cursor=requests.length;};
  const packs=await db.load(start,settings,undefined,true);mark('load')
  const initial=saves.create('Startup bench',start,packs,settings,19,openingDate!==start?saves.currentEloPolicy:'half-year-v9',undefined,undefined,false,true);mark('create')
  const {timeline,reserve,realRosters}=await saves.prepareSimulation(initial,db,true);mark('prepare')
  await load('club/combined.worker');mark('worker module');
  const request=structuredClone({kind:'create',timeline,action:{type:'beginCombined',date:openingDate,reserve,realRosters}});mark('request clone');
  const now=performance.now();await self.onmessage({data:request});assert(!messages.some(m=>m.error),JSON.stringify(messages.find(m=>m.error)));
  const terminal=messages.find(m=>m.timeline);const result=terminal.timeline;
  restoreCombinedTransfer(result,messages.flatMap(m=>m.editions??[]),terminal.editionCount,terminal.reuse);
  const stored=[...stores.timelines.values()][0];assert.deepEqual(result.snapshot,stored.snapshot);
  if(openingDate!==start){
    assert.equal(stored.date,openingDate);assert.equal(stored.combinedStart,openingDate);assert.equal(stored.revision,1);
    assert.equal(stored.eloPolicy,saves.currentEloPolicy);assert.equal(stored.schedulePolicy,'published-2027-v3');
    saves.validate(stored);
    for(const edition of stored.snapshot.simulation.state.editions){
      assert.equal(new Set(edition.fixtures.map(f=>f.id)).size,edition.fixtures.length,edition.competition+'/'+edition.season);
      assert(edition.fixtures.every(f=>f.date<openingDate||!f.score),'Future result '+edition.competition);
    }
    assert(messages.some(m=>m.committed),'Missing combined save receipt');
    console.log('PASS full V13 dated combined startup and committed snapshot',openingDate);
  }
  const {saved,id,...stable}=stored;const hash=createHash('sha256').update(JSON.stringify(stable)).digest('hex');
  console.log(JSON.stringify({start,openingDate,selected:Object.keys(settings).length,packs:packs.length,editions:result.snapshot.simulation.state.editions.length,delay,stages,workerCompute:Math.round(marks.saving-now),save:Math.round(marks.committed-marks.saving),transfer:Math.round(performance.now()-marks.committed),hash,peakRSS:process.resourceUsage().maxRSS/1024}));
  if(process.argv.includes('--verify')){
    assert(process.argv.includes('--all'),'Use --all to exercise wide startup');
    const bulkRequests=requests.filter(r=>r.path.includes('/bulk/'));
    assert.equal(bulkRequests.length,2,'Wide load uses exactly one core and one roster aggregate');
    assert.deepEqual(result.calendar,undefined); // Worker calendar is streamed separately.
    const calendar={names:messages.find(m=>m.names).names,nationFlags:messages.find(m=>m.names).nationFlags,editions:messages.flatMap(m=>m.competition?[m.competition]:[])};
    assert.deepEqual(calendar,calendarView(stored.national));saves.validate(stored);
    const fingerprint=(v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
    // A cached server missing the optional new asset still reads the original
    // files and produces the same packs, selection, reserves and named players.
    bulkMode='missing';const fallback=new ClubDatabase();
    const individual=await fallback.load(start,settings,undefined,true);assert.equal(fingerprint(individual),fingerprint(packs));
    const prepared=await saves.prepareSimulation({...initial,snapshot:{...initial.snapshot,packs:individual}},fallback,true);
    assert.equal(fingerprint(prepared),fingerprint({timeline,reserve,realRosters}));fallback.close();
    // Bad aggregate content must fail rather than silently accepting it.
    bulkMode='malformed';await assert.rejects(db.load(start,settings),/Invalid bulk club data/);
    const published=[...(await db.index(start)).competitions].filter(e=>e.tier).map(e=>e.competition);assert(published.length>=48);
    await assert.rejects(db.realRosters(start,undefined,published),/Invalid bulk club data/);
    // Small selections never download the aggregate, even if it is malformed.
    const cursor=requests.length;await db.load(start,{'ENG.1':'background'});await db.realRosters(start,undefined,['ENG.1']);
    assert(!requests.slice(cursor).some(r=>r.path.includes('/bulk/')));
    console.log('PASS wide startup, canonical per-file fallback, exact save/calendar and roster parity, malformed bulk rejection, small-selection lazy load');
  }
  db.close()
}finally{delete globalThis.self;delete globalThis.indexedDB;await server.close()}
