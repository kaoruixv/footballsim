import {starts, matchId, seasonId, type Club, type Command, type Level, type Pack, type Settings, type Start} from './contract';
import {begin, editPreview, engine, type Snapshot} from './bridge';
import {check, databaseVersion, validDate, validScore, validatePack} from './database';

export type Summary = {
  id:string; name:string; start:Start; date:string; seed:number; revision:number;
  parent?:{id:string; revision:number}; settings:Settings; saved:number;
};
export type Timeline = Summary & {kind:'club'; schema:1; database:string; snapshot:Snapshot};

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
  check(t.kind==='club' && t.schema===1 && t.database===databaseVersion && starts.includes(t.start),
    'Unsupported club save or database version.');
  check(t.id && t.name.trim() && t.name.length<=64 && Number.isInteger(t.seed) && t.seed>=0 && t.seed<=0xffffffff
    && Number.isSafeInteger(t.revision) && t.revision>=0 && validDate(t.date) && t.date>=t.start);
  const {packs,edits,simulation} = t.snapshot;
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
    check(engine && engine.version===simulation.version,'This timeline needs its matching club engine.');
    engine.validate(simulation.state,t.start,t.settings);
    const input=simulation.state as {seed:number; packs:Pack[]};
    check(input.seed===t.seed && (input.packs===packs || JSON.stringify(input.packs)===JSON.stringify(packs)),'Mismatched simulation origin.');
    check(t.date===engine.date(simulation.state));
  } else check(t.date===t.start);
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
    check(engine && engine.version===snapshot.simulation.version);
    const state=engine.apply(snapshot.simulation.state,action,settings);
    snapshot={...snapshot,simulation:{version:engine.version,state}};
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
      const tx=db.transaction(['list','timelines'],'readwrite');
      const index=tx.objectStore('list');
      const next={...t,revision:t.revision+1,saved:Date.now()};
      const {kind,schema,database,snapshot,...summary}=next;
      const req=index.get(t.id);
      tx.oncomplete=()=>resolve(next);
      tx.onabort=()=>reject(tx.error??new Error('This save changed in another tab. Reopen it from Club timelines.'));
      req.onsuccess=()=>{
        if ((req.result?.revision??0)!==t.revision) return tx.abort();
        index.put(summary);
        tx.objectStore('timelines').put(next);
      };
    });
  } finally {db.close()}
}
