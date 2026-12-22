import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {useEffect,useRef,useState} from 'react';
import {FastForward as Forward,Pause} from 'lucide-react';
import type {TimelineState} from '../types';
import {calendar} from '../engine/calendarAdvance';
import {COMPETITION_META} from '../engine/simulator';
import {isCompetitionEnabledInSettings} from '../engine/schedule';

type Props={
  state:TimelineState;
  checkpoint:(s:TimelineState)=>Promise<boolean>;
  saving:boolean;
  error:string;
  close:(notice?:string)=>void;
};

export function FastForward({state,checkpoint,saving,error,close}:Props){
  const modal=useRef<HTMLDialogElement>(null);
  const worker=useRef<Worker|null>(null);
  const [running,setRunning]=useState(false);
  const [problem,setProblem]=useState('');
  const [initialCount]=useState(state.tournaments.length);
  const start=state.forward?.start??state.currentYear;
  const end=state.forward?.end??Math.min(MAX_TIMELINE_YEAR,start+12);
  const blocked=[...state.ongoingTournaments??[],...state.activeTournament?[state.activeTournament]:[]];
  useEffect(()=>{
    modal.current?.showModal();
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
        last={...last,forward:{start,end,seed:crypto.getRandomValues(new Uint32Array(1))[0]}};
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
  return <dialog ref={modal} className="sheet" aria-label="Fast-forward" onCancel={e=>{e.preventDefault();exit()}}>
    <div className="sheet-title"><h2>Fast-forward</h2><Forward size={20}/></div>
    <div className="sheet-body">
      <h3>{start} → {end}</h3>
      {blocked.length?<div role="alert">Finish these campaigns before fast-forwarding. Nothing has changed.
        {blocked.map(t=><p key={t.id} className="mt-2 font-bold">{t.name}</p>)}</div>:
        start===end?<p>You’ve reached the last supported year.</p>:<>
        <progress className="w-full" value={state.currentYear-start} max={end-start}/>
        <p role="status">{running?(saving?'Saving checkpoint…':'Simulating '+state.currentYear+'…'):state.forward?'Paused at '+state.currentYear:'Review the upcoming calendar.'} Each year saves before the next begins.</p>
        {!running&&<div className="calendar-list">{Array.from({length:end-state.currentYear},(_,i)=>{
          const y=state.currentYear+i;
          const cups=calendar(state,y);
          return <div key={y}><b>{y}</b><span>{cups.map(c=>COMPETITION_META[c].shortLabel+(isCompetitionEnabledInSettings(c,state.settings)?'':' (archive)')).join(' · ')||'Annual updates'}</span></div>;
        })}</div>}
        {problem&&<p role="alert">{problem}</p>}
        {error&&<p role="alert">Resolve the save warning before advancing.</p>}
        {!running&&<button className="fm-btn fm-btn-primary" disabled={saving||!!error} onClick={run}>{state.forward?'Resume':'Start fast-forward'}</button>}
      </>}
      <button className="fm-btn" disabled={saving} onClick={exit}>{running?<><Pause size={16}/>Pause at checkpoint</>:'Back to timeline'}</button>
    </div>
  </dialog>;
}
