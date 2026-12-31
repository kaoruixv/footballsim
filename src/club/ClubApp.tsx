import type {TimelineProgress} from './timelineProgress';
import {applyFixtureUpdate,sessionAction,matchAction,FixtureSession} from './fixtureSession';
import {combinedRequest} from './combinedClient';
import {calendarView,type ClubView} from './calendarView';
import type {CombinedJob} from './combined.worker';
import {restoreCombinedTransfer} from './combinedTransfer';
import {projectionJob} from './projectionJob';
import {SingleFlightCoordinator,canonicalActionKey} from './singleFlight';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {clearEditResume,readEditResume} from './editResume';
import {ClubDatabase} from './database';
import {branch, change, commit, create, list, currentEloPolicy, readClubBackup, resume, prepareLevel, prepareSimulation, type Summary, type Timeline} from './saves';
import {Selection} from './Selection';
import {deferredView} from '../components/deferredView';
import type {CombinedAction} from './combinedSaves';
import {day} from '../engine/club/calendar';

const FullNationalMode=deferredView(()=>import('./FullNationalMode').then(m=>m.FullNationalMode));
const Competition=deferredView(()=>import('./Competition').then(m=>m.Competition));

export function ClubApp({modes,national,timelineId,combined=false}:{modes:React.ReactNode;national?:import('../types').TimelineState;timelineId?:string;combined?:boolean}) {
  const [db,setDB]=useState<ClubDatabase>();
  const [saves,setSaves]=useState<Summary[]>([]);
  const [timeline,setTimeline]=useState<ClubView>();
  const [editResume,setEditResume]=useState(()=>readEditResume(combined));
  const attemptedResume=useRef(false);
  const editScroll=useRef<number|undefined>(undefined);
  const [nationalSession,setNationalSession]=useState<Timeline>();
  const [error,setError]=useState('');
  const [progress,setProgress]=useState<TimelineProgress>({label:'Preparing timeline'});
  const [busy,setBusy]=useState(false);
  const [slowJob,setSlowJob]=useState<AbortController>();
  const locked=useRef(false);
  const [session]=useState(()=>new FixtureSession());
  const [singleFlight]=useState(()=>new SingleFlightCoordinator());
  const activeRef=useRef<ClubView|undefined>(undefined);
  const cancelProjection=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>{
    const database=new ClubDatabase();
    setDB(database);
    return ()=>{
      database.close();
      session.take();
      cancelProjection.current?.();
    };
  },[session]);
  useEffect(()=>{
    if (timeline||nationalSession) return;
    let active=true;
    list().then(rows=>{if(active)setSaves(rows.filter(row=>Boolean(row.combinedStart)===combined))},e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  },[timeline,nationalSession,combined]);

  // Finish in a separate render so the previous render no longer retains
  // a complete second set of editions and fixtures after a successful save.
  useEffect(()=>{
    if(timeline){
      locked.current=false;
      setBusy(false);
    }
  },[timeline]);

  // Resume only from an edit checkpoint; an ordinary reload still opens
  // the timeline chooser. The save transaction remains the source of truth.
  useEffect(()=>{
    if(!db||!editResume||attemptedResume.current)return;
    attemptedResume.current=true;
    void run(()=>combined?shared({kind:'open',id:editResume.id}):background({id:editResume.id}));
  },[db,editResume]);
  useLayoutEffect(()=>{
    if(editScroll.current!==undefined&&timeline){
      window.scrollTo(0,editScroll.current);
      editScroll.current=undefined;
    }
  },[timeline]);

  // Publish only after the transaction commits. A failed operation leaves the
  // last good edition, clock and random seed visible together.
  async function run(task:()=>Promise<ClubView>,showWorkshop?:(source:Timeline)=>void) {
    if (locked.current) return;
    locked.current=true;
    setProgress({label:'Preparing timeline'});
    setBusy(true);
    setError('');
    try {
      const next=await task();
      if(showWorkshop)showWorkshop(next);
      else {
        if (next.id!==timeline?.id) window.scrollTo(0,0);
        // A fixture delta shares the other editions. Finish this small update
        // in one render, retaining the separate cleanup render for full loads.
        if(next.snapshot.packs===timeline?.snapshot.packs)setBusy(false);
        setTimeline(next);
        return;
      }
    } catch (e) {
      session.take();
      editScroll.current=undefined;
      if(!timeline&&editResume){clearEditResume(combined);setEditResume(undefined);}
      setError(e instanceof Error?e.message:'Could not save this club timeline.');
    }
    locked.current=false;
    setBusy(false);
  }
  function project(timeline:Timeline, action:CombinedAction) {
    const job=projectionJob(timeline,action);
    // Check identity against the live snapshot, even when the cold-worker
    // payload omits editions. Never retain a worker with stripped rosters.
    const reuse=sessionAction(action)&&(action.type!=='advance'||(timeline.scoringPolicy==='club-goals-v5'||timeline.scoringPolicy==='club-goals-v6'));
    return background({timeline:job.timeline,action:job.action},reuse?timeline:undefined).then(job.restore);
  }
  function shared(job:CombinedJob) {
    setProgress({label:'Starting shared calendar worker'});
    const controller=new AbortController();
    const stop=new AbortController();
    const timer=window.setTimeout(()=>setSlowJob(stop),8000);
    cancelProjection.current=()=>controller.abort();
    return combinedRequest(job,controller.signal,stop.signal,session,nationalSession??timeline,setProgress).finally(()=>{
      clearTimeout(timer);
      setSlowJob(undefined);
      cancelProjection.current=undefined;
    });
  }
  function background(job:{id:string}|{timeline:Timeline;action:CombinedAction},reuse?:Timeline) {
    setProgress({label:'Starting club calendar worker'});
    return new Promise<Timeline>((resolve,reject)=>{
      let worker:Worker;
      let timer:number;
      const matchCommit='action' in job&&matchAction(job.action)&&!!job.timeline.snapshot.simulation;
      let committed=false;
      const warm='id' in job?session.forRead():session.take(reuse);
      try{worker=warm??new Worker(new URL('./projection.worker.ts',import.meta.url),{type:'module'});}
      catch(error){
        if('id' in job)void resume(job.id).then(resolve,reject);
        else reject(error);
        return;
      }
      function close(result?:Timeline) {
        clearTimeout(timer);
        if(result&&('id' in job||job.action.type==='begin'||reuse))session.keep(worker,result);
        else worker.terminate();
        cancelProjection.current=undefined;
      }
      function failure(message:string) {
        close();
        // If a committed result's reply was lost, read it back; never replay
        // a mutation. Before the receipt, the previous revision is uncertain.
        if(matchCommit&&committed&&'action' in job){
          setProgress({label:'Recovering saved match'});
          void resume(job.timeline.id).then(result=>{
            if(result.revision!==job.timeline.revision+1)throw new Error('Save changed. Reopen the timeline to check the result.');
            resolve(result);
          }).catch(reject);
        }else reject(new Error(message));
      }
      function watchMatch(ms:number){
        if(!matchCommit)return;
        clearTimeout(timer);
        timer=window.setTimeout(()=>failure('Match update stopped responding. Reopen the timeline to check the last saved revision.'),ms);
      }
      cancelProjection.current=()=>{close();reject(new Error('Club simulation was closed.'));};
      worker.onmessage=({data})=>{
        if(data.progress){setProgress(data.progress);watchMatch(committed?8000:180000);return;}
        if(data.saving){setProgress({label:"Saving timeline"});watchMatch(30000);return;}
        if(data.committed){committed=true;setProgress({label:"Transferring results"});watchMatch(8000);return;}
        if ('error' in data) failure(data.error);
        else {
          try{
            if(matchCommit&&!committed)throw new Error('Missing match save receipt');
            const result=data.update?applyFixtureUpdate(reuse!,data.update,matchCommit):data.transfer??data.timeline;
            if(data.transfer){
              if(!warm||!reuse||!matchCommit||!committed)throw new Error('Unexpected shared match reply');
              restoreCombinedTransfer(result,data.editions,data.editionCount,data.reuse,reuse);
            }
            if(matchCommit&&'action' in job&&(result.id!==job.timeline.id||result.revision!==job.timeline.revision+1))throw new Error('Unexpected match revision');
            close(result);
            resolve(result);
          }catch{failure('Invalid club simulation reply.');}
        }
      };
      const failedWorker=()=>{
        // A read-only reopen is safe to retry on the main thread if the
        // browser cannot start a module worker. Never replay a mutation.
        if('id' in job){close();void resume(job.id).then(resolve,reject);}
        else failure('The club simulation worker failed to start. Retry the action.');
      };
      worker.onerror=failedWorker;
      worker.onmessageerror=failedWorker;
      if('id' in job)timer=window.setTimeout(()=>{close();void resume(job.id).then(resolve,reject)},30000);
      else watchMatch(180000);
      try {
        if(warm&&reuse&&'action' in job){
          const {id,saved,revision}=reuse;
          worker.postMessage({base:{id,saved,revision},action:job.action});
        }else worker.postMessage(job);
      } catch {
        if('id' in job){close();void resume(job.id).then(resolve,reject);}
        else failure('Could not send this timeline to the simulation worker.');
      }
    });
  }

  const active=timeline??nationalSession;
  activeRef.current=active;
  const closeNational=()=>{
    if(!nationalSession||locked.current)return;
    // The full session is already the committed, validated revision. Convert
    // it locally rather than holding two enormous worlds during another read.
    const {national,...saved}=nationalSession;
    if(!national)return;
    setTimeline({...saved,calendar:calendarView(national)});
    setNationalSession(undefined);
    window.scrollTo(0,0);

  };
  if(!db) return null;
  return <>{!timeline&&!nationalSession&&modes}<main className="text-sm text-ink">
    {error && <div role="alert" className="sticky top-2 z-10 mb-3 flex items-center justify-between gap-2 rounded-lg border border-red-ink bg-surface p-3">
      {error}<button className="fm-btn" onClick={()=>setError('')}>Dismiss</button>
    </div>}
    {busy && <div role="status" className="fixed bottom-4 right-4 z-10 rounded-lg bg-raised p-3">
      <span>Updating timeline…</span>
      <div className="text-xs text-muted mt-1">{progress.label}{progress.date?' · '+progress.date+(progress.target?' / '+progress.target:''):''}{progress.total?' · '+progress.completed+'/'+progress.total+(progress.unit?' '+progress.unit:''):''}</div>
      {progress.total!==undefined&&progress.total>0&&<progress className="w-full mt-1" aria-label={progress.label} value={progress.completed} max={progress.total}/>}
      {slowJob&&<button className="fm-btn ml-2" onClick={()=>{slowJob.abort();setSlowJob(undefined)}}>Stop and check save</button>}
    </div>}
    {timeline?.snapshot.simulation&&timeline.snapshot.simulation.state.options.realRosters===undefined&&
      <p className="mb-3 rounded-lg border border-line bg-surface p-3">Legacy timeline: previously generated player records are preserved for replay. Start a new club timeline to use dated real rosters only.</p>}
    {active?<Competition modes={modes} national={national} timelineId={timelineId} key={active.id+String(!!active.snapshot.simulation)} db={db} timeline={active} busy={busy} editResume={editResume?.id===active.id?editResume:undefined}
      nationalContent={nationalSession?<FullNationalMode source={nationalSession} busy={busy} error={error}
        back={closeNational}
        update={world=>run(()=>shared({kind:'nationalChange',id:nationalSession.id,revision:nationalSession.revision,world}),setNationalSession)}
        advance={year=>{
          if(year<=Number(nationalSession.date.slice(0,4))||year>9998)return;
          run(()=>shared({kind:'nationalAdvance',id:nationalSession.id,revision:nationalSession.revision,through:day(year+'-01-01',-1)}),setNationalSession);
        }}/>:undefined}
      closeNational={closeNational}
      playNational={(competition,match)=>run(()=>shared({kind:'change',id:active.id,revision:active.revision,action:{type:'nationalFixture',competition,match}}))}
      openNational={edition=>{
        if(nationalSession||!timeline)return;
        run(()=>shared({kind:'workshop',id:timeline.id,revision:timeline.revision}),next=>{
          const world=next.national!.world;
          const selected=world.ongoingTournaments?.find(t=>t.id===edition);
          if(selected){
            next={...next,national:{...next.national!,world:{...world,activeTournament:selected,
              ongoingTournaments:[...world.ongoingTournaments!.filter(t=>t.id!==edition),...world.activeTournament?[world.activeTournament]:[]]}}};
          }
          setNationalSession(next);setTimeline(undefined);
        })
      }}
      loadWorkshop={show=>run(()=>shared({kind:'workshop',id:active.id,revision:active.revision}),show)}
      back={()=>{
        clearEditResume(combined);setEditResume(undefined);
        if(combined)session.take();
        else session.releaseClub();
        setTimeline(undefined);setNationalSession(undefined);setError('');window.scrollTo(0,0);
      }}
      fork={name=>run(()=>active.combinedStart?
        shared({kind:'fork',id:active.id,revision:active.revision,name,destination:crypto.randomUUID()}):commit(branch(active,name)))}
      act={action=>{
        const current=activeRef.current??active;
        const key=current.id+':'+current.revision+':'+canonicalActionKey(action as unknown as Record<string,unknown>);
        return singleFlight.run(key,'ui:ClubApp',()=>run(async()=>{
          if(action.type==='edit')editScroll.current=window.scrollY;
          const timeline=activeRef.current??active;
          if(action.type==='level'){setProgress({label:'Preparing competition settings'});action=await prepareLevel(timeline,action,db);}
          if(timeline.combinedStart)return shared({kind:'change',id:timeline.id,revision:timeline.revision,action});
          // Fetch and validate the immutable opening packs on the caller, then
          // build the new edition in the same worker used for later projections.
          // Keep the preview save untouched until the completed result commits.
          if(action.type==='begin'){
            setProgress({label:'Loading linked competitions and rosters'});
            const prepared=await prepareSimulation(timeline,db,true);
            const next=await project(prepared.timeline,{type:'begin',reserve:prepared.reserve,realRosters:prepared.realRosters});
            setProgress({label:"Saving timeline"});
            return commit(next);
          }
          const next=timeline.snapshot.simulation && action.type!=='level' && action.type!=='manage'?await project(timeline,action):
            change(timeline,action);
          if(timeline.snapshot.simulation&&matchAction(action))return next; // already committed in projection worker
          setProgress({label:"Saving timeline"});
          return commit(next);
        }));
      }}/>:
      <Selection db={db} saves={saves} busy={busy} open={id=>{clearEditResume(combined);setEditResume(undefined);return run(()=>combined?shared({kind:'open',id}):background({id}))}} combined={combined}
        backup={async(id)=>{try{
          const raw=await readClubBackup(id);
          const url=URL.createObjectURL(new Blob([JSON.stringify(raw)],{type:'application/json'}));
          const a=document.createElement('a');a.href=url;a.download='footballsim-club-backup-'+id+'.json';a.click();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        }catch(e){setError(e instanceof Error?e.message:'Could not download backup.')}}}
        launch={(name,start,settings,date,russiaAccess,experimental,enableCnl)=>run(async()=>{
          setProgress({label:'Loading competition data'});
          const packs=await db.load(start,settings);
          const seed=crypto.getRandomValues(new Uint32Array(1))[0];
          const initial=create(name,start,packs,settings,seed,currentEloPolicy,russiaAccess,undefined,experimental,true);
          if(!combined&&date===start)return commit(initial);
          setProgress({label:'Loading linked competitions and rosters'});
          const {timeline,reserve,realRosters}=await prepareSimulation(initial,db,true);
          if(!combined){
            const ready=await project(timeline,{type:'begin',reserve,realRosters,startDate:date,gapFillPolicy:date>start?'deterministic-v1':undefined});
            return commit(ready);
          }
          return shared({kind:'create',timeline,action:{type:'beginCombined',date,reserve,realRosters,enableCnl,gapFillPolicy:date>start?'deterministic-v1':undefined}});
        })}/>}
  </main></>;
}
