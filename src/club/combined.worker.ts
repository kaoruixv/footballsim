import {changeCombined, type CombinedAction} from './combinedSaves';
import type {Timeline} from './saves';

self.onmessage=({data}:MessageEvent<{timeline:Timeline;action:CombinedAction}>)=>{
  try {
    self.postMessage({timeline:changeCombined(data.timeline,data.action)});
  } catch(error) {
    self.postMessage({error:error instanceof Error?error.message:'Shared calendar simulation failed.'});
  }
};
