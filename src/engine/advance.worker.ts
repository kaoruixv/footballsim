import {parseArchivedEdition} from './archiveStats';
import {encodeTimeline} from './timelineTasks';
import type {TimelineState} from '../types';
import {advanceSeason} from './calendarAdvance';

let timeline:TimelineState;
// This worker owns its random stream. Restarting an uncommitted season
// consumes the same sequence without changing the interactive simulator.
export type SeasonRequest={initial:TimelineState}|{edition:Uint8Array}|{advance:true};
export type SeasonReply={progress:{activity:string;played:number}}|{error:string}|
  {body:Omit<TimelineState,'tournaments'>;save:{body:string;additions:Map<number,Uint8Array>}};
export function handleSeason(data:SeasonRequest){
  try {
    if('initial' in data){
      timeline=data.initial;
      return;
    }
    if('edition' in data){
      const text=new TextDecoder('utf-8',{fatal:true}).decode(data.edition);
      timeline.tournaments.push(parseArchivedEdition(text));
      return;
    }
    const before=timeline.tournaments.length;
    let lastUpdate=0;
    timeline=advanceSeason(timeline,(activity,played)=>{
      const now=performance.now();
      if(played && now-lastUpdate<150) return;
      lastUpdate=now;
      self.postMessage({progress:{activity,played}} satisfies SeasonReply);
    });
    const {tournaments,...body}=timeline;
    // Every earlier season has already committed. Validate new editions in
    // this worker and serialize once for both the UI and the journal.
    const save=encodeTimeline(timeline,tournaments.map((_,i)=>i<before?'known':null));
    // Transfer ownership of the UTF-8 bytes. Cloning the whole season as
    // UTF-16 strings leaves both heaps holding multi-megabyte copies.
    const encoder=new TextEncoder();
    const additions=new Map<number,Uint8Array>();
    for(const [index,part] of save.additions){
      additions.set(index,encoder.encode(part));
      save.additions.delete(index);
    }
    self.postMessage({body,save:{body:save.body,additions}} satisfies SeasonReply,
      {transfer:Array.from(additions.values(),bytes=>bytes.buffer)});
  }catch(e){self.postMessage({error:String(e)} satisfies SeasonReply)}
};
