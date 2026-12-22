import type {Match} from '../types';

// A tiebreak playoff is a separate result. It cannot turn a single round
// robin into a home-and-away league or overwrite a group game.
export function fixtureMatrix(matches:Match[]){
  const cells=new Map<string,Match[]>();
  const regular=new Set(matches.filter(m=>m.stage!=='PLAYOFF').map(m=>m.homeId+'|'+m.awayId));
  function add(key:string,m:Match){
    const entries=cells.get(key)??[];
    entries.push(m);
    cells.set(key,entries);
  }
  for(const m of matches){
    if(!m.homeId||!m.awayId) continue;
    add(m.homeId+'|'+m.awayId,m);
    const reverse=m.awayId+'|'+m.homeId;
    if(m.stage==='PLAYOFF'||!regular.has(reverse)) add(reverse,m);
  }
  return cells;
}

export function fixtureScore(m:Match,row:string){
  if(!m.played||m.homeScore==null||m.awayScore==null) return m.matchday?'MD '+m.matchday:'vs';
  return row===m.homeId?m.homeScore+'–'+m.awayScore:m.awayScore+'–'+m.homeScore;
}
