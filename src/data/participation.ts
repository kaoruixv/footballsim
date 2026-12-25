import type { CompetitionType } from '../types';

interface EntryDecision {
  competition: CompetitionType;
  year: number;
  team: string;
  phase: 'FINALS_WITHDRAWAL' | 'WITHDRAWN' | 'FINALS_EXCLUSION' | 'QUALIFYING_SUSPENSION' | 'PLAYOFF_SUSPENSION' | 'FIXTURE_AWARD' | 'POST_TIE_WITHDRAWAL';
  replacement?: string;
  round?: number;
  afterMatches?: number;
}
export const africa1966Groups = [
  ['ghana', 'guinea'], ['sudan', 'cameroon'], ['tunisia', 'algeria', 'liberia'],
  ['morocco', 'senegal', 'mali'], ['ethiopia', 'gabon'], ['egypt', 'libya', 'nigeria'],
];

export const entryDecisions: EntryDecision[] = [
  ...africa1966Groups.flat().map((team): EntryDecision => ({competition:'WORLD_CUP', year:1966, team, phase:'WITHDRAWN'})),
  {competition:'WORLD_CUP',year:2010,team:'guam',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1970,team:'north_korea',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1978,team:'tanzania',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1978,team:'central_african_rep',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1950,team:'belgium',phase:'WITHDRAWN',round:2},
  {competition:'ASIAN_CUP',year:2023,team:'north_korea',phase:'WITHDRAWN',round:2,afterMatches:5},
  {competition:'AFCON',year:1986,team:'sudan',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:2022,team:'tonga',phase:'WITHDRAWN'},
  {competition:'AFCON',year:2023,team:'eritrea',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1966,team:'south_africa',phase:'QUALIFYING_SUSPENSION'},
  {competition:'WORLD_CUP',year:2018,team:'kuwait',phase:'FIXTURE_AWARD'},
  {competition:'WORLD_CUP',year:1974,team:'morocco',phase:'FIXTURE_AWARD'},
  {competition:'WORLD_CUP',year:1998,team:'burundi',phase:'POST_TIE_WITHDRAWAL'},
  {competition:'WORLD_CUP',year:2006,team:'guam',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2006,team:'nepal',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1990,team:'libya',phase:'WITHDRAWN',round:2,afterMatches:2},
  {competition:'WORLD_CUP',year:2022,team:'cook_islands',phase:'WITHDRAWN',round:2,afterMatches:1},
  {competition:'WORLD_CUP',year:2010,team:'ethiopia',phase:'QUALIFYING_SUSPENSION',round:2,afterMatches:4},
  {competition:'WORLD_CUP',year:1986,team:'iran',phase:'QUALIFYING_SUSPENSION'},
  {competition:'WORLD_CUP',year:2002,team:'guinea',phase:'QUALIFYING_SUSPENSION',round:2,afterMatches:3},
  {competition:'WORLD_CUP',year:1986,team:'lebanon',phase:'WITHDRAWN',round:1,afterMatches:4},
  {competition:'WORLD_CUP',year:2022,team:'russia',phase:'PLAYOFF_SUSPENSION'},
  {competition:'AFCON',year:2023,team:'kenya',phase:'QUALIFYING_SUSPENSION'},
  {competition:'AFCON',year:2023,team:'zimbabwe',phase:'QUALIFYING_SUSPENSION'},
  {competition:'AFCON',year:2015,team:'eritrea',phase:'WITHDRAWN'},
  {competition:'AFCON',year:2015,team:'gambia',phase:'QUALIFYING_SUSPENSION'},
  {competition:'WORLD_CUP',year:1934,team:'peru',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1934,team:'chile',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'austria',phase:'FINALS_WITHDRAWAL'},
  {competition:'WORLD_CUP',year:1938,team:'argentina',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'egypt',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'japan',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'costa_rica',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'mexico',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'usa',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'dutch_guiana',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'colombia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1938,team:'el_salvador',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'austria',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1950,team:'argentina',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'peru',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'ecuador',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'myanmar',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'indonesia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1950,team:'philippines',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1954,team:'poland',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1954,team:'peru',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1954,team:'chinese_taipei',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1958,team:'venezuela',phase:'WITHDRAWN'},
  ...['chinese_taipei','turkey','cyprus'].map((team): EntryDecision => ({competition:'WORLD_CUP',year:1958,team,phase:'WITHDRAWN',round:team === 'chinese_taipei' ? 1 : 2})),
  {competition:'WORLD_CUP',year:1958,team:'indonesia',phase:'WITHDRAWN',round:3},
  {competition:'WORLD_CUP',year:1958,team:'sudan',phase:'WITHDRAWN',round:4},
  {competition:'WORLD_CUP',year:1958,team:'egypt',phase:'WITHDRAWN',round:3},
  {competition:'WORLD_CUP',year:1962,team:'romania',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1974,team:'jamaica',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1974,team:'madagascar',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1978,team:'sudan',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1982,team:'ghana',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'jamaica',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'grenada',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'barbados',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'lesotho',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'niger',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1986,team:'togo',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1990,team:'lesotho',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1990,team:'rwanda',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1990,team:'togo',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1990,team:'bahrain',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'uganda',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'libya',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'sudan',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'mauritania',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'mali',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'gambia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2014,team:'bahamas',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:1998,team:'bahamas',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1998,team:'bermuda',phase:'WITHDRAWN',round:2},
  {competition:'WORLD_CUP',year:2002,team:'myanmar',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2010,team:'eritrea',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2010,team:'bhutan',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2014,team:'mauritius',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2022,team:'st_lucia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:2022,team:'vanuatu',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'sierra_leone',phase:'WITHDRAWN',replacement:'togo'},
  {competition:'WORLD_CUP',year:1994,team:'sao_tome',phase:'WITHDRAWN',replacement:'south_africa'},
  {competition:'WORLD_CUP',year:1994,team:'malawi',phase:'WITHDRAWN',replacement:'benin'},
  {competition:'WORLD_CUP',year:1994,team:'burkina_faso',phase:'WITHDRAWN',replacement:'namibia'},
  {competition:'WORLD_CUP',year:2002,team:'guyana',phase:'QUALIFYING_SUSPENSION'},
  {competition:'WORLD_CUP',year:2018,team:'indonesia',phase:'QUALIFYING_SUSPENSION'},
  {competition:'WORLD_CUP',year:1962,team:'indonesia',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1966,team:'syria',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1966,team:'south_korea',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1974,team:'venezuela',phase:'WITHDRAWN'},
  {competition:'WORLD_CUP',year:1994,team:'liberia',phase:'WITHDRAWN',round:1,afterMatches:1},
  {competition:'WORLD_CUP',year:1994,team:'tanzania',phase:'WITHDRAWN',round:1,afterMatches:4},
  {competition:'AFCON',year:2015,team:'seychelles',phase:'WITHDRAWN',round:3,afterMatches:1},
  {competition:'AFCON',year:2015,team:'equatorial_guinea',phase:'QUALIFYING_SUSPENSION',round:2,afterMatches:2},
  {competition:'AFCON',year:2015,team:'rwanda',phase:'QUALIFYING_SUSPENSION',round:3,afterMatches:2},
  {competition:'EUROS',year:1992,team:'yugoslavia',phase:'FINALS_EXCLUSION'},
  {competition:'WORLD_CUP',year:2022,team:'north_korea',phase:'WITHDRAWN',round:2,afterMatches:5},
  {competition:'WORLD_CUP',year:2026,team:'eritrea',phase:'WITHDRAWN'},
];
export function decisionKey(d: EntryDecision) {
  return [d.competition,d.year,d.team].join('/');
}

// Fixture-specific cancellations are optional, independently of team eligibility.
export const historicalFixtureCancellations = [
  { competition: 'EUROS', year: 1992, home: 'albania', away: 'spain' },
  { competition: 'EUROS', year: 2008, home: 'armenia', away: 'azerbaijan' },
  { competition: 'EUROS', year: 2008, home: 'azerbaijan', away: 'armenia' },
] as const;

export type HistoricalFixtureCancellation = typeof historicalFixtureCancellations[number];
export function fixtureCancellationKey(d: HistoricalFixtureCancellation) {
  return [d.competition, d.year, d.home, d.away].join('/');
}
