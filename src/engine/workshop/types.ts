import type {Team} from '../../workshop/plan'
export type {Team}
// Workshop v1 archives use "club" as the team ID key in rows and goal events.
export type Score = { hg: number; ag: number; regulation?: [number, number]; kicks?: [number, number] }
export type Pairing = { home: string; away: string }
export type Fixture = Pairing & {
  id: string; stage: string; date: string; originalDate?: string; counts: boolean; round?: number; neutral?: boolean
  tie?: string; leg?: number; firstLeg?: string; deciding?: boolean; directKicks?: boolean; drawWinner?: string; noExtraTime?: boolean
  score?: Score; winner?: string; source: 'historical' | 'scheduled' | 'simulated' | 'edited'
  players?:import('../management').PlayerReport
  detail?: { possession: number; xg: [number, number]; goals: { minute: number; club: string }[] }
}
export type Row = {
  club: string; rank: number; played: number; won: number; drawn: number; lost: number
  gf: number; ga: number; gd: number; points: number; adjustment: number
  awayGoals: number; awayWins: number; oppPoints: number; oppGd: number; oppGf: number
}
export type Criterion = Exclude<keyof Row, 'club' | 'rank'> | 'headPoints' | 'headAwayGoals' | 'headGd' | 'headGoals' | 'headWins' | 'rounding' | 'discipline' | 'coefficient'
export type Ranking = {
  twoClubOrder?: (Criterion|null)[]; points?: [number, number, number]; order?: Criterion[]
  priorHeadOnly?:boolean; headGames?: number; rounding?: Record<string, number>
  discipline?: Record<string, number>; coefficient?: Record<string, number>
}
export type MatchOptions = { homeAdvantage?: number; goalRate?: number; chaos?: number }
