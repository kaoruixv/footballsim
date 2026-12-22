import {validateTimeline} from './validate';
import type {TimelineState,Tournament} from '../types';

export const LEGACY_KEY = 'chronicle_pitch_state_v6';
type Snapshot = {rev:number; saved:number; body:string; editions:string[]};
type Journal = {version:1; current:Snapshot; previous?:Snapshot};
export type Receipt = Pick<Snapshot,'rev'|'saved'> & {previous?:number};
const receipt = (j:Journal):Receipt => ({rev:j.current.rev,saved:j.current.saved,previous:j.previous?.rev});
const yieldFrame = () => new Promise<void>(resolve=>setTimeout(resolve,0));
const get = <T>(request:IDBRequest<T>) => new Promise<T>((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
});

function open() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('chronicle_pitch_timelines',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('records');
    req.onerror=()=>reject(req.error);
    let blocked=false;
    req.onblocked=()=>{blocked=true;reject(new Error('Close older tabs to unlock saves.'))};
    req.onsuccess=()=>{
      if(blocked) return req.result.close();
      req.result.onversionchange=()=>req.result.close();
      resolve(req.result);
    };
  });
}

export class Conflict extends Error {
  constructor(){super('Another tab saved a newer revision. Download this copy before reloading.')}
}

// Completed editions are immutable. Reuse only references still present in the
// current journal, never a stale key from a previously pruned revision.
export class TimelineStore {
  private keys=new WeakMap<Tournament,string>();
  private current=new Set<string>();
  async read(previous=false) {
    const db=await open();
    try {
      const records=db.transaction('records').objectStore('records');
      const journal=await get<Journal|undefined>(records.get('journal'));
      if(!journal) return;
      if(journal.version!==1) throw new Error('Unsupported save version.');
      const snap=previous?journal.previous:journal.current;
      if(!snap) throw new Error('No previous save.');
      const parts=await Promise.all(snap.editions.map(k=>get<string>(records.get(k))));
      const raw=()=>assemble(snap.body,parts.map(x=>x??'null'),snap.rev);
      const decode=async()=>{
        if(parts.some(x=>typeof x!=='string')) throw new Error('Missing tournament record.');
        const state=JSON.parse(snap.body) as TimelineState;
        state.tournaments=[];
        for(const [i,part] of parts.entries()){
          const t=JSON.parse(part);
          state.tournaments.push(t);
          if(t && typeof t==='object') this.keys.set(t,snap.editions[i]);
          if(part.length>500000) await yieldFrame();
        }
        this.current=new Set(journal.current.editions);
        return state;
      };
      return {raw,decode,receipt:receipt(journal),rev:snap.rev};
    } finally {db.close()}
  }

  async commit(state:TimelineState, expected:number):Promise<Receipt>{
    validateTimeline(state,t=>this.current.has(this.keys.get(t)??''));
    const additions=new Map<string,string>();
    const rev=expected+1;
    const editions:string[]=[];
    for(const [i,t] of state.tournaments.entries()){
      const key=this.keys.get(t);
      if(key && this.current.has(key)) editions.push(key);
      else {
        const id='cup/'+rev+'/'+i;
        const json=JSON.stringify(t);
        additions.set(id,json);
        editions.push(id);
        if(json.length>500000) await yieldFrame();
      }
    }
    const body=JSON.stringify({...state,tournaments:undefined});
    const db=await open();
    try {
      return await new Promise<Receipt>((resolve,reject)=>{
        const tx=db.transaction('records','readwrite',{durability:'strict'});
        const records=tx.objectStore('records');
        let next:Journal, failure:unknown;
        const abort=(error:unknown)=>{failure=error;tx.abort()};
        tx.onabort=()=>reject(failure ?? tx.error ?? new Error('Save interrupted.'));
        tx.oncomplete=()=>{
          this.current=new Set(editions);
          state.tournaments.forEach((t,i)=>this.keys.set(t,editions[i]));
          resolve(receipt(next));
        };
        // Keep compare, write, read-back and pruning in one transaction.
        const read=records.get('journal');
        read.onsuccess=()=>{
          try {
            const prior=read.result as Journal|undefined;
            if((prior && prior.version!==1) || (prior?.current.rev??0)!==expected) return abort(new Conflict());
            next={version:1,current:{rev,saved:Date.now(),body,editions},previous:prior?.current};
            const keep=new Set([...editions,...(prior?.current.editions??[])]);
            for(const key of prior?.previous?.editions??[]) if(!keep.has(key)) records.delete(key);
            for(const [key,json] of additions){
              records.add(json,key);
              const verify=records.get(key);
              verify.onsuccess=()=>{if(verify.result!==json) abort(new Error('Tournament verification failed.'))};
            }
            records.put(next,'journal');
            const verify=records.get('journal');
            verify.onsuccess=()=>{
              if(JSON.stringify(verify.result)!==JSON.stringify(next)) abort(new Error('Save verification failed.'));
            };
          } catch(error){abort(error)}
        };
      });
    } finally {db.close()}
  }
}

function assemble(body:string,editions:BlobPart[],revision:number){
  const parts:BlobPart[]=[body.slice(0,-1),',"backupVersion":7,"backupRevision":'+revision+',"tournaments":['];
  editions.forEach((data,i)=>{if(i) parts.push(',');parts.push(data)});
  return new Blob([...parts,']}'],{type:'application/json'});
}

// Encode one edition at a time. Avoid building a second full-size JSON string.
export async function backup(state:TimelineState,revision:number){
  const parts:Blob[]=[];
  for(const t of state.tournaments){
    parts.push(new Blob([JSON.stringify(t)]));
    await yieldFrame();
  }
  return assemble(JSON.stringify({...state,tournaments:undefined}),parts,revision);
}
