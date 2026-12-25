import { expandRegionalDraw } from './historical/regionalPaths';
import {validateDraw,requireNation} from './catalogue';
import { CompetitionType } from '../types';
import {
  HistoricalDrawSpec,
  HistoricalFinalsSpec,
  HistoricalKnockoutPairSpec,
  HistoricalQualGroupSpec,
  HistoricalQualifyingSpec,
  HistoricalQualZoneSpec,
} from './historical/types';
import { WORLD_CUP_QUALIFYING_DRAWS } from './historical/worldCupQualifiers';
import { EURO_2028_QUARTERS, EURO_QUALIFYING_DRAWS } from './historical/euroQualifiers';
import {
  CONTINENTAL_FINALS_DRAWS,
  CONTINENTAL_QUALIFYING_DRAWS,
} from './historical/continentalDraws';
import {
  EXTRA_CONTINENTAL_FINALS_DRAWS,
  EXTRA_CONTINENTAL_QUALIFYING_DRAWS,
} from './historical/extraContinentalDraws';
import {
  REGIONAL_FINALS_DRAWS,
  REGIONAL_QUALIFYING_DRAWS,
} from './historical/regionalDraws';

export type {
  HistoricalDrawSpec,
  HistoricalFinalsSpec,
  HistoricalKnockoutPairSpec,
  HistoricalQualGroupSpec,
  HistoricalQualifyingSpec,
  HistoricalQualZoneSpec,
};


const CURATED_QUALIFYING_DRAWS: HistoricalQualifyingSpec[] = [
  ...WORLD_CUP_QUALIFYING_DRAWS,
  ...EURO_QUALIFYING_DRAWS,
  ...CONTINENTAL_QUALIFYING_DRAWS,
  ...EXTRA_CONTINENTAL_QUALIFYING_DRAWS,
  ...REGIONAL_QUALIFYING_DRAWS,
].map(expandRegionalDraw);

const CURATED_FINALS_DRAWS: HistoricalFinalsSpec[] = [
  // === FIFA WORLD CUP FINALS (ALL 23 EDITIONS: 1930–2026) ===
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1930,
    label: 'Historical 1930 FIFA World Cup (Uruguay · 13 Teams)',
    description: 'Authentic 13-team inaugural World Cup groups in Montevideo (all fixtures unplayed).',
    hostIds: ['uruguay'],
    teamCount: 13,
    finalsFormat: 'WINNERS_ONLY_SF',
    procedureNote:
      '1930 Procedure: 13 invited nations across 4 groups; only the 4 group winners advance directly to the Semi-Finals (no Quarter-Finals).',
    groups: [
      { name: 'Group A', nationIds: ['argentina', 'chile', 'france', 'mexico'] },
      { name: 'Group B', nationIds: ['yugoslavia', 'brazil', 'bolivia'] },
      { name: 'Group C', nationIds: ['uruguay', 'romania', 'peru'] },
      { name: 'Group D', nationIds: ['usa', 'paraguay', 'belgium'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1934,
    label: 'Historical 1934 FIFA World Cup (Italy · Straight 16T Knockout)',
    description: 'Authentic 1934 World Cup Round of 16 bracket from Wikipedia (no group stage).',
    hostIds: ['italy'],
    teamCount: 16,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote:
      '1934 Procedure: Straight 16-team single-elimination knockout (Round of 16 -> QF -> SF -> 3rd Place & Final); no group stage.',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'R16', homeId: 'italy', awayId: 'usa' },
      { stage: 'R16', homeId: 'spain', awayId: 'brazil' },
      { stage: 'R16', homeId: 'austria', awayId: 'france' },
      { stage: 'R16', homeId: 'hungary', awayId: 'egypt' },
      { stage: 'R16', homeId: 'czechoslovakia', awayId: 'romania' },
      { stage: 'R16', homeId: 'switzerland', awayId: 'netherlands' },
      { stage: 'R16', homeId: 'germany', awayId: 'belgium' },
      { stage: 'R16', homeId: 'sweden', awayId: 'argentina' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1938,
    label: 'Historical 1938 FIFA World Cup (France · Straight Knockout)',
    description: 'Authentic 1938 World Cup Round of 16 bracket from Wikipedia (no group stage).',
    hostIds: ['france'],
    teamCount: 16,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote:
      '1938 Procedure: Straight knockout tournament (historically Sweden received a bye after Austria withdrew following the Anschluss).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'R16', homeId: 'switzerland', awayId: 'germany' },
      { stage: 'R16', homeId: 'hungary', awayId: 'dutch_east_indies' },
      { stage: 'R16', homeId: 'sweden', awayId: 'austria', walkoverWinner: 'HOME' },
      { stage: 'R16', homeId: 'cuba', awayId: 'romania' },
      { stage: 'R16', homeId: 'france', awayId: 'belgium' },
      { stage: 'R16', homeId: 'italy', awayId: 'norway' },
      { stage: 'R16', homeId: 'brazil', awayId: 'poland' },
      { stage: 'R16', homeId: 'czechoslovakia', awayId: 'netherlands' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1950,
    label: 'Historical 1950 FIFA World Cup (Brazil · 13 Teams)',
    description: 'Authentic 1950 First-Round groups followed by the 4-team Final Round-Robin Group.',
    hostIds: ['brazil'],
    teamCount: 13,
    finalsFormat: 'FINAL_GROUP_STAGE',
    procedureNote:
      '1950 Procedure: 4 First-Round group winners advance to a 4-team Final Round-Robin Group to decide Champions (no knockout final — the Maracanazo format).',
    groups: [
      { name: 'Group 1', nationIds: ['brazil', 'yugoslavia', 'switzerland', 'mexico'] },
      { name: 'Group 2', nationIds: ['spain', 'england', 'chile', 'usa'] },
      { name: 'Group 3', nationIds: ['sweden', 'italy', 'paraguay'] },
      { name: 'Group 4', nationIds: ['uruguay', 'bolivia'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1954,
    label: 'Historical 1954 FIFA World Cup (Switzerland · 16 Teams)',
    description: 'Authentic 1954 World Cup Groups 1–4 in Switzerland (unplayed).',
    hostIds: ['switzerland'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Two seeds face two unseeded sides. Level scores go to extra time. A tie for the qualifying place requires a playoff.',
    groups: [
      { name: 'Group 1', nationIds: ['brazil', 'france', 'yugoslavia', 'mexico'] },
      { name: 'Group 2', nationIds: ['hungary', 'turkey', 'west_germany', 'south_korea'] },
      { name: 'Group 3', nationIds: ['uruguay', 'austria', 'czechoslovakia', 'scotland'] },
      { name: 'Group 4', nationIds: ['england', 'italy', 'switzerland', 'belgium'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1958,
    label: 'Historical 1958 FIFA World Cup (Sweden · 16 Teams)',
    description: 'Authentic 1958 Finals groups in Sweden (unplayed).',
    hostIds: ['sweden'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1958 Procedure: 4 groups of 4 -> Top 2 per group advance to Quarter-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['west_germany', 'czechoslovakia', 'n_ireland', 'argentina'] },
      { name: 'Group 2', nationIds: ['france', 'yugoslavia', 'paraguay', 'scotland'] },
      { name: 'Group 3', nationIds: ['sweden', 'wales', 'hungary', 'mexico'] },
      { name: 'Group 4', nationIds: ['brazil', 'ussr', 'england', 'austria'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1962,
    label: 'Historical 1962 FIFA World Cup (Chile · 16 Teams)',
    description: 'Authentic 1962 World Cup Groups 1–4 in Chile (unplayed).',
    hostIds: ['chile'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1962 Procedure: 4 groups of 4 -> Top 2 per group advance to Quarter-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['ussr', 'yugoslavia', 'colombia', 'uruguay'] },
      { name: 'Group 2', nationIds: ['west_germany', 'chile', 'italy', 'switzerland'] },
      { name: 'Group 3', nationIds: ['brazil', 'czechoslovakia', 'mexico', 'spain'] },
      { name: 'Group 4', nationIds: ['hungary', 'england', 'argentina', 'bulgaria'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1966,
    label: 'Historical 1966 FIFA World Cup (England · 16 Teams)',
    description: 'Authentic 1966 Finals groups in England (unplayed).',
    hostIds: ['england'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1966 Procedure: 4 groups of 4 -> Top 2 per group advance to Quarter-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['england', 'uruguay', 'mexico', 'france'] },
      { name: 'Group 2', nationIds: ['west_germany', 'argentina', 'spain', 'switzerland'] },
      { name: 'Group 3', nationIds: ['portugal', 'hungary', 'brazil', 'bulgaria'] },
      { name: 'Group 4', nationIds: ['ussr', 'north_korea', 'italy', 'chile'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1970,
    label: 'Historical 1970 FIFA World Cup (Mexico · 16 Teams)',
    description: 'Authentic 1970 Finals groups in Mexico (unplayed).',
    hostIds: ['mexico'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1970 Procedure: 4 groups of 4 -> Top 2 per group advance to Quarter-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['ussr', 'mexico', 'belgium', 'el_salvador'] },
      { name: 'Group 2', nationIds: ['italy', 'sweden', 'uruguay', 'israel'] },
      { name: 'Group 3', nationIds: ['brazil', 'england', 'czechoslovakia', 'romania'] },
      { name: 'Group 4', nationIds: ['west_germany', 'peru', 'bulgaria', 'morocco'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1974,
    label: 'Historical 1974 FIFA World Cup (West Germany · 16 Teams)',
    description: 'Authentic 1974 First-Round groups followed by the 2x4 Second Group Stage.',
    hostIds: ['west_germany'],
    teamCount: 16,
    finalsFormat: 'SECOND_GROUP_STAGE_2X4',
    procedureNote:
      '1974 Procedure: 4 First-Round groups -> Top 2 per group advance to Second Group Stage (2 groups of 4); Second-Stage winners meet directly in the Final, runners-up play 3rd Place.',
    groups: [
      { name: 'Group 1', nationIds: ['east_germany', 'west_germany', 'chile', 'australia'] },
      { name: 'Group 2', nationIds: ['brazil', 'yugoslavia', 'scotland', 'zaire'] },
      { name: 'Group 3', nationIds: ['netherlands', 'sweden', 'bulgaria', 'uruguay'] },
      { name: 'Group 4', nationIds: ['poland', 'argentina', 'italy', 'haiti'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1978,
    label: 'Historical 1978 FIFA World Cup (Argentina · 16 Teams)',
    description: 'Authentic 1978 First-Round groups followed by the 2x4 Second Group Stage.',
    hostIds: ['argentina'],
    teamCount: 16,
    finalsFormat: 'SECOND_GROUP_STAGE_2X4',
    procedureNote:
      '1978 Procedure: 4 First-Round groups -> Top 2 per group advance to Second Group Stage (2 groups of 4); Second-Stage winners meet directly in the Final, runners-up play 3rd Place.',
    groups: [
      { name: 'Group 1', nationIds: ['italy', 'argentina', 'france', 'hungary'] },
      { name: 'Group 2', nationIds: ['poland', 'west_germany', 'tunisia', 'mexico'] },
      { name: 'Group 3', nationIds: ['austria', 'brazil', 'spain', 'sweden'] },
      { name: 'Group 4', nationIds: ['peru', 'netherlands', 'scotland', 'iran'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1982,
    label: 'Historical 1982 FIFA World Cup (Spain · 24 Teams)',
    description: 'Authentic 1982 First-Round Groups 1–6 feeding the 4x3 Second Group Stage.',
    hostIds: ['spain'],
    teamCount: 24,
    finalsFormat: 'SECOND_GROUP_STAGE_4X3',
    procedureNote:
      '1982 Procedure: 6 First-Round groups of 4 -> Top 2 advance to Second Group Stage (4 groups of 3); the 4 Second-Stage winners advance to the Semi-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['poland', 'italy', 'cameroon', 'peru'] },
      { name: 'Group 2', nationIds: ['west_germany', 'austria', 'algeria', 'chile'] },
      { name: 'Group 3', nationIds: ['belgium', 'argentina', 'hungary', 'el_salvador'] },
      { name: 'Group 4', nationIds: ['england', 'france', 'czechoslovakia', 'kuwait'] },
      { name: 'Group 5', nationIds: ['n_ireland', 'spain', 'yugoslavia', 'honduras'] },
      { name: 'Group 6', nationIds: ['brazil', 'ussr', 'scotland', 'new_zealand'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1986,
    label: 'Historical 1986 FIFA World Cup (Mexico · 24 Teams)',
    description: 'Authentic 1986 World Cup Groups A–F in Mexico (all unplayed).',
    hostIds: ['mexico'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1986 Procedure: 6 groups of 4 -> Top 2 + 4 best 3rd-placed teams advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['argentina', 'italy', 'bulgaria', 'south_korea'] },
      { name: 'Group B', nationIds: ['mexico', 'paraguay', 'belgium', 'iraq'] },
      { name: 'Group C', nationIds: ['ussr', 'france', 'hungary', 'canada'] },
      { name: 'Group D', nationIds: ['brazil', 'spain', 'n_ireland', 'algeria'] },
      { name: 'Group E', nationIds: ['denmark', 'west_germany', 'uruguay', 'scotland'] },
      { name: 'Group F', nationIds: ['morocco', 'england', 'poland', 'portugal'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1990,
    label: 'Historical 1990 FIFA World Cup (Italy · 24 Teams)',
    description: 'Authentic 1990 World Cup Groups A–F in Italy (all unplayed).',
    hostIds: ['italy'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1990 Procedure: 6 groups of 4 -> Top 2 + 4 best 3rd-placed teams advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['italy', 'czechoslovakia', 'austria', 'usa'] },
      { name: 'Group B', nationIds: ['cameroon', 'romania', 'argentina', 'ussr'] },
      { name: 'Group C', nationIds: ['brazil', 'costa_rica', 'scotland', 'sweden'] },
      { name: 'Group D', nationIds: ['west_germany', 'yugoslavia', 'colombia', 'uae'] },
      { name: 'Group E', nationIds: ['spain', 'belgium', 'uruguay', 'south_korea'] },
      { name: 'Group F', nationIds: ['england', 'ireland', 'netherlands', 'egypt'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1994,
    label: 'Historical 1994 FIFA World Cup (USA · 24 Teams)',
    description: 'Authentic 1994 World Cup Groups A–F in the United States (all unplayed).',
    hostIds: ['usa'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1994 Procedure: 6 groups of 4 -> Top 2 + 4 best 3rd-placed teams advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['romania', 'switzerland', 'usa', 'colombia'] },
      { name: 'Group B', nationIds: ['brazil', 'sweden', 'russia', 'cameroon'] },
      { name: 'Group C', nationIds: ['germany', 'spain', 'south_korea', 'bolivia'] },
      { name: 'Group D', nationIds: ['nigeria', 'bulgaria', 'argentina', 'greece'] },
      { name: 'Group E', nationIds: ['mexico', 'ireland', 'italy', 'norway'] },
      { name: 'Group F', nationIds: ['netherlands', 'saudi_arabia', 'belgium', 'morocco'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 1998,
    label: 'Historical 1998 FIFA World Cup (France · 32 Teams)',
    description: 'Authentic 1998 World Cup Groups A–H in France (first 32-team edition).',
    hostIds: ['france'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '1998 Procedure: First 32-team World Cup (8 groups of 4 -> Top 2 advance to Round of 16).',
    groups: [
      { name: 'Group A', nationIds: ['brazil', 'morocco', 'norway', 'scotland'] },
      { name: 'Group B', nationIds: ['austria', 'cameroon', 'chile', 'italy'] },
      { name: 'Group C', nationIds: ['denmark', 'france', 'saudi_arabia', 'south_africa'] },
      { name: 'Group D', nationIds: ['bulgaria', 'nigeria', 'paraguay', 'spain'] },
      { name: 'Group E', nationIds: ['belgium', 'mexico', 'netherlands', 'south_korea'] },
      { name: 'Group F', nationIds: ['germany', 'iran', 'usa', 'serbia_montenegro'] },
      { name: 'Group G', nationIds: ['colombia', 'england', 'romania', 'tunisia'] },
      { name: 'Group H', nationIds: ['argentina', 'croatia', 'jamaica', 'japan'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2002,
    label: 'Historical 2002 FIFA World Cup (South Korea & Japan · 32 Teams)',
    description: 'Authentic 2002 World Cup Groups A–H in South Korea & Japan.',
    hostIds: ['south_korea', 'japan'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '2002 Procedure: Co-hosted by South Korea & Japan; 8 groups of 4 -> Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['denmark', 'france', 'senegal', 'uruguay'] },
      { name: 'Group B', nationIds: ['paraguay', 'slovenia', 'south_africa', 'spain'] },
      { name: 'Group C', nationIds: ['brazil', 'china', 'costa_rica', 'turkey'] },
      { name: 'Group D', nationIds: ['poland', 'portugal', 'south_korea', 'usa'] },
      { name: 'Group E', nationIds: ['cameroon', 'germany', 'ireland', 'saudi_arabia'] },
      { name: 'Group F', nationIds: ['argentina', 'england', 'nigeria', 'sweden'] },
      { name: 'Group G', nationIds: ['croatia', 'ecuador', 'italy', 'mexico'] },
      { name: 'Group H', nationIds: ['belgium', 'japan', 'russia', 'tunisia'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2006,
    label: 'Historical 2006 FIFA World Cup (Germany · 32 Teams)',
    description: 'Authentic 2006 World Cup Groups A–H in Germany (all unplayed).',
    hostIds: ['germany'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '2006 Procedure: 8 groups of 4 -> Top 2 advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['costa_rica', 'ecuador', 'germany', 'poland'] },
      { name: 'Group B', nationIds: ['england', 'paraguay', 'sweden', 'trinidad_tobago'] },
      { name: 'Group C', nationIds: ['argentina', 'ivory_coast', 'netherlands', 'serbia_montenegro'] },
      { name: 'Group D', nationIds: ['angola', 'iran', 'mexico', 'portugal'] },
      { name: 'Group E', nationIds: ['czechia', 'ghana', 'italy', 'usa'] },
      { name: 'Group F', nationIds: ['australia', 'brazil', 'croatia', 'japan'] },
      { name: 'Group G', nationIds: ['france', 'south_korea', 'switzerland', 'togo'] },
      { name: 'Group H', nationIds: ['saudi_arabia', 'spain', 'tunisia', 'ukraine'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2010,
    label: 'Historical 2010 FIFA World Cup (South Africa · 32 Teams)',
    description: 'Authentic 2010 World Cup Groups A–H in South Africa (all unplayed).',
    hostIds: ['south_africa'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '2010 Procedure: First African World Cup; 8 groups of 4 -> Top 2 advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['france', 'mexico', 'south_africa', 'uruguay'] },
      { name: 'Group B', nationIds: ['argentina', 'greece', 'nigeria', 'south_korea'] },
      { name: 'Group C', nationIds: ['algeria', 'england', 'slovenia', 'usa'] },
      { name: 'Group D', nationIds: ['australia', 'germany', 'ghana', 'serbia'] },
      { name: 'Group E', nationIds: ['cameroon', 'denmark', 'japan', 'netherlands'] },
      { name: 'Group F', nationIds: ['italy', 'new_zealand', 'paraguay', 'slovakia'] },
      { name: 'Group G', nationIds: ['brazil', 'ivory_coast', 'north_korea', 'portugal'] },
      { name: 'Group H', nationIds: ['chile', 'honduras', 'spain', 'switzerland'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2014,
    label: 'Historical 2014 FIFA World Cup (Brazil · 32 Teams)',
    description: 'Authentic 2014 World Cup Groups A–H in Brazil (all unplayed).',
    hostIds: ['brazil'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: '2014 Procedure: 8 groups of 4 -> Top 2 advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['brazil', 'cameroon', 'croatia', 'mexico'] },
      { name: 'Group B', nationIds: ['australia', 'chile', 'netherlands', 'spain'] },
      { name: 'Group C', nationIds: ['colombia', 'greece', 'ivory_coast', 'japan'] },
      { name: 'Group D', nationIds: ['costa_rica', 'england', 'italy', 'uruguay'] },
      { name: 'Group E', nationIds: ['ecuador', 'france', 'honduras', 'switzerland'] },
      { name: 'Group F', nationIds: ['argentina', 'bosnia', 'iran', 'nigeria'] },
      { name: 'Group G', nationIds: ['germany', 'ghana', 'portugal', 'usa'] },
      { name: 'Group H', nationIds: ['algeria', 'belgium', 'russia', 'south_korea'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2018,
    label: 'Historical 2018 FIFA World Cup Finals (Russia · 32 Teams)',
    description: 'Authentic 2018 World Cup Groups A–H (all fixtures unplayed).',
    hostIds: ['russia'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    groups: [
      { name: 'Group A', nationIds: ['russia', 'saudi_arabia', 'egypt', 'uruguay'] },
      { name: 'Group B', nationIds: ['portugal', 'spain', 'morocco', 'iran'] },
      { name: 'Group C', nationIds: ['france', 'australia', 'peru', 'denmark'] },
      { name: 'Group D', nationIds: ['argentina', 'iceland', 'croatia', 'nigeria'] },
      { name: 'Group E', nationIds: ['brazil', 'switzerland', 'costa_rica', 'serbia'] },
      { name: 'Group F', nationIds: ['germany', 'mexico', 'sweden', 'south_korea'] },
      { name: 'Group G', nationIds: ['belgium', 'panama', 'tunisia', 'england'] },
      { name: 'Group H', nationIds: ['poland', 'senegal', 'colombia', 'japan'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2022,
    label: 'Historical 2022 FIFA World Cup Finals (Qatar · 32 Teams)',
    description: 'Authentic 2022 World Cup Groups A–H (all fixtures unplayed).',
    hostIds: ['qatar'],
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    pots: [
      ['qatar', 'brazil', 'belgium', 'france', 'argentina', 'england', 'spain', 'portugal'],
      ['mexico', 'netherlands', 'denmark', 'germany', 'uruguay', 'switzerland', 'usa', 'croatia'],
      ['senegal', 'iran', 'japan', 'morocco', 'serbia', 'poland', 'south_korea', 'tunisia'],
      ['cameroon', 'canada', 'ecuador', 'saudi_arabia', 'ghana', 'wales', 'costa_rica', 'australia'],
    ],
    groups: [
      { name: 'Group A', nationIds: ['qatar', 'ecuador', 'senegal', 'netherlands'] },
      { name: 'Group B', nationIds: ['england', 'iran', 'usa', 'wales'] },
      { name: 'Group C', nationIds: ['argentina', 'saudi_arabia', 'mexico', 'poland'] },
      { name: 'Group D', nationIds: ['france', 'australia', 'denmark', 'tunisia'] },
      { name: 'Group E', nationIds: ['spain', 'costa_rica', 'germany', 'japan'] },
      { name: 'Group F', nationIds: ['belgium', 'canada', 'morocco', 'croatia'] },
      { name: 'Group G', nationIds: ['brazil', 'serbia', 'switzerland', 'cameroon'] },
      { name: 'Group H', nationIds: ['portugal', 'ghana', 'uruguay', 'south_korea'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'WORLD_CUP',
    year: 2026,
    label: 'Historical 2026 FIFA World Cup Finals (USA / Canada / Mexico · 48 Teams)',
    description: 'Authentic 2026 World Cup Groups A–L and official 4-pot draw (all fixtures unplayed).',
    hostIds: ['mexico', 'canada', 'usa'],
    teamCount: 48,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote:
      '2026 Procedure: First 48-team World Cup (12 groups of 4 -> Top 2 + 8 best 3rd-placed teams advance to Round of 32). Co-hosts anchored in A1 (Mexico), B1 (Canada), and D1 (USA).',
    pots: [
      ['canada', 'mexico', 'usa', 'spain', 'argentina', 'france', 'england', 'brazil', 'portugal', 'netherlands', 'belgium', 'germany'],
      ['croatia', 'morocco', 'colombia', 'uruguay', 'switzerland', 'japan', 'senegal', 'iran', 'south_korea', 'ecuador', 'austria', 'australia'],
      ['norway', 'panama', 'egypt', 'algeria', 'scotland', 'paraguay', 'tunisia', 'ivory_coast', 'uzbekistan', 'qatar', 'saudi_arabia', 'south_africa'],
      ['jordan', 'cape_verde', 'ghana', 'curacao', 'haiti', 'new_zealand', 'czechia', 'bosnia', 'turkey', 'sweden', 'iraq', 'dr_congo'],
    ],
    groups: [
      { name: 'Group A', nationIds: ['mexico', 'south_africa', 'south_korea', 'czechia'] },
      { name: 'Group B', nationIds: ['canada', 'bosnia', 'qatar', 'switzerland'] },
      { name: 'Group C', nationIds: ['brazil', 'morocco', 'haiti', 'scotland'] },
      { name: 'Group D', nationIds: ['usa', 'paraguay', 'australia', 'turkey'] },
      { name: 'Group E', nationIds: ['germany', 'curacao', 'ivory_coast', 'ecuador'] },
      { name: 'Group F', nationIds: ['netherlands', 'japan', 'sweden', 'tunisia'] },
      { name: 'Group G', nationIds: ['belgium', 'egypt', 'iran', 'new_zealand'] },
      { name: 'Group H', nationIds: ['spain', 'cape_verde', 'saudi_arabia', 'uruguay'] },
      { name: 'Group I', nationIds: ['france', 'senegal', 'iraq', 'norway'] },
      { name: 'Group J', nationIds: ['argentina', 'algeria', 'austria', 'jordan'] },
      { name: 'Group K', nationIds: ['portugal', 'dr_congo', 'uzbekistan', 'colombia'] },
      { name: 'Group L', nationIds: ['england', 'croatia', 'ghana', 'panama'] },
    ],
  },

  // === UEFA EUROPEAN CHAMPIONSHIP FINALS (ALL 17 EDITIONS: 1960–2024) ===
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1960,
    label: 'Historical UEFA Euro 1960 Finals (France · 4-Team Knockout)',
    description: 'Authentic 1960 European Nations Cup 4-team Semi-Finals in France.',
    hostIds: ['france'],
    teamCount: 4,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote: 'Euro 1960 Procedure: 4-team straight knockout Finals (Semi-Finals -> 3rd Place & Final).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'SF', homeId: 'ussr', awayId: 'czechoslovakia' },
      { stage: 'SF', homeId: 'yugoslavia', awayId: 'france' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1964,
    label: 'Historical UEFA Euro 1964 Finals (Spain · 4-Team Knockout)',
    description: 'Authentic 1964 European Nations Cup 4-team Semi-Finals in Spain.',
    hostIds: ['spain'],
    teamCount: 4,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote: 'Euro 1964 Procedure: 4-team straight knockout Finals (Semi-Finals -> 3rd Place & Final).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'SF', homeId: 'ussr', awayId: 'denmark' },
      { stage: 'SF', homeId: 'spain', awayId: 'hungary' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1968,
    label: 'Historical UEFA Euro 1968 Finals (Italy · 4-Team Knockout)',
    description: 'Authentic 1968 UEFA Euro 4-team Semi-Finals in Italy.',
    hostIds: ['italy'],
    teamCount: 4,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote: 'Euro 1968 Procedure: 4-team straight knockout Finals (Semi-Finals -> 3rd Place & Final).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'SF', homeId: 'italy', awayId: 'ussr' },
      { stage: 'SF', homeId: 'yugoslavia', awayId: 'england' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1972,
    label: 'Historical UEFA Euro 1972 Finals (Belgium · 4-Team Knockout)',
    description: 'Authentic 1972 UEFA Euro 4-team Semi-Finals in Belgium.',
    hostIds: ['belgium'],
    teamCount: 4,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote: 'Euro 1972 Procedure: 4-team straight knockout Finals (Semi-Finals -> 3rd Place & Final).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'SF', homeId: 'west_germany', awayId: 'belgium' },
      { stage: 'SF', homeId: 'ussr', awayId: 'hungary' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1976,
    label: 'Historical UEFA Euro 1976 Finals (Yugoslavia · 4-Team Knockout)',
    description: 'Authentic 1976 UEFA Euro 4-team Semi-Finals in Yugoslavia.',
    hostIds: ['yugoslavia'],
    teamCount: 4,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    procedureNote: 'Euro 1976 Procedure: Final 4-team straight knockout Euro Finals (Semi-Finals -> 3rd Place & Final).',
    groups: [],
    initialKnockoutPairs: [
      { stage: 'SF', homeId: 'czechoslovakia', awayId: 'netherlands' },
      { stage: 'SF', homeId: 'west_germany', awayId: 'yugoslavia' },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1980,
    label: 'Historical UEFA Euro 1980 Finals (Italy · 8 Teams)',
    description: 'Authentic Euro 1980 Groups 1–2 where winners met straight in the Final.',
    hostIds: ['italy'],
    teamCount: 8,
    finalsFormat: 'WINNERS_TO_FINAL',
    procedureNote:
      'Euro 1980 Procedure: First 8-team Euros (2 groups of 4); group winners go straight to the Final, runners-up play the 3rd-Place Match (no Semi-Finals).',
    groups: [
      { name: 'Group 1', nationIds: ['west_germany', 'czechoslovakia', 'netherlands', 'greece'] },
      { name: 'Group 2', nationIds: ['belgium', 'italy', 'england', 'spain'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1984,
    label: 'Historical UEFA Euro 1984 Finals (France · 8 Teams)',
    description: 'Authentic Euro 1984 Groups 1–2 in France.',
    hostIds: ['france'],
    teamCount: 8,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 1984 Procedure: 2 groups of 4 -> Top 2 per group advance to Semi-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['france', 'denmark', 'belgium', 'yugoslavia'] },
      { name: 'Group 2', nationIds: ['spain', 'portugal', 'west_germany', 'romania'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1988,
    label: 'Historical UEFA Euro 1988 Finals (West Germany · 8 Teams)',
    description: 'Authentic Euro 1988 Groups 1–2 in West Germany.',
    hostIds: ['west_germany'],
    teamCount: 8,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 1988 Procedure: 2 groups of 4 -> Top 2 per group advance to Semi-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['west_germany', 'italy', 'spain', 'denmark'] },
      { name: 'Group 2', nationIds: ['ussr', 'netherlands', 'ireland', 'england'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1992,
    label: 'Historical UEFA Euro 1992 Finals (Sweden · 8 Teams)',
    description: 'Authentic Euro 1992 Groups 1–2 in Sweden (CIS replaced USSR; Denmark replaced Yugoslavia).',
    hostIds: ['sweden'],
    teamCount: 8,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 1992 Procedure: 2 groups of 4 -> Top 2 per group advance to Semi-Finals.',
    groups: [
      { name: 'Group 1', nationIds: ['sweden', 'denmark', 'france', 'england'] },
      { name: 'Group 2', nationIds: ['netherlands', 'germany', 'scotland', 'cis'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 1996,
    label: 'Historical UEFA Euro 1996 Finals (England · 16 Teams)',
    description: 'Authentic Euro 1996 Groups A–D in England (first 16-team edition).',
    hostIds: ['england'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 1996 Procedure: First 16-team Euros (4 groups of 4 -> Top 2 advance to Quarter-Finals).',
    groups: [
      { name: 'Group A', nationIds: ['england', 'netherlands', 'scotland', 'switzerland'] },
      { name: 'Group B', nationIds: ['france', 'spain', 'bulgaria', 'romania'] },
      { name: 'Group C', nationIds: ['germany', 'czechia', 'italy', 'russia'] },
      { name: 'Group D', nationIds: ['portugal', 'croatia', 'denmark', 'turkey'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2000,
    label: 'Historical UEFA Euro 2000 Finals (Belgium & Netherlands · 16 Teams)',
    description: 'Authentic Euro 2000 Groups A–D (first co-hosted European Championship).',
    hostIds: ['belgium', 'netherlands'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2000 Procedure: Co-hosted by Belgium & Netherlands; 4 groups of 4 -> Quarter-Finals.',
    groups: [
      { name: 'Group A', nationIds: ['england', 'germany', 'portugal', 'romania'] },
      { name: 'Group B', nationIds: ['belgium', 'italy', 'sweden', 'turkey'] },
      { name: 'Group C', nationIds: ['serbia_montenegro', 'norway', 'slovenia', 'spain'] },
      { name: 'Group D', nationIds: ['czechia', 'denmark', 'france', 'netherlands'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2004,
    label: 'Historical UEFA Euro 2004 Finals (Portugal · 16 Teams)',
    description: 'Authentic Euro 2004 Groups A–D in Portugal.',
    hostIds: ['portugal'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2004 Procedure: 4 groups of 4 -> Top 2 advance to Quarter-Finals.',
    groups: [
      { name: 'Group A', nationIds: ['portugal', 'greece', 'russia', 'spain'] },
      { name: 'Group B', nationIds: ['croatia', 'england', 'france', 'switzerland'] },
      { name: 'Group C', nationIds: ['bulgaria', 'denmark', 'italy', 'sweden'] },
      { name: 'Group D', nationIds: ['czechia', 'germany', 'latvia', 'netherlands'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2008,
    label: 'Historical UEFA Euro 2008 Finals (Austria & Switzerland · 16 Teams)',
    description: 'Authentic Euro 2008 Groups A–D in Austria & Switzerland.',
    hostIds: ['austria', 'switzerland'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2008 Procedure: 4 groups of 4 -> Top 2 advance to Quarter-Finals.',
    groups: [
      { name: 'Group A', nationIds: ['switzerland', 'czechia', 'portugal', 'turkey'] },
      { name: 'Group B', nationIds: ['austria', 'croatia', 'germany', 'poland'] },
      { name: 'Group C', nationIds: ['netherlands', 'italy', 'romania', 'france'] },
      { name: 'Group D', nationIds: ['greece', 'sweden', 'spain', 'russia'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2012,
    label: 'Historical UEFA Euro 2012 Finals (Poland & Ukraine · 16 Teams)',
    description: 'Authentic Euro 2012 Groups A–D in Poland & Ukraine.',
    hostIds: ['poland', 'ukraine'],
    teamCount: 16,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2012 Procedure: 4 groups of 4 -> Top 2 advance to Quarter-Finals.',
    groups: [
      { name: 'Group A', nationIds: ['poland', 'greece', 'russia', 'czechia'] },
      { name: 'Group B', nationIds: ['netherlands', 'denmark', 'germany', 'portugal'] },
      { name: 'Group C', nationIds: ['spain', 'italy', 'ireland', 'croatia'] },
      { name: 'Group D', nationIds: ['ukraine', 'sweden', 'england', 'france'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2016,
    label: 'Historical UEFA Euro 2016 Finals (France · 24 Teams)',
    description: 'Authentic Euro 2016 Groups A–F in France (first 24-team edition).',
    hostIds: ['france'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2016 Procedure: First 24-team Euros (6 groups of 4 -> Top 2 + 4 best 3rd-placed teams to Round of 16).',
    groups: [
      { name: 'Group A', nationIds: ['france', 'romania', 'albania', 'switzerland'] },
      { name: 'Group B', nationIds: ['england', 'russia', 'wales', 'slovakia'] },
      { name: 'Group C', nationIds: ['germany', 'ukraine', 'poland', 'n_ireland'] },
      { name: 'Group D', nationIds: ['spain', 'czechia', 'turkey', 'croatia'] },
      { name: 'Group E', nationIds: ['belgium', 'italy', 'ireland', 'sweden'] },
      { name: 'Group F', nationIds: ['portugal', 'iceland', 'austria', 'hungary'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2020,
    label: 'Historical UEFA Euro 2020 Finals (Pan-European · 24 Teams)',
    description: 'Authentic Euro 2020 Groups A–F across 11 European host cities (Wembley Final).',
    hostIds: ['england'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2020 Procedure: 6 groups of 4 -> Top 2 + 4 best 3rd-placed teams advance to Round of 16.',
    groups: [
      { name: 'Group A', nationIds: ['turkey', 'italy', 'wales', 'switzerland'] },
      { name: 'Group B', nationIds: ['denmark', 'finland', 'belgium', 'russia'] },
      { name: 'Group C', nationIds: ['netherlands', 'ukraine', 'austria', 'north_macedonia'] },
      { name: 'Group D', nationIds: ['england', 'croatia', 'scotland', 'czechia'] },
      { name: 'Group E', nationIds: ['spain', 'sweden', 'poland', 'slovakia'] },
      { name: 'Group F', nationIds: ['hungary', 'portugal', 'france', 'germany'] },
    ],
  },
  {
    mode: 'FINALS',
    competition: 'EUROS',
    year: 2024,
    label: 'Historical UEFA Euro 2024 Finals (Germany · 24 Teams)',
    description: 'Authentic Euro 2024 Groups A–F (all fixtures unplayed).',
    hostIds: ['germany'],
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    procedureNote: 'Euro 2024 Procedure: 6 groups of 4 -> Top 2 + 4 best 3rd-placed teams advance to Round of 16.',
    pots: [
      ['germany', 'portugal', 'france', 'spain', 'belgium', 'england'],
      ['hungary', 'turkey', 'romania', 'denmark', 'albania', 'austria'],
      ['netherlands', 'scotland', 'croatia', 'slovenia', 'slovakia', 'czechia'],
      ['italy', 'serbia', 'switzerland', 'poland', 'ukraine', 'georgia'],
    ],
    groups: [
      { name: 'Group A', nationIds: ['germany', 'scotland', 'hungary', 'switzerland'] },
      { name: 'Group B', nationIds: ['spain', 'croatia', 'italy', 'albania'] },
      { name: 'Group C', nationIds: ['england', 'denmark', 'slovenia', 'serbia'] },
      { name: 'Group D', nationIds: ['france', 'netherlands', 'austria', 'poland'] },
      { name: 'Group E', nationIds: ['belgium', 'slovakia', 'romania', 'ukraine'] },
      { name: 'Group F', nationIds: ['portugal', 'turkey', 'czechia', 'georgia'] },
    ],
  },
  ...CONTINENTAL_FINALS_DRAWS,
  ...EXTRA_CONTINENTAL_FINALS_DRAWS,
  ...REGIONAL_FINALS_DRAWS,
];

// Report the source collection and one-based record, including indirect slots.
const sources:[string,HistoricalDrawSpec[]][]=[
  ['worldCupQualifiers',WORLD_CUP_QUALIFYING_DRAWS],
  ['euroQualifiers',EURO_QUALIFYING_DRAWS],
  ['continentalDraws',CONTINENTAL_QUALIFYING_DRAWS],
  ['continentalDraws',CONTINENTAL_FINALS_DRAWS],
  ['extraContinentalDraws',EXTRA_CONTINENTAL_QUALIFYING_DRAWS],
  ['extraContinentalDraws',EXTRA_CONTINENTAL_FINALS_DRAWS],
  ['regionalDraws',REGIONAL_QUALIFYING_DRAWS],
  ['regionalDraws',REGIONAL_FINALS_DRAWS],
];
for(const [i,pair] of EURO_2028_QUARTERS.entries())
  for(const id of pair) requireNation(id,'euroQualifiers.ts:'+(i+1)+' quarter-final');
for(const [i,draw] of [...CURATED_FINALS_DRAWS,...CURATED_QUALIFYING_DRAWS].entries()){
  const source=sources.find(([,records])=>records.includes(draw));
  validateDraw(draw,(source?source[0]+'.ts:'+(source[1].indexOf(draw)+1):'historicalDraws.ts:'+(i+1))+
    ' '+draw.year+' '+draw.competition+' '+draw.mode);
}

export function getHistoricalQualifyingDraw(
  competition: CompetitionType,
  year: number
): HistoricalQualifyingSpec | null {
  return (
    CURATED_QUALIFYING_DRAWS.find(
      (d) => d.competition === competition && d.year === year
    ) ?? null
  );
}

export function getHistoricalFinalsDraw(
  competition: CompetitionType,
  year: number
): HistoricalFinalsSpec | null {
  return (
    CURATED_FINALS_DRAWS.find(
      (d) => d.competition === competition && d.year === year
    ) ?? null
  );
}

export function getAllCuratedQualifyingDraws(): readonly HistoricalQualifyingSpec[] {
  return CURATED_QUALIFYING_DRAWS;
}

export function getAllCuratedFinalsDraws(): readonly HistoricalFinalsSpec[] {
  return CURATED_FINALS_DRAWS;
}

export function getHistoricalDrawSpec(
  competition: CompetitionType,
  year: number,
  preferQualifying = true
): HistoricalDrawSpec | null {
  if (preferQualifying) {
    return (
      getHistoricalQualifyingDraw(competition, year) ??
      getHistoricalFinalsDraw(competition, year)
    );
  }
  return (
    getHistoricalFinalsDraw(competition, year) ??
    getHistoricalQualifyingDraw(competition, year)
  );
}

export function hasCuratedHistoricalDraw(
  competition: CompetitionType,
  year: number
): { hasQualifying: boolean; hasFinals: boolean } {
  return {
    hasQualifying: Boolean(getHistoricalQualifyingDraw(competition, year)),
    hasFinals: Boolean(getHistoricalFinalsDraw(competition, year)),
  };
}

export function hasHistoricalDraw(competition: CompetitionType, year: number): boolean {
  return supportsHistoricalMode(competition, year);
}

export function supportsHistoricalMode(
  _competition: CompetitionType,
  year: number
): boolean {
  return year <= 2028;
}

const PREDECESSOR_MAP: Record<string, readonly string[]> = {
  germany: ['west_germany', 'east_germany'],
  west_germany: ['germany'],
  russia: ['ussr', 'cis'],
  cis: ['ussr'],
  czechia: ['czechoslovakia'],
  serbia: ['yugoslavia', 'serbia_montenegro'],
  serbia_montenegro: ['yugoslavia'],
  dr_congo: ['zaire'],
  egypt: ['uar'],
  indonesia: ['dutch_east_indies'],
  malaysia: ['malaya'],
  yemen: ['north_yemen', 'south_yemen'],
  vietnam: ['north_vietnam', 'south_vietnam'],
  tanzania: ['tanganyika'],
  ghana: ['gold_coast'],
  benin: ['dahomey'],
  burkina_faso: ['upper_volta'],
  zimbabwe: ['rhodesia'],
  curacao: ['netherlands_antilles'],
  suriname: ['dutch_guiana'],
};

export function matchesHistoricalPredecessor(entryId: string, nationId: string): boolean {
  if (entryId === nationId) return true;
  const preds = PREDECESSOR_MAP[nationId];
  return preds ? preds.includes(entryId) : false;
}

export function getNationLineageIds(nationId: string): string[] {
  const preds = PREDECESSOR_MAP[nationId] ?? [];
  return [...preds, nationId];
}

export interface HistoricalFinalsAppearanceEntry {
  competition: CompetitionType;
  year: number;
  entityId: string;
}

export function getHistoricalFinalsAppearanceEntriesBeforeYear(
  nationId: string,
  year: number,
  skipYearsByComp?: Set<string>
): HistoricalFinalsAppearanceEntry[] {
  const entries: HistoricalFinalsAppearanceEntry[] = [];
  for (const spec of CURATED_FINALS_DRAWS) {
    if (spec.year >= year) continue;
    if (skipYearsByComp?.has(`${spec.competition}_${spec.year}`)) continue;
    const ids = new Set<string>();
    for (const g of spec.groups) {
      for (const id of g.nationIds) ids.add(id);
    }
    if (spec.initialKnockoutPairs) {
      for (const p of spec.initialKnockoutPairs) {
        if (p.homeId) ids.add(p.homeId);
        if (p.awayId) ids.add(p.awayId);
      }
    }
    for (const id of ids) {
      if (matchesHistoricalPredecessor(id, nationId)) {
        entries.push({ competition: spec.competition, year: spec.year, entityId: id });
        break;
      }
    }
  }
  return entries;
}

export function getHistoricalFinalsAppearancesBeforeYear(
  nationId: string,
  year: number,
  skipYearsByComp?: Set<string>
): { worldCup: number; euros: number } {
  let worldCup = 0;
  let euros = 0;
  for (const spec of CURATED_FINALS_DRAWS) {
    if (spec.competition !== 'WORLD_CUP' && spec.competition !== 'EUROS') continue;
    if (spec.year >= year) continue;
    if (skipYearsByComp?.has(`${spec.competition}_${spec.year}`)) continue;
    const ids = new Set<string>();
    for (const g of spec.groups) {
      for (const id of g.nationIds) ids.add(id);
    }
    if (spec.initialKnockoutPairs) {
      for (const p of spec.initialKnockoutPairs) {
        if (p.homeId) ids.add(p.homeId);
        if (p.awayId) ids.add(p.awayId);
      }
    }
    let matched = false;
    for (const id of ids) {
      if (matchesHistoricalPredecessor(id, nationId)) {
        matched = true;
        break;
      }
    }
    if (!matched) continue;
    if (spec.competition === 'WORLD_CUP') worldCup += 1;
    else if (spec.competition === 'EUROS') euros += 1;
  }
  return { worldCup, euros };
}
