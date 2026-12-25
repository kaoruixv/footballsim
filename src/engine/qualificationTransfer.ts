import type {TimelineState} from '../types';

// The worker and page keep the same last successful simulation. Draws replace
// group tables, but the hundreds of completed match reports are immutable.
// Only reuse an array at the same position if its reference is unchanged.
export type SharedQualifiers={id:string; rounds:number[]; groups:[number,number][]};

export function packQualifiers(state:TimelineState,base?:TimelineState){
  const cup=state.activeTournament;
  const prior=base?.activeTournament;
  if(!cup?.qualificationZones||cup.id!==prior?.id||!prior.qualificationZones)return {state};
  const shared:SharedQualifiers={id:cup.id,rounds:[],groups:[]};
  const zones=cup.qualificationZones.map((zone,i)=>{
    const old=prior.qualificationZones![i];
    if(!old||old.id!==zone.id)return zone;
    const copy={...zone};
    if(zone.completedRounds?.length&&zone.completedRounds===old.completedRounds){
      shared.rounds.push(i);
      copy.completedRounds=[];
    }
    copy.groups=zone.groups.map((group,j)=>{
      if(!group.matches.length||group.matches!==old.groups[j]?.matches)return group;
      shared.groups.push([i,j]);
      return {...group,matches:[]};
    });
    return copy;
  });
  if(!shared.rounds.length&&!shared.groups.length)return {state};
  return {state:{...state,activeTournament:{...cup,qualificationZones:zones}},shared};
}

// Only the receiver mutates its newly structured-cloned message. Never edit
// the source snapshot, which is also needed by save retries and fallback.
export function restoreQualifiers(state:TimelineState,base:TimelineState|undefined,shared:SharedQualifiers){
  const cup=state.activeTournament,prior=base?.activeTournament;
  if(cup?.id!==shared.id||prior?.id!==shared.id||!cup.qualificationZones||!prior.qualificationZones)
    throw new Error('Missing qualifying history.');
  for(const i of shared.rounds)cup.qualificationZones[i].completedRounds=prior.qualificationZones[i].completedRounds;
  for(const [i,j] of shared.groups)cup.qualificationZones[i].groups[j].matches=prior.qualificationZones[i].groups[j].matches;
}
