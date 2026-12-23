import {change,type Timeline} from './saves';

self.onmessage=({data}:MessageEvent<{timeline:Timeline;action:Parameters<typeof change>[1]}>)=>{
  try {
    self.postMessage({timeline:change(data.timeline,data.action)});
  } catch (error) {
    self.postMessage({error:error instanceof Error?error.message:'Club simulation failed.'});
  }
};
