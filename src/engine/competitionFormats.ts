import type {CompetitionType, DrawMode, FinalsFormatType, TimelineState} from '../types';
import {getHistoricalFinalsDraw} from '../data/historicalDraws';
import {editionMode, fieldSize, getHistoricalTournamentSize, invitationLimit} from './schedule';
import {getHistoricalFinalsFormat} from './simulator';

type Timeline = Pick<TimelineState,'settings'|'startYear'|'scenarioId'>;
export type Field = {size:number; format:FinalsFormatType};

export function leagueEra(year:number):2019|2021|2023|2025|2027|2029 {
  return year<=2019 ? 2019 : year<=2021 ? 2021 : year<=2023 ? 2023 : year<=2025 ? 2025 : year<=2027 ? 2027 : 2029;
}

export function recordedField(type:CompetitionType,year:number){
  const spec=getHistoricalFinalsDraw(type,year);
  if(!spec) return;
  const pairs=spec.initialKnockoutPairs??[];
  const field=[...spec.groups.flatMap(g=>g.nationIds),...pairs.flatMap(p=>[p.homeId,p.awayId])];
  if(!field.length) return;
  const entrants=new Set(field.filter(Boolean)).size;
  const active=new Set([...spec.groups.flatMap(g=>g.nationIds),...pairs.flatMap(p=>[
    p.walkoverWinner==='AWAY'?'':p.homeId,p.walkoverWinner==='HOME'?'':p.awayId])].filter(Boolean)).size;
  const slots=pairs.length*2;
  // Older teamCount values are often rounded to a size supported by the editor.
  // A vacant place does not shrink the structure carried to the next edition.
  const withdrawn=type==='OFC_CUP'&&year===2024;
  const capacity=withdrawn?8:Math.max(entrants,slots);
  const note=[entrants+' entrants',active+' active',slots?slots+' bracket slots':'',
    active<entrants?'Withdrawal or walkover':withdrawn?'8 places · New Caledonia withdrew':
    type==='OFC_CUP'&&year===2004?'Top two play a two-leg final':''].filter(Boolean).join(' · ');
  return {entrants,active,slots,capacity,note};
}

export function historicalField(type:CompetitionType, year:number, eligible = 128): Field {
  const recorded = getHistoricalFinalsDraw(type,year);
  if (type==='WORLD_CUP' && year===1954) return {size:16,format:'SEEDED_GROUPS_1954'};
  if (type==='BALTIC_CUP') {
    const size=recorded?.groups[0]?.nationIds.length ?? (year<2012?3:4);
    return {size,format:size<=3?'FINAL_GROUP_STAGE':'STRAIGHT_KNOCKOUT'};
  }
  const facts=recordedField(type,year);
  const size = facts?.capacity ?? recorded?.teamCount ?? (type === 'FINALISSIMA' ? 2 : (type === 'NATIONS_LEAGUE'||type==='CONCACAF_NATIONS_LEAGUE') ? eligible :
    getHistoricalTournamentSize(type,year,eligible));
  const format = recorded?.finalsFormat ?? (type === 'FINALISSIMA' ? 'STRAIGHT_KNOCKOUT' :
    getHistoricalFinalsFormat(type,year,size).finalsFormat);
  return {size,format};
}

export function fieldMode({size,format}:Field): DrawMode {
  return `FIELD_${size}/${format}`;
}

export function describeField(mode:DrawMode, type:CompetitionType, year:number, eligible:number): Field {
  const size = fieldSize(mode);
  if (size) return {size,format:(mode.split('/')[1] as FinalsFormatType) ?? getHistoricalFinalsFormat(type,year,size).finalsFormat};
  if (mode === 'INVITATIONS') {
    const size = Math.min(invitationLimit(year),eligible);
    return {size,format:getHistoricalFinalsFormat(type,year,size).finalsFormat};
  }
  if (mode === 'TIMELINE') return {size:16,format:year===1934?'WINNERS_ONLY_SF':'STANDARD_GROUPS'};
  return historicalField(type,year,eligible);
}

export function savedFormat(state:Timeline, type:CompetitionType, year:number) {
  const rules = {...(type === 'WORLD_CUP' ? state.settings.editionRules : {}), ...state.settings.competitionFormats?.[type]};
  const from = Math.max(...Object.keys(rules).map(Number).filter(y=>y<=year && !(type==='WORLD_CUP' && year>1930 && y<=1930)));
  return rules[from] ? {from,mode:rules[from]} : undefined;
}

export function competitionMode(state:Timeline,type:CompetitionType,year:number,fallback:DrawMode):DrawMode {
  if (type === 'WORLD_CUP' && year === 1930) return editionMode(state,year);
  const saved = savedFormat(state,type,year);
  if (saved) {
    if (saved.mode === 'HISTORICAL_DRAW' && saved.from < year) {
      if (type==='NATIONS_LEAGUE') {
        // A saved format persists, except that accepting the transition also
        // accepts its three-league destination. Explicit LEAGUE_* pins still win.
        const era=leagueEra(saved.from);
        return era===leagueEra(year)||era===2027 ? 'HISTORICAL_DRAW' : `LEAGUE_${era}`;
      }
      const prior = historicalField(type,saved.from);
      if (fieldMode(prior) !== fieldMode(historicalField(type,year))) return fieldMode(prior);
    }
    return saved.mode;
  }
  if (type === 'WORLD_CUP' && year < 1930) return 'INVITATIONS';
  const mode = type === 'WORLD_CUP' ? editionMode(state,year) : fallback;
  // A pre-1930 invitation start implies early regional qualifying. Once
  // historical fields expand, respect the save's automatic historical size.
  if (type==='WORLD_CUP' && mode==='TIMELINE' && year>=1982 &&
      state.settings.worldCupSizeMode==='HISTORICAL_ERA' && state.settings.useHistoricalSize!==false)
    return 'SEEDED_POTS';
  return mode;
}
