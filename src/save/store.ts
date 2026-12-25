import {parseArchivedEdition} from '../engine/archiveStats';
import {checkName,describe,originalId,readLibrary,type Library,type NationalSummary,type Origin,type Point} from './nationalLibrary';
import {prepareSave} from '../engine/timelineClient';
import type {TimelineState,Tournament} from '../types';

export const LEGACY_KEY = 'chronicle_pitch_state_v6';
type Snapshot = {rev:number; saved:number; body:string; editions:string[]};
type Journal = {version:1; current:Snapshot; previous?:Snapshot};
export type Receipt = Pick<Snapshot,'rev'|'saved'> & {previous?:number;summary?:NationalSummary};
// Compare the stored strings directly instead of escaping two generations of
// JSON twice inside the transaction. Check both revisions and ordered keys.
function sameJournal(actual:Journal|undefined,expected:Journal){
  function same(a?:Snapshot,b?:Snapshot){
    if(!a||!b) return a===b;
    return a.rev===b.rev && a.saved===b.saved && a.body===b.body &&
      Array.isArray(a.editions) && a.editions.length===b.editions.length &&
      b.editions.every((key,i)=>a.editions[i]===key);
  }
  return actual?.version===expected.version && same(actual.current,expected.current)
    && same(actual.previous,expected.previous);
}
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

const indexKey='national/index';
const journalKey=(id:string)=>id===originalId?'journal':'national/'+id+'/journal';
const pointKey=(id:string,point:string)=>'national/'+id+'/point/'+point;
const pinsKey=(id:string)=>'national/'+id+'/pins';
type Pins=Map<string,number>;

// Only await IDB requests inside the transaction. A thrown check, quota error
// or interrupted verification rolls back the index and all affected records.
async function write<T>(action:(records:IDBObjectStore,library:Library)=>Promise<T>){
  const db=await open();
  try{
    const tx=db.transaction('records','readwrite',{durability:'strict'});
    const records=tx.objectStore('records');
    const finished=new Promise<void>((resolve,reject)=>{
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error??new Error('Save interrupted.'));
    });
    // Observe aborts even if the first request rejects in a later task.
    void finished.catch(()=>{});
    try{
      const library=readLibrary(await get(records.get(indexKey)));
      const result=await action(records,library);
      records.put(library,indexKey);
      await finished;
      return result;
    }catch(error){
      try{tx.abort()}catch{/* Already aborted. */}
      const cause=await finished.catch(reason=>reason);
      if(error instanceof DOMException&&['AbortError','TransactionInactiveError','InvalidStateError'].includes(error.name))
        throw cause??new Error('Save interrupted.');
      throw error;
    }
  }finally{db.close()}
}

function checked(lib:Library,expected:NationalSummary){
  const row=lib.entries.find(x=>x.id===expected.id);
  if(!row||row.revision!==expected.revision||row.generation!==expected.generation) throw new Conflict();
  return row;
}

function pin(records:IDBObjectStore,row:NationalSummary,pins:Pins,snap:Snapshot,name:string){
  const point={id:crypto.randomUUID(),name,year:row.year,revision:snap.rev,saved:Date.now()};
  row.points.unshift(point);
  for(const key of snap.editions) pins.set(key,(pins.get(key)??0)+1);
  records.add(snap,pointKey(row.id,point.id));
  records.put(pins,pinsKey(row.id));
}

export async function library(){
  const db=await open();
  try{return readLibrary(await get(db.transaction('records').objectStore('records').get(indexKey)))}
  finally{db.close()}
}

export type LibraryAction =
  | {kind:'rename'|'mark';name:string}
  | {kind:'delete'|'activate'}
  | {kind:'forget';point:string};

export async function manage(expected:NationalSummary,action:LibraryAction){
  return write(async(records,lib)=>{
    const row=checked(lib,expected);
    const key=journalKey(row.id);
    const journal=await get<Journal>(records.get(key));
    if(journal?.version!==1||journal.current.rev!==row.revision) throw new Conflict();
    if(action.kind==='activate'){
      lib.active=row.id;
      return lib;
    }
    row.generation++;
    if(action.kind==='rename'){
      row.name=checkName(action.name,lib.entries.filter(e=>e!==row));
      return lib;
    }
    const pins: Pins=await get(records.get(pinsKey(row.id)))??new Map();
    const live=new Set([...journal.current.editions,...journal.previous?.editions??[]]);
    if(action.kind==='delete'){
      if(lib.active===row.id) throw new Error('Switch to another timeline before deleting this one.');
      for(const k of new Set([...live,...pins.keys()])) records.delete(k);
      for(const p of row.points) records.delete(pointKey(row.id,p.id));
      records.delete(pinsKey(row.id));
      records.delete(key);
      lib.entries=lib.entries.filter(e=>e!==row);
    }else if(action.kind==='mark'){
      pin(records,row,pins,journal.current,checkName(action.name,row.points));
    }else if(action.kind==='forget'){
      const point=row.points.find(p=>p.id===action.point);
      if(!point) throw new Conflict();
      const k=pointKey(row.id,point.id);
      const snap=await get<Snapshot>(records.get(k));
      if(snap?.rev!==point.revision) throw new Conflict();
      for(const part of snap.editions){
        const count=pins.get(part);
        if(!count) throw new Error('Missing checkpoint reference.');
        if(count===1){
          pins.delete(part);
          if(!live.has(part)) records.delete(part);
        }else pins.set(part,count-1);
      }
      row.points=row.points.filter(p=>p!==point);
      records.delete(k);
      records.put(pins,pinsKey(row.id));
    }
    return lib;
  });
}

// Each store is bound to one immutable ID. The original key stays readable
// by the Stage 4B loader. No archive key or object is shared between branches.
export class TimelineStore {
  private keys=new WeakMap<Tournament,string>();
  private current=new Set<string>();
  constructor(readonly id=originalId){}

  async read(previous=false,point?:Point) {
    const db=await open();
    try {
      const records=db.transaction('records').objectStore('records');
      const journal=await get<Journal|undefined>(records.get(journalKey(this.id)));
      if(!journal) return;
      if(journal.version!==1) throw new Error('Unsupported save version.');
      const snap=point?await get<Snapshot>(records.get(pointKey(this.id,point.id))):previous?journal.previous:journal.current;
      if(!snap||point&&snap.rev!==point.revision) throw new Error('This saved revision is no longer available.');
      const parts=await Promise.all(snap.editions.map(k=>get<string>(records.get(k))));
      const raw=()=>assemble(snap.body,parts.map(x=>x??'null'),snap.rev);
      const decode=async()=>{
        if(parts.some(x=>typeof x!=='string')) throw new Error('Missing tournament record.');
        const state=JSON.parse(snap.body) as TimelineState;
        state.tournaments=[];
        for(const [i,part] of parts.entries()){
          const t=parseArchivedEdition(part);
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

  // Index a validated 4B journal without changing the save or its backup.
  async register(state:TimelineState,rev:number){
    return write(async(records,lib)=>{
      const journal=await get<Journal>(records.get(journalKey(this.id)));
      if(journal?.current.rev!==rev) throw new Conflict();
      const existing=lib.entries.find(e=>e.id===this.id);
      if(existing){
        if(existing.revision!==rev) throw new Conflict();
        return existing;
      }
      if(lib.entries.length||this.id!==originalId) throw new Conflict();
      const row=describe(state,this.id,rev,journal.current.saved);
      lib.entries.push(row);
      pin(records,row,new Map(),journal.current,'First saved position');
      return row;
    });
  }

  async commit(state:TimelineState,expected:number,origin?:Origin):Promise<Receipt>{
    const keys=state.tournaments.map(t=>{
      const key=this.keys.get(t);
      return key && this.current.has(key) ? key : null;
    });
    const {body,additions}=await prepareSave(state,keys);
    const rev=expected+1;
    const editions=keys.map((key,i)=>key??'cup/'+(this.id===originalId?'':this.id+'/')+rev+'/'+i);
    const result=await write(async(records,lib)=>{
      const key=journalKey(this.id);
      const prior=await get<Journal|undefined>(records.get(key));
      const row=lib.entries.find(e=>e.id===this.id);
      if(prior&&prior.version!==1||(prior?.current.rev??0)!==expected||(row?.revision??0)!==expected)
        throw new Conflict();
      if(origin){
        if(row||expected||this.id===originalId) throw new Conflict();
        checkName(origin.name,lib.entries);
        if(origin.source){
          const source=checked(lib,origin.source);
          if(origin.point&&!source.points.some(p=>p.id===origin.point!.id&&p.revision===origin.point!.revision)) throw new Conflict();
        }
      }else if(!row&&(lib.entries.length||this.id!==originalId)) throw new Conflict();
      const saved=Date.now();
      const next:Journal={version:1,current:{rev,saved,body,editions},previous:prior?.current};
      const summary=describe(state,this.id,rev,saved,origin);
      if(row){
        summary.name=row.name;
        summary.parent=row.parent;
        summary.generation=row.generation;
        summary.points=row.points;
      }else lib.active=this.id;
      const pins:Pins=await get(records.get(pinsKey(this.id)))??new Map();
      if(!row||row.year!==summary.year){
        pin(records,summary,pins,next.current,row?'Year '+summary.year+' · r'+rev:'Starting position');
      }
      lib.entries=lib.entries.filter(e=>e!==row).concat(summary);
      const keep=new Set([...editions,...prior?.current.editions??[]]);
      for(const k of prior?.previous?.editions??[]) if(!keep.has(k)&&!pins.has(k)) records.delete(k);
      for(const [i,json] of additions){
        const k=editions[i];
        records.add(json,k);
        if(await get(records.get(k))!==json) throw new Error('Tournament verification failed.');
      }
      records.put(next,key);
      if(!sameJournal(await get<Journal>(records.get(key)),next)) throw new Error('Save verification failed.');
      return {...receipt(next),summary};
    });
    this.current=new Set(editions);
    state.tournaments.forEach((t,i)=>this.keys.set(t,editions[i]));
    return result;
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
