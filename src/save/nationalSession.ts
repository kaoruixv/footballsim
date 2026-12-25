import type {TimelineState} from '../types';
import {prepareSelections} from '../data/selectionSource'
import {normalizeTimelineState} from './normalize';
import {manage,TimelineStore,Conflict,type Receipt} from './store';
import {checkName,type NationalSummary,type Point,type Origin} from './nationalLibrary';

export type NationalSession={store:TimelineStore;state:TimelineState;receipt:Receipt;summary:NationalSummary};

// Read into a fresh store. Comparing another world must not replace the
// active store's archive cache, revision, random stream or current pointer.
export async function readSession(row:NationalSummary,point?:Point):Promise<NationalSession>{
  const store=new TimelineStore(row.id);
  const saved=await store.read(false,point);
  if(!saved||saved.receipt.rev!==row.revision) throw new Conflict();
  await prepareSelections();
  const state=normalizeTimelineState(await saved.decode());
  return {store,state,receipt:saved.receipt,summary:row};
}

export async function switchSession(row:NationalSummary){
  const session=await readSession(row);
  await manage(row,{kind:'activate'});
  return session;
}

export async function createSession(state:TimelineState,origin:Origin):Promise<NationalSession>{
  const store=new TimelineStore(crypto.randomUUID());
  const receipt=await store.commit(state,0,{...origin,name:checkName(origin.name,[])});
  return {store,state,receipt,summary:receipt.summary!};
}

export async function forkSession(source:NationalSummary,name:string,point?:Point){
  // Decode the committed snapshot, never a shallow copy of a live UI object.
  const {state}=await readSession(source,point);
  return createSession(state,{source,name,point});
}
