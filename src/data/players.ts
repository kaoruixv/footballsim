import {nationalBirth} from './nationalBirth'
import type {HistoricalPlayer,PlayerPosition,SeniorInternationalCareer} from '../types';
import {sheetBatches,register,requireNation} from './catalogue';
import evidence from './historical/playerEvidence.json?raw';
import internationalCareers from './historical/internationalPlayerCareers.json?raw';
import otherEvidence from './historical/otherInternationalEvidence.json';
import base from './player_database.csv?raw';
import world from './historical/worldCupSquadPlayers.csv?raw';
import extra from './historical/extraSquadPlayers.csv?raw';

const header='id,name,nationId,position,eraStart,eraEnd,rating';
const positions=new Set(['GK','DF','MF','FW']);
type Evidence=[string,string|null,Record<string,PlayerPosition>,number[]];
type CareerEvidence = SeniorInternationalCareer & { capYears?: number[]; birthDate?: string };
const uncapped = new Set(otherEvidence.uncapped);
const worldCupOnly = new Set(otherEvidence.worldCupOnly);
const recordedCaps = new Map(Object.entries(otherEvidence.recordedCaps));

function* buildIndex(files:readonly [string,string,boolean][]){
  // Keep national evidence as source text until the first roster query.
  // The generator releases these lookup tables once the index is complete.
  const observations:Record<string,Evidence>=JSON.parse(evidence);
  const careers:Partial<Record<string,CareerEvidence>>=JSON.parse(internationalCareers);
  const players:HistoricalPlayer[]=[],ids=new Set<string>();
  const byNation=new Map<string,HistoricalPlayer[]>();
  for(const [file,raw,dated] of files){
    yield* sheetBatches(file,raw,header+(dated?',observedYears':''),(fields,at)=>{
      const [id,name,nationId,pos,start,end,skill,years]=fields;
      register(ids,id,at);
      requireNation(nationId,at);
      const eraStart=Number(start),eraEnd=Number(end),rating=Number(skill);
      if(!positions.has(pos)|| ![eraStart,eraEnd,rating].every(Number.isInteger) ||
        eraStart<1800 || eraEnd<eraStart || rating<1 || rating>100 ||
        years?.split('|').some(y=>!/^\d{4}$/.test(y)||+y<eraStart||+y>eraEnd))
        throw new Error(at+' invalid position, era or rating for '+id);
      const record=Object.hasOwn(observations,id)?observations[id]:undefined;
      const career=Object.hasOwn(careers,id)?careers[id]:undefined;
      const {debutYear,finalCapYear,capNationId,capYears,birthDate}=career??{};
      const association=capNationId ? {capNationId} : {};
      const player:HistoricalPlayer={
        observations:record?.[2] ?? (years?Object.fromEntries(years.split('|').map(y=>[y,pos as PlayerPosition])):undefined),
        birthDate:record?.[1]??birthDate??nationalBirth(id),sourceId:record?.[0],olympicExclusions:record?.[3],
        internationalCareer:debutYear!==undefined ? {debutYear,finalCapYear,...association}
          : finalCapYear!==undefined ? {finalCapYear,...association} : undefined,
        uncapped:uncapped.has(id)||undefined,
        worldCupOnly:worldCupOnly.has(id)||undefined,
        capYears:capYears ?? recordedCaps.get(id),
        source:id.startsWith('db_')?'placeholder':'reconstructed',
        id,name,nationId,position:pos as PlayerPosition,eraStart,eraEnd,rating,isLegend:false,
      };
      players.push(player);
      // A name, rating and estimated era alone are not identity evidence.
      if(!dated&&!record&&!career&&!player.capYears?.length)return;
      if(player.source==='placeholder'||/^(gen_|amateur_|olpro_|u23(?:oa)?_)|\/cover\//.test(id))return;
      const pool=byNation.get(nationId)??[];
      pool.push(player);
      byNation.set(nationId,pool);
    });
  }
  return {players,byNation};
}

function finish(batches:ReturnType<typeof buildIndex>){
  let step=batches.next();
  while(!step.done)step=batches.next();
  return step.value;
}

export function playerIndex(files:Parameters<typeof buildIndex>[0]){
  return finish(buildIndex(files));
}

// Keep source order stable for merged associations and tied selection ratings.
const batches=buildIndex([
  ['player_database.csv',base,false],
  ['historical/worldCupSquadPlayers.csv',world,true],
  ['historical/extraSquadPlayers.csv',extra,true],
]);

let complete:ReturnType<typeof playerIndex>|undefined;

// Synchronous consumers (including replay workers) finish any pending rows.
// Only publish a fully validated index, even on an immediate national start.
export function getPlayerIndex(){
  return complete??=finish(batches);
}

export function warmHistoricalIndex(){
  if(complete)return;
  const step=batches.next();
  if(step.done)complete=step.value;
  else setTimeout(warmHistoricalIndex,0);
}
let verified:Map<string,string>|undefined
export function seniorName(id:string){
  if(!verified){
    verified=new Map()
    for(const pool of getPlayerIndex().byNation.values())for(const row of pool)verified.set(row.id,row.name)
  }
  return verified.get(id)
}
