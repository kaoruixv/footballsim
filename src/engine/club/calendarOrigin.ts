import type {Options,Start} from './types'

export const firstStartDate = '2025-07-01'
export const lastStartDate = '2027-01-01'

// The catalogue identifies the season and the ratings snapshot. The calendar
// may open earlier when a winter pack already contains dated first-half games.
export function calendarOrigin(start:Start,options:Options){
  const cutoff=options.historicalCutoff
  return options.resultPolicy&&cutoff&&cutoff<start?cutoff:start
}
