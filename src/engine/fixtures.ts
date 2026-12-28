import {cnlPrelims,propagateCnlExtras} from './concacafNationsLeague';
import type {Confederation,Match,QualificationZone,SimSettings,TimelineState,Tournament,TournamentGroup} from '../types';
import {fixtureTie,tieFor,type FixedResult} from './resultRules';
import {fixtureYear,workload,matchDay,type PlayerReport} from './management'
import {expectation,nationalRivalry} from './matchDynamics';
import {matchDuration} from './matchDuration'
import {clampElo} from '../data/historicalStrengths';

const modes=['group','day','zone','all','window','instant','round','playoffs'] as const;
export type FixtureCommand={
  mode:typeof modes[number];
  onProgress?:(played:number)=>void;
  zone?:number; group?:number; id?:string; day?:number; maxYear?:number; history?:Tournament[];
  calendar?: {through:string; dateFor:(t:Tournament,m:Match)=>string; onPlayed:(m:Match)=>void; publishedDate?:(t:Tournament,m:Match)=>string|undefined; recordedResult?:(t:Tournament,m:Match)=>FixedResult|undefined};
};
export const knockoutStages:Match['stage'][]=['R128','R64','R32','R16','QF','SF','THIRD','FINAL'];


export function fixtureDue(m:Match,year:number,cmd:FixtureCommand){
  return !m.played && (!cmd.id||m.id===cmd.id) && fixtureYear(m,year)<=(cmd.maxYear??Infinity);
}

export function canPlayLeg(t:Tournament,m:Match){
  if(m.leg===2 || (m.matchday===2 && (m.id.startsWith('UNL_') ||
    m.stage==='QF' && t.knockoutMatches.some(x=>x.id.startsWith('QF_first_')))))
    return fixtureTie(t,m).tie.first?.played===true;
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
    if(named||m.kickoffDynamics&&!m.unrated&&!m.awardedScore)n.workloads=[...(m.kickoffDynamics?log.filter(w=>w.key!==key):log),entry]
  }
}

export function createFixtureEngine({
  computeGroupStandings, simulateMatch, tournamentFixture, getTournamentHostIds, applyMatchPrestigeBoost,
  getAllTournamentMatches, applyDisciplinaryCardUpdates, resolveFinalsGroupPlayoffs,
  isZoneQualifyingDone, pendingReview, advanceReviewedZone, drawQualificationPlayoffs,
  propagateQualificationPlayoffs, finalizeQualificationsAndDrawFinals, startFinalRounds,
  needsFinalsSecondGroupStage, propagateKnockoutWinners, applyStageTransitionCardAmnesty,
  updateLeagueMovement, finalizeTournamentSummary
}:Operations){
  // Only mutate the transaction's detached nation records. Journal actual
  // changes after caps, so score corrections can reverse them precisely.
  function recordFixture(t:Tournament,match:Match,nations:TimelineState['nations'],conf?:Confederation,ledgers?:WeakSet<object>):Tournament{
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
    if(m.played||!m.homeId||!m.awayId) return {t,match:m};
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

  function runFixtures(input:Tournament,source:TimelineState['nations'],settings:SimSettings,cmd:FixtureCommand){
    validateCommand(input,cmd);
    // Private to this command, including replays. A new stage can replace
    // either ledger, so track ownership by identity instead of match number.
    const ledgers = new WeakSet<object>();
    const nations=Object.fromEntries(Object.entries(source).map(([id,n])=>[id,{...n,titles:{...n.titles}}]));
    let t=input,playedCount=0;
    const {mode,history=[]}=cmd;
    const calendar=cmd.calendar;
    const due=(m:Match)=>fixtureDue(m,t.year,cmd)&&(!calendar||calendar.dateFor(t,m)<=calendar.through);
    function play(m:Match,g?:TournamentGroup,conf?:Confederation){
      if(!due(m)) return m;
      if(!canPlayLeg(t,m)) return m;
      return commit(m,g,conf);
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
      const result=playFixture(t,m,nations,settings,g,conf,calendar?.recordedResult?.(t,m),undefined,ledgers);
      if(result.match.played){playedCount++;calendar?.onPlayed(result.match);cmd.onProgress?.(playedCount)}
      t=result.t;
      return result.match;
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
            const next=advanceReviewedZone(current,t,nations,history,true);
            if(next!==current) changed=true;
            return next;
          });
          t={...t,qualificationZones:zones};
          if(!changed||mode==='day'||mode==='zone'||zones.some(pendingReview)) break;
        }
      }
      if(zones.every(isZoneQualifyingDone)&&!zones.some(pendingReview)){
        if(mode==='instant'&&t.playoffPhase==='PENDING') t=drawQualificationPlayoffs(t,nations,history);
        if(t.playoffPhase==='ACTIVE'&&['window','instant','playoffs','round'].includes(mode)){
          let po=propagateQualificationPlayoffs(t.playoffMatches??[]);
          for(const prefix of ['PS_','PF_']){
            if(!po.some(m=>m.id.startsWith(prefix)&&due(m))) continue;
            po=propagateQualificationPlayoffs(po.map(m=>m.id.startsWith(prefix)?play(m):m));
            if(mode==='round') break;
          }
          t={...t,playoffMatches:po,playoffPhase:po.every(m=>m.played)?'DONE':'ACTIVE'};
        }
        if(mode==='instant'&&t.playoffPhase!=='ACTIVE'&&t.playoffPhase!=='PENDING') t=finalizeQualificationsAndDrawFinals(t,nations,history);
      }
    }
    for(let pass=0;pass<2&&t.status==='GROUPS';pass++){
      const played=playGroups(t.groups);
      const groups=resolveFinalsGroupPlayoffs(played,t,nations,settings,commit);
      t={...t,groups};
      if(mode==='instant') t=startFinalRounds(t,nations);
      else{
        if(mode==='window'&&needsFinalsSecondGroupStage(t)&&t.year<=(cmd.maxYear??Infinity)) t=startFinalRounds(t,nations);
        break;
      }
    }
    if(t.status==='KNOCKOUT'){
      // A legacy 1957 save can have a third-place placeholder with no opponent.
      const fixtures=t.type==='AFCON'&&t.year===1957?
        t.knockoutMatches.filter(m=>m.stage!=='THIRD'||m.played||m.homeId&&m.awayId):t.knockoutMatches;
      let ko=propagateKnockoutWinners(fixtures);
      if(t.type==='CONCACAF_NATIONS_LEAGUE')ko=propagateCnlExtras(ko);
      let playedMovement=false;
      for(const leg of [1,2]){
        t={...t,knockoutMatches:ko};
        const before=playedCount;
        ko=ko.map(m=>m.stage==='PLAYOFF'&&m.matchday===leg?play(m):m);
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
            ko=ko.map(m=>m.stage===stage&&m.matchday===leg?play(m):m);
            if(playedCount>before&&!['instant','all','window'].includes(mode)) break;
          }
          ko=propagateKnockoutWinners(ko);
        }else ko=propagateKnockoutWinners(ko.map(m=>stages.includes(m.stage)?play(m):m));
        if(stage==='QF'&&ko.filter(m=>m.stage==='QF').every(m=>m.played)) t=applyStageTransitionCardAmnesty(t,'AFTER_QF');
        if(mode!=='all'&&mode!=='instant'&&mode!=='window') break;
      }
      if(t.type==='CONCACAF_NATIONS_LEAGUE')ko=[...ko,...cnlPrelims({...t,knockoutMatches:ko},nations,g=>computeGroupStandings(g,nations,t.year,t.type))];
      t=updateLeagueMovement({...t,knockoutMatches:ko});
      if(!ko.some(m=>m.stage==='PLAYOFF'&&!m.played)&&ko.some(m=>m.stage==='FINAL'&&m.leg!==1&&m.played)&&!ko.some(m=>m.stage==='THIRD'&&!m.played&&m.homeId&&m.awayId))
        t=finalizeTournamentSummary(t,nations);
    }
    return {updatedTournament:t,updatedNations:nations,playedCount};
  }

  return {playFixture,recordFixture,runFixtures};
}
