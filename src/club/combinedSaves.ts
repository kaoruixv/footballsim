import {advanceCombinedNational, startCombinedNational} from '../engine/combinedNational';
import {day} from '../engine/club/calendar';
import {validateTimeline} from '../save/validate';
import {catalogueForDate, lastCombinedDate, type Club} from './contract';
import {check, validDate} from './database';
import {change, type Timeline} from './saves';

export type CombinedAction = Parameters<typeof change>[1] | {type:'beginCombined';date:string;reserve:Club[];realRosters?:import('../engine/club/realRosters').RealRosters};

export function changeCombined(t:Timeline,action:CombinedAction):Timeline {
  if(action.type==='beginCombined'){
    const {date,reserve,realRosters}=action;
    check(validDate(date) && date>=t.start && date<=lastCombinedDate && catalogueForDate(date)===t.start,
      'Choose a date supported by the club catalogue.');
    let ready=change(t,{type:'begin',reserve,realRosters,historicalCutoff:date});
    if(date>t.start)ready=change(ready,{type:'advance',through:day(date,-1)});
    const national=startCombinedNational(t.start,date,t.seed);
    validateTimeline(national.world);
    return {...ready,combinedStart:date,national};
  }
  check(t.national,'Shared calendar unavailable.');
  const next=change(t,action);
  if(next.date===t.date)return next;
  check(next.date<=lastCombinedDate,'Shared calendar is complete.');
  // Alpha.6 real-roster saves omitted the natural position policy.
  // Other existing/new saves retain the established national default.
  const options=t.snapshot.simulation?.state.options;
  const naturalOnly=options?.realRosters===undefined||options.naturalPositions===true;
  return {...next,national:advanceCombinedNational(t.national,t.date,next.date,naturalOnly)};
}
