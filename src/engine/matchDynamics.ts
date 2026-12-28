import {confidenceAfter,moraleAt,type Confidence} from './club/confidence'
import type {TeamPlan,Workload} from './management'

export type ResultConfidence={expected:number;goals:number;shootout:number;rivalry:boolean;progression:boolean}
export const congestionContribution=(played:number,day:number,duration=90)=>played>day?0:Math.max(0,1-(day-played)/6)*.012*duration/90
export type KickoffDynamics={morale:[number,number];fatigue:[number,number];day:[number,number]}

// Conservative residual only: rating strength already reflects results.
// Confidence is replayed from the result journal, not accumulated in Elo.
export function nationalContext(log:readonly Workload[]|undefined,day:number){
  let confidence:Confidence|undefined, fatigue=0
  const at=(w:Workload)=>w.confidenceDay??w.day
  const prior=(log??[]).filter(w=>w.confidence&&at(w)<=day).sort((a,b)=>at(a)-at(b))
  for(const w of prior){
    const c=w.confidence!
    const played=at(w)
    confidence=confidenceAfter(moraleAt(confidence,played),played,c.expected,c.goals,c.shootout,c.rivalry,c.progression)
    fatigue+=congestionContribution(played,day,w.duration)
  }
  return {morale:moraleAt(confidence,day),fatigue:Math.min(.045,fatigue)}
}

const rivals=new Set(['argentina/brazil','england/scotland','france/germany','germany/netherlands','japan/south_korea','mexico/usa','portugal/spain'])
export const nationalRivalry=(a:string,b:string)=>rivals.has([a,b].sort().join('/'))
export const expectation=(home:number,away:number)=>1/(1+10**((away-home)/400))

// All sides use the same bounded multiplier. No permanent rating mutation.
export function preparationMultiplier(morale:number,fatigue:number){
  return 1+Math.max(-30,Math.min(30,morale))/1000-Math.max(0,Math.min(.045,fatigue))
}

// Conservative AI defaults. Use only when no explicit manager plan exists.
export function automaticTactics(gap:number,fatigue:number):TeamPlan {
  if(gap<-120)return {tactics:{mentality:-1,line:-1,counter:1,possession:-1}}
  if(gap>120&&fatigue<.025)return {tactics:{pressing:1,tempo:1,mentality:1},switchAt:70,late:{pressing:0,tempo:0,mentality:0}}
  return {tactics:{possession:gap>0?1:0,pressing:fatigue>.025?-1:0}}
}
