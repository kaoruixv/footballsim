import type {ReportProgress} from './timelineProgress';

import type {Club as EngineClub, Command, Score, Settings} from '../engine/club'
export type {Command, Score, Settings} from '../engine/club'
// The historical clock is fixed at creation. The engine calendar can move independently.
export const starts = ['2026-01-01', '2026-07-01'] as const;
export type Start = typeof starts[number];
export {firstStartDate,lastStartDate} from '../engine/club/calendarOrigin'
export const lastCombinedDate = '9998-12-31';
export function catalogueForDate(date:string):Start {
  return date>=starts[1]?starts[1]:starts[0];
}
export type Level = Settings[string];
export type Result = Score & {
  id: string; home: string; away: string; date: string; counts: boolean; round?: number;
};
export type Row = {
  played: number; won: number; drawn: number; lost: number; gf: number; ga: number;
  gd: number; points: number; adjustment: number;
};
// The catalogue projection must preserve identity holds, even without a full profile.
export type ClubPreview = {id:string;name:string;crest?:'png'|'svg';identityReview?:boolean};
export type Entry = {
  members?: ClubPreview[];
  competition: string; title: string; tier: number | null; season: string;
  status: 'provisional_results' | 'retrospective_membership_only' | 'published_draw' | 'league_phase' | 'qualifying_draw' | 'generated';
};
// Combined and standalone club saves use the same selectable catalogue.
export function combinedCompetition(_entry:Entry){return true;}
export type Catalogue = {
  start: Start; associations: Record<string,string>;
  competitions: (Entry & {teams: number; results: number; elo: number; ties: number})[];
};
export type Pack = Entry & {
  continental?: import("../engine/club/global/catalogue").Opening;
  global?: import("../engine/club/global/qualification").GlobalSnapshot;
  start: Start; releaseReady: false; source: string;
  clubs: Record<string, Club>; results: Result[]; standings?: Record<string, Row>;
  rules: Record<string, unknown>; remainingPairs?: [string,string][];
  fixtureRevision?: 'r2-v1' | 'r2-v2'
  opening?: {sources:string[];provisional:string[]; postponed?:{home:string;away:string;round:number}}
  scheduled?: {home:string; away:string; date:string; round:number}[];
  drawn?:string; deductions?:{knownBy:string; club:string; delta:number}[];
  ties?: unknown[]; estimates: Record<string,number>; details: string[];
};
export type Evidence = {asOf: Start; club: string; registrationVerified: false;
  evidence: {player: string; lastSeen: string; birthDate?:string;
    sourceReference?:string; c18Sample?:{appearances:number;starts:number;sub_ins:number;listings:number};
    providerId?:string; sourcePlayerId?:string; affiliationStatus?:string; laterMove?:boolean; position: string|null; source: string}[]};

export const seasonId = (code:string, season:string) => code + '/' + season;
export const matchId = (edition:string, id:string) => edition + '/' + id;

export type Fixture = {
  regeneration?:number
  seededClub?:string
  publishedPairing?:true
  projectedMatchday?:true
  historicalUnknown?:true; gapFallback?:true; publishedDate?:true; neutral?:boolean;
  compact?:import('../engine/club/lightweight').CompactReport;
  players?:import('../engine/management').PlayerReport;
  id:string; home:string; away:string; originalDate?:string; date?:string; counts:boolean;
  round?:number; stage?:string; leg?:number; firstLeg?:string; winner?:string; deciding?:boolean; extraMinutes?:20; directKicks?:boolean; awayGoalsRule?:boolean; drawWinner?:string; noExtraTime?:boolean; tie?:string;
  kickoff?:import('../engine/club/types').Fixture['kickoff'];
  detail?:import('../engine/club/types').Fixture['detail'];
  score?:Score; source:'historical'|'edited'|'simulated'|'scheduled';
};
export type Movement = {club:string; kind:'promotion'|'relegation'|'qualification'; target:string; entry?:string};
export type Edition = {
  deferred?: boolean;
  globalQualification?: import('../engine/club/global/qualification').Award[];
  globalOutcomes?: import('../engine/club/global/qualification').CompactResult[];
  finalPool?:(Row & {club:string})[]; poolWinner?:string;
  pots?:string[][]; performanceSpots?:string[]; entries?: Record<string,string[]>;
  coefficients?:{year:number;clubs:Record<string,number>;associations:Record<string,number>};
  transfers?:{club:string; target:string; stage:string}[];
  splits?:string[][]; periods?:(Row & {club:string})[][]; continentalWinner?:string;
  complete?:boolean; champion?:string; supportersShield?:string; regularSeasonWinner?:string; periodChampions?:Partial<Record<'opening'|'closing',string>>; warnings?:string[];
  competition:string; season:string; calendarEnd?:string; clubs:Record<string,Club>; fixtures:Fixture[];
  table?: (Row & {club:string})[]; movements:Movement[];
};
// The bridge maps C2's native state to these views. Snapshot data must be JSON safe.
export interface ClubEngine<S> {
  version:string;
  create(packs:Pack[], seed:number, settings:Settings, options?:{reserve:Club[];realRosters?:import('../engine/club/realRosters').RealRosters}):S;
  apply(state:S, command:Command, settings:Settings,report?:ReportProgress):S;
  current(state:S, competition:string):Edition;
  history(state:S):Edition[];
  date(state:S):string;
  validate(state:unknown, start:Start, settings:Settings):void;
}

export type Club = EngineClub & {profile?: {
  crest?: 'png'|'svg'; identityReview?: boolean; squad?: 'senior'|'reference';
  elofootballDate?: string; elofootballNative?: number; datedScaleEstimate?: number;
  seasonScaleEstimate?: number; simulationSeed?: number; seedMethod?: 'tier_prior_only'|'results_adjusted_prior';
}};
type List<T> = {date:string; source:string; players:({player:string} & T)[]};
export type Squad = {
  start:Start; club:string;
  seniorRegistrations?:List<{homegrown:boolean}>;
  gameDatabase?:List<{id:string; birthDate:string; nationality:string; positions:string}>;
};
