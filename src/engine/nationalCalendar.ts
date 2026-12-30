import type {TimelineState} from '../types';
import {advanceCombinedNational} from './combinedNational';
import {advanceDatedNational} from './standaloneNational';
import {isCalendarDate,lastNationalDate} from './nationalCalendarDate';

export function nationalDate(state:TimelineState){
  return state.nationalCalendar?.date??state.nationalDate??state.currentYear+'-01-01';
}

export function validNationalDate(date:string){
  return isCalendarDate(date)&&date>='1904-01-01'&&date<=lastNationalDate;
}

// The first request can draw the year's schedule without playing a day.
// Retain the selected competition across a transaction unless it finished.
export function advanceNationalCalendar(input:TimelineState,to:string):TimelineState{
  // Flexible starts already own a cursor and a protected historical cutoff.
  if(input.nationalCalendar)return advanceDatedNational(input,to);
  const from=nationalDate(input);
  if(!validNationalDate(to)||to<from)throw new Error('Choose a valid date on or after today.');
  if(input.nationalDate===to)return input;
  const {world}=advanceCombinedNational({
    world:{...input,nationalDate:from},qualificationDrawPolicy:'seeded-v1',
    calendarYear:input.nationalDate?input.currentYear:undefined
  },from,to);
  const selected=world.ongoingTournaments?.find(t=>t.id===input.activeTournament?.id);
  return {...world,nationalDate:to,activeTournament:selected??null,
    ongoingTournaments:selected?world.ongoingTournaments?.filter(t=>t!==selected):world.ongoingTournaments};
}
