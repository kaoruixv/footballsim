import type {TimelineState} from '../types';
import {advanceSeason} from './calendarAdvance';

let timeline:TimelineState;
// This worker owns its random stream. Restarting an uncommitted season
// consumes the same sequence without changing the interactive simulator.
export type SeasonRequest={initial:TimelineState}|{edition:string}|{advance:true};
export function handleSeason(data:SeasonRequest){
  try {
    if('initial' in data){
      timeline=data.initial;
      return;
    }
    if('edition' in data){timeline.tournaments.push(JSON.parse(data.edition));return}
    const before=timeline.tournaments.length;
    let lastUpdate=0;
    timeline=advanceSeason(timeline,(activity,played)=>{
      const now=performance.now();
      if(played && now-lastUpdate<150) return;
      lastUpdate=now;
      self.postMessage({progress:{activity,played}});
    });
    const {tournaments,...body}=timeline;
    self.postMessage({body,added:tournaments.slice(before).map(t=>JSON.stringify(t))});
  }catch(e){self.postMessage({error:String(e)})}
};
