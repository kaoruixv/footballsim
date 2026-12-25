import {packQualifiers,restoreQualifiers} from './qualificationTransfer';
import type {TimelineState, Tournament} from '../types';
import {encodeTimeline, simulateTimeline, type Outcome, type Reply, type SaveData, type Simulation, type Task} from './timelineTasks';

let worker:Worker|undefined;
let previous:TimelineState|undefined;
let queue=Promise.resolve();
let idle:number|undefined;
let unavailable=false;

function release(){
  if(idle!==undefined)window.clearTimeout(idle);
  worker?.terminate();
  worker=previous=undefined;
}

// One outstanding request keeps the page and worker's last snapshot in sync,
// even when the next match is started before the previous autosave finishes.
function enqueue<T>(action:()=>Promise<T>){
  const task=queue.then(action);
  queue=task.then(()=>{},()=>{});
  return task;
}

function getWorker(){
  return worker??=new Worker(new URL('./timeline.worker.ts',import.meta.url),{type:'module'});
}

// Start loading in parallel with the hub, without delaying a new world's first save.
export function warmSimulation(){
  if(worker || unavailable || typeof Worker==='undefined') return;
  try{
    const active=getWorker();
    active.onerror=e=>{e.preventDefault(); release()};
    idle=window.setTimeout(release,120000);
  }catch{unavailable=true}
}

async function send(active:Worker,task:Task){
  if(task.state&&previous)task={...task,...packQualifiers(task.state,previous)};
  const archive=task.state?.tournaments;
  // After a reload, copying a multi-decade history in one postMessage can
  // freeze the page. Send new editions individually with a chance to paint.
  if(task.state && archive && archive.length>1 &&
    (task.kind==='simulate'||task.keys.filter(k=>k===null).length>1)){
    // Send all unchanged archive headers together. A long-running save may
    // have hundreds of these but only two new editions at a checkpoint.
    const headers:Tournament[]=[];
    let staged=0;
    for(const [index,edition] of archive.entries()){
      if(task.kind==='encode' && task.keys[index]!==null){
        headers.push(edition);
        continue;
      }
      if(worker!==active) return;
      active.postMessage({kind:'edition',edition});
      staged++;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(worker!==active) return;
    active.postMessage({...task,state:{...task.state,tournaments:headers},staged});
  }else active.postMessage(task);
}

async function request(task:Task):Promise<Reply|undefined>{
  if(unavailable || typeof Worker==='undefined') return;
  window.clearTimeout(idle);
  let timeout:number|undefined;
  try{
    const active=getWorker();
    return await new Promise<Reply>((resolve,reject)=>{
      // A stalled worker must never strand a save or the simulation dialog.
      // No request can write storage until its caller receives a reply.
      timeout=window.setTimeout(()=>reject(new Error('Worker timed out')),120000);
      active.onmessage=({data})=>resolve(data);
      active.onerror=e=>{e.preventDefault(); reject(e)};
      active.onmessageerror=reject;
      void send(active,task).catch(reject);
    });
  }catch{
    // Asset unavailable, unsupported worker, or failed structured clone.
    // The worker never writes storage, so retrying the original input is safe.
    release();
    unavailable=true;
  }finally{
    window.clearTimeout(timeout);
    if(worker){
      worker.onmessage=worker.onerror=worker.onmessageerror=null;
      idle=window.setTimeout(release,120000);
    }
  }
}

export function runSimulation(input:TimelineState,job:Simulation):Promise<Outcome>{
  return enqueue(async()=>{
    let prefix=0;
    while(previous && prefix<input.tournaments.length &&
      previous.tournaments[prefix]===input.tournaments[prefix]) prefix++;
    const reply=await request({kind:'simulate',job,prefix,
      state:input===previous?undefined:{...input,tournaments:input.tournaments.slice(prefix)}});
    if(!reply) return simulateTimeline(input,job);
    if(reply.kind!=='simulated'){
      release();
      throw new Error(reply.kind==='error'?reply.message:'Simulation interrupted.');
    }
    const {outcome}=reply;
    if(reply.shared)restoreQualifiers(outcome.state,input,reply.shared);
    const added=outcome.state.tournaments;
    previous=reply.unchanged?input:{...outcome.state,
      tournaments:added.length?input.tournaments.concat(added):input.tournaments};
    return {...outcome,state:previous};
  });
}

// A fast-forward worker owns the season until its checkpoint commits. Free
// the interactive worker's history only after any outstanding save finishes.
export function suspendSimulationWorker(){
  return enqueue(async()=>release());
}

// A season has already gone through encodeTimeline in the calendar worker.
// Match by snapshot identity and the exact missing journal entries. A retry,
// fork or switched timeline with different keys takes the normal save path.
const preparedSeasons=new WeakMap<TimelineState,SaveData>();
export function stageSeason(snapshot:TimelineState,save:SaveData){
  preparedSeasons.set(snapshot,save);
}

export function prepareSave(input:TimelineState,keys:(string|null)[]):Promise<SaveData>{
  return enqueue(async()=>{
    const season=preparedSeasons.get(input);
    if(season){
      preparedSeasons.delete(input);
      if(keys.length===input.tournaments.length&&keys.every((key,i)=>(key===null)===season.additions.has(i)))return season;
    }
    // A new, empty timeline should be durable before the engine worker
    // downloads. There are no match reports to validate or serialize yet.
    if(!input.activeTournament && !keys.length &&
       !input.ongoingTournaments?.length && !input.abandonedTournaments?.length){
      return encodeTimeline(input,keys);
    }
    // A simulation's snapshot already lives in the worker. For other updates
    // send only the identity fields of editions already in the journal.
    const state=input===previous?undefined:{...input,tournaments:input.tournaments.map((t,i)=>
      keys[i]===null?t:{id:t.id,name:t.name,year:t.year,type:t.type} as Tournament)};
    const reply=await request({kind:'encode',state,keys});
    if(!reply) return encodeTimeline(input,keys);
    if(reply.kind!=='encoded'){
      release();
      throw new Error(reply.kind==='error'?reply.message:'Save interrupted.');
    }
    return reply.save;
  });
}
