import type { Tournament } from '../types';
import { getAllTournamentMatches } from './simulator';

export function rankCards(t:Tournament,includeQualifiers:boolean,sort:'yellow'|'red'|'ban') {
  const rows=new Map<string,{key:string;team:string;name:string;yellow:number;red:number;ban:number}>();
  function row(team:string,name:string) {
    const key=team+'::'+name;
    const result=rows.get(key) ?? {key,team,name,yellow:0,red:0,ban:0};
    rows.set(key,result);
    return result;
  }
  for (const match of getAllTournamentMatches(t,includeQualifiers)) {
    if (!match.played) continue;
    for (const card of match.cards ?? []) {
      const player=row(card.teamId,card.playerName);
      player[card.type==='RED'?'red':'yellow']++;
      if(card.secondYellow) player.yellow++;
    }
  }
  if (t.status!=='FINISHED') for (const [key,remaining] of Object.entries(t.suspendedPlayerKeys ?? {})) {
    if (remaining>0) {
      const [team,name]=key.split('::');
      row(team,name).ban=remaining;
    }
  }
  return [...rows.values()].sort((a,b)=>b[sort]-a[sort] || b.red-a.red || b.yellow-a.yellow || a.key.localeCompare(b.key));
}
