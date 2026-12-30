import {isCalendarDate} from '../../engine/nationalCalendarDate';

// A dated, read-only research estimate; intentionally independent of simulation strengths.
export const reputationAnchors=['2026-01-01','2026-07-01'] as const;
export type ReputationAnchor=typeof reputationAnchors[number];
export type ReputationEstimate=readonly [domestic:number,worldwide:number,confidence:'high'|'medium'|'low',membershipStatus:'current'|'carry'|'historical'|'unknown',priorOnly:boolean];

export function reputationAnchor(start?:string):ReputationAnchor|undefined{
  if(!isCalendarDate(start))return;
  return [...reputationAnchors].reverse().find(anchor=>anchor<=start);
}
export function reputationShard(id:string){
  return /^[a-f0-9]{20}$/.test(id)?id.slice(0,2):'other';
}
export function isReputationEstimate(value:unknown):value is ReputationEstimate{
  return Array.isArray(value)&&value.length===5&&value.slice(0,2).every(n=>Number.isInteger(n)&&n>=0&&n<=10000)&&
    ['high','medium','low'].includes(value[2])&&['current','carry','historical','unknown'].includes(value[3])&&typeof value[4]==='boolean';
}
export async function loadReputation(id:string,anchor:ReputationAnchor,signal:AbortSignal):Promise<ReputationEstimate|undefined>{
  const res=await fetch(import.meta.env.BASE_URL+'club-profiles/reputation/'+reputationShard(id)+'.json',{signal});
  if(!res.ok||!res.headers.get('content-type')?.includes('json'))throw new Error('Reputation estimates unavailable');
  const data=await res.json(), rows=data?.[anchor];
  if(!rows||typeof rows!=='object')throw new Error('Missing reputation anchor');
  if(!Object.hasOwn(rows,id))return;
  const estimate:unknown=rows[id];
  if(!isReputationEstimate(estimate))throw new Error('Invalid reputation estimate');
  return estimate;
}
