import { CompetitionType, Confederation, FinalsFormatType, QualificationZone } from '../../types';

export interface HistoricalQualGroupSpec {
  fixtures?: [number, number][];
  name: string;
  nationIds: string[];
  directSlots?: number;
  playoffSlots?: number;
  interconfedPlayoffSlots?: number;
  ruleHint?: string;
}

export interface HistoricalQualZoneSpec {
  pots?: string[][];
  potLabels?: string[];
  drawRanks?: Record<string,number>;
  rankDate?: string;
  id: string;
  key: string;
  name: string;
  confederation?: Confederation;
  directSlots: number;
  playoffBerths: number;
  formatLabel: string;
  isDoubleLeg: boolean;
  isKnockoutTies: boolean;
  zoneStageType: NonNullable<QualificationZone['zoneStageType']>;
  currentRound: number;
  totalRounds: number;
  roundLabel: string;
  byeTeamIds?: string[];
  lockedPlayoffIds?: string[];
  groups: HistoricalQualGroupSpec[];
}

export interface HistoricalQualifyingSpec {
  mode: 'QUALIFYING';
  competition: CompetitionType;
  year: number;
  label: string;
  description: string;
  hostIds: string[];
  /** Defending champions or auto-qualified non-host nations (e.g. WC holders 1938–2002). */
  autoQualifiedIds?: string[];
  teamCount: number;
  playoffSlots: number;
  zones: HistoricalQualZoneSpec[];
  /** When true, only specified zones override those confederations and the rest use Era Auto multi-stage qualifiers. */
  supplementRemainingZones?: boolean;
}

export interface HistoricalKnockoutPairSpec {
  stage: 'FINAL' | 'R16' | 'SF';
  homeId: string;
  awayId: string;
  walkoverWinner?: 'HOME' | 'AWAY';
}

export interface HistoricalFinalsSpec {
  mode: 'FINALS';
  competition: CompetitionType;
  year: number;
  label: string;
  description: string;
  hostIds: string[];
  teamCount: number;
  finalsFormat?: FinalsFormatType;
  procedureNote?: string;
  pots?: string[][];
  groups: { name: string; nationIds: string[]; leagueTier?: 'A' | 'B' | 'C' | 'D' }[];
  initialKnockoutPairs?: HistoricalKnockoutPairSpec[];
}

export type HistoricalDrawSpec = HistoricalQualifyingSpec | HistoricalFinalsSpec;
