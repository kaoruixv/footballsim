// Fixture-specific evidence, not an inference from the tournament's finals host.
import data from './historical/unlFixtureVenues.json';
import wc2026 from './historical/worldCup2026FixtureVenues.json';
import type { CompetitionType, Match, Nation, Stadium } from '../types';
import { HISTORICAL_STADIUMS } from './stadiums';
import { qualifierGrounds } from './qualifierVenues';
import { cityCoordinates } from './venueCoordinates';
import { getNationGeography } from './geography';

type Row = (typeof data)[number];
const normal = (s:string) => s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const key = (year:number,home:string,away:string) => [year,home,away].join('|');
const records = new Map(data.map(r=>[key(Number(r.date.slice(0,4)),r.home,r.away),r]));
const aliases:Record<string,string> = {
  'San Siro':'ita_san_siro',
  'Fortuna Arena':'cze_eden',
  'Metropolitano Stadium':'esp_metropolitano',
  'Ramón Sánchez-Pizjuán':'esp_pizjuan',
  'Stade Atlantique':'fra_matmut',
  'Nationalarenan':'swe_friends',
  'Stadion Narodowy':'pol_warsaw_nat',
  'Wrocław Stadium':'pol_wroclaw',
};
const grounds = [...HISTORICAL_STADIUMS,...qualifierGrounds.values()];
const groundKey = (r:Row) => 'unl_ground_'+r.nationId+'_'+normal(r.name);
const wcKey=(stage:string,home:string,away:string)=>[stage,...[home,away].sort()].join('|');
const wcRecords=new Map(wc2026.map(r=>[wcKey(r.stage,r.home,r.away),r]));
const coordinateEvidence:Record<string,[number,number,string]> = {
  'WWK Arena':[48.32306,10.88611,'https://en.wikipedia.org/wiki/Augsburg_Arena'],
  'Panthessaliko Stadium':[39.387511,22.931067,'https://www.olympedia.org/venues/801'],
  'TSC Arena':[45.815881,19.627569,'https://en.wikipedia.org/wiki/TSC_Arena'],
  'Tatran Stadium':[49.0067556,21.2345639,'https://en.wikipedia.org/wiki/Futbal_Tatran_Arena'],
  'Hristo Botev Stadium':[42.140102,24.764438,'https://sportsmuseumplovdiv.bg/en/facilities/stadioni/stadion-hristo-botev'],
  'Stade de Luxembourg':[49.57722,6.11472,'https://en.wikipedia.org/wiki/Stade_de_Luxembourg'],
};
const observed = new Map(data.map(r=>[groundKey(r),r]));

function asGround(row:Row,nations:Record<string,Nation>,year:number):Stadium|undefined {
  const nation = nations[row.nationId];
  if(!nation)return;
  const candidate = grounds.find(s=>s.nationId===row.nationId&&s.openedYear<=year&&year<(s.demolishedYear??Infinity)&&
    (s.id===aliases[row.name]||normal(s.name)===normal(row.name))&&
    // Don't use a homonymous stadium in another city.
    (s.id===aliases[row.name]||normal(s.city)===normal(row.city)));
  if(candidate)return {...candidate, observedYears:undefined};
  const city = cityCoordinates(row.nationId,row.city) ??
    grounds.find(s=>s.nationId===row.nationId&&normal(s.city)===normal(row.city));
  const geo = getNationGeography(nation);
  const exact=coordinateEvidence[row.name];
  return {...geo,id:groundKey(row),name:row.name,city:row.city,nationId:row.nationId,openedYear:0,capacity:0,
    lat:exact?.[0]??city?.lat??geo.lat,lng:exact?.[1]??city?.lng??geo.lng,estimatedCoordinates:!exact,coordinateBasis:exact?undefined:city?'city':'association'};
}

export function publishedNationalVenue(match:Match,competition:CompetitionType|undefined,year:number,nations:Record<string,Nation>,hosts:string[]=[]) {
  if(competition==='WORLD_CUP'&&year===2026&&match.homeId&&match.awayId&&
    ['usa','canada','mexico'].every(h=>hosts.includes(h))){
    const row=wcRecords.get(wcKey(match.stage,match.homeId,match.awayId));
    if(!row||match.fixtureDate&&!match.projectedFixtureDate&&match.fixtureDate!==row.date)return;
    const stadium=HISTORICAL_STADIUMS.find(s=>s.id===row.venueId);
    if(stadium)return {stadium:{...stadium,city:row.city},source:'https://en.wikipedia.org/wiki/2026_FIFA_World_Cup'};
  }
  if(competition!=='NATIONS_LEAGUE'||!match.homeId||!match.awayId)return;
  if((year===2026&&match.stage!=='GROUP')||(year===2027&&match.stage!=='QF'))return;
  const row=records.get(key(year,match.homeId,match.awayId));
  if(!row||match.fixtureDate&&!match.projectedFixtureDate&&match.fixtureDate!==row.date)return;
  const stadium=asGround(row,nations,year);
  return stadium&&{stadium,source:row.source};
}

// Stable observations can be reopened even when a played legacy fixture has no date.
export function savedPublishedGround(id:string,nations:Record<string,Nation>,year:number) {
  const row=observed.get(id);
  return row&&asGround(row,nations,year);
}
