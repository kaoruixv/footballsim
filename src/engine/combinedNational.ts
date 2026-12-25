import type {CompetitionType,Match,TimelineState,Tournament} from '../types';
import {calendarPlan,processEventsUpToYear} from './calendarAdvance';
import {day} from './club/calendar';
import {finalsYear} from './editionRules';
import {canPlayLeg} from './fixtures';
import {afconMarchWindow,applyPublishedGroups,editionRecords,publishedFixtureDate,historicalResult} from '../data/historical/combinedFixtureRecords';
import {continueTimeline,startTimeline,withWorld,withLegacyQualificationDraws} from './simulationContext';
import {createEdition,creditTitle,getAllTournamentMatches,prepareVenues,runFixtures,startRecordedUnlKnockouts} from './simulator';
import {recordEdition} from './timelineCommands';
import {createCustomYearState} from './worldBuilder';

export type CombinedNational = {world:TimelineState; calendarYear?:number;qualificationDrawPolicy?:'seeded-v1';historicalCutoff?:string};

const finalsStart:Partial<Record<CompetitionType,string>>={
  WORLD_CUP:'06-11',EUROS:'06-14',COPA_AMERICA:'06-20',GOLD_CUP:'06-14',
  AFCON:'01-13',ASIAN_CUP:'01-12',OLYMPICS:'07-24',NATIONS_LEAGUE:'06-04',
  EAFF_CUP:'07-08',AFF_CUP:'12-08',ARAB_CUP:'12-01',GULF_CUP:'12-21',
  OFC_CUP:'06-15',
};
const rounds:Partial<Record<Match['stage'],number>>={R128:12,R64:15,R32:18,R16:22,QF:26,SF:30,THIRD:33,FINAL:34};
const qualificationWindows=['03-23','03-27','06-08','06-12','09-22','09-26','10-03','10-06','11-12','11-16'];
const autumn=['09-24','09-27','10-01','10-04','11-12','11-15'];
const afconQualifiers=['2026-09-24','2026-09-28','2026-11-12','2026-11-16','2027-03-25','2027-03-29'];
// Dated edition windows. Pairings and dates within the windows can diverge.
const publishedFinals:Record<string,{opening:string; stages:Partial<Record<Match['stage'],number>>}>={
  // FIFA World Cup 26: 11 June to 19 July 2026.
  'WORLD_CUP/2026':{opening:'2026-06-11',stages:{R32:17,R16:23,QF:28,SF:33,THIRD:37,FINAL:38}},
  // CAF PAMOJA 2027 qualifiers and finals: 19 June to 17 July 2027.
  'AFCON/2027':{opening:'2027-06-19',stages:{R16:14,QF:19,SF:24,THIRD:27,FINAL:28}},
  // AFC rescheduled the 2027 edition to 23 December 2027 to 21 January 2028.
  'ASIAN_CUP/2027':{opening:'2027-12-23',stages:{R16:14,QF:19,SF:24,FINAL:29}},
  // UEFA 2026/27 Nations League finals window: 9 to 13 June 2027.
  'NATIONS_LEAGUE/2027':{opening:'2027-06-09',stages:{SF:0,THIRD:4,FINAL:4}},
};

export function nationalFixtureDate(t:Tournament,m:Match) {
  if(m.played&&m.fixtureDate)return m.fixtureDate;
  const official=publishedFixtureDate(t,m);
  if(official)return official;
  const marchWindow=afconMarchWindow(t,m);
  if(marchWindow)return marchWindow;
  if(m.fixtureDate)return m.fixtureDate;
  const matchday=Math.max(0,(m.matchday??1)-1);
  if(m.stage==='QUAL'){
    if(t.type==='AFCON'&&t.year===2027) return afconQualifiers[Math.min(matchday,afconQualifiers.length-1)];
    const year=m.matchYear??t.year-1;
    const window=qualificationWindows[Math.min(matchday,qualificationWindows.length-1)];
    return day(year+'-'+window,3*Math.max(0,matchday-qualificationWindows.length+1));
  }
  if(m.stage==='GROUP'&&t.type==='NATIONS_LEAGUE'){
    return (m.matchYear??t.year-1)+'-'+autumn[Math.min(matchday,autumn.length-1)];
  }
  const year=m.matchYear??finalsYear(t.type,t.year);
  if(m.stage==='PLAYOFF'&&t.status==='QUALIFYING') return day(year+'-03-24',matchday*5);
  if(t.type==='NATIONS_LEAGUE'&&(m.stage==='QF'||m.stage==='PLAYOFF')) return day(year+'-03-25',matchday*4);
  const published=publishedFinals[t.type+'/'+t.year];
  const start=published?.opening??year+'-'+(finalsStart[t.type]??'06-15');
  const offset=m.stage==='GROUP'?4*matchday+(t.firstStageGroups?.length?12:0):
    m.stage==='PLAYOFF'?13:published?.stages[m.stage]??rounds[m.stage]??0;
  return day(start,offset+(m.leg===2?4:0));
}

export function activeNationalFixtures(t:Tournament):Match[]{
  if(t.historicalIncomplete)return [];
  if(t.status==='QUALIFYING'){
    return [...(t.qualificationZones??[]).flatMap(zone=>zone.groups.flatMap(group=>group.matches)),
      ...(t.playoffMatches??[])];
  }
  if(t.status==='GROUPS') return t.groups.flatMap(group=>group.matches);
  return t.status==='KNOCKOUT'?t.knockoutMatches:[];
}

function openYear(world:TimelineState,year:number,strictHistory=false) {
  let next=processEventsUpToYear({...world,currentYear:year},year);
  for(const activity of calendarPlan(next,year,true)){
    if(activity.reason&&!activity.reason.startsWith('included in '))continue;
    if(activity.type==='CUSTOM')continue;
    const edition=withWorld(next,()=>createEdition({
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

function playBefore(world:TimelineState,from:string,to:string,historicalCutoff?:string) {
  let next=world;
  let floor=from;
  const lastPlayed=new Map<string,string>();
  function recordDate(match:Match){
    if(!match.played||!match.fixtureDate)return;
    for(const id of [match.homeId,match.awayId]){
      if(id&&match.fixtureDate>(lastPlayed.get(id)??''))lastPlayed.set(id,match.fixtureDate);
    }
  }
  for(const t of [...world.tournaments,...world.ongoingTournaments??[]]){
    for(const match of getAllTournamentMatches(t))recordDate(match);
  }
  function dateAfterRest(t:Tournament,m:Match){
    let date=nationalFixtureDate(t,m);
    if(historicalCutoff){
      const published=publishedFixtureDate(t,m);
      return published&&historicalResult(t,m,historicalCutoff)?published:to;
    }
    if(publishedFixtureDate(t,m))return date;
    for(const id of [m.homeId,m.awayId]){
      const last=id?lastPlayed.get(id):undefined;
      if(last&&last>=day(date,-1))date=day(last,2);
    }
    return date;
  }
  for(;;){
    let earliest=to;
    const ongoing=next.ongoingTournaments??[];
    for(const t of ongoing)for(const m of activeNationalFixtures(t)){
      if(m.played||!m.homeId||!m.awayId||!canPlayLeg(t,m))continue;
      const date=dateAfterRest(t,m);
      const candidate=date<floor?floor:date;
      if(candidate<earliest)earliest=candidate;
    }
    if(earliest>=to)return next;
    const onDate=earliest;
    const dateFor=(t:Tournament,m:Match)=>{
      const target=dateAfterRest(t,m);
      return historicalCutoff?target:target<onDate?onDate:target;
    };
    let played=0;
    const waiting:Tournament[]=[];
    const hasPublishedGame=(t:Tournament)=>activeNationalFixtures(t).some(m=>
      !m.played&&m.homeId&&m.awayId&&(m.fixtureDate===onDate&&!m.projectedFixtureDate||publishedFixtureDate(t,m)===onDate));
    const priority=ongoing.map(t=>({t,published:hasPublishedGame(t)}))
      .sort((a,b)=>Number(b.published)-Number(a.published));
    for(const {t} of priority){
      if(!activeNationalFixtures(t).some(m=>!m.played&&m.homeId&&m.awayId&&canPlayLeg(t,m)&&dateFor(t,m)<=onDate)){
        waiting.push(t);
        continue;
      }
      const result=withWorld(next,()=>runFixtures(t,next.nations,next.settings,{
        mode:'instant',history:next.tournaments,calendar:{through:onDate,dateFor,onPlayed:recordDate,publishedDate:publishedFixtureDate,recordedResult:historicalCutoff?(t,m)=>historicalResult(t,m,historicalCutoff):undefined},
      }));
      played+=result.playedCount;
      if(result.updatedTournament.status==='FINISHED'){
        creditTitle(result.updatedTournament,result.updatedNations);
        next=recordEdition(next,result.updatedTournament,result.updatedNations);
      }else{
        next={...next,nations:result.updatedNations};
        waiting.push(result.updatedTournament);
      }
    }
    next={...next,ongoingTournaments:waiting};
    floor=played?onDate:day(onDate,1);
    if(floor>=to)return next;
  }
}

// The shared date is the first unplayed day. The two engines commit together.
export function advanceCombinedNational(state:CombinedNational,from:string,to:string,naturalOnly=true,historicalCutoff?:string):CombinedNational {
  let calendarYear=state.calendarYear;
  const world=continueTimeline(state.world,initial=>withWorld(initial,()=>withLegacyQualificationDraws(state.qualificationDrawPolicy!=='seeded-v1',()=>{
    // The full national interface can leave a tournament selected. Park it
    // before the shared clock processes all pending competitions.
    let next=initial.activeTournament?{...initial,activeTournament:null,
      ongoingTournaments:[...initial.ongoingTournaments??[],initial.activeTournament]}:initial;
    let cursor=from;
    const targetYear=Number(to.slice(0,4));
    for(let year=Number(from.slice(0,4));year<=targetYear;year++){
      if(calendarYear!==year){
        next=openYear(next,year,!!state.historicalCutoff);
        calendarYear=year;
      }
      const end=year===targetYear?to:(year+1)+'-01-01';
      next=playBefore(next,cursor,end,historicalCutoff);
      cursor=end;
    }
    return next;
  }),naturalOnly));
  return {...state,world,calendarYear};
}

export function startCombinedNational(anchor:string,start:string,seed:number):CombinedNational {
  const year=Number(anchor.slice(0,4));
  const world=startTimeline(()=>createCustomYearState(year),seed);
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
