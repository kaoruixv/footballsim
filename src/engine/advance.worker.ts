import type {TimelineState} from '../types';
import {setActiveCustomStadiums} from '../data/stadiums';
import {setActiveTiebreakerOverride} from './simulator';
import {setActivePlayerRatingOffsets} from './squads';
import {advanceSeason} from './calendarAdvance';

let timeline:TimelineState;
// This worker owns its random stream. Restarting an uncommitted season
// consumes the same sequence without changing the interactive simulator.
self.onmessage=({data})=>{
  try {
    if(data.initial){
      timeline=data.initial;
      setActiveCustomStadiums(timeline.customStadiums??[]);
      setActiveTiebreakerOverride(timeline.settings.tiebreakerOverride??'ERA_AUTO');
      setActivePlayerRatingOffsets(timeline.playerRatingOffsets??{});
      return;
    }
    if(data.edition){timeline.tournaments.push(JSON.parse(data.edition));return}
    const before=timeline.tournaments.length;
    let value=timeline.forward!.seed ^ Math.imul(timeline.currentYear,2654435761);
    Math.random=()=>{
      value=(Math.imul(value,1664525)+1013904223)>>>0;
      return value/4294967296;
    };
    timeline=advanceSeason(timeline);
    const {tournaments,...body}=timeline;
    self.postMessage({body,added:tournaments.slice(before).map(t=>JSON.stringify(t))});
  }catch(e){self.postMessage({error:String(e)})}
};
