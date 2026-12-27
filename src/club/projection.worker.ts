import {progressReporter} from './timelineProgress';
import {change,resume,type Timeline} from './saves';
import {projectionReply} from './projectionJob';
import {fixtureUpdate} from './fixtureSession';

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
    // Only the caller knows the saved timestamp and revision after its commit.
    if('base' in data){
      if(!previous||previous.id!==data.base.id)throw new Error('Missing club projection.');
      const source={...previous,...data.base};
      previous=change(source,data.action,report);
      const update=fixtureUpdate(source,previous);
      if(update){self.postMessage({update});return;}
    }else previous=change(data.timeline,data.action,report);
    report({label:"Transferring results"});
    self.postMessage({timeline:projectionReply(previous,data.action)});
  } catch (error) {
    self.postMessage({error:error instanceof Error?error.message:'Club simulation failed.'});
  }
};
