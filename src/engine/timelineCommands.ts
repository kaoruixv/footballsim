import {ensureHostExpansionStadiums} from '../data/stadiums';
import type {CompetitionType,TimelineState,Tournament} from '../types';
import {runFixtures,creditTitle,getTournamentHostIds,COMPETITION_META,type FixtureCommand} from './simulator';
import {runCommand,simulationId,streamFor} from './simulationContext';
import {runHostVote} from './hostVoting';

// One transaction per user action, regardless of how many fixtures become due.
export function applyFixture(input:TimelineState,cmd:FixtureCommand){
  let playedCount=0;
  const state=runCommand(input,prev=>{
    if(!prev.activeTournament) throw new Error('No active tournament.');
    const result=runFixtures(prev.activeTournament,prev.nations,prev.settings,{...cmd,history:prev.tournaments});
    playedCount=result.playedCount;
    if(result.updatedTournament===prev.activeTournament) return prev;
    return {...prev,nations:result.updatedNations,activeTournament:result.updatedTournament};
  });
  return {state,playedCount};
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

export function prepareVenues(state:TimelineState,t:Tournament,nations=state.nations){
  return ensureHostExpansionStadiums(getTournamentHostIds(t),t.type,t.year,t.teamCount,nations,state.customStadiums??[]);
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
