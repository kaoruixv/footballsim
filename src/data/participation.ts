import type { CompetitionType } from '../types';

interface EntryDecision {
  competition: CompetitionType;
  year: number;
  team: string;
  phase: 'WITHDRAWN' | 'FINALS_EXCLUSION';
}
export const entryDecisions: EntryDecision[] = [
  {competition:'WORLD_CUP',year:1934,team:'peru',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1934,team:'chile',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'argentina',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'egypt',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'japan',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'costa_rica',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'mexico',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'usa',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'dutch_guiana',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'colombia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'el_salvador',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'austria',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'belgium',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'argentina',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'peru',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'ecuador',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'myanmar',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'indonesia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'philippines',phase:'WITHDRAWN'},
  {competition:'EUROS',year:1992,team:'yugoslavia',phase:'FINALS_EXCLUSION'},
  {competition:'WORLD_CUP',year:2022,team:'north_korea',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2026,team:'eritrea',phase:'WITHDRAWN'},
];
export function decisionKey(d: EntryDecision) {
  return [d.competition,d.year,d.team].join('/');
}
