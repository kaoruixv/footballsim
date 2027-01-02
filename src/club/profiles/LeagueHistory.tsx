import {useMemo,useState} from 'react'
import {ColumnSorting} from '../../components/ColumnSort'
import {Crest} from '../Crest'
import type {Edition,Pack} from '../contract'
import type {State} from '../../engine/club'
import {positionSnapshots,seasonYear,tableMarks,type HistoryPoint} from '../tableInsights'
import {rowOutcome} from '../StandingsPresentation'

const colours=['var(--color-accent-ink)','#a855f7','#e58218','#0891b2','#e54980']
const bandNames={DIRECT:'Promotion',PLAYOFF:'Promotion playoff',BUBBLE:'Relegation playoff',RELEGATED:'Relegation'}
const modes=['Position','Points','Elo'] as const
type Mode=typeof modes[number]
type Point={date:string;league?:HistoryPoint;values:Record<string,number>}

export function eloPoints(e:Edition,history:HistoryPoint[],state?:State):Point[]{
  const start=seasonYear(e.season),boundary=e.season.length===4?'-01-01':'-07-01'
  return (state?.ratingHistory??[]).flatMap(entry=>{
    if(entry.date<start+boundary||entry.date>(start+1)+boundary)return []
    const values:Record<string,number>={}
    for(const {club} of e.table??[]){
      const change=entry.changes[club]
      if(change)values[club]=change.after
    }
    return Object.keys(values).length?[{date:entry.date,league:history.filter(h=>h.date<entry.date).at(-1),values}]:[]
  })
}

// Keep the sporting cut lines even after individual playoff results arrive.
function zones(e:Edition,pack:Pack,packs:Pack[],state?:State){
  const preview={...e,complete:false,champion:undefined,movements:[],fixtures:[]}
  const marks=tableMarks(preview,pack,packs,[],state&&{...state,editions:[]})
  return e.table!.map(r=>rowOutcome(marks.get(r.club)).kind)
}

export function LeagueHistory({edition:e,id,packs,state}:{edition:Edition;id:string;packs:Pack[];state?:State}){
  const pack=packs.find(p=>p.competition===e.competition)!
  const [mode,setMode]=useState<Mode>('Position')
  const [others,setOthers]=useState<string[]>([])
  const [index,setIndex]=useState<number>()
  const clubs=[id,...others]
  const name=(c:string)=>e.clubs[c]?.name??c
  const history=useMemo(()=>positionSnapshots(e,pack,state),[e,pack,state])
  const bands=useMemo(()=>zones(e,pack,packs,state),[e,pack,packs,state])
  const series=useMemo<Point[]>(()=>mode==='Elo'?eloPoints(e,history,state):
    history.map(h=>({date:h.date,league:h,values:mode==='Position'?h.positions:h.points})),[mode,e,history,state])
  const data=series.flatMap(p=>clubs.map(c=>p.values[c]).filter(Number.isFinite))
  const rank=mode==='Position',n=e.table!.length
  const low=rank?1:Math.floor(Math.min(...data)),high=rank?n:Math.ceil(Math.max(...data))
  const last=series.length-1,at=Math.min(index??last,last),point=series[at]
  const x=(i:number)=>last?44+408*i/last:248
  const y=(v:number)=>rank?8+172*(v-.5)/n:high===low?94:16+156*(high-v)/(high-low)
  const ticks=Array.from(new Set([low,Math.round((low+high)/2),high]))
  return <div className="mt-3 min-w-0 text-xs">
    <div className="history-modes flex flex-wrap gap-1">{modes.map(m=><button key={m} className="fm-btn" aria-pressed={mode===m}
      onClick={()=>{setMode(m);setIndex(undefined)}}>{m}</button>)}</div>
    <div className="my-2 flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 font-semibold">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent-ink"/>{name(id)}
      </span>
      {clubs.slice(1).map((c,i)=><button key={c}
      aria-label={'Remove '+name(c)} onClick={()=>setOthers(others.filter(o=>o!==c))}
      className="inline-flex max-w-full items-center gap-1 rounded bg-surface px-2 py-1.5 font-semibold">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background:colours[i+1]}}/>{name(c)} ×</button>)}
      {clubs.length<Math.min(n,colours.length)&&<select className="fm-control max-w-full" aria-label="Compare clubs" value=""
        onChange={ev=>setOthers([...others,ev.target.value])}><option value="" disabled>+ Compare club</option>
        {e.table!.filter(r=>!clubs.includes(r.club)).sort((a,b)=>name(a.club).localeCompare(name(b.club))).map(r=>
          <option key={r.club} value={r.club}>{name(r.club)}</option>)}</select>}
    </div>
    {mode==='Elo'&&<p className="text-muted">Saved Elo checkpoints at the start of each half-year. Ratings include results across competitions.</p>}
    {!data.length?<p className="py-3 text-muted">{mode==='Elo'?'No saved Elo checkpoints for this season.':'No dated league results available.'}</p>:<>
      <svg role="img" aria-label={'League '+mode.toLowerCase()+' by recorded match date'} viewBox="0 0 470 205"
        className="league-chart w-full touch-pan-y rounded bg-surface" onPointerDown={pick} onPointerMove={pick}>
        {rank&&bands.map((kind,i)=>kind!=='NONE'&&<rect key={i} data-zone={kind} x="44" width="408"
          y={8+i*172/n} height={172/n} fill="rgb(var(--zone) / 10%)"/>)}
        {ticks.map(v=><g key={v}><text x="38" y={y(v)+4} fontSize="13" textAnchor="end" fill="currentColor">{v}</text>
          <path d={'M44 '+y(v)+'h408'} stroke="currentColor" opacity=".15"/></g>)}
        <path d={'M'+x(at)+' 9v170'} stroke="currentColor" strokeDasharray="3 3" opacity=".6"/>
        {clubs.map((c,i)=><g key={c} stroke={colours[i]} fill={colours[i]}>
          <path d={series.map((p,j)=>p.values[c]===undefined?'':(series[j-1]?.values[c]===undefined?'M':'L')+x(j)+' '+y(p.values[c])).join(' ')}
            fill="none" strokeWidth={i?2:2.8} strokeLinejoin="round"/>
          {series.map((p,j)=>p.values[c]!==undefined&&<circle key={p.date} cx={x(j)} cy={y(p.values[c])} r={j===at?5:1.5}/>)}
        </g>)}
        {(last?[0,last]:[0]).map(i=><text key={i} x={i?452:44} y="197" fontSize="13" textAnchor={i?'end':'start'} fill="currentColor">{series[i].date}</text>)}
      </svg>
      {rank&&<div className="league-chart my-1 flex flex-wrap gap-x-3 gap-y-1 text-muted">
        {[...new Set(bands)].map(kind=>kind!=='NONE'&&kind!=='UNL_PLAYOFF'&&<span key={kind} className="inline-flex items-center gap-1">
          <span data-zone={kind} className="h-2 w-2 rounded-sm" style={{background:'rgb(var(--zone))'}}/>{bandNames[kind]}
        </span>)}
      </div>}
      {last>0&&<input type="range" aria-label="History date" aria-valuetext={point.date} min={0} max={last} value={at}
        className="my-2 w-full" onChange={ev=>setIndex(Number(ev.target.value))}/>}
      <section aria-label="Selected date" className="rounded bg-surface p-2 tabular-nums">
        <strong>{point.date}</strong>{mode==='Elo'&&point.league&&<span> · Table through {point.league.date}</span>}
        {clubs.map((c,i)=>{
          const h=point.league
          const games=h?.games.filter(f=>f.home===c||f.away===c)??[]
          return <div key={c} className="mt-2 border-l-2 pl-2" style={{borderColor:colours[i]}}>
            <div className="flex flex-wrap items-center gap-1"><Crest club={e.clubs[c]} size={16}/><strong>{name(c)}</strong>
              {mode==='Elo'&&<span> · {point.values[c]?.toFixed(1)??'—'} Elo</span>}</div>
            {h&&<p>#{h.positions[c]} · {h.points[c]} pts · {h.played[c]} played</p>}
            {games.map(f=><p key={f.id} className="text-muted">{f.stage&&f.stage!=='league'?f.stage.replaceAll('-',' ')+' · ':''}{f.round?(f.projectedMatchday?'Projected round ':'Matchday ')+f.round+' · ':''}{name(f.home)} {f.score!.hg}–{f.score!.ag} {name(f.away)}</p>)}
            {h&&!games.length&&<p className="text-muted">No league match on this date</p>}
          </div>
        })}
      </section>
    </>}
    {!!history.length&&<details className="mt-2">
      <summary>Recorded positions by date · {name(id)}</summary>
      <div className="max-h-52 overflow-auto">
        <ColumnSorting rows={history} keys={[h=>h.date,h=>h.positions[id],h=>h.played[id],h=>h.points[id]]}>
          {sort=><table className="fm-data w-full"><thead><tr>{sort.header('Date',0)}{sort.header('Position',1,undefined,'ascending')}
            {sort.header('P',2)}{sort.header('Pts',3)}</tr></thead>
            <tbody>{sort.ordered.map(({row:h})=><tr key={h.date}><td>{h.date}</td><td>{h.positions[id]}</td><td>{h.played[id]}</td><td>{h.points[id]}</td></tr>)}</tbody>
          </table>}
        </ColumnSorting>
      </div>
    </details>}
    <p className="mt-2 text-muted">League points include deductions and split adjustments. Playoff results are listed in Fixtures.</p>
  </div>
  function pick(ev:React.PointerEvent<SVGSVGElement>){
    const box=ev.currentTarget.getBoundingClientRect()
    setIndex(Math.min(last,Math.max(0,Math.round(((ev.clientX-box.left)*470/box.width-44)/408*last))))
  }
}
