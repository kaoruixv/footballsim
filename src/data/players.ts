import type {HistoricalPlayer,PlayerPosition,SeniorInternationalCareer} from '../types';
import {readSheet,register,requireNation} from './catalogue';
import evidence from './historical/playerEvidence.json';
import internationalCareers from './historical/internationalPlayerCareers.json';
import otherEvidence from './historical/otherInternationalEvidence.json';
import base from './player_database.csv?raw';
import world from './historical/worldCupSquadPlayers.csv?raw';
import extra from './historical/extraSquadPlayers.csv?raw';

const header='id,name,nationId,position,eraStart,eraEnd,rating';
const positions=new Set(['GK','DF','MF','FW']);
type Evidence=[string,string|null,Record<string,PlayerPosition>,number[]];
const observations=evidence as unknown as Record<string,Evidence>;
type CareerEvidence = SeniorInternationalCareer & { capYears?: number[]; birthDate?: string };
const uncapped = new Set(otherEvidence.uncapped);
const worldCupOnly = new Set(otherEvidence.worldCupOnly);
const recordedCaps = new Map(Object.entries(otherEvidence.recordedCaps));
const careers: Partial<Record<string, CareerEvidence>> = internationalCareers;

export function playerIndex(files:readonly [string,string,boolean][]){
  const players:HistoricalPlayer[]=[],ids=new Set<string>();
  const byNation=new Map<string,HistoricalPlayer[]>();
  for(const [file,raw,dated] of files){
    readSheet(file,raw,header+(dated?',observedYears':''),(fields,at)=>{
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
        birthDate:record?.[1]??birthDate,sourceId:record?.[0],olympicExclusions:record?.[3],
        internationalCareer:debutYear!==undefined ? {debutYear,finalCapYear,...association}
          : finalCapYear!==undefined ? {finalCapYear,...association} : undefined,
        uncapped:uncapped.has(id)||undefined,
        worldCupOnly:worldCupOnly.has(id)||undefined,
        capYears:capYears ?? recordedCaps.get(id),
        source:id.startsWith('db_')?'placeholder':'reconstructed',
        id,name,nationId,position:pos as PlayerPosition,eraStart,eraEnd,rating,isLegend:false,
      };
      players.push(player);
      const pool=byNation.get(nationId)??[];
      pool.push(player);
      byNation.set(nationId,pool);
    });
  }
  return {players,byNation};
}

// Keep source order stable for merged associations and tied selection ratings.
// The menu, map and save validation need no rosters. Parse only in a realm
// that actually asks for a player, and only once in that realm.
let index:ReturnType<typeof playerIndex>|undefined;
export function getPlayerIndex(){
  return index??=playerIndex([
    ['player_database.csv',base,false],
    ['historical/worldCupSquadPlayers.csv',world,true],
    ['historical/extraSquadPlayers.csv',extra,true],
  ]);
}
