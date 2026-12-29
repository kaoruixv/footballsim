import {progressReporter} from './timelineProgress';
import {change,commit,resume,type Timeline} from './saves';
import {projectionReply} from './projectionJob';
import {fixtureUpdate,matchAction} from './fixtureSession';

import {combinedTransfer,shareMatchEditions} from './combinedTransfer';

type Projection={forget:true}|{id:string}|{timeline:Timeline;action:Parameters<typeof change>[1]}|
  {base:Pick<Timeline,'id'|'saved'|'revision'>;action:Parameters<typeof change>[1]};
let previous:Timeline|undefined;

self.onmessage=async({data}:MessageEvent<Projection>)=>{
  const report=progressReporter(progress=>self.postMessage({progress}));
  try {
    if('forget' in data){previous=undefined;return;}
    // Read directly in the worker so the UI never holds an unverified copy.
    if('id' in data){
      report({label:'Reading and validating save'});
      const timeline=await resume(data.id);
      if(timeline.national){
        const {validateTimeline}=await import('../save/validate');
        validateTimeline(timeline.national.world);
      }
      previous=timeline;
      self.postMessage({timeline});
      return;
    }
    report({label:"Simulating club fixtures"});
    // Match mutations are committed in the worker, so IndexedDB copying
    // and strict persistence no longer block the UI thread. Other commands
    // retain their existing caller-side commit protocol.
    const mutation=matchAction(data.action)&&('base' in data||!!data.timeline.snapshot.simulation);
    let source:Timeline;
    if('base' in data){
      if(!previous||previous.id!==data.base.id)throw new Error('Missing club projection.');
      source={...previous,...data.base};
    }else source=data.timeline;
    let next=change(source,data.action,report);
    if(mutation){
      if('base' in data)next=shareMatchEditions(source,next);
      self.postMessage({saving:true});
      next=await commit(next);
      self.postMessage({committed:true});
    }
    previous=next;
    if('base' in data){
      const update=fixtureUpdate(source,next);
      if(update){self.postMessage({update});return;}
      if(mutation){
        const {view,editions,reuse}=combinedTransfer(next,source);
        self.postMessage({transfer:view,editions,reuse,editionCount:next.snapshot.simulation!.state.editions.length});
        return;
      }
    }
    report({label:"Transferring results"});
    self.postMessage({timeline:projectionReply(next,data.action)});
  } catch (error) {
    previous=undefined;
    self.postMessage({error:error instanceof Error?error.message:'Club simulation failed.'});
  }
};
