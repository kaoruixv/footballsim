import {useEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,Pin,PinOff} from 'lucide-react'
import {CompetitionLogo} from '../components/CompetitionLogo'
import type {Pack,Settings} from './contract'
import type {CalendarView} from './calendarView'
import type {CompetitionType} from '../types'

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

// A curated UI preference, not an engine rating or a claim of official rankings.
const majorClubCodes=['ENG.1','UEFA.cl','ESP.1','GER.1','ITA.1','FRA.1','CONM.lib','UEFA.el','FIFA.cwc','BRA.1','POR.1','NED.1','ARG.1','AFC.elite','CAF.cl','CCAF.cc','ENG.FA','UEFA.co']
export const nationalPinKey=(type:CompetitionType,id:string)=>'national:'+(type==='CUSTOM'?id:type)
const nationalNames:Partial<Record<CompetitionType,string>>={WORLD_CUP:'FIFA World Cup',EUROS:'UEFA Euro',COPA_AMERICA:'Copa América',NATIONS_LEAGUE:'UEFA Nations League',AFCON:'Africa Cup of Nations',ASIAN_CUP:'AFC Asian Cup',GOLD_CUP:'Concacaf Gold Cup',OFC_CUP:'OFC Nations Cup',CONCACAF_NATIONS_LEAGUE:'Concacaf Nations League'}
export type PinOption={competition:string;title:string;logo:string;edition?:string}
export function pinOptions(packs:Pack[],calendar?:CalendarView):PinOption[]{
  const options:PinOption[]=packs.map(p=>({competition:p.competition,title:p.title,logo:p.competition}))
  const seen=new Set<string>()
  for(const e of [...calendar?.editions??[]].sort((a,b)=>Number(b.active)-Number(a.active))){
    const competition=nationalPinKey(e.type,e.id)
    if(seen.has(competition))continue
    seen.add(competition)
    options.push({competition,title:nationalNames[e.type]??e.name,logo:e.type,edition:e.active?e.id:undefined})
  }
  if(calendar)for(const [type,title] of Object.entries(nationalNames)){
    const competition='national:'+type
    if(!seen.has(competition))options.push({competition,title,logo:type})
  }
  return options
}
export function preferredClubCodes(packs:Pack[],settings:Settings):string[]{
  const rank=(code:string)=>{const i=majorClubCodes.indexOf(code);return i<0?majorClubCodes.length:i}
  // Use observed opening strength only as a fallback ordering for other top flights.
  const average=(p:Pack)=>{let sum=0,count=0;for(const c of Object.values(p.clubs))if(c.elo!=null){sum+=c.elo;count++}return count?sum/count:-Infinity}
  return packs.map(p=>({p,rank:rank(p.competition),elo:average(p)})).sort((a,b)=>
    Number(settings[a.p.competition]==='database-only')-Number(settings[b.p.competition]==='database-only')||a.rank-b.rank||
    Number(b.p.tier===1)-Number(a.p.tier===1)||b.elo-a.elo||a.p.competition.localeCompare(b.p.competition)).map(({p})=>p.competition)
}
export function defaultPins(packs:Pack[],settings:Settings,calendar?:CalendarView):string[]{
  const clubs=preferredClubCodes(packs,settings).filter(c=>settings[c]!=='database-only').slice(0,6)
  const national=calendar?['WORLD_CUP','EUROS','COPA_AMERICA'].map(t=>'national:'+t):[]
  return [...clubs,...national]
}
export function useCompetitionPins(timelineId:string,defaults:()=>string[]){
  const [pins,setPins]=useState(()=>{try{return decodePins(localStorage.getItem(storageKey(timelineId)),defaults())}catch{return defaults()}})
  const [error,setError]=useState(false)
  const change=(next:string[])=>{setPins(next);try{localStorage.setItem(storageKey(timelineId),JSON.stringify(next));setError(false)}catch{setError(true)}}
  return {pins,change,error}
}
export function CompetitionPins({options,selected,open,initiallyExpanded,pins,change,error}:{options:PinOption[];selected:string;initiallyExpanded?:boolean;open:(code:string)=>void;pins:string[];change:(next:string[])=>void;error:boolean}){
  const [expanded,setExpanded]=useState(!!initiallyExpanded)
  const bar=useRef<HTMLElement>(null)
  useEffect(()=>{
    const list=bar.current
    const current=list?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!list||!current)return
    // Reveal the active shortcut without moving the page or the pin manager.
    const bounds=list.getBoundingClientRect(),item=current.getBoundingClientRect()
    if(item.left<bounds.left||item.right>bounds.right)list.scrollLeft+=item.left-bounds.left
  },[selected,pins])
  const [candidate,setCandidate]=useState('')
  const available=new Map(options.map(p=>[p.competition,p]))
  const visible=pins.filter(code=>available.has(code))
  const unpinned=options.filter(p=>!pins.includes(p.competition))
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
        {visible.map(code=><button type="button" className="fm-btn" key={code} data-pin-code={code} aria-pressed={selected===code} onClick={()=>open(code)}><CompetitionLogo code={available.get(code)!.logo} size={20}/>{available.get(code)!.title}</button>)}
        {!visible.length&&<span className="text-xs text-muted">No pinned competitions</span>}
      </nav>
      <button type="button" className="fm-btn club-pin-toggle" disabled={!available.has(selected)} aria-pressed={pins.includes(selected)} aria-label={pins.includes(selected)?'Unpin current competition':'Pin current competition'} title={pins.includes(selected)?'Unpin current competition':'Pin current competition'} onClick={()=>toggle(selected)}>
        {pins.includes(selected)?<PinOff size={16}/>:<Pin size={16}/>}
      </button>
    </div>
    <details className="fm-disclosure club-pin-manager" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
      <summary>Manage pins</summary>
      <div className="club-pin-list">
        {visible.map((code,i)=><div className="club-pin-row" key={code} data-pin-code={code}>
          <span><CompetitionLogo code={available.get(code)!.logo} size={20}/>{available.get(code)!.title}</span>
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
