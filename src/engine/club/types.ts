export type Start = '2026-01-01' | '2026-07-01'
export type Settings = Record<string, 'background' | 'detailed'>
export type Club = {
  id: string; name: string; association: string; elo: number | null
  eloDate?: string; eloSource?: 'clubelo_previous_close' | 'archive_snapshot'; eloMarker?: string
  estimate?: number; placeholder?: boolean
}
export type Score = { hg: number; ag: number; regulation?: [number, number]; kicks?: [number, number] }
export type Pairing = { home: string; away: string }
export type Slot = { club: string } | { tie: string; take: 'winner' | 'loser' }
export type Draw = { id: string; first: Slot; second: Slot; round: string | number; path?: string; drawn?: string }
export type Pack = {
  start: Start; competition: string; title: string; season: string; status: string; tier: number | null
  clubs: Record<string, Club>; estimates?: Record<string, number>
  results: (Pairing & Score & { id: string; date: string; counts: boolean; round?: number })[]
  standings?: Record<string, { adjustment: number }>; deductions?: { club: string; delta: number; knownBy: string }[]
  scheduled?: (Pairing & { date: string; round: number })[]
  ties?: unknown[]; rules?: Record<string, unknown>; round?: string; legs?: number
  legWindows?: string[][]; drawn?: string
}
export type Fixture = Pairing & {
  id: string; stage: string; date: string; counts: boolean; round?: number; neutral?: boolean
  tie?: string; leg?: number; firstLeg?: string; deciding?: boolean; directKicks?: boolean
  score?: Score; winner?: string; source: 'historical' | 'scheduled' | 'simulated' | 'edited'
  detail?: { possession: number; xg: [number, number]; goals: { minute: number; club: string }[] }
}
export type Row = {
  club: string; rank: number; played: number; won: number; drawn: number; lost: number
  gf: number; ga: number; gd: number; points: number; adjustment: number
  awayGoals: number; awayWins: number; oppPoints: number; oppGd: number; oppGf: number
}
export type Criterion = Exclude<keyof Row, 'club' | 'rank'> | 'headPoints' | 'headAwayGoals' | 'headGd' | 'discipline' | 'coefficient'
export type Ranking = {
  points?: [number, number, number]; order?: Criterion[]
  discipline?: Record<string, number>; coefficient?: Record<string, number>
}
export type LeagueRule = Ranking & {
  calendar: 'summer' | 'winter'; legs?: number; size?: number
  split?: { sizes: number[]; legs: number; carry: 'full' | 'half' | 'reset' }
  promotion?: { to: string; automatic: number; playoff?: 4 | 6; semiLegs?: 1 | 2; challenge?: boolean }
}
export type Movement = { club: string; kind: 'promotion' | 'relegation' | 'qualification'; target: string }
export type Edition = {
  competition: string; title: string; season: string; clubs: Record<string, Club>; fixtures: Fixture[]
  table?: Row[]; movements: Movement[]; champion?: string; complete: boolean; warnings: string[]
  transfers?: { club: string; target: string; stage: string }[]
  splits?: string[][]; promoted?: string[]; field?: string[]
}
export type Command =
  | { type: 'edit'; competition: string; season?: string; match: string; score: Score }
  | { type: 'simulate'; competition: string; match: string }
  | { type: 'advance'; through: string }
  | { type: 'rollover'; competition: string }

export type MatchOptions = { homeAdvantage?: number; goalRate?: number; chaos?: number }
export type CupRule = {
  from?: string[]
  rounds: { on: string; legs: 1 | 2; neutral?: boolean; directKicks?: boolean }[]
}
export type Options = MatchOptions & {
  cups?: Record<string, CupRule>
  leagues?: Record<string, LeagueRule>; reserve?: Club[]; estimates?: Record<string, number>
  rankings?: Record<string, Ranking>
  // Pre-integration snapshots without this flag used every loaded club.
  restrictReserve?: boolean
}
export type Inputs = {
  start: Start; seed: number; packs: Pack[]; options: Options; settings: Settings
  date: string; played: string[]; edits: Record<string, Score>
}
export type State = Inputs & { version: string; editions: Edition[]; invalidated: string[] }
