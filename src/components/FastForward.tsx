import {runCommand,simulationRandom} from '../engine/simulationContext';
import {Modal} from './Modal';
import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {useEffect,useRef,useState} from 'react';
import {FastForward as Forward,Pause} from 'lucide-react';
import type {TimelineState} from '../types';
import {calendarPlan} from '../engine/calendarAdvance';
import {COMPETITION_META} from '../engine/simulator';
import {ecuador59} from '../engine/editionCalendar';

type Props={
  state:TimelineState;
  checkpoint:(s:TimelineState)=>Promise<boolean>;
  saving:boolean;
  error:string;
  close:(notice?:string)=>void;
};

export function FastForward({state,checkpoint,saving,error,close}:Props){

  const worker=useRef<Worker|null>(null);
  const [running,setRunning]=useState(false);
  const [allEnabled,setAll]=useState(state.forward?.allEnabled??false);
  const [background,setBackground]=useState(state.forward?.background??state.settings.autoSimDisabledToArchive!==false);
  const [problem,setProblem]=useState('');
  const [initialCount]=useState(state.tournaments.length);
  const start=state.forward?.start??state.currentYear;
  const end=state.forward?.end??Math.min(MAX_TIMELINE_YEAR,start+12);
  const blocked=[...state.ongoingTournaments??[],...state.activeTournament?[state.activeTournament]:[]];
  useEffect(()=>{

    return ()=>{worker.current?.terminate()};
  },[]);

  function stop(){
    worker.current?.terminate();
    worker.current=null;
    setRunning(false);
  }

  async function run(){
    if(worker.current||blocked.length||error||saving) return;
    setRunning(true);
    setProblem('');
    try{
      const w=new Worker(new URL('../engine/advance.worker.ts',import.meta.url),{type:'module'});
      worker.current=w;
      const fail=(msg:string)=>{if(worker.current===w){stop();setProblem(msg)}};
      w.onerror=e=>fail(e.message||'Worker failed to load. Retry to continue.');
      w.onmessageerror=()=>fail('Could not read season results.');
      let last=state;
      if(!last.forward){
        last=runCommand(last,prev=>({...prev,forward:{start,end,allEnabled,background,seed:Math.floor(simulationRandom()*4294967296)}}));
        if(!await checkpoint(last)){stop();close();return}
      }
      if(worker.current!==w) return;
      w.onmessage=async({data})=>{
        if(worker.current!==w) return;
        if(data.error) return fail(data.error);
        try{
          const next:TimelineState={...data.body,tournaments:[...last.tournaments,...data.added.map((part:string)=>JSON.parse(part))]};
          if(next.currentYear!==last.currentYear+1) throw new Error('Unexpected season.');
          if(!await checkpoint(next)){stop();close();return}
          last=next;
          if(worker.current!==w) return;
          if(!next.forward){
            stop();
            close('Reached '+end+' · '+(next.tournaments.length-initialCount)+' new tournaments');
          }else w.postMessage({advance:true});
        }catch(e){fail(String(e))}
      };
      w.postMessage({initial:{...last,tournaments:[]}});
      for(const t of last.tournaments){
        if(worker.current!==w) return;
        w.postMessage({edition:JSON.stringify(t)});
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(worker.current===w) w.postMessage({advance:true});
    }catch(e){stop();setProblem(String(e))}
  }
  function exit(){
    if(saving) return;
    stop();
    close();
  }
  return <Modal className="sheet" title="Fast-forward" onClose={exit}>
    <div className="sheet-title"><h2>Fast-forward</h2><Forward size={20}/></div>
    <div className="sheet-body">
      <h3>{start} → {end}</h3>
      {blocked.length?<div role="alert">Finish these campaigns before fast-forwarding. Nothing has changed.
        {blocked.map(t=><p key={t.id} className="mt-2 font-bold">{t.name}</p>)}</div>:
        start===end?<p>You’ve reached the last supported year.</p>:<>
        <progress aria-label="Years completed" className="w-full" value={state.currentYear-start} max={end-start}/>
        <p role="status">{running?(saving?'Saving checkpoint…':'Simulating '+state.currentYear+'…'):state.forward?'Paused at '+state.currentYear:'Review the upcoming calendar.'} Each year saves before the next begins.</p>
        {!running&&<fieldset disabled={!!state.forward} className="space-y-2">
          <legend>Calendar coverage</legend>
          <label className="block"><input type="checkbox" checked={allEnabled} onChange={e=>setAll(e.target.checked)}/> All enabled cups and custom templates</label>
          <label className="block"><input type="checkbox" checked={background} onChange={e=>setBackground(e.target.checked)}/> Archive disabled competitions in the background</label>
          <p>Default coverage includes major tournaments and the Home Championship. Qualifying and league windows run with their finals. Parked campaigns must finish first.</p>
        </fieldset>}
        {!running&&<div className="calendar-list">{Array.from({length:end-state.currentYear},(_,i)=>{
          const y=state.currentYear+i;
          const plan=calendarPlan(state,y,allEnabled,background);
          const label=(a:typeof plan[number])=>(a.customName??COMPETITION_META[a.type].shortLabel)+
            (a.editionId===ecuador59?' (Ecuador)':a.type==='COPA_AMERICA'&&y===1959?' (Argentina)':'');
          const excluded=plan.filter(a=>a.reason);
          return <div key={y}><b>{y}</b><span>{plan.filter(a=>!a.reason).map(a=>label(a)+(a.enabled?'':' (archive)')).join(' · ')||'Annual updates'}
            {!!excluded.length&&<details><summary>Other windows and exclusions ({excluded.length})</summary>
              {excluded.map(a=>label(a)+' · '+a.reason).join(' / ')}</details>}</span></div>;
        })}</div>}
        {problem&&<p role="alert">{problem}</p>}
        {error&&<p role="alert">Resolve the save warning before advancing.</p>}
        {!running&&<button className="fm-btn fm-btn-primary" disabled={saving||!!error} onClick={run}>{state.forward?'Resume':'Start fast-forward'}</button>}
      </>}
      <button data-initial-focus className="fm-btn" disabled={saving} onClick={exit}>{running?<><Pause size={16}/>Pause at checkpoint</>:'Back to timeline'}</button>
    </div>
  </Modal>;
}
