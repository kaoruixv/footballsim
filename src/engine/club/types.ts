export type Start = '2026-01-01' | '2026-07-01'
export type Settings = Record<string, 'background' | 'detailed' | 'database-only'>
export type Club = {
  id: string; name: string; association: string; elo: number | null
  eloDate?: string; eloSource?: 'clubelo_previous_close' | 'archive_snapshot'; eloMarker?: string
  estimate?: number; placeholder?: boolean; simulationElo?:number
  // Future regional packs may supply an approved peer estimate via estimate.
  expansionPrior?: 'peer-v1'
  globalRating?: {status:'estimated';model:'participation-prior-v1';asOf:Start;confidence:'low';sourceIds:string[]}
}
export type Score = { hg: number; ag: number; regulation?: [number, number]; kicks?: [number, number] }
export type Pairing = { home: string; away: string }
export type Slot = { club: string } | { tie: string; take: 'winner' | 'loser' }
export type Draw = { id: string; first: Slot; second: Slot; round: string | number; path?: string; drawn?: string }
export type Pack = {
  continental?: import("./global/catalogue").Opening;
  global?: import("./global/qualification").GlobalSnapshot;
  start: Start; competition: string; title: string; season: string; status: string; tier: number | null
  clubs: Record<string, Club>; estimates?: Record<string, number>
  results: (Pairing & Score & { id: string; date: string; counts: boolean; round?: number })[]
  standings?: Record<string, { adjustment: number }>; deductions?: { club: string; delta: number; knownBy: string }[]
  fixtureRevision?: 'r2-v1' | 'r2-v2'
  opening?: {sources:string[];provisional:string[]; postponed?:{home:string;away:string;round:number}}
  scheduled?: (Pairing & { date: string; round: number })[]
  ties?: unknown[]; rules?: Record<string, unknown>; round?: string; legs?: number
  legWindows?: string[][]; drawn?: string
}
export type Fixture = Pairing & {
  id: string; stage: string; date: string; originalDate?: string; counts: boolean; round?: number; neutral?: boolean
  tie?: string; leg?: number; firstLeg?: string; deciding?: boolean; extraMinutes?: 20; directKicks?: boolean; awayGoalsRule?: boolean; drawWinner?: string; noExtraTime?: boolean
  regeneration?:number
  seededClub?:string
  publishedPairing?:true
  publishedDayGroup?:string
  projectedMatchday?:true
  historicalUnknown?: true;
  gapFallback?: true; publishedDate?: true; score?: Score; winner?: string; source: 'historical' | 'scheduled' | 'simulated' | 'edited'
  kickoff?:{morale:[number,number];survival?:[number,number];fatigue?:[number,number]; plans:Pick<import('../management').TeamPlan,'formation'|'grid'|'switchAt'|'late'|'tactics'>[]; rates:[number,number];extraRates?:[number,number]}
  compact?:import('./lightweight').CompactReport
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
  shootoutBonus?:boolean; phaseWinsOnly?:boolean; priorHeadOnly?:boolean; headGames?: number; rounding?: Record<string, number>
  discipline?: Record<string, number>; coefficient?: Record<string, number>
}
export type Carry = 'full' | 'half' | 'floor' | 'reset' | 'meetings-half' | 'meetings-floor'
export type Promotion = {
  periods?: number[]; eliminatorLegs?: 1 | 2; expansion?: number; combined?: 'cross'|'national'|'regionalTie'|'bestEight'|'runners'|'scotland'|'poland'|'swiss'|'hungary'|'latvia'|'portugal'|'dutch'|'moldova'|'estonia'|'champions'|'bulgaria'|'groupFinal'|'afcGroupRunners'|'afcSaudi'|'ukraine'
  neutralGroupFinal?: boolean; survivalPool?: boolean; koreanExpansion?: boolean; equalFinalExtraTime?: boolean; parallelPlayoff?: boolean; rankDraw90?: boolean
  to: string; automatic: number; playoff?: 4 | 5 | 6; semiLegs?: 1 | 2; finalLegs?: 1 | 2
  higherSeed?: 'after-extra-time' | 'aggregate'; homeFinal?: boolean; automaticGap?: number
  challenge?: boolean; challenges?: number; incumbentFirst?: boolean; challengeLegs?: 1 | 2; challengeKicks?:boolean
  ladder?: number; ladderLegs?: 1 | 2; ladderNeutral?:boolean; includeIncumbent?: boolean
}
export type LeagueRule = Ranking & {
  calendar: 'summer' | 'winter'; legs?: number; size?: number
  feederOnly?: boolean; feederTarget?: string
  split?: { chanceLiga?:boolean; regularRank?:boolean; positions?:number[][]; sizes: number[]; legs: number | number[]; carry: Carry | Carry[]; knockout?: number }
  provisional?: boolean; championship?: 'neutralSix' | 'seededFour' | 'four' | 'tie' | 'periods' | 'titlePool' | 'placement' | 'greekTie' | 'mexican' | 'mls' | 'uslc' | 'usl1' | 'nextpro' | 'chinaRegional' | 'indonesiaTriple'; regionalGroups?:string[][]; relegationTie?: number
  interzone?: string; playout?: { bottom:number; gap:number }; excludeAnnulled?: boolean; opens?: string; closes?: string
  winterBreak?: { after: number; last: string; resume: string }; splitOn?: string
  promotion?: Promotion
}
export type Movement = { club: string; kind: 'promotion' | 'relegation' | 'qualification'; target: string; entry?: string }
export type Edition = {
  globalQualification?: import("./global/qualification").Award[]; globalOutcomes?: import("./global/qualification").CompactResult[];
  competition: string; title: string; season: string; calendarEnd?: string; clubs: Record<string, Club>; fixtures: Fixture[]
  qualificationCup?: import('./qualification').CupOutcome
  // The projected next field has no legal place for these affiliates.
  // No sporting movement or destination can be inferred from a vacancy.
  pendingReserveAdmissions?: string[]
  feederDecision?: { from:string; relegated:string[]; admitted:string[]; playoffClub?:string }
  phaseTables?: Record<string,Row[]>
  supportersShield?: string
  regularSeasonWinner?: string
  south?: {runner?:string; intermediate?:string; middle?:string; order?:string[]; playoff?:string; alternate?:string; periodRunners?:string[]}
  periodChampions?: Partial<Record<'opening'|'closing',string>>
  table?: Row[]; movements: Movement[]; champion?: string; complete: boolean; warnings: string[]
  finalPool?: Row[]; poolWinner?:string
  discipline?: Record<string,number>
  pots?: string[][]; entries?: Record<string,string[]>; performanceSpots?: string[]
  coefficients?: { year:number; clubs:Record<string,number>; associations:Record<string,number> }
  transfers?: { club: string; target: string; stage: string }[]
  continentalWinner?: string; periods?: Row[][]; challenger?: string; deferred?: boolean; splits?: string[][]; promoted?: string[]; field?: string[]
}
export type Command =
  | { type:'completeDomesticSeason'; year:number; backgroundOnly?:boolean }
  | { type:'manage'; club:string; enabled:boolean; selection?:import('./players').ClubPlan }
  | { type: 'edit'; competition: string; season?: string; match: string; score: Score }
  | { type: 'simulate'; competition: string; match: string }
  | { type: 'regenerate'; competition: string; season?:string; match:string; score?:Score }
  | { type:'simulateRound'; competition:string; season:string; group:import('./season').Round }
  | { type:'simulateQualifying'; competition:string; season:string }
  | { type:'simulateUefa'; competition:string; season:string }
  | { type:'simulateCompetition'; competition:string; season:string }
  | { type: 'advance'; through: string }
  | { type: 'advanceSeason'; competition: string; season: string }
  | { type: 'rollover'; competition: string }

export type MatchOptions = {
  survivalPolicy?:'survival-race-v1'
  eloPolicy?:'half-year-v1'|'half-year-v2'|'half-year-v3'|'half-year-v4'|'half-year-v5'|'half-year-v6'|'half-year-v7'|'half-year-v8'|'half-year-v9'|'half-year-v10'|'half-year-v11'|'half-year-v12'|'half-year-v13'|'half-year-v14'|'half-year-v15'|'half-year-v16'
  scoringPolicy?:'club-goals-v1'|'club-goals-v2'|'club-goals-v3'|'club-goals-v4'|'club-goals-v5'|'club-goals-v6'
  extendedShapes?:true; gridPolicy?:'adaptive-v1'; eligibilityPolicy?:'final-parent-v1'; substitutionPolicy?:'starter-first-v1'; naturalPositions?:true; realRosters?:import('./realRosters').RealRosters; homeAdvantage?: number; goalRate?: number; chaos?: number }
export type CupRule = {
  minHostGap?:number; draw?: 'tier'|'pots'|'bracket'
  late?: { round:32|64; source:'top'|'super' }
  special?:boolean; from?: string[]; calendar?: LeagueRule['calendar']; generated?: boolean; previousTop?: number[]; byesToLast16?: number
  rounds: { on: string; legs: 1 | 2; neutral?: boolean; directKicks?: boolean }[]
}
export type RatingSettlement = {date:string; matches:number; changes:Record<string,{before:number;after:number;played:number}>}
export type Options = MatchOptions & {
  registryPolicy?: 'registry-v1'|'registry-v2'
  afcDomesticPolicy?: 'afc-pathways-v1'

  globalPolicy?: 'global-v1'
  fixturePolicy?: 'future-template-v1'
  schedulePolicy?: 'published-2027-v1' | 'published-2027-v2' | 'published-2027-v3'
  geographyPolicy?: 'geography-v1'|'geography-v2'
  rivalryPolicy?: 'city-derby-v1'|'city-derby-v2'
  movementPolicy?: 'verified-movement-v1'
  reservePolicy?: 'reserves-v1' | 'reserves-v2'
  russianCupDraw?: 'opening-field-v1'
  russiaAccess?: 'from-2027-v1'
  domesticPolicy?: 'background-v1' | 'selective-v1' | 'selective-v2' | 'selective-v3' | 'selective-v4' | 'selective-v5' | 'selective-v6' | 'selective-v7' | 'selective-v8' | 'selective-v9'
  historicalCutoff?: string;
  resultPolicy?: 'results-2026-v1'|'europe-v2'|'europe-open-v2'|'europe-v3'|'europe-open-v3'|'europe-v4'|'europe-open-v4'|'europe-v5'|'europe-open-v5'|'europe-v6'|'europe-v7'|'europe-v8'|'europe-open-v8';
  gapFillPolicy?: 'deterministic-v1'|'deterministic-v2';
  // New saves serve existing suspensions on recorded played matches even when no individual report is available.
  suspensionPolicy?:'played-fixture-v1'
  // Detail upgrades cannot introduce an XI into a completed team-only match.
  teamLevelResults?:Record<string,1>
  compactReports?:true
  compactPinned?:Record<string,1>
  coaching?:import('./players').Coaching
  reserveParents?: Record<string,string>
  regions?: Record<string,string>
  postponements?: Record<string,string>
  domesticVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7
  // Edition keys use competition/season. Omitted fields inherit the catalogue.
  regulations?: Record<string, {
    league?: Partial<LeagueRule>; cup?: Partial<CupRule>; ranking?: Ranking
    feederEntrants?: string[]
    // Confirmed domestic promotion admission for this source edition, never an AFC licence.
    promotionAdmissions?: string[]
    // Dated confirmation of the exceptional JFL expansion.
    feederExpansion?: true
    promotionLicensed?: string[]
    // R3-approved season-specific exception. An absent winner is never inferred.
    qualificationNomination?: {source:string;cup?:import('./qualification').CupOutcome;lastRoute?:import('./qualification').CupOutcome}
    registryField?: import('./registryRules').RegistryField
    leagueCupWinner?:string; withdrawnWinners?:string[]; excluded?: string[]; forceDown?: string[]; breaks?: [string,string][]
    prohibited?: [string,string][]
  }>
  venues?: Record<string,string>
  cupRegions?: Record<string,string>
  uefaPolicy?: 'linked-v1'
  // Experimental R5 policy; omitted legacy saves retain the original resolver.
  qualificationPolicy?: 'annex-v1'|'annex-v2'|'annex-v3'
  coefficientHistory?: NonNullable<Edition['coefficients']>[]
  cups?: Record<string, CupRule>
  leagues?: Record<string, LeagueRule>; reserve?: Club[]; estimates?: Record<string, number>
  rankings?: Record<string, Ranking>
  // Pre-integration snapshots without this flag used every loaded club.
  restrictReserve?: boolean
}
export type Inputs = {
  start: Start; seed: number; packs: Pack[]; options: Options; settings: Settings
  // Explicit simulations can run ahead of the shared calendar. Replay each
  // batch against the games known at that point, including after rollover.
  kickoffWindows?:{date:string;matches:string[]}[]
  ratingAsOf?: Record<string,string>
  date: string; played: string[]; edits: Record<string, Score>; regenerations?:Record<string,number>
}
export type State = Inputs & { version: string; editions: Edition[]; invalidated: string[]; ratingHistory?:RatingSettlement[] }
