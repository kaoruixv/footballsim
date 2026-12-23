import {useEffect, useRef, useState} from 'react';
import {ClubDatabase} from './database';
import {branch, change, commit, create, list, resume, startSimulation, type Summary, type Timeline} from './saves';
import {Selection} from './Selection';
import {Competition} from './Competition';

export function ClubApp({national,timelineId}:{national?:import('../types').TimelineState;timelineId?:string}) {
  const [db,setDB]=useState<ClubDatabase>();
  const [saves,setSaves]=useState<Summary[]>([]);
  const [timeline,setTimeline]=useState<Timeline>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const locked=useRef(false);
  useEffect(()=>{
    const database=new ClubDatabase();
    setDB(database);
    return ()=>database.close();
  },[]);
  useEffect(()=>{
    if (timeline) return;
    let active=true;
    list().then(rows=>{if(active)setSaves(rows)},e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  },[timeline]);

  // Publish only after the transaction commits. A failed operation leaves the
  // last good edition, clock and random seed visible together.
  async function run(task:()=>Promise<Timeline>) {
    if (locked.current) return;
    locked.current=true;
    setBusy(true);
    setError('');
    try {
      const next=await task();
      if (next.id!==timeline?.id) window.scrollTo(0,0);
      setTimeline(next);
    } catch (e) {
      setError(e instanceof Error?e.message:'Could not save this club timeline.');
    } finally {
      locked.current=false;
      setBusy(false);
    }
  }
  if(!db) return null;
  return <main className="text-sm text-ink">
    {error && <div role="alert" className="sticky top-2 z-10 mb-3 flex items-center justify-between gap-2 rounded-lg border border-red-ink bg-surface p-3">
      {error}<button className="fm-btn" onClick={()=>setError('')}>Dismiss</button>
    </div>}
    {busy && <div role="status" className="fixed bottom-4 right-4 z-10 rounded-lg bg-raised p-3">Updating timeline…</div>}
    {timeline?<Competition national={national} timelineId={timelineId} key={timeline.id} db={db} timeline={timeline} busy={busy}
      back={()=>{setTimeline(undefined);setError('');window.scrollTo(0,0)}}
      fork={name=>run(()=>commit(branch(timeline,name)))}
      act={action=>run(async()=>{
        const next=action.type==='begin'?await startSimulation(timeline,db):change(timeline,action);
        return commit(next);
      })}/>:
      <Selection db={db} saves={saves} busy={busy} open={id=>run(()=>resume(id))}
        launch={(name,start,settings,seed)=>run(async()=>{
          const packs=await db.load(start,settings);
          return commit(create(name,start,packs,settings,seed));
        })}/>}
  </main>;
}
