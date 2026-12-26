import type {Pair} from './resultRules';
import {simulationRandom} from './simulationContext';

export function shootoutFinished(taken:number,first:number,second:number){
  if(taken>=10)return taken%2===0&&first!==second;
  const firstLeft=5-Math.ceil(taken/2),secondLeft=5-Math.floor(taken/2);
  return first>second+secondLeft||second>first+firstLeft;
}

// A side can clinch by three goals through its fourth kick, by two
// on its fifth, or by one in sudden death. Either team can kick first.
export function reachableShootout([home,away]:Pair){
  const high=Math.max(home,away);
  const gap=Math.abs(home-away);
  return gap>0&&gap<=(high<=4?3:high===5?2:1);
}

// Search only the first five pairs. Backtrack if a proposed kick would
// clinch the shootout before the requested totals can be reached.
export function shootoutPlan([home,away]:Pair,random=simulationRandom):boolean[]|undefined{
  if(!reachableShootout([home,away]))return undefined;
  const kicks:boolean[]=[];
  function fill(h:number,a:number):boolean{
    if(h>home||a>away)return false;
    if(shootoutFinished(kicks.length,h,a))return h===home&&a===away;
    if(kicks.length===10){
      if(Math.abs(home-away)!==1)return false;
      // At 5 kicks each the sides are level. Only matching pairs can
      // precede the deciding pair. Bound the number of extra misses.
      for(let level=h;level<=Math.min(home,away);level++){
        if(random()<0.08)kicks.push(false,false);
        if(level<Math.min(home,away))kicks.push(true,true);
      }
      kicks.push(home>away,away>home);
      return true;
    }
    const homeTurn=kicks.length%2===0;
    const first=random()<0.75;
    for(const goal of [first,!first]){
      kicks.push(goal);
      if(fill(h+Number(goal&&homeTurn),a+Number(goal&&!homeTurn)))return true;
      kicks.pop();
    }
    return false;
  }
  return fill(0,0)?kicks:undefined;
}
