import {isRealised,nationalResultPhase} from '../engine/temporal';
import type {ReportProgress} from './timelineProgress';
import {advanceCombinedNational, startCombinedNational, nationalFixtureDate,activeNationalFixtures} from '../engine/combinedNational';
import {validateTimeline} from '../save/validate';
import {lastCombinedDate, type Club} from './contract';
import {check} from './database';
import {change, type Timeline} from './saves';
import type {TimelineState} from '../types';
import {canPlayLeg} from '../engine/fixtures';
import {runCommand,withWorld,withLegacyQualificationDraws} from '../engine/simulationContext';
import {recordEdition} from '../engine/timelineCommands';
import {getAllTournamentMatches,runFixtures,creditTitle} from '../engine/simulator';
import {publishedPairing,publishedFixtureDate} from '../data/historical/combinedFixtureRecords';

// Manual national commands commit to the same revision as club commands.
export function changeNational(t:Timeline,world:TimelineState):Timeline {
  check(t.national,'Shared calendar unavailable.');
  check(world.currentYear===Number(t.date.slice(0,4)),'Advance the shared calendar rather than changing the national year independently.');
  check(world.nationalDate===undefined&&world.nationalCalendar===undefined,'Unexpected standalone national clock.');
  validateTimeline(world);
  const editions=(s:TimelineState)=>[...s.tournaments,...s.ongoingTournaments??[],...s.activeTournament?[s.activeTournament]:[]];
  const before=new Map(editions(t.national.world).map(e=>[e.id,e]));
  const cutoff=t.national.historicalCutoff;
  const afterEditions=new Map(editions(world).map(e=>[e.id,e]));
  const after=new Set(afterEditions.keys());
  // A historical opening result is immutable in the shared save. It may
  // move between active/parked/archive views, but never be replayed or erased.
  if(cutoff)for(const old of before.values()){
    if(old.type==='CUSTOM'||afterEditions.get(old.id)===old)continue;
    const historical=getAllTournamentMatches(old).filter(m=>m.played&&nationalFixtureDate(old,m)<cutoff);
    if(!historical.length)continue;
    const updated=afterEditions.get(old.id);
    check(updated,'Recorded pre-start national results must be preserved.');
    const matches=new Map(getAllTournamentMatches(updated).map(m=>[m.id,m]));
    for(const m of historical){
      const next=matches.get(m.id);
      check(next?.played&&next.homeId===m.homeId&&next.awayId===m.awayId&&next.homeScore===m.homeScore&&next.awayScore===m.awayScore&&
        next.homePen===m.homePen&&next.awayPen===m.awayPen&&nationalFixtureDate(updated,next)===nationalFixtureDate(old,m),
        'Recorded pre-start national results cannot be replayed or edited.');
    }
  }
  for(const old of before.values())if(old.historicalIncomplete)check(after.has(old.id),'Incomplete historical editions must be preserved.');
  for(const e of editions(world)){
    const old=before.get(e.id);
    if(old===e)continue;
    const previous=new Map(old?getAllTournamentMatches(old).map(m=>[m.id,m]):[]);
    if(old?.historicalIncomplete){
      check(JSON.stringify(e)===JSON.stringify(old),'This historical edition is incomplete; its unknown fixtures cannot be generated.');
    }
    for(const m of getAllTournamentMatches(e)){
      if(!m.homeId||!m.awayId)continue;
      const prior=previous.get(m.id);
      const date=nationalFixtureDate(e,m);
      // Older saves can already contain committed reports beyond the cursor.
      // Do not admit a new one through a stale or standalone worker command.
      if(m.played&&!prior?.played&&!m.awardedScore&&!m.resolution&&!m.sharedFrom&&!m.replayOf)
        check(isRealised(date,t.date),'Future national reports must remain predetermined until the shared calendar advances.');
      if(!cutoff||e.type==='CUSTOM'||date>=cutoff)continue;
      check(!m.predetermined,'A pre-start fixture cannot be predetermined.');
      check(!m.played||prior?.played,'An unsourced pre-start national fixture cannot be simulated.');
      check(prior?.homeId===m.homeId&&prior?.awayId===m.awayId||publishedPairing(e,m),
        'An unsourced pre-start national fixture cannot be created.');
    }
  }
  return {...t,national:{...t.national,world}};
}


// Run exactly the selected ready fixture through the same national fixture
// engine and seeded transaction used by automatic calendar advancement.
export function playSharedNationalFixture(t:Timeline,competition:string,match:string):Timeline{
  check(t.national,'Shared calendar unavailable.');
  const national=t.national;
  const naturalOnly=t.snapshot.simulation?.state.options.realRosters===undefined||t.snapshot.simulation?.state.options.naturalPositions===true;
  const world=runCommand(national.world,initial=>withWorld(initial,()=>withLegacyQualificationDraws(national.qualificationDrawPolicy!=='seeded-v1',()=>{
    const active=initial.activeTournament?.id===competition;
    const edition=active?initial.activeTournament:initial.ongoingTournaments?.find(e=>e.id===competition);
    check(edition&&!edition.historicalIncomplete,'This national edition is not playable.');
    const fixture=activeNationalFixtures(edition,true).find(m=>m.id===match);
    check(fixture&&nationalResultPhase(fixture)==='scheduled'&&fixture.homeId&&fixture.awayId,'Only remaining ready national fixtures can be played.');
    const date=nationalFixtureDate(edition,fixture);
    check(canPlayLeg(edition,fixture,!isRealised(date,t.date)),'Only remaining ready national fixtures can be played.');
    check(!national.historicalCutoff||date>=national.historicalCutoff,'Pre-start national fixtures cannot be replayed.');
    const result=runFixtures(edition,initial.nations,initial.settings,{mode:'instant',id:match,firstUnplayed:t.date,history:initial.tournaments,
      calendar:{through:date,dateFor:nationalFixtureDate,onPlayed:()=>{},publishedDate:publishedFixtureDate}});
    check(result.playedCount>0,'The national fixture could not be played.');
    const updated=result.updatedTournament;
    const others=(initial.ongoingTournaments??[]).filter(e=>e.id!==competition);
    if(updated.status==='FINISHED'){
      creditTitle(updated,result.updatedNations);
      return recordEdition({...initial,activeTournament:active?null:initial.activeTournament,ongoingTournaments:others},updated,result.updatedNations);
    }
    return {...initial,nations:result.updatedNations,activeTournament:active?updated:initial.activeTournament,
      ongoingTournaments:active?others:(initial.ongoingTournaments??[]).map(e=>e.id===competition?updated:e)};
  }),naturalOnly));
  return changeNational(t,world);
}

export type CombinedAction = Parameters<typeof change>[1] | {type:'nationalFixture';competition:string;match:string} | {type:'beginCombined';date:string;reserve:Club[];enableCnl?:boolean;realRosters?:import('../engine/club/realRosters').RealRosters;gapFillPolicy?:import('../engine/club/types').Options['gapFillPolicy']};

export function changeCombined(t:Timeline,action:CombinedAction,report?:ReportProgress):Timeline {
  if(action.type==='beginCombined'){
    const {date,reserve,realRosters}=action;
    const ready=change(t,{type:'begin',reserve,realRosters,startDate:date,gapFillPolicy:action.gapFillPolicy},report);
    const national=startCombinedNational(t.start,date,t.seed,action.enableCnl);
    if(t.scoringPolicy==='club-goals-v6')national.world.settings={...national.world.settings,matchDynamics:'shared-v1'};
    validateTimeline(national.world);
    return {...ready,combinedStart:date,national};
  }
  if(action.type==='nationalFixture')return playSharedNationalFixture(t,action.competition,action.match);
  check(t.national,'Shared calendar unavailable.');
  const next=change(t,action,report);
  if(next.date===t.date)return next;
  check(next.date<=lastCombinedDate,'Shared calendar is complete.');
  // Alpha.6 real-roster saves omitted the natural position policy.
  // Other existing/new saves retain the established national default.
  const options=t.snapshot.simulation?.state.options;
  const naturalOnly=options?.realRosters===undefined||options.naturalPositions===true;
  return {...next,national:advanceCombinedNational(t.national,t.date,next.date,naturalOnly,undefined,report)};
}
