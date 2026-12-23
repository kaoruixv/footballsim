import {useEffect,useRef,useState} from 'react';
import {BookmarkPlus,Copy,GitBranch,History,Trash2,X} from 'lucide-react';
import {library,manage,Conflict} from '../save/store';
import {createSession,forkSession,switchSession,type NationalSession} from '../save/nationalSession';
import {checkName,type NationalSummary,type Point} from '../save/nationalLibrary';
import type {TimelineState} from '../types';
import {createCustomYearState} from '../engine/worldBuilder';
import {startTimeline} from '../engine/simulationContext';
import {TimelineComparison} from './TimelineComparison';
import './timelineLibrary.css';

type Props={
  current:NationalSummary; state:TimelineState; close:()=>void;
  onOpen:(session:NationalSession)=>void; onSummary:(summary:NationalSummary)=>void;
  lock:(value:boolean)=>void;
};
type Form={kind:'Rename'|'Save checkpoint'|'Duplicate'|'Fork'|'Delete'|'Remove checkpoint'|'Historical start';
  row:NationalSummary;point?:Point};

export function TimelineLibrary({current,state,close,onOpen,onSummary,lock}:Props){
  const [rows,setRows]=useState<NationalSummary[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [form,setForm]=useState<Form>();
  const [name,setName]=useState('');
  const [year,setYear]=useState(String(Math.min(2026,state.currentYear)));
  const [compare,setCompare]=useState<string>();
  const working=useRef(false);
  const input=useRef<HTMLInputElement>(null);
  const rest=rows.filter(r=>r.id!==current.id);
  const explain=(e:unknown)=>setError(e instanceof Error?e.message:'Could not open browser storage.');
  useEffect(()=>{
    let ignore=false;
    library().then(lib=>{
      if(ignore)return;
      const row=lib.entries.find(r=>r.id===current.id);
      if(!row||row.revision!==current.revision) throw new Conflict();
      setRows(lib.entries);
      onSummary(row);
    }).catch(e=>{if(!ignore)explain(e)});
    return ()=>{ignore=true};
  },[]);
  useEffect(()=>{if(form)input.current?.select()},[form]);
  function ask(kind:Form['kind'],row=current,point?:Point){
    setError('');
    setForm({kind,row,point});
    const base=kind==='Rename'?row.name:kind==='Historical start'?'Historical start':
      kind==='Save checkpoint'?state.activeTournament?.name??'Season '+state.currentYear:
      kind==='Duplicate'?row.name+' copy':row.name+' · '+point?.year;
    setName(base.slice(0,64));
  }
  async function run(op:()=>Promise<void>){
    if(working.current)return;
    working.current=true;lock(true);setBusy(true);setError('');
    try{await op();setForm(undefined)}
    catch(e){explain(e)}
    finally{working.current=false;lock(false);setBusy(false)}
  }
  async function submit({kind,row,point}:Form){
    if(kind==='Duplicate'||kind==='Fork'){
      onOpen(await forkSession(row,checkName(name,rows),point));
      return;
    }
    if(kind==='Historical start'){
      const y=Number(year);
      if(!Number.isInteger(y)||y<1904||y>2026)throw new Error('Choose a year from 1904 to 2026.');
      const label=checkName(name,rows);
      onOpen(await createSession(startTimeline(()=>createCustomYearState(y)),{name:label}));
      return;
    }
    const updated=await manage(row,kind==='Delete'?{kind:'delete'}:kind==='Remove checkpoint'?
      {kind:'forget',point:point!.id}:{kind:kind==='Rename'?'rename':'mark',name});
    setRows(updated.entries);
    onSummary(updated.entries.find(r=>r.id===current.id)!);
  }
  const destructive=form?.kind==='Delete'||form?.kind==='Remove checkpoint';
  return <>
    <div className="sheet-title">
      <h2>National timelines</h2>
      <button className="fm-btn" aria-label="Close timelines" disabled={busy} onClick={close}><X size={17}/></button>
    </div>
    <div className="tl-body">
      {error&&<p role="alert" className="text-red-ink">{error}</p>}
      {busy&&<p role="status">Saving changes…</p>}
      {form?<form className="tl-form" onSubmit={e=>{e.preventDefault();void run(()=>submit(form))}}>
        <h3>{form.kind} {form.kind==='Duplicate'||form.kind==='Fork'||destructive?'“'+(form.point?.name??form.row.name)+'”':''}</h3>
        {destructive?<p>{form.point?'This removes the saved position.':'This permanently deletes this timeline and its checkpoints from this browser.'} Other timelines and forks will be kept.</p>:<>
          {form.kind==='Historical start'?<>
            <p>Start a fresh national world with the historical teams and ratings for that year. Existing timelines stay intact.</p>
            <label>Historical year<input type="number" required min={1904} max={2026} value={year} onChange={e=>setYear(e.target.value)}/></label>
          </>:form.kind==='Rename'?null:form.kind==='Save checkpoint'?
            <p>Keep this exact position so you can fork from it later, even after more seasons.</p>:
            <p>Open an independent copy at {form.point?.year??form.row.year}, revision {form.point?.revision??form.row.revision}. Repeating the same actions in order reproduces the same results on this version.</p>}
          <label>{form.kind==='Save checkpoint'?'Checkpoint name':'Timeline name'}
            <input required maxLength={64} value={name} ref={input} onChange={e=>setName(e.target.value)}/>
          </label>
        </>}
        <div className="tl-actions">
          <button className="fm-btn" type="button" disabled={busy} onClick={()=>{setForm(undefined);setError('')}}>Cancel</button>
          <button className={destructive?'fm-btn text-red-ink':'fm-btn fm-btn-primary'} disabled={busy}>
            {destructive?'Confirm deletion':form.kind==='Historical start'?'Create timeline':form.kind}
          </button>
        </div>
      </form>:compare!==undefined?
        <TimelineComparison current={current} state={state} others={rest} initial={compare} back={()=>setCompare(undefined)}/>:
      rows.length>0?<>
        <div className="tl-actions">
          <button className="fm-btn fm-btn-primary" onClick={()=>ask('Save checkpoint')}><BookmarkPlus size={16}/>Save checkpoint</button>
          <button className="fm-btn" onClick={()=>ask('Historical start')}><History size={16}/>Historical start</button>
          <button className="fm-btn" onClick={()=>setCompare(rest[0]?.id??'history')}>Compare timelines</button>
        </div>
        <p className="tl-note">Fork a checkpoint to replay from an earlier position. Duplicate starts from the latest save. Each timeline autosaves separately in this browser.</p>
        {[current,...rest].map(row=>{
          const active=row.id===current.id;
          return <article className="tl-row" key={row.id} data-current={active} aria-label={row.name}>
            <div className="tl-actions">
              <h3>{row.name}</h3>
              {active?<span className="text-accent-ink font-bold">Playing</span>:
                <button className="fm-btn fm-btn-primary" disabled={busy} onClick={()=>void run(async()=>onOpen(await switchSession(row)))}>Switch</button>}
            </div>
            <p>{row.year} · {row.scenario.replace(/^\d{4}:\s*/, '')} · Revision {row.revision}</p>
            {row.parent&&<p className="tl-note">Forked from {row.parent.name} · {row.parent.year} · {row.parent.point??'Revision '+row.parent.revision}</p>}
            <div className="tl-actions">
              <button className="fm-btn" onClick={()=>ask('Duplicate',row)}><Copy size={14}/>Duplicate</button>
              <button className="fm-btn" onClick={()=>ask('Rename',row)}>Rename</button>
              {!active&&<>
                <button className="fm-btn" onClick={()=>setCompare(row.id)}>Compare</button>
                <button className="fm-btn text-red-ink" onClick={()=>ask('Delete',row)}>Delete</button>
              </>}
            </div>
            <details open={active}>
              <summary>Checkpoints ({row.points.length})</summary>
              {row.points.map(point=><div className="tl-actions tl-point" key={point.id}>
                <div><strong>{point.name}</strong><p className="tl-note">{point.year} · Revision {point.revision}</p></div>
                <button className="fm-btn" onClick={()=>ask('Fork',row,point)}><GitBranch size={14}/>Fork</button>
                <button className="fm-btn" aria-label={'Remove checkpoint '+point.name} onClick={()=>ask('Remove checkpoint',row,point)}><Trash2 size={15}/></button>
              </div>)}
            </details>
          </article>;
        })}
        <p className="tl-note">Switch away from a timeline to delete it. Download individual copies from Save and recovery. JSON exports contain the current position only.</p>
      </>:!error&&<p role="status">Opening library…</p>}
    </div>
  </>;
}
