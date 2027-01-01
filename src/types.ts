export type Confederation = 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'CAF' | 'AFC' | 'OFC';

export type CompetitionType =
  | 'WORLD_CUP'
  | 'EUROS'
  | 'COPA_AMERICA'
  | 'GOLD_CUP'
  | 'AFCON'
  | 'ASIAN_CUP'
  | 'OFC_CUP'
  | 'NATIONS_LEAGUE'
  | 'CONCACAF_NATIONS_LEAGUE'
  | 'CONFED_CUP'
  | 'FINALISSIMA'
  | 'OLYMPICS'
  | 'BRITISH_HOME'
  | 'ARAB_CUP'
  | 'EAFF_CUP'
  | 'BALTIC_CUP'
  | 'AFF_CUP'
  | 'GULF_CUP'
  | 'COSAFA_CUP'
  | 'CECAFA_CUP'
  | 'CUSTOM';

export type NamePoolId =
  | 'BRITISH'
  | 'FRENCH'
  | 'GERMAN'
  | 'SPANISH'
  | 'LUSOPHONE'
  | 'ITALIAN'
  | 'DUTCH'
  | 'NORDIC'
  | 'EAST_SLAVIC'
  | 'BALKAN'
  | 'CENTRAL_EURO'
  | 'ARABIC'
  | 'WEST_AFRICAN'
  | 'EAST_AFRICAN'
  | 'EAST_ASIAN'
  | 'SOUTH_ASIAN'
  | 'SOUTHEAST_ASIAN'
  | 'PACIFIC_CARIBBEAN';

export type PlayerPosition = 'GK' | 'DF' | 'MF' | 'FW';

export type PlayerSource = 'documented'|'reconstructed'|'placeholder'|'generated';
// Either endpoint can be documented independently of the other.
export type SeniorInternationalCareer = { capNationId?: string } & (
  | { debutYear: number; finalCapYear?: number }
  | { debutYear?: undefined; finalCapYear: number }
);

export interface HistoricalPlayer {
  source?:PlayerSource;
  birthDate?:string;
  observations?:Record<string,PlayerPosition>;
  internationalCareer?: SeniorInternationalCareer;
  uncapped?: boolean;
  worldCupOnly?: boolean;
  capYears?: number[];
  olympicExclusions?:number[];
  sourceId?:string;
  id: string;
  name: string;
  nationId: string;
  position: PlayerPosition;
  eraStart: number;
  eraEnd: number;
  rating: number;
  isLegend?: boolean;
}

export interface ActivePlayer {
  // Dated provider order, primary first. Absent on unit-only and older records.
  recordedRoles?:readonly string[];
  source?:PlayerSource;
  birthDate?:string;
  internationalCareer?: SeniorInternationalCareer;
  uncapped?: boolean;
  worldCupOnly?: boolean;
  lastRecordedCapYear?: number;
  recordedYearsWithoutDebut?: readonly number[];
  sourceId?:string;
  overAge?:boolean;
  id: string;
  name: string;
  position: PlayerPosition;
  rating: number;
  isReal: boolean;
  originNationId?: string;
}

export interface PenaltyKick {
  teamId: string;
  taker: string;
  takerId?: string;
  isReal?: boolean;
  keeper: string;
  keeperId?:string;
  outcome: 'scored' | 'saved' | 'missed';
  minute?: number;
  xg?: number;
}

export interface GoalEvent {
  teamOnly?:true;
  minute: number;
  scorerName: string;
  scorerId?: string;
  assistName?: string;
  assistId?:string;
  responsibleTeamId?:string;
  teamId: string;
  isReal?: boolean;
  isPenalty?: boolean;
  isOwnGoal?: boolean;
  xg?: number;
}

export interface CardEvent {
  emergencyKeeper?:string;
  playerId?:string;
  banLength?:number;
  minute: number;
  playerName: string;
  teamId: string;
  type: 'YELLOW' | 'RED';
  secondYellow?: boolean;
}

export interface Appearance {
  role?:string;
  generated?:boolean;
  playerId?:string;
  keeperFrom?:number;
  name:string;
  on:number;
  off?:number;
}
export interface MatchIncident {
  playerId?:string;
  replacementId?:string;
  forcedExit?:boolean;
  opportunity?:'window'|'interval'|'extra';
  emergencyKeeper?:string;
  minute:number;
  teamId:string;
  kind:'substitution'|'corner'|'wide'|'injury';
  player:string;
  replacement?:string;
  xg?:number;
}
export interface MatchStats {
  // At least one team lacks a starting XI. A recorded opponent can still
  // have a complete lineup and attributed events.
  teamOnly?:true;
  savedShots?: {keeper?:string;keeperId?:string;playerId?:string;minute: number; teamId: string; player?:string; xg?:number}[];
  incidents?: MatchIncident[];
  possessionSequence?: string;
  lineups?: Record<string,Appearance[]>;
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeXg: number;
  awayXg: number;
  homeChanceXg?: number;
  awayChanceXg?: number;
  homeCorners: number;
  awayCorners: number;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
  attendance: number;
  manOfTheMatch?: { playerId?:string;name: string; teamId: string; rating: number; reason?: string };
}

export type TournamentSize = 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96 | 128;

export type WorldCupSizeMode =
  | 'HISTORICAL_ERA'
  | 'DYNAMIC_MEMBERSHIP'
  | 'CUSTOM_TIMELINE'
  | 'FIXED';

export interface WcExpansionMilestone {
  fromYear: number;
  size: TournamentSize;
}

export interface CustomTournamentTemplate {
  id: string;
  name: string;
  shortLabel: string;
  teamCount: TournamentSize;
  finalsFormat: 'STANDARD_GROUPS' | 'STRAIGHT_KNOCKOUT' | 'SWISS_LEAGUE';
  groupSize?: 3 | 4 | 6 | 8;
  eligibilityMode: 'ALL_FIFA' | 'CONFEDERATIONS' | 'CUSTOM_NATIONS';
  allowedConfederations?: Confederation[];
  customNationIds?: string[];
  affectRatings?: boolean;
  hasQualifications: boolean;
  confederationSlots?: Partial<Record<Confederation, number>>;
  hostMode: 'AUTO_VOTE' | 'MANUAL';
  manualHostIds?: string[];
  cycleYears: number | null;
  firstYear: number;
  enabled: boolean;
}

export type FinalsFormatType =
  | 'SEEDED_GROUPS_1954'
  | 'STANDARD_GROUPS'
  | 'STRAIGHT_KNOCKOUT'       // WC 1934, 1938 (R16->QF->SF->F); Euro 1960-1976 (SF->3rd/F)
  | 'WINNERS_ONLY_SF'         // WC 1930 (4 groups -> 4 group winners straight to SF)
  | 'FINAL_GROUP_STAGE'       // WC 1950 (4 first-round groups -> 4-team Final Round-Robin Group)
  | 'SECOND_GROUP_STAGE_2X4'  // WC 1974, 1978 (4x4 -> 2x4 Second Group Stage -> Winners to Final, 2nd to 3rd)
  | 'SECOND_GROUP_STAGE_4X3'  // WC 1982 (6x4 -> 4x3 Second Group Stage -> 4 winners to SF)
  | 'WINNERS_TO_FINAL'        // Euro 1980 (2x4 -> Winners straight to Final, 2nd to 3rd Place)
  | 'SWISS_LEAGUE';           // UCL/UECL-inspired single-table Swiss League Phase + Knockouts

export type FinalsFormatOverride =
  | 'ERA_DEFAULT'
  | 'SWISS_LEAGUE'
  | 'STRAIGHT_KNOCKOUT'
  | 'SECOND_GROUP_STAGE';

export interface DrawPot {
  historicalRanks?: Record<string,number>;
  rankDate?: string;
  potNumber: number;
  label: string;
  nationIds: string[];
  seedValues?: Record<string, string>;
  seedMetricLabel?: string;
}

export type FieldMode = `FIELD_${TournamentSize}` | `FIELD_${number}/${FinalsFormatType}`;
export type DrawMode = `LEAGUE_${2019 | 2021 | 2023 | 2025 | 2027 | 2029}` | FieldMode | 'INVITATIONS' | 'TIMELINE' | 'SEEDED_POTS' | 'HISTORICAL_POTS' | 'HISTORICAL_DRAW';

export interface CompletedQualRound<Group = TournamentGroup> {
  drawMethodLabel?: string;
  round: number;
  label: string;
  customTemplateId?: string;
  customConfig?: CustomTournamentTemplate;
  groups: Group[];
  drawPots?: DrawPot[];
  byeTeamIds?: string[];
}

export interface HostBidRound {
  lot?: {tiedBidIds:string[]; selectedBidId:string; purpose:'winner'|'elimination'};
  round: number;
  votes: {
    nationId: string;
    bidId?: string;
    nationIds?: string[];
    label?: string;
    votes: number;
    eliminated?: boolean;
  }[];
}

export interface HostVoteResult {
  year: number;
  competition: CompetitionType;
  historicalHostId?: string;
  historicalHostIds?: string[];
  winnerId: string;
  winnerIds?: string[];
  winnerLabel?: string;
  candidates: string[];
  bidCandidates?: {
    id: string;
    label: string;
    nationIds: string[];
    qualifiedVenues?: number;
    requiredVenues?: number;
    plannedNewVenues?: number;
  }[];
  rounds: HostBidRound[];
  wasHistoricalOutcome: boolean;
  summary: string;
}

export interface Stadium {
  oceanicGroup?: import("./data/geography").OceanicGroup;
  id: string;
  name: string;
  eraNames?: { untilYear: number; name: string }[];
  city: string;
  nationId: string;
  openedYear: number;
  demolishedYear?: number; // ONLY set when historically demolished/closed
  capacity: number;
  lat: number;
  lng: number;
  altitude: 'NONE' | 'MODERATE' | 'HIGH' | 'EXTREME';
  climate: 'COLD_TEMPERATE' | 'MEDITERRANEAN' | 'ARID_HOT' | 'TROPICAL_HUMID';
  isFlagship?: boolean;
  observedYears?: number[];
  estimatedCoordinates?: boolean;
  coordinateBasis?: 'city' | 'association';
  isGeneratedExpansion?: boolean;
}

export interface Nation {
  workloads?:import('./engine/management').Workload[];
  id: string;
  name: string;
  code: string;
  flag: string;
  colors: [string, string];
  confederation: Confederation;
  elo: number;
  attackBias: number;
  defenseBias: number;
  active: boolean;
  fifaJoinYear: number;
  namePool: NamePoolId;
  constituentIds?: string[];
  bannedUntilYear?: number;
  titles: Record<CompetitionType, number>;
  isHistorical?: boolean;
  optionalHistorical?: boolean;
  foundedYear?: number;
  dissolvedYear?: number;
  note?: string;
  tempPrestigeBoost?: number;
}

export type MatchDeciderType =
  | 'REGULAR'
  | 'AET'
  | 'GOLDEN_GOAL'
  | 'SILVER_GOAL'
  | 'PENS'
  | 'REPLAY'
  | 'LOTS';

export type TiebreakerMode = 'GOAL_AVERAGE' | 'GOAL_DIFFERENCE';

export interface Match {
  /** Score reserved from an exact historical fixture record. */
  historicalScore?: true;
  // A reserved report is editable, but has no journal entries or live score.
  // Existing played fixtures already own their effects, including legacy saves.
  predetermined?: Match;
  predictionRevision?: number;
  legacyDetailsUnavailable?:true;
  workloadKey?:string;
  kickoffDynamics?:import('./engine/matchDynamics').KickoffDynamics;
  sheets?:Record<string,import('./engine/management').Sheet>;
  formations?:Record<string,import('./engine/management').Formation>;
  leg?: 1|2;
  firstLegId?: string;
  centralVenue?: boolean;
  centralVenueNationId?: string;
  fixtureDate?: string;
  projectedFixtureDate?: boolean;
  originalFixtureDate?: string;
  resolution?: 'WALKOVER'|'BYE';
  replay?: Match;
  replayOf?: string;
  sharedFrom?: string;
  lotWinnerId?: string;
  regulation?: [number,number];
  tieWinnerId?: string;
  synthetic?: boolean;
  ratingContext?: {home:number;away:number;effectiveHome:number;effectiveAway:number;multiplier:number;reversion:boolean;liveGapCorrection?:number};
  effects?: {order:number;home:number;away:number;homePrestige:number;awayPrestige:number};

  unrated?: boolean;
  penalties?: PenaltyKick[];
  shootout?: PenaltyKick[];
  shootoutPools?:{teamId:string;order:string[];excluded:string[];keeperId:string}[];
  strengthBreakdown?:{teamId:string;anchor:number;squad:number;venue:number;effective:number;intensity:number}[];
  matchModel?:SimSettings['matchModel'];
  id: string;
  awardedScore?: [number, number];
  seeded1954?: boolean;
  timelineGroup?: boolean;
  stage: 'QUAL' | 'PLAYOFF' | 'GROUP' | 'R128' | 'R64' | 'R32' | 'R16' | 'QF' | 'SF' | 'THIRD' | 'FINAL';
  groupName?: string;
  zoneName?: string;
  matchday?: number;
  matchYear?: number;
  slotIndex?: number;
  homeId: string | null;
  awayId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homePen?: number | null;
  awayPen?: number | null;
  wentToExtraTime?: boolean;
  extraMinutes?: 20;
  decidedBy?: MatchDeciderType;
  replayScore?: string;
  played: boolean;
  winnerId?: string | null;
  eloDeltaHome?: number;
  eloDeltaAway?: number;
  isUpset?: boolean;
  narrative?: string;
  goals?: GoalEvent[];
  cards?: CardEvent[];
  stats?: MatchStats;
  venueName?: string;
  travelStrength?: number;
  recordedGround?: string;
  venueId?: string;
  venueCity?: string;
}

export interface GroupStanding {
  penaltyPoints?: number;
  comparisonWins?: number;
  awayWins?: number;
  rankSeed?: number;
  drawLot?: number;
  nationId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  goalAvg?: number;
  awayGoals?: number;
  tiebreakNote?: string;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface TournamentGroup {
  drawLots?: Record<string,number>;
  ranking?: Record<string,number>;
  rankLabel?: string;
  rankingShootout?: {kicks?:PenaltyKick[];pools?:Match['shootoutPools'];matchId:string; home:number; away:number; winnerId:string};
  officialTable?: GroupStanding[];
  rankingMode?: CustomTiebreakerMode;
  annulAfter?: Record<string,number>;
  cancelledPlayoffFixture?: Match;
  walkoverWinnerId?: string;
  suspendedIds?: string[];
  withdrawnIds?: string[];
  lotOrder?: string[];
  name: string;
  nationIds: string[];
  matches: Match[];
  leagueTier?: 'A' | 'B' | 'C' | 'D';
  directSlots?: number;
  playoffSlots?: number;
  interconfedPlayoffSlots?: number;
  ruleHint?: string;
}

export interface NationsLeagueStandings {
  year: number;
  leagueGroupWinners: Record<'A' | 'B' | 'C' | 'D', string[]>;
  overallRanking: string[];
  leagueMembers: Record<'A' | 'B' | 'C' | 'D', string[]>;
  promotedIds: string[];
  relegatedIds: string[];
}

export interface QualificationZone {
  automaticIds?: string[];
  disableUnl?: boolean;
  cancelledFixtureKeys?: string[]; // Individually selected historical fixture cancellations
  useRecordedVenues?: boolean;
  historicalRound2?: boolean;
  historicalDraws?: Record<number,boolean>;
  roundWithdrawals?: {team:string;round:number}[];
  fixtureAwardIds?: string[];
  postTieWithdrawals?: string[];
  lateDecisions?: {team:string;round:number;afterMatches:number}[];
  playoffExclusions?: string[];
  reviewPlayoffEligibility?: boolean;
  eligibilityResolution?: 'CONFIRMED'|'AUTOMATIC';
  qualifyingSuspensions?: string[];
  withdrawnIds?: string[];
  finalsExcludedIds?: string[];
  id: string;
  name: string;
  confederation?: Confederation;
  slots: number;
  directSlots?: number;
  playoffBerths?: number;
  formatLabel?: string;
  isDoubleLeg?: boolean;
  isKnockoutTies?: boolean;
  customTemplateId?: string;
  customConfig?: CustomTournamentTemplate;
  groups: TournamentGroup[];
  qualifiedIds: string[];
  currentRound?: number;
  totalRounds?: number;
  roundLabel?: string;
  byeTeamIds?: string[];
  r1LoserIds?: string[];
  unlPlayoffIds?: string[];
  lockedQualifiedIds?: string[];
  lockedPlayoffIds?: string[];
  completedRounds?: CompletedQualRound[];
  zoneStageType?:
    | 'AFRO_ASIA_1958'
    | 'AFRO_ASIA_1966'
    | 'CONCACAF_1934'
    | 'AFC_2026'
    | 'CONCACAF_2026'
    | 'OFC_2026'
    | 'UEFA_2026'
    | 'CAF_2026'
    | 'UEFA_1986'
    | 'UEFA_WC_32'
    | 'AFC_WC_32'
    | 'CAF_WC_32'
    | 'REGIONAL_PATH'
    | 'CONCACAF_HEX'
    | 'CONCACAF_WC_32'
    | 'OFC_WC_32'
    | 'EURO_QF_TIES'
    | 'EURO_PLAYOFF_16'
    | 'EURO_PLAYOFF_24'
    | 'AFCON_MULTI'
    | 'ASIAN_MULTI'
    | 'ASIAN_MULTI_24'
    | 'ASIAN_R2_R3'
    | 'GOLD_MULTI'
    | 'GOLD_2023_PATHS'
    | 'CAF_KO_FINAL_GROUP'
    | 'CAF_KO_4ROUND'
    | 'CAF_1990'
    | 'CAF_1994'
    | 'AFC_1986'
    | 'AFC_1994'
    | 'CONCACAF_1986'
    | 'CONCACAF_1994'
    | 'CONMEBOL_1986'
    | 'ASIA_OFC_CLASSIC'
    | 'OFC_1990'
    | 'OFC_TWO_GROUPS_FINAL'
    | 'OFC_1998'
    | 'OFC_2006'
    | 'OFC_2010'
    | 'OFC_2014'
    | 'OFC_2018'
    | 'OFC_2022'
    | 'CAF_KO_TO_5GROUPS'
    | 'CAF_2010'
    | 'CAF_2018'
    | 'AFC_1998'
    | 'AFC_2002'
    | 'AFC_2006'
    | 'AFC_2010_14'
    | 'CONCACAF_1958_66'
    | 'CONCACAF_1970'
    | 'CONCACAF_1974_82'
    | 'CONCACAF_1990'
    | 'CONCACAF_2022'
    | 'CONMEBOL_1978'
    | 'ASIA_OFC_1970_74'
    | 'ASIA_OFC_1978'
    | 'AFCON_2015'
    | 'AFCON_2027'
    | 'AFRO_ASIA_1962'
    | 'STANDARD';
  drawPots?: DrawPot[];
  drawMethodLabel?: string;
}

export type CustomTiebreakerMode = 'ERA_AUTO' | 'H2H_FIRST' | 'GOAL_DIFF' | 'GOAL_AVERAGE' | 'PLAYOFF_MATCH';

export type QualificationFormatMode =
  | 'ERA_AUTO'
  | 'KNOCKOUT_TIES'
  | 'MINI_GROUPS'
  | 'CLASSIC_DOUBLE_RR'
  | 'MODERN_PLAYOFFS';

export type InvitationCandidate = {
  id: string;
  elo: number;
  travel: number;
  hesitation: number;
  score: number;
  invited: boolean;
} | {
  id:string;
  distanceKm:number;
  overseas:boolean;
  willingness:number;
  weight:number;
  invited:boolean;
};
export interface QualificationRoute {
  vacated?: boolean;
  nationId: string;
  kind: 'Host' | 'Automatic' | 'British Home Championship' | 'Direct' | 'Playoff';
  zoneId?: string;
  matchId?: string;
}

export interface Tournament {
  // Detached future phase frontier, with only reserved future results.
  projectedPath?: Tournament;
  // Combined historical starts never resolve missing historical results by simulation.
  historicalIncomplete?: true;
  cnlGoldCup?: true; // 2027 qualification from completed CNL and its preliminary ties.
  editionId?: string;
  ruleVersion?: number;
  editionNote?: string;
  automaticHostIds?: string[];
  homeChampionshipIds?: string[];
  qualificationRoutes?: QualificationRoute[];
  invitationHostMode?: 'DRAW'|'SELECTED'|'VOTE';
  resultSequence?:number;
  initialDiscipline?:{suspendedPlayerKeys:Record<string,number>;yellowCardCounts:Record<string,number>};
  invitationRanking?: InvitationCandidate[];
  id: string;
  year: number;
  type: CompetitionType;
  name: string;
  hostId: string;
  hostIds?: string[];
  autoQualifiedIds?: string[];
  guestIds?: string[];
  hostVote?: HostVoteResult;
  drawMode?: DrawMode;
  austriaWithdraws?: boolean;
  // Old saves can carry useRecordedFinals. Only an explicit pending choice opts in.
  pendingHistoricalPlayoffs?: boolean;
  usedHistoricalPlayoffs?: boolean;
  pendingHistoricalFinals?: boolean;
  useRecordedFinals?: boolean;
  finalsDrawPots?: DrawPot[];
  finalsDrawMethodLabel?: string;
  teamCount: number;
  participantIds: string[];
  hasQualifications?: boolean;
  qualificationFormatName?: string;
  qualificationFormatDesc?: string;
  qualificationZones?: QualificationZone[];
  playoffMatches?: Match[];
  playoffSlots?: number;
  playoffPhase?: 'NONE' | 'PENDING' | 'ACTIVE' | 'DONE';
  pinnedFinals?: boolean;
  leagueFormatYear?: number;
  finalsFormat?: FinalsFormatType;
  firstStageGroups?: TournamentGroup[];
  secondStageLabel?: string;
  procedureNote?: string;
  rulesetSummary?: string;
  movementBaseline?: NationsLeagueStandings;
  nationsLeagueStandings?: NationsLeagueStandings;
  linkedNationsLeague?: NationsLeagueStandings;
  suspendedPlayerKeys?: Record<string, number>;
  yellowCardCounts?: Record<string, number>;
  strengthSnapshot?: Record<string, number>;
  customTemplateId?: string;
  customConfig?: CustomTournamentTemplate;
  groups: TournamentGroup[];
  knockoutMatches: Match[];
  status: 'QUALIFYING' | 'GROUPS' | 'KNOCKOUT' | 'FINISHED';
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
  headline: string;
  highlights: string[];
  totalGoals: number;
  sharedGoldenBoot?: {playerName:string; nationId:string; goals:number; isReal?:boolean}[];
  goldenBoot?: {
    playerName: string;
    nationId: string;
    goals: number;
    isReal?: boolean;
  };
  goldenBall?: {
    playerName: string;
    nationId: string;
    rating: number;
    isReal: boolean;
  };
}

export type GeopoliticalActionType =
  | 'DISSOLVE'
  | 'MERGE'
  | 'CREATE'
  | 'ELO_SHIFT'
  | 'WAR_PAUSE'
  | 'BAN_NATION'
  | 'UNBAN_NATION'
  | 'CUSTOM_NOTE';

export interface GeopoliticalEvent {
  id: string;
  year: number;
  title: string;
  description: string;
  type: GeopoliticalActionType;
  enabled: boolean;
  triggered: boolean;
  targetIds?: string[];
  spawnIds?: string[];
  newNation?: Partial<Nation>;
  eloDelta?: number;
  banYears?: number;
}

export interface ChronicleEntry {
  id: string;
  year: number;
  kind: 'TOURNAMENT' | 'EVENT' | 'MILESTONE' | 'HOST_VOTE';
  title: string;
  summary: string;
  tournamentId?: string;
  competitionType?: CompetitionType;
  championId?: string;
  runnerUpId?: string;
  hostId?: string;
  hostIds?: string[];
  highlights?: string[];
}

export interface SimSettings {
  matchDynamics?:'shared-v1';
  management?:import('./engine/management').Management;
  matchModel?:'classic'|'calibrated'|'neutral';
  forcedEntries?: string[];
  cancelledFixtureKeys?: string[]; // Opt in to individual historical fixture cancellations
  competitionFormats?: Partial<Record<CompetitionType, Record<number, DrawMode>>>;
  editionRules?: Record<number, DrawMode>;
  worldCup1930Mode?: 'INVITATIONS' | 'HISTORICAL_DRAW' | 'SEEDED_POTS';
  chaosLevel: number;
  hostAdvantage: number;
  goalRateMultiplier: number;
  worldCupSize: TournamentSize;
  useHistoricalSize?: boolean;
  autoJoinByFifaYear: boolean;
  historicalDrift: number; // 0 = strictly historical hosts, 100 = open Congress vote
  eraDisparityScaling?: boolean;
  qualificationFormatMode?: QualificationFormatMode;
  strictCompetitionCycles?: boolean;
  strengthDriftRate?: number; // 0-100: generational mean-reversion + historical era gravity
  eloMeanReversion?: boolean; // Anti-snowball soft Elo ceiling + dynasty fatigue
  ignoreWw2Pause?: boolean; // Allow 1940-1946 tournaments even when WWII event exists
  ignoreHistoricalBans?: boolean; // Disable historical FIFA bans & qualifier withdrawals/forfeits
  tiebreakerOverride?: CustomTiebreakerMode; // User-selected group tiebreaker override
  finalsFormatOverride?: FinalsFormatOverride;
  disableNationsLeague?: boolean;
  enableConcacafNationsLeague?: boolean; // Explicit opt-in; legacy seeded calendars stay unchanged.
  enable64TeamWorldCup2030?: boolean; // Predicted 2030+ 64-team World Cup reformation
  worldCupSizeMode?: WorldCupSizeMode;
  customWcExpansion?: WcExpansionMilestone[];
  disabledCompetitions?: CompetitionType[];
  autoSimDisabledToArchive?: boolean;
}

export interface ScenarioPreset {
  id: string;
  name: string;
  subtitle: string;
  startYear: number;
  badge: string;
  description: string;
  defaultWorldCupSize: TournamentSize;
  autoJoinByFifaYear: boolean;
  useAllFifaNations?: boolean;
  activeNationIds: string[];
  eloOverrides: Record<string, number>;
  events: GeopoliticalEvent[];
}

export interface ScheduledCalendarActivity {
  editionId?: string;
  type: CompetitionType;
  finalsYear: number;
  phase: 'QUALIFYING' | 'LEAGUE_PHASE' | 'FINALS';
  windowLabel: string;
  spanLabel: string;
  customTemplateId?: string;
  customName?: string;
}

export interface RankingSnapshot {
  year: number;
  ranks: Record<string, number>;
}

export interface SimulationStream {
  version: 1;
  seed: number;
  cursor: number;
  sequence: number;
}

export interface TimelineState {
  nationalCalendar?: {date:string; cutoff:string; calendarYear:number};
  nationalPolicy?:1|2;
  simulation?: SimulationStream;
  rankingHistory?: RankingSnapshot[];
  all211Immediate?:boolean;
  forward?: { start:number; end:number; seed:number; allEnabled?:boolean; background?:boolean };
  scenarioId: string;
  scenarioName: string;
  startYear?: number;
  currentYear: number;
  /** First unplayed day. Absent for independent tournaments and shared worlds. */
  nationalDate?: string;
  // Position of the selected edition in a dated or combined calendar.
  calendarSlot?: {id:string; index:number};
  lastDriftYear?: number;
  nations: Record<string, Nation>;
  events: GeopoliticalEvent[];
  tournaments: Tournament[];
  ongoingTournaments?: Tournament[];
  abandonedTournaments?: Tournament[];
  ratingBaseline?: {year:number; offsets:Record<string,number>};
  activeTournament: Tournament | null;
  chronicle: ChronicleEntry[];
  settings: SimSettings;
  playerRatingOffsets?: Record<string, number>;
  customTemplates?: CustomTournamentTemplate[];
  customStadiums?: Stadium[];
  yearlyPlayerPerf?: Record<string, { goals: number; assists: number; motm: number; apps: number }>;
}
