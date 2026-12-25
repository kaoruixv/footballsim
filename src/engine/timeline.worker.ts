import {packQualifiers,restoreQualifiers} from './qualificationTransfer';
import {handleSeason,type SeasonRequest} from './advance.worker';
import type {TimelineState, Tournament} from '../types';
import {encodeTimeline, simulateTimeline, type Task, type Reply, type SaveData} from './timelineTasks';

let last:TimelineState|undefined;
// Overlap validation and encoding with rendering the fixture result. Only the
// very next request for this same snapshot and a fully saved archive can use it.
let pending:SaveData|undefined;
let expiry:ReturnType<typeof setTimeout>|undefined;
function run(task:Task):Reply {
  const prepared=pending;
  pending=undefined;
  clearTimeout(expiry);
  if(task.shared&&task.state)restoreQualifiers(task.state,last,task.shared);
  if(task.kind==='encode'){
    const state=task.state??last;
    if(!state) throw new Error('Save snapshot unavailable.');
    if(prepared&&!task.state&&task.keys.length===state.tournaments.length&&task.keys.every(k=>k!==null))
      return {kind:'encoded',save:prepared};
    return {kind:'encoded',save:encodeTimeline(state,task.keys)};
  }
  const {prefix,job}=task;
  const state=task.state??last;
  if(!state) throw new Error('Simulation snapshot unavailable.');
  if(task.state && prefix){
    if(!last || last.tournaments.length<prefix) throw new Error('Missing tournament history.');
    state.tournaments=last.tournaments.slice(0,prefix).concat(state.tournaments);
  }
  const outcome=simulateTimeline(state,job);
  last=outcome.state;
  // Commands can append completed editions. Leave all previously archived
  // objects in the page so the IndexedDB journal can reuse their keys.
  const added=last.tournaments.slice(state.tournaments.length);
  const packed=packQualifiers({...last,tournaments:added},state);
  return {kind:'simulated',unchanged:last===state,shared:packed.shared,
    outcome:{...outcome,state:packed.state}};
}

let staged:Tournament[]=[];
type Message = (Task & {staged?:number}) | {kind:'edition'; edition:Tournament};
self.onmessage=({data}:MessageEvent<Message|SeasonRequest>)=>{
  // Separate worker instances share a single cached script and historical data.
  if(!('kind' in data)) return handleSeason(data);
  if(data.kind==='edition'){
    staged.push(data.edition);
    return;
  }
  try {
    if(staged.length!==(data.staged??0)) throw new Error('Incomplete tournament transfer.');
    if(data.staged && data.state){
      if(data.kind==='simulate') data.state.tournaments=staged;
      else {
        const headers=data.state.tournaments;
        let old=0, fresh=0;
        data.state.tournaments=data.keys.map(key=>key===null?staged[fresh++]:headers[old++]);
        if(old!==headers.length || fresh!==staged.length) throw new Error('Invalid archive transfer.');
      }
    }
    staged=[];
    const reply=run(data);
    self.postMessage(reply);
    if(data.kind==='simulate'&&data.job.kind==='fixtures'&&last?.activeTournament?.qualificationZones
        &&reply.kind==='simulated'&&!reply.unchanged&&!reply.outcome.state.tournaments.length){
      try{
        pending=encodeTimeline(last,last.tournaments.map(()=>'known'));
        expiry=setTimeout(()=>{pending=undefined},2000);
      }catch{
        // Defer validation errors to the actual save request and its retry UI.
        pending=undefined;
      }
    }
  }
  catch(error){
    staged=[];
    last=undefined;
    self.postMessage({kind:'error',message:error instanceof Error?error.message:String(error)});
  }
};
