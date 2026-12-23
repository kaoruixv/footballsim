import type {TimelineState} from '../types';
import {streamFor} from '../engine/simulationContext';

export type Point = {
  id:string; name:string; year:number; revision:number; saved:number;
};
export type NationalSummary = {
  kind:'national'; schema:1; id:string; name:string; start:number; year:number;
  scenario:string; revision:number; saved:number; seed:number; generation:number;
  parent?:{id:string; revision:number; name:string; year:number; point?:string};
  points:Point[];
};
export type Library = {schema:1; active:string; entries:NationalSummary[]};
export type Origin = {name:string; source?:NationalSummary; point?:Point};

export const originalId='original';
export function checkName(name:string,others:{name:string}[]){
  const value=name.trim();
  if(!value||value.length>64) throw new Error('Enter a name of 1 to 64 characters.');
  if(others.some(x=>x.name.toLowerCase()===value.toLowerCase())) throw new Error('Choose a different name. This one is already taken.');
  return value;
}

export function describe(state:TimelineState,id:string,revision:number,saved:number,origin?:Origin):NationalSummary{
  const {source,point}=origin??{};
  return {kind:'national',schema:1,id,name:origin?.name??'Original timeline',
    start:state.startYear??state.currentYear,year:state.currentYear,scenario:state.scenarioName,
    revision,saved,seed:streamFor(state).seed,generation:1,points:[],
    parent:source&&{id:source.id,name:source.name,revision:point?.revision??source.revision,
      year:point?.year??source.year,point:point?.name}};
}

export function readLibrary(raw:Library|undefined):Library{
  if(raw===undefined) return {schema:1,active:originalId,entries:[]};
  if(raw?.schema!==1||!Array.isArray(raw.entries)||!raw.entries.some(e=>e.id===raw.active)||
    new Set(raw.entries.map(e=>e.id)).size!==raw.entries.length||
    !raw.entries.every(e=>e.kind==='national'&&e.schema===1&&typeof e.name==='string'&&
      (e.id===originalId||/^[a-f0-9-]{36}$/.test(e.id))&&Number.isSafeInteger(e.revision)&&
      Number.isSafeInteger(e.generation)&&Array.isArray(e.points)))
    throw new Error('Invalid national timeline index. No saves were changed.');
  return raw;
}
