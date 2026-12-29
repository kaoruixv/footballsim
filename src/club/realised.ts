import {isRealised} from '../engine/temporal'
import type {Fixture,Score} from './contract'

// A saved score can be edited and replayed before its day. Only the live
// calendar advances the record. Detached catalogue views contain history only.
export function realisedScore(f:Fixture, firstUnplayed?:string):f is Fixture & {score:Score} {
  return !!f.score && (!firstUnplayed || !!f.date && isRealised(f.date,firstUnplayed))
}
