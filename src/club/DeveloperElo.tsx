import {useColumnSort} from '../components/ColumnSort'
import {useMemo,useState} from 'react'
import {calibratedRating} from '../engine/club/eloCalibration'
import type {State} from '../engine/club'
import type {Pack} from './contract'
import {currentEloPolicy} from './saves'

/** Rendered only by the Vite development build. No production entry point. */
export function DeveloperElo({packs,state,eloPolicy=currentEloPolicy}:{packs:Pack[];state?:State;eloPolicy?:State['options']['eloPolicy']}){
  const [query,setQuery]=useState('')
  const [limit,setLimit]=useState(100)
  const [open,setOpen]=useState(false)
  const rows=useMemo(()=>{
    if(!open)return []
    const clubs=new Map<string,{id:string;name:string;association:string;rating?:number}>()
    const settled=new Map<string,number>()
    for(const entry of state?.ratingHistory??[])for(const [id,change] of Object.entries(entry.changes))settled.set(id,change.after)
    for(const pack of packs)for(const club of Object.values(pack.clubs)){
      if(club.placeholder)continue
      const rating=settled.get(club.id)??(state?undefined:calibratedRating(club.id,pack.start,eloPolicy))??club.simulationElo??club.elo??club.estimate??pack.estimates?.[club.id]
      clubs.set(club.id,{id:club.id,name:club.name,association:club.association,rating})
    }
    if(state){
      for(const club of state.options.reserve??[])if(!club.placeholder&&!clubs.has(club.id))
        clubs.set(club.id,{id:club.id,name:club.name,association:club.association,rating:settled.get(club.id)??club.simulationElo??club.elo??club.estimate})
      for(const edition of state.editions)for(const club of Object.values(edition.clubs))if(!club.placeholder)
        clubs.set(club.id,{id:club.id,name:club.name,association:club.association,rating:settled.get(club.id)??club.simulationElo??club.elo??club.estimate??clubs.get(club.id)?.rating})
    }
    return [...clubs.values()].sort((a,b)=>(b.rating??-1)-(a.rating??-1)||a.name.localeCompare(b.name))
  },[open,packs,state,eloPolicy])
  const filtered=rows.filter(row=>[row.name,row.id,row.association].some(value=>value.toLowerCase().includes(query.toLowerCase())))
  const sort=useColumnSort(filtered,[r=>r.name,r=>r.association,r=>r.rating])
  return <section className="fm-panel p-3">
    <button className="fm-btn" aria-expanded={open} onClick={()=>setOpen(!open)}>Developer mode: Club Elo inspector</button>
    {open&&<div className="grid gap-3 pt-3">
      <p className="text-xs text-muted">{state?'Latest settled simulation ratings':'Calibrated opening ratings before seeded adjustments'} · Local development only.</p>
      <input className="fm-control w-full" type="search" aria-label="Search developer club Elo" value={query} onChange={e=>{setQuery(e.target.value);setLimit(100)}}/>
      <div className="overflow-auto"><table className="fm-data w-full"><thead><tr>{['Club','Association','Simulation Elo'].map((h,i)=>sort.header(h,i))}</tr></thead>
      <tbody>{sort.ordered.slice(0,limit).map(({row})=><tr key={row.id}><td>{row.name}</td><td>{row.association}</td><td>{row.rating?.toFixed(2)??'Unknown'}</td></tr>)}</tbody></table></div>
      {filtered.length>limit&&<button className="fm-btn" onClick={()=>setLimit(n=>n+100)}>Show more clubs</button>}
    </div>}
  </section>
}
