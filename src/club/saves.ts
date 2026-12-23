import {starts, catalogueForDate, lastCombinedDate, matchId, seasonId, type Club, type Command, type Level, type Pack, type Settings, type Start} from './contract';
import {begin, editPreview, engine, requiredBackground, type Snapshot} from './bridge';
import {type ClubDatabase, check, databaseVersion, validDate, validScore, validatePack} from './database';
import type {CombinedNational} from '../engine/combinedNational';

export type Summary = {
  id:string; name:string; start:Start; date:string; seed:number; revision:number;
  parent?:{id:string; revision:number}; settings:Settings; saved:number;
  combinedStart?:string;
};
export type Timeline = Summary & {kind:'club'; schema:1; database:string; snapshot:Snapshot; national?:CombinedNational};

export function create(name:string, start:Start, packs:Pack[], settings:Settings, seed:number):Timeline {
  const timeline:Timeline = {id:crypto.randomUUID(), kind:'club', schema:1, database:databaseVersion,
    name:name.trim(), start, date:start, revision:0, saved:0, seed,
    settings:{...settings}, snapshot:{packs,edits:{}}};
  validate(timeline);
  return timeline;
}

export function branch(source:Timeline, name:string):Timeline {
  check(name.trim() && name.trim().length<=64,'Enter a branch name of up to 64 characters.');
  return {...structuredClone(source), id:crypto.randomUUID(), name:name.trim(), saved:0, revision:0,
    parent:{id:source.id,revision:source.revision}};
}

export function validate(t:Timeline) {
  check(t.kind==='club' && t.schema===1 && (t.database===databaseVersion || t.database==='c0-5' || t.database==='c0-6' || t.database==='c0-4' || t.database==='c0-3' || t.database==='c0-2') && starts.includes(t.start),
    'Unsupported club save or database version.');
  check(t.id && t.name.trim() && t.name.length<=64 && Number.isInteger(t.seed) && t.seed>=0 && t.seed<=0xffffffff
    && Number.isSafeInteger(t.revision) && t.revision>=0 && validDate(t.date) && t.date>=t.start);
  const {packs,edits,simulation} = t.snapshot;
  if(t.combinedStart!==undefined){
    check(validDate(t.combinedStart) && t.combinedStart>=t.start && t.combinedStart<=t.date &&
      catalogueForDate(t.combinedStart)===t.start && t.date<=lastCombinedDate && simulation && t.national,
      'Invalid shared timeline date.');
    const year=Number(t.date.slice(0,4));
    check(t.national.calendarYear===year && t.national.world?.currentYear===year,'National calendar is out of sync.');
  } else check(!t.national,'Unexpected national calendar.');
  const keys = new Set(Object.keys(t.settings));
  check(keys.size && keys.size===packs.length);
  const editable = new Set<string>();
  for (const p of packs) {
    check(keys.delete(p.competition) && ['background','detailed'].includes(t.settings[p.competition]));
    validatePack(p,t.start,p.competition);
    for (const r of p.results) if (r.counts) editable.add(matchId(seasonId(p.competition,p.season),r.id));
  }
  for (const [id,score] of Object.entries(edits)) check(editable.has(id) && validScore(score));
  if (simulation) {
    check(!Object.keys(edits).length,'Unexpected preview edits after simulation began.');
    check(simulation.state.version===simulation.version,'This timeline needs its matching club engine.');
    engine.validate(simulation.state,t.start,t.settings);
    const input=simulation.state;
    check(input.seed===t.seed && (input.packs===packs || JSON.stringify(input.packs)===JSON.stringify(packs)),'Mismatched simulation origin.');
    check(t.date===engine.date(simulation.state));
  } else check(t.date===t.start);
}

// Load only at the original start and leave the preview intact on error.
// Simulations never depend on database files after this transaction.
export async function prepareSimulation(t:Timeline, db:Pick<ClubDatabase,'load'|'reserve'>) {
  check(!t.snapshot.simulation,'Simulation already started.');
  const missing=requiredBackground(t.settings,t.start);
  const settings={...t.settings,...missing};
  const [extra,reserve]=await Promise.all([
    Object.keys(missing).length ? db.load(t.start,missing,t.database) : [],
    db.reserve(t.start,settings,t.database)
  ]);
  const packs=[...t.snapshot.packs,...extra];
  return {timeline:{...t,settings,snapshot:{...t.snapshot,packs}},reserve};
}

export async function startSimulation(t:Timeline, db:Pick<ClubDatabase,'load'|'reserve'>):Promise<Timeline> {
  const {timeline,reserve}=await prepareSimulation(t,db);
  return change(timeline,{type:'begin',reserve});
}

export function change(t:Timeline, action:Command | {type:'begin';reserve?:Club[]} | {type:'level';competition:string;level:Level}):Timeline {
  let {snapshot,settings,date}=t;
  if ('competition' in action) check(Object.hasOwn(settings,action.competition));
  if (action.type==='level') {
    check(action.level==='background'||action.level==='detailed','Unknown simulation level.');
    settings={...settings,[action.competition]:action.level};
  } else if (action.type==='begin') {
    snapshot=begin(snapshot,t.seed,settings,action.reserve);
  } else if (snapshot.simulation) {
    check(snapshot.simulation.state.version===snapshot.simulation.version);
    const state=engine.apply(snapshot.simulation.state,action,settings);
    snapshot={...snapshot,simulation:{version:state.version,state}};
    date=engine.date(state);
  } else {
    check(action.type==='edit','Start the competition engine first.');
    const pack=snapshot.packs.find(p=>p.competition===action.competition)!;
    snapshot=editPreview(snapshot,pack,action.match,action.score);
  }
  return {...t,date,settings,snapshot};
}

// Keep the picker cheap even for a long history. Both stores commit atomically.
// A stale tab must never overwrite a later save or silently re-create a timeline.
function open() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('chronicle_pitch_clubs',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('list',{keyPath:'id'});
      req.result.createObjectStore('timelines',{keyPath:'id'});
    };
    let blocked=false;
    req.onblocked=()=>{blocked=true;reject(new Error('Close older tabs to unlock club saves.'))};
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{if(blocked)return req.result.close();req.result.onversionchange=()=>req.result.close();resolve(req.result)};
  });
}
async function read<T>(store:string, query:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await open();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const req=query(db.transaction(store).objectStore(store));
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  } finally {db.close()}
}
export async function list() {
  return (await read<Summary[]>('list',s=>s.getAll())).sort((a,b)=>b.saved-a.saved);
}
export async function resume(id:string) {
  const t=await read<Timeline>('timelines',s=>s.get(id));
  check(t,'Club save unavailable. Reopen the timeline list.');
  validate(t);
  return t;
}
export async function commit(t:Timeline) {
  const db=await open();
  try {
    return await new Promise<Timeline>((resolve,reject)=>{
      const tx=db.transaction(['list','timelines'],'readwrite',{durability:'strict'});
      const index=tx.objectStore('list');
      const next={...t,revision:t.revision+1,saved:Date.now()};
      const {kind,schema,database,snapshot,national,...summary}=next;
      const req=index.get(t.id);
      tx.oncomplete=()=>resolve(next);
      let failure:unknown;
      tx.onabort=()=>{
        const cause=failure??tx.error;
        if (cause instanceof DOMException && cause.name==='QuotaExceededError') {
          reject(new Error('Club save storage is full. The last saved revision is still available.'));
        } else reject(cause??new Error('The club save was interrupted. Retry the action.'));
      };
      req.onsuccess=()=>{
        try {
          if ((req.result?.revision??0)!==t.revision || (req.result && t.revision===0)) {
            throw new Error('This save changed in another tab. Reopen it from Club timelines.');
          }
          index.put(summary);
          tx.objectStore('timelines').put(next);
        } catch(error) {
          failure=error;
          tx.abort();
        }
      };
    });
  } finally {db.close()}
}
