import {useState} from 'react'
import {type GroupRowOutcome} from '../components/GroupStandingsCard'
import {fixtureMatrix,fixtureScore} from '../engine/fixtureMatrix'
import type {Edition,Fixture} from './contract'
import type {TableMark} from './tableInsights'
import {visibleFixture} from './ClubBracket'
import {Crest} from './Crest'

const zones={
  up:['DIRECT','bg-emerald-500'],promotion:['PLAYOFF','bg-blue-500'],
  survival:['BUBBLE','bg-orange-500'],down:['RELEGATED','bg-red-500']
} as const
function zone(m:TableMark){
  return Object.hasOwn(zones,m.kind)?zones[m.kind as keyof typeof zones]:undefined
}
const priority=['champion','up','down','ucl','uel','uecl','continental','promotion','survival','direct','playoff']
export function confirmedMarks(list:TableMark[]=[]){
  return list.filter(m=>!m.provisional).sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind))
}
export function rowOutcome(list:TableMark[]=[]):GroupRowOutcome & {primary?:TableMark}{
  const confirmed=confirmedMarks(list)
  const movement=confirmed.find(m=>m.kind==='up'||m.kind==='down')??list.find(zone)
  return {kind:movement?zone(movement)![0]:'NONE',primary:confirmed[0],label:confirmed.map(m=>m.title).join(' / ')}
}
export function StandingsLegend({marks,note}:{marks:Map<string,TableMark[]>;note?:string}){
  const annotations=new Map<string,string|undefined>()
  for(const list of marks.values())for(const m of list){
    const colour=zone(m)?.[1]
    if(!colour&&m.provisional)continue
    annotations.set(m.label+' · '+m.title,colour)
  }
  if(!marks.size&&!note)return null
  return <div className="flex flex-wrap gap-x-4 gap-y-2 p-3 text-xs text-muted" aria-label="Standings legend">
    {Array.from(annotations,([text,colour])=><span key={text} className="inline-flex items-center gap-1.5">
      {colour&&<span className={'h-2 w-2 shrink-0 rounded-full '+colour}/>}{text}
    </span>)}
    {note&&<span>{note}</span>}
    {!!marks.size&&<span>INF shows only confirmed outcomes.</span>}
  </div>
}

// Use the same reverse-cell and row-perspective rules as national groups.
export function HeadToHead({edition:e,open}:{edition:Edition;open:(f:Fixture)=>void}){
  const [expanded,setExpanded]=useState(false)
  const rows=e.table
  if(!rows?.length)return null
  const matches=e.fixtures.filter(f=>visibleFixture(f)&&f.counts&&!f.leg)
  if(!matches.length)return null
  const cells=fixtureMatrix(expanded?matches.map(f=>({id:f.id,homeId:f.home,awayId:f.away,stage:'GROUP',
    played:!!f.score&&!f.historicalUnknown,homeScore:f.score?.hg??null,awayScore:f.score?.ag??null})):[])
  const byId=new Map(matches.map(f=>[f.id,f]))
  return <details className="min-w-0 p-3 text-xs" onToggle={ev=>setExpanded(ev.currentTarget.open)}>
    <summary>Head-to-head fixtures</summary>
    {expanded&&<div className="max-h-96 overflow-auto" role="region" tabIndex={0} aria-label="Head-to-head fixtures">
      <table className="fm-data text-center"><caption className="p-2 text-left">Scores from the row club’s perspective. Select a match for details.</caption>
        <thead className="sticky top-0 z-10 bg-surface"><tr><th>Club</th>{rows.map(({club})=><th key={club} scope="col">
          <Crest club={e.clubs[club]}/><span className="sr-only">{e.clubs[club]?.name}</span>
        </th>)}</tr></thead>
        <tbody>{rows.map(({club})=><tr key={club}><th className="sticky left-0 bg-surface text-left" scope="row">{e.clubs[club]?.name}</th>
          {rows.map(({club:opp})=><td key={opp}>{cells.get(club+'|'+opp)?.map(m=>{
            const f=byId.get(m.id)!
            const description=[f.date,e.clubs[club]?.name,f.historicalUnknown?'result unknown':fixtureScore(m,club),e.clubs[opp]?.name,club===f.home?'(home)':'(away)'].join(' ')
            return <button className="fm-btn whitespace-nowrap" key={m.id} title={description} aria-label={description}
              data-fixture={m.id} onClick={()=>open(f)}>{f.historicalUnknown?'?':fixtureScore(m,club)}</button>
          })??'—'}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </details>
}
