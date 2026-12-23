import {useMemo,useState} from 'react'
import {fixtureDate,scheduledRounds} from './calendar'
import type {Template} from './schema'
import type {Pool,Step} from './plan'
import {Button} from './controls'

type Props={t:Template; steps:Step[]; teams:Pool; occupied:Set<string>}
export function CalendarPreview({t,steps,teams,occupied}:Props){
  const [limit,show]=useState(24)
  const fixed=useMemo(()=>steps.flatMap(step=>{
    if(!step.draw)return []
    return scheduledRounds(step.stage,step.draw,t.seed).flatMap((round,r)=>round.map(({home,away},slot)=>{
      const date=fixtureDate(step.start,r,t.interval,slot,t.venues.length)
      const clashes=[home,away].filter(id=>occupied.has(date+'/'+id))
      const venue=t.venues[slot%t.venues.length]??(t.neutral||step.stage.neutral?'Central ground '+(slot+1):teams[home].name+' · Home')
      return {date,stage:step.stage.name,home,away,venue,clashes}
    }))
  }).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),[t,steps,teams,occupied])
  const overlaps=fixed.filter(x=>x.clashes.length)
  return <>
    {overlaps.length>0&&<details className="cw-warning">
      <summary>{overlaps.length} fixtures overlap a source timeline</summary>
      <p>Change the opening date to avoid these games. Workshop results stay separate.</p>
      {overlaps.map((x,i)=><p key={i}>{x.date} · {x.clashes.map(id=>teams[id].name).join(', ')}</p>)}
    </details>}
    <details>
      <summary>Preview fixtures · {fixed.length} known</summary>
      <p>Shows confirmed pairings before qualification, replays and later knockout rounds. Only known dates can be compared to pending source fixtures.</p>
      {fixed.slice(0,limit).map((x,i)=><div className="cw-file" key={i}>
        <p>{x.date} · {x.stage} · {x.venue}</p>
        <strong>{teams[x.home].name} vs {teams[x.away].name}</strong>
      </div>)}
      {limit<fixed.length&&<Button onClick={()=>show(limit+24)}>Show more pairings</Button>}
    </details>
  </>
}
