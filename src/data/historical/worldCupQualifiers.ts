import { HistoricalQualifyingSpec } from './types';
import { WORLD_CUP_QUALIFYING_MODERN } from './worldCupQualifiersModern';
import { WORLD_CUP_QUALIFYING_CLASSIC } from './worldCupQualifiersClassic';

export const WORLD_CUP_QUALIFYING_DRAWS: HistoricalQualifyingSpec[] = [
  ...WORLD_CUP_QUALIFYING_MODERN,
  ...WORLD_CUP_QUALIFYING_CLASSIC,
];
