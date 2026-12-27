import {useState} from 'react'
import type {Settings,Start} from './contract'

type Preset={name:string,levels:Settings}

function readPresets(key:string):Preset[]{
  try {
    const rows=JSON.parse(localStorage.getItem(key)??'[]')
    return Array.isArray(rows)?rows.filter(row=>typeof row?.name==='string'&&row.levels&&
      Object.values(row.levels).every(level=>level==='background'||level==='detailed'||level==='database-only')):[]
  } catch {return []}
}

export function LeaguePresets({anchor,settings,codes,apply}:{
  anchor:Start;settings:Settings;codes:string[];apply:(next:Settings)=>void
}){
  const key='footballsim.leagues.'+anchor
  const [rows,setRows]=useState(()=>readPresets(key))
  const [name,setName]=useState('')
  const [error,setError]=useState(false)
  function store(next:Preset[]){
    try {
      localStorage.setItem(key,JSON.stringify(next))
      setRows(next)
      setName('')
      setError(false)
    } catch {setError(true)}
  }
  const duplicate=rows.some(row=>row.name===name.trim())
  function savePreset(){
    if(name.trim()&&!duplicate&&Object.keys(settings).length)store([...rows,{name:name.trim(),levels:settings}])
  }
  return <details id="league-presets" className="fm-disclosure text-sm basis-auto!">
    <summary>League presets ({rows.length})</summary>
    <p className="my-2 text-xs text-muted">Save selections and detail levels on this device for the {anchor} snapshot. Loading replaces the current selection.</p>
    {rows.map(row=><div className="mb-2 flex flex-wrap gap-1" key={row.name}>
      <button type="button" className="fm-btn min-w-0 [overflow-wrap:anywhere]"
        disabled={!codes.length||Object.keys(row.levels).some(code=>!codes.includes(code))}
        onClick={()=>apply({...row.levels})}>Load {row.name} ({Object.keys(row.levels).length})</button>
      <button type="button" className="fm-btn" aria-label={'Delete preset '+row.name}
        onClick={()=>store(rows.filter(r=>r!==row))}>Delete</button>
    </div>)}
    <div className="flex flex-wrap gap-2">
      <input className="fm-control min-w-0 flex-1" maxLength={40} placeholder="Preset name" aria-label="Preset name"
        value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();savePreset()}}}/>
      <button type="button" className="fm-btn" disabled={!name.trim()||duplicate||!Object.keys(settings).length}
        onClick={savePreset}>Save preset</button>
    </div>
    {duplicate&&<p role="status">Choose a different name.</p>}
    {error&&<p role="alert">Could not save presets on this device.</p>}
  </details>
}
