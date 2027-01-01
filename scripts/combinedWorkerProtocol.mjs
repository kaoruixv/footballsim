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
let messages=[]
globalThis.self={postMessage(data){messages.push(structuredClone(data))}}
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1];assert(path&&!path.includes('..'),url)
  return new Response(await readFile('club-data/'+path),{headers:{'Content-Type':'application/json'}})
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const saves=await load('club/saves')
  const {ClubDatabase}=await load('club/database')
  const {changeCombined}=await load('club/combinedSaves')
  const {nationalArchiveRequest,applyNationalReceipt}=await load('club/nationalUpdate')
  const {restoreReports}=await load('engine/archiveStats')
  const {runCommand}=await load('engine/simulationContext')
  const {calendarView}=await load('club/calendarView')
  const {combinedTransfer,restoreCombinedTransfer,shareMatchEditions}=await load('club/combinedTransfer')
  const {simulateTimeline}=await load('engine/timelineTasks')
  const db=new ClubDatabase(),start='2026-07-01',settings={'ENG.1':'background'}
  const initial=saves.create('Worker protocol',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v8')
  const prepared=await saves.prepareSimulation(initial,db,true)
  const begun=changeCombined(prepared.timeline,{type:'beginCombined',date:start,reserve:prepared.reserve,realRosters:prepared.realRosters})
  const phases=[]
  const seed=await saves.commit(changeCombined(begun,{type:'advance',through:'2026-12-31'},p=>phases.push(p)))
  assert(phases.some(p=>p.unit==='fixtures'&&p.completed>0&&p.completed===p.total))
  assert(phases.some(p=>p.unit==='seasons'&&p.completed===p.total))
  assert(phases.some(p=>p.unit==='days'&&p.date==='2027-01-01'&&p.completed===p.total))
  await load('club/combined.worker')
  async function ask(job){messages=[];await self.onmessage({data:structuredClone(job)});return messages}
  const opened=await ask({kind:'workshop',id:seed.id,revision:seed.revision})
  const terminal=opened.find(m=>m.timeline)
  assert(terminal)
  const national=opened.find(m=>m.national).national
  for(const m of opened){
    if(m.tournament){restoreReports(m.reports);national.world.tournaments.push(m.tournament)}
    if(m.ongoing)national.world.ongoingTournaments.push(m.ongoing)
  }
  const base={...terminal.timeline,national}
  base.snapshot.simulation.state.editions=opened.flatMap(m=>m.editions??[])
  assert.equal(base.snapshot.simulation.state.editions.length,terminal.editionCount)
  assert(opened.some(m=>m.progress?.total&&m.progress.completed===m.progress.total))
  const reads=timelineReads
  const snapshot=JSON.stringify(base.snapshot)
  let current=base
  for(let i=0;i<2;i++){
    let world
    if(i===0){
      const ready=calendarView(current.national).editions.flatMap(e=>e.dates.filter(d=>d.scheduled&&!d.match.played).map(d=>({edition:e.id,...d}))).find(d=>d.date>=current.date)
      assert(ready)
      const initial=current.national.world,selected=initial.ongoingTournaments.find(e=>e.id===ready.edition)
      assert(selected)
      const outcome=simulateTimeline({...initial,activeTournament:selected,ongoingTournaments:initial.ongoingTournaments.filter(e=>e.id!==selected.id)},
        {kind:'fixtures',command:{mode:'instant',id:ready.match.id},sharedCalendar:{cutoff:current.national.historicalCutoff}})
      assert(outcome.playedCount>0)
      world=outcome.state
    }else world=runCommand(current.national.world,w=>({...w,scenarioName:w.scenarioName+' edit'}))
    const payload=nationalArchiveRequest(current.national.world,world)
    assert(payload.archivePrefix>0)
    const response=await ask({kind:'nationalChange',id:current.id,revision:current.revision,ackOnly:true,...payload})
    assert.equal(response.filter(m=>m.nationalSaved).length,1)
    assert(!response.some(m=>m.timeline||m.national||m.tournament||m.editions||m.error))
    assert(response.findIndex(m=>m.committed)<response.findIndex(m=>m.nationalSaved))
    current=applyNationalReceipt(current,world,response.find(m=>m.nationalSaved).nationalSaved)
    assert.equal(JSON.stringify(stores.timelines.get(current.id).national.world),JSON.stringify(current.national.world))
    assert.equal(JSON.stringify(current.snapshot),snapshot)
  }
  assert.equal(timelineReads,reads,'Warm national changes must not reload the full save')
  // A missing worker base must restore the omitted prefix from the identical
  // committed revision (no blind retry or replay of the simulated command).
  await ask({kind:'open',id:'nonexistent'});
  const afterEviction=runCommand(current.national.world,w=>({...w,scenarioName:w.scenarioName+' recovered'}));
  const evictedPayload=nationalArchiveRequest(current.national.world,afterEviction);
  assert(evictedPayload.archivePrefix>0);
  const beforeRecovery=timelineReads;
  const recovered=await ask({kind:'nationalChange',id:current.id,revision:current.revision,ackOnly:true,...evictedPayload});
  assert.equal(timelineReads-beforeRecovery,1);
  assert(recovered.some(m=>m.committed)&&recovered.some(m=>m.nationalSaved)&&!recovered.some(m=>m.error));
  current=applyNationalReceipt(current,afterEviction,recovered.find(m=>m.nationalSaved).nationalSaved);
  assert.equal(JSON.stringify(stores.timelines.get(current.id).national.world),JSON.stringify(current.national.world));
  assert.equal(JSON.stringify(current.snapshot),snapshot);
  console.log('PASS · evicted national worker base recovered from exact revision');
  // Compare the actual same worker handler's cold versus preceding-commit
  // national advance, restaging the exact same authoritative database.
  const initialRow=structuredClone(stores.timelines.get(current.id)),initialIndex=structuredClone(stores.list.get(current.id));
  const timings={cold:[],warm:[]};let expected;
  for(let sample=0;sample<3;sample++)for(const mode of sample%2?['warm','cold']:['cold','warm']){
    stores.timelines.set(current.id,structuredClone(initialRow));stores.list.set(current.id,structuredClone(initialIndex));
    if(mode==='warm')await ask({kind:'workshop',id:current.id,revision:current.revision});
    else await ask({kind:'open',id:'nonexistent'}); // clears retained worker base without changing storage
    const before=timelineReads,started=performance.now();
    const advanced=await ask({kind:'nationalAdvance',id:current.id,revision:current.revision,through:'2027-01-08'});
    timings[mode].push(performance.now()-started);
    assert(advanced.some(m=>m.committed)&&advanced.some(m=>m.timeline)&&!advanced.some(m=>m.error));
    assert.equal(timelineReads-before,mode==='cold'?1:0);
    const {saved,...row}=stores.timelines.get(current.id);
    const hash=JSON.stringify(row);if(expected)assert.equal(hash,expected);else expected=hash;
  }
  console.log('National advance worker model (ms, median of three)',Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,Math.round(v.sort((a,b)=>a-b)[1]*10)/10])));
  // Compare a reconstructed warm club/calendar reply with a full cold read.
  stores.timelines.set(current.id,structuredClone(initialRow));stores.list.set(current.id,structuredClone(initialIndex));
  function assembleCalendar(batch,prior){
    const final=batch.find(m=>m.timeline);
    assert(final);
    const result=restoreCombinedTransfer(final.timeline,batch.flatMap(m=>m.editions??[]),final.editionCount,final.reuse,prior);
    result.calendar=final.reuseCalendar?prior.calendar:{names:batch.find(m=>m.names).names,nationFlags:batch.find(m=>m.names).nationFlags,editions:batch.flatMap(m=>m.competition?[m.competition]:[])};
    assert.equal(result.calendar.editions.length,final.competitionCount);
    return result;
  }
  const oldView=assembleCalendar(await ask({kind:'open',id:current.id}));
  // Isolate sparse transfer from the scheduler so this also exercises a
  // matchday on which two rows change, even if the opening day has no games.
  {
    const state=oldView.snapshot.simulation.state
    const index=state.editions.findIndex(e=>e.fixtures.length>=3)
    assert(index>=0&&state.ratingHistory)
    const old=state.editions[index]
    const fixtures=old.fixtures.map((f,i)=>i===0||i===2?{...f,originalDate:f.date}:f)
    // A replay of a correction can reconstruct equal editions alongside a
    // partially updated one. Only the equal editions can be shared whole.
    const editions=structuredClone(state.editions).with(index,{...old,fixtures})
    const simulation={...oldView.snapshot.simulation,state:{...state,edits:{...state.edits},editions}}
    const next={...oldView,revision:oldView.revision+1,snapshot:{...oldView.snapshot,simulation}}
    const replay=shareMatchEditions(oldView,next)
    const delta=combinedTransfer(replay,oldView)
    assert.equal(delta.editions.length,1)
    assert.deepEqual(delta.reuse.fixtureChanges,[[index,[0,2]]])
    assert(delta.reuse.ratingHistory&&!delta.view.snapshot.simulation.state.ratingHistory)
    assert.equal(delta.editions[0].fixtures.length,2)
    const restore=(changes=delta.reuse.fixtureChanges)=>restoreCombinedTransfer(structuredClone(delta.view),
      structuredClone(delta.editions),editions.length,{...delta.reuse,fixtureChanges:changes},oldView)
    const restored=restore().snapshot.simulation.state
    assert.deepEqual(restored,simulation.state)
    assert.equal(restored.editions[index].fixtures[1],old.fixtures[1])
    assert.equal(restored.ratingHistory,state.ratingHistory)
    for(const invalid of [[0],[0,0],[2,0],[0,fixtures.length],[-1,2]])
      assert.throws(()=>restore([[index,invalid]]),/Invalid shared fixture/)
    assert.throws(()=>restore([[index,[0,2]],[index,[0,2]]]),/Invalid shared fixture/)
    console.log('PASS · sparse combined fixture transfer and invalid index rejection')
  }
  const warm=await ask({kind:'change',id:current.id,revision:current.revision,action:{type:'advance',through:current.date},reuseOrigin:true,reuseCalendar:true});
  const reply=warm.find(m=>m.timeline);
  assert(reply?.reuse?.packs&&reply.reuse.enginePacks,'Warm advance must omit unchanged source packs');
  const chunks=warm.flatMap(m=>m.editions??[]);
  assert.throws(()=>restoreCombinedTransfer(structuredClone(reply.timeline),chunks,reply.editionCount,reply.reuse,{...oldView,revision:oldView.revision+1}),/Invalid combined simulation base/);
  assert.throws(()=>restoreCombinedTransfer(structuredClone(reply.timeline),chunks,reply.editionCount+1,reply.reuse,oldView),/Invalid shared edition count/);
  const updated=assembleCalendar(warm,oldView);
  const reopened=assembleCalendar(await ask({kind:'open',id:current.id}));
  assert.deepEqual(updated,reopened);
  assert.equal(updated.snapshot.packs,oldView.snapshot.packs);
  assert.equal(updated.snapshot.simulation.state.packs,oldView.snapshot.simulation.state.packs);
  console.log('PASS · exact reconstructed warm calendar reply and stale/invalid delta rejection');

  stores.timelines.set(current.id,initialRow);stores.list.set(current.id,initialIndex);
  await ask({kind:'workshop',id:current.id,revision:current.revision});
  // Another tab wins the atomic revision check. No acknowledgement or write
  // may occur for a stale warm base even when its omitted archive is valid.
  stores.list.get(current.id).revision++
  const stored=stores.timelines.get(current.id)
  const stale=await ask({kind:'nationalChange',id:current.id,revision:current.revision,ackOnly:true,...nationalArchiveRequest(current.national.world,current.national.world)})
  assert(stale.some(m=>m.error?.includes('changed in another tab')))
  assert(!stale.some(m=>m.committed||m.nationalSaved))
  assert.equal(stores.timelines.get(current.id),stored)
  console.log('PASS · real combined worker handler, streaming counts, warm archive prefix, two strict commit receipts, stale revision rejection')
}finally{delete globalThis.self;delete globalThis.indexedDB;await server.close()}
