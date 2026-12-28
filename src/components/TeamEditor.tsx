import {RecordedPlayerLink} from './RecordedPlayerLink';
import {ColumnSorting} from './ColumnSort'
import {clubStyle,styles,startingPlan,styleName,preset} from '../engine/club/styles'
import {useState} from 'react'
import {Users,ChevronDown} from 'lucide-react'
import type {ActivePlayer} from '../types'
import {fallbackShapes,choices,playerTotals,arrangeTeam,selectTeam,shapes,roleGrids,presetGrids,moveGrid,gridRole,keeperCell,formationName,type Candidate,type Formation,type Form,
  type PlayerReport,type Tactics,type TeamPlan} from '../engine/management'
import './teamEditor.css'
import {fitsRole} from '../engine/roleAssignment'
import {enoughRealPlayers,resolveRealPlan} from '../engine/club/realRosters'

type Props={
  modernClub?:boolean; id:string; name:string; roster:ActivePlayer[]; adaptive?:boolean; club?:boolean; extended?:boolean; realOnly?:boolean; naturalOnly?:boolean; form:Form; day:number; bans?:Set<string>
  reports:PlayerReport[]; saved?:TeamPlan; enabled:boolean; note:string; regularPenalties?:boolean; year?:number
  save:(enabled:boolean,plan?:TeamPlan)=>void
}
const label=(p:Candidate)=>p.name+' · '+(p.recordedRoles?.join('/')??p.position)+' '+p.rating+' · '+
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
export function TeamEditor({modernClub,id,name,roster,form,day,bans,reports,saved,enabled,note,save,regularPenalties,year=2026,realOnly=false,adaptive=false,club=false,extended=false,naturalOnly=true}:Props){
  const [plan,set]=useState<TeamPlan>(saved??{})
  const [slot,focus]=useState(9)
  const [page,show]=useState('Lineup')
  const [message,status]=useState('')
  function update(partial:TeamPlan){set({...plan,...partial});status('Unsaved changes')}
  const starting=modernClub?startingPlan(id,plan).tactics:plan.tactics??{}
  const stylePicker=modernClub&&<label>Playing style
    <select className="fm-control" value={styleName(starting)} onChange={e=>update({tactics:preset(e.target.value)})}>
      {Object.keys(styles).map(k=><option key={k} value={k}>{k}{k===clubStyle(id)?' · Team default':''}</option>)}
      <option disabled value="Custom">Custom</option>
    </select>
  </label>
  const resolved=realOnly?resolveRealPlan(roster,plan,day,form,year,naturalOnly,adaptive,extended):plan
  const teamOnly=modernClub&&<div className="mt-2 grid gap-2">
    {stylePicker}
    <Instructions value={starting} set={tactics=>update({tactics})}/>
    <button type="button" className="fm-btn" onClick={()=>{save(true,{...plan,tactics:starting});status("Team tactics applied")}}>Save team tactics</button>
    {saved&&<button type="button" className="fm-btn" onClick={()=>{set({});save(enabled)}}>Clear team plan</button>}
    <p role="status">{message}</p>
  </div>
  if(!resolved)return <section className="team-editor p-3 text-xs">
    <strong>{name} · Real squad unavailable</strong><p>Not enough eligible players with recorded positions for a full XI. Matches use team-level simulation instead of invented players.</p>
    <button className="fm-btn" onClick={()=>set({})}>Reset lineup exclusions</button>
    {plan.omitted?.length?<button className="fm-btn" onClick={()=>update({omitted:[]})}>Recall all rested players</button>:null}
    {teamOnly}
  </section>
  const {slots,sheet,starters,bench,pool}= (club?arrangeTeam:selectTeam)(id,roster,resolved,day,form,bans,year,false,!realOnly,naturalOnly,extended)
  if(!starters.length)return <section className="team-editor p-3 text-xs">
    <strong>{name} · Incomplete squad</strong>
    <p>A starting XI requires an eligible goalkeeper and ten outfield players in a supported formation. Matches use team scores only until both sides can field an XI.</p>
    {plan.omitted?.length?<button type="button" className="fm-btn" onClick={()=>update({omitted:[]})}>Recall all rested players</button>:null}
    {!modernClub&&saved&&<button type="button" className="fm-btn" onClick={()=>{set({});save(enabled)}}>Clear team plan</button>}
    {teamOnly}
  </section>
  const xi=ids(starters),reserves=ids(bench)
  const picked=[...xi,...reserves]
  const sub=plan.substitution
  const omitted=plan.omitted??[]
  const replacements=(out:string)=>bench.filter(p=>p.position!=='GK'&&
    (!naturalOnly||fitsRole(p,slots[xi.indexOf(out)])))
  const outgoing=starters.slice(1).filter(p=>replacements(p.id).length)
  const defaultOut=outgoing.at(-1)
  const reserve=defaultOut&&replacements(defaultOut.id)[0]
  const unavailable=sub&&(!xi.includes(sub.out)||!replacements(sub.out).some(p=>p.id===sub.in))
  function assign(index:number,value:string){
    const previous=picked.indexOf(value)
    if(previous>=0)picked[previous]=picked[index]
    picked[index]=value
    update({formation:sheet.formation,grid:sheet.grid,starters:picked.slice(0,11),bench:picked.slice(11),substitution:undefined})
  }
  function options(index:number){
    return pool.map(p=>{
      const current=xi.indexOf(p.id)
      const mismatch=naturalOnly&&(
        (index<11&&!fitsRole(p,slots[index]))||
        (current>=0&&!fitsRole(index<11?starters[index]:bench[index-11],slots[current])))
      const blocked=p.reason||mismatch||index<11&&((index===0)!==(p.position==='GK'))||
        index>=11&&current>=0&&((current===0)!==(bench[index-11].position==='GK'))
      return <option key={p.id} disabled={!!blocked} value={p.id}>{label(p)}{current>=0?' · XI':reserves.includes(p.id)?' · Bench':''}</option>
    })
  }
  const grid=sheet.grid??(realOnly&&naturalOnly?roleGrids:presetGrids)[sheet.formation]
  const custom=!!sheet.grid
  const cellLabel=(cell:number)=>gridRole(cell)+' · row '+(Math.floor(cell/5)+1)+', column '+(cell%5+1)
  function move(cell:number){
    if(!custom||slot===0)return
    const next=moveGrid(grid,slot,cell)
    if(realOnly&&!enoughRealPlayers(roster,{...plan,grid:next},day,form,year,naturalOnly,extended)){
      status('No eligible XI for this layout. Try another position.')
      return
    }
    update({formation:sheet.formation,grid:next,starters:xi,bench:reserves,substitution:undefined})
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
        <small>{Math.round(p.condition.fitness)}%{!p.isReal?' · G':p.recordedRoles&&p.recordedRoles[0]!==role?' · 2nd':''}</small>
      </button>
    })}
  </div>)
  function commit(active:boolean,draft?:TeamPlan){
    if(draft&&regularPenalties){
      const valid=(id:string)=>pool.some(p=>p.id===id)
      draft={...draft,starters:draft.starters?xi:undefined,bench:draft.bench?reserves:undefined,
        omitted:draft.omitted?.filter(valid),captain:draft.captain&&xi.includes(draft.captain)?draft.captain:undefined,
        penaltyTaker:draft.penaltyTaker&&picked.includes(draft.penaltyTaker)?draft.penaltyTaker:undefined,
        substitution:unavailable?undefined:draft.substitution}
    }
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
    {bench.length<9&&<p role="status">{bench.length} of 9 substitutes available.</p>}
    {(plan.formation&&plan.formation!==sheet.formation||plan.grid&&!custom)&&<p role="status">
      Using {sheet.formation} because the requested shape lacks eligible players.
    </p>}
    <div className="flex flex-wrap gap-1">{['Lineup','Bench','Tactics','Players'].map(tab=>
      <button key={tab} type="button" className={'fm-btn '+(tab===page?'fm-btn-primary':'')} aria-pressed={page===tab} onClick={()=>show(tab)}>{tab}</button>)}</div>
    {page==='Lineup'&&<>
      <div className="grid grid-cols-2 gap-2">
        <label>Formation<select className="fm-control" value={plan.grid?'custom':plan.formation??(plan.starters?.length?'4-4-2':'')} onChange={e=>{
          const value=e.target.value
          if(value==='custom'){
            update({formation:sheet.formation,grid:[...grid]})
          }else update({formation:(value||undefined) as Formation|undefined,grid:undefined,
            starters:undefined,bench:undefined,substitution:undefined})
        }}><option value="">Automatic{!custom?' · '+sheet.formation:''}</option>{Object.keys(shapes).filter(s=>extended||!fallbackShapes.includes(s as Formation)).map(s=><option key={s} disabled={realOnly&&!enoughRealPlayers(roster,{...plan,grid:undefined,formation:s as Formation},day,form,year,naturalOnly,extended)}>{s}</option>)}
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
      {custom&&!plan.grid&&<p>Automatic grid adapted to the available roles. Move a slot to save a custom layout.</p>}
      {pool.some(p=>p.recordedRoles)&&<p>Recorded positions appear primary first. A unit alone means the exact role is unknown. Moving a slot can reassign players to eligible roles.</p>}
      <p>{custom?'Select an outfield slot and tap an empty cell to move it, or choose a destination below to swap positions. The goalkeeper stays fixed.':'Choose a position to assign a player. Select Custom grid to move positions.'} {year>=2031&&!realOnly&&'G marks generated cover.'}</p>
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
      <p>Swap a reserve with any eligible player. Injury replacements and automatic changes follow the match rules.</p>
      <div className="grid gap-2 sm:grid-cols-2">{bench.map((p,i)=><label key={i}>Reserve {i+1}
        <select className="fm-control" value={p.id} onChange={e=>assign(i+11,e.target.value)}>{options(i+11)}</select>
      </label>)}</div>
      <label><input type="checkbox" disabled={!reserve} checked={!!sub} onChange={e=>update({substitution:e.target.checked?
        {minute:60,out:defaultOut!.id,in:reserve!.id}:undefined})}/> Plan a substitution</label>
      {unavailable&&<p role="status">The saved pairing is unavailable. Clear the planned substitution to choose another.</p>}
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
      {stylePicker}
      <Instructions value={starting} set={tactics=>update({tactics})}/>
      <label>Change tactics during play<select className="fm-control" value={plan.switchAt??0} onChange={e=>update({switchAt:+e.target.value||undefined})}>
        <option value={0}>Keep starting tactics</option>
        {[30,46,55,60,65,70,75,80,85].map(m=><option key={m} value={m}>From {m}′</option>)}</select></label>
      {plan.switchAt&&<Instructions value={{...starting,...plan.late}} set={late=>update({late})}/>}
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
        <ColumnSorting rows={playerTotals(id,reports)} keys={[r=>r.name,r=>r.apps,r=>r.starts,r=>r.minutes,r=>r.goals,r=>r.assists,r=>r.yellow,r=>r.red,r=>r.injuries,r=>r.clean,r=>r.awards]}>{sort=><table className="fm-data w-full whitespace-nowrap text-right">
          <caption className="py-2 text-left">Timeline totals · recorded lineups only. Clean sheets require 60 minutes without conceding.</caption>
          <thead><tr>{['Player','Apps','Starts','Minutes','Goals','Assists','Yellow','Red','Injuries','Clean sheets','Match awards'].map((h,i)=>sort.header(h,i))}</tr></thead>
          <tbody>{sort.ordered.map(({row,index:i})=><tr key={i}><th scope="row">{row.name}</th>
            {[row.apps,row.starts,row.minutes,row.goals,row.assists,row.yellow,row.red,row.injuries,row.clean,row.awards].map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody>
        </table>}</ColumnSorting>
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
            {a.role} · <RecordedPlayerLink id={a.playerId} name={a.name} team={names[id]?.name} appearance={a} duration={report.duration}/>{a.generated?' (generated)':''}{a.playerId===sheet?.captain?' (C)':''} · {a.on}–{a.off??report.duration}′
            {a.playerId===report.award?' · Player of the match':''}</p>)}
          {report.goals?.filter(g=>g.teamId===id).map((g,i)=><p key={i}>{g.minute}′ {g.isPenalty?'Penalty goal':'Goal'} · {g.teamOnly?'Team goal':<RecordedPlayerLink id={g.scorerId} name={g.scorerName} team={names[g.responsibleTeamId??id]?.name} record={'Goal · '+g.minute+'′'}/>}{g.isOwnGoal?' (OG)':''}{g.assistName&&<> · Assist <RecordedPlayerLink id={g.assistId} name={g.assistName} team={names[id]?.name} record={'Assist · '+g.minute+'′'}/></>}</p>)}
          {report.cards?.filter(c=>c.teamId===id).map((c,i)=><p key={i}>{c.minute}′ {c.type} · <RecordedPlayerLink id={c.playerId} name={c.playerName} team={names[id]?.name} record={c.type+' card · '+c.minute+'′'}/></p>)}
          {report.incidents?.filter(e=>e.teamId===id&&['injury','substitution'].includes(e.kind)).map((e,i)=>
            <p key={i}>{e.minute}′ {e.kind} · <RecordedPlayerLink id={e.playerId} name={e.player} team={names[id]?.name} record={e.kind+' · '+e.minute+'′'}/>{e.replacement&&<> → <RecordedPlayerLink id={e.replacementId} name={e.replacement} team={names[id]?.name} record={'Substitution · '+e.minute+'′'}/></>}</p>)}
        </div>
      })}
    </div>
  </details>
}
