import type {CompetitionType, DrawMode, FinalsFormatType, TimelineState} from '../types';
import {getHistoricalFinalsDraw} from '../data/historicalDraws';
import {editionMode, fieldSize, getHistoricalTournamentSize, invitationLimit} from './schedule';
import {getHistoricalFinalsFormat} from './simulator';

type Timeline = Pick<TimelineState,'settings'|'startYear'|'scenarioId'>;
export type Field = {size:number; format:FinalsFormatType};

export function leagueEra(year:number):2019|2021|2025 {
  return year<=2019 ? 2019 : year<2025 ? 2021 : 2025;
}

export function historicalField(type:CompetitionType, year:number, eligible = 128): Field {
  const recorded = getHistoricalFinalsDraw(type,year);
  if (type==='WORLD_CUP' && year===1954) return {size:16,format:'SEEDED_GROUPS_1954'};
  if (type==='BALTIC_CUP') {
    const size=recorded?.groups[0]?.nationIds.length ?? (year<2012?3:4);
    return {size,format:size<=3?'FINAL_GROUP_STAGE':'STRAIGHT_KNOCKOUT'};
  }
  const size = recorded?.teamCount ?? (type === 'FINALISSIMA' ? 2 : type === 'NATIONS_LEAGUE' ? eligible :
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
      if (type==='NATIONS_LEAGUE') return leagueEra(saved.from)===leagueEra(year) ? 'HISTORICAL_DRAW' : `LEAGUE_${leagueEra(saved.from)}`;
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
