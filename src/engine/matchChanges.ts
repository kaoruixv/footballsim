import {recordWorkload} from './fixtures'
import {continueTimeline} from './simulationContext';
import type {Match,TimelineState,Tournament,TournamentGroup} from '../types';
import {decision,fixtureTie,type FixedResult} from './resultRules';
import {matchDuration} from './matchDuration';
import {computeAnnualPlayerRatingUpdates,generateMatchStats,getSquadForNation} from './squads';
import {updateLeagueMovement,finalizeTournamentSummary,getAllTournamentMatches,knockoutStages,playFixture,
  propagateKnockoutWinners,propagateQualificationPlayoffs,resolveFinalsGroupPlayoffs,
  restoreDiscipline,revertMatchEloForReset} from './simulator';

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
  const rules=decision(m,t.type,t.year,knockout,tie);
  const finalGroup=t.groups.find(g=>g.matches.includes(m));
  const ko=t.knockoutMatches.includes(m);
  const playoff=t.playoffMatches?.includes(m);
  const editable=ko||finalGroup&&t.status==='GROUPS'||
    t.status==='QUALIFYING'&&(playoff||zone&&!['ACTIVE','DONE'].includes(t.playoffPhase??''));
  const reason=m.sharedFrom?'Shared 2004 Nations Cup and World Cup qualifier. Ratings were recorded once.':m.replayOf?'Edit the replay score from the original match.':!editable?'This round has already fed a later draw. Open an earlier save to change it.':
    !m.homeId||!m.awayId?'Waiting for both teams.':m.awardedScore?'Administrative awards are read-only.':
    rules.blocked?'Play the first leg before the return fixture.':'';
  const affected=new Set<Match>([m]);
  const sides=new Set([m.homeId,m.awayId].filter(Boolean));
  const pool=group?.matches??finalGroup?.matches??(ko?t.knockoutMatches:t.playoffMatches??[]);
  // Old saves use fixture order. New saves also track out-of-order play.
  const order=(x:Match)=>x.effects?.order??(pool.indexOf(x)-pool.length);
  for(const x of [...pool].sort((a,b)=>order(a)-order(b))){
    if(!m.played||x===m||!x.played) continue;
    const later=m.id.startsWith('UNL_')?m.matchday===1&&x.id===m.id.replace(/_1$/,'_2'):ko?x.firstLegId===m.id||x.id===m.id.replace('QF_first_','QF_')||knockoutStages.indexOf(x.stage)>knockoutStages.indexOf(m.stage):
      playoff?x.id===m.id.replace(/^PS_/,'PF_'):order(x)>order(m);
    if(later&&(sides.has(x.homeId)||sides.has(x.awayId)||finalGroup&&x.stage==='PLAYOFF')){
      affected.add(x);
      if(x.homeId) sides.add(x.homeId);
      if(x.awayId) sides.add(x.awayId);
    }
  }
  return {rules,reason,affected,zone,group,finalGroup,ko,playoff,tie,knockout};
}

function clearResult(m:Match):Match{
  const {id,homeId,awayId,stage,matchYear,matchday,slotIndex,groupName,zoneName,seeded1954,timelineGroup,unrated,awardedScore}=m;
  return {centralVenue:m.centralVenue,leg:m.leg,firstLegId:m.firstLegId,fixtureDate:m.fixtureDate,id,homeId,awayId,stage,matchYear,matchday,slotIndex,groupName,zoneName,seeded1954,timelineGroup,unrated,awardedScore,
    homeScore:null,awayScore:null,played:false};
}

function replaceFixtures(t:Tournament,replace:(m:Match)=>Match|null):Tournament{
  const map=(list:Match[])=>list.map(replace).filter((m):m is Match=>m!==null);
  const groups=(list:TournamentGroup[])=>list.map(g=>({...g,matches:map(g.matches)}));
  return {...t,groups:groups(t.groups),qualificationZones:t.qualificationZones?.map(z=>({...z,groups:groups(z.groups)})),
    playoffMatches:t.playoffMatches&&map(t.playoffMatches),knockoutMatches:map(t.knockoutMatches)};
}

function refreshStats(t:Tournament,m:Match,nations:TimelineState['nations']){
  const home=nations[m.homeId!],away=nations[m.awayId!],year=m.matchYear??t.year;
  const plans=[home,away].map(n=>{
    const squad=getSquadForNation(n,year,t.type);
    const appearances=m.stats?.lineups?.[n.id];
    if(!appearances?.length) throw new Error('Original lineup unavailable. Use full regeneration to replace this result.');
    // Preserve previously recorded names even if career windows have since been corrected.
    for(const a of appearances){
      if(!squad.some(p=>p.name===a.name))squad.push({name:a.name,id:a.playerId??n.id+'::'+a.name,
        position:a.keeperFrom==null?'MF':'GK',rating:65,isReal:false,source:'reconstructed'});
    }
    return {squad,appearances,cards:m.cards?.filter(c=>c.teamId===n.id)??[],
      incidents:m.stats?.incidents?.filter(e=>e.teamId===n.id&&e.kind!=='wide'&&e.kind!=='corner')??[]};
  });
  const goals=structuredClone(m.goals??[]);
  const stats=generateMatchStats(home,away,m.homeScore!,m.awayScore!,m.ratingContext?.effectiveHome??home.elo,
    m.ratingContext?.effectiveAway??away.elo,m.strengthBreakdown?.[0]?.intensity??m.stats?.homeXg??1,m.strengthBreakdown?.[1]?.intensity??m.stats?.awayXg??1,year,goals,t.type,undefined,
    [...m.penalties??[],...m.shootout??[]],undefined,matchDuration(m),plans);
  stats.attendance=m.stats?.attendance??stats.attendance;
  return replaceFixtures(t,x=>x===m?{...m,stats,goals,synthetic:true}:x);
}

export function sameScore(m:Match,f:FixedResult){
  return m.played&&m.homeScore===f.score[0]&&m.awayScore===f.score[1]&&
    (m.homePen??undefined)===f.kicks?.[0]&&(m.awayPen??undefined)===f.kicks?.[1]&&
    (m.replayScore?.split(' ')[0]??'')===(f.replay?.join('-')??'')&&(!f.lots||f.lots===(m.tieWinnerId??m.winnerId))&&
    (m.wentToExtraTime?m.regulation?.join()??'':'')===(f.regulation?.join()??'');
}

export function changeResult(state:TimelineState,id:string,fixed?:FixedResult,regenerate=false):TimelineState{
  return continueTimeline(state,prev=>editFixture(prev,id,fixed,regenerate));
}

function editFixture(state:TimelineState,id:string,fixed:FixedResult|undefined,regenerate:boolean):TimelineState{
  const input=state.activeTournament;
  if(!input) throw new Error('No active tournament.');
  const matches=getAllTournamentMatches(input).filter(x=>x.id===id);
  if(matches.length!==1) throw new Error('Ambiguous or missing fixture.');
  const m=matches[0];
  const {rules,reason,affected,group,zone,ko,playoff,finalGroup}=planChange(input,m);
  if(reason) throw new Error(reason);
  if(fixed){
    rules.validate(fixed);
    if(sameScore(m,fixed)) return regenerate?reconcilePlayerRatings({...state,activeTournament:refreshStats(input,m,state.nations)}):state;
  }
  const nations={...state.nations};
  revertMatchEloForReset([...affected],nations);
  for(const side of [m.homeId!,m.awayId!]){
    if(!nations[side]) throw new Error('Unknown team.');
    nations[side]={...nations[side]};
  }
  const target={...clearResult(m),venueId:m.venueId,recordedGround:m.recordedGround,ratingContext:m.ratingContext,strengthBreakdown:m.strengthBreakdown,matchModel:m.matchModel};
  let t=replaceFixtures(input,x=>x===m?target:!affected.has(x)?x:
    finalGroup&&x.stage==='PLAYOFF'?null:clearResult(x));
  // A changed group result invalidates any deciding kicks from the old table.
  if(finalGroup?.rankingShootout) t={...t,groups:t.groups.map(g=>
    g.matches.includes(target)?{...g,rankingShootout:undefined}:g)};
  if(ko) t={...t,status:'KNOCKOUT',championId:null,runnerUpId:null,thirdPlaceId:null,headline:'',
    highlights:[],totalGoals:0,goldenBoot:undefined,sharedGoldenBoot:undefined,goldenBall:undefined};
  if(m.played) t=restoreDiscipline(t);
  const result=playFixture(t,target,nations,state.settings,group,zone?.confederation,fixed);
  // A corrected shootout or replay changes advancement, not the preceding match.
  if(fixed&&(fixed.kicks||fixed.replay)&&m.played&&m.homeScore===fixed.score[0]&&m.awayScore===fixed.score[1]&&
      (m.regulation??fixed.score).join()===(fixed.regulation??fixed.score).join()){
    for(const id of [m.homeId!,m.awayId!]){
      const n=nations[id]
      if(n.workloads)n.workloads=n.workloads.filter(w=>w.key!==result.match.workloadKey&&w.key!==result.match.replay?.workloadKey)
    }
    result.match={...result.match,sheets:m.sheets,workloadKey:m.workloadKey,stats:m.stats,goals:m.goals,penalties:m.penalties,cards:m.cards};
    recordWorkload(t,result.match,nations)
    if(result.match.replay)recordWorkload(t,result.match.replay,nations)
    // Discard the newly generated bookings along with the synthetic lineups.
    result.t=restoreDiscipline(replaceFixtures(result.t,x=>x===target?result.match:x));
    t=result.t;
  }else t=replaceFixtures(result.t,x=>x===target?result.match:x);
  if(!result.match.played) throw new Error('Could not resolve fixture.');
  if(finalGroup){
    const groups=resolveFinalsGroupPlayoffs(t.groups,t,nations,state.settings,x=>{
      nations[x.homeId!]={...nations[x.homeId!]};
      nations[x.awayId!]={...nations[x.awayId!]};
      const next=playFixture(t,x,nations,state.settings);
      t=next.t;
      return next.match;
    });
    t={...t,groups};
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
  return reconcilePlayerRatings({...state,nations,activeTournament:t});
}
