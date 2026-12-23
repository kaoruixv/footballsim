import {simulationRandom} from './simulationContext';
import type {Match,Nation} from '../types';

export const leagueTarget=(size:number)=>Math.min(size-1,6);
export const leagueCutoff=(size:number)=>size>=96?64:size>=48?32:size>=24?16:size>=12?8:4;

// Only whole, conflict-free rounds can be selected. Among equally long draws
// prefer the smallest spread in opponents' mean pre-draw ratings.
export function fixedLeague(teams:Nation[],blocked:(a:string,b:string)=>boolean){
  const n=teams.length;
  if(n%2 || n<4 || new Set(teams.map(t=>t.id)).size!==n)
    throw new Error('The fixed league needs an even field of at least four distinct teams.');
  type Round=[number,number][];
  let best:Round[]=[],cost=Infinity;
  const target=leagueTarget(n);
  const indices=teams.map((_,i)=>i);
  for(let attempt=0;attempt<48;attempt++){
    const circle=[...indices];
    if(attempt) for(let i=n-1;i>0;i--){
      const j=Math.floor(simulationRandom()*(i+1));
      [circle[i],circle[j]]=[circle[j],circle[i]];
    }
    const rounds:Round[]=[];
    const totals=indices.map(()=>0);
    for(let day=0;day<n-1&&rounds.length<target;day++){
      const round:Round=[];
      for(let i=0;i<n/2;i++) round.push([circle[i],circle[n-1-i]]);
      circle.splice(1,0,circle.pop()!);
      if(round.some(([a,b])=>blocked(teams[a].id,teams[b].id))) continue;
      rounds.push(round);
      for(const [a,b] of round){totals[a]+=teams[b].elo; totals[b]+=teams[a].elo}
    }
    const spread=Math.max(...totals)-Math.min(...totals);
    if(rounds.length>best.length||rounds.length===best.length&&spread<cost){
      best=rounds;
      cost=spread;
    }
    if(best.length===n-1) break;
  }
  if(best.length<2) throw new Error('Draw restrictions leave fewer than two legal rounds. Add teams or change the field.');
  // Two perfect matchings form disjoint even cycles. Orient each cycle so
  // everyone hosts once per pair of rounds, with at most one extra home game.
  for(let d=0;d+1<best.length;d+=2){
    const edges=best[d].concat(best[d+1]);
    const links=indices.map(()=>new Set<[number,number]>());
    for(const edge of edges) for(const i of edge) links[i].add(edge);
    for(let v of indices) while(links[v].size){
      const edge=links[v].values().next().value!;
      if(edge[0]!==v) edge.reverse();
      for(const i of edge) links[i].delete(edge);
      v=edge[1];
    }
  }
  const matches:Match[]=best.flatMap((round,day)=>round.map(([a,b],i)=>({
    id:'swiss_md'+(day+1)+'_'+(day*n/2+i),stage:'GROUP',groupName:'Fixed league phase',
    matchday:day+1,homeId:teams[a].id,awayId:teams[b].id,homeScore:null,awayScore:null,played:false
  })));
  return {matches,days:best.length};
}
