import {useEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,Pin,PinOff} from 'lucide-react'
import {CompetitionLogo} from '../components/CompetitionLogo'
import type {Pack} from './contract'

const storageKey=(id:string)=>'footballsim.club-pins.v1:'+id
// An empty saved array is intentional. Unknown IDs are retained for saves
// whose available competitions may expand later.
export function decodePins(raw:string|null,defaults:string[]):string[]{
  if(raw===null)return defaults
  try{
    const value:unknown=JSON.parse(raw)
    if(Array.isArray(value)&&value.every(v=>typeof v==='string'))return [...new Set(value)]
  }catch{}
  return defaults
}
export function movePin(pins:string[],code:string,direction:-1|1):string[]{
  const i=pins.indexOf(code),j=i+direction
  if(i<0||j<0||j>=pins.length)return pins
  const next=[...pins];[next[i],next[j]]=[next[j],next[i]]
  return next
}

export function CompetitionPins({timelineId,packs,selected,open,initiallyExpanded}:{timelineId:string;packs:Pack[];selected:string;initiallyExpanded?:boolean;open:(code:string)=>void}){
  const [expanded,setExpanded]=useState(!!initiallyExpanded)
  const [pins,setPins]=useState(()=>{
    const defaults=packs.slice(0,6).map(p=>p.competition)
    try{return decodePins(localStorage.getItem(storageKey(timelineId)),defaults)}catch{return defaults}
  })
  const bar=useRef<HTMLElement>(null)
  useEffect(()=>{
    const list=bar.current
    const current=list?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!list||!current)return
    // Reveal the active shortcut without moving the page or the pin manager.
    const bounds=list.getBoundingClientRect(),item=current.getBoundingClientRect()
    if(item.left<bounds.left||item.right>bounds.right)list.scrollLeft+=item.left-bounds.left
  },[selected,pins])
  const [error,setError]=useState(false)
  const [candidate,setCandidate]=useState('')
  const available=new Map(packs.map(p=>[p.competition,p]))
  const visible=pins.filter(code=>available.has(code))
  const unpinned=packs.filter(p=>!pins.includes(p.competition))
  const change=(next:string[])=>{
    setPins(next)
    try{localStorage.setItem(storageKey(timelineId),JSON.stringify(next));setError(false)}catch{setError(true)}
  }
  const toggle=(code:string)=>change(pins.includes(code)?pins.filter(p=>p!==code):[...pins,code])
  const reorder=(code:string,direction:-1|1)=>{
    // Reorder only visible IDs, leaving temporarily unavailable pins intact.
    const ordered=movePin(visible,code,direction)
    let i=0
    change(pins.map(p=>available.has(p)?ordered[i++]:p))
  }
  const chosen=unpinned.some(p=>p.competition===candidate)?candidate:unpinned[0]?.competition??''
  return <div className="club-pins">
    <div className="club-pin-bar">
      <nav ref={bar} className="club-shortcuts" aria-label="Pinned competitions">
        {visible.map(code=><button type="button" className="fm-btn" key={code} data-pin-code={code} aria-pressed={selected===code} onClick={()=>open(code)}><CompetitionLogo code={code} size={20}/>{available.get(code)!.title}</button>)}
        {!visible.length&&<span className="text-xs text-muted">No pinned competitions</span>}
      </nav>
      <button type="button" className="fm-btn club-pin-toggle" aria-pressed={pins.includes(selected)} aria-label={pins.includes(selected)?'Unpin current competition':'Pin current competition'} title={pins.includes(selected)?'Unpin current competition':'Pin current competition'} onClick={()=>toggle(selected)}>
        {pins.includes(selected)?<PinOff size={16}/>:<Pin size={16}/>}
      </button>
    </div>
    <details className="fm-disclosure club-pin-manager" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
      <summary>Manage pins</summary>
      <div className="club-pin-list">
        {visible.map((code,i)=><div className="club-pin-row" key={code} data-pin-code={code}>
          <span><CompetitionLogo code={code} size={20}/>{available.get(code)!.title}</span>
          <button type="button" className="fm-btn" disabled={i===0} aria-label={'Move '+available.get(code)!.title+' up'} onClick={()=>reorder(code,-1)}><ArrowUp size={16}/></button>
          <button type="button" className="fm-btn" disabled={i===visible.length-1} aria-label={'Move '+available.get(code)!.title+' down'} onClick={()=>reorder(code,1)}><ArrowDown size={16}/></button>
          <button type="button" className="fm-btn" aria-label={'Unpin '+available.get(code)!.title} onClick={()=>toggle(code)}><PinOff size={16}/></button>
        </div>)}
      </div>
      {unpinned.length>0&&<form className="club-pin-add" onSubmit={e=>{e.preventDefault();if(chosen){toggle(chosen);setCandidate('')}}}>
        <select className="fm-control" aria-label="Competition to pin" value={chosen} onChange={e=>setCandidate(e.target.value)}>
          {unpinned.map(p=><option key={p.competition} value={p.competition}>{p.competition} · {p.title}</option>)}
        </select>
        <button className="fm-btn" type="submit"><Pin size={15}/>Pin competition</button>
      </form>}
    </details>
    {error&&<p role="status" className="text-xs text-amber-ink">Pins could not be saved in this browser.</p>}
  </div>
}
