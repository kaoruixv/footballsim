import {restoreCombinedTransfer} from './combinedTransfer';
import {applyNationalReceipt,nationalArchiveRequest} from './nationalUpdate';
import type {ReportProgress} from './timelineProgress';
import {applyFixtureUpdate,sessionAction,type FixtureSession} from './fixtureSession';
import {restoreReports} from '../engine/archiveStats';
import type {CombinedJob} from './combined.worker';
import {calendarView,type CalendarView,type ClubView} from './calendarView';
import {list,resume,type Timeline} from './saves';
import {validateTimeline} from '../save/validate';

class LostReply extends Error {}

// Keep each incomplete reply private. A terminated worker can disappear
// without emitting an error, even after its strict transaction completes.
function request(job:CombinedJob,signal:AbortSignal,stop?:AbortSignal,session?:FixtureSession,base?:ClubView,report?:ReportProgress){
  const ack=job.kind==='nationalChange'&&!!base?.national&&base.id===job.id&&base.revision===job.revision;
  const full=job.kind==='workshop'||job.kind==='nationalChange'||job.kind==='nationalAdvance';
  return new Promise<ClubView>((resolve,reject)=>{
    signal.throwIfAborted();
    let worker:Worker;
    const reusable=ack||job.kind==='nationalAdvance'&&base?.id===job.id&&base.revision===job.revision||job.kind==='change'&&(sessionAction(job.action)||job.action.type==='nationalFixture');
    const warm=session?.take(reusable?base:undefined);
    try{worker=warm??new Worker(new URL('./combined.worker.ts',import.meta.url),{type:'module'});}catch{reject(new LostReply('Shared worker could not start.'));return;}
    let timer:number;
    let committed=false;
    let national:Timeline['national'];
    let calendar:CalendarView|undefined;
    const editions:NonNullable<Timeline['snapshot']['simulation']>['state']['editions']=[];
    function close(result?:ClubView){
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      stop?.removeEventListener('abort',lost);
      if(session&&result)session.keep(worker,result);
      else worker.terminate();
    }
    function cancel(){
      close();
      reject(new Error('Club simulation was closed.'));
    }
    function lost(){
      close();
      reject(new LostReply('Calendar communication stopped. Reopen the timeline from Club timelines.'));
    }
    function watch(ms:number){
      clearTimeout(timer);
      timer=window.setTimeout(lost,ms);
    }
    signal.addEventListener('abort',cancel);
    stop?.addEventListener('abort',lost);
    // Allow long synchronous simulations. Once storage or streaming starts,
    // measure silence between replies, never total transfer duration.
    watch(180000);
    worker.onerror=lost;
    worker.onmessageerror=lost;
    worker.onmessage=({data})=>{
      if(data.progress){report?.(data.progress);watch(committed?4000:180000);return}
      if(data.saving){report?.({label:"Saving timeline"});watch(30000);return}
      if(data.committed)committed=true;
      watch(4000);
      if(data.error){
        if(committed)return lost();
        close();
        reject(new Error(data.error));
      }else if(data.nationalSaved){
        if(!ack||!base?.national||job.kind!=='nationalChange'||!committed)return lost();
        try{const result=applyNationalReceipt(base,job.world,data.nationalSaved);close(result);resolve(result);}catch{lost()}
      }else if(data.update){
        if(!base||!warm||!committed)return lost();
        try{
          const result=applyFixtureUpdate(base,data.update);
          close(result);
          resolve(result);
        }catch{lost();}
      }else if(data.names){
        if(calendar||full)return lost();
        calendar={names:data.names,nationFlags:data.nationFlags??{},editions:[]};
      }else if(data.competition){
        if(!calendar)return lost();
        calendar.editions.push(data.competition);
      }else if(data.national){
        if(national||!full||!Array.isArray(data.national.world?.tournaments))return lost();
        national=data.national;
      }else if(data.tournament){
        if(!national)return lost();
        try{restoreReports(data.reports)}
        catch{return lost()}
        national.world.tournaments.push(data.tournament);
      }else if(data.ongoing){
        if(!national?.world.ongoingTournaments)return lost();
        national.world.ongoingTournaments.push(data.ongoing);
      }else if(data.editions)editions.push(...data.editions);
      else if(data.timeline){
        const result:ClubView=data.timeline;
        if(data.reuseCalendar){
          if(calendar||full||!warm||!committed||!base?.calendar||!data.reuse)return lost();
          calendar=base.calendar;
        }
        const count=national?national.world.tournaments.length+(national.world.ongoingTournaments?.length??0)
          :calendar?.editions.length;
        if(!result.snapshot?.simulation||count===undefined||count!==data.competitionCount||data.reuse&&(!warm||!committed||job.kind!=='change'))return lost();
        try{restoreCombinedTransfer(result,editions,data.editionCount,data.reuse,data.reuse?base:undefined)}catch{return lost()}
        if(national)result.national=national;
        if(calendar)result.calendar=calendar;
        close(result);
        resolve(result);
      }
    };
    try{
      if(ack&&job.kind==='nationalChange'){
        const payload=warm?nationalArchiveRequest(base.national!.world,job.world):{world:job.world};
        worker.postMessage({...job,...payload,ackOnly:true});
      }else worker.postMessage(warm&&job.kind==='change'?{...job,reuseOrigin:true,...base?.calendar?{reuseCalendar:true}:{}}:job);
    }
    catch{lost()}
  });
}

export async function combinedRequest(job:CombinedJob,signal:AbortSignal,stop:AbortSignal,session:FixtureSession,base?:ClubView,report?:ReportProgress){
  try{return await request(job,signal,stop,session,base,report)}
  catch(error){
    if(!(error instanceof LostReply))throw error;
    signal.throwIfAborted();
    report?.({label:"Checking saved revision"});
    if(job.kind==='open'||job.kind==='workshop'){
      // A read-only recovery can never repeat a match or overwrite storage.
      const source=await resume(job.id);
      signal.throwIfAborted();
      if(!source.national||job.kind==='workshop'&&source.revision!==job.revision)throw new Error('Shared save changed. Reopen it from the timeline list.');
      validateTimeline(source.national.world);
      if(job.kind==='workshop')return source;
      const {national,...view}=source;
      return {...view,calendar:calendarView(national)};
    }
    // Never replay a mutation on an ambiguous outcome. Use the same ID even
    // for a fork, and read the index after the interrupted transaction settles.
    const id=job.kind==='create'?job.timeline.id:job.kind==='fork'?job.destination:job.id;
    const previous=job.kind==='change'||job.kind==='nationalChange'||job.kind==='nationalAdvance'?job.revision:0;
    const saved=(await list()).find(row=>row.id===id);
    if(!saved||saved.revision<=previous)
      throw new Error('The calendar update was interrupted. No new revision was found. Retry the action.');
    return request(job.kind==='nationalChange'||job.kind==='nationalAdvance'?{kind:'workshop',id,revision:saved.revision}:{kind:'open',id},signal,undefined,undefined,undefined,report);
  }
}
