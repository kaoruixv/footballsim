import {useEffect,useState} from 'react'
import {restore,summaries,type Archive,type RecordLine} from './library'
import {Results} from './Results'
import './workshop.css'

export function TimelineRecords({kind,id}:{kind:'national'|'club';id:string}){
  const [history,setHistory]=useState<RecordLine[]>()
  const [current,select]=useState('')
  const [record,view]=useState<Archive>()
  const [error,fail]=useState('')
  useEffect(()=>{
    let active=true
    summaries().then(rows=>{
      if(active)setHistory(rows.filter(h=>h.source[kind]===id).sort((a,b)=>b.updated-a.updated))
    },()=>{if(active)fail('Could not open workshop history.')})
    return ()=>{active=false}
  },[kind,id])
  useEffect(()=>{
    if(!current)return
    let active=true
    restore(current).then(row=>{
      if(active){
        if(row)view(row)
        else fail('This edition was removed from the workshop.')
      }
    },()=>{if(active)fail('Could not open the edition.')})
    return ()=>{active=false}
  },[current])
  return <div className="cw">
    {error&&<p role="alert">{error}</p>}
    {history&&!history.length&&<p>No workshop editions linked to this timeline yet.</p>}
    {history&&history.length>0&&<>
      <p>Workshop editions use separate ratings and trophies. Select an edition to inspect its fixtures and statistics.</p>
      <label>Workshop edition<select className="fm-control" value={current} onChange={e=>{
        fail('');view(undefined);select(e.target.value)
      }}>
        <option value="">Choose an edition</option>
        {history.map(h=><option value={h.id} key={h.id}>{h.start} · {h.name} · {h.trophies.map(t=>t.name).join(', ')}</option>)}
      </select></label>
    </>}
    {record&&<Results record={record} key={record.id}/>}
  </div>
}
