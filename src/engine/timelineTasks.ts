import {advanceNationalCalendar} from './nationalCalendar';
import {calendarFixtureDate,nationalFixtureDate} from './nationalFixtureDates';
import {publishedFixtureDate} from '../data/historical/combinedFixtureRecords';
import type {SharedQualifiers} from './qualificationTransfer';
import type {CompetitionType, DrawMode, HostVoteResult, TimelineState, TournamentSize} from '../types';
import {validateTimeline} from '../save/validate';
import {processEventsUpToYear, simulateBackgroundYears, simulateCalendarYear} from './calendarAdvance';
import {changeResult} from './matchChanges';
import type {FixedResult} from './resultRules';
import {runCommand} from './simulationContext';
import {advanceDatedNational} from './standaloneNational';
import {getAllTournamentMatches, runFullTournamentInstant, type FixtureCommand} from './simulator';
import {activateNationalResults,applyFixture, recordEdition} from './timelineCommands';

export type Simulation =
  | {kind:'fixtures'; command: Omit<FixtureCommand,'history'|'calendar'|'onProgress'|'firstUnplayed'>;sharedCalendar?:{cutoff?:string;date?:string}}
  | {kind:'edit'; id:string; result?:FixedResult; regenerate:boolean;sharedCalendar?:{cutoff?:string;date?:string}}
  | {kind:'advance-date';date:string}
  | {kind:'calendar';date:string}
  | {kind:'advance'; year:number}
  | {kind:'skip'; year:number}
  | {kind:'instant'; type:CompetitionType; hosts?:string|string[]; size?:TournamentSize|'AUTO';
      qualifying:boolean; vote?:HostVoteResult; draw:DrawMode; guests?:string[]};

export type Outcome = {state:TimelineState; playedCount:number; notice?:string};

// Use the same transaction and random stream in the worker and offline fallback.
// Only a completed command is published. A no-op must keep the original reference.
export function simulateTimeline(input:TimelineState, job:Simulation):Outcome {
  let playedCount=0;
  let notice:string|undefined;
  let state:TimelineState;
  // The worker may supply a shared cursor for an embedded national world.
  // A standalone save already owns its date and protected opening cutoff.
  const clock:{date:string;cutoff?:string}|undefined=input.nationalCalendar??(input.nationalDate?{date:input.nationalDate}:undefined);
  if(job.kind==='advance-date'||input.nationalCalendar&&(job.kind==='advance'||job.kind==='skip')){
    state=advanceDatedNational(input,job.kind==='advance-date'?job.date:job.year+'-01-01');
  }else if(job.kind==='fixtures'){
    const shared=clock??job.sharedCalendar;
    if(shared&&input.activeTournament?.historicalIncomplete)throw new Error('Incomplete historical fixtures are read-only.');
    const calendar:FixtureCommand['calendar']=shared?{
      through:'9998-12-31',
      dateFor:(t,m)=>{
        const date=calendarFixtureDate(t,m,input.nationalDate);
        return shared.cutoff&&date<shared.cutoff?'9999-12-31':date;
      },
      publishedDate:publishedFixtureDate,onPlayed:()=>{}
    }:undefined;
    ({state,playedCount}=applyFixture(input,{...job.command,calendar,firstUnplayed:shared?.date??shared?.cutoff}));
  }else{
    state=runCommand(input,prev=>{
      if(job.kind==='calendar')return advanceNationalCalendar(prev,job.date);
      if(job.kind==='edit'){
        const t=prev.activeTournament;
        const shared=clock??job.sharedCalendar;
        if(shared&&t){
          const fixture=getAllTournamentMatches(t).find(m=>m.id===job.id);
          if(t.historicalIncomplete||fixture&&shared.cutoff&&nationalFixtureDate(t,fixture)<shared.cutoff)
            throw new Error('Recorded pre-start and incomplete historical fixtures are read-only.');
          const firstUnplayed=shared.date??shared.cutoff;
          if(fixture&&firstUnplayed)return changeResult(prev,job.id,job.result,job.regenerate,
            {firstUnplayed,date:calendarFixtureDate(t,fixture,input.nationalDate)});
        }
        return changeResult(prev,job.id,job.result,job.regenerate);
      }
      if(job.kind==='advance'){
        if(prev.nationalDate)return advanceNationalCalendar(prev,job.year+'-01-01');
        let next=prev;
        while(next.currentYear<job.year) next=simulateCalendarYear(next,true);
        return next;
      }
      if(job.kind==='skip'){
        const skipped=simulateBackgroundYears(prev,prev.currentYear,job.year-1);
        const target=processEventsUpToYear({...skipped,currentYear:job.year},job.year);
        if(prev.nationalDate)return advanceNationalCalendar({...target,nationalDate:undefined},job.year+'-01-01');
        return activateNationalResults(target,(job.year+1)+'-01-01');
      }
      if(prev.nationalCalendar)throw new Error('Open an existing competition on the national calendar.');
      const world=processEventsUpToYear(prev,prev.currentYear);
      const recent=world.tournaments.slice(-4).map(t=>t.hostId);
      const result=runFullTournamentInstant(world.currentYear,job.type,world.nations,world.settings,
        job.hosts,job.qualifying,recent,job.draw,job.size,job.guests,world.tournaments,undefined,job.vote);
      if(!result){
        notice='Not enough active nations for this competition.';
        return world;
      }
      notice=result.tournament.year+': '+result.tournament.headline;
      return recordEdition({...world,customStadiums:result.allCustomStadiums,activeTournament:null},
        result.tournament,result.updatedNations);
    });
  }
  if(input.forward && state!==input) state={...state,forward:undefined};
  return {state,playedCount,notice};
}

// Null entries require a new archive record. Known editions are still checked
// for valid identity and duplicate IDs, exactly as on the synchronous save path.
export function encodeTimeline(state:TimelineState, keys:(string|null)[]){
  if(state.tournaments.length!==keys.length) throw new Error('Incomplete archive keys.');
  const known=new Set(state.tournaments.filter((_,i)=>keys[i]!==null));
  validateTimeline(state,t=>known.has(t));
  const additions=new Map<number,string>();
  state.tournaments.forEach((t,i)=>{
    if(keys[i]===null) additions.set(i,JSON.stringify(t));
  });
  return {body:JSON.stringify({...state,tournaments:undefined}),additions};
}

export type SaveData = ReturnType<typeof encodeTimeline>;
export type Task = {shared?:SharedQualifiers} & (
  | {kind:'simulate'; job:Simulation; state?:TimelineState; prefix:number}
  | {kind:'encode'; state?:TimelineState; keys:(string|null)[]});
export type Reply =
  | {kind:'simulated'; outcome:Outcome; unchanged:boolean; shared?:SharedQualifiers}
  | {kind:'encoded'; save:SaveData}
  | {kind:'error'; message:string};
