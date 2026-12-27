import {useState} from 'react'
import {LEGEND_DOT,type GroupRowOutcome,type LegendAnnotation} from '../components/GroupStandingsCard'
import {fixtureMatrix,fixtureScore} from '../engine/fixtureMatrix'
import type {Edition,Fixture} from './contract'
import type {TableMark} from './tableInsights'
import {visibleFixture} from './ClubBracket'
import {Crest} from './Crest'

const kinds:Record<TableMark['kind'],LegendAnnotation['kind']>={
  champion:'DIRECT',up:'DIRECT',ucl:'DIRECT',uel:'DIRECT',uecl:'DIRECT',direct:'DIRECT',
  playoff:'PLAYOFF',promotion:'PLAYOFF',survival:'BUBBLE',comparison:'BUBBLE',down:'RELEGATED'
}
// Table colours can show the current sporting zone, but INF promises only
// secured outcomes. Prefer the position-based zone when a weaker route is secured.
export function confirmedMarks(list:TableMark[]=[]){
  const confirmed=list.filter(m=>!m.provisional)
  const europe=['ucl','uel','uecl']
  const strongest=europe.find(kind=>confirmed.some(m=>m.kind===kind))
  return confirmed.filter(m=>!europe.includes(m.kind)||m.kind===strongest)
}
export function rowOutcome(list:TableMark[]=[]):GroupRowOutcome{
  const primary=list.find(m=>m.provisional)??list[0]
  return {kind:primary?kinds[primary.kind]:'NONE',label:confirmedMarks(list).map(m=>m.title).join(' / ')}
}
export function StandingsLegend({marks}:{marks:Map<string,TableMark[]>}){
  const annotations=new Map<string,LegendAnnotation>()
  let provisional=false
  for(const list of marks.values())for(const m of list){
    const text=m.label+' · '+m.title
    annotations.set(text,{kind:kinds[m.kind],text})
    provisional ||= !!m.provisional
  }
  if(!annotations.size)return null
  return <div className="flex flex-wrap gap-x-4 gap-y-2 p-3 text-xs text-muted" aria-label="Standings legend">
    {Array.from(annotations.values(),a=><span key={a.text} className="inline-flex items-center gap-1.5">
      <span className={'h-2 w-2 shrink-0 rounded-full '+LEGEND_DOT[a.kind]}/>{a.text}
    </span>)}
    <span>{provisional?'Left-edge colours show current zones. INF shows only confirmed outcomes.':'INF shows confirmed outcomes.'}</span>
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
