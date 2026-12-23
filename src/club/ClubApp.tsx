import {useEffect, useRef, useState} from 'react';
import {ClubDatabase} from './database';
import {branch, change, commit, create, list, resume, startSimulation, type Summary, type Timeline} from './saves';
import {Selection} from './Selection';
import {deferredView} from '../components/deferredView';

const Competition=deferredView(()=>import('./Competition').then(m=>m.Competition));

export function ClubApp({national,timelineId}:{national?:import('../types').TimelineState;timelineId?:string}) {
  const [db,setDB]=useState<ClubDatabase>();
  const [saves,setSaves]=useState<Summary[]>([]);
  const [timeline,setTimeline]=useState<Timeline>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const locked=useRef(false);
  const cancelProjection=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>{
    const database=new ClubDatabase();
    setDB(database);
    return ()=>{
      database.close();
      cancelProjection.current?.();
    };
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
  function project(timeline:Timeline, action:Parameters<typeof change>[1]) {
    return new Promise<Timeline>((resolve,reject)=>{
      const worker=new Worker(new URL('./projection.worker.ts',import.meta.url),{type:'module'});
      function close() {
        worker.terminate();
        cancelProjection.current=undefined;
      }
      function failure(message:string) {
        close();
        reject(new Error(message));
      }
      cancelProjection.current=()=>failure('Club simulation was closed.');
      worker.onmessage=({data})=>{
        if ('error' in data) failure(data.error);
        else {
          close();
          resolve(data.timeline);
        }
      };
      worker.onerror=()=>failure('The club simulation worker failed to start. Retry the action.');
      worker.onmessageerror=()=>failure('The club simulation result could not be read. Retry the action.');
      try {
        worker.postMessage({timeline,action});
      } catch {
        failure('Could not send this timeline to the simulation worker.');
      }
    });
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
        const next=action.type==='begin'?await startSimulation(timeline,db):
          timeline.snapshot.simulation && action.type!=='level' && action.type!=='manage'?await project(timeline,action):
          change(timeline,action);
        return commit(next);
      })}/>:
      <Selection db={db} saves={saves} busy={busy} open={id=>run(()=>resume(id))}
        launch={(name,start,settings,seed)=>run(async()=>{
          const packs=await db.load(start,settings);
          return commit(create(name,start,packs,settings,seed));
        })}/>}
  </main>;
}
