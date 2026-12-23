import type {TimelineState, Tournament, Match} from '../types';

export function careerEditions(state:TimelineState) {
  // Most recent copy wins when an edition is moved between lists.
  const editions = new Map<string,Tournament>();
  for(const t of [...state.abandonedTournaments??[],...state.ongoingTournaments??[],...state.tournaments])
    editions.set(t.id,t);
  if(state.activeTournament) editions.set(state.activeTournament.id,state.activeTournament);
  return [...editions.values()];
}

export const resultScope = 'All recorded results, including parked and abandoned campaigns. Awarded scores count in records. Shootouts count as draws when the match score is level.';

export function matchTotals(matches:Match[]) {
  let official=0, goals=0, played=0, fieldGoals=0;
  for(const match of matches) {
    if(match.resolution || !match.played || match.homeScore==null || match.awayScore==null) continue;
    official++;
    const total=match.homeScore+match.awayScore;
    goals+=total;
    if(match.awardedScore) continue;
    played++;
    fieldGoals+=total;
  }
  return {official,goals,played,fieldGoals,awards:official-played,
    perGame:played?(fieldGoals/played).toFixed(2):'—'};
}

// A saved next stage is stronger evidence than a projection from row position.
export function finalsOutcome(t:Tournament, first:boolean, single:boolean, id:string) {
  const direct=(label:string)=>({kind:'DIRECT' as const,label});
  const other=(label:string)=>({kind:'NONE' as const,label});
  if(first && t.firstStageGroups?.length)
    return t.groups.some(g=>g.nationIds.includes(id)) ? direct('Advanced to second stage') : other('Eliminated');
  if(single && t.championId) return id===t.championId ? direct('Champions') : other('Final standings');
  const ties=t.knockoutMatches.filter(m=>m.stage!=='THIRD' && m.homeId && m.awayId);
  if(!ties.length) return null;
  if(ties.some(m=>m.homeId===id||m.awayId===id)) return direct('Advanced to knockouts');
  if(t.knockoutMatches.some(m=>m.stage==='THIRD'&&(m.homeId===id||m.awayId===id))) return direct('Third-place match');
  return other('Eliminated');
}
