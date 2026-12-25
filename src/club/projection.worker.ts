import {change,resume,type Timeline} from './saves';

self.onmessage=async({data}:MessageEvent<{id:string}|{timeline:Timeline;action:Parameters<typeof change>[1]}>)=>{
  try {
    // Read directly in the worker so the UI never holds an unverified copy.
    if('id' in data){
      const timeline=await resume(data.id);
      if(timeline.national){
        const {validateTimeline}=await import('../save/validate');
        validateTimeline(timeline.national.world);
      }
      self.postMessage({timeline});
      return;
    }
    self.postMessage({timeline:change(data.timeline,data.action)});
  } catch (error) {
    self.postMessage({error:error instanceof Error?error.message:'Club simulation failed.'});
  }
};
