// The historical clock is fixed at creation. The engine calendar can move independently.
export const starts = ['2026-01-01', '2026-07-01'] as const;
export type Start = typeof starts[number];
export type Level = 'background' | 'detailed';
export type Settings = Record<string, Level>;
export type Score = {hg: number; ag: number; kicks?:[number,number]; regulation?:[number,number]};
export type Club = {
  id: string; name: string; association: string; elo: number | null;
  eloSource?: 'clubelo_previous_close' | 'archive_snapshot';
  eloMarker?: string; eloDate?: string; estimate?:number; placeholder?:boolean;
};
export type Result = Score & {
  id: string; home: string; away: string; date: string; counts: boolean; round?: number;
};
export type Row = {
  played: number; won: number; drawn: number; lost: number; gf: number; ga: number;
  gd: number; points: number; adjustment: number;
};
export type Entry = {
  competition: string; title: string; tier: number | null; season: string;
  status: 'provisional_results' | 'retrospective_membership_only' | 'published_draw' | 'league_phase' | 'qualifying_draw';
};
export type Catalogue = {
  start: Start; associations: Record<string,string>;
  competitions: (Entry & {teams: number; results: number; elo: number; ties: number})[];
};
export type Pack = Entry & {
  start: Start; releaseReady: false; source: string;
  clubs: Record<string, Club>; results: Result[]; standings?: Record<string, Row>;
  rules: Record<string, unknown>; remainingPairs?: [string,string][];
  scheduled?: {home:string; away:string; date:string; round:number}[];
  drawn?:string; deductions?:{knownBy:string; club:string; delta:number}[];
  ties?: unknown[]; estimates: Record<string,number>; details: string[];
};
export type Evidence = {asOf: Start; club: string; registrationVerified: false;
  evidence: {player: string; lastSeen: string; position: string|null; source: string}[]};

export const seasonId = (code:string, season:string) => code + '/' + season;
export const matchId = (edition:string, id:string) => edition + '/' + id;

export type Fixture = {
  id:string; home:string; away:string; date?:string; counts:boolean;
  stage?:string; detail?:{possession:number; xg:[number,number]};
  score?:Score; source:'historical'|'edited'|'simulated'|'scheduled';
};
export type Movement = {club:string; kind:'promotion'|'relegation'|'qualification'; target:string};
export type Edition = {
  transfers?:{club:string; target:string; stage:string}[];
  complete?:boolean; champion?:string; warnings?:string[];
  competition:string; season:string; clubs:Record<string,Club>; fixtures:Fixture[];
  table?: (Row & {club:string})[]; movements:Movement[];
};
export type Command =
  | {type:'edit'; competition:string; season?:string; match:string; score:Score}
  | {type:'simulate'; competition:string; match:string}
  | {type:'advance'; through:string}
  | {type:'rollover'; competition:string};

// The bridge maps C2's native state to these views. Snapshot data must be JSON safe.
export interface ClubEngine<S> {
  version:string;
  create(packs:Pack[], seed:number, settings:Settings, options?:{reserve:Club[]}):S;
  apply(state:S, command:Command, settings:Settings):S;
  current(state:S, competition:string):Edition;
  history(state:S):Edition[];
  date(state:S):string;
  validate(state:unknown, start:Start, settings:Settings):void;
}
