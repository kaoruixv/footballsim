import {withoutForecast,phaseMatches,syncForecast} from './phaseForecast';
import {activateNationalResults} from './timelineCommands';
import {isRealised} from './temporal';
import {nationalReport,recordWorkload,clearResult,recordedScore,lineupConflict,fixtureDateKey,earlierGroupFixture} from './fixtures'
import {fixtureYear,position,workload} from './management';
import {reachableShootout} from './shootout';
import {continueTimeline} from './simulationContext';
import type {Match,TimelineState,Tournament,TournamentGroup} from '../types';
import {decision,fixtureTie,type FixedResult} from './resultRules';
import {matchDuration} from './matchDuration';
import {computeAnnualPlayerRatingUpdates,getSquadForNation,matchAward} from './squads';
import {recalculateFixture,predetermineFixture,updateLeagueMovement,finalizeTournamentSummary,getAllTournamentMatches,knockoutStages,playFixture,
  propagateKnockoutWinners,propagateQualificationPlayoffs,resolveFinalsGroupPlayoffs,refreshProjectedFinals,rebuildPhaseForecast,
  groupShootout,getTournamentHostIds,simulateMatch,restoreDiscipline,revertMatchEloForReset} from './simulator';

export function resetPreview(fixtures:Match[]){
  const played=fixtures.filter(m=>m.played&&m.homeId&&m.awayId&&!m.awardedScore);
  return `Reset ${played.length} played fixtures and reverse their recorded rating, prestige and discipline effects?`+
    (played.some(m=>!m.effects&&!m.unrated)?' Earlier saves may lack exact capped changes and prestige history.':'');
}

export function reconcilePlayerRatings(state:TimelineState){
  const base=state.ratingBaseline;
  if(!base) return state;
  const editions=[...state.tournaments,...state.abandonedTournaments??[],...state.ongoingTournaments??[],
    ...state.activeTournament?[state.activeTournament]:[]].filter(t=>t.type!=='CUSTOM'||t.customConfig?.affectRatings!==false);
  let offsets=base.offsets;
  for(let y=base.year;y<(state.lastDriftYear??state.currentYear);y++)
    offsets=computeAnnualPlayerRatingUpdates(editions,y,offsets);
  return {...state,playerRatingOffsets:offsets};
}

export function abandonWithRecord(state:TimelineState):TimelineState{
  const t=state.activeTournament;
  if(!t||t.status==='FINISHED') return state;
  const record={...t,headline:'Abandoned · played results retained',totalGoals:getAllTournamentMatches(t)
    .reduce((n,m)=>n+(m.homeScore??0)+(m.awayScore??0),0)};
  return {...state,activeTournament:null,ongoingTournaments:state.ongoingTournaments?.filter(o=>o.id!==t.id),
    abandonedTournaments:[...state.abandonedTournaments??[],record]};
}

export function rollbackTournament(state:TimelineState){
  const t=state.activeTournament;
  if(!t) return state;
  const nations={...state.nations};
  revertMatchEloForReset(getAllTournamentMatches(t),nations);
  return reconcilePlayerRatings({...state,nations,activeTournament:null,ongoingTournaments:state.ongoingTournaments?.filter(o=>o.id!==t.id)});
}

export function planChange(t:Tournament,m:Match){
  const {zone,group,tie,knockout}=fixtureTie(t,m);
  const rules=decision(m,t.type,t.year,knockout,!m.played&&tie.first?.predetermined?{...tie,first:tie.first.predetermined}:tie);
  function validateEdit(fixed:FixedResult){
    rules.validate(fixed);
    // Keep imported score-only results accessible without inventing kicks.
    if(fixed.kicks&&!reachableShootout(fixed.kicks)&&!sameScore(m,fixed))
      throw new Error('This shootout would have ended earlier. Check the kick totals.');
  }
  const finalGroup=t.groups.find(g=>g.matches.includes(m));
  const ko=t.knockoutMatches.includes(m);
  const playoff=t.playoffMatches?.includes(m);
  const editable=ko||finalGroup&&t.status==='GROUPS'||
    t.status==='QUALIFYING'&&(playoff||zone&&!['ACTIVE','DONE'].includes(t.playoffPhase??''));
  const reason=t.type==='CONCACAF_NATIONS_LEAGUE'&&ko?'This CNL round feeds multiple tournaments; edit before generating the knockout bracket.':m.sharedFrom?'Shared 2004 Nations Cup and World Cup qualifier. Ratings were recorded once.':m.replayOf?'Edit the replay score from the original match.':!editable?'This round has already fed a later draw. Open an earlier save to change it.':
    !m.homeId||!m.awayId?'Waiting for both teams.':m.awardedScore||m.resolution?'Administrative awards are read-only.':
    rules.blocked?'Play the first leg before the return fixture.':'';
  const affected=new Set<Match>([m]);
  const sides=new Set([m.homeId,m.awayId].filter(Boolean));
  const pool=group?.matches??finalGroup?.matches??(ko?t.knockoutMatches:t.playoffMatches??[]);
  // Old saves use fixture order. New saves also track out-of-order play.
  const order=(x:Match)=>x.effects?.order??(pool.indexOf(x)-pool.length);
  for(const x of [...pool].sort((a,b)=>order(a)-order(b))){
    if(!m.played||x===m||!x.played||x.awardedScore||x.sharedFrom||x.resolution||!x.homeId||!x.awayId) continue;
    const later=m.id.startsWith('UNL_')?m.matchday===1&&x.id===m.id.replace(/_1$/,'_2'):ko?x.firstLegId===m.id||x.id===m.id.replace('QF_first_','QF_')||knockoutStages.indexOf(x.stage)>knockoutStages.indexOf(m.stage):
      playoff?x.id===m.id.replace(/^PS_/,'PF_').replace(/^(PF_\d+)[ab]$/,'$1'):order(x)>order(m);
    if(later&&(sides.has(x.homeId)||sides.has(x.awayId)||finalGroup&&x.stage==='PLAYOFF')){
      affected.add(x);
      if(x.homeId) sides.add(x.homeId);
      if(x.awayId) sides.add(x.awayId);
    }
  }
  return {rules,validateEdit,reason,affected,zone,group,finalGroup,ko,playoff,tie,knockout};
}

function replaceFixtures(t:Tournament,replace:(m:Match)=>Match|null):Tournament{
  const map=(list:Match[])=>list.map(replace).filter((m):m is Match=>m!==null);
  const groups=(list:TournamentGroup[])=>list.map(g=>({...g,matches:map(g.matches)}));
  return {...t,groups:groups(t.groups),qualificationZones:t.qualificationZones?.map(z=>({...z,groups:groups(z.groups)})),
    playoffMatches:t.playoffMatches&&map(t.playoffMatches),knockoutMatches:map(t.knockoutMatches)};
}

// Rebuild reports in fixture order so the new cards replace the old bans.
// Only a newly ineligible lineup needs a fresh report in a later match.
function refreshStats(state:TimelineState,t:Tournament,target:Match){
  const revised=new Map<Match,Match>();
  const affectedTeams=new Set<string>();
  let nations=state.nations;
  const discipline=restoreDiscipline(t,(before,old)=>{
    const ids=[old.homeId!,old.awayId!];
    if(old!==target&&(!ids.some(id=>affectedTeams.has(id))||!lineupConflict(before,old,nations)))return old;
    const bans=new Set(Object.keys(before.suspendedPlayerKeys??{}));
    const {tie,knockout}=fixtureTie(t,old);
    // Use the recorded team sheets and fitness at kickoff, not today's team plan.
    const atKickoff={...nations};
    const teams:import('./management').Management['teams']={};
    for(const id of ids){
      const side=nations[id];
      const index=side.workloads?.findIndex(w=>w.key===old.workloadKey)??-1;
      if(index>=0)atKickoff[id]={...side,workloads:side.workloads!.slice(0,index)};
      if(old.sheets)teams[id]={...old.sheets[id],starters:old.stats?.lineups?.[id]?.filter(a=>!a.on).map(a=>a.playerId!)};
    }
    const settings={...state.settings,management:old.sheets?{enabled:true,teams}:undefined};
    const {updatedMatch:report}=simulateMatch(old,atKickoff,getTournamentHostIds(t),t.year,settings,
      !old.replayOf&&knockout,t.type,bans,t.strengthSnapshot,tie,{...recordedScore(old),regenerate:true});
    // Scores, deciders, venues and rating effects are already committed.
    const {goals,cards,penalties,shootout,shootoutPools,sheets,formations,stats}=report;
    if(stats&&old.stats)stats.attendance=old.stats.attendance;
    const match={...old,goals,cards,penalties,shootout,shootoutPools,sheets,formations,stats,synthetic:true};
    revised.set(old,match);
    for(const id of ids){
      affectedTeams.add(id);
      const side=nations[id];
      if(!old.workloadKey||!side.workloads||!sheets)continue;
      if(nations===state.nations)nations={...nations};
      nations[id]={...side,workloads:side.workloads.map(w=>w.key===old.workloadKey
        ?(w.confidence?{...w,...workload(w.key,w.day,id,nationalReport(match))}:workload(w.key,w.day,id,nationalReport(match))):w)};
    }
    return match;
  });
  if(!revised.has(target))throw new Error('Could not regenerate this fixture.');
  const updated=replaceFixtures(discipline,old=>{
    const match=revised.get(old)??old;
    return old.replay&&revised.has(old.replay)?{...match,replay:revised.get(old.replay)}:match;
  });
  for(const g of updated.groups){
    const tie=g.rankingShootout;
    if(!tie)continue;
    const match=g.matches.find(m=>m.id===tie.matchId);
    if(match&&[...revised.values()].includes(match))g.rankingShootout=groupShootout(match,t,nations,[tie.home,tie.away]);
  }
  const activeTournament=t.status==='FINISHED'?finalizeTournamentSummary(updated,nations):updated;
  return reconcilePlayerRatings({...state,nations,activeTournament});
}

export function sameScore(m:Match,f:FixedResult){
  const implicitExtra=m.wentToExtraTime&&m.regulation&&(f.kicks||f.replay||f.lots||m.seeded1954);
  const regulation=f.regulation??(implicitExtra?f.score:undefined);
  return m.played&&m.homeScore===f.score[0]&&m.awayScore===f.score[1]&&
    (m.homePen??undefined)===f.kicks?.[0]&&(m.awayPen??undefined)===f.kicks?.[1]&&
    (m.replayScore?.split(' ')[0]??'')===(f.replay?.join('-')??'')&&(!f.lots||f.lots===(m.tieWinnerId??m.winnerId))&&
    (m.wentToExtraTime?m.regulation?.join():undefined)===regulation?.join();
}

// Keep the full-time report intact on a kicks-only correction. Keeper
// credit in the individual award also depends on stops in the shootout.
function correctShootout(m:Match,t:Tournament,nations:TimelineState['nations'],kicks:NonNullable<FixedResult['kicks']>){
  const stats=m.stats;
  const ids=[m.homeId!,m.awayId!];
  if(!stats?.lineups||ids.some(id=>!stats.lineups![id]?.length))return {shootout:[],shootoutPools:undefined};
  const {kicks:shootout,pools:shootoutPools}=groupShootout(m,t,nations,kicks);
  const stops=(list:Match['shootout'])=>list?.filter(k=>k.outcome==='saved').map(k=>k.keeperId).sort().join();
  if(!stats.manOfTheMatch||stops(m.shootout)===stops(shootout))return {shootout,shootoutPools};
  const sides=ids.map((id,i)=>{
    const appearances=stats.lineups![id];
    const roster=getSquadForNation(nations[id],fixtureYear(m,t.year),t.type);
    if(fixtureYear(m,t.year)<2031&&appearances.some(a=>!roster.some(p=>p.id===a.playerId&&p.name===a.name)))return undefined;
    const squad=appearances.map(a=>{
      const known=roster.find(p=>p.id===a.playerId&&p.name===a.name);
      return known??{id:a.playerId??a.name,name:a.name,position:position(a.role??'MF'),rating:65,isReal:false};
    });
    const opponent=ids[1-i];
    return {id,squad,lineup:{appearances},minutes:matchDuration(m),
      shotsFaced:i?stats.homeShotsOnTarget:stats.awayShotsOnTarget,
      conceded:(m.goals??[]).filter(g=>g.teamId===opponent&&!g.isOwnGoal).length};
  });
  if(!sides[0]||!sides[1])return {shootout,shootoutPools};
  const manOfTheMatch=matchAward([sides[0],sides[1]],m.goals??[],[...m.penalties??[],...shootout]);
  return {shootout,shootoutPools,stats:{...stats,manOfTheMatch}};
}

export function changeResult(state:TimelineState,id:string,fixed?:FixedResult,regenerate=false,
  clock?:{firstUnplayed:string;date:string}):TimelineState{
  return continueTimeline(state,prev=>{
    const t=prev.activeTournament;
    if(!t?.projectedPath)return editFixture(prev,id,fixed,regenerate,clock);
    const live=withoutForecast(t);
    const path=t.projectedPath;
    if(phaseMatches(live).some(m=>m.id===id&&m.homeId&&m.awayId)){
      const next=editFixture({...prev,activeTournament:live},id,fixed,regenerate,clock);
      if(next.activeTournament===live)return prev;
      const synced=syncForecast(next.activeTournament!,path);
      return {...next,activeTournament:synced.projectedPath?synced:rebuildPhaseForecast(synced,path,next.nations,next.settings,next.tournaments)};
    }
    const m=phaseMatches(path).find(m=>m.id===id);
    if(!m)throw new Error('Missing projected fixture.');
    const date=clock?.date??fixtureDateKey(m,path.year);
    const next=editFixture({...prev,activeTournament:path},id,fixed,regenerate,{firstUnplayed:'0001-01-01',date});
    return {...prev,activeTournament:syncForecast(live,next.activeTournament!)};
  });
}

function editFixture(state:TimelineState,id:string,fixed:FixedResult|undefined,regenerate:boolean,clock?:{firstUnplayed:string;date:string}):TimelineState{
  const input=state.activeTournament;
  if(!input) throw new Error('No active tournament.');
  const matches=getAllTournamentMatches(input).filter(x=>x.id===id);
  if(matches.length!==1) throw new Error('Ambiguous or missing fixture.');
  const m=matches[0];
  const {validateEdit,reason,affected,group,zone,ko,playoff,finalGroup}=planChange(input,m);
  if(reason) throw new Error(reason);
  if(fixed){
    validateEdit(fixed);
    if(m.predetermined&&!regenerate&&sameScore(m.predetermined,fixed))return state;
    if(sameScore(m,fixed)) return regenerate?refreshStats(state,input,m):state;
    if(regenerate)fixed={...fixed,regenerate:true};
  }
  const firstUnplayed=clock?.firstUnplayed??(state.currentYear+1)+'-01-01';
  if(!m.played&&(ko&&input.status==='GROUPS'||!isRealised(clock?.date??fixtureDateKey(m,input.year),firstUnplayed)||!clock&&earlierGroupFixture(input,m))){
    const slot=clock?{...m,fixtureDate:clock.date,matchYear:Number(clock.date.slice(0,4))}:m;
    const queued=predetermineFixture(input,slot,state.nations,state.settings,group,zone?.confederation,fixed);
    // A changed provisional winner changes only its downstream bracket slots.
    // Never attach an old score to different participating teams.
    let t=replaceFixtures(input,x=>{
      if(x===m)return queued;
      if(ko&&x.predetermined&&(x.firstLegId===m.id||x.id===m.id.replace('QF_first_','QF_')||m.matchday===1&&m.id.startsWith('UNL_')&&x.id===m.id.replace(/_1$/,'_2'))&&
        (m.predetermined?.homeScore!==queued.predetermined?.homeScore||m.predetermined?.awayScore!==queued.predetermined?.awayScore))return clearResult(x);
      return x;
    });
    if(ko)t={...t,knockoutMatches:propagateKnockoutWinners(t.knockoutMatches)};
    else if(playoff)t={...t,playoffMatches:propagateQualificationPlayoffs(t.playoffMatches??[],true)};
    else if(finalGroup)t=refreshProjectedFinals(t,state.nations,state.settings);
    return {...state,activeTournament:t};
  }
  const nations=Object.fromEntries(Object.entries(state.nations).map(([id,n])=>[id,{...n}]));
  revertMatchEloForReset([...affected],nations);
  for(const side of [m.homeId!,m.awayId!]){
    if(!nations[side]) throw new Error('Unknown team.');
  }
  const target={...clearResult(m),venueId:m.venueId,recordedGround:m.recordedGround,ratingContext:m.ratingContext,strengthBreakdown:m.strengthBreakdown,matchModel:m.matchModel,...(m.kickoffDynamics?{kickoffDynamics:m.kickoffDynamics}:{})};
  // Group slots are private to this edit and keep their identities throughout
  // the pass. Knockout slots are replaced when winners propagate.
  const pending=new Map<Match,Match>();
  let t=replaceFixtures(input,x=>{
    if(x===m) return target;
    if(!affected.has(x)) return x;
    if(finalGroup&&x.stage==='PLAYOFF') return null;
    const slot=clearResult(x);
    pending.set(x,slot);
    return slot;
  });
  if(ko) t={...t,status:'KNOCKOUT',championId:null,runnerUpId:null,thirdPlaceId:null,headline:'',
    highlights:[],totalGoals:0,goldenBoot:undefined,sharedGoldenBoot:undefined,goldenBall:undefined};
  if(m.played) t=restoreDiscipline(t);
  const result=playFixture(t,target,nations,state.settings,group,zone?.confederation,fixed);
  // A corrected shootout or replay changes advancement, not the preceding match.
  if(!regenerate&&fixed&&(fixed.kicks||fixed.replay)&&m.played&&m.homeScore===fixed.score[0]&&m.awayScore===fixed.score[1]&&
      (m.regulation??fixed.score).join()===(fixed.regulation??fixed.score).join()){
    for(const id of [m.homeId!,m.awayId!]){
      const n=nations[id]
      if(n.workloads)n.workloads=n.workloads.filter(w=>w.key!==result.match.workloadKey&&w.key!==result.match.replay?.workloadKey)
    }
    result.match={...result.match,sheets:m.sheets,formations:m.formations,workloadKey:m.workloadKey,stats:m.stats,goals:m.goals,penalties:m.penalties,cards:m.cards};
    if(fixed.kicks)Object.assign(result.match,correctShootout(m,t,nations,fixed.kicks));
    recordWorkload(t,result.match,nations)
    if(result.match.replay)recordWorkload(t,result.match.replay,nations)
    // Discard the newly generated bookings along with the synthetic lineups.
    result.t=restoreDiscipline(replaceFixtures(result.t,x=>x===target?result.match:x));
    t=result.t;
  }else t=replaceFixtures(result.t,x=>x===target?result.match:x);
  if(!result.match.played) throw new Error('Could not resolve fixture.');
  for(const [old,originalSlot] of pending){
    if(ko) t=restoreDiscipline({...t,knockoutMatches:propagateKnockoutWinners(t.knockoutMatches)});
    if(playoff) t={...t,playoffMatches:propagateQualificationPlayoffs(t.playoffMatches!)};
    const slot=ko||playoff?(ko?t.knockoutMatches:t.playoffMatches!).find(x=>x.id===old.id):originalSlot;
    if(!slot||slot.played) throw new Error('Cannot identify the dependent fixture.');
    const next=recalculateFixture(t,slot,old,state.settings,nations);
    if(!next.match.played) throw new Error('Could not resolve the dependent fixture.');
    Object.assign(slot,next.match);
    t=next.t;
  }
  if(finalGroup){
    const index=input.groups.indexOf(finalGroup);
    const current=t.groups[index];
    const rankingId=current.rankingShootout?.matchId;
    const refreshed=rankingId&&current.matches.find(x=>x.id===rankingId)?.stats!==finalGroup.matches.find(x=>x.id===rankingId)?.stats;
    const [resolved]=resolveFinalsGroupPlayoffs([refreshed?{...current,rankingShootout:undefined}:current],t,nations,state.settings,x=>{
      const old=finalGroup.matches.find(y=>y.id===x.id&&affected.has(y)&&y.played);
      const next=old?recalculateFixture(t,x,old,state.settings,nations):playFixture(t,x,nations,state.settings);
      t=next.t;
      return next.match;
    });
    t={...t,groups:t.groups.map((g,i)=>i===index?resolved:g)};
    if(t.knockoutMatches.length)t=refreshProjectedFinals(t,nations,state.settings);
  }
  if(playoff){
    const po=propagateQualificationPlayoffs(t.playoffMatches!);
    t={...t,playoffMatches:po,playoffPhase:po.every(x=>x.played)?'DONE':'ACTIVE'};
  }
  if(ko){
    const bracket=propagateKnockoutWinners(t.knockoutMatches);
    t=updateLeagueMovement(restoreDiscipline({...t,knockoutMatches:bracket}));
    if(bracket.some(x=>x.stage==='FINAL'&&x.leg!==1&&x.played)&&!bracket.some(x=>(x.stage==='THIRD'||x.stage==='PLAYOFF')&&!x.played))
      t=finalizeTournamentSummary(t,nations);
  }
  const updated=reconcilePlayerRatings({...state,nations,activeTournament:t});
  return clock||m.played?updated:activateNationalResults(updated,firstUnplayed);
}
