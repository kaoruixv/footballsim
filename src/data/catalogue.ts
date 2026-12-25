import {ALL_NATION_LIST} from './nations';
import type {Stadium} from '../types';

const nations=new Set(ALL_NATION_LIST.map(n=>n.id));
export function requireNation(id:string,at:string){
  if(!nations.has(id)) throw new Error(at+' unknown nation '+id);
}

export function register(ids:Set<string>,id:string,at:string){
  if(!id?.trim()||id!==id.trim()||ids.has(id)) throw new Error(at+' missing or duplicate ID '+id);
  ids.add(id);
}

// The three squad files and Elo sheet contain one record per physical line.
// Reject truncated fields and invalid quoting before converting any numbers.
export function readSheet(...args:Parameters<typeof sheetBatches>){
  const batches=sheetBatches(...args);
  while(!batches.next().done){ /* synchronous catalogue validation */ }
}

export function* sheetBatches(file:string,raw:string,header:string,visit:(fields:string[],at:string)=>void){
  const lines=raw.trimEnd().split(/\r?\n/);
  if(lines[0]!==header) throw new Error(file+':1 unexpected header');
  const width=header.split(',').length;
  for(let i=1;i<lines.length;i++){
    const at=file+':'+(i+1),fields:string[]=[];
    const line=lines[i];
    let value='',quoted=false,closed=false;
    for(let j=0;j<line.length;j++){
      const ch=line[j];
      if(quoted && ch==='"'){
        if(line[j+1]==='"'){value+='"';j++}
        else {quoted=false;closed=true}
      } else if(!quoted && ch===','){
        fields.push(value);
        value='';
        closed=false;
      } else if(!quoted && ch==='"' && !value && !closed) quoted=true;
      else if(closed || ch==='"') throw new Error(at+' invalid quote');
      else value+=ch;
    }
    fields.push(value);
    if(quoted || fields.length!==width || fields.some(v=>!v.trim()))
      throw new Error(at+' expected '+width+' nonempty fields');
    visit(fields,at);
    if(i%1024===0)yield;
  }
}

export function validateVenue(v:Stadium,at:string,ids:Set<string>){
  register(ids,v.id,at);
  requireNation(v.nationId,at);
  if(!v.name?.trim() || !v.city?.trim() || !Number.isInteger(v.capacity) || v.capacity<0 ||
    !Number.isFinite(v.lat) || Math.abs(v.lat)>90 || !Number.isFinite(v.lng) || Math.abs(v.lng)>180 ||
    !Number.isInteger(v.openedYear) || v.openedYear<0 ||
    (v.demolishedYear!==undefined && (!Number.isInteger(v.demolishedYear)||v.demolishedYear<=v.openedYear)) ||
    v.observedYears?.some(y=>!Number.isInteger(y)||y<v.openedYear||y>=(v.demolishedYear??Infinity)))
    throw new Error(at+' invalid venue '+v.id);
}

export function validateDraw(draw:import('./historical/types').HistoricalDrawSpec,at:string){
  const check=(ids:string[]|undefined,part:string,slots=false)=>{
    for(const id of ids??[]){
      if(slots && draw.mode==='QUALIFYING' && draw.competition==='EUROS' && draw.year===2028 &&
        /^(win|lose)[0-3]$/.test(id)) continue;
      requireNation(id,at+' '+part);
    }
  };
  check(draw.hostIds,'hosts');
  if(draw.mode==='FINALS'){
    for(const g of draw.groups) check(g.nationIds,g.name);
    for(const m of draw.initialKnockoutPairs??[]) check([m.homeId,m.awayId],m.stage);
    check(draw.pots?.flat(),'pots');
  } else {
    check(draw.autoQualifiedIds,'automatic entrants');
    for(const z of draw.zones){
      for(const g of z.groups) check(g.nationIds,z.name+' '+g.name,true);
      check(z.byeTeamIds,'byes');
      check(z.lockedPlayoffIds,'playoffs');
      check(z.pots?.flat(),'pots');
    }
  }
}
