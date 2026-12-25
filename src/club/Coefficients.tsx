import {useMemo,useState} from 'react'
import {NationFlag} from '../components/NationFlag'
import {UEFA_NATIONS} from '../data/nations/uefa'
import {Crest} from './Crest'
import {accessView,coefficientView,competitionLabel,seasonLabel} from './tableInsights'
import type {State} from '../engine/club'
import type {Pack} from './contract'

export function CoefficientInfo(){
  return <details className="text-xs text-muted"><summary className="cursor-pointer font-semibold text-heading">How UEFA coefficients work</summary>
    <p className="mt-2">Association points: wins earn 2, draws 1 (half in qualifying), plus competition bonuses; divide by the number of distinct participating clubs. Club points include the competition-specific bonuses, qualifying elimination awards and guaranteed minima. A club coefficient is the higher of its five-season total or 20% of its association total.</p>
    <p className="mt-2">The ranking shown uses settled seasons. The access list uses the five-year ranking closed two seasons before entry. Domestic cup winners, European titleholders, performance spots and rebalancing can change the final entry routes. Liechtenstein has a cup-only route.</p>
    <a className="mt-2 inline-block text-accent-ink underline" href="https://www.uefa.com/nationalassociations/uefarankings/" target="_blank" rel="noreferrer">UEFA ranking rules ↗</a>
  </details>
}
export function LeagueAccess({pack,year,state,coefficients}:{pack:Pack;year:number;state?:State;coefficients:ReturnType<typeof coefficientView>}){
  const host=pack.competition.split('.')[0]
  const row=accessView(coefficients.history,year,state).find(r=>r.host===host)
  if(!row||pack.tier!==1)return null
  const confirmed=state?.editions.filter(e=>e.season===year+'-'+String(year+1).slice(-2)&&e.competition.startsWith('UEFA.')&&e.entries)??[]
  return <details className="mx-3 mt-3 rounded-lg border border-line p-3 text-xs">
    <summary className="cursor-pointer font-semibold">UEFA access · {seasonLabel(year+'-'+String(year+1).slice(-2))} · {row.modern?(!row.referenceComplete?'Baseline access':'Rank '+(row.rank??'—')):'Legacy access list'}</summary>
    <div className="mt-2 flex flex-wrap gap-3">{['UCL','UEL','UECL'].map(name=><span key={name}><strong>{name}</strong> {row.slots.filter(s=>competitionLabel(s)===name).length}</span>)}</div>
    <p className="mt-2 text-muted">Base allocation including the domestic cup route, before extra places and rebalancing. {!row.referenceComplete?'This timeline uses a fallback access list.':''} Access reference: through {year-2}/{String(year-1).slice(-2)}.</p>
    <p className="mt-2 text-muted">{row.slots.map(slot=>competitionLabel(slot)+' · '+(slot.endsWith('.direct')?'Direct':slot.split('.')[1])).join(' / ')}</p>
    {confirmed.length===3&&<p className="mt-2 text-muted">Actual entries: {confirmed.map(e=>competitionLabel(e.competition)+' '+new Set(Object.values(e.entries!).flat().filter(id=>e.clubs[id]?.association===host)).size).join(' · ')}</p>}
    <CoefficientInfo/>
  </details>
}
export function ClubRankings({packs,state,open}:{packs:Pack[];state?:State;open:(competition:string,id:string)=>void}){
  const [search,setSearch]=useState('')
  const [limit,setLimit]=useState(200)
  const [includeFloor,setIncludeFloor]=useState(false)
  const [kind,setKind]=useState<'club'|'association'>('club')
  const data=useMemo(()=>coefficientView(packs,state),[packs,state])
  const entryYear=(data.end??2024)+2
  const access=useMemo(()=>accessView(data.history,entryYear,state),[data.history,entryYear,state])
  const associationRows=[...access].sort((a,b)=>(data.associations[b.host]??-1)-(data.associations[a.host]??-1))
  const rows=useMemo(()=>{
    const latest=new Map(state?.editions.map(e=>[e.competition,e]))
    const clubs=new Map<string,{club:Pack['clubs'][string];competition:string;score?:number}>()
    for(const p of packs)for(const club of Object.values(latest.get(p.competition)?.clubs??p.clubs)){
      if(!clubs.has(club.id))clubs.set(club.id,{club,competition:p.competition,score:data.end===undefined?undefined:data.scores[club.id]})
    }
    return [...clubs.values()].sort((a,b)=>(b.score??-1)-(a.score??-1)||a.club.name.localeCompare(b.club.name))
  },[packs,state,data])
  let index=0,rank=0,previous:number|undefined
  const ranked=rows.map(r=>{
    if(!data.earned[r.club.id])return {...r,rank:undefined}
    index++
    if(!rank||r.score!==previous)rank=index
    previous=r.score
    return {...r,rank}
  })
  const filtered=ranked.filter(r=>(includeFloor||!!data.earned[r.club.id]||!!search.trim())&&r.club.name.toLowerCase().includes(search.toLowerCase()))
  const years=Array.from({length:5},(_,i)=>data.currentYear-5+i)
  const yearLabel=(year:number)=>seasonLabel(year+'-'+String(year+1).slice(-2))
  const value=(n:number|undefined)=>n===undefined?'—':n.toFixed(3)
  return <section className="fm-panel">
    <div className="fm-header-bar px-4"><h2 className="font-bold">UEFA coefficients</h2></div>
    <div className="grid gap-3 p-3"><p className="text-xs text-muted">{data.end===undefined?'No coefficient archive in this legacy save.':data.archiveOnly?'Opening archive only; this timeline does not settle UEFA coefficients. Through '+data.end+'/'+String(data.end+1).slice(-2)+'.':data.history.length?'Settled five-season coefficients through '+data.end+'/'+String(data.end+1).slice(-2)+'.':'Coefficient history unavailable.'} Club totals cover loaded clubs; historical archive coverage varies.</p>
      <div className="flex flex-wrap gap-2"><button className="fm-btn" aria-pressed={kind==='club'} onClick={()=>setKind('club')}>Club coefficients</button><button className="fm-btn" aria-pressed={kind==='association'} onClick={()=>setKind('association')}>Association rankings & access</button></div>
      <CoefficientInfo/>
      {kind==='club'&&<><input className="fm-control w-full" aria-label="Search club coefficients" type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(200)}}/><label className="flex gap-2 text-xs text-muted"><input type="checkbox" checked={includeFloor} onChange={e=>{setIncludeFloor(e.target.checked);setLimit(200)}}/> Include clubs without recorded European points (association minimum)</label></>}
    </div>
    {kind==='club'?<><div className="overflow-auto"><table className="fm-data w-full"><thead><tr><th>#</th><th>Club</th><th>Earned (5 seasons)</th><th>UEFA coefficient</th></tr></thead><tbody>{filtered.slice(0,limit).map(r=><tr key={r.club.id}><td>{r.rank??'—'}</td><td><button className="flex items-center gap-2 text-left" onClick={()=>open(r.competition,r.club.id)}><Crest club={r.club}/>{r.club.name}</button></td><td>{value(data.earned[r.club.id]??0)}</td><td>{r.score?.toFixed(3)??'Unknown'}{r.score!==undefined&&r.score>(data.earned[r.club.id]??0)&&<small className="block text-muted">Association minimum</small>}</td></tr>)}</tbody></table></div>{filtered.length>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(n=>n+200)}>Show more clubs</button>}</>:
    <><p className="px-3 pb-2 text-xs text-muted">Current gain includes recorded match points and secured bonuses, not unsettled league-position bonuses. Dashes denote unavailable records. Base access for {entryYear}/{String(entryYear+1).slice(-2)} · qualifying and direct places combined. Extra places not included. {access[0]?.referenceComplete?'':'Access uses the baseline order until five eligible seasons are available.'}</p><div className="overflow-auto"><table className="fm-data w-full text-xs"><thead><tr>{['Rank','Association','Coefficient','Access rank','UCL','UEL','UECL'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{associationRows.map((r,i)=><tr key={r.host}><td>{data.associations[r.host]==null?'—':i+1}</td><td>{r.host}</td><td>{data.associations[r.host]?.toFixed(3)??'—'}</td><td>{r.rank??'—'}</td>{['UCL','UEL','UECL'].map(c=><td key={c}>{r.slots.filter(s=>competitionLabel(s)===c).length}</td>)}</tr>)}</tbody></table></div></>}
  </section>
}
