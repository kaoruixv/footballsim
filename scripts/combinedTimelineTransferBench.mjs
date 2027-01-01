// Run the actual worker handler without a listening port. The small storage
// double models cloned records, strict transaction completion and abort;
// browser QA still verifies real IndexedDB and playback.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const samples=Number(process.argv.find(arg=>arg.startsWith('--samples='))?.slice('--samples='.length)??(process.argv.includes('--all')?1:3))
assert(Number.isSafeInteger(samples)&&samples>0,'Expected a positive integer for --samples')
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
  const {createHash}=await import('node:crypto')
  const start=process.argv[2]??'2026-07-01', db=new ClubDatabase();
  const settings=process.argv.includes('--all')?Object.fromEntries([...(await db.index(start)).competitions,...generatedEntries(start,true)].filter(e=>hasFormat(e.competition,start)).map(e=>[e.competition,isFeederOnly(e.competition)?'database-only':'background'])):Object.fromEntries(['ENG.1','ESP.1','ITA.1','FRA.1','GER.1','POR.1','NED.1','BEL.1','SCO.1','AUT.1','SUI.1','CZE.1','POL.1','NOR.1','SWE.1'].map(c=>[c,'background']))
  const initial=saves.create('Transfer bench',start,await db.load(start,settings,undefined,true),settings,19,'half-year-v9',undefined,undefined,false,true)
  const {timeline,reserve,realRosters}=await saves.prepareSimulation(initial,db,true)
  const seed=await saves.commit(changeCombined(timeline,{type:'beginCombined',date:start,reserve,realRosters}))
  const initialRow=stores.timelines.get(seed.id), initialIndex=stores.list.get(seed.id)
  await load('club/combined.worker')
  const ask=async job=>{messages=[];cloneMs=0;marks={};await self.onmessage({data:structuredClone(job)});assert(!messages.some(m=>m.error),JSON.stringify(messages.find(m=>m.error)));return messages}
  function assemble(ms,base){
    const last=ms.find(m=>m.timeline)
    const result=last.timeline
    restoreCombinedTransfer(result,ms.flatMap(m=>m.editions??[]),last.editionCount,last.reuse,base)
    result.calendar=last.reuseCalendar?base.calendar:{names:ms.find(m=>m.names).names,nationFlags:ms.find(m=>m.names).nationFlags,editions:ms.flatMap(m=>m.competition?[m.competition]:[])}
    return result
  }
  let expected
  for(let i=0;i<samples;i++){
    stores.timelines.set(seed.id,structuredClone(initialRow));stores.list.set(seed.id,structuredClone(initialIndex));
    const base=assemble(await ask({kind:'open',id:seed.id}));
    global.gc?.()
    const before=performance.now()
    const reply=await ask({kind:'change',id:seed.id,revision:seed.revision,action:{type:'advance',through:start},...(process.argv.includes('--reuse')?{reuseOrigin:true,reuseCalendar:true}:{})})
    const after=performance.now(), clone=cloneMs, transfer=after-marks.committed, save=marks.committed-marks.saving
    const bytes=reply.reduce((n,m)=>n+Buffer.byteLength(JSON.stringify(m)),0)
    const terminal=reply.find(m=>m.timeline)
    if(process.argv.includes('--reuse')){
      assert(terminal.reuse?.packs&&terminal.reuse.enginePacks)
      if(start==='2026-01-01')assert(terminal.reuseCalendar&&terminal.reuse.editions?.length)
    }else assert(!terminal.reuse&&!terminal.reuseCalendar)
    const restored=assemble(reply,base)
    const {national,...stored}=stores.timelines.get(seed.id)
    assert.equal(JSON.stringify(restored.snapshot),JSON.stringify(stored.snapshot))
    assert.equal(JSON.stringify(restored.calendar),JSON.stringify(calendarView(national)))
    const {saved,id,...stable}=stored
    const hash=createHash('sha256').update(JSON.stringify(stable)).update(JSON.stringify(national)).digest('hex')
    if(expected)assert.equal(hash,expected);expected=hash
    console.log(JSON.stringify({start,sample:i,selected:Object.keys(settings).length,packs:seed.snapshot.packs.length,editions:restored.snapshot.simulation.state.editions.length,elapsed:after-before,compute:marks.saving-before,save,transfer,clone,bytes,hash,peakRSS:process.resourceUsage().maxRSS/1024}))
  }
  db.close()
}finally{delete globalThis.self;delete globalThis.indexedDB;await server.close()}
