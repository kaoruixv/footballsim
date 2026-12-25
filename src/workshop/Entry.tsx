import {prepareSelections} from '../data/selectionSource'
import {useState} from 'react'
import {deferredView} from '../components/deferredView'

export const Workshop=deferredView(()=>Promise.all([import('./Workshop'),prepareSelections()]).then(([m])=>m.Workshop))

const Records=deferredView(()=>import('./TimelineRecords').then(m=>m.TimelineRecords))
export function WorkshopHistory({kind,id}:{kind:'national'|'club';id?:string}){
  const [open,show]=useState(false)
  if(!id)return null
  return <details className="fm-disclosure" onToggle={e=>show(e.currentTarget.open)}>
    <summary>Workshop editions & trophies</summary>
    {open&&<Records key={id} kind={kind} id={id}/>}
  </details>
}
