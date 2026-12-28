import {GlobalCoefficients,CentralAccess} from './GlobalCoefficients'
import {useColumnSort} from '../components/ColumnSort'
import {useMemo,useState} from 'react'
import {NationFlag} from '../components/NationFlag'
import {UEFA_NATIONS} from '../data/nations/uefa'
import {AssociationLink,ClubLink,CompetitionLink} from './profiles/context'
import {accessView,coefficientView,competitionLabel,seasonLabel} from './tableInsights'
import type {State} from '../engine/club'
import type {Pack} from './contract'

export function CoefficientInfo(){
  return <details className="text-xs text-muted"><summary className="cursor-pointer font-semibold text-heading">How UEFA coefficients work</summary>
    <p className="mt-2">Association points: wins earn 2, draws 1 (half in qualifying), plus competition bonuses; divide by the number of distinct participating clubs. Club points include the competition-specific bonuses, qualifying elimination awards and guaranteed minima. A club coefficient is the higher of its five-season total or 20% of its association total.</p>
    <p className="mt-2">Coefficient rank is the position in the latest settled five-season ranking. Access rank is the position used to allocate European places for the displayed entry season, based on the ranking closed two seasons before entry; suspended associations are excluded from access. Domestic cup winners, European titleholders, performance spots and rebalancing can change the final entry routes. Liechtenstein has a cup-only route.</p>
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
    {confirmed.length===3&&<p className="mt-2 text-muted">Actual entries: {confirmed.map((e,i)=><span key={e.competition}>{i?' · ':''}<CompetitionLink code={e.competition} season={e.season} label={competitionLabel(e.competition)}/> {new Set(Object.values(e.entries!).flat().filter(id=>e.clubs[id]?.association===host)).size}</span>)}</p>}
    <CoefficientInfo/>
  </details>
}
function UefaRankings({packs,state,open}:{packs:Pack[];state?:State;open:(competition:string,id:string)=>void}){
  const [search,setSearch]=useState('')
  const [limit,setLimit]=useState(200)
  const [includeFloor,setIncludeFloor]=useState(false)
  const [kind,setKind]=useState<'club'|'association'>('club')
  const data=useMemo(()=>coefficientView(packs,state),[packs,state])
  const entryYear=(data.end??2024)+2
  const access=useMemo(()=>accessView(data.history,entryYear,state),[data.history,entryYear,state])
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
  const sort=useColumnSort(filtered,[r=>r.rank,r=>r.club.name,r=>data.earned[r.club.id]??0,r=>r.score])
  const value=(n:number|undefined)=>n===undefined?'—':n.toFixed(3)
  return <section className="fm-panel">
    <div className="fm-header-bar px-4"><h2 className="font-bold">UEFA coefficients</h2></div>
    <div className="grid gap-3 p-3"><p className="text-xs text-muted">{data.end===undefined?'No coefficient archive in this legacy save.':data.archiveOnly?'Opening archive only; this timeline does not settle UEFA coefficients. Through '+data.end+'/'+String(data.end+1).slice(-2)+'.':data.history.length?'Settled five-season coefficients through '+data.end+'/'+String(data.end+1).slice(-2)+'.':'Coefficient history unavailable.'} Club totals cover loaded clubs; historical archive coverage varies.</p>
      <div className="flex flex-wrap gap-2"><button className="fm-btn" aria-pressed={kind==='club'} onClick={()=>setKind('club')}>Club coefficients</button><button className="fm-btn" aria-pressed={kind==='association'} onClick={()=>setKind('association')}>Association rankings & access</button></div>
      <CoefficientInfo/>
      {kind==='club'&&<><input className="fm-control w-full" aria-label="Search club coefficients" type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(200)}}/><label className="flex gap-2 text-xs text-muted"><input type="checkbox" checked={includeFloor} onChange={e=>{setIncludeFloor(e.target.checked);setLimit(200)}}/> Include clubs without recorded European points (association minimum)</label></>}
    </div>
    {kind==='club'?<><div className="overflow-auto"><table className="fm-data w-full"><thead><tr>{['#','Club','Earned (5 seasons)','UEFA coefficient'].map((h,i)=>sort.header(h,i,undefined,i===0?'ascending':undefined))}</tr></thead><tbody>{sort.ordered.slice(0,limit).map(({row:r})=><tr key={r.club.id}><td>{r.rank??'—'}</td><td><ClubLink club={r.club}/></td><td>{value(data.earned[r.club.id]??0)}</td><td>{r.score?.toFixed(3)??'Unknown'}{r.score!==undefined&&r.score>(data.earned[r.club.id]??0)&&<small className="block text-muted">Association minimum</small>}</td></tr>)}</tbody></table></div>{filtered.length>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(n=>n+200)}>Show more clubs</button>}</>:
    <AssociationCoefficients data={data} access={access} entryYear={entryYear}/>}
  </section>
}

export function ClubRankings(props:{packs:Pack[];state?:State;open:(competition:string,id:string)=>void}){
  const [region,setRegion]=useState<'UEFA'|'AFC'|'CAF'|'CONCACAF'>('UEFA')
  return <><div className="flex flex-wrap gap-2 p-3" aria-label="Confederation ranking">{(['UEFA','AFC','CAF','CONCACAF'] as const).map(c=><button key={c} className="fm-btn" aria-pressed={region===c} onClick={()=>setRegion(c)}>{c}</button>)}</div>{region==='UEFA'?<UefaRankings {...props}/>:region==='CONCACAF'?<CentralAccess packs={props.packs} state={props.state}/>:<GlobalCoefficients key={region} region={region} packs={props.packs} state={props.state}/>}</>
}

// Keep the full association archive visible, including suspended associations
// that have historical points but no current UEFA access places.
export function AssociationCoefficients({data,access,entryYear}:{data:ReturnType<typeof coefficientView>;access:ReturnType<typeof accessView>;entryYear:number}){
  const nations=new Map(UEFA_NATIONS.map(n=>[n.code,n]))
  const byHost=new Map(access.map(row=>[row.host,row]))
  const hosts=[...new Set([...byHost.keys(),...Object.keys(data.associations),...Object.keys(data.current?.associations??{})])]
  const rows=hosts.sort((a,b)=>(data.associations[b]??-1)-(data.associations[a]??-1)||(byHost.get(a)?.rank??999)-(byHost.get(b)?.rank??999)||a.localeCompare(b))
  const years=Array.from({length:5},(_,i)=>(data.end??data.currentYear-1)-4+i)
  const yearLabel=(year:number)=>seasonLabel(year+'-'+String(year+1).slice(-2))
  const value=(n:number|undefined)=>n===undefined?'—':n.toFixed(3)
  const sort=useColumnSort(rows,[(host,i)=>data.associations[host]==null?undefined:i+1,host=>host,...years.map(year=>(host:string)=>data.annual.get(year)?.associations[host]),host=>data.current?.associations[host],host=>data.associations[host],host=>byHost.get(host)?.rank,...['UCL','UEL','UECL'].map(c=>(host:string)=>byHost.get(host)?.slots.filter(s=>competitionLabel(s)===c).length??0)])
  return <><p className="px-3 pb-2 text-xs text-muted">Five settled seasons and current-season gain. Coefficient rank reflects the displayed settled total; access rank determines base places for {yearLabel(entryYear)} using the list closed after {yearLabel(entryYear-2)}. Dashes denote unavailable records or no access. Extra places not included. {access[0]?.referenceComplete?'':'Access uses the baseline order until five eligible seasons are available.'}</p>
    <div className="overflow-x-auto" role="region" aria-label="Association coefficients and access" tabIndex={0}><table className="fm-data w-full text-xs whitespace-nowrap"><thead><tr>{['Coefficient rank','Association',...years.map(yearLabel),yearLabel(data.currentYear)+' gain','5-season total','Access rank','UCL','UEL','UECL'].map((h,i)=>sort.header(h,i,undefined,i===0||h==='Access rank'?'ascending':undefined))}</tr></thead><tbody>{sort.ordered.map(({row:host,index:i})=>{
      const nation=nations.get(host),r=byHost.get(host)
      return <tr key={host}><td>{data.associations[host]==null?'—':i+1}</td><th scope="row"><AssociationLink code={host} label={nation?.name??host}><span className="flex items-center gap-2">{nation&&<NationFlag nation={nation} size="sm"/>}{host}</span></AssociationLink></th>{years.map(year=><td key={year}>{value(data.annual.get(year)?.associations[host])}</td>)}<td>{value(data.current?.associations[host])}</td><td className="font-bold">{value(data.associations[host])}</td><td>{r?.rank??'—'}</td>{['UCL','UEL','UECL'].map(c=><td key={c}>{r?.slots.filter(s=>competitionLabel(s)===c).length??0}</td>)}</tr>
    })}</tbody></table></div></>
}
