import {activateResult,isRealised} from './temporal';
import {withPrediction} from './simulationContext';
import {canonicalPlayerId} from './nationalRoster';
import {cnlPrelims,propagateCnlExtras} from './concacafNationsLeague';
import type {Confederation,Match,QualificationZone,SimSettings,TimelineState,Tournament,TournamentGroup} from '../types';
import {decision,fixtureTie,tieFor,type FixedResult} from './resultRules';
import {fixtureYear,formFrom,workload,matchDay,type PlayerReport} from './management'
import {expectation,nationalRivalry,nationalContext} from './matchDynamics';
import {matchDuration} from './matchDuration'
import {availableHistoricalResult} from '../data/historical/combinedFixtureRecords';
import {withQualificationProjectionDraw} from './qualificationProjection';
import {clampElo} from '../data/historicalStrengths';

const modes=['group','day','zone','all','window','instant','round','playoffs'] as const;
export type FixtureCommand={
  mode:typeof modes[number];
  // Exclusive manual cursor. Automatic calendar and instant runs already own
  // a due window and can consume any reserved reports in that window.
  firstUnplayed?:string;
  forcePrediction?:true;
  historicalRound?:number;
  forecastReservations?:ReadonlyMap<string,Match>;
  forecastPath?:Tournament;
  onProgress?:(played:number)=>void;
  zone?:number; group?:number; id?:string; day?:number; maxYear?:number; history?:Tournament[];
  calendar?: {through:string; dateFor:(t:Tournament,m:Match)=>string; onPlayed:(m:Match)=>void; publishedDate?:(t:Tournament,m:Match)=>string|undefined; recordedResult?:(t:Tournament,m:Match)=>FixedResult|undefined};
};
export const knockoutStages:Match['stage'][]=['R128','R64','R32','R16','QF','SF','THIRD','FINAL'];


export const forecastMatchKey=(m:Match)=>JSON.stringify([m.id,m.stage,m.homeId,m.awayId,m.leg??null]);

export function fixtureDue(m:Match,year:number,cmd:FixtureCommand){
  return !m.played && (!cmd.id||m.id===cmd.id) && fixtureYear(m,year)<=(cmd.maxYear??Infinity);
}

// A forecast locks the draw for the same eligible field. Live Elo may have
// changed by the date the draw is realised; don't reshuffle reserved matches.
function sameField(a:string[],b:string[]){
  const sorted=[...b].sort();
  return a.length===b.length&&[...a].sort().every((id,i)=>id===sorted[i]);
}
function reuseDrawGroups(groups:TournamentGroup[],forecast?:TournamentGroup[]){
  if(!forecast||groups.length!==forecast.length||
    !sameField(groups.flatMap(g=>g.nationIds),forecast.flatMap(g=>g.nationIds))||
    groups.map(g=>g.matches.length).sort().join()!==forecast.map(g=>g.matches.length).sort().join())return groups;
  const old=new Map(groups.flatMap(g=>g.matches).map(m=>[forecastMatchKey(m),m]));
  if(forecast.some(g=>g.matches.some(m=>m.played&&!old.get(forecastMatchKey(m))?.played)))return groups;
  return forecast.map(g=>({...g,officialTable:undefined,matches:g.matches.map(m=>old.get(forecastMatchKey(m))?.played?old.get(forecastMatchKey(m))!:m)}));
}
export function canPlayLeg(t:Tournament,m:Match,allowPrediction=false){
  if(m.leg===2 || (m.matchday===2 && (m.id.startsWith('UNL_') ||
    m.stage==='QF' && t.knockoutMatches.some(x=>x.id.startsWith('QF_first_'))))){
    const first=fixtureTie(allowPrediction&&t.projectedPath?t.projectedPath:t,m).tie.first;
    return first?.played===true||allowPrediction&&!!first?.predetermined;
  }
  return true;
}

export function validateCommand(t:Tournament,cmd:FixtureCommand){
  if(!modes.includes(cmd.mode)) throw new Error('Unknown fixture command.');
  if(cmd.day!==undefined && !Number.isInteger(cmd.day)) throw new Error('Choose a valid matchday.');
  if(cmd.mode==='group'){
    const groups=cmd.zone===undefined && t.status==='GROUPS' ? t.groups :
      t.status==='QUALIFYING' && cmd.zone!==undefined ? t.qualificationZones?.[cmd.zone]?.groups : undefined;
    if(cmd.group===undefined || !groups?.[cmd.group]) throw new Error('Choose a group in the current round.');
  }
  if(cmd.zone!==undefined && (t.status!=='QUALIFYING'||!t.qualificationZones?.[cmd.zone]))
    throw new Error('Choose a zone in the current round.');
  if(cmd.mode==='window' && !Number.isInteger(cmd.maxYear)) throw new Error('Choose a valid year.');
  if(cmd.mode==='zone' && cmd.zone===undefined) throw new Error('Choose a qualifying zone.');
}

type Operations=Pick<typeof import('./simulator'),
  'computeMatchEloAndNarrative' |
  'computeGroupStandings' |
  'simulateMatch' |
  'tournamentFixture' |
  'getTournamentHostIds' |
  'applyMatchPrestigeBoost' |
  'getAllTournamentMatches' |
  'applyDisciplinaryCardUpdates' |
  'resolveFinalsGroupPlayoffs' |
  'isZoneQualifyingDone' |
  'pendingReview' |
  'advanceReviewedZone' |
  'drawQualificationPlayoffs' |
  'propagateQualificationPlayoffs' |
  'finalizeQualificationsAndDrawFinals' |
  'startFinalRounds' |
  'needsFinalsSecondGroupStage' |
  'refreshProjectedFinals' |
  'propagateKnockoutWinners' |
  'applyStageTransitionCardAmnesty' |
  'updateLeagueMovement' |
  'finalizeTournamentSummary'>;

export function nationalReport(m:Match):PlayerReport {
  return {lineups:m.stats?.lineups??{},sheets:m.sheets,formations:m.formations,goals:m.goals,cards:m.cards,incidents:m.stats?.incidents,
    award:m.stats?.manOfTheMatch?.playerId,duration:matchDuration(m)}
}

export function recordWorkload(t:Tournament,m:Match,nations:TimelineState['nations']){
  if((!m.sheets||!m.stats?.lineups)&&!m.kickoffDynamics)return
  const key=t.id+'/'+m.id
  m.workloadKey=key
  const ids=[m.homeId!,m.awayId!]
  for(const [i,id] of ids.entries()){
    const named=!!m.sheets?.[id]&&!!m.stats?.lineups?.[id]?.length
    if(!named&&!m.kickoffDynamics)continue
    const n=nations[id]
    const log=n.workloads??[]
    const day=matchDay(fixtureYear(m,t.year),m.fixtureDate,log.at(-1)?.day)
    const entry=named?workload(key,day,id,nationalReport(m)):{key,day,players:[] as ReturnType<typeof workload>['players']}
    const ctx=m.ratingContext
    if(m.kickoffDynamics&&ctx&&!m.unrated&&!m.awardedScore){
      const sign=i?-1:1
      const expected=expectation(ctx.effectiveHome,ctx.effectiveAway)
      const winner=m.tieWinnerId??m.winnerId
      Object.assign(entry,{confidenceDay:m.kickoffDynamics.day[i],duration:matchDuration(m),confidence:{expected:i?1-expected:expected,
        goals:sign*(m.homeScore!-m.awayScore!),shootout:sign*((m.homePen??0)-(m.awayPen??0)),
        rivalry:nationalRivalry(...ids as [string,string]),progression:!!winner&&winner===id&&m.leg!==1&&(knockoutStages.includes(m.stage)||!!m.tieWinnerId)}})
    }
    if(named||m.kickoffDynamics&&!m.unrated&&!m.awardedScore)n.workloads=[...log.filter(w=>w.key!==key),entry]
  }
}

export function fixtureDateKey(m:Match,year:number){
  return m.fixtureDate??fixtureYear(m,year)+'-01-01';
}

// A standalone user can select a later matchday without advancing either
// team's earlier fixtures. Treat that selection as a reservation too.
export function earlierGroupFixture(t:Tournament,m:Match):boolean{
  const group=t.groups.find(g=>g.matches.includes(m))??fixtureTie(t,m).group;
  return !!group?.matches.some(other=>{
    if(other.played||!other.homeId||!other.awayId||other===m||
      ![other.homeId,other.awayId].some(id=>id===m.homeId||id===m.awayId))return false;
    if(other.fixtureDate&&m.fixtureDate)return other.fixtureDate<m.fixtureDate;
    const delta=fixtureYear(other,t.year)-fixtureYear(m,t.year);
    return delta<0||delta===0&&(other.matchday??1)<(m.matchday??1);
  });
}

export function clearResult(m:Match):Match{
  const {id,homeId,awayId,stage,matchYear,matchday,slotIndex,groupName,zoneName,seeded1954,timelineGroup,unrated,awardedScore}=m;
  return {centralVenue:m.centralVenue,leg:m.leg,firstLegId:m.firstLegId,fixtureDate:m.fixtureDate,projectedFixtureDate:m.projectedFixtureDate,originalFixtureDate:m.originalFixtureDate,id,homeId,awayId,stage,matchYear,matchday,slotIndex,groupName,zoneName,seeded1954,timelineGroup,unrated,awardedScore,
    homeScore:null,awayScore:null,played:false};
}

export function lineupConflict(t:Tournament,m:Match,nations:TimelineState['nations']){
  return Object.entries(m.stats?.lineups??{}).some(([team,players])=>{
    if(players.some(p=>(t.suspendedPlayerKeys?.[team+'::'+p.name]??0)>0))return true;
    if(!m.sheets)return false;
    // During a refresh the original workload is still in the log. During
    // a score correction the affected workloads have already been removed.
    const log=nations[team].workloads??[];
    const index=m.workloadKey?log.findIndex(w=>w.key===m.workloadKey):-1;
    const prior=index<0?log:log.slice(0,index);
    const day=index<0?matchDay(fixtureYear(m,t.year),m.fixtureDate,prior.at(-1)?.day):log[index].day;
    const form=formFrom(prior);
    return players.some(p=>p.playerId&&form[canonicalPlayerId(p.playerId)]?.until>day);
  });
}

export function recordedScore(m:Match):FixedResult{
  return {score:[m.homeScore!,m.awayScore!],regulation:m.wentToExtraTime?m.regulation:undefined,
    kicks:m.homePen!=null?[m.homePen,m.awayPen!]:undefined,
    replay:m.replayScore?.split(' ')[0].split('-').map(Number) as FixedResult['replay'],
    lots:m.tieWinnerId??m.winnerId??undefined};
}

export function createFixtureEngine({
  computeMatchEloAndNarrative, computeGroupStandings, simulateMatch, tournamentFixture, getTournamentHostIds, applyMatchPrestigeBoost,
  getAllTournamentMatches, applyDisciplinaryCardUpdates, resolveFinalsGroupPlayoffs,
  isZoneQualifyingDone, pendingReview, advanceReviewedZone, drawQualificationPlayoffs,
  propagateQualificationPlayoffs, finalizeQualificationsAndDrawFinals, startFinalRounds,
  needsFinalsSecondGroupStage, refreshProjectedFinals, propagateKnockoutWinners, applyStageTransitionCardAmnesty,
  updateLeagueMovement, finalizeTournamentSummary
}:Operations){
  // Only mutate the transaction's detached nation records. Journal actual
  // changes after caps, so score corrections can reverse them precisely.
  function recordFixture(t:Tournament,match:Match,nations:TimelineState['nations'],conf?:Confederation,ledgers?:WeakSet<object>):Tournament{
    if(!match.played||match.effects||match.awardedScore||match.sharedFrom)return t;
    const home=nations[match.homeId!],away=nations[match.awayId!];
    recordWorkload(t,match,nations)
    const h=home.elo,a=away.elo,hp=home.tempPrestigeBoost??0,ap=away.tempPrestigeBoost??0;
    home.elo=clampElo(h+(match.eloDeltaHome??0));
    away.elo=clampElo(a+(match.eloDeltaAway??0));
    applyMatchPrestigeBoost(nations,match,fixtureYear(match,t.year));
    const order=(t.resultSequence??0)+1;
    match.effects={order,home:home.elo-h,away:away.elo-a,homePrestige:(home.tempPrestigeBoost??0)-hp,awayPrestige:(away.tempPrestigeBoost??0)-ap};
    const initialDiscipline=t.initialDiscipline??(!t.resultSequence&&!getAllTournamentMatches(t).some(x=>x.played&&x.homeId&&x.awayId&&!x.awardedScore)?
      {suspendedPlayerKeys:{...t.suspendedPlayerKeys},yellowCardCounts:{...t.yellowCardCounts}}:undefined);
    const next=applyDisciplinaryCardUpdates(t,match,{confederation:conf,ledgers});
    return {...next,resultSequence:order,initialDiscipline};
  }

  function playFixture(t:Tournament,m:Match,nations:TimelineState['nations'],settings:SimSettings,
    group?:TournamentGroup,conf?:Confederation,fixed?:FixedResult,regulationOnly?:FixedResult['score'],ledgers?:WeakSet<object>):{t:Tournament;match:Match}{
    if(m.played||m.predetermined||!m.homeId||!m.awayId) return {t,match:m};
    const home=nations[m.homeId],away=nations[m.awayId];
    if(!home||!away) return {t,match:m};
    const {tie,knockout}=group ? tieFor(group,m,conf) : fixtureTie(t,m);
    const bans=new Set(Object.entries(t.suspendedPlayerKeys??{}).filter(([,n])=>n>0).map(([k])=>k));
    const {updatedMatch:match}=simulateMatch(tournamentFixture(t,m),nations,getTournamentHostIds(t),t.year,settings,
      !m.replayOf&&knockout,t.type,bans,t.strengthSnapshot,m.replayOf?{}:tie,fixed,regulationOnly);
    if(!match.played||match.awardedScore) return {t,match};
    const updated=recordFixture(t,match,nations,conf,ledgers);
    if(!m.replayOf&&match.decidedBy==='REPLAY'&&match.replayScore){
      const [rh,ra]=match.replayScore.split(' ')[0].split('-').map(Number);
      const replay:Match={id:m.id+'__replay',stage:m.stage,replayOf:m.id,groupName:'Replay · '+(m.groupName??m.stage),
        homeId:m.homeId,awayId:m.awayId,matchYear:fixtureYear(match,t.year),played:false,homeScore:null,awayScore:null,unrated:m.unrated};
      const result=playFixture(updated,replay,nations,settings,undefined,conf,{score:[rh,ra]},undefined,ledgers);
      match.replay=result.match;
      match.replay.synthetic=fixed?true:undefined;
      if(rh===ra) match.replay.lotWinnerId=match.tieWinnerId??match.winnerId??undefined;
      return {t:result.t,match};
    }
    return {t:updated,match};
  }

  // Retain the report, including the original match conditions. Only the live
  // rating gap and capped transfers change when an earlier result is corrected.
  function recalculateReport(old:Match,nations:TimelineState['nations']):Match{
    const match={...old,cards:old.cards?.map(c=>c.type==='RED'?{...c,banLength:c.banLength??1}:{...c})};
    // A correction has already reversed this entry. The replacement needs
    // its own journal, whereas a second commit of the same report is inert.
    delete match.effects;
    const ctx=old.ratingContext;
    if(!ctx) return match; // Legacy fixtures only have their recorded deltas.
    const home=nations[old.homeId!],away=nations[old.awayId!];
    const correction=(ctx.liveGapCorrection??0)+(home.elo-ctx.home)-(away.elo-ctx.away);
    const ratingContext={...ctx,home:home.elo,away:away.elo,liveGapCorrection:correction};
    const {eloDeltaHome,eloDeltaAway,isUpset,narrative}=computeMatchEloAndNarrative(
      match,home,away,old.homeScore!,old.awayScore!,
      old.homePen??null,old.awayPen??null,ctx.effectiveHome,ctx.effectiveAway,ctx.reversion,
      old.decidedBy,old.replayScore,old.winnerId,ctx.multiplier,correction);
    return {...match,eloDeltaHome,eloDeltaAway,isUpset,ratingContext,narrative:old.tieWinnerId?old.narrative:narrative};
  }

  // Run inside the same transaction as the correction. Never transfer a score
  // to different opponents or play a previously pending round.
  function recalculateFixture(t:Tournament,slot:Match,old:Match,settings:SimSettings,nations:TimelineState['nations'],
    currentGroup?:TournamentGroup,currentConf?:Confederation){
    const fixture=currentGroup?undefined:fixtureTie(t,slot);
    const group=currentGroup??fixture?.group;
    const conf=currentConf??fixture?.zone?.confederation;
    const {tie,knockout}=fixture??tieFor(group,slot,conf);
    if(slot.homeId!==old.homeId||slot.awayId!==old.awayId)
      return playFixture(t,slot,nations,settings,group,conf);

    // Rest rules may move a reserved fixture. At activation use the actual
    // kickoff day, including for undated national matchdays, so the next
    // fixture recovers from the correct workload and confidence timestamps.
    if(!old.effects&&old.kickoffDynamics){
      const context=(id:string)=>{
        const log=nations[id].workloads;
        const day=matchDay(fixtureYear(slot,t.year),slot.fixtureDate,log?.at(-1)?.day);
        return {day,...nationalContext(log,day)};
      };
      const a=context(slot.homeId!),b=context(slot.awayId!);
      old={...old,kickoffDynamics:{day:[a.day,b.day],morale:[a.morale,b.morale],fatigue:[a.fatigue,b.fatigue]}};
    }
    if(slot.fixtureDate&&slot.fixtureDate!==old.fixtureDate){
      old={...old,fixtureDate:slot.fixtureDate,matchYear:slot.matchYear,originalFixtureDate:slot.originalFixtureDate,
        projectedFixtureDate:slot.projectedFixtureDate};
    }
    const match=recalculateReport(old,nations);
    const prepared={...slot,venueId:old.venueId,recordedGround:old.recordedGround,matchModel:old.matchModel,...(old.kickoffDynamics?{kickoffDynamics:old.kickoffDynamics}:{}),
      ratingContext:match.ratingContext,strengthBreakdown:old.strengthBreakdown};
    const fixed=recordedScore(old);
    if(tie.first){
      const rules=decision(slot,t.type,t.year,knockout,tie);
      const regulation=old.regulation??fixed.score;
      const required=rules.required(...regulation);
      const hadDecider=old.wentToExtraTime||fixed.kicks||fixed.replay;
      if(!required&&hadDecider)
        return playFixture(t,prepared,nations,settings,group,conf,{score:regulation});
      if(required&&!hadDecider)
        return playFixture(t,prepared,nations,settings,group,conf,undefined,regulation);
      if(!required){
        match.tieWinnerId=rules.margin(...regulation)>0?slot.homeId!:slot.awayId!;
        const level=regulation[0]+tie.first.awayScore! === regulation[1]+tie.first.homeScore!;
        match.narrative=nations[match.tieWinnerId].name+' advance '+(level?'on away goals.':'on aggregate.');
      }
    }
    // Rebuild a report only when its original lineup is no longer eligible.
    if(lineupConflict(t,old,nations))
      return playFixture(t,prepared,nations,settings,group,conf,fixed);
    let next=recordFixture(t,match,nations,conf);
    if(old.replay){
      if(lineupConflict(next,old.replay,nations)){
        const replay=playFixture(next,{...clearResult(old.replay),replayOf:old.id},nations,settings,
          undefined,conf,recordedScore(old.replay));
        match.replay={...replay.match,lotWinnerId:old.replay.lotWinnerId};
        next=replay.t;
      }else{
        match.replay=recalculateReport(old.replay,nations);
        next=recordFixture(next,match.replay,nations,conf);
      }
    }
    return {t:next,match};
  }

  function predetermineFixture(t:Tournament,m:Match,nations:TimelineState['nations'],settings:SimSettings,
    group?:TournamentGroup,conf?:Confederation,fixed?:FixedResult):Match {
    const {predetermined, predictionRevision=0,...slot}=m;
    const revision=predictionRevision+1;
    const home=slot.homeId!,away=slot.awayId!;
    // Keep the existing report generator, including replay and card rolls.
    // Only the two detached nations and private discipline ledger are touched.
    const scratch={...nations,[home]:{...nations[home]},[away]:{...nations[away]}};
    // Aggregate rules need the first leg's provisional score, but only in
    // this detached report generator; actual activation still requires it.
    const first=(group?tieFor(group,m,conf):fixtureTie(t,m)).tie.first;
    const predictionWorld=first?.predetermined?{...t,knockoutMatches:t.knockoutMatches.map(x=>x===first?first.predetermined!:x)}:t;
    const predictionGroup=group&&first?.predetermined?{...group,matches:group.matches.map(x=>x===first?first.predetermined!:x)}:group;
    const report=withPrediction(t.id+'/'+m.id,revision,()=>
      playFixture(predictionWorld,slot,scratch,settings,predictionGroup,conf,fixed).match);
    if(!report.played)throw new Error('Could not resolve future fixture.');
    for(const result of report.replay?[report,report.replay]:[report]){
      delete result.effects;
      delete result.workloadKey;
    }
    return {...slot,predictionRevision:revision,predetermined:report};
  }

  function runFixtures(input:Tournament,source:TimelineState['nations'],settings:SimSettings,cmd:FixtureCommand){
    validateCommand(input,cmd);
    // Private to this command, including replays. A new stage can replace
    // either ledger, so track ownership by identity instead of match number.
    const ledgers = new WeakSet<object>();
    const nations=Object.fromEntries(Object.entries(source).map(([id,n])=>[id,{...n,titles:{...n.titles}}]));
    let t=input,playedCount=0;
    let projectedGroups:Tournament|undefined;
    const {mode,history=[]}=cmd;
    const calendar=cmd.calendar;
    const applied=new Set<string>();
    const dateFor=(m:Match)=>calendar?calendar.dateFor(t,m):fixtureDateKey(m,t.year);
    const future=(m:Match)=>!!cmd.firstUnplayed&&(!!cmd.forcePrediction||!!projectedGroups||!isRealised(dateFor(m),cmd.firstUnplayed)||
      !calendar&&(!!cmd.id||cmd.day!==undefined)&&earlierGroupFixture(t,m));
    const due=(m:Match)=>fixtureDue(m,t.year,cmd)&&(!calendar||dateFor(m)<=calendar.through)&&
      !(m.predetermined&&future(m));
    if(cmd.id&&getAllTournamentMatches(t).some(m=>m.id===cmd.id&&(m.played||m.predetermined&&future(m))))
      return {updatedTournament:input,updatedNations:source,playedCount};
    function play(m:Match,g?:TournamentGroup,conf?:Confederation){
      if(!due(m)) return m;
      if(!canPlayLeg(t,m,future(m))) return m;
      return commit(m,g,conf);
    }
    // Recorded scores are only usable with the actual/projected aggregate
    // context. A missing shootout or incompatible divergent first leg is not
    // an historical result; leave that fixture to the ordinary simulator.
    function historic(m:Match,g?:TournamentGroup,conf?:Confederation){
      const fixed=availableHistoricalResult(t,m);
      if(!fixed)return;
      const {tie,knockout}=g?tieFor(g,m,conf):fixtureTie(t,m);
      const first=tie.first?.predetermined??tie.first;
      try{decision(m,t.type,t.year,knockout,{...tie,first}).validate(fixed);return fixed;}
      catch{return undefined;}
    }
    function commit(m:Match,g?:TournamentGroup,conf?:Confederation){
      if(calendar){
        const date=calendar.dateFor(t,m);
        if(date>calendar.through) return m;
        const matchYear=Number(date.slice(0,4));
        if(m.fixtureDate!==date)m={...m,fixtureDate:date,matchYear,projectedFixtureDate:calendar.publishedDate?.(t,m)!==date,
          originalFixtureDate:m.originalFixtureDate??(m.projectedFixtureDate?undefined:m.fixtureDate)};
        else if(m.matchYear!==matchYear||m.projectedFixtureDate===undefined)m={...m,matchYear,projectedFixtureDate:false};
      }
      if(!m.homeId||!m.awayId||m.played)return m;
      const reserved=cmd.forecastReservations?.get(forecastMatchKey(m));
      if(!m.predetermined&&reserved?.predetermined)m={...m,predetermined:{...reserved.predetermined,fixtureDate:m.fixtureDate,matchYear:m.matchYear,projectedFixtureDate:m.projectedFixtureDate,originalFixtureDate:m.originalFixtureDate},predictionRevision:reserved.predictionRevision};
      if(future(m)){
        if(m.predetermined)return m;
        const fixed=historic(m,g,conf);
        const queued=predetermineFixture(t,m,nations,settings,g,conf,fixed);
        if(fixed&&queued.predetermined)queued.predetermined.historicalScore=true;
        playedCount++;
        cmd.onProgress?.(playedCount);
        return queued;
      }
      let updated=m;
      activateResult(t.id+'/'+m.id,applied,()=>{
        const result=m.predetermined
          ?recalculateFixture(t,clearResult(m),m.predetermined,settings,nations,g,conf)
          :playFixture(t,m,nations,settings,g,conf,calendar?.recordedResult?.(t,m)??(cmd.firstUnplayed?historic(m,g,conf):undefined),undefined,ledgers);
        if(result.match.played){playedCount++;calendar?.onPlayed(result.match);cmd.onProgress?.(playedCount)}
        t=result.t;
        updated=result.match;
      });
      return updated;
    }
    function playGroups(groups:TournamentGroup[],zone?:QualificationZone){
      const copy=groups.map(g=>({...g,matches:[...g.matches]}));
      const days=[...new Set(copy.flatMap(g=>g.matches.filter(due).map(m=>m.matchday??1)))].sort((a,b)=>a-b);
      for(const day of mode==='day'?[cmd.day??days[0]]:days){
        for(const g of copy) for(const [i,m] of g.matches.entries()){
          if((m.matchday??1)===day) g.matches[i]=play(m,zone?g:undefined,zone?.confederation);
        }
      }
      return copy;
    }
    // A group command never runs another group, advances a round or starts a bracket.
    if(mode==='group'){
      const zone=cmd.zone===undefined?undefined:t.qualificationZones?.[cmd.zone];
      const index=cmd.group;
      const groups=cmd.zone===undefined && t.status==='GROUPS' ? t.groups :
        t.status==='QUALIFYING' ? zone?.groups : undefined;
      const selected=groups![index!];
      if(!selected.matches.some(due)) return {updatedTournament:input,updatedNations:source,playedCount};
      const played=playGroups([selected],zone);
      const [finished]=zone?played:resolveFinalsGroupPlayoffs(played,t,nations,settings,commit);
      const updated=groups!.map((g,i)=>i===index?finished:g);
      t=zone?{...t,qualificationZones:t.qualificationZones!.map((z,i)=>i===cmd.zone?{...z,groups:updated}:z)}
        :{...t,groups:updated};
      if(cmd.firstUnplayed&&!zone)t=refreshProjectedFinals(t,nations,settings);
      return {updatedTournament:t,updatedNations:nations,playedCount};
    }
    if(t.status==='QUALIFYING'&&t.qualificationZones){
      let zones=t.qualificationZones;
      if(mode!=='playoffs'&&mode!=='round'){
        for(let pass=0;pass<12;pass++){
          let changed=false;
          zones=zones.map((z,i)=>{
            if((cmd.zone!==undefined&&cmd.zone!==i)||isZoneQualifyingDone(z)) return z;
            const current={...z,groups:playGroups(z.groups,z)};
            if(mode==='day'||(pendingReview(current)&&mode!=='instant')) return current;
            let next=cmd.forecastReservations?withQualificationProjectionDraw(t,'zone/'+z.id+'/'+(z.currentRound??1),()=>advanceReviewedZone(current,t,nations,history,true)):advanceReviewedZone(current,t,nations,history,true);
            if(next!==current){
              if(next.currentRound!==current.currentRound){
                const projected=cmd.forecastPath?.qualificationZones?.find(x=>x.id===next.id);
                const groups=projected?.currentRound===next.currentRound?projected?.groups:projected?.completedRounds?.find(r=>r.round===next.currentRound)?.groups;
                next={...next,groups:reuseDrawGroups(next.groups,groups)};
              }
              changed=true;
            }
            return next;
          });
          t={...t,qualificationZones:zones};
          if(!changed||mode==='day'||mode==='zone'||zones.some(pendingReview)) break;
        }
      }
      if(zones.every(z=>isZoneQualifyingDone(z)||cmd.forcePrediction&&(z.currentRound??1)>=(z.totalRounds??1)&&z.groups.every(g=>g.matches.every(m=>m.played||m.predetermined)))&&!zones.some(pendingReview)){
        if(mode==='instant'&&t.playoffPhase==='PENDING'&&!cmd.forcePrediction){
          t=cmd.forecastReservations?withQualificationProjectionDraw(t,'playoffs',()=>drawQualificationPlayoffs(t,nations,history)):drawQualificationPlayoffs(t,nations,history);
          const projected=cmd.forecastPath?.playoffMatches;
          if(projected&&t.playoffMatches){
            const slots=propagateQualificationPlayoffs(projected,false);
            const entrants=(matches:Match[])=>matches.flatMap(m=>[m.homeId,m.awayId].filter((id):id is string=>!!id));
            if(slots.length===t.playoffMatches.length&&sameField(entrants(slots),entrants(t.playoffMatches)))t={...t,playoffMatches:slots};
          }
        }
        if(t.playoffPhase==='ACTIVE'&&['window','instant','playoffs','round'].includes(mode)){
          let po=propagateQualificationPlayoffs(t.playoffMatches??[],!!cmd.forcePrediction);
          for(const prefix of ['PS_','PF_']){
            if(!po.some(m=>m.id.startsWith(prefix)&&due(m))) continue;
            po=propagateQualificationPlayoffs(po.map(m=>m.id.startsWith(prefix)?play(m):m),!!cmd.forcePrediction);
            if(mode==='round') break;
          }
          t={...t,playoffMatches:po,playoffPhase:po.every(m=>m.played)?'DONE':'ACTIVE'};
        }
        if(mode==='instant'&&!cmd.forcePrediction&&t.playoffPhase!=='ACTIVE'&&t.playoffPhase!=='PENDING'){
          t=cmd.forecastReservations?withQualificationProjectionDraw(t,'finals',()=>finalizeQualificationsAndDrawFinals(t,nations,history)):finalizeQualificationsAndDrawFinals(t,nations,history);
          if(t.status==='GROUPS'&&cmd.forecastPath)t={...t,groups:reuseDrawGroups(t.groups,cmd.forecastPath.firstStageGroups??cmd.forecastPath.groups)};
        }
      }
    }
    for(let pass=0;pass<2&&t.status==='GROUPS';pass++){
      const played=playGroups(t.groups);
      const groups=resolveFinalsGroupPlayoffs(played,t,nations,settings,commit);
      t={...t,groups};
      if(mode==='instant'){
        const second=needsFinalsSecondGroupStage(t);
        t=cmd.forecastReservations&&second?withPrediction(t.id+'/projected-second-groups',0,()=>startFinalRounds(t,nations)):startFinalRounds(t,nations);
        if(second&&t.firstStageGroups?.length&&cmd.forecastPath?.firstStageGroups?.length&&t.status==='GROUPS')
          t={...t,groups:reuseDrawGroups(t.groups,cmd.forecastPath.groups)};
      }
      else{
        if(mode==='window'&&needsFinalsSecondGroupStage(t)&&t.year<=(cmd.maxYear??Infinity)) t=startFinalRounds(t,nations);
        break;
      }
    }
    // Manual draws may use completed reservations without marking the
    // group phase realised. The live calendar still activates groups first.
    if(cmd.firstUnplayed&&t.status==='GROUPS'){
      const hadDraw=input.status==='GROUPS'&&!!input.knockoutMatches.length;
      const advanceDraw=mode==='instant'||mode==='round'||mode==='all'&&hadDraw;
      if(advanceDraw&&t.groups.every(g=>g.matches.every(m=>m.played)))t=startFinalRounds(t,nations);
      else{
        t=refreshProjectedFinals(t,nations,settings);
        if(t.knockoutMatches.length&&advanceDraw){
          projectedGroups=t;
          t={...t,status:'KNOCKOUT'};
        }
      }
    }
    if(t.status==='KNOCKOUT'){
      // A legacy 1957 save can have a third-place placeholder with no opponent.
      const fixtures=t.type==='AFCON'&&t.year===1957?
        t.knockoutMatches.filter(m=>m.stage!=='THIRD'||m.played||m.homeId&&m.awayId):t.knockoutMatches;
      let ko=propagateKnockoutWinners(fixtures);
      // A projected entrant is ready for more predictions, but never for a
      // live kickoff before the fixtures supplying its entrants are realised.
      const playKnockout=(m:Match)=>{
        if(!future(m)&&ko.some(x=>x.predetermined)){
          const actual=propagateCnlExtras(propagateKnockoutWinners(ko,false),false).find(x=>x.id===m.id);
          if(actual&&(actual.homeId!==m.homeId||actual.awayId!==m.awayId))return m;
        }
        return play(m);
      };
      if(t.type==='CONCACAF_NATIONS_LEAGUE')ko=propagateCnlExtras(ko);
      let playedMovement=false;
      for(const leg of [1,2]){
        t={...t,knockoutMatches:ko};
        const before=playedCount;
        ko=ko.map(m=>m.stage==='PLAYOFF'&&m.matchday===leg?playKnockout(m):m);
        if(t.type==='CONCACAF_NATIONS_LEAGUE')ko=propagateCnlExtras(ko);
        if(playedCount>before){
          playedMovement=true;
          if(!['all','instant','window'].includes(mode)) break;
        }
      }
      for(const stage of knockoutStages){
        if(playedMovement&&!['all','instant','window'].includes(mode)) break;
        if(!ko.some(m=>m.stage===stage&&due(m)&&m.homeId&&m.awayId)) continue;
        const stages=stage==='THIRD'&&!ko.some(m=>m.stage==='FINAL'&&m.leg)?['THIRD','FINAL']:[stage];
        if(ko.some(m=>m.stage===stage&&(m.leg||m.id.startsWith('QF_first_')))){
          for(const leg of [1,2]){
            t={...t,knockoutMatches:ko};
            const before=playedCount;
            ko=ko.map(m=>m.stage===stage&&m.matchday===leg?playKnockout(m):m);
            if(playedCount>before&&!['instant','all','window'].includes(mode)) break;
          }
          ko=propagateKnockoutWinners(ko);
        }else ko=propagateKnockoutWinners(ko.map(m=>stages.includes(m.stage)?playKnockout(m):m));
        if(stage==='QF'&&ko.filter(m=>m.stage==='QF').every(m=>m.played)) t=applyStageTransitionCardAmnesty(t,'AFTER_QF');
        if(mode!=='all'&&mode!=='instant'&&mode!=='window') break;
      }
      if(!playedCount&&input.status==='KNOCKOUT'&&cmd.firstUnplayed&&ko.length===input.knockoutMatches.length&&ko.every((m,i)=>m.homeId===input.knockoutMatches[i]?.homeId&&m.awayId===input.knockoutMatches[i]?.awayId&&m.predetermined===input.knockoutMatches[i]?.predetermined))
        return {updatedTournament:input,updatedNations:source,playedCount};
      if(projectedGroups)return {updatedTournament:{...projectedGroups,knockoutMatches:ko},updatedNations:nations,playedCount};
      if(t.type==='CONCACAF_NATIONS_LEAGUE')ko=[...ko,...cnlPrelims({...t,knockoutMatches:ko},nations,g=>computeGroupStandings(g,nations,t.year,t.type))];
      t=updateLeagueMovement({...t,knockoutMatches:ko});
      if(!ko.some(m=>m.stage==='PLAYOFF'&&!m.played)&&ko.some(m=>m.stage==='FINAL'&&m.leg!==1&&m.played)&&!ko.some(m=>m.stage==='THIRD'&&!m.played&&m.homeId&&m.awayId))
        t=finalizeTournamentSummary(t,nations);
    }
    return {updatedTournament:t,updatedNations:nations,playedCount};
  }

  return {playFixture,recordFixture,runFixtures,predetermineFixture,recalculateFixture};
}
