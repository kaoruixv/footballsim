import {dateDay,workload,type Workload} from '../management'
import {cardPoints} from './discipline'
import type {Fixture,Inputs} from './types'

export type Scorer = {teamId:string;name:string;id?:string;ownGoal?:true}
export type CompactReport = {scorers:Scorer[];load?:Record<string,Workload['players']>;discipline?:Record<string,number>}

// Prune at January rating boundaries after at least one full calendar year.
// This also keeps calendar-day fast paths independent of archive scanning.
export function shouldCompact(input:Inputs,key:string,f:Fixture){
  return input.options.compactReports===true&&(input.settings[key.split('/')[0]]==='background'||
    input.options.compactPinned?.[key]===1||f.date<`${Number(input.date.slice(0,4))-1}-01-01`)
}
export function compactFixture(f:Fixture,key:string):Fixture {
  if(f.compact||!f.score||f.source==='historical'||f.historicalUnknown)return f
  const {players,detail:_detail,kickoff:_kickoff,...score}=f
  const scorers:Scorer[]=(players?.goals??[]).filter(g=>g.scorerName).map(g=>({teamId:g.teamId,name:g.scorerName,
    ...(g.scorerId?{id:g.scorerId}:{}),...(g.isOwnGoal?{ownGoal:true as const}:{})}))
  // Minimal internal condition ledger, not match statistics. Exact workloads
  // and discipline are needed by future lineups and fair-play tiebreaks.
  const ids=[f.home,f.away]
  return {...score,compact:{scorers,...players?{
    load:Object.fromEntries(ids.map(id=>[id,workload(key,dateDay(f.date),id,players,true).players])),
    ...(players.cards?{discipline:Object.fromEntries(ids.map(id=>[id,cardPoints(players.cards!,id)]))}:{})}:{} }}
}
export function fixtureScorers(f:Pick<Fixture,'compact'|'players'>):Scorer[]{
  return f.compact?.scorers??(f.players?.goals??[]).filter(g=>g.scorerName).map(g=>({teamId:g.teamId,name:g.scorerName,id:g.scorerId,...g.isOwnGoal?{ownGoal:true as const}:{}}))
}
