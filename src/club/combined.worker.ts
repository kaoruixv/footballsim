import {sessionAction,fixtureUpdate} from './fixtureSession';
import {extractReports} from '../engine/archiveStats';
import {calendarView} from './calendarView';
import {validateTimeline} from '../save/validate';
import {changeCombined, changeNational, type CombinedAction} from './combinedSaves';
import {branchFromRead,commit,resume,type Timeline} from './saves';

export type CombinedJob =
  | {kind:'create';timeline:Timeline;action:Extract<CombinedAction,{type:'beginCombined'}>}
  | {kind:'workshop';id:string;revision:number}
  | {kind:'nationalChange';id:string;revision:number;world:import('../types').TimelineState}
  | {kind:'nationalAdvance';id:string;revision:number;through:string}
  | {kind:'open';id:string}
  | {kind:'change';id:string;revision:number;action:Exclude<CombinedAction,{type:'beginCombined'}>}
  | {kind:'fork';id:string;revision:number;name:string;destination:string};

async function save(timeline:Timeline) {
  self.postMessage({saving:true});
  const result=await commit(timeline);
  self.postMessage({committed:true});
  return result;
}

async function execute(job:CombinedJob) {
  if(job.kind==='create')return save(changeCombined(job.timeline,job.action));
  // Read the authoritative input here instead of cloning the UI's entire save.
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
  if(job.kind==='nationalChange')return save(changeNational(source,job.world));
  if(job.kind==='nationalAdvance')return save(changeCombined(source,{type:'advance',through:job.through}));
  return save(changeCombined(source,job.action));
}

let previous:Timeline|undefined;
self.onmessage=async({data}:MessageEvent<CombinedJob>)=>{
  try {
    // Reuse only the last validated/committed revision for club play and
    // calendar advances. commit still checks the authoritative revision atomically.
    const base=previous;
    previous=undefined;
    let timeline:Timeline;
    if(base&&data.kind==='change'&&sessionAction(data.action)&&base.id===data.id&&base.revision===data.revision){
      timeline=await save(changeCombined(base,data.action));
      const update=fixtureUpdate(base,timeline);
      if(update){previous=timeline;self.postMessage({update});return;}
    }else timeline=await execute(data);
    // Each message decodes in its own browser task. Full national transfers
    // detach reports and cannot be reused as a later projection base.
    const state=timeline.snapshot.simulation!.state;
    const national=timeline.national!;
    const competitionCount=national.world.tournaments.length+(national.world.ongoingTournaments?.length??0);
    if(data.kind==='workshop'||data.kind==='nationalChange'||data.kind==='nationalAdvance'){
      const world=national.world;
      const {tournaments,ongoingTournaments}=world;
      world.tournaments=[];
      if(ongoingTournaments)world.ongoingTournaments=[];
      self.postMessage({national});
      for(const tournament of tournaments){
        const reports=extractReports(tournament);
        self.postMessage({tournament,reports});
      }
      for(const ongoing of ongoingTournaments??[])self.postMessage({ongoing});
    }else{
      previous=timeline;
      const {names,editions}=calendarView(national);
      self.postMessage({names});
      for(const competition of editions)self.postMessage({competition});
    }
    const {national:_,snapshot,...summary}=timeline;
    const editions=state.editions;
    const view={...summary,snapshot:{...snapshot,simulation:{...snapshot.simulation!,state:{...state,editions:[]}}}};
    for(let i=0;i<editions.length;i+=20)
      self.postMessage({editions:editions.slice(i,i+20)});
    self.postMessage({timeline:view,competitionCount:competitionCount+(data.kind!=='workshop'&&data.kind!=='nationalChange'&&data.kind!=='nationalAdvance'&&national.world.activeTournament?1:0),editionCount:editions.length});
  } catch(error) {
    self.postMessage({error:error instanceof Error?error.message:'Shared calendar simulation failed.'});
  }
};
