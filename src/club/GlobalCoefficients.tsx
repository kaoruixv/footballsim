import {centralPerformance,centralQuotas} from "../engine/club/global/january"
import {useMemo,useState} from 'react'
import {useColumnSort} from '../components/ColumnSort'
import {coefficientAccess,continentalRanking,type Region} from '../engine/club/global/coefficients'
import type {State} from '../engine/club'
import type {Pack} from './contract'

export function GlobalCoefficients({region,packs,state}:{region:Region;packs:Pack[];state?:State}){
  const pack=packs.find(p=>p.competition.startsWith(region+'.')&&p.continental?.regional)
  const data=pack?.continental?.regional
  const start=state?.start??pack?.start??'2026-01-01'
  const editions=state?.editions??[]
  const year=Number((state?.date??start).slice(0,4))
  const end=year-((state?.date??start).slice(5,10)<'07-01'?1:0)
  const [zone,setZone]=useState('West')
  const [chosen,setChosen]=useState<number>()
  const entryYear=chosen??Math.max(2027,end+(region==='CAF'?1:2))
  const access=useMemo(()=>data?coefficientAccess(data,start,editions,entryYear):undefined,[data,start,editions,entryYear])
  const group=access?.groups.find(g=>region==='CAF'||g.zone===zone)
  const ranks=useMemo(()=>{
    if(!group)return
    for(let y=end;y>=2025;y--){
      const view=continentalRanking(region,start,editions,y,group.rows.map(r=>r.host))
      if(view.complete)return {...view,end:y}
    }
  },[region,start,editions,end,group])
  const rows=(ranks?.rows??group?.rows??[]).map((r,i)=>{
    const values=region==='CAF'?[access?.caf?.['CAF.cl']?.[r.host]??0,access?.caf?.['CAF.cc']?.[r.host]??0]:
      entryYear===2027?['AFC.elite','AFC.two','AFC.challenge'].flatMap(c=>[data?.shape?.[c]?.[zone]?.filter(h=>h===r.host).length??0,data?.shape?.[c]?.[zone+' preliminary']?.filter(h=>h===r.host).length??0]):
      access?.allocation?.[zone]?.[r.host]??[0,0,0,0,0,0]
    return {host:r.host,rank:i+1,points:r.points,values,accessRank:group?.complete?group.rows.findIndex(row=>row.host===r.host)+1:undefined}
  })
  const years=ranks?.years??group?.years??[]
  const sort=useColumnSort(rows,[r=>r.rank,r=>r.host,...years.map(y=>(r:typeof rows[number])=>ranks?.history.get(y)?.[r.host]),r=>r.points,r=>r.accessRank,...(region==='CAF'?[0,1]:[0,1,2,3,4,5]).map(i=>(r:typeof rows[number])=>r.values[i])])
  const headings=region==='CAF'?['CL','CC']:['Elite direct','Elite playoff','Two direct','Two playoff','Challenge direct','Challenge playoff']
  return <section className="fm-panel">
    <div className="fm-header-bar px-4"><h2 className="font-bold">{region} association coefficients & access</h2></div>
    {!data?<p className="p-3 text-muted text-sm">Enable {region} continental competitions to view their ranking and access lists.</p>:<>
      <div className="grid gap-2 p-3">
        <p className="text-xs text-muted">{region==='AFC'?'Eight weighted seasons, East and West ranked separately.':'Five weighted seasons; the leading 12 associations qualify for extra places.'} Rankings use completed seasons. Modelled future access is subject to licensing and available domestic pools.</p>
        <div className="flex flex-wrap gap-2">
          {region==='AFC'&&['West','East'].map(z=><button key={z} className="fm-btn" aria-pressed={zone===z} onClick={()=>setZone(z)}>{z}</button>)}
          <label className="flex items-center gap-2">Entry season <select className="fm-control" value={entryYear} onChange={e=>setChosen(Number(e.target.value))}>{Array.from({length:Math.max(1,end+2-2027+1)},(_,i)=>2027+i).map(y=><option key={y} value={y}>{y-1}/{String(y).slice(-2)}</option>)}</select></label>
        </div>
        <p className="text-xs text-muted">{access?.dynamic?'Projected rolling access':'Pinned / fallback access list'} · Reference through {access?.end}. {group?.complete?'Complete ranking window.':'Incomplete ranking window; missing seasons are not settled.'} Latest closed table: {ranks?.end??'not yet complete'}. Base slots before titleholders, licences and rebalancing.</p>
      </div>
      <div className="overflow-x-auto" role="region" aria-label={region+' coefficients and access'} tabIndex={0}><table className="fm-data w-full whitespace-nowrap text-xs">
        <thead><tr>{['Rank','Association',...years.map(String),'Weighted total','Access rank',...headings].map((h,i)=>sort.header(h,i,undefined,i===0?'ascending':undefined))}</tr></thead>
        <tbody>{sort.ordered.map(({row:r})=><tr key={r.host}><td>{ranks?.complete?r.rank:'—'}</td><th scope="row">{r.host}</th>{years.map(y=><td key={y}>{ranks?.history.has(y)?(ranks.history.get(y)?.[r.host]??0).toFixed(3):'—'}</td>)}<td className="font-bold">{r.points.toFixed(3)}</td><td>{r.accessRank??'—'}</td>{r.values.map((n,i)=><td key={i}>{n}</td>)}</tr>)}</tbody>
      </table></div>
    </>}
  </section>
}

// CONCACAF has regional sporting performance berths rather than a general
// rolling association coefficient. Keep that distinction explicit.
export function CentralAccess({packs,state}:{packs:Pack[];state?:State}){
  const pack=packs.find(p=>p.competition==='CCAF.central')
  const year=Number((state?.date??pack?.start??'2026-01-01').slice(0,4))
  const previous=state?.editions.filter(e=>e.competition==='CCAF.central'&&e.complete&&!e.deferred).at(-1)
  const next=previous?Number(previous.season)+1:Math.max(2026,year)
  const extras=previous&&pack?.continental?.centralPerformance?centralPerformance(previous):undefined
  const base=centralQuotas([])
  const quotas=centralQuotas(extras)
  return <section className="fm-panel">
    <div className="fm-header-bar px-4"><h2 className="font-bold">CONCACAF regional access</h2></div>
    <p className="p-3 text-xs text-muted">The Central American Cup has 18 base berths and two performance berths. Six clubs progress from the regional tournament to the Champions Cup. This is not a rolling league coefficient.</p>
    {!pack?<p className="p-3 text-sm text-muted">Enable the Central American Cup to see its qualification allocation.</p>:<>
      <p className="px-3 pb-2 text-xs text-muted">{next} Central American Cup · {extras?'Projected from '+previous?.season+' performance; future regulations provisional':'2026 fixed / fallback allocation'}</p>
      <div className="overflow-x-auto"><table className="fm-data w-full text-xs"><thead><tr><th>Association</th><th>Base</th><th>Performance</th><th>Total</th></tr></thead><tbody>{Object.entries(quotas).map(([host,n])=><tr key={host}><th scope="row">{host}</th><td>{base[host]}</td><td>{n-base[host]}</td><td className="font-bold">{n}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
