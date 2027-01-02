import type {Edition, Fixture} from './types'

export type Round = Pick<Fixture,'stage'|'round'|'leg'|'publishedDayGroup'>
export function sameRound(a:Round,b:Round) {
  return a.stage===b.stage && a.round===b.round && a.leg===b.leg && a.publishedDayGroup===b.publishedDayGroup
}

// The format builders materialize fixtures when entrants become known.
// No date test here: only the return leg needs a second readiness check.
export function competitionProgress(e:Edition) {
  const scored=new Set(e.fixtures.filter(f=>f.score).map(f=>f.id))
  const ready=e.fixtures.filter(f=>f.counts&&!f.score&&!f.historicalUnknown&&
    (!f.firstLeg||scored.has(f.firstLeg)))
  const rounds:Round[]=[]
  for(const {stage,round,leg,publishedDayGroup} of ready){
    const group={stage,round,leg,...(publishedDayGroup?{publishedDayGroup}:{})}
    if(!rounds.some(r=>sameRound(r,group)))rounds.push(group)
  }
  return {competition:e.competition,season:e.season,ready,rounds,
    status:ready.length?'playable':e.complete?'complete':e.deferred?'deferred':'blocked'} as const
}
