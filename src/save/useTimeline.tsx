import {Modal} from '../components/Modal';
import {useEffect,useRef,useState} from 'react';
import {ArchiveRestore,CircleCheck,Download,History,Save,Upload,X} from 'lucide-react';
import {TimelineStore,LEGACY_KEY,Conflict,backup,type Receipt} from './store';
import {normalizeTimelineState} from './normalize';
import type {TimelineState} from '../types';
import {createInitialState} from '../engine/simulator';
import {SCENARIO_PRESETS} from '../data/scenarios';

function download(blob:Blob,name:string){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
function message(e:unknown){
  if(e instanceof DOMException && e.name==='QuotaExceededError') return 'Storage is full. Free space, then retry.';
  return e instanceof Error?e.message:'Browser storage is unavailable.';
}

export function useTimeline(onOpen:()=>void,exportMarkdown:()=>void){
  const [state,publish]=useState<TimelineState>(()=>createInitialState(SCENARIO_PRESETS[1]));
  const [hasSession,setSession]=useState(false);
  const [store]=useState(()=>new TimelineStore());
  const [ready,setReady]=useState(false);
  const [receipt,setReceipt]=useState<Receipt>({rev:0,saved:0});
  const [saving,setSaving]=useState(false);
  const [legacyAvailable,setLegacyAvailable]=useState(false);
  const [error,setError]=useState('');
  const [recovery,setRecovery]=useState<{reason:string;raw?:Blob}>();
  const [stage,setStage]=useState<{timeline:TimelineState;source:string}>();
  const [busy,setBusy]=useState('');
  const [menu,setMenu]=useState(false);
  const [conflict,setConflict]=useState(false);

  const revision=useRef(0);
  // Timeline actions run once at the event boundary. Some draw actions consume
  // randomness and return feedback. React may defer or replay a render updater.
  // Keep the latest action result available to other actions in this same batch.
  const current=useRef(state);
  function setState(action:React.SetStateAction<TimelineState>){
    const next=typeof action==='function'?action(current.current):action;
    current.current=next;
    publish(next);
  }
  const seen=useRef(state);
  const queue=useRef(Promise.resolve());
  const request=useRef(0);
  const pending=useRef(0);

  function saved(r:Receipt){
    revision.current=r.rev;
    setReceipt(r);
    setError('');
  }

  // Commits from this tab run in order. A stale tab never adopts a revision
  // from a failed write, even if the user chooses Retry.
  function commit(snapshot:TimelineState){
    setSaving(true);
    pending.current++;
    const task=queue.current.then(async()=>{
      try{
        saved(await store.commit(snapshot,revision.current));
        return true;
      } catch(e){
        setError(message(e));
        if(e instanceof Conflict) setConflict(true);
        return false;
      } finally {
        if(!--pending.current) setSaving(false);
      }
    });
    queue.current=task.then(()=>{});
    return task;
  }

  useEffect(()=>{
    let cancelled=false;
    async function load(){
      let legacy:string|null=null;
      let record:Awaited<ReturnType<TimelineStore['read']>>;
      try{
        try {record=await store.read()}catch(e){if(!cancelled) setError(message(e))}
        if(cancelled) return;
        try {
          legacy=localStorage.getItem(LEGACY_KEY);
          setLegacyAvailable(legacy!==null);
        }catch(e){if(!record) setError(message(e))}
        if(record) saved(record.receipt);
        else if(legacy===null) return;
        const parsed=record?await record.decode():JSON.parse(legacy!);
        if(cancelled) return;
        const restored=normalizeTimelineState(parsed);
        seen.current=restored;
        setState(restored);
        setSession(true);
        if(!record) await commit(restored);
      } catch(e){
        if(!cancelled) setRecovery({reason:message(e),raw:record?.raw()??new Blob([legacy??''])});
      } finally {if(!cancelled) setReady(true)}
    }
    void load();
    return ()=>{cancelled=true};
  },[store]);

  useEffect(()=>{
    if(!ready||state===seen.current) return;
    seen.current=state;
    setSession(true);
    void commit(state);
  },[ready,state]);

  useEffect(()=>{
    if(!saving&&!(error&&hasSession)) return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[saving,error,hasSession]);

  const visible=menu||!!stage||!!busy;

  async function restore(file?:File){
    const token=++request.current;
    setStage(undefined);
    setMenu(true);
    setBusy('Checking timeline…');
    let raw:Blob|undefined=file;
    try{
      const previous=file?undefined:await store.read(true);
      raw=raw??previous?.raw();
      const parsed=file?JSON.parse(await file.text()):await previous?.decode();
      if(token!==request.current) return;
      const timeline=normalizeTimelineState(parsed);
      const rev=previous?.rev??parsed.backupRevision;
      const source=(file?.name??'Previous save')+(Number.isSafeInteger(rev)?' · Revision '+rev:' · Legacy save');
      setStage({timeline,source});
    }catch(e){
      if(token===request.current) setRecovery({reason:message(e),raw});
    }finally{if(token===request.current)setBusy('')}
  }

  function dismiss(){
    if(busy && busy!=='Checking timeline…') return;
    ++request.current;
    setBusy('');
    setMenu(false);
    setStage(undefined);
  }
  async function exportJson(){
    setBusy('Preparing backup…');
    try{
      const blob=await backup(state,revision.current);
      download(blob,'chronicle-pitch-'+state.scenarioId+'-'+state.currentYear+'.json');
    }catch(e){setRecovery({reason:message(e)})}
    finally{setBusy('')}
  }
  // A failed import stays staged. It must not replace the working timeline.
  async function replace(){
    if(!stage) return;
    setBusy('Saving timeline…');
    if(await commit(stage.timeline)){
      seen.current=stage.timeline;
      setState(stage.timeline);
      setSession(true);
      setStage(undefined);
      setMenu(false);
      onOpen();
    }
    setBusy('');
  }
  async function checkpoint(next:TimelineState){
    if(!await commit(next)) return false;
    seen.current=next;
    setState(next);
    return true;
  }
  // A render with a new state precedes the effect that queues its write.
  const savingCurrent=saving||(ready&&state!==seen.current);
  const status=error?'Unsaved':savingCurrent?'Saving…':receipt.saved?'Saved '+new Date(receipt.saved).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'No save yet';
  const trigger=<button className="fm-btn save-trigger" data-unsaved={!!error} onClick={()=>setMenu(true)} title="Save and recovery">
    {error||!receipt.saved?<Save size={16}/>:<CircleCheck size={16}/>} Save
    <span className="hidden xl:inline text-muted text-xs" role="status">{status}</span>
  </button>;
  const warning=(error||recovery)&&<div role="alert" className="recovery-strip">
    {error?'Save unavailable · '+error:'Could not open save · '+recovery?.reason}
    <button className="fm-btn" onClick={()=>setMenu(true)}>Recovery options</button>
  </div>;
  const controls=<>
    {warning}
    {visible&&<Modal className="sheet" title="Save and recovery" onClose={dismiss}>
      <div className="sheet-title"><h2>Save &amp; recovery</h2><button className="fm-btn" aria-label="Close save menu" onClick={dismiss}><X size={16}/></button></div>
      <div className="sheet-body">
        <p role="status" className="text-muted">{status}{receipt.rev>0?' · Last committed revision '+receipt.rev:''}</p>
        {error&&<p role="alert" className="text-red-ink">{error}</p>}
        {recovery&&<div className="recovery-box">
          <p role="alert">Could not open save. {recovery.reason}</p>
          {recovery.raw&&<button className="fm-btn" onClick={()=>download(recovery.raw!,'unreadable-save.json')}>Download original</button>}
          <button className="fm-btn" onClick={()=>setRecovery(undefined)}>Dismiss warning</button>
        </div>}
        {busy&&<p role="status">{busy}</p>}
        {stage?<div className="recovery-box">
          <p className="text-muted">{stage.source}</p>
          <h3>{stage.timeline.scenarioName} · {stage.timeline.currentYear}</h3>
          <p>{stage.timeline.tournaments.length} archived · {stage.timeline.ongoingTournaments?.length??0} parked · {stage.timeline.activeTournament?.name??'No active tournament'}</p>
          <p>Opening this timeline replaces the current session. Download a copy first to keep it.</p>
          <button disabled={!!busy||saving||conflict} className="fm-btn fm-btn-primary" onClick={replace}>Open timeline</button>
          <button disabled={!!busy} className="fm-btn" onClick={dismiss}>Cancel</button>
        </div>:hasSession&&<h3>{state.scenarioName} · {state.currentYear}</h3>}
        {hasSession&&<button disabled={!!busy} className="fm-btn" onClick={exportJson}><Download size={16}/>Download timeline JSON</button>}
        {hasSession&&!stage&&<button className="fm-btn" onClick={exportMarkdown}><History size={16}/>Export chronicle (.md)</button>}
        {!stage&&<label className="fm-btn relative"><Upload size={16}/>Import timeline JSON
          <input type="file" accept=".json" className="absolute inset-0 w-full opacity-0 cursor-pointer" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f) void restore(f)}}/>
        </label>}
        {legacyAvailable&&!stage&&<button className="fm-btn" onClick={()=>{
          try {
            const original=localStorage.getItem(LEGACY_KEY);
            if(original===null) throw new Error('Legacy save no longer available.');
            download(new Blob([original],{type:'application/json'}),'chronicle-pitch-original-v6.json');
          }catch(e){setRecovery({reason:message(e)})}
        }}>Download original v6 save</button>}
        {receipt.previous&&!stage&&<button className="fm-btn" disabled={saving||!!busy} onClick={()=>restore()}><ArchiveRestore size={16}/>Review previous revision {receipt.previous}</button>}
        {error&&!stage&&hasSession&&!conflict&&<button className="fm-btn" disabled={saving} onClick={()=>commit(state)}>Retry save</button>}
        {error&&<button className="fm-btn" onClick={()=>location.reload()}>Reload saved timeline</button>}
        <p className="text-xs text-muted">Autosave uses this browser. Download JSON to move your timeline or keep a permanent copy.</p>
      </div>
    </Modal>}
  </>;
  return {state,setState,hasSession,ready,saving:savingCurrent,error,trigger,controls,restore,checkpoint};
}
