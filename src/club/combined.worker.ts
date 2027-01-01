import {getAllTournamentMatches} from '../engine/simulator';
import {restoreNationalArchive} from './nationalUpdate';
import {progressReporter,type ReportProgress} from './timelineProgress';
import {sessionAction,fixtureUpdate,matchAction} from './fixtureSession';
import {canonicalActionKey} from './singleFlight';
import {recordDedupTransaction,nextRequestId} from '../engine/club/replayTelemetry';
import {extractReports} from '../engine/archiveStats';
import {calendarView,sameCalendarSource} from './calendarView';
import {combinedTransfer,shareMatchEditions} from './combinedTransfer';
import {validateTimeline} from '../save/validate';
import {changeCombined, changeNational, type CombinedAction} from './combinedSaves';
import {branchFromRead,commit,resume,type Timeline} from './saves';

export type CombinedJob =
  | {kind:'create';timeline:Timeline;action:Extract<CombinedAction,{type:'beginCombined'}>}
  | {kind:'workshop';id:string;revision:number}
  | {kind:'nationalChange';id:string;revision:number;world:import('../types').TimelineState;ackOnly?:true;archivePrefix?:number}
  | {kind:'nationalAdvance';id:string;revision:number;through:string}
  | {kind:'open';id:string}
  | {kind:'change';id:string;revision:number;action:Exclude<CombinedAction,{type:'beginCombined'}>;reuseOrigin?:true;reuseCalendar?:true}
  | {kind:'fork';id:string;revision:number;name:string;destination:string};

async function save(timeline:Timeline) {
  self.postMessage({saving:true});
  const result=await commit(timeline);
  self.postMessage({committed:true});
  return result;
}

async function execute(job:CombinedJob,report:ReportProgress) {
  if(job.kind==='create')return save(changeCombined(job.timeline,job.action,report));
  // Read the authoritative input here instead of cloning the UI's entire save.
  report({label:"Reading and validating save"});
  const source=await resume(job.id);
  if(!source.national)throw new Error('Shared calendar unavailable.');
  if(job.kind!=='open'&&source.revision!==job.revision)
    throw new Error('This save changed in another tab. Reopen it from Club timelines.');
  validateTimeline(source.national.world);
  if(job.kind==='open'||job.kind==='workshop')return source;
  // commit also checks the destination revision inside the write transaction.
  if(job.kind==='fork'){
    if(!job.destination||job.destination===source.id)throw new Error('Invalid branch destination.');
    return save(branchFromRead(source,job.name,job.destination));
  }
  report({label:job.kind==='nationalChange'?'Validating national results':'Simulating fixtures'});
  if(job.kind==='nationalChange')return save(changeNational(source,job.world));
  if(job.kind==='nationalAdvance')return save(changeCombined(source,{type:'advance',through:job.through},report));
  return save(changeCombined(source,job.action,report));
}

let previous:Timeline|undefined;
let lastActionKey:string|undefined;
self.onmessage=async({data}:MessageEvent<CombinedJob>)=>{
  const report=progressReporter(progress=>self.postMessage({progress}));
  try {
    // Reuse only the last validated/committed revision for club play and
    // calendar advances. commit still checks the authoritative revision atomically.
    const base=previous;
    previous=undefined;
    let timeline:Timeline;
    if(data.kind==='nationalChange'&&data.ackOnly){
      if(base&&base.id===data.id&&base.revision===data.revision){
        report({label:'Validating national results'});
        const world=restoreNationalArchive(base,data.world,data.archivePrefix??0);
        timeline=await save(changeNational(base,world));
      }else {
        // A retained worker can lose its cached world independently of the
        // client session. Recover the omitted prefix from the exact saved
        // revision, not from a newer revision or by re-running the command.
        report({label:'Reading and validating save'});
        const source=await resume(data.id);
        if(!source.national)throw new Error('Shared calendar unavailable.');
        if(source.revision!==data.revision)
          throw new Error('This save changed in another tab. Reopen it from Club timelines.');
        validateTimeline(source.national.world);
        report({label:'Validating national results'});
        const world=restoreNationalArchive(source,data.world,data.archivePrefix??0);
        timeline=await save(changeNational(source,world));
      }
      // The exact submitted world was validated and atomically persisted.
      // The caller already holds it and the unchanged club state.
      previous=timeline;
      const {id,revision,saved}=timeline;
      self.postMessage({nationalSaved:{id,revision,saved}});
      return;
    }
    const reqKey=data.kind==='change'?data.id+':'+data.revision+':'+canonicalActionKey(data.action as unknown as Record<string,unknown>):undefined;
    if(data.kind==='change'&&reqKey&&lastActionKey===reqKey&&base&&base.id===data.id&&base.revision===data.revision+1){
      recordDedupTransaction('worker:combined',nextRequestId('dedup'));
      previous=base;
      self.postMessage({timeline:base});
      return;
    }
    if(base&&data.kind==='nationalAdvance'&&base.id===data.id&&base.revision===data.revision){
      report({label:'Simulating fixtures'});
      timeline=await save(changeCombined(base,{type:'advance',through:data.through},report));
    }else if(base&&data.kind==='change'&&(sessionAction(data.action)||data.action.type==='nationalFixture')&&base.id===data.id&&base.revision===data.revision){
      report({label:"Simulating fixtures"});
      const next=changeCombined(base,data.action,report);
      timeline=await save(matchAction(data.action)?shareMatchEditions(base,next):next);
      const update=fixtureUpdate(base,timeline);
      if(update){previous=timeline;lastActionKey=reqKey;self.postMessage({update});return;}
    }else timeline=await execute(data,report);
    // Each message decodes in its own browser task. Keep the exact validated
    // base intact for following national or club commands.
    report({label:"Transferring results"});
    const state=timeline.snapshot.simulation!.state;
    const {view,editions,reuse}=combinedTransfer(timeline,data.kind==='change'&&data.reuseOrigin?base:undefined);
    const national=timeline.national!;
    const competitionCount=national.world.tournaments.length+(national.world.ongoingTournaments?.length??0);
    const full=data.kind==='workshop'||data.kind==='nationalChange'||data.kind==='nationalAdvance';
    const reuseCalendar=!!(reuse&&data.kind==='change'&&data.reuseCalendar&&base?.national&&sameCalendarSource(base.national,national));
    const total=(reuseCalendar?0:competitionCount+(!full&&national.world.activeTournament?1:0))+Math.ceil(editions.length/20);
    let completed=0;
    const transferred=()=>report({label:'Transferring results',completed:++completed,total,unit:'batches'});
    if(full){
      const world=national.world;
      const {tournaments,ongoingTournaments}=world;
      self.postMessage({national:{...national,world:{...world,tournaments:[],...ongoingTournaments?{ongoingTournaments:[]}:{}}}});
      for(const tournament of tournaments){
        // Packing temporarily detaches the stats. Restore the original
        // references after the synchronous structured clone, not a new report.
        const stats=getAllTournamentMatches(tournament).map(match=>[match,match.stats] as const);
        try{const reports=extractReports(tournament);self.postMessage({tournament,reports});}
        finally{for(const [match,original] of stats)if(match.stats!==original)match.stats=original;}
        transferred();
      }
      for(const ongoing of ongoingTournaments??[]){self.postMessage({ongoing});transferred();}
    }else if(!reuseCalendar){
      const {names,nationFlags,editions}=calendarView(national);
      self.postMessage({names,nationFlags});
      for(const competition of editions){self.postMessage({competition});transferred();}
    }
    for(let i=0;i<editions.length;i+=20){
      self.postMessage({editions:editions.slice(i,i+20)});transferred();
    }
    previous=timeline;
    lastActionKey=reqKey;
    self.postMessage({timeline:view,competitionCount:competitionCount+(data.kind!=='workshop'&&data.kind!=='nationalChange'&&data.kind!=='nationalAdvance'&&national.world.activeTournament?1:0),editionCount:state.editions.length,...reuse?{reuse}:{},...reuseCalendar?{reuseCalendar:true}:{} });
  } catch(error) {
    self.postMessage({error:error instanceof Error?error.message:'Shared calendar simulation failed.'});
  }
};
