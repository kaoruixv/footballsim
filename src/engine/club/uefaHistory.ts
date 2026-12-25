import archive from './uefa-history.json'
import type { SeasonScores } from './coefficients'
import type { Start } from './types'

// Annual sporting points, never the five-year minimum or the ordinal seed.
// Array index zero is 2020/21. See C64-UEFA.md for sources and ID coverage.
function column(series:Record<string,number[]>, index:number) {
  return Object.fromEntries(Object.entries(series).filter(([,v])=>v[index]>0).map(([id,v])=>[id,v[index]]))
}
export function startingHistory(start:Start):SeasonScores[] {
  return Array.from({length:start==='2026-01-01'?5:6},(_,i)=>({
    year:2020+i, associations:column(archive.associations,i), clubs:column(archive.clubs,i)
  }))
}

// January packs begin at the league phase. Only the qualifying points,
// exit awards and original national divisors belong in this opening balance.
export const januaryOpening = {
  qualifying:archive.qualifying as Record<string,number[]>,
  eliminated:archive.eliminated
}
