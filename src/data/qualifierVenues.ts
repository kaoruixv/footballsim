import {validateVenue,requireNation} from './catalogue';
import {cityCoordinates} from './venueCoordinates';
import data from './historical/qualifierVenues.json';
import fixtureData from './historical/qualifierFixtureVenues.json';
import {ALL_NATION_LIST} from './nations';
import {getNationGeography} from './geography';
import type {Stadium, Match} from '../types';

type Observation = {name:string; city:string; nationId:string; years:number[]; source:string; lat?:number; lng?:number};
const observations: Record<string,Observation> = data;
const fixtures: Record<string,string> = fixtureData;
const nations = new Map(ALL_NATION_LIST.map(n => [n.id,n]));
export const qualifierGrounds = new Map<string,Stadium>();
export const qualifierGroundsByNation = new Map<string,Stadium[]>();
const venueIds=new Set<string>();
for (const [row,[id,obs]] of Object.entries(observations).entries()) {
  const at='historical/qualifierVenues.json:'+(row+1);
  requireNation(obs.nationId,at);
  const nation = nations.get(obs.nationId)!;
  const center = cityCoordinates(nation.id,obs.city);
  const geo = {...getNationGeography(nation),...center};
  const ground: Stadium = {...geo,id,name:obs.name,city:obs.city,nationId:nation.id,capacity:0,openedYear:0,
    observedYears:obs.years,coordinateBasis:center ? 'city' : 'association',estimatedCoordinates:obs.lat === undefined,lat:obs.lat ?? geo.lat,lng:obs.lng ?? geo.lng};
  validateVenue(ground,at,venueIds);
  qualifierGrounds.set(id,ground);
  const list = qualifierGroundsByNation.get(nation.id) ?? [];
  list.push(ground);
  qualifierGroundsByNation.set(nation.id,list);
}

export function qualifyingVenue(m: Match, edition: number): Partial<Match> {
  if (m.played || !m.homeId || !m.awayId) return {};
  const entry = fixtures[[edition,m.homeId,m.awayId].join('|')];
  if (!entry) return {};
  const [venueId,year] = entry.split('|');
  return {venueId,matchYear:Number(year)};
}
