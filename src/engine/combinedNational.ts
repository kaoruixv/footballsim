import {parkSelection} from './calendarSelection';
import {compareResults,isRealised} from './temporal';
import {calendarProgress,type ReportProgress} from '../club/timelineProgress';
import type {CompetitionType,Match,TimelineState,Tournament} from '../types';
import {calendarPlan,processEventsUpToYear} from './calendarAdvance';
import {day} from './dateMath';
import {nationalFixtureDate} from './nationalFixtureDates';
export {nationalFixtureDate} from './nationalFixtureDates';
import {isCompetitionEnabledInSettings} from './schedule';
import {canPlayLeg} from './fixtures';
import {applyPublishedGroups,editionRecords,publishedFixtureDate,historicalResult} from '../data/historical/combinedFixtureRecords';
import {continueTimeline,startTimeline,withWorld,withLegacyQualificationDraws} from './simulationContext';
import {buildCnlGoldCup,createCustomTournamentFromTemplate,createEdition,creditTitle,getAllTournamentMatches,prepareVenues,runFixtures,startRecordedUnlKnockouts} from './simulator';
import {recordEdition} from './timelineCommands';
import {createCustomYearState} from './worldBuilder';

export type CombinedNational = {world:TimelineState; calendarYear?:number;qualificationDrawPolicy?:'seeded-v1';historicalCutoff?:string};

export function activeNationalFixtures(t:Tournament,includeProjected=false):Match[]{
  if(t.historicalIncomplete)return [];
  if(includeProjected&&t.projectedPath){
    const live=activeNationalFixtures(t,false),projected=activeNationalFixtures(t.projectedPath,true);
    const ids=new Set(projected.map(m=>m.id));
    return [...live.filter(m=>!ids.has(m.id)),...projected];
  }
  if(t.status==='QUALIFYING'){
    return [...(t.qualificationZones??[]).flatMap(zone=>zone.groups.flatMap(group=>group.matches)),
      ...(t.playoffMatches??[])];
  }
  if(t.status==='GROUPS') return [...t.groups.flatMap(group=>group.matches),...includeProjected?t.knockoutMatches:[]];
  return t.status==='KNOCKOUT'?t.knockoutMatches:[];
}

function openYear(world:TimelineState,year:number,strictHistory=false) {
  let next=processEventsUpToYear({...world,currentYear:year},year);
  for(const activity of calendarPlan(next,year,true)){
    if(activity.reason&&!activity.reason.startsWith('included in '))continue;
    // The recorded 2026 World Cup begins with the finals draw. An unresolved
    // 2025 qualifying edition would block that draw when January opens.
    if(strictHistory&&activity.type==='WORLD_CUP'&&activity.finalsYear===2026&&activity.phase==='QUALIFYING')continue;
    const template=activity.type==='CUSTOM'&&world.nationalDate
      ?next.customTemplates?.find(x=>x.id===activity.customTemplateId):undefined;
    if(activity.type==='CUSTOM'&&!template)continue;
    if(activity.type==='GOLD_CUP'&&activity.finalsYear>=2027&&next.settings.enableConcacafNationsLeague)continue;
    const edition=withWorld(next,()=>template
      ?createCustomTournamentFromTemplate(activity.finalsYear,template,next.nations,next.settings,next.tournaments)
      :createEdition({
      year:activity.finalsYear,type:activity.type,nations:next.nations,settings:next.settings,
      withQualifications:activity.phase==='QUALIFYING',drawMode:'HISTORICAL_DRAW',
      completedTournaments:next.tournaments,editionId:activity.editionId,
    }));
    if(!edition)continue;
    let t=applyPublishedGroups(edition);
    // These real qualification pathways are not supported by the current
    // historical formats. Do not generate imaginary qualifying fixtures.
    if(strictHistory&&t.year===2027&&['ASIAN_CUP','GOLD_CUP','EAFF_CUP'].includes(t.type))
      t={...t,historicalIncomplete:true};

    const {allCustomStadiums}=withWorld(next,()=>prepareVenues(next,t));
    next={...next,customStadiums:allCustomStadiums,ongoingTournaments:[...next.ongoingTournaments??[],t]};
  }
  return next;
}

function playBefore(world:TimelineState,from:string,to:string,expired:WeakSet<Tournament>,historicalCutoff?:string,report?: (date:string)=>void) {
  let next=world;
  let floor=from;
  // Index the three blocked days once per played match. A later manual
  // result only affects its own window, even when loaded out of order.
  const restUntil=new Map<string,Map<string,string>>();
  const earliestRelevant=day(from,-1);
  function recordDate(match:Match){
    if(!match.played||!match.fixtureDate||match.fixtureDate<earliestRelevant)return;
    const date=match.fixtureDate;
    const window=[day(date,-1),date,day(date,1)];
    const resume=day(date,2);
    for(const id of [match.homeId,match.awayId]){
      if(!id)continue;
      let blocked=restUntil.get(id);
      if(!blocked)restUntil.set(id,blocked=new Map());
      for(const d of window)if((blocked.get(d)??'')<resume)blocked.set(d,resume);
    }
  }
  // A finished edition can include manually played future fixtures.
  // Retire it only after checking the actual dates, within this advance.
  for(const t of world.tournaments){
    if(expired.has(t))continue;
    let relevant=false;
    for(const match of getAllTournamentMatches(t)){
      if(match.played&&match.fixtureDate&&match.fixtureDate>=earliestRelevant){
        relevant=true;
        recordDate(match);
      }
    }
    if(!relevant)expired.add(t);
  }
  for(const t of world.ongoingTournaments??[])for(const match of getAllTournamentMatches(t))recordDate(match);
  // Independent play can stop between a completed stage and its next draw.
  // Resume those transitions once, even when there is no outstanding slot
  // to trigger the daily loop. Leave incomplete historical draws untouched.
  const resume=new Set(world.nationalDate?(world.ongoingTournaments??[]).filter(t=>
    !t.historicalIncomplete&&!activeNationalFixtures(t).some(m=>!m.played&&m.homeId&&m.awayId)):[]);
  function dateAfterRest(t:Tournament,m:Match){
    let date=nationalFixtureDate(t,m);
    if(historicalCutoff){
      const published=publishedFixtureDate(t,m);
      return published&&historicalResult(t,m,historicalCutoff)?published:to;
    }
    if(publishedFixtureDate(t,m))return date;
    // A manually played future fixture must not push every earlier
    // projected fixture past it. Only dates inside the rest window conflict.
    // For ordinary chronological advancement this is the same two-day rule.
    if(date<floor)date=floor;
    const home=m.homeId&&restUntil.get(m.homeId);
    const away=m.awayId&&restUntil.get(m.awayId);
    for(;;){
      const h=home&&home.get(date),a=away&&away.get(date);
      if(!h&&!a)return date;
      date=h&&(!a||h>a)?h:a!;
    }
  }
  for(;;){
    let earliest=resume.size?floor:to;
    const ongoing=next.ongoingTournaments??[];
    const priority=ongoing.map(t=>({t,remaining:activeNationalFixtures(t).filter(m=>!m.played&&m.homeId&&m.awayId),published:false}));
    for(const {t,remaining} of priority)for(const m of remaining){
      if(!canPlayLeg(t,m))continue;
      const date=dateAfterRest(t,m);
      const candidate=date<floor?floor:date;
      if(candidate<earliest)earliest=candidate;
    }
    if(!isRealised(earliest,to))return next;
    const onDate=earliest;
    const dateFor=(t:Tournament,m:Match)=>{
      const target=dateAfterRest(t,m);
      return historicalCutoff?target:target<onDate?onDate:target;
    };
    let played=0;
    const waiting:Tournament[]=[];
    for(const entry of priority)entry.published=entry.remaining.some(m=>
      m.fixtureDate===onDate&&!m.projectedFixtureDate||publishedFixtureDate(entry.t,m)===onDate);
    // Selecting a competition parks the previous one at the end of the list.
    // UI order must never decide who gets a rest day or the next random draw.
    priority.sort((a,b)=>Number(b.published)-Number(a.published)||
      (world.nationalDate?compareResults(onDate,a.t.id,onDate,b.t.id):0));
    // Earlier competitions can consume rest days. Recheck dates in play order.
    for(const {t,remaining} of priority){
      if(!resume.delete(t)&&!remaining.some(m=>canPlayLeg(t,m)&&dateFor(t,m)<=onDate)){
        waiting.push(t);
        continue;
      }
      const result=withWorld(next,()=>runFixtures(t,next.nations,next.settings,{
        mode:'instant',history:next.tournaments,calendar:{through:onDate,dateFor,onPlayed:recordDate,publishedDate:publishedFixtureDate,recordedResult:historicalCutoff?(t,m)=>historicalResult(t,m,historicalCutoff):undefined},
      }));
      played+=result.playedCount;
      if(result.updatedTournament.status==='FINISHED'){
        creditTitle(result.updatedTournament,result.updatedNations);
        next=recordEdition(next,result.updatedTournament,result.updatedNations,
          !world.nationalDate||isCompetitionEnabledInSettings(t.type,next.settings));
        if(result.updatedTournament.type==='CONCACAF_NATIONS_LEAGUE'&&result.updatedTournament.year>=2027&&!next.tournaments.some(e=>e.type==='GOLD_CUP'&&e.year===result.updatedTournament.year)&&!ongoing.some(e=>e.type==='GOLD_CUP'&&e.year===result.updatedTournament.year)){
          const gold=withWorld(next,()=>buildCnlGoldCup(result.updatedTournament,next.nations));
          if(gold)waiting.push(gold);
        }
      }else{
        next={...next,nations:result.updatedNations};
        waiting.push(result.updatedTournament);
      }
    }
    next={...next,ongoingTournaments:waiting};
    floor=played?onDate:day(onDate,1);
    report?.(floor);
    if(floor>=to)return next;
  }
}

// The shared date is the first unplayed day. The two engines commit together.
export function advanceCombinedNational(state:CombinedNational,from:string,to:string,naturalOnly=true,historicalCutoff?:string,report?:ReportProgress):CombinedNational {
  let calendarYear=state.calendarYear;
  const world=continueTimeline(state.world,initial=>withWorld(initial,()=>withLegacyQualificationDraws(state.qualificationDrawPolicy!=='seeded-v1',()=>{
    // The full national interface can leave a tournament selected. Park it
    // before the shared clock processes all pending competitions.
    let next=parkSelection(initial);
    const expired=new WeakSet<Tournament>();
    let cursor=from;
    const targetYear=Number(to.slice(0,4));
    for(let year=Number(from.slice(0,4));year<=targetYear;year++){
      if(calendarYear!==year){
        next=openYear(next,year,!!state.historicalCutoff);
        calendarYear=year;
      }
      const end=year===targetYear?to:(year+1)+'-01-01';
      next=playBefore(next,cursor,end,expired,historicalCutoff,date=>report?.(calendarProgress("Simulating national calendar",from,date,to)));
      report?.(calendarProgress("Simulating national calendar",from,end,to));
      cursor=end;
    }
    return next;
  }),naturalOnly));
  return {...state,world,calendarYear};
}

export function startCombinedNational(anchor:string,start:string,seed:number,enableCnl=false):CombinedNational {
  const year=Number((start<anchor?start:anchor).slice(0,4));
  const world=startTimeline(()=>{const state=createCustomYearState(year);return enableCnl?{...state,settings:{...state.settings,enableConcacafNationsLeague:true}}:state},seed);
  const state=advanceCombinedNational({world,qualificationDrawPolicy:'seeded-v1',historicalCutoff:start},year+'-01-01',start,true,start);
  // A missing historical result leaves the qualification/bracket unresolved.
  // Never let an overdue placeholder become a simulated fixture after kickoff.
  const ongoingTournaments=state.world.ongoingTournaments?.map(original=>{
    let t=original;
    // The official Nations League draw is available once its league phase
    // has been replayed. Use the actual draw instead of ranking-derived ties.
    if(t.type==='NATIONS_LEAGUE'&&t.year===2027&&t.status==='KNOCKOUT'&&
      t.groups.every(g=>g.matches.every(m=>m.played))&&!t.knockoutMatches.some(m=>m.played)){
      const drawn=startRecordedUnlKnockouts({...t,status:'GROUPS',groups:t.groups.map(g=>({...g,matches:g.matches.map(m=>({...m,played:false}))}))});
      t={...drawn,groups:t.groups};
    }
    const matches=getAllTournamentMatches(t);
    const missing=activeNationalFixtures(t).some(m=>!m.played&&m.homeId&&m.awayId&&nationalFixtureDate(t,m)<start);
    const missingRecord=editionRecords(t).some(r=>r.date<start&&!(t.type==='AFF_CUP'&&r.date<'2026-07-01')&&!matches.some(m=>m.played&&m.fixtureDate===r.date&&
      (m.homeId===r.home&&m.awayId===r.away||m.homeId===r.away&&m.awayId===r.home)));
    return missing||missingRecord?{...t,historicalIncomplete:true as const}:t;
  });
  return {...state,world:{...state.world,ongoingTournaments}};

}
