export {prepareVenues} from './simulator';
import type {CompetitionType,TimelineState,Tournament} from '../types';
import {activateResults} from './temporal';
import {fixtureDateKey} from './fixtures';
import {getAllTournamentMatches,runFixtures,creditTitle,getTournamentHostIds,COMPETITION_META,type FixtureCommand} from './simulator';
import {continueTimeline,withWorld,runCommand,simulationId,streamFor} from './simulationContext';
import {runHostVote} from './hostVoting';

// One transaction per user action, regardless of how many fixtures become due.
export function applyFixture(input:TimelineState,cmd:FixtureCommand){
  let playedCount=0;
  const state=runCommand(input,prev=>{
    if(!prev.activeTournament) throw new Error('No active tournament.');
    const firstUnplayed=cmd.firstUnplayed??(prev.currentYear+1)+'-01-01';
    const result=runFixtures(prev.activeTournament,prev.nations,prev.settings,{...cmd,firstUnplayed,history:prev.tournaments});
    playedCount=result.playedCount;
    if(result.updatedTournament===prev.activeTournament) return prev;
    const next={...prev,nations:result.updatedNations,activeTournament:result.updatedTournament};
    return cmd.calendar?next:activateNationalResults(next,firstUnplayed);
  });
  return {state,playedCount};
}

// The standalone national clock has year precision. At the start of a new
// playable year consume only reserved results, leaving other fixtures open.
// Combined mode owns its finer daily cursor and never calls this adapter.
export function activateNationalResults(input:TimelineState,firstUnplayed:string):TimelineState{
  const editions=[...input.ongoingTournaments??[],...input.activeTournament?[input.activeTournament]:[]];
  const pending=editions.flatMap(t=>t.historicalIncomplete?[]:getAllTournamentMatches(t)
    .filter(m=>m.predetermined&&!m.played).map(m=>({t,m})));
  if(!pending.length)return input;
  return continueTimeline(input,state=>withWorld(state,()=>{
    const updated=new Map<string,Tournament>();
    let nations=state.nations;
    activateResults(pending,firstUnplayed,({t,m})=>fixtureDateKey(m,t.year),
      ({t,m})=>t.id+'/'+String(m.matchday??0).padStart(4,'0')+'/'+m.id,({t,m})=>{
        const current=updated.get(t.id)??t;
        const result=runFixtures(current,nations,state.settings,{
          mode:m.stage==='QUAL'||m.stage==='GROUP'?'day':'round',id:m.id,firstUnplayed,history:state.tournaments
        });
        if(!result.playedCount)return;
        updated.set(t.id,result.updatedTournament);
        nations=result.updatedNations;
      });
    if(!updated.size)return state;
    const replace=(t:Tournament)=>updated.get(t.id)??t;
    return {...state,nations,activeTournament:state.activeTournament&&replace(state.activeTournament),
      ongoingTournaments:state.ongoingTournaments?.map(replace)};
  }));
}

export function recordEdition(state:TimelineState,t:Tournament,nations:TimelineState['nations'],visible=true):TimelineState{
  if(t.status!=='FINISHED') throw new Error('Complete the tournament before recording it.');
  return {...state,nations,tournaments:[...state.tournaments,t],
    chronicle:visible?[...state.chronicle,{
      id:'t_log_'+t.id,year:t.year,kind:'TOURNAMENT',title:t.name,summary:t.headline,
      tournamentId:t.id,competitionType:t.type,championId:t.championId??undefined,
      runnerUpId:t.runnerUpId??undefined,hostId:t.hostId,hostIds:getTournamentHostIds(t),highlights:t.highlights,
    }]:state.chronicle};
}

export function finishTournament(state:TimelineState){
  const t=state.activeTournament;
  if(!t||t.status!=='FINISHED') return state;
  const nations={...state.nations};
  creditTitle(t,nations);
  return recordEdition({...state,activeTournament:null,
    ongoingTournaments:(state.ongoingTournaments??[]).filter(o=>o.id!==t.id)},t,nations);
}

export function holdVote(state:TimelineState,competition:CompetitionType,bids?:string[]){
  const vote=runHostVote(state.currentYear,competition,state.nations,state.tournaments.slice(-4).map(t=>t.hostId),
    state.settings.historicalDrift,bids,undefined,state.settings.ignoreWw2Pause);
  if(!vote) return {state,vote};
  const next:TimelineState={...state,chronicle:[...state.chronicle,{
    id:`vote_${vote.year}_${vote.competition}_${simulationId()}`,year:vote.year,kind:'HOST_VOTE',
    title:`${vote.year} ${COMPETITION_META[vote.competition].shortLabel} Host Ballot`,
    summary:vote.summary,hostId:vote.winnerId,hostIds:vote.winnerIds??[vote.winnerId],
  }]};
  return {state:next,vote};
}

export function nextTemplateId(state:TimelineState){
  const {seed,sequence}=streamFor(state);
  const used=new Set([
    ...(state.customTemplates??[]).map(t=>t.id),
    ...[...state.tournaments,...state.ongoingTournaments??[],...state.abandonedTournaments??[],state.activeTournament]
      .map(t=>t?.customTemplateId),
  ]);
  let i=sequence;
  while(used.has('custom_'+seed+'_'+i)) i++;
  return 'custom_'+seed+'_'+i;
}
