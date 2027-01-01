import type {Match,Tournament,TournamentGroup,QualificationZone} from '../types';
import {forecastMatchKey} from './fixtures';

export const withoutForecast=(t:Tournament):Tournament=>{
  if(!t.projectedPath)return t;
  const {projectedPath:_,...rest}=t;
  return rest;
};
export function phaseMatches(t:Tournament):Match[]{
  return [...(t.qualificationZones??[]).flatMap(z=>[...(z.completedRounds??[]).flatMap(r=>r.groups.flatMap(g=>g.matches)),...z.groups.flatMap(g=>g.matches)]),
    ...t.playoffMatches??[],...(t.firstStageGroups??[]).flatMap(g=>g.matches),...t.groups.flatMap(g=>g.matches),...t.knockoutMatches];
}
export function phaseKey(t:Tournament){
  return JSON.stringify([t.status,t.qualificationZones?.map(z=>[z.id,z.currentRound??1]),t.playoffPhase,t.firstStageGroups?.length??0]);
}
export function mapPhaseMatches(t:Tournament,fn:(m:Match)=>Match):Tournament{
  const group=(g:TournamentGroup)=>({...g,matches:g.matches.map(fn)});
  const zone=(z:QualificationZone)=>({...z,groups:z.groups.map(group),completedRounds:z.completedRounds?.map(r=>({...r,groups:r.groups.map(group)}))});
  return {...t,qualificationZones:t.qualificationZones?.map(zone),playoffMatches:t.playoffMatches?.map(fn),firstStageGroups:t.firstStageGroups?.map(group),groups:t.groups.map(group),knockoutMatches:t.knockoutMatches.map(fn)};
}
export const forecastReservations=(t:Tournament)=>new Map(phaseMatches(t).filter(m=>m.predetermined).map(m=>[forecastMatchKey(m),m]));
export function attachReservations(t:Tournament,path:Tournament):Tournament{
  const reserved=forecastReservations(path);
  return mapPhaseMatches(t,m=>{
    const previous=reserved.get(forecastMatchKey(m));
    if(m.played||m.predetermined||!previous?.predetermined)return m;
    return {...m,fixtureDate:previous.fixtureDate,matchYear:previous.matchYear,projectedFixtureDate:previous.projectedFixtureDate,
      originalFixtureDate:previous.originalFixtureDate,predetermined:previous.predetermined,predictionRevision:previous.predictionRevision};
  });
}
export function syncForecast(actual:Tournament,path:Tournament):Tournament{
  const live=withoutForecast(actual);
  if(live.status==='FINISHED')return live;
  const matches=phaseMatches(live);
  const forecast=phaseMatches(path);
  const known=new Map(forecast.map(m=>[m.id,m]));
  for(const m of matches){
    const predicted=known.get(m.id);
    if(!predicted)continue;
    if(m.homeId&&m.awayId&&predicted.homeId&&predicted.awayId&&forecastMatchKey(m)!==forecastMatchKey(predicted))return live;
    const prior=predicted.predetermined??predicted;
    const current=m.predetermined??m;
    if(current.played&&prior.played&&(current.homeScore!==prior.homeScore||current.awayScore!==prior.awayScore||current.homePen!==prior.homePen||current.awayPen!==prior.awayPen))return live;
  }
  let next=attachReservations(live,path);
  const rank={QUALIFYING:0,GROUPS:1,KNOCKOUT:2,FINISHED:3};
  if(rank[next.status]>rank[path.status]||
    next.status==='GROUPS'&&path.status==='GROUPS'&&(next.firstStageGroups?.length??0)>(path.firstStageGroups?.length??0))return next;
  const byKey=new Map(matches.filter(m=>m.played).map(m=>[forecastMatchKey(m),m]));
  const updated=mapPhaseMatches(path,m=>byKey.get(forecastMatchKey(m))??m);
  if(phaseKey(next)===phaseKey(updated)){
    if(next.status==='GROUPS'&&!next.knockoutMatches.length&&updated.knockoutMatches.length)next={...next,knockoutMatches:updated.knockoutMatches};
    const keys=new Set(phaseMatches(next).map(forecastMatchKey));
    if(phaseMatches(updated).every(m=>keys.has(forecastMatchKey(m))))return next;
  }
  return {...next,projectedPath:updated};
}
