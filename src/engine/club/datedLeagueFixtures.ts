// Immutable supplemental dates and completed scores. Never import a score
// at or after the selected opening day. Research updates require a new pin.
import schedules from './datedLeagueScheduleV1.json'
import scores from './datedLeagueScoresV1.json'
import schedulesV2 from './datedLeagueScheduleV2.json'
import schedulesV3 from './datedLeagueScheduleV3.json'
import stageSchedulesV3 from './datedStageScheduleV3.json'
import scoresV2 from './datedLeagueScoresV2.json'
import type {Options,Start} from './types'

type ScheduledRow = [string,number,string,string]
type ScheduledRowV2 = [string,number|null,string,string,0|1]
type ScoreRowV2 = [string,number|null,string,string,number,number]
export function datedLeagueFixtures(start:Start,code:string,season:string,options:Options){
  if(start!=='2026-07-01'||!options.schedulePolicy||!options.historicalCutoff||options.historicalCutoff<'2027-01-01')return []
  const key=code+'/'+season
  const v2=options.schedulePolicy!=='published-2027-v1'
  const rows:ScheduledRowV2[]=v2?[...((schedulesV2 as unknown as Record<string,ScheduledRowV2[]>)[key]??[]),...(options.schedulePolicy==='published-2027-v3'?((schedulesV3 as unknown as Record<string,ScheduledRowV2[]>)[key]??[]):[])]:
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

// Full published phase templates. A counterfactual rollover can produce a
// different field: keep genuine surviving fixtures and substitute only the
// missing club slots, explicitly marking those games as projected.
type StageSchedule = {field:string[];stages:Record<string,ScheduledRowV2[]>;groups?:string[][]}
export function datedStageTemplate(start:Start,code:string,season:string,options:Options,ids:string[]){
  if(start!=='2026-07-01'||options.schedulePolicy!=='published-2027-v3'||!options.historicalCutoff||options.historicalCutoff<'2027-01-01')return
  const data=(stageSchedulesV3 as unknown as Record<string,StageSchedule>)[code+'/'+season]
  if(!data||data.field.length!==ids.length||new Set(ids).size!==ids.length)return
  const members=new Set(ids),known=new Set(data.field)
  const absent=data.field.filter(id=>!members.has(id)).sort(),incoming=ids.filter(id=>!known.has(id)).sort()
  const replacements=new Map(absent.map((id,i)=>[id,incoming[i]]))
  const map=(id:string)=>replacements.get(id)??id
  return {groups:data.groups?.map(group=>group.map(map)),stages:Object.fromEntries(Object.entries(data.stages).map(([stage,rows])=>[stage,rows.map(([date,number,home,away,exact])=>({
    date,round:number??undefined,home:map(home),away:map(away),exact:!!exact,published:!replacements.has(home)&&!replacements.has(away)
  }))])),substituted:absent.length}
}
