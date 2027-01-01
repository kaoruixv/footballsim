import type {LeagueRule,Options,Start} from './types'

export const firstStartDate = '2025-07-01'
export const lastStartDate = '2027-01-01'

// The catalogue identifies the season and the ratings snapshot. The calendar
// may open earlier when a winter pack already contains dated first-half games.
export function calendarOrigin(start:Start,options:Options){
  const cutoff=options.historicalCutoff
  return options.resultPolicy&&cutoff&&cutoff<start?cutoff:start
}

/** Only pre-season launches can safely project a scoreless winter field.
 * Calendar-year memberships and incomplete/complex fields need evidence. */
export function earlyMembershipOpening(code:string,season:string,teams:number,date:string,rule?:LeagueRule){
  return season==='2025-26'&&date>=firstStartDate&&date<'2026-01-01'&&
    rule?.calendar==='winter'&&!rule.feederOnly&&!rule.championship&&!['AUT.3.sud','MEX.2'].includes(code)&&
    teams>=2&&rule.size===teams&&date<='2025-'+(rule.opens??'08-03')
}
