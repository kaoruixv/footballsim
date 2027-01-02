// Immutable supplemental dates and completed scores. Never import a score
// at or after the selected opening day. Research updates require a new pin.
import schedules from './datedLeagueScheduleV1.json'
import scores from './datedLeagueScoresV1.json'
import schedulesV2 from './datedLeagueScheduleV2.json'
import scoresV2 from './datedLeagueScoresV2.json'
import type {Options,Start} from './types'

type ScheduledRow = [string,number,string,string]
type ScheduledRowV2 = [string,number|null,string,string,0|1]
type ScoreRowV2 = [string,number|null,string,string,number,number]
export function datedLeagueFixtures(start:Start,code:string,season:string,options:Options){
  if(start!=='2026-07-01'||!options.schedulePolicy||!options.historicalCutoff||options.historicalCutoff<'2027-01-01')return []
  const key=code+'/'+season
  const v2=options.schedulePolicy==='published-2027-v2'
  const rows:ScheduledRowV2[]=v2?((schedulesV2 as unknown as Record<string,ScheduledRowV2[]>)[key]??[]):
    ((schedules as unknown as Record<string,ScheduledRow[]>)[key]??[]).map(r=>[...r,1])
  const completed:ScoreRowV2[]=((v2?scoresV2:scores) as unknown as Record<string,ScoreRowV2[]>)[key]??[]
  const results=new Map(completed.map(([date,round,home,away,hg,ag])=>[[date,round,home,away].join('/'),{hg,ag}]))
  const cutoff=options.historicalCutoff
  return rows.map(([date,round,home,away,exact])=>({
    date,round:round??undefined,home,away,exact:!!exact,
    score:date<cutoff?results.get([date,round,home,away].join('/')):undefined
  }))
}

export function datedResultCount(code:string,season:string,start:string,date:string){
  if(date<'2027-01-01')return 0
  return ((scoresV2 as unknown as Record<string,ScoreRowV2[]>)[code+'/'+season]??[]).filter(r=>r[0]>=start&&r[0]<date).length
}
