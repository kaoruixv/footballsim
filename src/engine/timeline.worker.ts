import {handleSeason,type SeasonRequest} from './advance.worker';
import type {TimelineState, Tournament} from '../types';
import {encodeTimeline, simulateTimeline, type Task, type Reply} from './timelineTasks';

let last:TimelineState|undefined;
function run(task:Task):Reply {
  if(task.kind==='encode'){
    const state=task.state??last;
    if(!state) throw new Error('Save snapshot unavailable.');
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
  return {kind:'simulated',unchanged:last===state,
    outcome:{...outcome,state:{...last,tournaments:added}}};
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
    self.postMessage(run(data));
  }
  catch(error){
    staged=[];
    last=undefined;
    self.postMessage({kind:'error',message:error instanceof Error?error.message:String(error)});
  }
};
