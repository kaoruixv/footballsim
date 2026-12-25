import {advanceCombinedNational, startCombinedNational, nationalFixtureDate} from '../engine/combinedNational';
import {day} from '../engine/club/calendar';
import {validateTimeline} from '../save/validate';
import {catalogueForDate, lastCombinedDate, type Club} from './contract';
import {check, validDate} from './database';
import {change, type Timeline} from './saves';
import type {TimelineState} from '../types';
import {getAllTournamentMatches} from '../engine/simulator';
import {publishedPairing} from '../data/historical/combinedFixtureRecords';

// Manual national commands commit to the same revision as club commands.
export function changeNational(t:Timeline,world:TimelineState):Timeline {
  check(t.national,'Shared calendar unavailable.');
  check(world.currentYear===Number(t.date.slice(0,4)),'Advance the shared calendar rather than changing the national year independently.');
  validateTimeline(world);
  const editions=(s:TimelineState)=>[...s.tournaments,...s.ongoingTournaments??[],...s.activeTournament?[s.activeTournament]:[]];
  const before=new Map(editions(t.national.world).map(e=>[e.id,e]));
  const cutoff=t.national.historicalCutoff;
  const after=new Set(editions(world).map(e=>e.id));
  for(const old of before.values())if(old.historicalIncomplete)check(after.has(old.id),'Incomplete historical editions must be preserved.');
  for(const e of editions(world)){
    const old=before.get(e.id);
    const previous=new Map(old?getAllTournamentMatches(old).map(m=>[m.id,m]):[]);
    if(old?.historicalIncomplete){
      check(JSON.stringify(e)===JSON.stringify(old),'This historical edition is incomplete; its unknown fixtures cannot be generated.');
    }
    if(cutoff&&e.type!=='CUSTOM')for(const m of getAllTournamentMatches(e)){
      if(nationalFixtureDate(e,m)>=cutoff||!m.homeId||!m.awayId)continue;
      const prior=previous.get(m.id);
      check(!m.played||prior?.played,'An unsourced pre-start national fixture cannot be simulated.');
      check(prior?.homeId===m.homeId&&prior?.awayId===m.awayId||publishedPairing(e,m),
        'An unsourced pre-start national fixture cannot be created.');
    }
  }
  return {...t,national:{...t.national,world}};
}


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
