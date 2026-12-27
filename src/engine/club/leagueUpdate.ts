import type {State} from './types'

export type LeagueProgress=Pick<State,'date'|'played'|'kickoffWindows'|'ratingAsOf'>

// Keep the same property order as a full projection, including after the
// first action on a newly created timeline. Backups serialize this object.
export function leagueUpdate(state:State,editions:State['editions'],progress:LeagueProgress):State {
  const {packs,seed,start,options,edits,settings,regenerations,version,invalidated,ratingHistory}=state
  const {date,played,ratingAsOf,kickoffWindows}=progress
  return {packs,seed,start,date,options,played,edits,settings,
    ...regenerations?{regenerations}:{},...ratingAsOf?{ratingAsOf}:{},
    version,editions,invalidated,...kickoffWindows?{kickoffWindows}:{},ratingHistory}
}
