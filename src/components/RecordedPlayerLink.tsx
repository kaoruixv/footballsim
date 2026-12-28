import {useState} from 'react'
import {createPortal} from 'react-dom'
import {X} from 'lucide-react'
import {Modal} from './Modal'
import type {Appearance} from '../types'

// Match records may contain names without IDs. Expose only the exact recorded
// appearance/event, not a guessed career or a player with a matching name.
export function RecordedPlayerLink({id,name,team,appearance,duration,record}:{
  id?:string;name:string;team?:string;appearance?:Appearance;duration?:number;record?:string
}){
  const [open,setOpen]=useState(false)
  if(!id)return <>{name}</>
  return <><button type="button" className="text-accent-ink hover:underline text-left [overflow-wrap:anywhere]"
    data-entity-kind="player" data-entity-id={id} onClick={e=>{e.stopPropagation();setOpen(true)}}>{name}</button>
    {open&&createPortal(<Modal title={'Player: '+name} onClose={()=>setOpen(false)}>
      <section className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-lg border border-line bg-surface p-4 text-sm" onClick={e=>e.stopPropagation()}>
        <header className="flex justify-between gap-2 border-b border-line pb-3"><h2 className="font-bold">{name}</h2><button data-initial-focus type="button" aria-label="Close player record" onClick={()=>setOpen(false)}><X size={20}/></button></header>
        <div className="grid gap-2 pt-3">
          <p>{team??'Team not recorded'}</p>
          <p className="text-muted text-xs">Match-specific player record; career and current registration are not inferred.</p>
          {record&&<p>{record}</p>}
          {appearance&&<><p>{appearance.role??'Role not recorded'}{appearance.generated?' · Simulation player':''}</p><p>On pitch: {appearance.on}′–{appearance.off??duration??'unknown'}′</p></>}
        </div>
      </section>
    </Modal>,document.body)}
  </>
}
