import {useState} from 'react'
import {Users,ChevronDown} from 'lucide-react'
import type {ActivePlayer} from '../types'
import {choices,playerTotals,selectTeam,shapes,presetGrids,moveGrid,gridRole,keeperCell,formationName,type Candidate,type Formation,type Form,
  type PlayerReport,type Tactics,type TeamPlan} from '../engine/management'
import './teamEditor.css'

type Props={
  id:string; name:string; roster:ActivePlayer[]; form:Form; day:number; bans?:Set<string>
  reports:PlayerReport[]; saved?:TeamPlan; enabled:boolean; note:string; regularPenalties?:boolean; year?:number
  save:(enabled:boolean,plan?:TeamPlan)=>void
}
const label=(p:Candidate)=>p.name+' · '+p.position+' '+p.rating+' · '+
  (p.reason||Math.round(p.condition.fitness)+'% fit')+' · '+(p.isReal?p.source??'Record':'Generated')
const ids=(players:Candidate[])=>players.map(p=>p.id)
function Instructions({value,set}:{value:Tactics;set:(t:Tactics)=>void}){
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {Object.entries(choices).map(([key,list])=><label key={key} className="capitalize">
      {key==='line'?'Defensive line':key==='counter'?'Counterattack':key}
      <select className="fm-control" value={value[key as keyof Tactics]??0} onChange={e=>set({...value,[key]:Number(e.target.value)})}>
        {list.map((v,i)=><option key={v} value={i-1}>{v}</option>)}
      </select>
    </label>)}
  </div>
}
export function TeamEditor({id,name,roster,form,day,bans,reports,saved,enabled,note,save,regularPenalties,year=2026}:Props){
  const [plan,set]=useState<TeamPlan>(saved??{})
  const [slot,focus]=useState(9)
  const [page,show]=useState('Lineup')
  const [message,status]=useState('')
  function update(partial:TeamPlan){set({...plan,...partial});status('Unsaved changes')}
  const {slots,sheet,starters,bench,pool}=selectTeam(id,roster,plan,day,form,bans,year)
  if(!starters.length)return <section className="team-editor p-3 text-xs">
    <strong>{name} · Incomplete squad</strong>
    <p>A starting XI requires an eligible goalkeeper and ten outfield players. Until this team has an XI, its goals count toward the team score only.</p>
    {plan.omitted?.length?<button type="button" className="fm-btn" onClick={()=>update({omitted:[]})}>Recall all rested players</button>:null}
    {saved&&<button type="button" className="fm-btn" onClick={()=>{set({});save(enabled,{})}}>Clear team plan</button>}
  </section>
  const xi=ids(starters),reserves=ids(bench)
  const picked=[...xi,...reserves]
  const sub=plan.substitution
  const omitted=plan.omitted??[]
  const replacements=(out:string)=>bench.filter(p=>p.position!=='GK'&&
    (p.position===starters.find(s=>s.id===out)?.position))
  const outgoing=starters.slice(1).filter(p=>replacements(p.id).length)
  const defaultOut=outgoing.at(-1)
  const reserve=defaultOut&&replacements(defaultOut.id)[0]
  const unavailable=sub&&(!xi.includes(sub.out)||!replacements(sub.out).some(p=>p.id===sub.in))
  function assign(index:number,value:string){
    const previous=picked.indexOf(value)
    if(previous>=0)picked[previous]=picked[index]
    picked[index]=value
    update({formation:sheet.formation,starters:picked.slice(0,11),bench:picked.slice(11),substitution:undefined})
  }
  function options(index:number){
    return pool.map(p=>{
      const current=xi.indexOf(p.id)
      const mismatch=(index<11?p.position!==starters[index].position:
        current>=0&&p.position!==bench[index-11].position)
      const blocked=p.reason||mismatch||index<11&&((index===0)!==(p.position==='GK'))||
        index>=11&&current>=0&&((current===0)!==(bench[index-11].position==='GK'))
      return <option key={p.id} disabled={!!blocked} value={p.id}>{label(p)}{current>=0?' · XI':reserves.includes(p.id)?' · Bench':''}</option>
    })
  }
  const grid=sheet.grid??presetGrids[sheet.formation]
  const custom=!!sheet.grid
  const cellLabel=(cell:number)=>gridRole(cell)+' · row '+(Math.floor(cell/5)+1)+', column '+(cell%5+1)
  function move(cell:number){
    if(!custom||slot===0)return
    update({grid:moveGrid(grid,slot,cell),starters:xi,bench:reserves})
  }
  const pitch=Array.from({length:7},(_,row)=><div key={row} className="pitch-line">
    {Array.from({length:5},(_,col)=>{
      const cell=row*5+col,i=grid.indexOf(cell)
      if(i<0)return custom&&cell<30?
        <button type="button" key={cell} className="pitch-empty" disabled={slot===0}
          aria-label={'Move selected slot to '+cellLabel(cell)} onClick={()=>move(cell)}>+</button>:
        <span key={cell} aria-hidden="true" className="pitch-space"/>
      const p=starters[i],role=slots[i]
      return <button type="button" key={cell} aria-pressed={slot===i} onClick={()=>focus(i)}
        title={label(p)} aria-label={role+' '+(i+1)+' '+label(p)+(sheet.captain===p.id?' captain':'')}>
        <strong>{role} {sheet.captain===p.id?'ⓒ':p.rating}</strong>
        <span>{p.name.split(' ').at(-1)}</span>
        <small>{Math.round(p.condition.fitness)}%{!p.isReal?' · G':''}</small>
      </button>
    })}
  </div>)
  function commit(active:boolean,draft?:TeamPlan){
    save(active,draft)
    set(draft??{})
    status(draft?'Team plan applied':'Team returned to automatic selection')
  }
  return <section className="team-editor grid min-w-0 grid-cols-1 gap-3 rounded-lg border border-line bg-inset p-3 text-xs" aria-label={name+' management'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong className="text-sm text-heading">{name} · {saved?(enabled?'Managed':'Paused'):'Automatic'}</strong>
      <label className="flex items-center gap-2"><input type="checkbox" checked={enabled}
        onChange={e=>save(e.target.checked,saved)}/>Enable management across this timeline</label>
    </div>
    <p className="text-muted"> {note} Plans apply to future matches. Saving a plan enables management.</p>
    <div className="flex flex-wrap gap-1">{['Lineup','Bench','Tactics','Players'].map(tab=>
      <button key={tab} type="button" className={'fm-btn '+(tab===page?'fm-btn-primary':'')} aria-pressed={page===tab} onClick={()=>show(tab)}>{tab}</button>)}</div>
    {page==='Lineup'&&<>
      <div className="grid grid-cols-2 gap-2">
        <label>Formation<select className="fm-control" value={custom?'custom':plan.formation??(plan.starters?.length?'4-4-2':'')} onChange={e=>{
          const value=e.target.value
          if(value==='custom'){
            update({formation:sheet.formation,grid:[...grid]})
          }else update({formation:(value||undefined) as Formation|undefined,grid:undefined,
            starters:undefined,bench:undefined,substitution:undefined})
        }}><option value="">Automatic{!custom?' · '+sheet.formation:''}</option>{Object.keys(shapes).map(s=><option key={s}>{s}</option>)}
          <option value="custom">{custom?formationName(sheet):'Custom grid'}</option></select></label>
        <label>Captain<select className="fm-control" value={sheet.captain} onChange={e=>update({captain:e.target.value})}>
          {starters.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      {regularPenalties&&<label>Penalty taker<select className="fm-control" value={plan.penaltyTaker??''}
        onChange={e=>update({penaltyTaker:e.target.value||undefined})}>
        <option value="">Automatic (outfield only)</option>
        {plan.penaltyTaker&&!picked.includes(plan.penaltyTaker)&&<option value={plan.penaltyTaker}>Saved selection (unavailable)</option>}
        {[...starters,...bench].map(p=><option key={p.id} value={p.id}>{p.name}{p.position==='GK'?' · GK':''}</option>)}
      </select></label>}
      <p>{custom?'Select an outfield slot and tap an empty cell to move it, or choose a destination below to swap positions. The goalkeeper stays fixed.':'Choose a position to assign a player. Select Custom grid to move positions.'} {year>=2031&&'G marks generated cover.'}</p>
      <div className="squad-pitch" aria-label="Pitch, attacking upwards">{pitch}</div>
      {custom&&<label>Move selected position<select className="fm-control" disabled={slot===0} value={grid[slot]}
        onChange={e=>move(+e.target.value)}>
        {slot===0?<option value={keeperCell}>Goalkeeper · fixed</option>:Array.from({length:30},(_,cell)=>
          <option key={cell} value={cell}>{cellLabel(cell)}{grid.includes(cell)&&cell!==grid[slot]?' · swap':''}</option>)}
      </select></label>}
      <label>Assign {slots[slot]} · Slot {slot+1}<select className="fm-control" value={xi[slot]} onChange={e=>assign(slot,e.target.value)}>{options(slot)}</select></label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted">{plan.starters?'Manual XI · unavailable picks replaced':'Automatic XI · adjusts for fitness'}</span>
        <button type="button" className="fm-btn" onClick={()=>update({starters:undefined,bench:undefined,captain:undefined,substitution:undefined})}>Auto pick XI & bench</button>
      </div>
    </>}
    {page==='Bench'&&<>
      {!bench.length&&<p>No eligible substitutes available.</p>}
      <p>Swap a reserve with any eligible player. Injury replacements and automatic changes follow the match rules.</p>
      <div className="grid gap-2 sm:grid-cols-2">{bench.map((p,i)=><label key={i}>Reserve {i+1}
        <select className="fm-control" value={p.id} onChange={e=>assign(i+11,e.target.value)}>{options(i+11)}</select>
      </label>)}</div>
      <label><input type="checkbox" disabled={!reserve} checked={!!sub} onChange={e=>update({substitution:e.target.checked?
        {minute:60,out:defaultOut!.id,in:reserve!.id}:undefined})}/> Plan a substitution</label>
      {unavailable&&<p role="status">The saved pairing is unavailable. Clear the planned substitution to choose another.</p>}
      {!bench.length&&<p>No eligible substitutes available.</p>}
      {sub&&!unavailable&&<div className="grid gap-2 sm:grid-cols-3">
        <label>Minute<select className="fm-control" value={sub.minute} onChange={e=>update({substitution:{...sub,minute:+e.target.value}})}>
          {[30,46,55,60,65,70,75,80,85].map(m=><option key={m}>{m}</option>)}</select></label>
        <label>Off<select className="fm-control" value={sub.out} onChange={e=>update({substitution:{...sub,out:e.target.value,in:replacements(e.target.value)[0].id}})}>
          {outgoing.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>On<select className="fm-control" value={sub.in} onChange={e=>update({substitution:{...sub,in:e.target.value}})}>
          {replacements(sub.out).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <p className="text-muted sm:col-span-3">Skipped if either player or a legal substitution window is unavailable. Manual picks keep this pairing together.</p>
      </div>}
    </>}
    {page==='Tactics'&&<>
      <p>Pressing and tempo cost fitness. A high line risks counterattacks. A more attacking shape opens chances at both ends.</p>
      <strong>At kickoff</strong>
      <Instructions value={plan.tactics??{}} set={tactics=>update({tactics})}/>
      <label>Change tactics during play<select className="fm-control" value={plan.switchAt??0} onChange={e=>update({switchAt:+e.target.value||undefined})}>
        <option value={0}>Keep starting tactics</option>
        {[30,46,55,60,65,70,75,80,85].map(m=><option key={m} value={m}>From {m}′</option>)}</select></label>
      {plan.switchAt&&<Instructions value={{...plan.tactics,...plan.late}} set={late=>update({late})}/>}
    </>}
    {page==='Players'&&<>
      <strong>Availability · Estimated ratings</strong>
      <p>Rest players to leave them out of the squad until recalled. Vacancies are filled automatically.</p>
      {omitted.length>0&&<button className="fm-btn" type="button" onClick={()=>update({omitted:[]})}>Recall all rested players</button>}
      <ul>{pool.map(p=><li className="border-t border-line py-2" key={p.id}>
        <button type="button" className="fm-btn mr-2" aria-label={(omitted.includes(p.id)?'Recall ':'Rest ')+p.name}
          onClick={()=>update({omitted:omitted.includes(p.id)?omitted.filter(x=>x!==p.id):[...omitted,p.id]})}>
          {omitted.includes(p.id)?'Recall':'Rest'}</button>
        <b className={p.reason?'text-amber-ink':'text-heading'}>{label(p)}</b> · Sharpness {Math.round(p.condition.sharpness)}
      </li>)}</ul>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Player statistics">
        <table className="fm-data w-full whitespace-nowrap text-right">
          <caption className="py-2 text-left">Timeline totals · recorded lineups only. Clean sheets require 60 minutes without conceding.</caption>
          <thead><tr>{['Player','Apps','Starts','Minutes','Goals','Assists','Yellow','Red','Injuries','Clean sheets','Match awards'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{playerTotals(id,reports).map((row,i)=><tr key={i}><th scope="row">{row.name}</th>
            {[row.apps,row.starts,row.minutes,row.goals,row.assists,row.yellow,row.red,row.injuries,row.clean,row.awards].map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>}
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="fm-btn fm-btn-primary" onClick={()=>commit(true,plan)}>Save team plan</button>
      {saved&&<button type="button" className="fm-btn" onClick={()=>commit(enabled)}>Return to automatic</button>}
      <span role="status">{message}</span>
    </div>
  </section>
}

export function TeamButton({open,toggle}:{open:boolean;toggle:()=>void}){
  return <button type="button" className="fm-btn" aria-expanded={open} onClick={toggle}>
    <Users size={15}/>Squad & tactics<ChevronDown size={14}/></button>
}

export function MatchSheets({report,names}:{report:PlayerReport;names:Record<string,{name:string}>}){
  return <details className="my-2 min-w-0 text-left text-xs">
    <summary className="cursor-pointer font-bold">Lineups & player events</summary>
    <div className="grid gap-3 py-2 sm:grid-cols-2">
      {Object.entries(report.lineups).map(([id,apps])=>{
        const sheet=report.sheets?.[id]
        return <div key={id}>
          <strong>{names[id]?.name} · {sheet?formationName(sheet):report.formations?.[id]??'Lineup'}</strong>
          {sheet?.grid&&<div className="squad-pitch report-pitch" aria-label="Recorded custom formation">
            {Array.from({length:35},(_,cell)=>{
              const index=sheet.grid!.indexOf(cell),a=apps.filter(a=>a.on===0)[index]
              return <span key={cell} title={a?.name} className={a?'report-player':'pitch-space'}>{a?gridRole(cell)+' '+a.name.split(' ').at(-1):''}</span>
            })}
          </div>}
          {sheet?.switchAt&&<p>Tactical change · {sheet.switchAt}′</p>}
          {apps.map(a=><p className="border-t border-line py-1" key={a.playerId}>
            {a.role} · {a.name}{a.generated?' (generated)':''}{a.playerId===sheet?.captain?' (C)':''} · {a.on}–{a.off??report.duration}′
            {a.playerId===report.award?' · Player of the match':''}</p>)}
          {report.goals?.filter(g=>g.teamId===id).map((g,i)=><p key={i}>{g.minute}′ Goal · {g.teamOnly?'Team goal':g.scorerName}{g.isOwnGoal?' (OG)':''}{g.assistName?' · Assist '+g.assistName:''}</p>)}
          {report.cards?.filter(c=>c.teamId===id).map((c,i)=><p key={i}>{c.minute}′ {c.type} · {c.playerName}</p>)}
          {report.incidents?.filter(e=>e.teamId===id&&['injury','substitution'].includes(e.kind)).map((e,i)=>
            <p key={i}>{e.minute}′ {e.kind} · {e.player}{e.replacement?' → '+e.replacement:''}</p>)}
        </div>
      })}
    </div>
  </details>
}
