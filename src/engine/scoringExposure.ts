import {simulationRandom} from './simulationContext';
import type {MatchLineup} from './squads';

// Piecewise Poisson exposure. Condition regulation goal times on the same
// intervals used for the count, preserving the joint low-score correction.
export function scoringExposure(plans:MatchLineup[], base:number[]) {
  const exits=plans.map(p=>p.appearances.filter(a=>a.off!==undefined&&!p.incidents.some(e=>e.kind==='substitution'&&e.playerId===a.playerId)).map(a=>a.off!));
  const starts=[...new Set([1,...exits.flat()])].sort((a,b)=>a-b);
  const segments=starts.map((start,i)=>{
    const duration=(starts[i+1]??91)-start;
    const short=exits.map(times=>times.filter(m=>m<=start).length);
    const rates=base.map((value,side)=>value*.86**short[side]*1.14**short[1-side]);
    return {start,duration,rates};
  });
  const regulation=base.map((_,side)=>segments.reduce((n,s)=>n+s.rates[side]*s.duration/90,0));
  function minute(side:number){
    let target=simulationRandom()*regulation[side]*90;
    for(const s of segments){
      const weight=s.duration*s.rates[side];
      if(target<weight)return s.start+Math.floor(target/s.rates[side]);
      target-=weight;
    }
    return 90;
  }
  return {regulation,minute,extra:segments[segments.length-1].rates};
}
