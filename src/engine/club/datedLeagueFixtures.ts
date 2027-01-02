// Immutable supplemental dates and completed scores. Never import a score
// at or after the selected opening day. Research updates require a new pin.
import schedules from './datedLeagueScheduleV1.json'
import scores from './datedLeagueScoresV1.json'
import type {Options,Start} from './types'

type ScheduledRow = [string,number,string,string]
type ScoreRow = [...ScheduledRow,number,number]
export function datedLeagueFixtures(start:Start,code:string,season:string,options:Options){
  if(start!=='2026-07-01'||options.schedulePolicy!=='published-2027-v1'||!options.historicalCutoff||options.historicalCutoff<'2027-01-01')return []
  const key=code+'/'+season
  const rows=(schedules as unknown as Record<string,ScheduledRow[]>)[key]??[]
  const completed=(scores as unknown as Record<string,ScoreRow[]>)[key]??[]
  const results=new Map(completed.map(([date,round,home,away,hg,ag])=>[[date,round,home,away].join('/'),{hg,ag}]))
  const cutoff=options.historicalCutoff
  return rows.map(([date,round,home,away])=>({
    date,round,home,away,
    score:date<cutoff?results.get([date,round,home,away].join('/')):undefined
  }))
}

export function datedResultCount(code:string,season:string,start:string,date:string){
  if(date<'2027-01-01')return 0
  return ((scores as unknown as Record<string,ScoreRow[]>)[code+'/'+season]??[]).filter(r=>r[0]>=start&&r[0]<date).length
}
