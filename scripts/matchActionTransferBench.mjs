// Run the actual worker handler without a listening port. The small storage
// double models cloned records, strict transaction completion and abort;
// browser QA still verifies real IndexedDB and playback.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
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
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1];assert(path&&!path.includes('..'),url)
  return new Response(await readFile('club-data/'+path.replace(/catalogue\/(\d{4}-\d{2}-\d{2})\.json$/,'$1/index.json')),{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const saves=await load('club/saves')
  const {ClubDatabase,generatedEntries}=await load('club/database')
  const {hasFormat}=await load('club/bridge')
  const {isFeederOnly}=await load('engine/club/domesticExpansion')
  const {changeCombined}=await load('club/combinedSaves')
  const {calendarView}=await load('club/calendarView')
  const {restoreCombinedTransfer}=await load('club/combinedTransfer')
  const {applyFixtureUpdate}=await load('club/fixtureSession')
  const verify=process.argv.includes('--verify')
  const {createHash}=await import('node:crypto')
  const start=process.argv.slice(2).find(a=>!a.startsWith('--'))??'2026-07-01', db=new ClubDatabase();
  const settings=process.argv.includes('--all')?Object.fromEntries([...(await db.index(start)).competitions,...generatedEntries(start,true)].filter(e=>hasFormat(e.competition,start)).map(e=>[e.competition,isFeederOnly(e.competition)?'database-only':'background'])):Object.fromEntries(['ENG.1','ESP.1','ITA.1','FRA.1','GER.1','POR.1','NED.1','BEL.1','SCO.1','AUT.1','SUI.1','CZE.1','POL.1','NOR.1','SWE.1'].map(c=>[c,'background']))
  settings['ENG.1']='detailed';
  const initial=saves.create('Transfer bench',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v9',undefined,undefined,false,true)
  const {timeline,reserve,realRosters}=await saves.prepareSimulation(initial,db,true)
  const seed=await saves.commit(changeCombined(timeline,{type:'beginCombined',date:start,reserve,realRosters}))
  const initialRow=stores.timelines.get(seed.id), initialIndex=stores.list.get(seed.id)
  await load('club/combined.worker')
  const ask=async (job,allowError=false)=>{messages=[];cloneMs=0;marks={};await self.onmessage({data:structuredClone(job)});if(!allowError)assert(!messages.some(m=>m.error),JSON.stringify(messages.find(m=>m.error)));return messages}
  function assemble(ms,base){
    const last=ms.find(m=>m.timeline)
    const result=last.timeline
    restoreCombinedTransfer(result,ms.flatMap(m=>m.editions??[]),last.editionCount,last.reuse,base)
    result.calendar=last.reuseCalendar?base.calendar:{names:ms.find(m=>m.names).names,nationFlags:ms.find(m=>m.names).nationFlags,editions:ms.flatMap(m=>m.competition?[m.competition]:[])}
    return result
  }
  const actions=['simulate','edit','regenerate-score','regenerate']
  for(let i=0;i<(verify||process.argv.includes('--all')?1:3);i++){
    stores.timelines.set(seed.id,structuredClone(initialRow));stores.list.set(seed.id,structuredClone(initialIndex));
    let base=assemble(await ask({kind:'open',id:seed.id}));
    const edition=base.snapshot.simulation.state.editions.find(e=>e.competition==='ENG.1');
    const fixture=edition.fixtures.find(f=>!f.score&&f.counts&&!f.historicalUnknown);
    assert(fixture);
    for(const kind of actions){
      const f=base.snapshot.simulation.state.editions.find(e=>e.competition===edition.competition&&e.season===edition.season).fixtures.find(f=>f.id===fixture.id);
      const action={type:kind==='regenerate-score'?'regenerate':kind,competition:edition.competition,season:edition.season,match:f.id,...kind==='edit'?{score:{hg:f.score.hg+1,ag:f.score.ag}}:kind==='regenerate-score'?{score:f.score}:{}};
      global.gc?.();const before=performance.now(),reads=timelineReads;
      const reply=await ask({kind:'change',id:base.id,revision:base.revision,action,reuseOrigin:true,reuseCalendar:true});
      const after=performance.now();
      if(verify){assert.equal(timelineReads,reads,'Warm correction must not re-read/revalidate the timeline');assert.equal(reply.filter(m=>m.committed).length,1);}
      base=reply.some(m=>m.update)?applyFixtureUpdate(base,reply.find(m=>m.update).update):assemble(reply,base);
      const stored=stores.timelines.get(seed.id);
      assert.deepEqual(base.snapshot,stored.snapshot);
      if(verify){assert.equal(base.revision,stored.revision);assert.deepEqual(base.calendar,calendarView(stored.national));saves.validate(stored);}
      const hash=createHash('sha256').update(JSON.stringify(stored.snapshot)).digest('hex');
      console.log(JSON.stringify({kind,sample:i,elapsed:after-before,compute:marks.saving-before,save:marks.committed-marks.saving,transfer:after-marks.committed,clone:cloneMs,reads:timelineReads-reads,bytes:reply.reduce((n,m)=>n+Buffer.byteLength(JSON.stringify(m)),0),hash,peakRSS:process.resourceUsage().maxRSS/1024}));
    }
  }
  if(verify){
    // Exercise the standalone worker's new commit protocol on cold and warm
    // match commands. Compare every saved snapshot against direct engine
    // replay, and prove a stale transaction cannot replace the last result.
    const standalone=await saves.commit(saves.change({...timeline,id:crypto.randomUUID()},{type:'begin',reserve,realRosters}));
    await load('club/projection.worker');
    let base=standalone;
    const edition=base.snapshot.simulation.state.editions.find(e=>e.competition==='ENG.1');
    const fixture=edition.fixtures.find(f=>!f.score&&f.counts&&!f.historicalUnknown);
    for(const kind of actions){
      const f=base.snapshot.simulation.state.editions.find(e=>e.competition===edition.competition&&e.season===edition.season).fixtures.find(f=>f.id===fixture.id);
      const action={type:kind==='regenerate-score'?'regenerate':kind,competition:edition.competition,season:edition.season,match:f.id,...kind==='edit'?{score:{hg:f.score.hg+1,ag:f.score.ag}}:kind==='regenerate-score'?{score:f.score}:{}};
      const expected=saves.change(base,action);
      const {id,revision,saved}=base;
      const reply=await ask(kind==='simulate'?{timeline:base,action}:{base:{id,revision,saved},action});
      assert.equal(reply.filter(m=>m.saving).length,1);assert.equal(reply.filter(m=>m.committed).length,1);
      const terminal=reply.at(-1);
      const next=terminal.update?applyFixtureUpdate(base,terminal.update,true):terminal.transfer??terminal.timeline;
      if(terminal.transfer)restoreCombinedTransfer(next,terminal.editions,terminal.editionCount,terminal.reuse,base);
      assert.equal(next.revision,revision+1);assert.deepEqual(next.snapshot,expected.snapshot);
      assert.deepEqual(next.snapshot,stores.timelines.get(id).snapshot);
      assert.equal(stores.list.get(id).revision,next.revision);saves.validate(next);base=next;
    }
    // A caller-committed round can still alternate with worker-committed
    // match actions without duplicating a revision or losing the warm base.
    const {competitionProgress}=await load('engine/club/season');
    const current=base.snapshot.simulation.state.editions.find(e=>e.competition===edition.competition&&e.season===edition.season);
    const group=competitionProgress(current).rounds[0];assert(group);
    const round={type:'simulateRound',competition:edition.competition,season:edition.season,group};
    const expectedRound=saves.change(base,round);
    const roundReply=await ask({base:{id:base.id,revision:base.revision,saved:base.saved},action:round});
    assert(!roundReply.some(m=>m.committed));
    const last=roundReply.at(-1),roundResult=last.update?applyFixtureUpdate(base,last.update):last.timeline;
    assert.deepEqual(roundResult.snapshot,expectedRound.snapshot);
    base=await saves.commit(roundResult);
    const {id,revision,saved}=base;
    const prior=structuredClone(stores.timelines.get(id));
    stores.list.set(id,{...stores.list.get(id),revision:revision+1});
    const stale=await ask({base:{id,revision,saved},action:{type:'regenerate',competition:edition.competition,season:edition.season,match:fixture.id}},true);
    assert.match(stale.at(-1).error,/changed in another tab/);assert(!stale.some(m=>m.committed));
    assert.deepEqual(stores.timelines.get(id),prior);
    console.log('PASS warm combined and cold/warm standalone match commits, deterministic replay, stale revision rejection');
  }
  db.close()
}finally{delete globalThis.self;delete globalThis.indexedDB;await server.close()}
