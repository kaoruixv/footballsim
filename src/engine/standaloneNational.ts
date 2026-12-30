import {selectEdition} from './calendarSelection';
import type {SimSettings,TimelineState} from '../types';
import {advanceCombinedNational,startCombinedNational,activeNationalFixtures} from './combinedNational';
import {day} from './dateMath';
import {nationalFixtureDate} from './nationalFixtureDates';
import {isCalendarDate,isNationalStartDate,lastNationalDate} from './nationalCalendarDate';

// Standalone dated games use exactly the same national archive replay and
// daily cursor as the combined mode; annual histories remain unchanged.
export function startDatedNational(date:string,settings?:SimSettings,seed=crypto.getRandomValues(new Uint32Array(1))[0]):TimelineState{
  if(!isNationalStartDate(date))throw new Error('Unsupported national starting date.');
  const anchor=date>='2026-07-01'?'2026-07-01':'2026-01-01';
  const {world,calendarYear}=startCombinedNational(anchor,date,seed,settings?.enableConcacafNationsLeague);
  return {...world,settings:settings?{...world.settings,...settings}:world.settings,
    scenarioName:`National calendar · ${date}`,nationalCalendar:{date,cutoff:date,calendarYear:calendarYear!}};
}
export function advanceDatedNational(world:TimelineState,to:string):TimelineState{
  const clock=world.nationalCalendar;
  if(!clock||!isCalendarDate(to)||to<clock.date||to>lastNationalDate)throw new Error('Choose a valid forward national calendar date.');
  if(to===clock.date)return world;
  const next=advanceCombinedNational({world,calendarYear:clock.calendarYear,qualificationDrawPolicy:'seeded-v1',historicalCutoff:clock.cutoff},clock.date,to);
  const selected=world.activeTournament?selectEdition(next.world,world.activeTournament.id,true):next.world;
  return {...selected,nationalCalendar:{...clock,date:to,calendarYear:next.calendarYear!}};
}
// Stop before the next pending fixture. If today's fixture is already the
// next one, move one day to realise it. Projected fixtures remain simulation.
export function nextDatedNationalEvent(world:TimelineState):string|undefined{
  const clock=world.nationalCalendar;if(!clock||clock.date===lastNationalDate)return;
  const date=[...world.ongoingTournaments??[],...world.activeTournament?[world.activeTournament]:[]]
    .flatMap(t=>activeNationalFixtures(t).filter(m=>!m.played&&m.homeId&&m.awayId).map(m=>nationalFixtureDate(t,m)))
    .filter(d=>d>=clock.date&&d<=lastNationalDate).sort()[0];
  if(date)return date===clock.date?day(date,1):date;
  // No announced fixture in the open year; let the calendar open next year.
  const next=(world.currentYear+1)+'-01-01';
  return next<=lastNationalDate?next:undefined;
}
