import {cnlOpening,cnlTables,regionalConcacafIds,swissFour,cnlExtraFixtures,cnlPrelims,cnlGoldCupField,cnlPublishedGroup,propagateCnlExtras} from './concacafNationsLeague';
import {unlAccess} from '../data/historical/unlAccess';
import {leagueYear, route, sixTeamFixtures, type Tier, type Route} from './nationsLeague';
import { regionalPath, asianByes2010, asianSeeds2010, routeId, type RegionalPath } from '../data/historical/regionalPaths';
import { hexOpening, hexSteps, isRoute } from '../data/historical/concacafHex';
import {hasStartingXI,fixtureYear} from './management'
import { recordedStage, recordedPlayoffRoutes, recordedPathHosts } from '../data/historical/qualifyingStages';
import {samplePoisson as poisson, sampleDixonColesScores as dixonColes} from './goalSampling';
import {createFixtureEngine,type FixtureCommand} from './fixtures';
import {projectQualificationStep} from './qualificationProjection';
import {projectSecondGroupStep} from './secondGroupProjection';
import {withoutForecast,phaseMatches,phaseKey,forecastReservations,syncForecast,attachReservations} from './phaseForecast';
export {knockoutStages,type FixtureCommand} from './fixtures';
import {canonicalPlayerId,fixtureAssociation} from './nationalRoster';
import {simulationRandom,simulationId,simulationRules,withWorld,withPrediction} from './simulationContext';
import {nationalContext,preparationMultiplier,automaticTactics} from './matchDynamics';
import {manpowerPossessionShift} from './matchStats';
import {scoringExposure} from './scoringExposure';
import {secondCopa59} from '../data/historical/continentalDraws';
import {registered,cancellation,ecuador59} from './editionCalendar';
import {finalsYear as editionFinalsYear,editionKnockouts,bronze,thirdPlaceSlots,ofcSeries} from './editionRules';
import {formNoise, gapScale, scoringShare} from './metrics';
import {matchTotals} from './timelineStats';
import { unl2027Standings, unl2027Scores } from '../data/historical/unl2027';
import { EURO_2028_QUARTERS, EURO_2028_HOSTS } from '../data/historical/euroQualifiers';
import {shootoutFinished,shootoutPlan} from './shootout';
import {decision,fixtureTie,tieFor,type Tie,type FixedResult,type Pair} from './resultRules';
import {fixedLeague,leagueCutoff} from './fixedLeague';
import {rankGroup, comparePlaces, stableLot} from './standings';
import {qualifyingVenue} from '../data/qualifierVenues';
import { recordedFixture } from '../data/recordedVenues';
import {matchDuration} from './matchDuration';
import {entryDecisions, decisionKey, historicalFixtureCancellations, fixtureCancellationKey} from '../data/participation';
import { matchVenue } from './matchVenue';
import { wartimeCancellation, wartimeAbsence } from './wartime';
import {
  ChronicleEntry,
  CompetitionType,
  Confederation,
  CustomTiebreakerMode,
  CustomTournamentTemplate,
  DrawMode,
  DrawPot,
  FinalsFormatOverride,
  FinalsFormatType,
  GeopoliticalEvent,
  GroupStanding,
  HostVoteResult,
  Match,
  MatchDeciderType,
  Nation,
  NationsLeagueStandings,
  QualificationFormatMode,
  QualificationZone,
  ScenarioPreset,
  SimSettings,
  TimelineState,
  Tournament,
  TournamentGroup,
  TournamentSize,
} from '../types';
import { createBaseNations, emptyTitles, syncEraNationNames } from '../data/nations';
import {
  getHistoricalFinalsDraw,
  getHistoricalQualifyingDraw,
  HistoricalFinalsSpec,
  HistoricalKnockoutPairSpec,
} from '../data/historicalDraws';
import { getHistoricalHostIds, awardedHostIds } from '../data/historicalHosts';
import { drawInvitationHost, selectEarlyInvitedParticipants } from '../data/geography';
import { getStadiumDisplayName, getActiveCustomStadiums, ensureHostExpansionStadiums } from '../data/stadiums';
import { applyAnnualEloDrift, applyStartSaveEloSwing, calibrateNationsForYear, clampElo, getCalibratedEloForYear } from '../data/historicalStrengths';
import {
  computeNationPrestige,
  computeNationPrestigeBreakdown,
  NationPrestigeBreakdown,
  populateHistoricalTitlesBeforeYear,
} from '../data/historicalTitles';
import {
  describeTwoLegTiebreakers,
  EASTERN_BLOC_STATE_AMATEUR_IDS,
  getEraCompetitionRules,
  getEraDisciplinaryRules,
  getOlympicEligibilityRule,
  type OlympicEligibilityRule,
} from './rules';
import { fieldSize, invitationLimit, clampTournamentSize, getHistoricalTournamentSize, getQualificationMatchYear } from './schedule';
import caf2006 from "../../scripts/fixtures/caf2006.json";
import type { PenaltyKick } from "../types";
import {selectTeam,formFrom,matchDay,dateDay,possessionShift} from './management'
import { getActivePlayerRatingOffsets, estimatedSkill, extraTimeChange, kickOrder, openPlayGoal, penaltyKick, takePenalty, planLineup, onPitch, generateMatchStats, getSquadForNation } from './squads';
import { runHostVote, qualifiesHostBid } from './hostVoting';
import {
  attachPotMeta,
  buildGeographicalFinalsPots,
  computeFifaRankingScores,
  computeUefaCoefficient40_40_20,
  resolveSeedingSystem,
  type SeedingResult,
} from './seeding';

export { computeFifaRankingScores, computeUefaCoefficient40_40_20 };

let activeTiebreakerOverride: CustomTiebreakerMode = 'ERA_AUTO';

export function setActiveTiebreakerOverride(mode: CustomTiebreakerMode = 'ERA_AUTO'): void {
  activeTiebreakerOverride = mode;
}

export function generateGroupTiebreakerMatch(
  group: TournamentGroup,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType,
  confederation?: Confederation
): TournamentGroup {
  if (group.matches.some((m) => m.id.startsWith('tb_'))) return group;
  const allPlayed = group.matches.length > 0 && group.matches.every((m) => m.played);
  if (!allPlayed) return group;
  const standings = computeGroupStandings(group, nations, year, competitionType, confederation);
  for (let i = 0; i < standings.length - 1; i++) {
    if (standings[i].points === standings[i + 1].points) {
      const maxMd = Math.max(1, ...group.matches.map((m) => m.matchday ?? 1));
      const tbMatch: Match = {
        id: `tb_${group.name.replace(/\s+/g, '_')}_${simulationId()}`,
        stage: 'PLAYOFF',
        groupName: `${group.name} Tiebreaker`,
        matchday: maxMd + 1,
        matchYear: year,
        homeId: standings[i].nationId,
        awayId: standings[i + 1].nationId,
        homeScore: null,
        awayScore: null,
        played: false,
        winnerId: null,
      };
      return {
        ...group,
        matches: [...group.matches, tbMatch],
      };
    }
  }
  return group;
}

export {
  applyAnnualEloDrift,
  calibrateNationsForYear,
  clampElo,
  computeNationPrestige,
  computeNationPrestigeBreakdown,
  describeTwoLegTiebreakers,
  EASTERN_BLOC_STATE_AMATEUR_IDS,
  type NationPrestigeBreakdown,
  getCalibratedEloForYear,
  getEraCompetitionRules,
  getOlympicEligibilityRule,
  type OlympicEligibilityRule,
  populateHistoricalTitlesBeforeYear,
};

export interface EraMatchProfile {
  label: string;
  baseScoringMult: number;
  disparityMult: number;
  eloDivisor: number;
  mismatchThreshold: number;
  maxLambda: number;
}

export function getEraMatchProfile(year: number): EraMatchProfile {
  if (year <= 1929) {
    return {
      label: 'Pioneer 2-3-5 Era',
      baseScoringMult: 1.24,
      disparityMult: 1.35,
      eloDivisor: 520,
      mismatchThreshold: 330,
      maxLambda: 8.5,
    };
  }
  if (year <= 1959) {
    return {
      label: 'Classic WM / 4-2-4 Era',
      baseScoringMult: 1.18,
      disparityMult: 1.22,
      eloDivisor: 520,
      mismatchThreshold: 360,
      maxLambda: 7.8,
    };
  }
  if (year <= 1984) {
    return {
      label: 'Transitional Era',
      baseScoringMult: 1.05,
      disparityMult: 1.05,
      eloDivisor: 540,
      mismatchThreshold: 400,
      maxLambda: 7.0,
    };
  }
  if (year <= 2009) {
    return {
      label: 'Global Professional Era',
      baseScoringMult: 1.0,
      disparityMult: 0.95,
      eloDivisor: 560,
      mismatchThreshold: 440,
      maxLambda: 6.4,
    };
  }
  return {
    label: 'Modern Compact Era',
    baseScoringMult: 0.98,
    disparityMult: 0.9,
    eloDivisor: 580,
    mismatchThreshold: 480,
    maxLambda: 6.0,
  };
}

// Era match profile helpers above
export function getEffectiveConfederation(nation: Nation, year: number): Confederation {
  if (nation.id === 'australia') return year < 2006 ? 'OFC' : 'AFC';
  if (nation.id === 'israel') return year <= 1974 ? 'AFC' : year < 1991 ? 'OFC' : 'UEFA';
  if (nation.id === 'kazakhstan') return year < 2002 ? 'AFC' : 'UEFA';
  return nation.confederation;
}

export const COMPETITION_META: Record<
  CompetitionType,
  {
    label: string;
    shortLabel: string;
    confederation?: Confederation;
    accent: string;
    category: 'GLOBAL' | 'CONTINENTAL' | 'SPECIAL';
    supportsQualifiers: boolean;
  }
> = {
  WORLD_CUP: {
    label: 'FIFA World Cup',
    shortLabel: 'WC',
    accent: 'amber',
    category: 'GLOBAL',
    supportsQualifiers: true,
  },
  EUROS: {
    label: 'UEFA European Championship',
    shortLabel: 'EURO',
    confederation: 'UEFA',
    accent: 'sky',
    category: 'CONTINENTAL',
    supportsQualifiers: true,
  },
  COPA_AMERICA: {
    label: 'Copa América',
    shortLabel: 'COPA',
    confederation: 'CONMEBOL',
    accent: 'emerald',
    category: 'CONTINENTAL',
    supportsQualifiers: false,
  },
  GOLD_CUP: {
    label: 'CONCACAF Gold Cup',
    shortLabel: 'GOLD',
    confederation: 'CONCACAF',
    accent: 'yellow',
    category: 'CONTINENTAL',
    supportsQualifiers: true,
  },
  AFCON: {
    label: 'Africa Cup of Nations',
    shortLabel: 'AFCON',
    confederation: 'CAF',
    accent: 'orange',
    category: 'CONTINENTAL',
    supportsQualifiers: true,
  },
  ASIAN_CUP: {
    label: 'AFC Asian Cup',
    shortLabel: 'ASIAN',
    confederation: 'AFC',
    accent: 'rose',
    category: 'CONTINENTAL',
    supportsQualifiers: true,
  },
  OFC_CUP: {
    label: 'OFC Nations Cup',
    shortLabel: 'OFC',
    confederation: 'OFC',
    accent: 'teal',
    category: 'CONTINENTAL',
    supportsQualifiers: true,
  },
  NATIONS_LEAGUE: {
    label: 'UEFA Nations League',
    shortLabel: 'UNL',
    confederation: 'UEFA',
    accent: 'indigo',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  CONCACAF_NATIONS_LEAGUE: {
    label: 'CONCACAF Nations League', shortLabel: 'CNL', confederation: 'CONCACAF',
    accent: 'yellow', category: 'SPECIAL', supportsQualifiers: false,
  },
  OLYMPICS: {
    label: 'Olympic Football Tournament',
    shortLabel: 'OLY',
    accent: 'cyan',
    category: 'GLOBAL',
    supportsQualifiers: true,
  },
  CONFED_CUP: {
    label: 'FIFA Confederations Cup',
    shortLabel: 'CONFED',
    accent: 'amber',
    category: 'GLOBAL',
    supportsQualifiers: false,
  },
  FINALISSIMA: {
    label: 'Finalissima',
    shortLabel: 'FIN',
    accent: 'amber',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  BRITISH_HOME: {
    label: 'British Home Championship',
    shortLabel: 'BHC',
    accent: 'sky',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  ARAB_CUP: {
    label: 'FIFA Arab Cup',
    shortLabel: 'ARAB',
    accent: 'emerald',
    category: 'SPECIAL',
    supportsQualifiers: true,
  },
  EAFF_CUP: {
    label: 'EAFF E-1 Football Championship',
    shortLabel: 'EAFF',
    confederation: 'AFC',
    accent: 'cyan',
    category: 'SPECIAL',
    supportsQualifiers: true,
  },
  BALTIC_CUP: {
    label: 'Baltic Cup',
    shortLabel: 'BALTIC',
    confederation: 'UEFA',
    accent: 'indigo',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  AFF_CUP: {
    label: 'ASEAN Championship (AFF Cup)',
    shortLabel: 'AFF',
    confederation: 'AFC',
    accent: 'teal',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  GULF_CUP: {
    label: 'Arabian Gulf Cup',
    shortLabel: 'GULF',
    confederation: 'AFC',
    accent: 'amber',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  COSAFA_CUP: {
    label: 'COSAFA Cup',
    shortLabel: 'COSAFA',
    confederation: 'CAF',
    accent: 'orange',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  CECAFA_CUP: {
    label: 'CECAFA Cup',
    shortLabel: 'CECAFA',
    confederation: 'CAF',
    accent: 'rose',
    category: 'SPECIAL',
    supportsQualifiers: false,
  },
  CUSTOM: {
    label: 'Custom International Tournament',
    shortLabel: 'CUSTOM',
    accent: 'violet',
    category: 'SPECIAL',
    supportsQualifiers: true,
  },
};

const EAFF_CUP_IDS = new Set([
  'japan',
  'south_korea',
  'china',
  'north_korea',
  'hong_kong',
  'chinese_taipei',
  'mongolia',
  'macau',
  'guam',
]);

const BALTIC_CUP_IDS = new Set(['estonia', 'latvia', 'lithuania']);

const AFF_CUP_IDS = new Set([
  'thailand',
  'vietnam',
  'south_vietnam',
  'north_vietnam',
  'indonesia',
  'malaysia',
  'malaya',
  'singapore',
  'philippines',
  'myanmar',
  'cambodia',
  'laos',
  'brunei',
  'timor_leste',
]);

const GULF_CUP_IDS = new Set([
  'saudi_arabia',
  'iraq',
  'kuwait',
  'qatar',
  'uae',
  'bahrain',
  'oman',
  'yemen',
  'north_yemen',
  'south_yemen',
]);

const COSAFA_CUP_IDS = new Set([
  'south_africa',
  'zambia',
  'zimbabwe',
  'angola',
  'namibia',
  'mozambique',
  'malawi',
  'botswana',
  'lesotho',
  'eswatini',
  'madagascar',
  'mauritius',
  'comoros',
  'seychelles',
]);

const CECAFA_CUP_IDS = new Set([
  'kenya',
  'uganda',
  'tanzania',
  'tanganyika',
  'ethiopia',
  'sudan',
  'rwanda',
  'burundi',
  'somalia',
  'djibouti',
  'eritrea',
  'south_sudan',
]);

const HISTORICAL_GOLD_CUP_GUESTS: Record<number, string[]> = {
  1996: ['brazil'],
  1998: ['brazil'],
  2000: ['colombia', 'peru', 'south_korea'],
  2002: ['south_korea', 'ecuador'],
  2003: ['brazil', 'colombia'],
  2005: ['colombia', 'south_africa'],
  2021: ['qatar'],
  2023: ['qatar'],
  2025: ['saudi_arabia'],
};

export function getHistoricalGoldCupGuests(year: number): string[] {
  return HISTORICAL_GOLD_CUP_GUESTS[year] ?? [];
}

const ARAB_CUP_IDS = new Set([
  'morocco',
  'algeria',
  'tunisia',
  'libya',
  'egypt',
  'sudan',
  'mauritania',
  'somalia',
  'djibouti',
  'comoros',
  'saudi_arabia',
  'qatar',
  'uae',
  'iraq',
  'jordan',
  'oman',
  'bahrain',
  'kuwait',
  'syria',
  'lebanon',
  'palestine',
  'yemen',
  'uar',
  'north_yemen',
  'south_yemen',
]);

const BRITISH_HOME_IDS = new Set([
  'england',
  'scotland',
  'wales',
  'n_ireland',
  'ireland_united',
]);

const PIONEER_NATIONS = new Set([
  'england',
  'scotland',
  'wales',
  'ireland_united',
  'uruguay',
  'argentina',
  'austria',
  'hungary',
  'denmark',
  'italy',
  'germany',
  'brazil',
  'spain',
  'netherlands',
  'belgium',
  'czechoslovakia',
  'yugoslavia',
  'ussr',
]);

const AUTO_HISTORICAL_PREDECESSORS = new Set([
  'rus_emp',
  'bohemia',
  'ireland_united',
  'yugoslavia',
  'czechoslovakia',
  'serbia_montenegro',
  'mandatory_palestine',
  'dutch_guiana',
  'netherlands_antilles',
  'dutch_east_indies',
  'tanganyika',
  'gold_coast',
  'south_vietnam',
  'north_vietnam',
  'malaya',
  'upper_volta',
  'dahomey',
  'rhodesia',
  'north_yemen',
  'south_yemen',
]);

export function syncFifaAffiliations(
  nations: Record<string, Nation>,
  year: number,
  enabled: boolean,
  skipEloAdjustIds?: Set<string>,
  disableWw2 = false
): { updatedNations: Record<string, Nation>; newlyJoined: Nation[] } {
  if (!enabled) {
    return { updatedNations: nations, newlyJoined: [] };
  }

  const updatedNations: Record<string, Nation> = { ...nations };
  syncEraNationNames(updatedNations, year);
  const newlyJoined: Nation[] = [];

  // Activate historical/colonial predecessors in their FIFA window before modern successors
  for (const id of AUTO_HISTORICAL_PREDECESSORS) {
    const nat = updatedNations[id];
    if (!nat || nat.active) continue;
    if (nat.dissolvedYear !== undefined && nat.dissolvedYear <= year) continue;
    const born = nat.foundedYear ?? nat.fifaJoinYear;
    const died = nat.dissolvedYear ?? 9999;
    const hasActiveConstituent = (nat.constituentIds ?? []).some((cid) => updatedNations[cid]?.active);
    if (id === 'serbia_montenegro' && updatedNations['yugoslavia']?.active) continue;
    if (born <= year && year < died && nat.fifaJoinYear <= year && !hasActiveConstituent) {
      const adjustedElo = skipEloAdjustIds?.has(id)
        ? nat.elo
        : getCalibratedEloForYear(nat, year);
      const activated = { ...nat, active: true, elo: adjustedElo };
      updatedNations[id] = activated;
      newlyJoined.push(activated);
    }
  }

  const blockedIds = new Set<string>();
  for (const nat of Object.values(updatedNations)) {
    if (nat.active && nat.constituentIds) {
      for (const cid of nat.constituentIds) {
        if (nat.id === 'ussr' && year < (disableWw2 ? 1945 : 1940) && (cid === 'estonia' || cid === 'latvia' || cid === 'lithuania')) {
          continue;
        }
        if (nat.id === 'uar' && year >= 1961 && cid === 'syria') {
          continue;
        }
        blockedIds.add(cid);
        if (updatedNations[cid]?.active) {
          updatedNations[cid] = { ...updatedNations[cid], active: false };
        }
      }
    }
  }

  for (const [id, nat] of Object.entries(nations)) {
    if (nat.dissolvedYear !== undefined && nat.dissolvedYear <= year) continue;
    if (id === 'russia' && year >= 1918 && year < 1946) continue;
    if ((id === 'estonia' || id === 'latvia' || id === 'lithuania') && year >= (disableWw2 ? 1945 : 1940) && year <= 1990) continue;
    if (id === 'dr_congo' && ((year >= 1971 && year <= 1996) || updatedNations['zaire']?.active)) continue;
    if (id === 'yemen' && (year < 1990 || updatedNations['north_yemen']?.active || updatedNations['south_yemen']?.active)) continue;
    if (id === 'germany' && ((year >= 1945 && year <= 1989) || updatedNations['west_germany']?.active || updatedNations['east_germany']?.active)) continue;
    if (!nat.isHistorical && !nat.active && nat.fifaJoinYear <= year && !blockedIds.has(id)) {
      const adjustedElo = skipEloAdjustIds?.has(id)
        ? nat.elo
        : getCalibratedEloForYear(nat, year);
      const activated = { ...nat, active: true, elo: adjustedElo };
      updatedNations[id] = activated;
      newlyJoined.push(activated);
    }
  }

  return { updatedNations, newlyJoined };
}

export function createInitialState(preset: ScenarioPreset): TimelineState {
  let nations = createBaseNations();

  if (preset.useAllFifaNations) {
    for (const id of Object.keys(nations)) {
      nations[id].active = !nations[id].isHistorical;
    }
  } else {
    for (const id of Object.keys(nations)) {
      nations[id].active = preset.activeNationIds.includes(id);
    }
  }

  calibrateNationsForYear(nations, preset.startYear);
  syncEraNationNames(nations, preset.startYear);
  applyStartSaveEloSwing(nations, 12);
  populateHistoricalTitlesBeforeYear(nations, preset.startYear);

  if (!preset.useAllFifaNations && preset.autoJoinByFifaYear) {
    const skipIds = new Set(Object.keys(preset.eloOverrides));
    nations = syncFifaAffiliations(nations, preset.startYear, true, skipIds).updatedNations;
  }

  for (const [id, elo] of Object.entries(preset.eloOverrides)) {
    if (nations[id]) {
      nations[id].elo = elo;
    }
  }

  // Apply historical FIFA bans/withdrawals active at preset.startYear
  const sy = preset.startYear;
  if (sy >= 1961 && sy < 1992 && nations['south_africa']) nations['south_africa'].bannedUntilYear = 1992;
  if (sy >= 2022 && sy < 2032 && nations['russia']) nations['russia'].bannedUntilYear = 2032;
  if (sy >= 1988 && sy < 1991 && nations['mexico']) nations['mexico'].bannedUntilYear = 1991;
  if (sy >= 1990 && sy < 1994 && nations['chile']) nations['chile'].bannedUntilYear = 1994;
  if (sy >= 1992 && sy < 1995 && nations['serbia_montenegro']) nations['serbia_montenegro'].bannedUntilYear = 1995;
  if (sy === 2025 && nations['congo']) nations['congo'].bannedUntilYear = 2026;

  const activeCount = Object.values(nations).filter((n) => n.active).length;

  return {
    scenarioId: preset.id,
    scenarioName: preset.name,
    startYear: preset.startYear,
    currentYear: preset.startYear,
    lastDriftYear: preset.startYear,
    nations,
    events: preset.events.map((e) => ({ ...e })),
    tournaments: [],
    activeTournament: null,
    chronicle: [
      {
        id: `init_${preset.id}_${simulationId()}`,
        year: preset.startYear,
        kind: 'MILESTONE',
        title: `Timeline Begins: ${preset.name}`,
        summary: `${preset.description} (${activeCount} active nations at start.)`,
      },
    ],
    settings: {
      chaosLevel: 25,
      hostAdvantage: 48,
      goalRateMultiplier: 1.0,
      worldCupSize: preset.defaultWorldCupSize,
      worldCup1930Mode: preset.id === 'classic_1930' ? 'INVITATIONS' : undefined,
      useHistoricalSize: true,
      autoJoinByFifaYear: preset.autoJoinByFifaYear,
      historicalDrift: 35,
      eraDisparityScaling: true,
      qualificationFormatMode: 'ERA_AUTO',
      strictCompetitionCycles: true,
      strengthDriftRate: 60,
      eloMeanReversion: true,
    },
  };
}

const samplePoisson = (lambda: number) => poisson(lambda, simulationRandom);
const sampleDixonColesScores = (home: number, away: number, rho = -0.1) =>
  dixonColes(home, away, rho, simulationRandom);

/** Keep historical/team Elo primary; squad data is a limited residual, scaled by
 * genuine player coverage. Estimated roster fillers must never dominate strength. */
export function squadEloAdjustment(elo: number, overall: number, coverage: number): number {
  const squadElo = 1000 + (overall - 53) * 1100 / 31;
  return Math.max(0, Math.min(1, coverage)) * Math.max(-24, Math.min(24, (squadElo - elo) * 0.30));
}

export function playShootout(teams:string[], squads:ReturnType<typeof getSquadForNation>[], kicks:PenaltyKick[], pools:NonNullable<Match['shootoutPools']>=[], target?:Pair): Pair {
  // Some totals (e.g. 3–5) are possible only when the visitors kick first.
  let first=0;
  let plan=target&&shootoutPlan(target);
  if(target&&!plan){
    first=1;
    plan=shootoutPlan([target[1],target[0]]);
  }
  // Legacy editors allowed unreachable totals. Keep those as a score only.
  if(target&&!plan)return target;
  if(squads.some(players=>!players.length)){
    if(target)return target
    // Score-only shootout. No fictional kickers, keepers or eligibility pools.
    const scores:Pair=[0,0]
    for(let i=0;;i++){
      if(simulationRandom()<.75)scores[i%2]++
      if(shootoutFinished(i+1,scores[0],scores[1]))return scores
    }
  }
  const ordered=squads.map(kickOrder);
  const size=Math.min(...ordered.map(s=>s.length));
  squads=ordered.map((players,i)=>{
    const keeper=players.find(p=>p.position==='GK');
    if(!keeper||new Set(players.map(p=>p.id)).size!==players.length)throw new Error('Invalid shootout lineup');
    const chosen=players.filter(p=>p!==keeper).slice(0,size-1);
    const eligible=kickOrder([...chosen,keeper]);
    // Vary the opening order among the strongest five on a manual reroll.
    if(plan)for(let j=Math.min(5,eligible.length)-1;j>0;j--){
      const k=Math.floor(simulationRandom()*(j+1));
      [eligible[j],eligible[k]]=[eligible[k],eligible[j]];
    }
    pools.push({teamId:teams[i],order:eligible.map(p=>p.id),keeperId:keeper.id,excluded:players.filter(p=>!eligible.includes(p)).map(p=>p.id)});
    return eligible;
  });
  const scores:[number,number] = [0,0];
  for (let round=0; ;round++) {
    for (const side of [first,1-first]) {
      const taker=squads[side][round%size];
      const kick=takePenalty(teams[side],taker,squads[1-side],plan?.[kicks.length]);
      kicks.push(kick);
      if(kick.outcome==='scored')scores[side]++;
      if(shootoutFinished(kicks.length,scores[first],scores[1-first]))return scores;
    }
  }
}

export function computeMatchEloAndNarrative(
  match: Match,
  home: Nation,
  away: Nation,
  homeScore: number,
  awayScore: number,
  homePen: number | null,
  awayPen: number | null,
  effHome: number,
  effAway: number,
  eloMeanReversion = true,
  decidedBy?: MatchDeciderType,
  replayScore?: string,
  overrideWinnerId?: string | null,
  eloImpactMult = 1.0,
  liveGapCorrection = 0
) {
  let winnerId: string | null = overrideWinnerId ?? null;
  if (!winnerId) {
    if (homeScore > awayScore) winnerId = home.id;
    else if (awayScore > homeScore) winnerId = away.id;
    else if (homePen !== null && awayPen !== null) {
      winnerId = homePen > awayPen ? home.id : away.id;
    }
  }

  const expectedHome = 1 / (1 + Math.pow(10, (effAway - effHome - liveGapCorrection) / 400));
  const actualHome =
    homeScore > awayScore
      ? 1
      : awayScore > homeScore
        ? 0
        : homePen !== null && awayPen !== null
          ? homePen > awayPen
            ? 0.75
            : 0.25
          : winnerId !== null && decidedBy!=='REPLAY' && decidedBy!=='LOTS'
            ? winnerId === home.id
              ? 0.75
              : 0.25
            : 0.5;

  const stageK =
    match.stage === 'FINAL'
      ? 56
      : match.stage === 'SF'
        ? 46
        : match.stage === 'QF'
          ? 40
          : match.stage === 'R16' || match.stage === 'R32' || match.stage === 'R64' || match.stage === 'R128'
            ? 36
            : match.stage === 'PLAYOFF'
              ? 34
              : match.stage === 'QUAL'
                ? 24
                : 30;
  const gd = Math.abs(homeScore - awayScore);
  const gdMult = gd <= 1 ? 1 : gd === 2 ? 1.25 : gd <= 4 ? 1.45 : 1.65;
  const maxStep = match.stage === 'FINAL' ? 56 : 48;
  const rawDeltaHome = Math.max(
    -maxStep,
    Math.min(maxStep, stageK * gdMult * eloImpactMult * (actualHome - expectedHome))
  );
  const positiveTeamElo = rawDeltaHome >= 0 ? home.elo : away.elo;
  // Apply anti-snowball damping to the transfer, not just to the winner.
  // Otherwise every elite win permanently destroys rating points from the pool.
  const gainFactor = eloMeanReversion && positiveTeamElo > 1940
    ? Math.max(0.22, 1 - ((positiveTeamElo - 1940) / 210) * 0.78)
    : 1;
  const transfer = match.unrated ? 0 : Math.round(rawDeltaHome * gainFactor) || 0;
  const eloDeltaHome = transfer;
  const eloDeltaAway = transfer === 0 ? 0 : -transfer;

  // Upset calculation is strictly home-advantage-free (uses raw pre-match Elo + National Team Prestige) and includes shock draws
  const homePrestige = computeNationPrestige(home, match.matchYear ?? 2026);
  const awayPrestige = computeNationPrestige(away, match.matchYear ?? 2026);

  let isDrawUpset = false;
  let isEloUpset = false;
  let isDecisiveUpset = false;
  let rawUnderdogGap = 0;
  let drawUnderdog = home;
  let drawFavorite = away;

  if (winnerId !== null) {
    const winner = winnerId === home.id ? home : away;
    const loser = winnerId === home.id ? away : home;
    const winnerPrestige = winnerId === home.id ? homePrestige : awayPrestige;
    const loserPrestige = winnerId === home.id ? awayPrestige : homePrestige;
    rawUnderdogGap = loser.elo - winner.elo;
    const prestigeGap = loserPrestige - winnerPrestige;

    isEloUpset = (rawUnderdogGap >= 185 && prestigeGap >= 5) || rawUnderdogGap >= 260;
    const isPedigreeMinnowUpset =
      winnerPrestige <= 22 &&
      loserPrestige >= 50 &&
      prestigeGap >= 36 &&
      winner.elo < 1860 &&
      rawUnderdogGap >= -30;
    const isPedigreeChallengerUpset =
      rawUnderdogGap >= 125 &&
      prestigeGap >= 42 &&
      winnerPrestige <= 34 &&
      winner.elo < 1875;

    isDecisiveUpset = isEloUpset || isPedigreeMinnowUpset || isPedigreeChallengerUpset;
  } else if (homeScore === awayScore) {
    const homeIsDog = home.elo !== away.elo ? home.elo < away.elo : homePrestige < awayPrestige;
    drawUnderdog = homeIsDog ? home : away;
    drawFavorite = homeIsDog ? away : home;
    const dogPrestige = homeIsDog ? homePrestige : awayPrestige;
    const favPrestige = homeIsDog ? awayPrestige : homePrestige;
    const rawDrawGap = drawFavorite.elo - drawUnderdog.elo;
    const drawPrestigeGap = favPrestige - dogPrestige;

    isDrawUpset =
      (rawDrawGap >= 250 && drawPrestigeGap >= 10) ||
      rawDrawGap >= 330 ||
      (rawDrawGap >= 170 &&
        dogPrestige <= 16 &&
        favPrestige >= 55 &&
        drawPrestigeGap >= 44 &&
        drawUnderdog.elo < 1760);
  }

  const isUpset = isDrawUpset || isDecisiveUpset;

  let narrative: string | undefined;
  if(decidedBy==='LOTS'&&winnerId){
    narrative=(winnerId===home.id?home:away).name+' advance by coin toss after extra time.';
  } else if (isDrawUpset) {
    narrative = `Shock draw! ${drawUnderdog.name} hold ${drawFavorite.name} ${homeScore}-${awayScore}.`;
  } else if (isUpset && winnerId) {
    const winner = winnerId === home.id ? home : away;
    const loser = winnerId === home.id ? away : home;
    const prefix = rawUnderdogGap >= 260 ? 'Giant killing!' : !isEloUpset ? 'Historic upset!' : 'Shock upset!';
    const decSuffix =
      decidedBy === 'REPLAY' && replayScore
        ? ` in a Replay (${replayScore})`
        : decidedBy === 'GOLDEN_GOAL'
          ? ' via Golden Goal'
          : decidedBy === 'SILVER_GOAL'
            ? ' via Silver Goal'
            : homePen !== null
              ? ` on penalties (${homePen}-${awayPen})`
              : ` ${homeScore}-${awayScore}`;
    narrative = `${prefix} ${winner.name} shock ${loser.name}${decSuffix}.`;
  } else if (decidedBy === 'REPLAY' && replayScore && winnerId) {
    const winner = winnerId === home.id ? home : away;
    narrative = `Level after Extra Time — ${winner.name} win the Replay ${replayScore}!`;
  } else if (decidedBy === 'GOLDEN_GOAL' && winnerId) {
    const winner = winnerId === home.id ? home : away;
    narrative = `Golden Goal in Extra Time! ${winner.name} strike first to advance (${homeScore}-${awayScore}).`;
  } else if (decidedBy === 'SILVER_GOAL' && winnerId) {
    const winner = winnerId === home.id ? home : away;
    narrative = `Silver Goal! ${winner.name} lead after Extra Time first half (${homeScore}-${awayScore}).`;
  } else if (homePen !== null && awayPen !== null && winnerId) {
    const winner = winnerId === home.id ? home : away;
    narrative = `${winner.name} hold their nerve in a dramatic shootout (${homePen}-${awayPen} pen).`;
  } else if (gd >= 6 && winnerId) {
    const winner = winnerId === home.id ? home : away;
    const loser = winnerId === home.id ? away : home;
    narrative = `Historic demolition: ${winner.name} crush ${loser.name} ${homeScore}-${awayScore}!`;
  } else if (gd >= 4 && winnerId) {
    const winner = winnerId === home.id ? home : away;
    const loser = winnerId === home.id ? away : home;
    narrative = `Statement rout: ${winner.name} demolish ${loser.name} ${homeScore}-${awayScore}.`;
  }

  return { winnerId, eloDeltaHome, eloDeltaAway, isUpset, narrative };
}

export function getTournamentHostIds(
  t: Pick<Tournament, 'hostId' | 'hostIds'>
): string[] {
  return t.hostIds && t.hostIds.length > 0 ? t.hostIds : t.hostId ? [t.hostId] : [];
}

export function competitionSupportsQualifiersInYear(
  type: CompetitionType,
  year: number,
  drawMode?: DrawMode
): boolean {
  if (type === 'WORLD_CUP' && year <= 1930) return false;
  if (type === 'OLYMPICS' && year <= 1952) return false;
  return COMPETITION_META[type].supportsQualifiers;
}

export function describeDrawMethod(year: number): {
  style: 'EARLY_SEEDS' | 'REGIONAL_POTS' | 'RANKED_POTS';
  label: string;
} {
  if (year <= 1958) {
    return {
      style: 'EARLY_SEEDS',
      label: 'Committee Top Seeds + Open Unseeded Draw (1930–1958)',
    };
  }
  if (year <= 1978) {
    return {
      style: 'REGIONAL_POTS',
      label: 'Seeded Pot 1 + Strength/Regional Pots (1962–1978)',
    };
  }
  return {
    style: 'RANKED_POTS',
    label: 'Ranked Seeded Pots (Pot 1–N · Shuffled Per Pot)',
  };
}

function getMatchImportanceProfile(
  competitionType: CompetitionType,
  stage: Match['stage'],
  isKnockout: boolean
): { gapMultiplier: number; parityCompression: number; noiseMult: number } {
  if (
    competitionType === 'ARAB_CUP' ||
    competitionType === 'EAFF_CUP' ||
    competitionType === 'BALTIC_CUP' ||
    competitionType === 'AFF_CUP' ||
    competitionType === 'GULF_CUP' ||
    competitionType === 'COSAFA_CUP' ||
    competitionType === 'CECAFA_CUP'
  ) {
    return { gapMultiplier: 0.88, parityCompression: 0.24, noiseMult: 1.12 };
  }
  if (competitionType === 'WORLD_CUP') {
    const isFinalsKo = isKnockout && stage !== 'QUAL' && stage !== 'PLAYOFF';
    return isFinalsKo
      ? { gapMultiplier: 1.28, parityCompression: 0, noiseMult: 0.62 }
      : { gapMultiplier: 1.20, parityCompression: 0, noiseMult: 0.72 };
  }
  if (
    (competitionType === 'COPA_AMERICA' || competitionType === 'GOLD_CUP' || competitionType === 'NATIONS_LEAGUE') &&
    !isKnockout &&
    stage !== 'QUAL'
  ) {
    // Heavyweights occasionally rotate / field experimental or B-team lineups in group/league stages
    return { gapMultiplier: 0.96, parityCompression: 0.16, noiseMult: 0.95 };
  }
  if (isKnockout && stage !== 'QUAL') {
    return { gapMultiplier: 1.10, parityCompression: 0, noiseMult: 0.80 };
  }
  return { gapMultiplier: 1.08, parityCompression: 0, noiseMult: 0.82 };
}

export function tournamentFixture(t: Tournament, match: Match, report=false): Match {
  return t.type === 'CUSTOM' ? {...match, unrated: t.customConfig?.affectRatings === false} : recordedFixture(t,match,report);
}

export function simulateMatch(
  match: Match,
  nations: Record<string, Nation>,
  hostIdOrIds: string | string[],
  year: number,
  settings: SimSettings,
  isKnockout: boolean,
  competitionType: CompetitionType = 'WORLD_CUP',
  suspendedKeys?: Set<string>,
  strengthSnapshot?: Record<string, number>,
  tie:Tie={}, fixed?:FixedResult,
  // An edited first leg can require a new decider after an existing 90-minute score.
  regulationOnly?:FixedResult['score']
): { updatedMatch: Match; eloDeltaHome: number; eloDeltaAway: number } {
  if (!match.homeId || !match.awayId) {
    return { updatedMatch: match, eloDeltaHome: 0, eloDeltaAway: 0 };
  }

  const decider=decision(match,competitionType,year,isKnockout,tie);
  if(fixed) decider.validate(fixed);
  if(decider.blocked) return {updatedMatch:match,eloDeltaHome:0,eloDeltaAway:0};
  if (match.awardedScore) {
    const [homeScore,awayScore] = match.awardedScore;
    return {updatedMatch:{...match,played:true,homeScore,awayScore,
      winnerId:homeScore===awayScore?null:homeScore > awayScore ? match.homeId : match.awayId,
      narrative:'Awarded fixture · no match played'},eloDeltaHome:0,eloDeltaAway:0};
  }
  const home = nations[match.homeId];
  const away = nations[match.awayId];
  if (!home || !away) {
    return { updatedMatch: match, eloDeltaHome: 0, eloDeltaAway: 0 };
  }

  const effYear = fixtureYear(match,year);
  const hostSet = new Set(Array.isArray(hostIdOrIds) ? hostIdOrIds : [hostIdOrIds]);
  const era = getEraMatchProfile(effYear);
  const rules = decider.rules;
  const useDisparity = settings.eraDisparityScaling ?? true;
  const model=((fixed||regulationOnly)&&match.matchModel)||settings.matchModel||'classic';
  const calibrated=model==='calibrated';
  const scoringMult = !useDisparity?1:!calibrated?era.baseScoringMult:
    effYear<1960?1.51:effYear<1970?1.22:effYear<1980?1:effYear<1990?.91:1;

  const chaosCompression = gapScale(settings.chaosLevel);
  const importance = getMatchImportanceProfile(competitionType, match.stage, isKnockout);
  const venue = matchVenue(match, nations, [...hostSet], effYear, settings.hostAdvantage,model,competitionType);
  const stadium = venue.stadium;
  const homeHostBonus = venue.home.net;
  const awayHostBonus = venue.away.net;

  // Pedigree composure in Finals knockouts (historic pedigree & experience handle pressure better)
  const isFinalsKo = isKnockout && match.stage !== 'PLAYOFF' && match.stage !== 'QUAL';
  const homePrestigeBonus = isFinalsKo ? Math.round(computeNationPrestige(home, effYear) * 0.45) : 0;
  const awayPrestigeBonus = isFinalsKo ? Math.round(computeNationPrestige(away, effYear) * 0.45) : 0;

  // Prevent mid-tournament snowballing: keep actual pitch strength anchored to tournament start
  // (live ranking Elo still updates after every match, while pitch strength shifts at most ±10 Elo)
  const getMatchStrengthElo = (nat: Nation): number => {
    const snap = strengthSnapshot?.[nat.id];
    if (snap === undefined) return nat.elo;
    const formNudge = Math.max(-10, Math.min(10, Math.round((nat.elo - snap) * 0.2)));
    return snap + formNudge;
  };
  const homeMatchElo = getMatchStrengthElo(home);
  const awayMatchElo = getMatchStrengthElo(away);

  // Squad-strength residual impact (±24 Elo max) relative to Elo baseline + positional GK/DF/FW/MF profile
  // Only share selection within this match. The next match may have different bans or ratings.
  const replaying=!!(fixed||regulationOnly)&&(match.played||!!match.ratingContext)
  const dynamics=match.kickoffDynamics??(!replaying&&settings.matchDynamics==='shared-v1'?(()=>{
    const day=[home,away].map(n=>match.fixtureDate?dateDay(match.fixtureDate):matchDay(effYear,undefined,n.workloads?.at(-1)?.day)) as [number,number]
    const context=[home,away].map((n,i)=>nationalContext(n.workloads,day[i]))
    return {day,morale:context.map(c=>c.morale) as [number,number],fatigue:context.map(c=>c.fatigue) as [number,number]}
  })():undefined)
  const teamsManaged=settings.management?.enabled?settings.management.teams:undefined
  const advanced=!!(teamsManaged?.[home.id]||teamsManaged?.[away.id]||dynamics&&effYear>=1990)
  // Keep player IDs stable across suspensions. Filter after building the eligible age pool.
  const roster=(nat:Nation)=>getSquadForNation(effYear<2031?fixtureAssociation(nat,nat===home?away:home):nat,effYear,competitionType,undefined,advanced&&effYear>=2031?undefined:suspendedKeys);
  function available(n:Nation){
    const pool=roster(n)
    if(advanced||!n.workloads?.length)return pool
    const form=formFrom(n.workloads)
    const day=matchDay(effYear,match.fixtureDate,n.workloads.at(-1)?.day)
    return pool.filter(p=>!form[canonicalPlayerId(p.id)]?.ban&&!(form[canonicalPlayerId(p.id)]?.until>day))
  }
  const homeRoster=available(home), awayRoster=available(away);
  const computeSquadProfile = (sq:Readonly<typeof homeRoster>) => {
    if (sq.length < 7) return null;
    const top11 = [...sq].sort((a, b) => b.rating - a.rating).slice(0, 11);
    const overall = top11.reduce((s, pl) => s + pl.rating, 0) / top11.length;

    const gks = sq.filter((p) => p.position === 'GK').sort((a, b) => b.rating - a.rating);
    const dfs = sq.filter((p) => p.position === 'DF').sort((a, b) => b.rating - a.rating).slice(0, 4);
    const fws = sq.filter((p) => p.position === 'FW').sort((a, b) => b.rating - a.rating).slice(0, 3);
    const mfs = sq.filter((p) => p.position === 'MF').sort((a, b) => b.rating - a.rating).slice(0, 3);

    const gkRating = gks[0] ? estimatedSkill(gks[0],'saving') : overall;
    const dfAvg = dfs.length > 0 ? dfs.reduce((s, p) => s + estimatedSkill(p,"defending"), 0) / dfs.length : overall;
    const fwAvg = fws.length > 0 ? fws.reduce((s, p) => s + estimatedSkill(p,"finishing"), 0) / fws.length : overall;
    const mfAvg = mfs.length > 0 ? mfs.reduce((s, p) => s + estimatedSkill(p,"creation"), 0) / mfs.length : overall;

    const defense = gkRating * 0.35 + dfAvg * 0.65;
    const attack = fwAvg * 0.55 + mfAvg * 0.45;
    return {
      overall,
      coverage: top11.filter(p=>calibrated?p.source==="documented":p.isReal).length / top11.length,
      attackTilt: attack - overall,
      defenseTilt: defense - overall,
    };
  };
  const hProf = model==="neutral"?null:computeSquadProfile(homeRoster);
  const aProf = model==="neutral"?null:computeSquadProfile(awayRoster);
  const blendStrength = (elo:number, profile:typeof hProf) =>
    elo + (profile ? squadEloAdjustment(elo, profile.overall, profile.coverage) : 0);
  const effHomeBase = blendStrength(homeMatchElo,hProf) + homeHostBonus + homePrestigeBonus;
  const effAwayBase = blendStrength(awayMatchElo,aProf) + awayHostBonus + awayPrestigeBonus;
  let effHome = effHomeBase;
  let effAway = effAwayBase;
  let eloImpactMult = 1.0;

  if (competitionType === 'OLYMPICS') {
    const olRule = getOlympicEligibilityRule(effYear);
    eloImpactMult = olRule.eloImpactMult;
    const compressToward = (elo: number, anchor: number, strength: number) =>
      anchor + (elo - anchor) * (1 - strength);
    const adjustOlympicStrength = (nat: Nation, eff: number): number => {
      const bonus = eff - nat.elo;
      const conf = getEffectiveConfederation(nat, effYear);
      if (olRule.mode === 'AMATEUR_ONLY') {
        if (EASTERN_BLOC_STATE_AMATEUR_IDS.has(nat.id)) {
          return nat.elo + 25 + bonus;
        }
        if (conf === 'UEFA' || conf === 'CONMEBOL') {
          return compressToward(nat.elo, 1600, olRule.parityCompression) + bonus;
        }
        return compressToward(nat.elo, 1540, olRule.parityCompression * 0.4) + bonus;
      }
      if (olRule.mode === 'NON_WC_PROS') {
        if (conf === 'UEFA' || conf === 'CONMEBOL') {
          return compressToward(nat.elo, 1660, olRule.parityCompression) + bonus;
        }
        return nat.elo + bonus;
      }
      if (olRule.mode === 'U23_ONLY' || olRule.mode === 'U23_PLUS_3') {
        return compressToward(nat.elo, 1680, olRule.parityCompression) + bonus;
      }
      return eff;
    };
    effHome = adjustOlympicStrength(home, effHomeBase);
    effAway = adjustOlympicStrength(away, effAwayBase);
  } else if (importance.parityCompression > 0) {
    const compressRotatedFavorite = (nat: Nation, eff: number): number => {
      const bonus = eff - nat.elo;
      const anchor = 1780;
      const compressed =
        nat.elo > anchor
          ? anchor + (nat.elo - anchor) * (1 - importance.parityCompression)
          : nat.elo;
      return compressed + bonus;
    };
    effHome = compressRotatedFavorite(home, effHomeBase);
    effAway = compressRotatedFavorite(away, effAwayBase);
  }

  const rawGap = effHome - effAway;
  const absRaw = Math.abs(rawGap);

  // Stage tactical tightness: Finals & Knockouts are disciplined, while big mismatches open up naturally
  const baseTightness = isFinalsKo ? 0.90 : match.stage === 'GROUP' ? 0.95 : 1.0;
  const stageTightness = Math.min(1.0, baseTightness + Math.max(0, (absRaw - 250) / 2800));
  let totalGoalsMean = 2.52 * scoringMult * settings.goalRateMultiplier * stageTightness;

  // Elo win-expectancy share scaled by match importance (realistic 100-250 Elo games, firm 500+ mismatches)
  let shareHome = scoringShare(calibrated?rawGap*.9:rawGap,settings.chaosLevel,importance.gapMultiplier);

  if (useDisparity && absRaw > 380) {
    const excess = (absRaw - 380) * chaosCompression * era.disparityMult;
    totalGoalsMean += Math.min(1.15, excess / 360);
  }
  const shareAway = 1 - shareHome;

  // Gentle mismatch multiplier: suppresses 400+ Elo underdog flukes without blowing up scores to 8-0
  let homeMismatchMult = 1;
  let awayMismatchMult = 1;
  if (absRaw > 280 && !calibrated) {
    const mismatchRatio = Math.min(1.4, ((absRaw - 280) * chaosCompression) / 300);
    const favMult = 1 + Math.min(0.32, mismatchRatio * 0.23);
    const dogMult = Math.max(0.24, 1 - mismatchRatio * 0.50);
    if (rawGap >= 0) {
      homeMismatchMult = favMult;
      awayMismatchMult = dogMult;
    } else {
      awayMismatchMult = favMult;
      homeMismatchMult = dogMult;
    }
  }

  const eraTacticalMult = (natId: string): number => {
    if (natId === 'hungary' && effYear >= 1950 && effYear <= 1956) return 1.09; // Mighty Magyars
    if (natId === 'brazil' && effYear >= 1958 && effYear <= 1970) return 1.07; // Joga Bonito
    if (natId === 'netherlands' && effYear >= 1973 && effYear <= 1978) return 1.07; // Total Football
    if (natId === 'italy' && effYear >= 1962 && effYear <= 1974) return 0.90; // Catenaccio
    if (natId === 'spain' && effYear >= 2008 && effYear <= 2012) return 0.94; // Tiki-Taka control
    return 1.0;
  };
  // Positional squad balance: stronger GK & DF suppress opponent scoring; stronger FW & MF lift team scoring
  const homePosAttackMult = hProf ? Math.max(0.88, Math.min(1.13, 1 + hProf.attackTilt * 0.014)) : 1.0;
  const awayPosAttackMult = aProf ? Math.max(0.88, Math.min(1.13, 1 + aProf.attackTilt * 0.014)) : 1.0;
  const awayPosDefSuppress = aProf ? Math.max(0.85, Math.min(1.15, 1 - aProf.defenseTilt * 0.018)) : 1.0;
  const homePosDefSuppress = hProf ? Math.max(0.85, Math.min(1.15, 1 - hProf.defenseTilt * 0.018)) : 1.0;
  const homeStyle = Math.max(
    0.78,
    Math.min(1.24, (1 + (home.attackBias - away.defenseBias) / 170) * eraTacticalMult(home.id) * homePosAttackMult * awayPosDefSuppress)
  );
  const awayStyle = Math.max(
    0.78,
    Math.min(1.24, (1 + (away.attackBias - home.defenseBias) / 170) * eraTacticalMult(away.id) * awayPosAttackMult * homePosDefSuppress)
  );

  const noiseScale = formNoise(settings.chaosLevel) * importance.noiseMult;
  const homeNoise = 1 + (simulationRandom() * 2 - 1) * noiseScale;
  const awayNoise = 1 + (simulationRandom() * 2 - 1) * noiseScale;

  const lambdaHome = Math.max(
    0.05,
    Math.min(era.maxLambda, totalGoalsMean * shareHome * homeMismatchMult * homeStyle * homeNoise * (dynamics?preparationMultiplier(dynamics.morale[0],dynamics.fatigue[0]):1))
  );
  const lambdaAway = Math.max(
    0.05,
    Math.min(era.maxLambda, totalGoalsMean * shareAway * awayMismatchMult * awayStyle * awayNoise * (dynamics?preparationMultiplier(dynamics.morale[1],dynamics.fatigue[1]):1))
  );

  const preHomeRed = simulationRandom() < 0.015 ? 1 : 0;
  const preAwayRed = simulationRandom() < 0.015 ? 1 : 0;
  const aiPlans=dynamics&&effYear>=1990?[home,away].map((n,i)=>teamsManaged?.[n.id]??automaticTactics(i?-rawGap:rawGap,dynamics.fatigue[i])):undefined
  const lineups=[home,away].map((n,i)=>{
    const players=i?awayRoster:homeRoster
    const day=advanced?(dynamics?.day[i]??matchDay(effYear,match.fixtureDate,n.workloads?.at(-1)?.day)):0
    const loads=advanced&&dynamics?n.workloads?.filter(w=>(w.confidenceDay??w.day)<=day).map(w=>w.confidenceDay===undefined?w:{...w,day:w.confidenceDay}).sort((a,b)=>a.day-b.day):n.workloads
    const selection=advanced?selectTeam(n.id,players,aiPlans?.[i]??teamsManaged?.[n.id],
      day,formFrom(loads),suspendedKeys,effYear,false,true,simulationRules()?.naturalOnly!==false):undefined
    return planLineup(n,effYear,competitionType,i?preAwayRed:preHomeRed,suspendedKeys,players,selection)
  });
  // The result and team statistics remain simulatable even without a legal XI.
  const teamOnly=lineups.some(p=>!p.appearances.length)
  if(teamOnly)for(const plan of lineups){
    plan.appearances=[];plan.incidents=[];plan.cards=[];plan.squad=[]
    plan.selection=undefined
  }
  const exposure=scoringExposure(lineups,[lambdaHome,lambdaAway],simulationRandom,teamOnly?aiPlans:undefined,!!dynamics);
  const [adjLambdaHome,adjLambdaAway]=exposure.regulation;
  let [extraHome,extraAway]=exposure.extra;
  const baseRho = isKnockout ? -0.10 : -0.09;
  const dcRho = calibrated?(effYear<1960?0:-.12):absRaw >= 360 ? 0 : baseRho * Math.max(0, 1 - Math.max(0, absRaw - 180) / 180);
  let [homeScore,awayScore]=sampleDixonColesScores(adjLambdaHome,adjLambdaAway,dcRho);
  const penalties:PenaltyKick[]=[];
  const penaltyLimit=fixed?.regulation??fixed?.score;
  if(!teamOnly&&(!fixed||fixed.regenerate)&&!regulationOnly)for(const [side,attacker] of [home,away].entries()){
    const sendOff=lineups[1-side].cards.find(c=>c.type==='RED'&&!c.secondYellow);
    const times:number[]=[];
    if(simulationRandom()<(calibrated?.13:.10)){
      times.push(1+Math.floor(simulationRandom()*90));
      if(calibrated&&simulationRandom()<.07) times.push(1+Math.floor(simulationRandom()*90));
    }
    if(sendOff&&simulationRandom()<.2&&!times.includes(sendOff.minute))times.push(sendOff.minute);
    let converted=0;
    for(const minute of new Set(times)){
      const kick=penaltyKick(attacker.id,onPitch(lineups[side],minute),onPitch(lineups[1-side],minute),0,
        {designated:lineups[side].selection?.penaltyTaker});
      // A converted kick consumes one of the fixed regulation goals. Saved
      // and missed kicks remain possible even when the side scored none.
      if(kick.outcome==='scored'&&penaltyLimit&&converted>=penaltyLimit[side])continue;
      penalties.push({...kick,minute});
      if(kick.outcome==='scored'){
        converted++;
        if(side===0)homeScore++;else awayScore++;
      }
    }
  }
  penalties.sort((a,b)=>a.minute!-b.minute!);
  if(fixed) [homeScore,awayScore]=fixed.regulation??fixed.score;
  else if(regulationOnly) [homeScore,awayScore]=regulationOnly;
  const regulationHome = homeScore;
  const regulationAway = awayScore;
  let wentToExtraTime = false;
  let homePen: number | null = null;
  let awayPen: number | null = null;
  const shootout: PenaltyKick[] = [];
  const pools:NonNullable<Match['shootoutPools']>=[];
  let silverFirst:[number,number]|undefined;
  const enterExtraTime=()=>{
    lineups.forEach((p,i)=>extraTimeChange(p,i?away.id:home.id,effYear,competitionType))
    if(advanced&&!teamOnly)[extraHome,extraAway]=exposure.extra
  };
  let decidedBy: MatchDeciderType = 'REGULAR';
  let replayScore: string | undefined;
  let overrideWinnerId: string | null = null;

  if (!fixed && !isKnockout && competitionType === 'WORLD_CUP' && (match.seeded1954 ?? (effYear === 1954 && !match.timelineGroup)) && match.stage === 'GROUP' && homeScore === awayScore) {
    wentToExtraTime = true;
    enterExtraTime();
    homeScore += samplePoisson(extraHome / 3);
    awayScore += samplePoisson(extraAway / 3);
    decidedBy = 'AET';
  }
  if(fixed){
    [homeScore,awayScore]=fixed.score;
    wentToExtraTime=!decider.directKicks&&!!(fixed.regulation||fixed.kicks||fixed.replay||decider.groupExtra&&homeScore===awayScore);
    if(wentToExtraTime){
      enterExtraTime();
      if(rules.knockoutDecider==='SILVER_GOAL')silverFirst=match.decidedBy==='SILVER_GOAL'
        ?[homeScore-regulationHome,awayScore-regulationAway]:[0,0];
    }
    if(decider.directLots&&fixed.lots&&homeScore===awayScore){
      decidedBy='LOTS';
      wentToExtraTime=true;
      overrideWinnerId=fixed.lots;
    }else if(fixed.kicks){
      [homePen,awayPen]=fixed.kicks;
      playShootout([home.id,away.id],lineups.map(p=>onPitch(p,wentToExtraTime?120:90)),shootout,pools,fixed.kicks);
      decidedBy='PENS';
    }else if(fixed.replay){
      const [h,a]=fixed.replay;
      decidedBy='REPLAY';
      replayScore=h+'-'+a+(h===a?' (lots)':'');
      overrideWinnerId=h===a?fixed.lots!:h>a?home.id:away.id;
    }else if(wentToExtraTime) decidedBy=rules.knockoutDecider==='GOLDEN_GOAL'?'GOLDEN_GOAL':
      silverFirst&&match.decidedBy==='SILVER_GOAL'?'SILVER_GOAL':'AET';
  }else if (isKnockout && decider.margin(homeScore,awayScore)===0) {
    wentToExtraTime = !decider.directKicks;
    if(wentToExtraTime)enterExtraTime();
    if(decider.directKicks){
      [homePen,awayPen]=playShootout([home.id,away.id],lineups.map(p=>onPitch(p,90)),shootout,pools);
      decidedBy='PENS';
    }else if (rules.knockoutDecider === 'GOLDEN_GOAL') {
      const etTotal = (extraHome + extraAway) * 0.30;
      const pGoalInEt = 1 - Math.exp(-etTotal);
      if (simulationRandom() < pGoalInEt) {
        if (simulationRandom() < extraHome / Math.max(0.05, extraHome + extraAway)) {
          homeScore += 1;
        } else {
          awayScore += 1;
        }
        decidedBy = 'GOLDEN_GOAL';
      } else {
        const [hp, ap] = playShootout([home.id,away.id],lineups.map(p=>onPitch(p,120)),shootout,pools);
        homePen = hp;
        awayPen = ap;
        decidedBy = 'PENS';
      }
    } else if (rules.knockoutDecider === 'SILVER_GOAL') {
      const h1 = samplePoisson(extraHome * 0.16);
      const a1 = samplePoisson(extraAway * 0.16);
      silverFirst=[h1,a1];
      homeScore += h1;
      awayScore += a1;
      if (decider.margin(homeScore,awayScore)!==0) {
        decidedBy = 'SILVER_GOAL';
      } else {
        const h2 = samplePoisson(extraHome * 0.16);
        const a2 = samplePoisson(extraAway * 0.16);
        homeScore += h2;
        awayScore += a2;
        if (decider.margin(homeScore,awayScore)!==0) {
          decidedBy = 'AET';
        } else {
          const [hp, ap] = playShootout([home.id,away.id],lineups.map(p=>onPitch(p,120)),shootout,pools);
          homePen = hp;
          awayPen = ap;
          decidedBy = 'PENS';
        }
      }
    } else if (rules.knockoutDecider === 'REPLAY') {
      const etH = samplePoisson(extraHome * 0.31);
      const etA = samplePoisson(extraAway * 0.31);
      homeScore += etH;
      awayScore += etA;
      if (decider.margin(homeScore,awayScore)!==0) {
        decidedBy = 'AET';
      } else if(decider.directLots){
        decidedBy='LOTS';
        overrideWinnerId=simulationRandom()<0.5?home.id:away.id;
      } else {
        const [rH,rA] = sampleDixonColesScores(lambdaHome * 0.96, lambdaAway * 0.96, -0.1);
        decidedBy = 'REPLAY';
        replayScore = `${rH}-${rA}`+(rH===rA?' (lots)':'');
        overrideWinnerId = (rH===rA ? simulationRandom()<0.5 : rH>rA) ? home.id : away.id;
      }
    } else {
      const etHome = samplePoisson(extraHome * 0.31);
      const etAway = samplePoisson(extraAway * 0.31);
      homeScore += etHome;
      awayScore += etAway;
      if (decider.margin(homeScore,awayScore)!==0) {
        decidedBy = 'AET';
      } else {
        const [hp, ap] = playShootout([home.id,away.id],lineups.map(p=>onPitch(p,120)),shootout,pools);
        homePen = hp;
        awayPen = ap;
        decidedBy = 'PENS';
      }
    }
  }

  const ratingContext=(fixed||regulationOnly)&&match.ratingContext?match.ratingContext:{
    home:home.elo,away:away.elo,effectiveHome:effHome,effectiveAway:effAway,multiplier:eloImpactMult,reversion:settings.eloMeanReversion??true,
    // Later victories cannot keep collecting points at an outdated expectation.
    liveGapCorrection: (home.elo-homeMatchElo)-(away.elo-awayMatchElo)
  };
  const goals:NonNullable<Match['goals']>=[];
  const teams=[home,away];
  for(const [side,team] of teams.entries()){
    const regulation=side?regulationAway:regulationHome;
    const open=regulation-penalties.filter(k=>k.teamId===team.id&&k.outcome==='scored').length;
    const extra=(side?awayScore:homeScore)-regulation;
    for(let n=-open;n<extra;n++){
      const minute=n<0?exposure.minute(side):silverFirst?
        (n<silverFirst[side]?91:106)+Math.floor(simulationRandom()*15):91+Math.floor(simulationRandom()*30);
      if(teamOnly){
        goals.push({teamId:team.id,minute,scorerName:'',teamOnly:true})
        continue
      }
      const own=!fixed&&simulationRandom()<.017;
      const available=onPitch(lineups[own?1-side:side],minute);
      goals.push(openPlayGoal(team.id,minute,available,own?teams[1-side].id:undefined));
    }
  }
  goals.push(...penalties.filter(k=>k.outcome==='scored').map(k=>({minute:k.minute!,scorerName:k.taker,scorerId:k.takerId,isReal:k.isReal,teamId:k.teamId,isPenalty:true})));
  goals.sort((a,b)=>a.minute-b.minute);
  const duration=matchDuration({goals,decidedBy,wentToExtraTime});
  const stats = generateMatchStats(
    home,
    away,
    homeScore,
    awayScore,
    effHome,
    effAway,
    adjLambdaHome+extraHome*(duration-90)/90,
    adjLambdaAway+extraAway*(duration-90)/90,
    effYear,
    goals,
    competitionType,
    { home: preHomeRed, away: preAwayRed }, [...penalties,...shootout], suspendedKeys, duration, lineups, dynamics?possessionShift(teamOnly&&aiPlans?aiPlans.map(p=>({formation:'4-4-2',captain:'',...p})):lineups.map(p=>p.selection?.sheet))+manpowerPossessionShift(lineups.flatMap(p=>p.cards),home.id,duration):undefined, dynamics?exposure.chanceMinute:undefined
  );

  const cards=lineups.flatMap(p=>p.cards).sort((a,b)=>a.minute-b.minute);

  const { winnerId, eloDeltaHome, eloDeltaAway, isUpset, narrative: baseNarrative } = computeMatchEloAndNarrative(
    match,
    {...home,elo:ratingContext.home},
    {...away,elo:ratingContext.away},
    homeScore,
    awayScore,
    homePen,
    awayPen,
    ratingContext.effectiveHome,
    ratingContext.effectiveAway,
    ratingContext.reversion,
    decidedBy,
    replayScore,
    overrideWinnerId,
    ratingContext.multiplier,
    ratingContext.liveGapCorrection ?? 0
  );
  const gap=decider.margin(homeScore,awayScore);
  const tieWinnerId=tie.first ? (gap===0 ? overrideWinnerId??(homePen! > awayPen! ?home.id:away.id) : gap>0?home.id:away.id) : undefined;
  const narrative=tieWinnerId ? nations[tieWinnerId].name+' advance '+(decidedBy==='PENS'?'on penalties':decidedBy==='REPLAY'?'after a replay':
    homeScore+tie.first!.awayScore! ===awayScore+tie.first!.homeScore!?'on away goals':'on aggregate')+'.' : baseNarrative;

  const fillBase =
    match.stage === 'FINAL'
      ? 0.97 + simulationRandom() * 0.03
      : match.stage === 'SF' || match.stage === 'QF' || hostSet.has(home.id) || hostSet.has(away.id)
        ? 0.88 + simulationRandom() * 0.12
        : 0.72 + simulationRandom() * 0.25;
  const anchoredStats = {
    ...stats,
    attendance: Math.round(stadium.capacity * Math.min(1, fillBase)),
  };

  return {
    updatedMatch: {
      ...match,
      ...(dynamics?{kickoffDynamics:dynamics}:{}),
      penalties,
      formations:teamOnly?undefined:{[home.id]:lineups[0].formation!,[away.id]:lineups[1].formation!},
      sheets:advanced&&!teamOnly?{[home.id]:lineups[0].selection!.sheet,[away.id]:lineups[1].selection!.sheet}:undefined,
      synthetic:fixed||regulationOnly?true:undefined,
      effects:undefined,
      regulation:[regulationHome,regulationAway],
      ratingContext,
      tieWinnerId,
      homeScore,
      awayScore,
      homePen,
      awayPen,
      shootout,
      shootoutPools:pools.length?pools:undefined,
      matchModel:model,
      strengthBreakdown:(fixed||regulationOnly)&&match.strengthBreakdown?match.strengthBreakdown:[
        {teamId:home.id,anchor:homeMatchElo,squad:effHomeBase-homeHostBonus-homePrestigeBonus-homeMatchElo,venue:homeHostBonus,effective:effHome,intensity:lambdaHome},
        {teamId:away.id,anchor:awayMatchElo,squad:effAwayBase-awayHostBonus-awayPrestigeBonus-awayMatchElo,venue:awayHostBonus,effective:effAway,intensity:lambdaAway}],
      wentToExtraTime,
      decidedBy,
      replayScore,
      lotWinnerId:decidedBy==='LOTS'?overrideWinnerId??undefined:undefined,
      played: true,
      winnerId:tie.first?(homeScore===awayScore?null:homeScore>awayScore?home.id:away.id):winnerId,
      eloDeltaHome,
      eloDeltaAway,
      isUpset,
      narrative,
      goals,
      cards,
      stats: anchoredStats,
      venueName: getStadiumDisplayName(stadium, effYear),
      venueId: stadium.id,
      venueCity: stadium.city,
      travelStrength: settings.hostAdvantage,
    },
    eloDeltaHome,
    eloDeltaAway,
  };
}

/**
 * Computes temporary prestige boost (+1 to +4, capped at +8) when a team creates an upset
 * or beats a higher-rated & higher-prestige opponent in a competitive match.
 */
export function applyMatchPrestigeBoost(
  nations: Record<string, Nation>,
  match: Match,
  year: number
): void {
  if (match.awardedScore || match.unrated || !match.played || !match.homeId || !match.awayId) return;
  const home = nations[match.homeId];
  const away = nations[match.awayId];
  if (!home || !away) return;

  if (match.winnerId) {
    const winner = nations[match.winnerId];
    const loserId = match.winnerId === match.homeId ? match.awayId : match.homeId;
    const loser = nations[loserId];
    if (!winner || !loser) return;

    const wPrestige = computeNationPrestige(winner, year);
    const lPrestige = computeNationPrestige(loser, year);
    const eloDiff = loser.elo - winner.elo;
    const prestigeDiff = lPrestige - wPrestige;

    let boost = 0;
    if (match.isUpset) {
      boost = eloDiff >= 260 ? 4 : prestigeDiff >= 45 ? 3.5 : 3;
    } else if (eloDiff >= 80 || prestigeDiff >= 15) {
      boost = 1.5;
    }
    if (boost > 0) {
      winner.tempPrestigeBoost = Math.min(
        8,
        Math.round(((winner.tempPrestigeBoost ?? 0) + boost) * 10) / 10
      );
    }
  } else if (match.isUpset) {
    const dog = home.elo <= away.elo ? home : away;
    dog.tempPrestigeBoost = Math.min(
      8,
      Math.round(((dog.tempPrestigeBoost ?? 0) + 1.5) * 10) / 10
    );
  }
}

/**
 * Updates tournament disciplinary state after a played match:
 * - Clears any 1-match suspension already served by players on the two participating teams.
 * - Accumulates yellow cards (2 yellows = 1-match ban) and direct red cards (1 red = 1-match ban).
 */
export function applyDisciplinaryCardUpdates(
  tournament: Tournament,
  match: Match,
  opts?: { confederation?: Confederation; ledgers?: WeakSet<object> }
): Tournament {
  if(match.awardedScore||match.played===false) return tournament;
  // Never mutate the incoming save or an earlier command's result. Within
  // a batch, only change the entries affected by this fixture.
  const writable = (source?: Record<string, number>) => {
    if (source && opts?.ledgers?.has(source)) return source;
    const copy = {...source};
    opts?.ledgers?.add(copy);
    return copy;
  };
  const nextSuspended = writable(tournament.suspendedPlayerKeys);
  for (const key of Object.keys(nextSuspended)) {
    const team = key.split('::', 1)[0];
    const served = (match.homeId && team === match.homeId) || (match.awayId && team === match.awayId);
    if (served) nextSuspended[key]--;
    if (nextSuspended[key] <= 0) delete nextSuspended[key];
  }
  const yellowCounts = writable(tournament.yellowCardCounts);
  const effYear = fixtureYear(match,tournament.year);
  const isQualifying = match.stage === 'QUAL' || match.stage === 'PLAYOFF';
  const disc = getEraDisciplinaryRules(
    tournament.type,
    effYear,
    opts?.confederation ?? COMPETITION_META[tournament.type].confederation,
    isQualifying
  );

  const secondYellowDismissals=new Set(match.cards?.filter(c=>c.secondYellow).map(c=>c.teamId+'::'+c.playerName));
  for (const card of match.cards ?? []) {
    const key = `${card.teamId}::${card.playerName}`;
    if (card.type === 'RED') {
      if (effYear >= 1930) {
        const banLen = card.banLength ?? (!card.secondYellow && simulationRandom() < disc.violentConductTwoMatchProb ? 2 : 1);
        card.banLength=banLen;
        nextSuspended[key] = (nextSuspended[key] ?? 0) + banLen;
      }
    } else if (!secondYellowDismissals.has(key) && disc.cardsExist && disc.yellowThresholdForBan !== null) {
      const nextCount = (yellowCounts[key] ?? 0) + 1;
      if (nextCount >= disc.yellowThresholdForBan) {
        yellowCounts[key] = 0;
        nextSuspended[key] = (nextSuspended[key] ?? 0) + 1;
      } else {
        yellowCounts[key] = nextCount;
      }
    }
  }

  return {
    ...tournament,
    suspendedPlayerKeys: nextSuspended,
    yellowCardCounts: yellowCounts,
  };
}

export function applyStageTransitionCardAmnesty(
  tournament: Tournament,
  transition: 'QUALS_TO_FINALS' | 'GROUPS_TO_KO' | 'AFTER_QF'
): Tournament {
  const disc = getEraDisciplinaryRules(tournament.type, tournament.year);
  if (transition === 'QUALS_TO_FINALS') {
    return { ...tournament, yellowCardCounts: {} };
  }
  if (transition === 'GROUPS_TO_KO' && disc.amnestyStage === 'AFTER_GROUPS') {
    return { ...tournament, yellowCardCounts: {} };
  }
  if (transition === 'AFTER_QF' && disc.amnestyStage === 'AFTER_QF') {
    return { ...tournament, yellowCardCounts: {} };
  }
  return tournament;
}

/**
 * Simulates an optional standalone International Friendly match without mutating
 * nation Elo, titles, tournament records, or playerRatingOffsets.
 */
export function simulateFriendlyMatch(
  homeId: string,
  awayId: string,
  nations: Record<string, Nation>,
  year: number,
  settings: SimSettings
): Match {
  const friendly: Match = {
    id: `friendly_${year}_${homeId}_${awayId}_${simulationRandom().toString(36).slice(2, 7)}`,
    stage: 'GROUP',
    matchYear: year,
    homeId,
    awayId,
    homeScore: null,
    awayScore: null,
    played: false,
    winnerId: null,
  };
  // Use the ordinary senior pool for protected friendlies. World Cup-only
  // observations cannot supply eligibility outside that competition.
  const { updatedMatch } = simulateMatch(friendly, nations, [homeId], year, settings, false, year < 2031 ? 'CUSTOM' : 'WORLD_CUP');
  return {
    ...updatedMatch,
    eloDeltaHome: 0,
    eloDeltaAway: 0,
  };
}

// Regenerates coherent goals, assists, xG, shots, possession, MOTM, and Elo deltas for a fixed scoreline
export function regenerateMatchForFixedScore(
  match: Match,
  homeScore: number,
  awayScore: number,
  homePen: number | null,
  awayPen: number | null,
  nations: Record<string, Nation>,
  hostIdOrIds: string | string[],
  year: number,
  settings: SimSettings,
  isKnockout: boolean,
  competitionType: CompetitionType = 'WORLD_CUP'
): { updatedMatch: Match; netEloHome: number; netEloAway: number } {
  if (!match.homeId || !match.awayId) {
    return { updatedMatch: match, netEloHome: 0, netEloAway: 0 };
  }
  const home = nations[match.homeId];
  const away = nations[match.awayId];
  if (!home || !away) {
    return { updatedMatch: match, netEloHome: 0, netEloAway: 0 };
  }

  const [h,a]=[match.homeId,match.awayId];
  const original={...nations,
    [h]:{...home,elo:match.ratingContext?.home??home.elo-(match.effects?.home??match.eloDeltaHome??0)},
    [a]:{...away,elo:match.ratingContext?.away??away.elo-(match.effects?.away??match.eloDeltaAway??0)}};
  const unchanged=homeScore===match.homeScore&&awayScore===match.awayScore;
  const fixed:FixedResult={score:[homeScore,awayScore],regenerate:true,
    regulation:unchanged&&match.wentToExtraTime?match.regulation:undefined,
    kicks:homePen===null&&awayPen===null?undefined:[homePen!,awayPen!],
    replay:unchanged?match.replayScore?.split(' ')[0].split('-').map(Number) as Pair:undefined,
    lots:unchanged?match.lotWinnerId??match.tieWinnerId??match.winnerId??undefined:undefined};
  const res=simulateMatch(match,original,hostIdOrIds,year,settings,isKnockout,competitionType,undefined,undefined,{},fixed);
  return {updatedMatch:res.updatedMatch,netEloHome:res.eloDeltaHome-(match.eloDeltaHome??0),netEloAway:res.eloDeltaAway-(match.eloDeltaAway??0)};
}

export function annulledGroupTeams(group:TournamentGroup):string[] {
  return Object.entries(group.annulAfter ?? {}).filter(([id,count])=>
    group.matches.filter(m=>m.played && (m.homeId===id || m.awayId===id)).length>=count).map(([id])=>id);
}

export function computeGroupStandings(
  group: TournamentGroup,
  nations: Record<string, Nation>,
  year = 2026,
  competitionType: CompetitionType = 'WORLD_CUP',
  confederation?: Confederation
): GroupStanding[] {
  const rules = getEraCompetitionRules(competitionType, year, confederation);
  if (group.officialTable) return group.officialTable.map(r=>({...r}));
  const ptsWin = rules.pointsPerWin;

  const annulled=annulledGroupTeams(group);
  if(annulled.length) group={...group,nationIds:group.nationIds.filter(id=>!annulled.includes(id)),
    matches:group.matches.filter(m=>!annulled.includes(m.homeId!) && !annulled.includes(m.awayId!))};
  const map: Record<string, GroupStanding> = {};
  for (const id of group.nationIds) {
    map[id] = {
      nationId: id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      goalAvg: 0,
      awayGoals: 0,
      points: 0,
      form: [],
    };
  }

  const awayGoalsMap: Record<string, number> = {};
  const isTwoLegTie = group.nationIds.length === 2 && group.matches.length === 2;
  const isSingleLegTie = group.nationIds.length === 2 && group.matches.length === 1;
  for (const id of group.nationIds) awayGoalsMap[id] = 0;

  for (const m of group.matches) {
    if (!m.played || !m.homeId || !m.awayId || m.homeScore === null || m.awayScore === null) continue;
    if (group.lotOrder && m.stage === 'PLAYOFF') continue;
    const h = map[m.homeId];
    const a = map[m.awayId];
    if (!h || !a) continue;
    h.played++;
    a.played++;
    h.gf += m.homeScore;
    h.ga += m.awayScore;
    a.gf += m.awayScore;
    a.ga += m.homeScore;
    awayGoalsMap[m.awayId] = (awayGoalsMap[m.awayId] ?? 0) + m.awayScore;
    h.awayGoals = awayGoalsMap[h.nationId];
    a.awayGoals = awayGoalsMap[a.nationId];
    if (m.awayScore > m.homeScore) a.awayWins=(a.awayWins??0)+1;
    h.gd = h.gf - h.ga;
    a.gd = a.gf - a.ga;
    h.goalAvg = h.ga === 0 ? (h.gf > 0 ? 999 : 0) : Number((h.gf / h.ga).toFixed(2));
    a.goalAvg = a.ga === 0 ? (a.gf > 0 ? 999 : 0) : Number((a.gf / a.ga).toFixed(2));

    if (m.homeScore > m.awayScore) {
      h.won++;
      h.points += ptsWin;
      a.lost++;
      h.form.push('W');
      a.form.push('L');
    } else if (m.awayScore > m.homeScore) {
      a.won++;
      a.points += ptsWin;
      h.lost++;
      h.form.push('L');
      a.form.push('W');
    } else {
      h.drawn++;
      a.drawn++;
      h.points += 1;
      a.points += 1;
      h.form.push('D');
      a.form.push('D');
    }
  }

  for (const s of Object.values(map)) {
    if (s.form.length > 5) s.form = s.form.slice(-5);
  }

  const leg2 = isTwoLegTie ? group.matches[1] : undefined;
  const singleMatch = isSingleLegTie ? group.matches[0] : undefined;
  const mode = group.rankingMode ?? simulationRules()?.ranking ?? activeTiebreakerOverride;
  const average = mode === 'GOAL_AVERAGE' || (mode === 'ERA_AUTO' && rules.tiebreaker === 'GOAL_AVERAGE');
  const sorted = isSingleLegTie || isTwoLegTie ? Object.values(map).sort((a,b) => {
    const winner = singleMatch?.winnerId ?? leg2?.tieWinnerId;
    const first = (id?:string|null) => Number(b.nationId===id)-Number(a.nationId===id);
    return first(winner) || b.gd-a.gd ||
      (rules.awayGoalsRule ? awayGoalsMap[b.nationId]-awayGoalsMap[a.nationId] : 0) ||
      first(leg2?.winnerId) || stableLot(a.nationId)-stableLot(b.nationId);
  }) : rankGroup(Object.values(map),group,year,competitionType,mode,ptsWin,average);

  if (isTwoLegTie && sorted.length === 2 && sorted[0].played === 2 && sorted[1].played === 2) {
    if (sorted[0].gd === sorted[1].gd) {
      if (rules.awayGoalsRule && (awayGoalsMap[sorted[0].nationId] ?? 0) > (awayGoalsMap[sorted[1].nationId] ?? 0)) {
        sorted[0].tiebreakNote = leg2?.wentToExtraTime ? 'Away Goals (a.e.t.)' : 'Away Goals';
      } else if (leg2?.decidedBy === 'PENS') {
        sorted[0].tiebreakNote = 'Penalties';
      } else if (leg2?.decidedBy === 'REPLAY') {
        sorted[0].tiebreakNote = 'Replay';
      } else if (leg2?.decidedBy === 'GOLDEN_GOAL') {
        sorted[0].tiebreakNote = 'Golden Goal';
      } else if (leg2?.decidedBy === 'SILVER_GOAL') {
        sorted[0].tiebreakNote = 'Silver Goal';
      } else if (leg2?.wentToExtraTime) {
        sorted[0].tiebreakNote = 'Extra Time';
      }
    } else if (leg2?.wentToExtraTime) {
      if (leg2.decidedBy === 'GOLDEN_GOAL') sorted[0].tiebreakNote = 'Golden Goal';
      else if (leg2.decidedBy === 'SILVER_GOAL') sorted[0].tiebreakNote = 'Silver Goal';
      else sorted[0].tiebreakNote = 'Extra Time';
    }
  }

  if (isSingleLegTie && sorted.length === 2 && singleMatch?.played) {
    if (
      singleMatch.decidedBy === 'PENS' &&
      singleMatch.homePen !== null &&
      singleMatch.awayPen !== null
    ) {
      sorted[0].tiebreakNote = `Penalties (${singleMatch.homePen}–${singleMatch.awayPen})`;
    } else if (singleMatch.decidedBy === 'GOLDEN_GOAL') {
      sorted[0].tiebreakNote = 'Golden Goal';
    } else if (singleMatch.decidedBy === 'SILVER_GOAL') {
      sorted[0].tiebreakNote = 'Silver Goal';
    } else if (singleMatch.wentToExtraTime) {
      sorted[0].tiebreakNote = 'Extra Time';
    }
  }

  return sorted;
}

const COPA_INVITEE_IDS = new Set(['usa', 'mexico', 'canada', 'costa_rica', 'panama', 'jamaica']);

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(simulationRandom() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const HOME_NATION_IDS = new Set(['england', 'scotland', 'wales', 'n_ireland']);
const CIS_MEMBER_IDS = new Set([
  'russia',
  'ukraine',
  'belarus',
  'georgia',
  'armenia',
  'azerbaijan',
  'kazakhstan',
  'uzbekistan',
  'moldova',
  'kyrgyzstan',
  'tajikistan',
  'turkmenistan',
]);

const PROHIBITED_GROUP_CLASHES: { a: string; b: string; since: number }[] = [
  { a: 'russia', b: 'ukraine', since: 2014 },
  { a: 'spain', b: 'gibraltar', since: 2013 },
  { a: 'serbia', b: 'kosovo', since: 2016 },
  { a: 'bosnia', b: 'kosovo', since: 2016 },
  { a: 'armenia', b: 'azerbaijan', since: 2007 },
  { a: 'belarus', b: 'ukraine', since: 2022 },
];

export function areTeamsDrawRestricted(idA: string, idB: string, year: number): boolean {
  if (idA === idB) return false;
  return PROHIBITED_GROUP_CLASHES.some(
    (c) =>
      year >= c.since &&
      ((c.a === idA && c.b === idB) || (c.a === idB && c.b === idA))
  );
}

export function isGreatBritainOlympicYear(year: number): boolean {
  return (year >= 1908 && year <= 1972 && year !== 1924 && year !== 1928) || year === 2012;
}

export function getEligibleNations(
  nations: Record<string, Nation>,
  type: CompetitionType,
  year: number,
  guestIds: string[] = [],
  ignoreHistoricalBans = false,
  disableWw2 = false
): Nation[] {
  const meta = COMPETITION_META[type];
  const guestSet = new Set(guestIds);
  const goldHistGuests =
    type === 'GOLD_CUP' ? new Set(getHistoricalGoldCupGuests(year)) : new Set<string>();
  const useCis1992 =
    type === 'EUROS' &&
    year === 1992 &&
    !nations['ussr']?.active &&
    Boolean(nations['cis']) &&
    (Boolean(nations['russia']?.active) || Boolean(nations['ukraine']?.active));

  const list = Object.values(nations).filter((n) => {
    if (n.id === 'great_britain' || n.id === 'gb_united') return false;
    if (n.id === 'cis') return false;
    if (wartimeAbsence(n.id, year, disableWw2)) return false;
    if (useCis1992 && CIS_MEMBER_IDS.has(n.id)) return false;
    // These regional competitions predate several members' FIFA affiliations.
    if (type === 'BRITISH_HOME') return BRITISH_HOME_IDS.has(n.id) &&
      n.id !== (year < 1922 ? 'n_ireland' : 'ireland_united');
    if (type === 'COPA_AMERICA' && year <= 1922 &&
        ['argentina','brazil','chile','uruguay',...(year >= 1921 ? ['paraguay'] : [])].includes(n.id)) return true;
    if(type==='CONCACAF_NATIONS_LEAGUE'&&regionalConcacafIds.has(n.id))return true;
    if (!n.active) return false;
    const entry=registered(type,year);
    const isBanned = !ignoreHistoricalBans && Boolean(n.bannedUntilYear && n.bannedUntilYear > year)
      && !(entry?.id===n.id && entry.until===n.bannedUntilYear);
    if (isBanned) return false;
    if (type === 'OLYMPICS' && HOME_NATION_IDS.has(n.id)) return false;
    if (guestSet.has(n.id)) return true;
    if (type === 'ARAB_CUP') return ARAB_CUP_IDS.has(n.id);
    if (type === 'EAFF_CUP') return EAFF_CUP_IDS.has(n.id);
    if (type === 'BALTIC_CUP') return BALTIC_CUP_IDS.has(n.id) || (year >= 2012 && n.id === 'finland');
    if (type === 'AFF_CUP') return AFF_CUP_IDS.has(n.id);
    if (type === 'GULF_CUP') return GULF_CUP_IDS.has(n.id);
    if (type === 'COSAFA_CUP') return COSAFA_CUP_IDS.has(n.id);
    if (type === 'CECAFA_CUP') return CECAFA_CUP_IDS.has(n.id);
    if (type === 'FINALISSIMA') {
      const c = getEffectiveConfederation(n, year);
      return c === 'UEFA' || c === 'CONMEBOL';
    }
    if (type === 'COPA_AMERICA') {
      const c = getEffectiveConfederation(n, year);
      if (c === 'CONMEBOL') return true;
      return (year === 2016 || year === 2024) && COPA_INVITEE_IDS.has(n.id);
    }
    if (type === 'GOLD_CUP') {
      const c = getEffectiveConfederation(n, year);
      if (c === 'CONCACAF') return true;
      return goldHistGuests.has(n.id);
    }
    if (meta.confederation && getEffectiveConfederation(n, year) !== meta.confederation) return false;
    return true;
  });

  if (type === 'OLYMPICS' && isGreatBritainOlympicYear(year)) {
    const gb = nations['great_britain'];
    const activeHomeNations = [...HOME_NATION_IDS]
      .map((id) => nations[id])
      .filter((hn): hn is Nation => Boolean(hn && hn.active));
    if (gb && (activeHomeNations.length > 0 || gb.active)) {
      const eraElo = getCalibratedEloForYear(gb, year);
      const topHomeElo =
        activeHomeNations.length > 0
          ? Math.max(...activeHomeNations.map((hn) => hn.elo)) +
            Math.min(25, Math.max(0, activeHomeNations.length - 1) * 8)
          : eraElo;
      const blendedElo =
        activeHomeNations.length > 0 ? Math.round(eraElo * 0.45 + topHomeElo * 0.55) : eraElo;
      list.push({ ...gb, active: true, elo: blendedElo });
    }
  }

  if (useCis1992 && nations['cis']) {
    const cisNat = nations['cis'];
    list.push({
      ...cisNat,
      active: true,
      elo: getCalibratedEloForYear(cisNat, 1992),
    });
  }

  return list.sort((a, b) => b.elo - a.elo);
}

function buildRoundRobinMatches(
  nationIds: string[],
  prefix: string,
  stage: 'QUAL' | 'GROUP',
  groupName: string,
  zoneName?: string,
  doubleLeg = false
): Match[] {
  const list = [...nationIds];
  if (list.length < 2) return [];
  if (list.length % 2 === 1) list.push('__BYE__');

  const n = list.length;
  const rounds = n - 1;
  const matches: Match[] = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const t1 = list[i];
      const t2 = list[n - 1 - i];
      if (t1 !== '__BYE__' && t2 !== '__BYE__') {
        const home = r % 2 === 0 ? t1 : t2;
        const away = r % 2 === 0 ? t2 : t1;
        matches.push({
          id: `${prefix}_md${r + 1}_${matches.length}`,
          stage,
          groupName,
          zoneName,
          matchday: r + 1,
          homeId: home,
          awayId: away,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  if (doubleLeg) {
    const returnMatches = matches.map((m, idx) => ({
      ...m,
      id: `${prefix}_ret_${idx}`,
      matchday: (m.matchday ?? 1) + rounds,
      homeId: m.awayId,
      awayId: m.homeId,
    }));
    matches.push(...returnMatches);
  }

  return matches;
}

// A swap within the last pot cannot always repair a clash created in an
// earlier pot. Keep the first seeds fixed and retry one group at a time.
function repairSeededDraw(groups: Nation[][], year: number) {
  const remaining = groups[0].map((_, pot) => groups.map(group => group[pot]));
  const count = new Map<Confederation, number>();
  for (const team of remaining.flat()) {
    const region = drawRegion(team, year);
    count.set(region, (count.get(region) ?? 0) + 1);
  }
  const fits = (groupsLeft: number) =>
    [...count].every(([region, n]) => n <= groupsLeft * regionalLimit(region, year));
  if (!fits(groups.length)) return; // Custom fields may exceed the regional limits.

  const result = groups.map(() => [] as Nation[]);
  let budget = 5000;
  function place(index: number, pot: number): boolean {
    if (index === groups.length) return true;
    if (--budget < 0) return false;
    if (pot === remaining.length) return fits(groups.length - index - 1) && place(index + 1, 0);
    const row = remaining[pot];
    const group = result[index];
    for (let i = 0; i < (pot === 0 ? 1 : row.length); i++) {
      const team = row[i];
      const region = drawRegion(team, year);
      if (group.some(t => areTeamsDrawRestricted(t.id, team.id, year)) ||
          group.filter(t => drawRegion(t, year) === region).length >= regionalLimit(region, year)) continue;
      row.splice(i, 1);
      group.push(team);
      count.set(region, count.get(region)! - 1);
      if (place(index, pot + 1)) return true;
      count.set(region, count.get(region)! + 1);
      group.pop();
      row.splice(i, 0, team);
    }
    return false;
  }
  if (place(0, 0)) return result;
}

function buildFinalsGroupsFromParticipants(
  participants: Nation[],
  hostIdOrIds: string | string[],
  type: CompetitionType,
  year = 2026,
  completedTournaments: Tournament[] = [],
  currentTournament?: Tournament,
  linkedNationsLeague?: NationsLeagueStandings,
  allNations?: Record<string, Nation>,
  fixedPots?: Nation[][]
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  if (type === 'WORLD_CUP' && year <= 1930 && !currentTournament?.hasQualifications) {
    const ids = shuffle(participants.map(n => n.id));
    const count = ids.length > 8 ? 4 : 2;
    const groups = Array.from({length: count}, (_, index) => {
      const name = 'Group ' + 'ABCD'[index];
      const nationIds = ids.filter((_, i) => i % count === index);
      return {name, nationIds, matches: buildRoundRobinMatches(nationIds, 'open_' + index, 'GROUP', name)};
    });
    return {groups, drawPots: [], drawMethodLabel: 'Open draw'};
  }
  const hostIds = Array.isArray(hostIdOrIds) ? hostIdOrIds : [hostIdOrIds];
  const hostSet = new Set(hostIds);
  const nationsMap =
    allNations ?? Object.fromEntries(participants.map((p) => [p.id, p]));
  const seeding = resolveSeedingSystem({
    competitionType: type,
    year,
    phase: 'FINALS',
    confederation: COMPETITION_META[type].confederation,
    nations: nationsMap,
    completedTournaments,
    currentTournament,
    linkedNationsLeague,
  });

  const defendingChampId = seeding.includeDefendingChampPot1
    ? completedTournaments
        .filter((t) => t.type === type && t.year < year && t.championId)
        .sort((a, b) => b.year - a.year)[0]?.championId ?? undefined
    : undefined;

  const sorted = [...participants].sort((a, b) => {
    const aIsHost = hostSet.has(a.id);
    const bIsHost = hostSet.has(b.id);
    if (aIsHost && !bIsHost) return -1;
    if (!aIsHost && bIsHost) return 1;
    if (aIsHost && bIsHost) return hostIds.indexOf(a.id) - hostIds.indexOf(b.id);
    if (defendingChampId) {
      if (a.id === defendingChampId && b.id !== defendingChampId) return -1;
      if (b.id === defendingChampId && a.id !== defendingChampId) return 1;
    }
    return (seeding.scores[b.id] ?? b.elo) - (seeding.scores[a.id] ?? a.elo);
  });

  if (type === 'BRITISH_HOME' || type === 'EAFF_CUP' || (type === 'BALTIC_CUP' && sorted.length <= 3)) {
    const ids = sorted.map((p) => p.id);
    const prefix = type === 'EAFF_CUP' ? 'eaff' : type === 'BALTIC_CUP' ? 'baltic' : 'bhc';
    return {
      groups: [
        {
          name: 'Championship Table',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, prefix, 'GROUP', 'Championship Table'),
        },
      ],
      drawPots: [attachPotMeta({ potNumber: 1, label: 'Championship Pool', nationIds: ids }, seeding)],
      drawMethodLabel: 'Round-Robin Championship Table',
    };
  }

  const teamCount = sorted.length;
  const prefGrpSz = currentTournament?.customConfig?.groupSize;
  const groupCount =
    prefGrpSz && teamCount >= prefGrpSz
      ? Math.max(1, Math.round(teamCount / prefGrpSz))
      : teamCount >= 112
        ? 32
        : teamCount >= 80
          ? 24
          : teamCount >= 60
            ? 16
            : teamCount >= 44
              ? 12
              : teamCount >= 28
                ? 8
                : teamCount >= 20
                  ? 6
                  : teamCount >= 13
                    ? 4
                    : teamCount >= 10
                      ? 3
                      : teamCount >= 6
                        ? 2
                        : 1;
  const getGroupCode = (idx: number): string =>
    idx < 26
      ? String.fromCharCode(65 + idx)
      : `A${String.fromCharCode(65 + (idx - 26))}`;
  const drawMethod = describeDrawMethod(year);

  const DESIGNATED_SLOTS_BY_EVENT: Record<string, Record<string, number>> = {
    WORLD_CUP_2002: { france: 0, south_korea: 3, japan: 7 },
    EUROS_2008: { switzerland: 0, austria: 1 },
    EUROS_2012: { poland: 0, ukraine: 3 },
    WORLD_CUP_2026: { mexico: 0, canada: 1, usa: 3 },
  };
  const designatedSlots = DESIGNATED_SLOTS_BY_EVENT[`${type}_${year}`] ?? {};
  const designatedSet = new Set(
    Object.keys(designatedSlots).filter(
      (id) => (designatedSlots[id] ?? 99) < groupCount && sorted.some((n) => n.id === id)
    )
  );
  // Ensure designated hosts/defending champions are placed in Pot 1 / Top Seeds
  let potOrdered =
    designatedSet.size > 0 || defendingChampId
      ? [
          ...sorted.filter(
            (n) => hostSet.has(n.id) || designatedSet.has(n.id) || n.id === defendingChampId
          ),
          ...sorted.filter(
            (n) => !hostSet.has(n.id) && !designatedSet.has(n.id) && n.id !== defendingChampId
          ),
        ]
      : sorted;

  // Euro 2020/2024+: Play-off winners go into the final pot (Pot 4)
  if (type === 'EUROS' && year >= 2020 && currentTournament?.qualificationZones?.length) {
    const directLocked = new Set([
      ...hostIds,
      ...(currentTournament.autoQualifiedIds ?? []),
      ...currentTournament.qualificationZones.flatMap((z) => z.lockedQualifiedIds ?? []),
    ]);
    if (directLocked.size > 0) {
      const poWinners = potOrdered.filter((n) => !directLocked.has(n.id));
      if (poWinners.length > 0 && poWinners.length < potOrdered.length) {
        const directEntrants = potOrdered.filter((n) => directLocked.has(n.id));
        potOrdered = [...directEntrants, ...poWinners];
      }
    }
  }

  const potCount = Math.ceil(teamCount / groupCount);
  const rawPots: Nation[][] = [];
  let geoLabels: string[] | null = null;
  const usingFixedPots = Boolean(fixedPots && fixedPots.length > 0);
  if (usingFixedPots && fixedPots) {
    for (const fp of fixedPots) {
      if (fp.length > 0) rawPots.push([...fp]);
    }
  } else if (seeding.useEarlyCommitteeSeeds && potCount > 1) {
    rawPots.push(potOrdered.slice(0, groupCount));
    const unseededPool = shuffle(potOrdered.slice(groupCount));
    for (let p = 1; p < potCount; p++) {
      rawPots.push(unseededPool.slice((p - 1) * groupCount, p * groupCount));
    }
  } else if (seeding.useGeographicalPots && potCount > 1) {
    rawPots.push(potOrdered.slice(0, groupCount));
    const geo = buildGeographicalFinalsPots(
      potOrdered.slice(groupCount),
      groupCount,
      year,
      seeding,
      getEffectiveConfederation
    );
    rawPots.push(...geo.potSlices);
    geoLabels = geo.potLabels;
  } else {
    for (let p = 0; p < potCount; p++) {
      rawPots.push(potOrdered.slice(p * groupCount, (p + 1) * groupCount));
    }
  }

  // Shuffle within each pot while anchoring hosts/designated champions into their exact groups
  const drawPots: DrawPot[] = [];
  const shuffledPotRows: Nation[][] = rawPots.map((slice, pIdx) => {
    let arranged: Nation[];
    if (pIdx === 0) {
      const slotArr: (Nation | null)[] = Array(groupCount).fill(null);
      const unplaced: Nation[] = [];
      for (const n of slice) {
        const dIdx = designatedSlots[n.id];
        if (dIdx !== undefined && dIdx < groupCount && slotArr[dIdx] === null) {
          slotArr[dIdx] = n;
        } else {
          unplaced.push(n);
        }
      }
      const anchored = unplaced.filter((n) => hostSet.has(n.id));
      const nonHostPot1 = shuffle(unplaced.filter((n) => !hostSet.has(n.id)));
      const remainingOrder = [...anchored, ...nonHostPot1];
      let rIdx = 0;
      for (let g = 0; g < groupCount; g++) {
        if (slotArr[g] === null && rIdx < remainingOrder.length) {
          slotArr[g] = remainingOrder[rIdx++];
        }
      }
      arranged = slotArr.filter((x): x is Nation => x !== null);
      drawPots.push(
        attachPotMeta(
          {
            potNumber: 1,
            label:
              !usingFixedPots && seeding.useEarlyCommitteeSeeds
                ? 'Committee Top Seeds'
                : defendingChampId && !usingFixedPots
                  ? 'Pot 1 (Hosts + Holder + Seeds)'
                  : 'Pot 1 (Hosts + Seeds)',
            nationIds: arranged.map((n) => n.id),
          },
          seeding
        )
      );
    } else {
      arranged = shuffle(slice);
      if (usingFixedPots || !seeding.useEarlyCommitteeSeeds) {
        const customGeoLabel = usingFixedPots ? undefined : geoLabels?.[pIdx - 1];
        drawPots.push(
          attachPotMeta(
            {
              potNumber: pIdx + 1,
              label:
                customGeoLabel ??
                (!usingFixedPots && drawMethod.style === 'REGIONAL_POTS'
                  ? `Regional / Strength Pool ${pIdx}`
                  : `Pot ${pIdx + 1}`),
              nationIds: slice.map((n) => n.id),
            },
            seeding
          )
        );
      }
    }
    return arranged;
  });
  if (!usingFixedPots && seeding.useEarlyCommitteeSeeds && rawPots.length > 1) {
    drawPots.push(
      attachPotMeta(
        {
          potNumber: 2,
          label: 'Unseeded Open Draw Pool (No Pots)',
          nationIds: rawPots.slice(1).flat().map((n) => n.id),
        },
        seeding
      )
    );
  }

  // Assign each pot row into group columns, with confederation-clash & FIFA prohibited-clash reduction
  let buckets: Nation[][] = Array.from({ length: groupCount }, () => []);
  const legacyDraws=!!simulationRules()?.legacyQualificationDraws;
  const checkDrawClash = (groupList: Nation[], cand: Nation): number => {
    let score = 0;
    if (groupList.some((x) => areTeamsDrawRestricted(x.id, cand.id, year))) {
      score += 100;
    }
    if ((type === 'WORLD_CUP' || type === 'OLYMPICS') && groupCount >= 4 && year >= 1982) {
      const region = type === 'WORLD_CUP' && !legacyDraws ? drawRegion : getEffectiveConfederation;
      const candConf = region(cand, year);
      const sameCount = groupList.filter(x => region(x, year) === candConf).length;
      const limit = type === 'WORLD_CUP' && !legacyDraws ? regionalLimit(candConf, year) : candConf === 'UEFA' ? 2 : 1;
      if (sameCount >= limit) score += 1;
    }
    return score;
  };

  for (let p = 0; p < shuffledPotRows.length; p++) {
    const row = [...shuffledPotRows[p]];
    if (p > 0) {
      for (let pass = 0; pass < 4; pass++) {
        let swapped = false;
        for (let g = 0; g < row.length; g++) {
          if (checkDrawClash(buckets[g], row[g]) > 0) {
            for (let j = 0; j < row.length; j++) {
              if (j === g) continue;
              const curCost =
                checkDrawClash(buckets[g], row[g]) + checkDrawClash(buckets[j], row[j]);
              const swapCost =
                checkDrawClash(buckets[g], row[j]) + checkDrawClash(buckets[j], row[g]);
              if (swapCost < curCost) {
                [row[g], row[j]] = [row[j], row[g]];
                swapped = true;
                break;
              }
            }
          }
        }
        if (!swapped) break;
      }
    }
    for (let g = 0; g < row.length; g++) {
      if (row[g]) buckets[g].push(row[g]);
    }
  }

  if (!legacyDraws && type === 'WORLD_CUP' && year >= 1982 && currentTournament?.hasQualifications &&
      buckets.every(g => g.length === 4) &&
      buckets.some(g => g.some((team, i) => checkDrawClash(g.slice(0, i), team)))) {
    buckets = repairSeededDraw(buckets, year) ?? buckets;
  }

  const groups: TournamentGroup[] = [];
  for (let g = 0; g < groupCount; g++) {
    const code = getGroupCode(g);
    const name = `Group ${code}`;
    const nationIds = buckets[g].map((n) => n.id);
    groups.push({
      name,
      nationIds,
      matches: buildRoundRobinMatches(nationIds, `grp_${code}`, 'GROUP', name),
    });
  }

  return {
    groups,
    drawPots,
    drawMethodLabel: usingFixedPots
      ? 'Official Historical Draw Pots (Fresh Randomized Groups)'
      : seeding.label,
  };
}

function resolveTournamentSize(
  type: CompetitionType,
  eligibleCount: number,
  desiredSize: TournamentSize | 'AUTO',
  year: number
): number {
  if (type === 'FINALISSIMA') return 2;
  if (type === 'NATIONS_LEAGUE'||type==='CONCACAF_NATIONS_LEAGUE') return eligibleCount;
  if (type === 'BRITISH_HOME' || type === 'EAFF_CUP' || type === 'BALTIC_CUP') {
    return Math.min(4, eligibleCount);
  }
  const resolved =
    desiredSize === 'AUTO'
      ? getHistoricalTournamentSize(type, year, eligibleCount)
      : clampTournamentSize(
          type === 'CUSTOM'
            ? desiredSize
            : type !== 'WORLD_CUP' && desiredSize > 32
              ? 32
              : desiredSize,
          eligibleCount
        );
  if (type === 'OLYMPICS' && year <= 1956) {
    return resolved >= 16 && eligibleCount >= 16 ? 16 : resolved >= 8 && eligibleCount >= 8 ? 8 : 4;
  }
  return resolved;
}

const HISTORICAL_ID_ALIASES: Record<string, string[]> = {
  west_germany: ['germany'],
  east_germany: ['germany'],
  saarland: ['west_germany', 'germany'],
  germany: ['west_germany'],
  ussr: ['russia'],
  cis: ['ussr', 'russia'],
  russia: ['ussr'],
  rus_emp: ['ussr', 'russia'],
  czechoslovakia: ['czechia'],
  bohemia: ['czechoslovakia', 'czechia'],
  czechia: ['czechoslovakia'],
  yugoslavia: ['serbia'],
  serbia_montenegro: ['serbia', 'yugoslavia'],
  serbia: ['serbia_montenegro', 'yugoslavia'],
  zaire: ['dr_congo'],
  dr_congo: ['zaire'],
  uar: ['egypt'],
  egypt: ['uar'],
  dutch_east_indies: ['indonesia'],
  indonesia: ['dutch_east_indies'],
  netherlands_antilles: ['curacao'],
  curacao: ['netherlands_antilles'],
  north_yemen: ['yemen'],
  south_yemen: ['yemen'],
  yemen: ['north_yemen', 'south_yemen'],
  tanganyika: ['tanzania'],
  tanzania: ['tanganyika'],
  gold_coast: ['ghana'],
  ghana: ['gold_coast'],
  dahomey: ['benin'],
  benin: ['dahomey'],
  upper_volta: ['burkina_faso'],
  burkina_faso: ['upper_volta'],
  rhodesia: ['zimbabwe'],
  zimbabwe: ['rhodesia'],
  dutch_guiana: ['suriname'],
  suriname: ['dutch_guiana'],
  malaya: ['malaysia'],
  malaysia: ['malaya'],
  south_vietnam: ['vietnam'],
  north_vietnam: ['vietnam'],
  vietnam: ['south_vietnam'],
  mandatory_palestine: ['israel'],
  israel: ['mandatory_palestine'],
  ireland_united: ['ireland', 'n_ireland'],
};

function resolveHistoricalId(
  id: string,
  nations: Record<string, Nation>
): string | null {
  // Qualification spans political transitions. Preserve the registered association.
  if (nations[id]?.active || (nations[id] && ['west_germany','east_germany','serbia_montenegro','ireland_united'].includes(id))) return id;
  if (id === 'cis' && nations['cis'] && !nations['ussr']?.active && (nations['russia']?.active || nations['ukraine']?.active)) {
    return 'cis';
  }
  const aliases = HISTORICAL_ID_ALIASES[id] ?? [];
  for (const cand of aliases) {
    if (nations[cand]?.active) return cand;
  }
  if (nations[id]) return id;
  for (const cand of aliases) {
    if (nations[cand]) return cand;
  }
  return null;
}

export function getHistoricalFinalsFormat(
  type: CompetitionType,
  year: number,
  teamCount: number
): { finalsFormat: FinalsFormatType; procedureNote?: string } {
  if (type === 'WORLD_CUP') {
    if ((year === 1910 && teamCount > 8) || (year === 1930 && teamCount === 13)) {
      return {
        finalsFormat: 'WINNERS_ONLY_SF',
        procedureNote:
          'Four groups · winners advance directly to the semifinals.',
      };
    }
    if ((year === 1934 || year === 1938) && teamCount === 16) {
      return {
        finalsFormat: 'STRAIGHT_KNOCKOUT',
        procedureNote: `${year} Procedure: Straight 16-team knockout tournament (Round of 16 -> QF -> SF -> Final); no group stage.`,
      };
    }
    if (year === 1950 && (teamCount === 16 || teamCount === 13)) {
      return {
        finalsFormat: 'FINAL_GROUP_STAGE',
        procedureNote:
          '1950 Procedure: 4 First-Round group winners advance to a 4-team Final Round-Robin Group (no knockout final).',
      };
    }
    if ((year === 1974 || year === 1978) && teamCount === 16) {
      return {
        finalsFormat: 'SECOND_GROUP_STAGE_2X4',
        procedureNote: `${year} Procedure: 4 First-Round groups -> Top 2 advance to Second Group Stage (2 groups of 4); winners meet in Final, runners-up play 3rd Place.`,
      };
    }
    if (year === 1982 && teamCount === 24) {
      return {
        finalsFormat: 'SECOND_GROUP_STAGE_4X3',
        procedureNote:
          '1982 Procedure: 6 First-Round groups of 4 -> Top 2 advance to Second Group Stage (4 groups of 3); 4 winners advance to Semi-Finals.',
      };
    }
  }
  if (type === 'EUROS') {
    if (year <= 1976 && teamCount === 4) {
      return {
        finalsFormat: 'STRAIGHT_KNOCKOUT',
        procedureNote: `Euro ${year} Procedure: 4-team straight knockout Finals (Semi-Finals -> 3rd Place & Final); no group stage.`,
      };
    }
    if (year === 1980 && teamCount === 8) {
      return {
        finalsFormat: 'WINNERS_TO_FINAL',
        procedureNote:
          'Euro 1980 Procedure: 2 groups of 4 -> group winners go straight to Final, runners-up play 3rd-Place Match (no Semi-Finals).',
      };
    }
  }
  if (type === 'OLYMPICS' && year <= 1956) {
    return {
      finalsFormat: 'STRAIGHT_KNOCKOUT',
      procedureNote: `Olympics ${year} Procedure: Straight ${teamCount}-team knockout tournament; no group stage.`,
    };
  }
  if (type === 'BALTIC_CUP' && teamCount >= 4) {
    return {
      finalsFormat: 'STRAIGHT_KNOCKOUT',
      procedureNote: `Baltic Cup ${year}: 4-team Semi-Finals -> 3rd Place Match & Final.`,
    };
  }
  if (type === 'EAFF_CUP' || (type === 'BALTIC_CUP' && teamCount <= 3) || type === 'BRITISH_HOME') {
    return { finalsFormat: 'FINAL_GROUP_STAGE' };
  }
  return { finalsFormat: 'STANDARD_GROUPS' };
}

function buildStraightKnockoutFromPairs(
  pairs: HistoricalKnockoutPairSpec[],
  nations: Record<string, Nation>
): { knockoutMatches: Match[]; participantIds: string[] } {
  const matches: Match[] = [];
  const participantIds: string[] = [];
  const addP = (id: string | null) => {
    if (id && !participantIds.includes(id)) participantIds.push(id);
  };

  const firstStage = pairs[0]?.stage ?? 'R16';
  pairs.forEach((p, idx) => {
    const hId = p.walkoverWinner === 'AWAY' ? null : resolveHistoricalId(p.homeId, nations);
    const aId = p.walkoverWinner === 'HOME' ? null : resolveHistoricalId(p.awayId, nations);
    addP(hId);
    addP(aId);

    const isWalkover = Boolean(
      (p.walkoverWinner === 'HOME' && hId) ||
        (p.walkoverWinner === 'AWAY' && aId)
    );
    const walkoverWinnerId = isWalkover ? (p.walkoverWinner === 'HOME' ? hId : aId) : null;

    matches.push({
      id: `${p.stage}_${idx}`,
      stage: p.stage,
      slotIndex: idx,
      homeId: hId,
      awayId: aId,
      homeScore: isWalkover ? 0 : null,
      awayScore: isWalkover ? 0 : null,
      played: isWalkover,
      resolution:isWalkover?'WALKOVER':undefined,
      winnerId: walkoverWinnerId,
      narrative: isWalkover
        ? 'Walkover — opponent withdrew prior to kickoff.'
        : undefined,
    });
  });

  if (firstStage === 'FINAL') {
    return { knockoutMatches: matches, participantIds };
  }
  if (firstStage === 'R16') {
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  }
  if (firstStage !== 'SF' || !pairs.some(p=>p.walkoverWinner)) matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
  matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });

  return { knockoutMatches: propagateKnockoutWinners(matches), participantIds };
}

function buildStraightKnockoutFromParticipants(
  participants: Nation[]
): Match[] {
  const sorted = [...participants].sort((a, b) => b.elo - a.elo);
  const count = sorted.length;
  const matches: Match[] = [];

  if (count >= 128) {
    const top64 = shuffle(sorted.slice(0, 64));
    const bot64 = shuffle(sorted.slice(64, 128));
    for (let i = 0; i < 64; i++) {
      matches.push({ id: `R128_${i}`, stage: 'R128', slotIndex: i, homeId: top64[i]?.id ?? null, awayId: bot64[i]?.id ?? null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 32; i++) {
      matches.push({ id: `R64_${i}`, stage: 'R64', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 96) {
    const byes32 = sorted.slice(0, 32);
    const mid32 = shuffle(sorted.slice(32, 64));
    const bot32 = shuffle(sorted.slice(64, 96));
    for (let i = 0; i < 32; i++) {
      matches.push({ id: `R128_${i}`, stage: 'R128', slotIndex: i, homeId: mid32[i]?.id ?? null, awayId: bot32[i]?.id ?? null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 32; i++) {
      matches.push({ id: `R64_${i}`, stage: 'R64', slotIndex: i, homeId: byes32[i]?.id ?? null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 64) {
    const top32 = shuffle(sorted.slice(0, 32));
    const bot32 = shuffle(sorted.slice(32, 64));
    for (let i = 0; i < 32; i++) {
      matches.push({ id: `R64_${i}`, stage: 'R64', slotIndex: i, homeId: top32[i]?.id ?? null, awayId: bot32[i]?.id ?? null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 48) {
    const byes16 = sorted.slice(0, 16);
    const mid16 = shuffle(sorted.slice(16, 32));
    const bot16 = shuffle(sorted.slice(32, 48));
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R64_${i}`, stage: 'R64', slotIndex: i, homeId: mid16[i]?.id ?? null, awayId: bot16[i]?.id ?? null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: byes16[i]?.id ?? null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 32) {
    const top16 = shuffle(sorted.slice(0, 16));
    const bot16 = shuffle(sorted.slice(16, 32));
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: top16[i]?.id ?? null, awayId: bot16[i]?.id ?? null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 16) {
    const top8 = shuffle(sorted.slice(0, 8));
    const bot8 = shuffle(sorted.slice(8, 16));
    for (let i = 0; i < 8; i++) {
      matches.push({
        id: `R16_${i}`,
        stage: 'R16',
        slotIndex: i,
        homeId: top8[i]?.id ?? null,
        awayId: bot8[i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (count >= 8) {
    const top4 = shuffle(sorted.slice(0, 4));
    const bot4 = shuffle(sorted.slice(4, 8));
    for (let i = 0; i < 4; i++) {
      matches.push({
        id: `QF_${i}`,
        stage: 'QF',
        slotIndex: i,
        homeId: top4[i]?.id ?? null,
        awayId: bot4[i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else {
    const top2 = shuffle(sorted.slice(0, 2));
    const bot2 = shuffle(sorted.slice(2, 4));
    for (let i = 0; i < 2; i++) {
      matches.push({
        id: `SF_${i}`,
        stage: 'SF',
        slotIndex: i,
        homeId: top2[i]?.id ?? sorted[i]?.id ?? null,
        awayId: bot2[i]?.id ?? sorted[count - 1 - i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
  }
  matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
  matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
  return matches;
}

// 2027 confirmed Gold Cup format, with simulated qualifying outcomes. The
// draw and match dates are projections, not claimed to be published fixtures.
export function buildCnlGoldCup(cnl:Tournament,nations:Record<string,Nation>):Tournament|null {
  if(cnl.year<2027||cnl.status!=='FINISHED')return null;
  const field=cnlGoldCupField(cnl);
  if(!field)return null;
  const year=cnl.year;
  // 2027 guest confirmed. Later guest policy is unknown: use the best
  // ranked losing prelim entrant as an explicitly provisional extra slot.
  const extra=year===2027?'saudi_arabia':cnl.knockoutMatches.filter(m=>m.id.startsWith('CNL_GC_')&&m.leg===2).map(m=>m.tieWinnerId===m.homeId?m.awayId!:m.homeId!).sort((a,b)=>nations[b].elo-nations[a].elo||a.localeCompare(b))[0];
  if(!extra||!nations[extra]||(year===2027&&!nations[extra].active))return null;
  const participantIds=[...field.direct,...field.prelim,extra];
  if(new Set(participantIds).size!==16)return null;
  const ranked=[...participantIds].sort((a,b)=>nations[b].elo-nations[a].elo||a.localeCompare(b));
  const groups:TournamentGroup[]=[0,1].map(g=>{
    const ids=ranked.filter((_,i)=>i%2===g),name=`Group ${g+1}`;
    const matches:Match[]=[];
    for(const step of [1,2])for(let i=0;i<8;i++){
      const matchday=step===1?1+i%2:3+Math.floor(i/2)%2;
      matches.push({id:`gc${year}_${g}_${step}_${i}`,stage:'GROUP',groupName:name,matchday,homeId:ids[i],awayId:ids[(i+step)%8],played:false,homeScore:null,awayScore:null});
    }
    return {name,nationIds:ids,matches};
  });
  return {id:`GOLD_CUP_${year}_${simulationId()}`,year,type:'GOLD_CUP',name:`${year} CONCACAF Gold Cup`,hostId:'usa',hostIds:['usa'],guestIds:year===2027?[extra]:undefined,drawMode:'SEEDED_POTS',cnlGoldCup:true,teamCount:16,participantIds,qualificationRoutes:[...field.direct.map(nationId=>({nationId,kind:'Direct' as const})),...field.prelim.map(nationId=>({nationId,kind:'Playoff' as const})),{nationId:extra,kind:'Automatic'}],hasQualifications:false,groups,knockoutMatches:[],status:'GROUPS',finalsFormat:'STANDARD_GROUPS',procedureNote:'Two groups of eight; four matches per team; top four reach quarter-finals. Qualification from played CNL and Gold Cup Prelims; draw is projected.'+(year>2027?' Future format provisional; best-ranked prelim loser fills the unconfirmed 16th place.':''),championId:null,runnerUpId:null,thirdPlaceId:null,headline:'',highlights:[],totalGoals:0};
}

function buildCnlEdition(year:number,nations:Record<string,Nation>,mode:DrawMode,history:Tournament[]):Tournament|null {
  if(year<2027)return null;
  const eligible=getEligibleNations(nations,'CONCACAF_NATIONS_LEAGUE',year);
  if(eligible.length!==41)return null;
  const prior=history.filter(t=>t.type==='CONCACAF_NATIONS_LEAGUE'&&t.year<year&&t.status==='FINISHED').at(-1)?.nationsLeagueStandings;
  const opening=cnlOpening;
  const order=(ids:string[])=>[...ids].sort((a,b)=>nations[b].elo-nations[a].elo||a.localeCompare(b));
  const buckets=(ids:string[],count:number)=>{const out=Array.from({length:count},()=>[] as string[]);order(ids).forEach((id,i)=>out[i%count].push(id));return out};
  const a=prior?.leagueMembers.A??[...opening.seeds,...opening.A.flat()];
  const seeds=prior?order(a).slice(0,4):opening.seeds;
  const field=prior||mode!=='HISTORICAL_DRAW'?{A:buckets(a.filter(id=>!seeds.includes(id)),2),B:buckets(prior?.leagueMembers.B??opening.B.flat(),4),C:buckets(prior?.leagueMembers.C??opening.C.flat(),3)}:opening;
  const groups:TournamentGroup[]=[];
  for(const tier of ['A','B','C'] as const)for(const [i,ids] of field[tier].entries()){
    const name=`League ${tier} Group ${i+1}`,prefix=`cnl_${tier}_${i+1}`;
    const official=!prior&&year===2027&&mode==='HISTORICAL_DRAW';
    const matches=official?cnlPublishedGroup(tier,i):tier==='A'?swissFour(ids,name,prefix):buildRoundRobinMatches(ids,prefix,'GROUP',name,undefined,true);
    groups.push({name,nationIds:ids,leagueTier:tier,matches:official?matches:tier==='C'?matches.map(m=>({...m,centralVenue:true,matchYear:year-1,fixtureDate:`${year-1}-${['09-23','09-26','09-29','10-02','10-05','10-06'][(m.matchday??1)-1]}`,projectedFixtureDate:true})):tier==='B'?matches.map(m=>({...m,centralVenue:true,matchYear:year-1})):matches.map(m=>({...m,matchYear:year-1}))});
  }
  const participantIds=[...seeds,...groups.flatMap(g=>g.nationIds)];
  return {id:`CONCACAF_NATIONS_LEAGUE_${year}_${simulationId()}`,name:`${year-1}–${String(year).slice(-2)} CONCACAF Nations League`,year,type:'CONCACAF_NATIONS_LEAGUE',hostId:'usa',hostIds:['usa'],drawMode:prior?'SEEDED_POTS':mode,teamCount:41,participantIds,hasQualifications:false,finalsFormat:'STANDARD_GROUPS',procedureNote:'2026/27 format: League A Swiss groups and seeded quarter-finals; B and C championships; four exchanges between adjacent leagues. Published 2026/27 groups and group fixtures; later rounds follow simulated results. Future formats projected.',groups,knockoutMatches:[],status:'GROUPS',championId:null,runnerUpId:null,thirdPlaceId:null,headline:'',highlights:[],totalGoals:0};
}

function buildNationsLeagueGroups(
  eligible: Nation[],
  year: number,
  priorUNL?: Pick<NationsLeagueStandings,'leagueMembers'|'year'>
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  const nationMap = new Map(eligible.map((n) => [n.id, n]));
  const eligibleSorted = [...eligible].sort((a, b) => b.elo - a.elo);
  const tiers: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
  const expanded = year>=2029 && eligible.length===54;
  const [a,b,c]=year<=2019?[12,12,15]:expanded?[18,18,18]:[16,year===2023&&eligible.length===54?15:16,16];
  // Keep access order through suspension and field-size changes. New entrants
  // fill vacancies after returning teams, never ahead of a playoff winner.
  const order=new Set([...(priorUNL?tiers.flatMap(t=>priorUNL.leagueMembers[t]):[]),...eligibleSorted.map(n=>n.id)]);
  const field=[...order].flatMap(id=>nationMap.get(id)??[]);
  const tierBuckets={A:field.slice(0,a),B:field.slice(a,a+b),C:field.slice(a+b,a+b+c),D:field.slice(a+b+c)};

  const groups: TournamentGroup[] = [];
  const drawPots: DrawPot[] = [];

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const tier = tiers[tIdx];
    const tList = tierBuckets[tier];
    if (tList.length === 0) continue;

    const gCount = expanded ? 3 : tier==='D'&&year>2019 ? (tList.length<=4?1:2) : 4;
    const buckets: Nation[][] = Array.from({ length: gCount }, () => []);
    const sizes=expanded?[6,6,6]:tier==='D'&&year>2019
      ? year===2025?[2,tList.length-2]:[4,tList.length-4]
      : tier==='B'&&year===2023&&tList.length===15?[4,3,4,4]:[4,4,4,4];
    let offset=0;
    for(const [index,count] of sizes.entries()){
      const pot=tList.slice(offset,index===sizes.length-1?undefined:offset+count);
      offset+=count;
      if(!pot.length) break;
      drawPots.push({potNumber:drawPots.length+1,label:`League ${tier} · Pot ${index+1}`,nationIds:pot.map(n=>n.id)});
      const short=pot.length<gCount ? year===2023&&tier==='B'?1:year<=2019&&tier==='C'?0:-1 : -1;
      shuffle(pot).forEach((nation,i)=>buckets[(i+(short>=0&&i>=short?1:0))%gCount].push(nation));
    }

    for (let g = 0; g < gCount; g++) {
      const ids = buckets[g].map((n) => n.id);
      if (ids.length === 0) continue;
      const gName = `League ${tier} Group ${g + 1}`;
      groups.push({
        name: gName,
        leagueTier: tier,
        nationIds: ids,
        ranking:Object.fromEntries(tList.map((n,i)=>[n.id,i+1])),
        rankLabel:'League access order',
        matches: expanded?sixTeamFixtures(ids,`unl_${tier}_${g+1}`,gName):buildRoundRobinMatches(ids, `unl_${tier}_${g + 1}`, 'GROUP', gName, undefined, true),
      });
    }
  }

  return {
    groups,
    drawPots,
    drawMethodLabel: expanded ? 'Three leagues of 18 · three pots per league'
      : `UNL ${year} · ${tiers.map(t=>tierBuckets[t].length).join(' / ')}${priorUNL?` · seeded from ${priorUNL.year}`:''}`,
  };
}

// A single projection feeds the UI, the bracket and the next access list.
export function leagueProjection(t:Tournament,nations:Record<string,Nation>){
  const year=leagueYear(t);
  const tiers:Tier[]=['A','B','C','D'];
  const bands={} as Record<Tier,string[][]>;
  const routes=new Map<string,Route>();
  const leagueMembers:NationsLeagueStandings['leagueMembers']={A:[],B:[],C:[],D:[]};
  const leagueGroupWinners:NationsLeagueStandings['leagueGroupWinners']={A:[],B:[],C:[],D:[]};
  const promotedIds:string[]=[], relegatedIds:string[]=[], overallRanking:string[]=[];
  for(const [i,tier] of tiers.entries()){
    const groups=t.groups.filter((g,j)=>(g.leagueTier??tiers[Math.floor(j/4)])===tier);
    const size=Math.max(0,...groups.map(g=>g.nationIds.length));
    bands[tier]=Array.from({length:size},(_,place)=>placeRows(groups,place,nations,t.year,t.type,'UEFA')
      .map(r=>r.nationId));
    leagueGroupWinners[tier]=bands[tier][0]??[];
    bands[tier].forEach((band,p)=>band.forEach((id,r)=>{
      if(routes.has(id)) return;
      const path=route(year,tier,p+1,r+1,size);
      routes.set(id,path);
      overallRanking.push(id);
      if(path==='up') promotedIds.push(id);
      if(path==='down') relegatedIds.push(id);
      leagueMembers[tiers[i+Number(path==='down')-Number(path==='up')]].push(id);
    }));
  }
  return {bands,routes,standings:{year:t.year,leagueMembers,leagueGroupWinners,overallRanking,promotedIds,relegatedIds}};
}

export function computeNationsLeagueStandings(t:Tournament,nations:Record<string,Nation>,movementDraw?:Match[]):NationsLeagueStandings {
  const {bands,routes,standings}=leagueProjection(t,nations);
  if(!movementDraw) return standings;
  const year=leagueYear(t);
  const entrants=new Set(movementDraw.flatMap(m=>[m.homeId,m.awayId]));
  const series=(tier:Tier,upper:string[],lower:string[])=>{
    upper.forEach((high,i)=>{
      const low=lower[i];
      if(!low||low===high||entrants.has(low)||entrants.has(high)) return;
      entrants.add(low);entrants.add(high);
      for(const leg of [1,2]) movementDraw.push({
        id:`UNL_${tier}_${i}_${leg}`,stage:'PLAYOFF',matchday:leg,
        groupName:`League ${tier} ${year<2025?'relegation play-out':'promotion/relegation'} · Leg ${leg}`,
        homeId:leg===1?low:high,awayId:leg===1?high:low,homeScore:null,awayScore:null,played:false
      });
    });
  };
  const pool=(tier:Tier,path:Route)=>bands[tier].flat().filter(id=>routes.get(id)===path);
  if(year<2025){
    const last=pool('C','downTie');
    series('C',last.slice(0,last.length/2),last.slice(last.length/2).reverse());
  }else if(t.year===2025&&t.drawMode==='HISTORICAL_DRAW'){
    const places=(tier:Tier,rank:number,order:number[])=>{
      const groups=t.groups.filter(g=>g.leagueTier===tier);
      return order.flatMap(i=>groups[i]?computeGroupStandings(groups[i],nations,t.year,t.type,'UEFA')[rank]?.nationId??[]:[]);
    };
    series('A',places('A',2,[0,1,2,3]),places('B',1,[1,0,3,2]));
    series('B',places('B',2,[0,1,2,3]),places('C',1,[3,2,0,1]));
    series('C',places('C',3,[3,2,0,1]).filter(id=>routes.get(id)==='downTie'),places('D',1,[0,1]));
  }else{
    // Reuse the saved draw lots so inspecting or reopening a table never consumes RNG.
    const lots=Object.assign({},...t.groups.map(g=>g.drawLots));
    const draw=(tier:Tier)=>pool(tier,'upTie').sort((a,b)=>(lots[a]??stableLot(a))-(lots[b]??stableLot(b)));
    series('A',pool('A','downTie'),draw('B'));
    series('B',pool('B','downTie'),draw('C'));
    series('C',pool('C','downTie'),draw('D'));
  }
  return standings;
}

function freezeRanking(t:Tournament,nations:Record<string,Nation>,history:Tournament[]){
  if(t.type==='NATIONS_LEAGUE'&&t.drawMode==='HISTORICAL_DRAW'&&unlAccess[t.year]){
    const ranking=Object.fromEntries(unlAccess[t.year].map((id,i)=>[id,i+1]));
    for(const group of t.groups){
      group.ranking=ranking;
      group.rankLabel='UEFA access list';
    }
    return;
  }
  if(!((t.type==='EUROS'&&t.year>=2016)||(t.type==='WORLD_CUP'&&t.year>=2026))) return;
  const groups=t.status==='QUALIFYING'?t.qualificationZones?.flatMap(z=>z.groups):t.groups;
  if(!groups?.length) return;
  const qualifying=t.status==='QUALIFYING';
  const wc2030 = qualifying && t.type==='WORLD_CUP' && t.year===2030 &&
    t.qualificationZones?.reduce((sum,z)=>sum+(z.playoffBerths??0),0)===8;
  if(qualifying&&t.type!=='EUROS'&&!wc2030)return;
  const seed=resolveSeedingSystem({competitionType:t.type,year:t.year,phase:qualifying?'QUAL_R1':'FINALS',
    nations,completedTournaments:history,currentTournament:t,linkedNationsLeague:t.linkedNationsLeague});
  const euro=t.type==='EUROS';
  const qualifierGroups=t.qualificationZones?.[0]?.completedRounds?.[0]?.groups;
  const order=euro&&!qualifying&&qualifierGroups?.length?
    Array.from({length:Math.max(...qualifierGroups.map(g=>g.nationIds.length))},(_,i)=>
      computeNormalizedPlaceRanking(qualifierGroups,i,nations,t.year,t.type,'UEFA')).flat():
    Object.keys(seed.scores).sort((a,b)=>seed.scores[b]-seed.scores[a]||a.localeCompare(b));
  for(const g of groups){
    g.rankLabel=euro?(qualifying?'Nations League ranking':qualifierGroups?'Qualifying ranking':'Simulated pre-draw ranking'):'Simulated FIFA ranking';
    g.ranking=Object.fromEntries((wc2030?order:g.nationIds).filter(id=>order.includes(id)&&
      !(euro&&!qualifying&&t.year===2024&&id==='germany')).map(id=>[id,order.indexOf(id)+1]));
  }
}

function stampRanking(g:TournamentGroup):TournamentGroup {
  if(g.drawLots) return g;
  const started=g.matches.some(m=>m.played);
  return {...g,rankingMode:g.rankingMode?? simulationRules()?.ranking ?? activeTiebreakerOverride,
    drawLots:Object.fromEntries(g.nationIds.map(id=>[id,started?stableLot(id):Math.floor(simulationRandom()*4294967296)]))};
}

export function stampZoneMatchYears(
  zone: QualificationZone,
  type: CompetitionType,
  finalsYear: number
): QualificationZone {
  const round = zone.currentRound ?? 1;
  const totalRounds = zone.totalRounds ?? 1;
  return {
    ...zone,
    groups: zone.groups.map((g) => {
      g = stampRanking(g);
      const suspended=g.nationIds.filter(id=>zone.qualifyingSuspensions?.includes(id));
      if(suspended.length) g={...g,suspendedIds:[...new Set([...(g.suspendedIds ?? []),...suspended])],
        nationIds:g.nationIds.filter(id=>!suspended.includes(id)),matches:g.matches.filter(m=>!suspended.includes(m.homeId!) && !suspended.includes(m.awayId!))};
      const withdrawn = g.nationIds.filter(id=>zone.withdrawnIds?.includes(id) || zone.roundWithdrawals?.some(d => d.team === id && d.round === round));
      if (withdrawn.length) g = {...g, withdrawnIds: [...new Set([...(g.withdrawnIds ?? []), ...withdrawn])],
        nationIds:g.nationIds.filter(id=>!withdrawn.includes(id)), matches:g.matches.filter(m=>!withdrawn.includes(m.homeId!) && !withdrawn.includes(m.awayId!))};
      for (const event of zone.lateDecisions ?? []) {
        if(round!==event.round || !g.nationIds.includes(event.team)) continue;
        const scheduled=g.matches.filter(m=>m.homeId===event.team || m.awayId===event.team)
          .sort((a,b)=>(a.matchday ?? 0)-(b.matchday ?? 0));
        if (type === 'WORLD_CUP' && finalsYear === 1990 && event.team === 'libya' &&
            g.nationIds.includes('algeria') && g.nationIds.includes('ivory_coast')) {
          const retained = g.matches.filter(m => m.homeId !== 'libya' && m.awayId !== 'libya' ||
            m.homeId === 'ivory_coast' && m.awayId === 'libya' || m.homeId === 'libya' && m.awayId === 'algeria');
          g = {...g, annulAfter:{...g.annulAfter,libya:2}, matches:retained.map(m =>
            m.homeId === 'libya' ? {...m,awardedScore:[0,2],matchday:2} : m)};
          continue;
        }
        const cancelled=new Set(scheduled.slice(event.afterMatches).map(m=>m.id));
        g={...g,annulAfter:{...g.annulAfter,[event.team]:Math.min(scheduled.length,event.afterMatches)},matches:g.matches.filter(m=>!cancelled.has(m.id))};
      }
      if (type === 'WORLD_CUP' && zone.fixtureAwardIds?.length) {
        const kuwait = finalsYear === 2018 && round === 2 && zone.fixtureAwardIds.includes('kuwait');
        const morocco = finalsYear === 1974 && round === totalRounds && zone.fixtureAwardIds.includes('morocco');
        const kuwaitFixtures = g.matches.filter(m => m.homeId === 'kuwait' || m.awayId === 'kuwait')
          .sort((a,b) => (a.matchday ?? 0) - (b.matchday ?? 0));
        const originalGroup = ['myanmar','laos','south_korea','lebanon'].every(id => g.nationIds.includes(id));
        g = {...g, matches: g.matches.map(m => {
          const h = m.homeId, a = m.awayId;
          const awarded = kuwait && (originalGroup
            ? a === 'kuwait' && (h === 'myanmar' || h === 'south_korea') || h === 'kuwait' && a === 'laos'
            : kuwaitFixtures.slice(5).includes(m));
          const zaire = morocco && h === 'morocco' && (a === 'dr_congo' || a === 'zaire');
          if (!awarded && !zaire) return m;
          const homeWins = !zaire && h !== 'kuwait';
          return {...m, awardedScore:homeWins ? [3,0] : [0,zaire ? 2 : 3]};
        })};
      }
      const cancellations = historicalFixtureCancellations.filter(d =>
        d.competition === type && d.year === finalsYear && zone.cancelledFixtureKeys?.includes(fixtureCancellationKey(d)));
      if (cancellations.length) g = {...g, matches: g.matches.filter(m => m.played ||
        !cancellations.some(d => m.homeId === d.home && m.awayId === d.away))};
      const maxMd = Math.max(1, ...g.matches.map((m) => m.matchday ?? 1));
      if (g.cancelledPlayoffFixture) {
        const m = g.cancelledPlayoffFixture;
        g = {...g, cancelledPlayoffFixture: {...m, matchYear: getQualificationMatchYear(
          type, finalsYear, zone.confederation, round, totalRounds, m.matchday ?? 1, maxMd)}};
      }
      return {
        ...g,
        // Drawing the finals stamps the zones again. A played qualifier can
        // have a recorded year different from the generic round schedule.
        matches: g.matches.map((m) => m.played ? m : ({
          ...m,
          matchYear: zone.zoneStageType==='AFCON_2027' ? (round===1 || (m.matchday??1)<=4 ? 2026 : 2027) : type === 'WORLD_CUP' && finalsYear === 1934 && zone.id === 'zone_UEFA' &&
            (g.name === 'Group 1' || g.name === 'Group 5' || (g.name === 'Group 6' && (m.matchday ?? 1) <= 2))
            ? 1933 : getQualificationMatchYear(
            type,
            finalsYear,
            zone.confederation,
            round,
            totalRounds,
            m.matchday ?? 1,
            maxMd
          ),
          ...(type === 'WORLD_CUP' && zone.useRecordedVenues &&
            (simulationRules()?.legacyQualificationDraws ? zone.historicalDraws?.[round]!==false : round===1||wantsRecordedRound(zone,round)) ? qualifyingVenue(m,finalsYear) : {}),
        })),
      };
    }),
  };
}

// Also works on old saves where the fixture was deleted before this policy existed.
export function setHistoricalFixtureCancellation(
  tournament: Tournament, zoneIndex: number, key: string, cancel: boolean
): Tournament {
  if (tournament.status !== 'QUALIFYING' || tournament.drawMode !== 'HISTORICAL_DRAW'||
      tournament.playoffPhase==='ACTIVE'||tournament.playoffPhase==='DONE') return tournament;
  const d = historicalFixtureCancellations.find(d => fixtureCancellationKey(d) === key &&
    d.year === tournament.year && d.competition === tournament.type);
  const zone = tournament.qualificationZones?.[zoneIndex];
  if (!d || !zone || (zone.currentRound ?? 1) !== 1) return tournament;
  const group = zone.groups.find(g => g.nationIds.includes(d.home) && g.nationIds.includes(d.away));
  if (!group) return tournament;
  const fixture = group.matches.find(m => m.homeId === d.home && m.awayId === d.away);
  if (fixture?.played) return tournament; // Never undo a played result or its Elo changes.
  const keys = new Set(zone.cancelledFixtureKeys ?? []);
  if (cancel) keys.add(key); else keys.delete(key);
  let matches = group.matches;
  if (cancel) matches = matches.filter(m => m !== fixture);
  else if (!fixture) {
    // Reschedule as a make-up fixture after the original group schedule.
    const matchday = Math.max(0, ...zone.groups.flatMap(g => g.matches.map(m => m.matchday ?? 1))) + 1;
    matches = [...matches, {
      id: 'restored_' + key.replaceAll('/', '_'), stage: 'QUAL',
      groupName: group.name, zoneName: zone.name, matchday,
      matchYear: getQualificationMatchYear(tournament.type, tournament.year, zone.confederation,
        zone.currentRound ?? 1, zone.totalRounds ?? 1, matchday, matchday),
      homeId: d.home, awayId: d.away, homeScore: null, awayScore: null, played: false,
    }];
  }
  const updatedZone = {...zone, qualifiedIds: [], cancelledFixtureKeys: [...keys],
    groups: zone.groups.map(g => g === group ? {...g, matches} : g)};
  return {...tournament, qualificationZones: tournament.qualificationZones!.map((z,i) => i === zoneIndex ? updatedZone : z)};
}

function uses1954Groups(t: Tournament) {
  return t.finalsFormat === 'SEEDED_GROUPS_1954' ||
    (t.type === 'WORLD_CUP' && t.year === 1954 && !t.pinnedFinals && t.drawMode !== 'TIMELINE');
}

export function stampTournamentMatchYears(t: Tournament): Tournament {
  if (uses1954Groups(t) && t.groups.length === 4 && t.groups.every(g => g.nationIds.length === 4)) {
    t = { ...t, groups: t.groups.map(g => {
      if (g.matches.length !== 6 || g.matches.some(m => m.played)) return g;
      const seeds = new Set(g.nationIds.slice(0, 2));
      const matches = g.matches.filter(m => seeds.has(m.homeId!) !== seeds.has(m.awayId!));
      const days = [...new Set(matches.map(m => m.matchday))];
      return { ...g, lotOrder: shuffle(g.nationIds), matches: matches.map(m => ({ ...m, matchday: days.indexOf(m.matchday) + 1 })) };
    }) };
  }
  const poYear = t.type === 'WORLD_CUP' && t.year <= 1994 ? t.year - 1 : t.year;
  const groupYear = t.type === 'NATIONS_LEAGUE' ? t.year - 1 : editionFinalsYear(t.type,t.year);
  return {
    ...t,
    qualificationZones: t.qualificationZones?.map((z) =>
      stampZoneMatchYears({...z,useRecordedVenues:t.drawMode === 'HISTORICAL_DRAW'}, t.type, t.year)
    ),
    playoffMatches: t.playoffMatches?.map((m) => ({
      ...m,
      matchYear: m.matchYear ?? poYear,
    })),
    groups: t.groups.map((g) => ({
      ...stampRanking(g),
      matches: g.matches.map((m) => ({
        ...m,
        ...recordedFixture(t,m),
        seeded1954: uses1954Groups(t),
        timelineGroup: t.drawMode === 'TIMELINE',
        matchYear: m.matchYear ?? groupYear,
      })),
    })),
    knockoutMatches: t.knockoutMatches.map((m) => ({
      ...m,
      ...recordedFixture(t,m),
      matchYear: m.matchYear ?? t.year,
    })),
  };
}

export function createTournament(
  year: number,
  type: CompetitionType,
  nations: Record<string, Nation>,
  desiredSize: TournamentSize | 'AUTO',
  preferredHostIdOrIds?: string | string[],
  withQualifications = false,
  hostVote?: HostVoteResult,
  recentHostIds: string[] = [],
  historicalDrift = 35,
  qualificationFormatMode: QualificationFormatMode = 'ERA_AUTO',
  drawMode: DrawMode = 'SEEDED_POTS',
  guestIds: string[] = [],
  completedTournaments: Tournament[] = [],
  finalsFormatOverride: FinalsFormatOverride = 'ERA_DEFAULT',
  disableNationsLeague = false,
  ignoreHistoricalBans = false,
  disableWw2 = false,
  forcedEntries: string[] = [],
  cancelledFixtureKeys: string[] = [],
  editionId?:string
): Tournament | null {
  if (wartimeCancellation(type, year, disableWw2)) return null;
  if(type==='CONCACAF_NATIONS_LEAGUE')return buildCnlEdition(year,nations,drawMode,completedTournaments);
  if(type==='GOLD_CUP'&&year>=2027){const cnl=completedTournaments.find(t=>t.type==='CONCACAF_NATIONS_LEAGUE'&&t.year===year&&t.status==='FINISHED');if(cnl)return buildCnlGoldCup(cnl,nations);}
  const second=type==='COPA_AMERICA'&&year===1959&&editionId===ecuador59;
  if(second||type==='COPA_AMERICA'&&[1916,1917,1919,1920,1921,1922,1959].includes(year)&&drawMode==='SEEDED_POTS'){
    drawMode='HISTORICAL_DRAW';
    withQualifications=false;
  }
  if(type==='AFF_CUP'&&year===2020&&!preferredHostIdOrIds&&nations.singapore?.active) preferredHostIdOrIds='singapore';
  const entry=registered(type,year);
  if(entry&&nations[entry.id]?.bannedUntilYear===entry.until)
    nations={...nations,[entry.id]:{...nations[entry.id],bannedUntilYear:undefined}};
  const leagueFormatYear = type === 'NATIONS_LEAGUE' && drawMode.startsWith('LEAGUE_') ? Number(drawMode.slice(7)) : undefined;
  if (leagueFormatYear) drawMode = 'SEEDED_POTS';
  const chosenField=fieldSize(drawMode);
  const pinnedFormat = drawMode.split('/')[1] as FinalsFormatType | undefined;
  if (chosenField && (type !== 'WORLD_CUP' || year > 1930)) {
    drawMode='SEEDED_POTS';
    finalsFormatOverride='ERA_DEFAULT';
  }
  if (type === 'WORLD_CUP' && year <= 1930) {
    withQualifications = false;
    finalsFormatOverride = 'ERA_DEFAULT';
    if (year < 1930 || drawMode !== 'HISTORICAL_DRAW') drawMode = 'INVITATIONS';
  }
  const decisions = entryDecisions.filter(d=>d.year===year && d.competition===type);
  const enforced = decisions.filter(d=>!ignoreHistoricalBans && !forcedEntries.includes(decisionKey(d)));
  const scope = type+'/'+year+'/';
  for (const key of forcedEntries.filter(key=>key.startsWith(scope))) {
    const id=key.slice(scope.length);
    if (nations[id]?.bannedUntilYear) nations={...nations,[id]:{...nations[id],bannedUntilYear:undefined}};
  }
  // Late exclusions still take part in qualifying. Use an edition-local roster.
  if (decisions.some(d=>d.phase==='FINALS_EXCLUSION' || d.phase==='PLAYOFF_SUSPENSION')) {
    nations = {...nations};
    for (const d of decisions.filter(d=>d.phase==='FINALS_EXCLUSION' || d.phase==='PLAYOFF_SUSPENSION')) {
      nations[d.team] = {...nations[d.team],active:true,bannedUntilYear:undefined};
    }
  }
  const austriaWithdraws = enforced.some(d => d.phase === 'FINALS_WITHDRAWAL' && d.team === 'austria');
  if (type === 'WORLD_CUP' && year === 1938 && drawMode === 'HISTORICAL_DRAW' && nations.austria) {
    nations = {...nations, austria: {...nations.austria, active: true}};
  }
  const t = createTournamentImpl(
    year,
    type,
    nations,
    desiredSize,
    preferredHostIdOrIds,
    withQualifications,
    hostVote,
    recentHostIds,
    historicalDrift,
    qualificationFormatMode,
    drawMode,
    guestIds,
    completedTournaments,
    finalsFormatOverride,
    disableNationsLeague,
    ignoreHistoricalBans,
    disableWw2,
    austriaWithdraws, chosenField, pinnedFormat, leagueFormatYear, second
  );
  if (!t) return null;
  if (type==='WORLD_CUP' && drawMode==='SEEDED_POTS' && !chosenField && hexSteps(year)) {
    const zone=t.qualificationZones?.find(z=>z.zoneStageType==='CONCACAF_WC_32');
    if (zone) {
      const field=[...zone.groups.flatMap(g=>g.nationIds),...zone.byeTeamIds??[]];
      const active=field.filter(id=>!enforced.some(d=>d.team===id && !d.round &&
        (d.phase==='WITHDRAWN' || d.phase==='QUALIFYING_SUSPENSION')));
      const opening=seededHexOpening(zone,year,active,nations);
      if (opening) {
        opening.roundWithdrawals=enforced.filter(d=>d.phase==='WITHDRAWN' && d.round && active.includes(d.team))
          .map(d=>({team:d.team,round:d.round!}));
        Object.assign(zone,stampZoneMatchYears(opening,type,year));
      }
    }
  }
  // Some recorded stages lock the host even when the setup screen held an earlier vote.
  if(t.hostVote){
    const hosts=getTournamentHostIds(t);
    const winners=t.hostVote.winnerIds??[t.hostVote.winnerId];
    if(hosts.length!==winners.length||winners.some(id=>!hosts.includes(id))) t.hostVote=undefined;
  }
  if (type === 'WORLD_CUP' && year === 1938 && drawMode === 'HISTORICAL_DRAW') t.austriaWithdraws = austriaWithdraws;
  if (!withQualifications && type==='EUROS' && year===1992 && drawMode==='HISTORICAL_DRAW') {
    const entrant = enforced.some(d=>d.team==='yugoslavia') ? 'denmark' : 'yugoslavia';
    const resolve = (id: string) => ['denmark','yugoslavia','serbia_montenegro'].includes(id) ? entrant : id;
    t.participantIds=t.participantIds.map(resolve);
    for (const group of t.groups) {
      group.nationIds=group.nationIds.map(resolve);
      for (const m of group.matches) {
        if(m.homeId) m.homeId=resolve(m.homeId);
        if(m.awayId) m.awayId=resolve(m.awayId);
      }
    }
  }
  if (t.qualificationZones) {
    t.automaticHostIds = automaticHosts(t);
    t.participantIds = [...t.automaticHostIds, ...t.autoQualifiedIds ?? []];
  }
  for (const zone of t.qualificationZones ?? []) {
    zone.automaticIds = t.participantIds;
    // AFCON hosts play the group schedule but take one of its two seats.
    if (type==='AFCON' && zone.directSlots===t.teamCount && t.automaticHostIds?.length) {
      zone.directSlots-=t.automaticHostIds.length;
      zone.slots=zone.directSlots;
      t.qualificationFormatDesc='Two places per group. In the host group only the highest-ranked non-host qualifies alongside the host.';
    }
    zone.disableUnl = disableNationsLeague;
    if (zone.zoneStageType==='UEFA_WC_32' && decisions.some(d=>d.phase==='PLAYOFF_SUSPENSION')) {
      zone.playoffExclusions=enforced.filter(d=>d.phase==='PLAYOFF_SUSPENSION').map(d=>d.team);
      zone.reviewPlayoffEligibility=true;
    }
    if (drawMode === 'HISTORICAL_DRAW' && !ignoreHistoricalBans) {
      zone.cancelledFixtureKeys = historicalFixtureCancellations
        .filter(d => d.competition === type && d.year === year && cancelledFixtureKeys.includes(fixtureCancellationKey(d)))
        .map(fixtureCancellationKey);
    }
    zone.roundWithdrawals = enforced.filter(d => d.phase === 'WITHDRAWN' && d.round && d.afterMatches === undefined)
      .map(d => ({team:d.team, round:d.round!}));
    zone.fixtureAwardIds = enforced.filter(d => d.phase === 'FIXTURE_AWARD').map(d => d.team);
    zone.postTieWithdrawals = enforced.filter(d => d.phase === 'POST_TIE_WITHDRAWAL').map(d => d.team);
    zone.lateDecisions=enforced.filter(d=>d.afterMatches!==undefined).map(d=>({team:d.team,round:d.round!,afterMatches:d.afterMatches!}));
    zone.qualifyingSuspensions = enforced.filter(d=>d.afterMatches===undefined && d.phase==='QUALIFYING_SUSPENSION').map(d=>d.team);
    for (const d of decisions.filter(d=>d.replacement && !enforced.includes(d))) {
      for (const g of zone.groups.filter(g=>g.nationIds.includes(d.team) && g.nationIds.includes(d.replacement!))) {
        g.nationIds=g.nationIds.filter(id=>id!==d.replacement);
        g.matches=buildRoundRobinMatches(g.nationIds,zone.id+'_'+g.name,'QUAL',g.name,zone.name,zone.isDoubleLeg);
      }
    }
    zone.withdrawnIds = enforced.filter(d=>d.afterMatches===undefined && !d.round && d.phase==='WITHDRAWN').map(d=>resolveHistoricalId(d.team,nations) ?? d.team);
    if (type==='WORLD_CUP' && year===2010 && zone.confederation==='AFC' &&
        zone.zoneStageType==='REGIONAL_PATH' && drawMode!=='HISTORICAL_DRAW') {
      // Guam and Bhutan can meet in a fresh draw. Separate the two withdrawals
      // before stamping removes them, retaining all 19 winner slots and the RNG stream.
      const withdrawn=new Set(zone.withdrawnIds);
      const empty=zone.groups.find(g=>g.nationIds.length===2 && g.nationIds.every(id=>withdrawn.has(id)));
      if (empty) {
        const pair=zone.groups.find(g=>g.nationIds.length===2 && g.nationIds.every(id=>!withdrawn.has(id)));
        if (!pair) throw new Error('No available AFC preliminary tie for separate byes');
        [empty.nationIds[1],pair.nationIds[1]]=[pair.nationIds[1],empty.nationIds[1]];
        empty.matches=[];
        pair.matches=[];
      }
    }
    zone.finalsExcludedIds = enforced.filter(d=>d.phase==='FINALS_EXCLUSION').map(d=>d.team);
    if (type==='EUROS' && year===1992 && drawMode==='HISTORICAL_DRAW') {
      for (const group of zone.groups) group.directSlots = 1;
    }
  }
  if (pinnedFormat) t.pinnedFinals = true;
  if (leagueFormatYear) t.leagueFormatYear = leagueFormatYear;
  freezeRanking(t,nations,completedTournaments);
  t.ruleVersion=type==='WORLD_CUP' && year===2026 && t.teamCount===48 && t.drawMode==='SEEDED_POTS' && t.qualificationZones ? 2 : 1;
  t.editionId=second?ecuador59:type+'-'+year;
  if(type==='COPA_AMERICA'&&year===1959){
    t.name+=second?' · December (Ecuador)':' · March–April (Argentina)';
    if(second) t.id+='_ECU';
  }
  if(entry&&t.participantIds.includes(entry.id)) t.editionNote=entry.note;
  if(cancellation(type,year)) t.editionNote='Fictional edition · '+cancellation(type,year);
  if(ofcSeries(t)) t.editionNote='The first 15 games also served as World Cup qualifiers. The top two play both legs of the championship final.';
  if(!bronze(type,year)) t.knockoutMatches=t.knockoutMatches.filter(m=>m.stage!=='THIRD');
  const stamped = stampTournamentMatchYears(t);
  for (const z of stamped.qualificationZones ?? []) {
    if (z.zoneStageType === 'AFRO_ASIA_1966' && z.groups.slice(0,6).every(g => !g.nationIds.length)) {
      z.totalRounds = 1;
      z.groups.forEach((g,i) => {g.directSlots = i === 6 ? 1 : 0;});
      z.roundLabel = 'Africa withdrew · Asia–Oceania group winner qualifies';
    }
  }
  if(ofcSeries(stamped)){
    const wc=completedTournaments.find(x=>x.year===2006&&x.type==='WORLD_CUP');
    const pool=wc?.qualificationZones?.find(z=>z.zoneStageType==='OFC_2006')?.completedRounds?.flatMap(r=>r.groups).find(g=>g.nationIds.length===6);
    if(wc&&pool) stamped.groups[0]=sharedPool(stamped.groups[0],pool,wc);
  }
  return stamped;
}

// The same single round-robin counted in two competitions. Only the original
// owns the rating ledger. A changed qualifying field creates a new pool.
function sharedPool(target:TournamentGroup,pool:TournamentGroup,source:Tournament):TournamentGroup{
  if(target.nationIds.length!==6||pool.matches.length!==15||!pool.matches.every(m=>m.played&&!m.sharedFrom)
    ||target.nationIds.some(id=>!pool.nationIds.includes(id))) return target;
  return {...target,nationIds:pool.nationIds.slice(),matches:pool.matches.map((m,i)=>({
    ...m,id:target.matches[i].id,stage:target.matches[i].stage,groupName:target.name,zoneName:target.matches[i].zoneName,
    matchYear:2004,sharedFrom:source.id,unrated:true,effects:undefined,eloDeltaHome:0,eloDeltaAway:0,
  }))};
}

function buildHistoricalUnl2024_25Standings(
  nations: Record<string, Nation>,
  year: number
): NationsLeagueStandings {
  const isOk = (id: string) =>
    Boolean(
      nations[id]?.active &&
        (!nations[id]?.bannedUntilYear || nations[id].bannedUntilYear <= year) &&
        getEffectiveConfederation(nations[id], year) === 'UEFA'
    );

  const realA = [
    'spain', 'germany', 'portugal', 'france',
    'italy', 'netherlands', 'denmark', 'croatia',
    'scotland', 'serbia', 'hungary', 'belgium',
    'poland', 'israel', 'switzerland', 'bosnia',
  ].filter(isOk);
  const realB = [
    'england', 'norway', 'wales', 'czechia',
    'greece', 'austria', 'turkey', 'ukraine',
    'georgia', 'ireland', 'slovenia', 'iceland',
    'albania', 'montenegro', 'kazakhstan', 'finland',
  ].filter(isOk);
  const realC = [
    'romania', 'sweden', 'north_macedonia', 'n_ireland',
    'slovakia', 'kosovo', 'bulgaria', 'armenia',
    'belarus', 'faroe_islands', 'cyprus', 'estonia',
    'latvia', 'luxembourg', 'azerbaijan', 'lithuania',
  ].filter(isOk);
  const realD = [
    'moldova', 'san_marino', 'gibraltar', 'malta', 'liechtenstein', 'andorra',
  ].filter(isOk);

  const seen = new Set([...realA, ...realB, ...realC, ...realD]);
  for (const n of Object.values(nations)) {
    if (isOk(n.id) && !seen.has(n.id)) {
      realD.push(n.id);
      seen.add(n.id);
    }
  }

  return {
    year: 2025,
    leagueGroupWinners: {
      A: ['spain', 'germany', 'portugal', 'france'].filter(isOk),
      B: ['england', 'norway', 'wales', 'czechia'].filter(isOk),
      C: ['romania', 'sweden', 'north_macedonia', 'n_ireland'].filter(isOk),
      D: ['moldova', 'san_marino'].filter(isOk),
    },
    overallRanking: [...realA, ...realB, ...realC, ...realD],
    leagueMembers: { A: realA, B: realB, C: realC, D: realD },
    promotedIds: [],
    relegatedIds: [],
  };
}

function buildImpliedUnlStandings(
  nations: Record<string, Nation>,
  year: number
): NationsLeagueStandings {
  const uefa = Object.values(nations)
    .filter(
      (n) =>
        n.active &&
        (!n.bannedUntilYear || n.bannedUntilYear <= year) &&
        getEffectiveConfederation(n, year) === 'UEFA'
    )
    .sort((a, b) => b.elo - a.elo)
    .map((n) => n.id);
  const leagueMembers = {
    A: uefa.slice(0, 16),
    B: uefa.slice(16, 32),
    C: uefa.slice(32, 48),
    D: uefa.slice(48),
  };
  return {
    year,
    leagueGroupWinners: {
      A: leagueMembers.A.slice(0, 4),
      B: leagueMembers.B.slice(0, 4),
      C: leagueMembers.C.slice(0, 4),
      D: leagueMembers.D.slice(0, 2),
    },
    overallRanking: uefa,
    leagueMembers,
    promotedIds: [],
    relegatedIds: [],
  };
}

function buildSwissLeagueFromParticipants(
  participants: Nation[],
  hostIdOrIds: string | string[],
  year: number
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  const hostSet = new Set(Array.isArray(hostIdOrIds) ? hostIdOrIds : [hostIdOrIds]);
  const sorted = [...participants].sort((a, b) => {
    const aH = hostSet.has(a.id) ? 1 : 0;
    const bH = hostSet.has(b.id) ? 1 : 0;
    if (aH !== bH) return bH - aH;
    return b.elo - a.elo;
  });
  const n = sorted.length;
  const potSize = Math.max(1, Math.ceil(n / 4));
  const drawPots: DrawPot[] = [];
  for (let p = 0; p < 4; p++) {
    const slice = sorted.slice(p * potSize, (p + 1) * potSize);
    if (slice.length > 0) {
      drawPots.push({
        potNumber: p + 1,
        label: `Seed pot ${p + 1}`,
        nationIds: slice.map((x) => x.id),
      });
    }
  }

  const {matches,days:matchdays}=fixedLeague(sorted,(a,b)=>areTeamsDrawRestricted(a,b,year));
  return {
    groups: [
      {
        name: 'Fixed league phase',
        nationIds: sorted.map((x) => x.id),
        matches,
      },
    ],
    drawPots,
    drawMethodLabel: `Fixed league phase (${sorted.length} Teams · ${matchdays} Matchdays)`,
  };
}

function createTournamentImpl(
  year: number,
  type: CompetitionType,
  nations: Record<string, Nation>,
  desiredSize: TournamentSize | 'AUTO',
  preferredHostIdOrIds?: string | string[],
  withQualifications = false,
  hostVote?: HostVoteResult,
  recentHostIds: string[] = [],
  historicalDrift = 35,
  qualificationFormatMode: QualificationFormatMode = 'ERA_AUTO',
  drawMode: DrawMode = 'SEEDED_POTS',
  guestIds: string[] = [],
  completedTournaments: Tournament[] = [],
  finalsFormatOverride: FinalsFormatOverride = 'ERA_DEFAULT',
  disableNationsLeague = false,
  ignoreHistoricalBans = false,
  disableWw2 = false,
  austriaWithdraws = false,
  chosenField?: number,
  pinnedFormat?: FinalsFormatType,
  leagueFormatYear = year, second=false
): Tournament | null {
  const previousLeague=type==='NATIONS_LEAGUE'?completedTournaments
    .filter(x=>x.type==='NATIONS_LEAGUE'&&x.year===year-2&&x.status==='FINISHED').at(-1)?.nationsLeagueStandings:undefined;
  const priorUNL = disableNationsLeague
    ? undefined
    : [...completedTournaments]
        .filter((x) => x.type === 'NATIONS_LEAGUE' && x.year <= year && x.nationsLeagueStandings)
        .sort((a, b) => b.year - a.year)[0]?.nationsLeagueStandings ??
      (drawMode === 'HISTORICAL_DRAW' && year === 2026
        ? buildHistoricalUnl2024_25Standings(nations, year)
        : buildImpliedUnlStandings(nations, year));
  const strengthSnapshot: Record<string, number> = {};
  for (const [id, nat] of Object.entries(nations)) {
    strengthSnapshot[id] = nat.elo;
  }
  const linkedUNL =
    type === 'EUROS' && year === 2028 && drawMode === 'HISTORICAL_DRAW' && !disableNationsLeague
      ? completedTournaments.find(t => t.type === 'NATIONS_LEAGUE' && t.year === 2027)?.nationsLeagueStandings ?? unl2027Standings()
      : !disableNationsLeague &&
    ((type === 'WORLD_CUP' && year >= 2022) || (type === 'EUROS' && year >= 2020))
      ? priorUNL
      : undefined;
  const cleanGuestIds = [...new Set(guestIds.filter((id) => Boolean(nations[id]?.active)))];
  const eligible = getEligibleNations(nations, type, year, cleanGuestIds, ignoreHistoricalBans, disableWw2);
  const minRequired = type === 'FINALISSIMA' ? 2 : type === 'BALTIC_CUP' ? 3 : 4;
  if (eligible.length < minRequired) return null;

  const eligibleSet = new Set(eligible.map((n) => n.id));
  const rawPreferred = Array.isArray(preferredHostIdOrIds)
    ? preferredHostIdOrIds
    : preferredHostIdOrIds
      ? [preferredHostIdOrIds]
      : [];
  const bidSize = chosenField ?? resolveTournamentSize(type, eligible.length, desiredSize, year);
  const qualified = (ids: string[]) => ids.every(id => eligibleSet.has(id)) &&
    qualifiesHostBid(ids, type, year, nations, bidSize);
  // A random qualifying draw must not re-elect already awarded hosts. Explicit
  // alternate bids remain available for pre-award timelines and standalone finals.
  const awarded = type === 'WORLD_CUP' && (!withQualifications || bidSize!==48 ||
    (!simulationRules()?.startYear && (rawPreferred.length || hostVote))) ? [] :
    awardedHostIds(type,year,simulationRules()?.startYear,nations);
  const validPreferred = awarded.length ? awarded : rawPreferred;
  if (validPreferred.length && !qualified(validPreferred)) return null;
  if (awarded.length) hostVote = undefined;
  if (hostVote && (hostVote.year !== year || hostVote.competition !== type ||
    !qualified(hostVote.winnerIds ?? [hostVote.winnerId]))) hostVote = undefined;
  if(hostVote && validPreferred.length){
    const winners=hostVote.winnerIds??[hostVote.winnerId];
    if(winners.length!==validPreferred.length||winners.some(id=>!validPreferred.includes(id))) hostVote=undefined;
  }
  const eligibleBidWinner = () => runHostVote(year,type,nations,recentHostIds,historicalDrift,
    undefined,undefined,disableWw2,bidSize);

  // Historical Draw mode: load curated real draws OR historical host/size/multi-stage era draw
  const curated = withQualifications && competitionSupportsQualifiersInYear(type, year, drawMode)
    ? getHistoricalQualifyingDraw(type,year) : null;
  // An era-format campaign can keep the original entrants and byes while
  // drawing new opponents. Custom fields and host votes use the era planner.
  const regionalSeason = drawMode==='SEEDED_POTS' && qualificationFormatMode==='ERA_AUTO' &&
    (desiredSize==='AUTO' || desiredSize===curated?.teamCount) && !chosenField && !hostVote &&
    validPreferred.every(id=>curated?.hostIds.includes(id)) && finalsFormatOverride==='ERA_DEFAULT' &&
    curated?.zones.some(z=>z.zoneStageType==='REGIONAL_PATH');
  const afconSeason = type==='AFCON' && year===2027 && awarded.length===3 &&
    drawMode==='SEEDED_POTS' && qualificationFormatMode==='ERA_AUTO' &&
    (desiredSize==='AUTO' || desiredSize===24) && !chosenField;
  if (afconSeason || regionalSeason || drawMode === 'TIMELINE' || drawMode === 'HISTORICAL_DRAW' || drawMode === 'HISTORICAL_POTS') {
    let qSpec = curated;

    if (drawMode === 'TIMELINE') {
      const vote = hostVote ?? (validPreferred.length ? undefined : eligibleBidWinner());
      hostVote = vote ?? undefined;
      const host = validPreferred[0] ?? vote?.winnerId;
      if (!host) return null;
      const holder = completedTournaments.filter(t=>t.type==='WORLD_CUP' && t.year<year && t.championId)
        .sort((a,b)=>b.year-a.year)[0]?.championId;
      const automatic = year>=1938 && holder && holder!==host && eligibleSet.has(holder) ? [holder] : [];
      const pools = new Map<string,string[]>();
      for (const n of eligible) {
        if (n.id===host || automatic.includes(n.id)) continue;
        const region = year>=1950 && ['england','scotland','wales','n_ireland'].includes(n.id)
          ? 'British Home Championship' : getEffectiveConfederation(n,year);
        const ids = pools.get(region) ?? [];
        ids.push(n.id);
        pools.set(region,ids);
      }
      const entries = [...pools].map(([name,ids])=>({name,ids,slots:1}));
      const size = Math.min(16,eligible.length);
      for (let filled=1+automatic.length+entries.length;filled<size;filled++) {
        const next = entries.filter(e=>e.slots<e.ids.length).sort((a,b)=>b.ids.length/(1+b.slots)-a.ids.length/(1+a.slots))[0];
        next.slots++;
      }
      const zones = entries.flatMap(({name,ids,slots})=>{
        if (ids.length===slots) { automatic.push(...ids); return []; }
        const home = name==='British Home Championship';
        const groups = Array.from({length:home?1:slots},(_,i)=>({name:home?name:name+' '+(i+1),nationIds:home?ids:ids.filter((_,j)=>j%slots===i),directSlots:home?slots:1}));
        return [{playoffBerths:0, formatLabel:'Regional round robin', roundLabel:name,
          zoneStageType:'STANDARD' as const, isKnockoutTies:false, currentRound:1, totalRounds:1, id:'timeline_'+name,key:name,name,groups,directSlots:slots,isDoubleLeg:year>=1938 && !home && groups.every(g=>g.nationIds.length<=4)}];
      });
      qSpec = {mode:'QUALIFYING',competition:'WORLD_CUP',playoffSlots:0,year,teamCount:size,hostIds:[host],autoQualifiedIds:automatic,zones,label:year+' regional qualifying',description:'Regional qualifying groups. Each group lists its direct places.'};
    }
    if (qSpec) {
      const belfast = type === 'EUROS' && year === 2028;
      if (belfast) {
        const slots = new Map<string,string>();
        const archive = completedTournaments.find(t => t.type === 'NATIONS_LEAGUE' && t.year === 2027);
        for (const [i,[home,away]] of EURO_2028_QUARTERS.entries()) {
          const recorded = archive?.knockoutMatches.filter(m => m.stage === 'QF' && m.played &&
            [m.homeId,m.awayId].includes(home) && [m.homeId,m.awayId].includes(away)).slice(-1)[0];
          let winner = recorded?.tieWinnerId ?? recorded?.winnerId;
          if (!winner) {
            const legs = buildRoundRobinMatches([home,away], 'euro28_qf_'+i, 'QUAL', 'Quarter-final', 'Nations League', true);
            const settings: SimSettings = {chaosLevel:20,hostAdvantage:48,goalRateMultiplier:1,worldCupSize:32,autoJoinByFifaYear:true,historicalDrift};
            const first = simulateMatch(legs[0],nations,[],2027,settings,false,'NATIONS_LEAGUE').updatedMatch;
            winner = simulateMatch(legs[1],nations,[],2027,settings,true,'NATIONS_LEAGUE',undefined,undefined,{first}).updatedMatch.tieWinnerId;
          }
          if (!winner) return null;
          slots.set('win'+i,winner);
          slots.set('lose'+i,winner === home ? away : home);
        }
        qSpec = {...qSpec,zones:qSpec.zones.map(z => ({...z,groups:z.groups.map(g => ({
          ...g,nationIds:g.nationIds.map(id => slots.get(id) ?? id),
        }))}))};
      }
      const specHosts = [
        ...new Set(
          qSpec.hostIds
            .map((id) => resolveHistoricalId(id, nations))
            .filter((id): id is string => Boolean(id && nations[id]))
        ),
      ];
      const hostIds =
        !belfast && !(type==='AFCON' && year===2027) && drawMode !== 'TIMELINE' && !(type === 'WORLD_CUP' && year <= 1934) && validPreferred.length > 0
          ? validPreferred
          : specHosts.length > 0
            ? specHosts
            : (eligibleBidWinner()?.winnerIds ?? []);
      if (!hostIds.length) return null;
      const hostId = hostIds[0];

      // A replacement EURO host inherits the automatic seat. Put the displaced
      // host in its qualifying slot, including the pot used when redrawing.
      const replacements = new Map<string,string>();
      if (type==='EUROS' && year>=1980 && year!==2020 && validPreferred.length) {
        if(hostIds.length!==specHosts.length) return null;
        const displaced=specHosts.filter(id=>!hostIds.includes(id));
        hostIds.filter(id=>!specHosts.includes(id)).forEach((id,i)=>replacements.set(id,displaced[i]));
      }
      const slotId=(id:string)=>{
        const resolved=resolveHistoricalId(id,nations);
        return resolved && (replacements.get(resolved)??resolved);
      };

      const autoQualifiedIds = [
        ...new Set(
          (qSpec.autoQualifiedIds ?? [])
            .map((id) => slotId(id))
            .filter((id): id is string => Boolean(id && nations[id] && !hostIds.includes(id)))
        ),
      ];

      const homeChampionshipIds: string[] = [];
      const priorHome = completedTournaments.filter(t => t.type === 'BRITISH_HOME' && t.status === 'FINISHED' &&
        (t.year === year || t.year === year-1)).sort((a,b)=>b.year-a.year)[0];
      const zonesToPlay = qSpec.zones.filter(z => {
        if (z.name !== 'British Home Championship' || !priorHome?.groups[0]) return true;
        const group = priorHome.groups[0];
        const allowed = z.groups[0].nationIds;
        const finishers = computeGroupStandings(group,nations,priorHome.year,'BRITISH_HOME')
          .map(r => r.nationId === 'ireland_united' ? 'n_ireland' : r.nationId).filter(id => allowed.includes(id));
        if (finishers.length < z.directSlots || !group.matches.every(m=>m.played)) return true;
        homeChampionshipIds.push(...finishers.slice(0,z.directSlots));
        autoQualifiedIds.push(...homeChampionshipIds);
        return false;
      });
      const curatedZones: QualificationZone[] = zonesToPlay.map((z) => {
        const groups: TournamentGroup[] = z.groups.map((grp, idx) => {
          const ids = [
            ...new Set(
              grp.nationIds
                .map((id) => slotId(id))
                .filter((id): id is string =>
                  Boolean(
                    id &&
                      nations[id] &&
                      (ignoreHistoricalBans || !nations[id].bannedUntilYear || nations[id].bannedUntilYear! <= year)
                  )
                )
            ),
          ];
          return {
            suspendedIds: grp.nationIds.map(id=>slotId(id)).filter((id): id is string =>
              Boolean(id && !ids.includes(id) && (nations[id]?.bannedUntilYear ?? 0)>year)),
            name: grp.name,
            nationIds: ids,
            matches: grp.fixtures && ids.length === grp.nationIds.length
              ? grp.fixtures.map(([home, away], i) => ({
                id: `hq_${z.key}_${idx}_${i}`, stage: 'QUAL' as const, groupName: grp.name,
                zoneName: z.name, matchday: i + 1, homeId: ids[home], awayId: ids[away],
                homeScore: null, awayScore: null, played: false,
              })) : buildRoundRobinMatches(
              ids,
              `hq_${z.key.toLowerCase()}_${idx}`,
              'QUAL',
              grp.name,
              z.name,
              z.isDoubleLeg
            ),
            directSlots: grp.directSlots,
            playoffSlots: grp.playoffSlots,
            interconfedPlayoffSlots: grp.interconfedPlayoffSlots,
            ruleHint: grp.ruleHint,
          };
        });
        const byes = [
          ...new Set(
            (z.byeTeamIds ?? [])
              .map((id) => slotId(id))
              .filter((id): id is string => Boolean(id && nations[id]))
          ),
        ];
        const lockedPo = [
          ...new Set(
            (z.lockedPlayoffIds ?? [])
              .map((id) => slotId(id))
              .filter((id): id is string => Boolean(id && nations[id]))
          ),
        ];
        return {
          id: z.id,
          name: z.name,
          confederation: z.confederation,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: z.formatLabel,
          isDoubleLeg: z.isDoubleLeg,
          isKnockoutTies: z.isKnockoutTies,
          zoneStageType: z.zoneStageType,
          currentRound: z.currentRound,
          totalRounds: z.totalRounds,
          roundLabel: z.roundLabel,
          byeTeamIds: byes,
          lockedQualifiedIds: [],
          lockedPlayoffIds: lockedPo,
          completedRounds: [],
          groups,
          drawPots: z.pots ? namedPots(replacements.size?z.pots.map(p=>p.map(id=>slotId(id)??id)):z.pots,z.drawRanks,z.rankDate,z.potLabels) : undefined,
          qualifiedIds: [],
          drawMethodLabel: drawMode === 'TIMELINE' ? 'Regional qualifying draw' : 'Official Historical Draw',
        };
      });

      let allZones = drawMode === 'HISTORICAL_POTS'
        ? curatedZones.map(zone => zone.drawPots?.length
          ? redrawQualificationZone(zone, nations, year, type, completedTournaments, linkedUNL, true).updatedZone
          : zone)
        : curatedZones;
      if (drawMode === 'HISTORICAL_POTS') {
        allZones = allZones.map(z=>{
          if(z.zoneStageType==='CONCACAF_HEX') return freshHexOpening(z,year);
          return z.zoneStageType==='REGIONAL_PATH' && !z.drawPots?.length ? freshRegionalOpening(z,year) : z;
        });
      }
      if (regionalSeason) {
        allZones=allZones.map(z=>freshRegionalOpening(z,year));
      }
      if (afconSeason) {
        allZones=allZones.map(z=>redrawQualificationZone(z,nations,year,type).updatedZone);
      } else if (type==='AFCON' && year===2027 && drawMode==='HISTORICAL_DRAW' && awarded.length) {
        allZones=allZones.map(z=>({...z,historicalDraws:{2:true}}));
      }
      if (qSpec.supplementRemainingZones) {
        const eraPlan = buildEraQualificationPlan(
          year,
          type,
          eligible,
          [...hostIds, ...autoQualifiedIds],
          qSpec.teamCount,
          'ERA_AUTO'
        );
        if (eraPlan) {
          const curatedKeys = new Set(curatedZones.map((cz) => cz.id));
          const extra = eraPlan.zones.filter((ez) => !curatedKeys.has(ez.id));
          allZones = [...allZones, ...extra];
        }
      }

      return {
        id: `${type}_${year}_${simulationId()}`,
        year,
        type,
        name: `${year} ${COMPETITION_META[type].label}`,
        hostId,
        hostIds,
        autoQualifiedIds, homeChampionshipIds,
        hostVote,
        drawMode,
        rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
        teamCount: qSpec.teamCount,
        participantIds: belfast || type === 'WORLD_CUP' && year === 1934 && drawMode !== 'TIMELINE' ? [] : [...new Set([...hostIds, ...autoQualifiedIds])],
        hasQualifications: true,
        qualificationFormatName: qSpec.label,
        qualificationFormatDesc: qSpec.description,
        qualificationZones: allZones,
        linkedNationsLeague: linkedUNL,
        strengthSnapshot,
        playoffMatches: [],
        playoffSlots: qSpec.playoffSlots,
        playoffPhase: qSpec.playoffSlots > 0 ? 'PENDING' : 'NONE',
        groups: [],
        knockoutMatches: [],
        status: 'QUALIFYING',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        headline: '',
        highlights: [],
        totalGoals: 0,
      };
    }

    const fSpec: HistoricalFinalsSpec | null = type==='NATIONS_LEAGUE'&&previousLeague ? null :
      !withQualifications || !competitionSupportsQualifiersInYear(type, year, drawMode)
        ? second?secondCopa59:getHistoricalFinalsDraw(type, year)
        : null;

    if (fSpec && (drawMode !== 'HISTORICAL_POTS' || fSpec.pots?.length)) {
      const specHosts = [
        ...new Set(
          fSpec.hostIds
            .map((id) => resolveHistoricalId(id, nations))
            .filter((id): id is string => Boolean(id && nations[id]))
        ),
      ];
      const hostIds =
        drawMode !== 'TIMELINE' && !(type === 'WORLD_CUP' && year <= 1934) && validPreferred.length > 0
          ? validPreferred
          : specHosts.length > 0
            ? specHosts
            : (eligibleBidWinner()?.winnerIds ?? []);
      if (!hostIds.length) return null;
      const hostId = hostIds[0];

      const inferredFmt = getHistoricalFinalsFormat(type, year, fSpec.teamCount);
      const finalsFormat = fSpec.finalsFormat ?? inferredFmt.finalsFormat;
      const procedureNote =
        fSpec.procedureNote ??
        (type === 'NATIONS_LEAGUE'
          ? year >= 2025
            ? '2024–25+ Format: All 4 Leagues (A–D) home & away; League A Top 2 enter Quarter-Finals -> Finals; Promotion/Relegation + Euro/WC Play-Off pathway.'
            : '2018–23 Format: All 4 Leagues (A–D) home & away; 4 League A group winners enter Finals (SF -> Final); Promotion/Relegation + Euro/WC Play-Off pathway.'
          : inferredFmt.procedureNote);

      if (finalsFormat === 'STRAIGHT_KNOCKOUT' && fSpec.initialKnockoutPairs?.length) {
        const pairs = type === 'WORLD_CUP' && year === 1938 && !austriaWithdraws
          ? fSpec.initialKnockoutPairs.map(p => ({...p, walkoverWinner: undefined}))
          : fSpec.initialKnockoutPairs;
        const koInit = buildStraightKnockoutFromPairs(pairs, nations);
        return {
          id: `${type}_${year}_${simulationId()}`,
          year,
          type,
          name: `${year} ${COMPETITION_META[type].label}`,
          hostId,
          hostIds,
          hostVote,
          drawMode: 'HISTORICAL_DRAW',
          finalsFormat,
          procedureNote,
          rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
          finalsDrawMethodLabel: 'Official Historical Knockout Bracket',
          teamCount: koInit.participantIds.length,
          participantIds: koInit.participantIds,
          hasQualifications: false,
          groups: [],
          knockoutMatches: koInit.knockoutMatches,
          status: 'KNOCKOUT',
          championId: null,
          runnerUpId: null,
          thirdPlaceId: null,
          headline: '',
          highlights: [],
          totalGoals: 0,
        };
      }

      const participantIds: string[] = [];
      const replacementNotes: string[] = [];
      const allCuratedRawIds = new Set(
        fSpec.groups
          .flatMap((g) => g.nationIds)
          .map((id) => resolveHistoricalId(id, nations))
          .filter((id): id is string => Boolean(id))
      );
      const groups: TournamentGroup[] = fSpec.groups.map((grp, idx) => {
        const rawIds = grp.nationIds
          .map((id) => resolveHistoricalId(id, nations))
          .filter((id): id is string => Boolean(id && nations[id]))
          .map((id) => {
            const nat = nations[id];
            const isBanned = !ignoreHistoricalBans && Boolean(nat?.bannedUntilYear && nat.bannedUntilYear > year);
            if (!isBanned || (type === 'WORLD_CUP' && year === 1930)) return id;
            // Historical walkover replacement (e.g. Denmark replacing banned Yugoslavia at Euro 1992)
            let repId: string | undefined;
            if (type === 'EUROS' && year === 1992 && (id === 'yugoslavia' || id === 'serbia_montenegro') && nations['denmark']?.active && !allCuratedRawIds.has('denmark')) {
              repId = 'denmark';
            } else {
              const targetConf = getEffectiveConfederation(nat, year);
              const candidate = eligible.find(
                (e) =>
                  e.id !== id &&
                  !allCuratedRawIds.has(e.id) &&
                  !participantIds.includes(e.id) &&
                  (!COMPETITION_META[type].confederation ? getEffectiveConfederation(e, year) === targetConf : true)
              );
              repId = candidate?.id;
            }
            if (repId && nations[repId]) {
              allCuratedRawIds.add(repId);
              replacementNotes.push(
                `${nations[repId].name} replace banned ${nat.name} in ${year} ${COMPETITION_META[type].shortLabel}.`
              );
              return repId;
            }
            return id;
          });
        const ids = [...new Set(rawIds)];
        ids.forEach((id) => {
          if (!participantIds.includes(id)) participantIds.push(id);
        });
        return {
          name: grp.name,
          nationIds: ids,
          leagueTier: grp.leagueTier,
          matches: buildRoundRobinMatches(
            ids,
            `hgrp_${idx}`,
            'GROUP',
            grp.name,
            undefined,
            type === 'NATIONS_LEAGUE'
          ),
        };
      });

      const inferredSpecGuests: string[] = [];
      if (type === 'GOLD_CUP' || type === 'COPA_AMERICA') {
        const expectedConf = type === 'GOLD_CUP' ? 'CONCACAF' : 'CONMEBOL';
        for (const id of participantIds) {
          if (nations[id] && getEffectiveConfederation(nations[id], year) !== expectedConf) {
            inferredSpecGuests.push(id);
          }
        }
      }

      const historicalDrawPots: DrawPot[] | undefined =
        fSpec.pots && fSpec.pots.length > 0
          ? fSpec.pots.map((potIds, pIdx) => ({
              potNumber: pIdx + 1,
              label: pIdx === 0 ? 'Pot 1 (Hosts + Seeds)' : `Pot ${pIdx + 1}`,
              nationIds: potIds
                .map((id) => resolveHistoricalId(id, nations))
                .filter((id): id is string => Boolean(id && nations[id])),
            }))
          : undefined;

      const historicalTournament: Tournament = {
        id: `${type}_${year}_${simulationId()}`,
        year,
        type,
        name: `${year} ${COMPETITION_META[type].label}`,
        hostId,
        hostIds,
        guestIds: inferredSpecGuests.length > 0 ? inferredSpecGuests : undefined,
        hostVote,
        drawMode,
        finalsFormat,
        procedureNote,
        rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
        finalsDrawPots: historicalDrawPots,
        finalsDrawMethodLabel: 'Official Historical Finals Draw',
        teamCount: participantIds.length,
        participantIds,
        hasQualifications: false,
        groups,
        knockoutMatches: [],
        status: 'GROUPS',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        headline: replacementNotes[0] ?? '',
        highlights: replacementNotes,
        totalGoals: 0,
      };
      return drawMode === 'HISTORICAL_POTS'
        ? redrawFinalsGroups(historicalTournament, nations, completedTournaments).updatedTournament
        : {...historicalTournament, groups:groups.map(g => ({...g,matches:g.matches.map(m => recordedFixture(historicalTournament,m))}))};
    }
  }

  const effectiveDesired: TournamentSize | 'AUTO' =
    drawMode === 'HISTORICAL_DRAW' || drawMode === 'HISTORICAL_POTS' ? 'AUTO' : desiredSize;
  const teamCount = drawMode === 'INVITATIONS'
    ? Math.min(eligible.length, year < 1930 ? chosenField ?? invitationLimit(year) : invitationLimit(year))
    : chosenField ? Math.min(chosenField, eligible.length) : resolveTournamentSize(type, eligible.length, effectiveDesired, year);

  let resolvedVote = hostVote;
  let hostIds = [...new Set(validPreferred)].slice(0,teamCount);
  if(!hostIds.length && hostVote) hostIds=[...(hostVote.winnerIds??[hostVote.winnerId])];
  let invitationHostMode:Tournament['invitationHostMode'];
  if(drawMode==='INVITATIONS'){
    const voted=hostVote?.year===year&&hostVote.competition===type?
      (hostVote.winnerIds??[hostVote.winnerId]).filter(id=>eligibleSet.has(id)):[];
    if(!hostIds.length&&voted.length) hostIds=[...new Set(voted)].slice(0,teamCount);
    if(hostIds.length){
      invitationHostMode=voted.join()===hostIds.join()?'VOTE':'SELECTED';
    }else{
      const previous=completedTournaments.filter(t=>t.type===type&&t.year<year).sort((a,b)=>b.year-a.year)[0];
      const hosts = eligible.filter(n => qualified([n.id]));
      if (!hosts.length) return null;
      hostIds=[drawInvitationHost(hosts,previous?getTournamentHostIds(previous):[])];
      invitationHostMode='DRAW';
    }
    if(invitationHostMode!=='VOTE') resolvedVote=undefined;
  }
  if (
    hostIds.length === 0 &&
    (drawMode === 'HISTORICAL_DRAW' ||
      drawMode === 'HISTORICAL_POTS' ||
      (type === 'WORLD_CUP' && (year === 2030 || year === 2034)))
  ) {
    const exactHistHosts = getHistoricalHostIds(type, year, nations).filter((id) =>
      eligibleSet.has(id)
    );
    if (qualified(exactHistHosts)) hostIds = exactHistHosts;
  }
  if (hostIds.length === 0) {
    const autoVote = hostVote ?? eligibleBidWinner();
    const voteHosts = (autoVote?.winnerIds ?? (autoVote ? [autoVote.winnerId] : [])).filter((id) =>
      eligibleSet.has(id)
    );
    if (voteHosts.length > 0 && autoVote) {
      hostIds = voteHosts;
      resolvedVote = autoVote;
    } else {
      return null;
    }
  }
  const hostId = hostIds[0];

  const findLatestSimulatedChamp = (
    compType: CompetitionType,
    allowRunnerUpFallback = false
  ): Nation | undefined => {
    const latest = [...completedTournaments]
      .filter((x) => x.type === compType && x.year <= year && x.status === 'FINISHED')
      .sort((a, b) => b.year - a.year)[0];
    if (!latest) return undefined;
    const candidates = allowRunnerUpFallback
      ? [latest.championId, latest.runnerUpId]
      : [latest.championId];
    for (const rawId of candidates) {
      if (!rawId) continue;
      const resolved = eligibleSet.has(rawId) ? rawId : resolveHistoricalId(rawId, nations);
      if (resolved && eligibleSet.has(resolved)) {
        return eligible.find((n) => n.id === resolved) ?? nations[resolved];
      }
    }
    return undefined;
  };

  if (type === 'FINALISSIMA') {
    const simEuroChamp = findLatestSimulatedChamp('EUROS');
    const simCopaChamp = findLatestSimulatedChamp('COPA_AMERICA');
    const uefaTop =
      simEuroChamp ??
      eligible.find((n) => getEffectiveConfederation(n, year) === 'UEFA') ??
      eligible[0];
    const conmebolTop =
      (simCopaChamp && simCopaChamp.id !== uefaTop.id ? simCopaChamp : undefined) ??
      eligible.find(
        (n) => getEffectiveConfederation(n, year) === 'CONMEBOL' && n.id !== uefaTop.id
      ) ??
      eligible.find((n) => n.id !== uefaTop.id)!;
    return {
      id: `${type}_${year}_${simulationId()}`,
      year,
      type,
      name: `${year} ${COMPETITION_META[type].label}`,
      hostId,
      hostIds,
      hostVote: resolvedVote,
      drawMode,
      rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
      teamCount: 2,
      participantIds: [uefaTop.id, conmebolTop.id],
      groups: [],
      knockoutMatches: [
        {
          id: 'FINAL_0',
          stage: 'FINAL',
          slotIndex: 0,
          homeId: uefaTop.id,
          awayId: conmebolTop.id,
          homeScore: null,
          awayScore: null,
          played: false,
        },
      ],
      status: 'KNOCKOUT',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      headline: '',
      highlights: [],
      totalGoals: 0,
    };
  }

  const canQualify =
    withQualifications &&
    competitionSupportsQualifiersInYear(type, year, drawMode) &&
    eligible.length > teamCount;

  if (canQualify) {
    const effectiveMode: QualificationFormatMode =
      drawMode === 'HISTORICAL_DRAW' || drawMode === 'HISTORICAL_POTS'
        ? 'ERA_AUTO'
        : qualificationFormatMode;
    const autoGuests =
      type === 'GOLD_CUP' || type === 'COPA_AMERICA'
        ? cleanGuestIds.filter((gid) => !hostIds.includes(gid))
        : [];
    // 2030 World Cup centenary opening-match hosts (Argentina, Uruguay, Paraguay) auto-qualify
    const centenary2030AutoIds =
      type === 'WORLD_CUP' &&
      year === 2030 &&
      hostIds.includes('spain') &&
      hostIds.includes('portugal') &&
      hostIds.includes('morocco')
        ? ['argentina', 'uruguay', 'paraguay'].filter(
            (id) => eligibleSet.has(id) && !hostIds.includes(id)
          )
        : [];
    const autoQualified = [...new Set([...autoGuests, ...centenary2030AutoIds])];
    // The plan excludes guaranteed entrants itself. It still needs their
    // associations to debit the correct confederations (notably in 2030).
    const plan = buildEraQualificationPlan(
      year,
      type,
      eligible,
      [...hostIds, ...autoQualified],
      teamCount,
      effectiveMode,
      nations,
      completedTournaments,
      linkedUNL
    );
    if (plan && plan.zones.length > 0) {
      return {
        id: `${type}_${year}_${simulationId()}`,
        year,
        type,
        name: `${year} ${COMPETITION_META[type].label}`,
        hostId,
        hostIds,
        autoQualifiedIds: autoQualified.length > 0 ? autoQualified : undefined,
        guestIds: autoGuests.length > 0 ? autoGuests : undefined,
        hostVote: resolvedVote,
        drawMode,
        rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
        teamCount,
        participantIds: [...new Set([...hostIds, ...centenary2030AutoIds])],
        hasQualifications: true,
        qualificationFormatName:
          drawMode === 'HISTORICAL_DRAW'
            ? `Historical ${year} ${COMPETITION_META[type].shortLabel} Format — ${plan.formatName}`
            : plan.formatName,
        qualificationFormatDesc: plan.formatDesc,
        qualificationZones: plan.zones,
        linkedNationsLeague: linkedUNL,
        strengthSnapshot,
        playoffMatches: [],
        playoffSlots: plan.playoffSlots,
        playoffPhase: plan.playoffSlots > 0 ? 'PENDING' : 'NONE',
        finalsFormat: pinnedFormat ?? (
          finalsFormatOverride !== 'ERA_DEFAULT'
            ? finalsFormatOverride === 'SECOND_GROUP_STAGE'
              ? teamCount >= 24
                ? 'SECOND_GROUP_STAGE_4X3'
                : 'SECOND_GROUP_STAGE_2X4'
              : finalsFormatOverride
            : undefined),
        groups: [],
        knockoutMatches: [],
        status: 'QUALIFYING',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        headline: '',
        highlights: [],
        totalGoals: 0,
      };
    }
  }

  const invitationRanking: NonNullable<Tournament['invitationRanking']> = [];
  let participants: Nation[] = [];
  let historicalFixedPots: Nation[][] | undefined;
  if (type === 'NATIONS_LEAGUE') {
    participants = eligible;
  } else if (type === 'CONFED_CUP') {
    const picked = new Set<string>(hostIds);
    const tryAdd = (nat: Nation | undefined) => {
      if (nat && !picked.has(nat.id) && picked.size < teamCount) {
        picked.add(nat.id);
        return true;
      }
      return false;
    };

    // 1. World Cup champion (or runner-up if WC champion is already host)
    const simWcChamp = findLatestSimulatedChamp('WORLD_CUP', false);
    if (!tryAdd(simWcChamp)) {
      const simWcRunner = findLatestSimulatedChamp('WORLD_CUP', true);
      tryAdd(simWcRunner);
    }

    // 2. Latest simulated continental champions (with runner-up fallback if already qualified)
    const continentalOrder: CompetitionType[] = [
      'EUROS',
      'COPA_AMERICA',
      'AFCON',
      'ASIAN_CUP',
      'GOLD_CUP',
      'OFC_CUP',
    ];
    for (const cComp of continentalOrder) {
      if (picked.size >= teamCount) break;
      const latestComp = [...completedTournaments]
        .filter((x) => x.type === cComp && x.year <= year && x.status === 'FINISHED')
        .sort((a, b) => b.year - a.year)[0];
      if (latestComp) {
        const candIds = [latestComp.championId, latestComp.runnerUpId].filter(
          (id): id is string => Boolean(id)
        );
        for (const rawId of candIds) {
          const resolved = eligibleSet.has(rawId) ? rawId : resolveHistoricalId(rawId, nations);
          if (resolved && eligibleSet.has(resolved) && !picked.has(resolved)) {
            picked.add(resolved);
            break;
          }
        }
      }
    }

    // 3. Fill any remaining confederation slots (if a continental cup wasn't simulated yet)
    const confs: Confederation[] = ['UEFA', 'CONMEBOL', 'CAF', 'AFC', 'CONCACAF', 'OFC'];
    for (const c of confs) {
      if (picked.size >= teamCount) break;
      const alreadyHasConf = [...picked].some(
        (id) => nations[id] && getEffectiveConfederation(nations[id], year) === c
      );
      if (alreadyHasConf) continue;
      const top = eligible.find(
        (n) => getEffectiveConfederation(n, year) === c && !picked.has(n.id)
      );
      tryAdd(top);
    }
    for (const n of eligible) {
      if (picked.size >= teamCount) break;
      picked.add(n.id);
    }
    participants = [...picked].map((id) => nations[id]);
  } else {
    // Historical Pots mode: use the exact historical finals participants & redraw fresh groups from their pots
    const histFinalsSpec =
      drawMode === 'HISTORICAL_POTS' ? getHistoricalFinalsDraw(type, year) : null;
    if (histFinalsSpec && histFinalsSpec.groups.length > 0) {
      const histIds = [
        ...new Set(
          histFinalsSpec.groups
            .flatMap((g) => g.nationIds)
            .map((id) => resolveHistoricalId(id, nations))
            .filter((id): id is string => Boolean(id && nations[id]))
        ),
      ];
      participants = histIds.map((id) => nations[id]).filter(Boolean);
      if (histFinalsSpec.pots && histFinalsSpec.pots.length > 0) {
        historicalFixedPots = histFinalsSpec.pots
          .map((potIds) =>
            potIds
              .map((id) => resolveHistoricalId(id, nations))
              .filter((id): id is string => Boolean(id && nations[id]))
              .map((id) => nations[id])
          )
          .filter((pot) => pot.length > 0);
      }
    } else if (type === 'WORLD_CUP' && year <= 1930 && drawMode !== 'HISTORICAL_DRAW') {
      participants = selectEarlyInvitedParticipants(eligible, hostIds, teamCount, nations, year, invitationRanking);
    } else {
      const guaranteedIds = [...new Set([...hostIds, ...cleanGuestIds])];
      const guaranteedSet = new Set(guaranteedIds);
      const eligibleById = new Map(eligible.map((n) => [n.id, n]));
      const guaranteedNations = guaranteedIds.map((id) => eligibleById.get(id) ?? nations[id]).filter(Boolean);
      const others = eligible.filter((n) => !guaranteedSet.has(n.id));
      const scored = others
        .map((n) => ({
          nation: n,
          qualScore: n.elo + (simulationRandom() * 2 - 1) * 140,
        }))
        .sort((a, b) => b.qualScore - a.qualScore);
      const neededOthers = Math.max(0, teamCount - guaranteedNations.length);
      participants = [...guaranteedNations, ...scored.slice(0, neededOthers).map((s) => s.nation)];
    }
  }

  const baseHistFmt = getHistoricalFinalsFormat(type, year, participants.length);
  const histFmt = pinnedFormat ? { finalsFormat: pinnedFormat, procedureNote: undefined } :
    finalsFormatOverride !== 'ERA_DEFAULT' && type !== 'NATIONS_LEAGUE'
      ? finalsFormatOverride === 'SWISS_LEAGUE'
        ? {
            finalsFormat: 'SWISS_LEAGUE' as FinalsFormatType,
            procedureNote: `Fixed league phase Format: ${participants.length} nations in a single seeded League Phase table -> Top ${leagueCutoff(participants.length)} advance to Knockouts.`,
          }
        : finalsFormatOverride === 'STRAIGHT_KNOCKOUT'
          ? {
              finalsFormat: 'STRAIGHT_KNOCKOUT' as FinalsFormatType,
              procedureNote: `Knockout Cup Format: ${participants.length}-team straight elimination bracket.`,
            }
          : finalsFormatOverride === 'SECOND_GROUP_STAGE' && participants.length >= 16
            ? {
                finalsFormat: (participants.length >= 24
                  ? 'SECOND_GROUP_STAGE_4X3'
                  : 'SECOND_GROUP_STAGE_2X4') as FinalsFormatType,
                procedureNote: `Double Group Stage Format: First-Round groups -> Second Group Stage -> Knockouts.`,
              }
            : baseHistFmt
      : baseHistFmt;
  if (histFmt.finalsFormat === 'STRAIGHT_KNOCKOUT') {
    const ko = buildStraightKnockoutFromParticipants(participants);
    return {
      id: `${type}_${year}_${simulationId()}`,
      year,
      type,
      name: `${year} ${COMPETITION_META[type].label}`,
      hostId,
      hostIds,
      guestIds: cleanGuestIds.length > 0 ? cleanGuestIds : undefined,
      hostVote: resolvedVote,
      drawMode,
      finalsFormat: histFmt.finalsFormat,
      procedureNote: histFmt.procedureNote,
      rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
      finalsDrawMethodLabel: 'Era Straight Knockout Bracket',
      teamCount: participants.length,
      participantIds: participants.map((p) => p.id),
      hasQualifications: false,
      groups: [],
      knockoutMatches: ko,
      status: 'KNOCKOUT',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      headline: '',
      highlights: [],
      totalGoals: 0,
    };
  }

  const drawn =
    type === 'NATIONS_LEAGUE'
      ? buildNationsLeagueGroups(participants, leagueFormatYear, previousLeague)
      : histFmt.finalsFormat === 'SWISS_LEAGUE'
        ? buildSwissLeagueFromParticipants(participants, hostIds, year)
        : buildFinalsGroupsFromParticipants(
            participants,
            hostIds,
            type,
            year,
            completedTournaments,
            undefined,
            linkedUNL,
            nations,
            historicalFixedPots
          );
  const effectiveProcedureNote =
    type === 'NATIONS_LEAGUE'
      ? leagueFormatYear>=2029 && participants.length===54 ? 'Three leagues of 18 · Six matches per team · League A top two and best two thirds to quarter-finals'
      : leagueFormatYear >= 2025
        ? '2024–25+ Format: All 4 Leagues (A–D) home & away; League A Top 2 enter Quarter-Finals -> Finals; Promotion/Relegation + Euro/WC Play-Off pathway.'
        : '2018–23 Format: All 4 Leagues (A–D) home & away; 4 League A group winners enter Finals (SF -> Final); Promotion/Relegation + Euro/WC Play-Off pathway.'
      : histFmt.procedureNote;

    return {
      id: `${type}_${year}_${simulationId()}`,
      year,
      type,
      name: `${year} ${COMPETITION_META[type].label}`,
      hostId,
      hostIds,
      guestIds: cleanGuestIds.length > 0 ? cleanGuestIds : undefined,
      hostVote: resolvedVote,
      drawMode: type==='NATIONS_LEAGUE'&&previousLeague?'SEEDED_POTS':drawMode,
      finalsFormat: histFmt.finalsFormat,
      procedureNote: effectiveProcedureNote,
      rulesetSummary: getEraCompetitionRules(type, year).summaryLabel,
      invitationHostMode,
      invitationRanking: invitationRanking.length ? invitationRanking : undefined,
      finalsDrawPots: drawn.drawPots,
    finalsDrawMethodLabel: drawn.drawMethodLabel,
    teamCount: participants.length,
    participantIds: participants.map((p) => p.id),
    hasQualifications: false,
    strengthSnapshot,
    groups: drawn.groups,
    knockoutMatches: [],
    status: 'GROUPS',
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
    headline: '',
    highlights: [],
    totalGoals: 0,
  };
}

export type EffectiveQualificationStyle =
  | 'INVITATIONS'
  | 'EARLY_MINI_GROUPS'
  | 'CLASSIC_POSTWAR'
  | 'EXPANSION_ERA'
  | 'MODERN_32_ERA'
  | 'EXPANDED_48_ERA'
  | 'KNOCKOUT_TIES'
  | 'MINI_GROUPS'
  | 'CLASSIC_DOUBLE_RR'
  | 'MODERN_PLAYOFFS';

export function describeQualificationFormat(
  year: number,
  type: CompetitionType,
  eligibleCount: number,
  teamCount: number,
  mode: QualificationFormatMode = 'ERA_AUTO'
): { formatName: string; formatDesc: string; effectiveStyle: EffectiveQualificationStyle } {
  const isGlobal = type === 'WORLD_CUP' || type === 'OLYMPICS';
  if (type === 'WORLD_CUP' && year <= 1930) {
    return {formatName: 'Invitations', formatDesc: 'Direct entry by invitation.', effectiveStyle: 'INVITATIONS'};
  }
  let effectiveStyle: EffectiveQualificationStyle;

  if (mode !== 'ERA_AUTO') {
    effectiveStyle = mode;
  } else if (type === 'EUROS') {
    effectiveStyle =
      year <= 1964 ? 'KNOCKOUT_TIES' : year <= 1992 ? 'CLASSIC_DOUBLE_RR' : 'MODERN_PLAYOFFS';
  } else if (isGlobal) {
    effectiveStyle =
      year <= 1938
        ? 'EARLY_MINI_GROUPS'
        : year <= 1978
          ? 'CLASSIC_POSTWAR'
          : year <= 1994
            ? 'EXPANSION_ERA'
            : year <= 2022
              ? 'MODERN_32_ERA'
              : 'EXPANDED_48_ERA';
  } else {
    effectiveStyle =
      year < 1980 ? 'MINI_GROUPS' : year < 2010 ? 'CLASSIC_DOUBLE_RR' : 'MODERN_PLAYOFFS';
  }

  switch (effectiveStyle) {
    case 'EARLY_MINI_GROUPS':
      return {
        effectiveStyle,
        formatName: 'Interwar Regional Mini-Groups (1904–1938)',
        formatDesc: `2–3 team regional pools (${eligibleCount} eligible for ${teamCount} Finals spots); small Afro-Asian / RoW entrants grouped together; Euro-South American slot weighting.`,
      };
    case 'CLASSIC_POSTWAR':
      return {
        effectiveStyle,
        formatName: 'Classic Post-War Multi-Stage Qualifiers (1939–1978)',
        formatDesc:
          year < 1966
            ? '3–4 team home-and-away groups with combined Afro-Asian zone and Inter-Confederation Playoff decider.'
            : 'UEFA/CONMEBOL home-and-away groups, CAF two-legged knockouts -> Final 3-team group, Asia-Oceania 4 groups -> Final 4, CONCACAF Championship ties + groups.',
      };
    case 'EXPANSION_ERA':
      return {
        effectiveStyle,
        formatName:
          year <= 1988
            ? '1982–1988 Era: Multi-Stage Confederation Paths (24-Team WC)'
            : '1990–1994 Era: Multi-Round Groups & Knockouts (24-Team WC)',
        formatDesc:
          year <= 1988
            ? 'CAF pure two-legged knockout ties, AFC West/East groups -> zone finals, CONMEBOL 3 groups + PO, CONCACAF prelims -> 3x3 -> Final 3, UEFA 6 Top-2 groups.'
            : 'CAF prelims/groups -> final round, AFC 6 groups -> Final 6, CONCACAF groups -> Final 4, UEFA Top-2 groups + IC Playoffs.',
      };
    case 'MODERN_32_ERA':
      return {
        effectiveStyle,
        formatName: 'CONMEBOL Single League & Double-Leg Groups + IC Playoffs (1995–2022)',
        formatDesc:
          'CONMEBOL plays a single home-and-away continental table alongside UEFA/CAF/AFC/CONCACAF double-leg groups and 2-spot Inter-Confederation Playoffs.',
      };
    case 'EXPANDED_48_ERA':
      return {
        effectiveStyle,
        formatName:
          teamCount === 64
            ? 'Predicted 64-Team World Cup Reformation (2030+)'
            : teamCount === 48
              ? year === 2030 ? '2030 World Cup qualification · regional formats provisional' : 'Expanded 48-Team Era + 6-Nation IC Playoff Bracket (2023+)'
              : `Modern ${teamCount}-Team Proportional Qualifiers + IC Playoffs (2023+)`,
        formatDesc:
          teamCount === 64
            ? 'Predicted 64-team allocation (UEFA 20, CAF 12, AFC 12, CONMEBOL 7, CONCACAF 8, OFC 3 = 62 direct) plus a 6-team Inter-Confederation Playoff for the final 2 berths.'
            : teamCount === 48
              ? year === 2030 ? 'FIFA 2030 direct allocations and an eight-team inter-confederation playoff for two places. Confederation formats are provisional until published.' : 'FIFA 2026 confederation allocation (UEFA 16, CAF 9, AFC 8, CONMEBOL 6, CONCACAF 6, OFC 1) plus a 6-team 2-round Inter-Confederation Playoff for the last 2 Finals places.'
              : 'CONMEBOL single league, expanded global confederation slots, and 2-round Inter-Confederation Playoff bracket.',
      };
    case 'KNOCKOUT_TIES':
      return {
        effectiveStyle,
        formatName:
          type === 'EUROS' && mode === 'ERA_AUTO'
            ? 'Early Euro Two-Legged Knockout Ties (1960–1964)'
            : 'Two-Legged Knockout Ties',
        formatDesc:
          'Home-and-away two-legged knockout ties (with away goals tiebreaker) replacing large qualification group tables.',
      };
    case 'MINI_GROUPS':
      return {
        effectiveStyle,
        formatName: 'Early Regional Mini-Groups',
        formatDesc: 'Compact 2–3 team home-and-away regional pools with direct winners advancing.',
      };
    case 'CLASSIC_DOUBLE_RR':
      return {
        effectiveStyle,
        formatName: 'Classic 4-Team Home & Away Groups',
        formatDesc: 'Traditional 4-team double round-robin groups with direct qualification slots.',
      };
    case 'MODERN_PLAYOFFS':
      return {
        effectiveStyle,
        formatName: 'Modern Large Groups + Playoff Path',
        formatDesc:
          '5–6 team home-and-away qualification groups feeding a knockout Playoff Path for final berths.',
      };
  }
}

function drawSeededGroups(
  teams: Nation[],
  zoneId: string,
  zoneName: string,
  targetSize: number,
  doubleLeg: boolean,
  isKnockoutTies: boolean,
  year: number,
  forcedGroupCount?: number,
  groupNamePrefix = 'Group',
  seeding?: SeedingResult
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  if (teams.length === 0) {
    return { groups: [], drawPots: [], drawMethodLabel: seeding?.label ?? describeDrawMethod(year).label };
  }
  if (teams.length === 1) {
    return {
      groups: [
        {
          name: `${zoneName} (Direct Berth)`,
          nationIds: [teams[0].id],
          matches: [],
        },
      ],
      drawPots: [attachPotMeta({ potNumber: 1, label: 'Direct Qualifier', nationIds: [teams[0].id] }, seeding)],
      drawMethodLabel: 'Direct Continental Allocation',
    };
  }

  const drawMethod = describeDrawMethod(year);
  const sorted = [...teams].sort((a, b) =>
    seeding ? (seeding.scores[b.id] ?? b.elo) - (seeding.scores[a.id] ?? a.elo) : b.elo - a.elo
  );

  if (isKnockoutTies) {
    if (teams.length <= 3) {
      const ids = shuffle(sorted).map((t) => t.id);
      const label = ids.length === 2 ? `${zoneName} Tie` : `${zoneName} Pool`;
      return {
        groups: [
          {
            name: label,
            nationIds: ids,
            matches: buildRoundRobinMatches(
              ids,
              `q_${zoneId}_0`,
              'QUAL',
              label,
              zoneName,
              ids.length === 2
            ),
          },
        ],
        drawPots: [attachPotMeta({ potNumber: 1, label: 'Draw Pool', nationIds: ids }, seeding)],
        drawMethodLabel: seeding?.label ?? drawMethod.label,
      };
    }

    const groupCount = Math.max(2, Math.floor(sorted.length / 2));
    const pot1Raw = sorted.slice(0, groupCount);
    const pot2Raw = sorted.slice(groupCount);
    const seeded = shuffle(pot1Raw);
    const unseeded = shuffle(pot2Raw);

    // Avoid FIFA-restricted pairings (e.g. Ukraine/Russia, Spain/Gibraltar, etc.)
    for (let i = 0; i < groupCount; i++) {
      if (!seeded[i] || !unseeded[i]) continue;
      if (areTeamsDrawRestricted(seeded[i].id, unseeded[i].id, year)) {
        for (let j = 0; j < unseeded.length; j++) {
          if (j === i || !unseeded[j]) continue;
          const jSeed = seeded[j];
          if (
            !areTeamsDrawRestricted(seeded[i].id, unseeded[j].id, year) &&
            (!jSeed || !areTeamsDrawRestricted(jSeed.id, unseeded[i].id, year))
          ) {
            [unseeded[i], unseeded[j]] = [unseeded[j], unseeded[i]];
            break;
          }
        }
      }
    }

    const buckets: Nation[][] = Array.from({ length: groupCount }, () => []);
    for (let i = 0; i < groupCount; i++) {
      if (seeded[i] && unseeded[i]) {
        // Draw the order of the two legs randomly (50% seeded hosts 1st leg, 50% unseeded hosts 1st leg)
        const seededHostsFirst = simulationRandom() < 0.5;
        buckets[i] = seededHostsFirst ? [seeded[i], unseeded[i]] : [unseeded[i], seeded[i]];
      } else {
        if (seeded[i]) buckets[i].push(seeded[i]);
        if (unseeded[i]) buckets[i].push(unseeded[i]);
      }
    }
    for (let i = groupCount; i < unseeded.length; i++) {
      const target = (i - groupCount) % groupCount;
      buckets[target].push(unseeded[i]);
    }

    const groups = buckets.map((bucket, idx) => {
      const ids = bucket.map((t) => t.id);
      const gName =
        ids.length === 2
          ? `${groupNamePrefix === 'Tie' ? 'Tie' : 'Tie'} ${idx + 1}`
          : `Pool ${idx + 1}`;
      return {
        name: gName,
        nationIds: ids,
        matches: buildRoundRobinMatches(
          ids,
          `q_${zoneId}_${idx}`,
          'QUAL',
          gName,
          zoneName,
          ids.length === 2 || doubleLeg
        ),
      };
    });

    return {
      groups,
      drawPots: [
        attachPotMeta({ potNumber: 1, label: 'Pot 1 (Seeded)', nationIds: pot1Raw.map((t) => t.id) }, seeding),
        attachPotMeta({ potNumber: 2, label: 'Pot 2 (Unseeded)', nationIds: pot2Raw.map((t) => t.id) }, seeding),
      ],
      drawMethodLabel: seeding
        ? `${seeding.label} · Seeded vs Unseeded (Leg Order Drawn)`
        : 'Seeded vs Unseeded Playoff Pots (Leg Order Drawn)',
    };
  }

  if (
    !forcedGroupCount &&
    (targetSize >= 10 || teams.length <= Math.max(4, targetSize + 1))
  ) {
    const ids = sorted.map((t) => t.id);
    const gName = targetSize >= 10 ? `${zoneName} League` : `${zoneName} Table`;
    return {
      groups: [
        {
          name: gName,
          nationIds: ids,
          matches: buildRoundRobinMatches(
            ids,
            `q_${zoneId}_A`,
            'QUAL',
            gName,
            zoneName,
            doubleLeg && ids.length <= 10
          ),
        },
      ],
      drawPots: [attachPotMeta({ potNumber: 1, label: 'Single Continental League', nationIds: ids }, seeding)],
      drawMethodLabel: 'Single Round-Robin Continental League',
    };
  }

  const groupCount = forcedGroupCount ?? Math.max(2, Math.round(teams.length / targetSize));
  const potCount = Math.ceil(sorted.length / groupCount);
  const rawPots: Nation[][] = [];
  const isEarlySeeds = seeding?.useEarlyCommitteeSeeds ?? drawMethod.style === 'EARLY_SEEDS';

  if (isEarlySeeds && potCount > 1) {
    rawPots.push(sorted.slice(0, groupCount));
    const restPool = shuffle(sorted.slice(groupCount));
    for (let p = 1; p < potCount; p++) {
      rawPots.push(restPool.slice((p - 1) * groupCount, p * groupCount));
    }
  } else {
    for (let p = 0; p < potCount; p++) {
      rawPots.push(sorted.slice(p * groupCount, (p + 1) * groupCount));
    }
  }

  const drawPots: DrawPot[] = [];
  const buckets: Nation[][] = Array.from({ length: groupCount }, () => []);

  rawPots.forEach((potSlice, pIdx) => {
    const label =
      isEarlySeeds
        ? pIdx === 0
          ? 'Pot 1 (Top Seeds)'
          : `Unseeded Row ${pIdx}`
        : `Pot ${pIdx + 1}`;
    drawPots.push(
      attachPotMeta(
        {
          potNumber: pIdx + 1,
          label,
          nationIds: potSlice.map((t) => t.id),
        },
        seeding
      )
    );
    const drawn = shuffle(potSlice);
    if (pIdx > 0) {
      for (let gIdx = 0; gIdx < drawn.length; gIdx++) {
        const cand = drawn[gIdx];
        if (!cand || !buckets[gIdx]) continue;
        const hasClash = buckets[gIdx].some((ex) => areTeamsDrawRestricted(ex.id, cand.id, year));
        if (hasClash) {
          for (let j = 0; j < drawn.length; j++) {
            if (j === gIdx || !drawn[j] || !buckets[j]) continue;
            const curBad =
              (buckets[gIdx].some((ex) => areTeamsDrawRestricted(ex.id, cand.id, year)) ? 1 : 0) +
              (buckets[j].some((ex) => areTeamsDrawRestricted(ex.id, drawn[j].id, year)) ? 1 : 0);
            const swapBad =
              (buckets[gIdx].some((ex) => areTeamsDrawRestricted(ex.id, drawn[j].id, year)) ? 1 : 0) +
              (buckets[j].some((ex) => areTeamsDrawRestricted(ex.id, cand.id, year)) ? 1 : 0);
            if (swapBad < curBad) {
              [drawn[gIdx], drawn[j]] = [drawn[j], drawn[gIdx]];
              break;
            }
          }
        }
      }
    }
    drawn.forEach((team, gIdx) => {
      if (team && buckets[gIdx]) buckets[gIdx].push(team);
    });
  });

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const groups = buckets.map((bucket, idx) => {
    const gName = `${groupNamePrefix} ${letters[idx] ?? idx + 1}`;
    const ids = bucket.map((t) => t.id);
    return {
      name: gName,
      nationIds: ids,
      matches: buildRoundRobinMatches(
        ids,
        `q_${zoneId}_${idx}`,
        'QUAL',
        gName,
        zoneName,
        doubleLeg && ids.length <= 6
      ),
    };
  });

  return {
    groups,
    drawPots,
    drawMethodLabel: seeding ? `${seeding.label} (Pot 1–${potCount})` : drawMethod.label,
  };
}

export function placeRows(
  groups:TournamentGroup[], place:number, nations:Record<string,Nation>, year:number,
  type:CompetitionType, conf?:Confederation, normalize=true
) {
  const tables=groups.map(g=>computeGroupStandings(g,nations,year,type,conf));
  const size=Math.min(...tables.map(rows=>rows.length));
  const rows=tables.flatMap((table,i)=>{
    const target=table[place];
    if(!target) return [];
    const group=groups[i];
    let row=target;
    if(normalize && table.length>size && place<size){
      const ids=table.slice(0,size).map(r=>r.nationId);
      row=computeGroupStandings({...group,officialTable:undefined,nationIds:ids,
        matches:group.matches.filter(m=>ids.includes(m.homeId!) && ids.includes(m.awayId!))},
        nations,year,type,conf).find(r=>r.nationId===target.nationId)??target;
    }
    return [{...row,groupLabel:group.name.replace(/^(Group|Pool)\s+/i,'').trim()||group.name}];
  });
  const mode=groups[0]?.rankingMode?? simulationRules()?.ranking ?? activeTiebreakerOverride;
  const average=mode==='GOAL_AVERAGE'||mode==='ERA_AUTO'&&getEraCompetitionRules(type,year,conf).tiebreaker==='GOAL_AVERAGE';
  if(type==='NATIONS_LEAGUE') return rows.sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||
    (b.awayGoals??0)-(a.awayGoals??0)||b.won-a.won||(b.awayWins??0)-(a.awayWins??0)||comparePlaces(a,b));
  return rows.sort((a,b)=>comparePlaces(a,b,average));
}

export function computeNormalizedPlaceRanking(
  groups:TournamentGroup[], place:number, nations:Record<string,Nation>, year:number,
  type:CompetitionType, conf?:Confederation
) {
  return placeRows(groups,place,nations,year,type,conf).map(r=>r.nationId);
}

function rankStandingsOfGroups(
  groups:TournamentGroup[], nations:Record<string,Nation>, year=2026,
  type:CompetitionType='WORLD_CUP', conf?:Confederation
) {
  const tables=groups.map(g=>computeGroupStandings(g,nations,year,type,conf));
  const mode=groups[0]?.rankingMode?? simulationRules()?.ranking ?? activeTiebreakerOverride;
  const average=mode==='GOAL_AVERAGE'||mode==='ERA_AUTO'&&getEraCompetitionRules(type,year,conf).tiebreaker==='GOAL_AVERAGE';
  return Array.from({length:Math.max(0,...tables.map(t=>t.length))},(_,i)=>
    tables.map(t=>t[i]).filter(Boolean).sort((a,b)=>comparePlaces(a,b,average)).map(r=>r.nationId)).flat();
}

export function afcThirdRoundEntrants(
  groups: TournamentGroup[], nations: Record<string, Nation>, year: number, competition: CompetitionType
): string[] {
  if (year === 2022 && groups.length === 8) {
    const winners=groups.flatMap(g=>computeGroupStandings(g,nations,year,competition,'AFC').slice(0,1).map(r=>r.nationId)).filter(id=>id!=='qatar');
    const runners=computeNormalizedPlaceRanking(groups,1,nations,year,competition,'AFC').filter(id=>id!=='qatar');
    return [...winners,...runners].slice(0,12);
  }
  if (year === 2018 && groups.length === 8) {
    const winners = groups.map(group => computeGroupStandings(group, nations, year, competition, 'AFC')[0].nationId);
    return [...winners, ...computeNormalizedPlaceRanking(groups, 1, nations, year, competition, 'AFC')].slice(0, 12);
  }
  return rankStandingsOfGroups(groups, nations, year, competition, 'AFC').slice(0, 12);
}

export function is1990RunnerComparison(zone: QualificationZone, year: number, type: CompetitionType) {
  return year === 1990 && type === 'WORLD_CUP' && zone.confederation === 'UEFA' &&
    zone.groups.length === 7 && zone.groups.filter(g => g.nationIds.length === 4).length === 3;
}

export function extractZoneSlotOutcomes(
  zone: QualificationZone,
  nations: Record<string, Nation>,
  year = 2026,
  competitionType: CompetitionType = 'WORLD_CUP'
): { directIds: string[]; icPoIds: string[]; fallbackRanked: string[] } {
  if(zone.zoneStageType==='AFCON_2015' && zone.currentRound===4){
    const ranked=[0,1,2,3].flatMap(place=>computeNormalizedPlaceRanking(zone.groups,place,nations,year,competitionType,zone.confederation)).filter(id=>id!=='equatorial_guinea');
    return {directIds:ranked.slice(0,15),icPoIds:[],fallbackRanked:ranked};
  }
  const locked = zone.lockedQualifiedIds ?? [];
  const lockedPo = zone.lockedPlayoffIds ?? [];
  const directTarget = zone.directSlots ?? zone.slots;
  const poTarget = zone.playoffBerths ?? 0;

  const isFinished = (zone.currentRound ?? 1) >= (zone.totalRounds ?? 1);
  const hasGroupSlotRules =
    isFinished &&
    zone.groups.some(
      (g) => g.directSlots !== undefined || g.interconfedPlayoffSlots !== undefined
    );

  if (hasGroupSlotRules) {
    const groupDirect: string[] = [];
    const groupIcPo: string[] = [];
    zone.groups.forEach((g) => {
      const s = computeGroupStandings(g, nations, year, competitionType, zone.confederation).filter(r=>!zone.finalsExcludedIds?.includes(r.nationId));
      const shared=competitionType==='AFCON' ? s.filter(r=>zone.automaticIds?.includes(r.nationId)).length : 0;
      const earned=shared?s.filter(r=>!zone.automaticIds?.includes(r.nationId)):s;
      const d = is1990RunnerComparison(zone, year, competitionType) && g.nationIds.length === 4 ? 1 : (g.directSlots ?? 1)-shared;
      const p = g.interconfedPlayoffSlots ?? 0;
      for (let i = 0; i < d; i++) {
        if (earned[i]?.nationId) groupDirect.push(earned[i].nationId);
      }
      for (let i = d; i < d + p; i++) {
        if (s[i]?.nationId && !groupIcPo.includes(s[i].nationId)) groupIcPo.push(s[i].nationId);
      }
    });
    if (is1990RunnerComparison(zone, year, competitionType)) {
      groupDirect.push(...computeNormalizedPlaceRanking(zone.groups.filter(g => g.nationIds.length === 4),
        1, nations, year, competitionType, 'UEFA').slice(0, 2));
    }
    const directIds = [...locked, ...groupDirect];
    const directSet = new Set(directIds);
    const currentRanked = rankStandingsOfGroups(
      zone.groups,
      nations,
      year,
      competitionType,
      zone.confederation
    ).filter(id=>!zone.finalsExcludedIds?.includes(id));
    const fallbackRanked = [...directIds];
    for (const id of currentRanked) {
      if (!fallbackRanked.includes(id)) fallbackRanked.push(id);
    }
    const icPoPool = [
      ...lockedPo.filter((id) => !directSet.has(id)),
      ...groupIcPo.filter((id) => !directSet.has(id)),
      // Explicit playoff places cannot be backfilled by an unrelated group.
      ...(!lockedPo.length && !zone.groups.some(g=>g.interconfedPlayoffSlots!==undefined)
        ? fallbackRanked.filter(id=>!directSet.has(id)) : []),
    ];
    const icPoIds = [...new Set(icPoPool)].slice(0, poTarget);
    return { directIds, icPoIds, fallbackRanked };
  }

  if(zone.id==='zone_custom_open' && zone.groups.length>directTarget){
    const winners=computeNormalizedPlaceRanking(zone.groups,0,nations,year,competitionType,zone.confederation);
    return {directIds:winners.slice(0,directTarget),icPoIds:[],fallbackRanked:winners};
  }
  const currentRanked = rankStandingsOfGroups(
    zone.groups,
    nations,
    year,
    competitionType,
    zone.confederation
  ).filter(id=>!zone.finalsExcludedIds?.includes(id));
  const combined: string[] = [];
  for (const id of [...locked, ...currentRanked]) {
    if (!combined.includes(id)) combined.push(id);
  }
  const directIds = combined.slice(0, directTarget);
  const directSet = new Set(directIds);
  const icPoPool = [
    ...lockedPo.filter((id) => !directSet.has(id)),
    ...combined.filter((id) => !directSet.has(id)),
  ];
  const icPoIds = [...new Set(icPoPool)].slice(0, poTarget);
  return { directIds, icPoIds, fallbackRanked: combined };
}

// The recorded draw, not participation in an earlier round, determines host entitlement.
// Also used for pre-1C saves without automaticHostIds.
function automaticHosts(t: Tournament): string[] {
  if (t.automaticHostIds) return t.automaticHostIds;
  const hosts = getTournamentHostIds(t);
  // Regional redraws retain the recorded host qualification rules.
  if (t.drawMode === 'HISTORICAL_DRAW' || t.drawMode === 'HISTORICAL_POTS' ||
      t.qualificationZones?.some(z=>z.zoneStageType==='REGIONAL_PATH')) {
    if ((t.type === 'WORLD_CUP' && t.year === 1934) ||
        (t.type === 'EUROS' && (t.year < 1980 || t.year === 2020 || (t.year === 2028 && t.qualificationZones?.some(z=>z.groups.length===12 || z.completedRounds?.some(r=>r.groups.length===12)))))) return [];
  }
  return hosts;
}

export function automaticRoutes(tournament: Tournament) {
  const routes: NonNullable<Tournament['qualificationRoutes']> = [];
  for (const nationId of automaticHosts(tournament)) routes.push({nationId,kind:'Host'});
  for (const nationId of tournament.autoQualifiedIds ?? []) {
    routes.push({nationId,kind:tournament.homeChampionshipIds?.includes(nationId) ? 'British Home Championship' : 'Automatic'});
  }
  return routes;
}

// Ties on points can still change hands until the final table is settled.
export function groupClinchCheck(group: TournamentGroup, rows: GroupStanding[], pointsPerWin: number) {
  const done = group.matches.every(m => m.played);
  const maximum = rows.map(row => row.points + pointsPerWin * group.matches.filter(m =>
    !m.played && (m.homeId === row.nationId || m.awayId === row.nationId)).length);
  return (index: number, places: number) => index < places && (done ||
    maximum.filter((points, i) => i !== index && points >= rows[index].points).length < places);
}

export function isZoneQualifyingDone(zone: QualificationZone): boolean {
  const cur = zone.currentRound ?? 1;
  const total = zone.totalRounds ?? 1;
  return cur >= total && zone.groups.every((g) => g.matches.every((m) => m.played));
}

export function nationsLeaguePriority(zone: QualificationZone, linkedUNL: NationsLeagueStandings | undefined, year: number) {
  let ids: string[] = [];
  let sourceLabel = 'UEFA Standings';
  if (zone.disableUnl) return { ids, sourceLabel };
  if (linkedUNL) {
    sourceLabel = `${linkedUNL.year} Nations League`;
    ids = [
      ...linkedUNL.leagueGroupWinners.A,
      ...linkedUNL.leagueGroupWinners.B,
      ...linkedUNL.leagueGroupWinners.C,
      ...linkedUNL.leagueGroupWinners.D,
      ...linkedUNL.overallRanking,
    ];
  } else if (year >= 2025) {
    sourceLabel = '2024–25 UNL Pathway';
    ids = [
      'spain', 'germany', 'portugal', 'france',
      'england', 'norway', 'wales', 'czechia',
      'romania', 'sweden', 'n_ireland', 'north_macedonia',
      'san_marino', 'moldova',
    ];
  } else if (year >= 2023) {
    sourceLabel = '2022–23 UNL Pathway';
    ids = [
      'croatia', 'spain', 'italy', 'netherlands',
      'scotland', 'israel', 'bosnia', 'serbia',
      'turkey', 'greece', 'kazakhstan', 'georgia',
      'latvia', 'estonia',
    ];
  } else if (year >= 2020) {
    sourceLabel = 'UNL Group Winners';
    ids = [
      'france', 'belgium', 'italy', 'spain',
      'austria', 'czechia', 'hungary', 'wales',
      'montenegro', 'armenia', 'slovenia', 'albania',
      'faroe_islands', 'gibraltar',
    ];
  }

  return { ids, sourceLabel };
}

function pickUnlPlayoffTeams(
  zone: QualificationZone,
  count: number,
  excludeIds: Set<string>,
  nations: Record<string, Nation>,
  linkedUNL?: NationsLeagueStandings,
  fallbackRanked: string[] = [],
  year = 2026
): { ids: string[]; sourceLabel: string } {
  const available = new Set(zone.groups.flatMap(g => g.nationIds.filter(id =>
    !g.suspendedIds?.includes(id) && !g.withdrawnIds?.includes(id) && !annulledGroupTeams(g).includes(id))));
  for (const id of [...zone.automaticIds ?? [], ...zone.playoffExclusions ?? [], ...zone.finalsExcludedIds ?? [],
    ...zone.withdrawnIds ?? [], ...zone.qualifyingSuspensions ?? []]) available.delete(id);
  const picked: string[] = [];
  const tryPushList = (list: string[]) => {
    for (const id of list) {
      if (picked.length >= count) break;
      if (available.has(id) && !excludeIds.has(id) && !picked.includes(id) && nations[id]?.active) {
        picked.push(id);
      }
    }
  };

  const { ids, sourceLabel } = nationsLeaguePriority(zone, linkedUNL, year);
  tryPushList(ids);
  tryPushList(fallbackRanked);
  tryPushList(rankStandingsOfGroups(zone.groups,nations,year,'EUROS','UEFA'));
  if (picked.length !== count) throw new Error('Insufficient eligible teams for the UEFA playoff draw. Check withdrawals and direct places.');
  return { ids: picked.slice(0, count), sourceLabel };
}

function buildSingleLegPlayoffPathSemis(
  entrants: Nation[],
  pathCount: number,
  baseKey: string,
  zoneName: string,
  prefix = 'Path',
  seeding?: SeedingResult,
  year = 2026,
  unlPot4Ids?: string[]
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const groups: TournamentGroup[] = [];
  const drawPots: DrawPot[] = [];
  const byScoreDesc = (a: Nation, b: Nation) =>
    seeding ? (seeding.scores[b.id] ?? b.elo) - (seeding.scores[a.id] ?? a.elo) : b.elo - a.elo;

  const potSlices: Nation[][] = [];
  if (year===2022 && pathCount===3 && entrants.length===12) {
    const seeded=shuffle(entrants.slice(0,6));
    const unseeded=shuffle(entrants.slice(6));
    for(let i=0;i<6;i++) {
      const name='Path '+'ABC'[Math.floor(i/2)]+' · Semi-Final '+(i%2+1);
      const ids=[seeded[i].id,unseeded[i].id];
      groups.push({name,nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+'_sf_'+i,'QUAL',name,zoneName,false)});
    }
    return {groups,drawPots:[{potNumber:1,label:'Seeded runners-up',nationIds:seeded.map(n=>n.id)},{potNumber:2,label:'Unseeded entrants',nationIds:unseeded.map(n=>n.id)}],drawMethodLabel:'Three single-leg playoff paths'};
  }
  if (unlPot4Ids && unlPot4Ids.length > 0) {
    const unlSet = new Set(unlPot4Ids);
    const nonUnl = entrants.filter((n) => !unlSet.has(n.id)).sort(byScoreDesc);
    const unlNations = entrants.filter((n) => unlSet.has(n.id)).sort(byScoreDesc);
    for (let p = 0; p < 3; p++) {
      const slice = nonUnl.slice(p * pathCount, (p + 1) * pathCount);
      if (slice.length > 0) {
        potSlices.push(slice);
        drawPots.push(
          attachPotMeta(
            {
              potNumber: p + 1,
              label: `Play-Off Seed Pot ${p + 1}`,
              nationIds: slice.map((n) => n.id),
            },
            seeding
          )
        );
      }
    }
    if (unlNations.length > 0) {
      potSlices.push(unlNations);
      drawPots.push(
        attachPotMeta(
          {
            potNumber: potSlices.length,
            label: `Pot ${potSlices.length} (UNL Pathway)`,
            nationIds: unlNations.map((n) => n.id),
          },
          seeding
        )
      );
    }
  } else {
    const sortedEntrants = [...entrants].sort(byScoreDesc);
    const rows = Math.ceil(sortedEntrants.length / pathCount);
    for (let p = 0; p < rows; p++) {
      const slice = sortedEntrants.slice(p * pathCount, (p + 1) * pathCount);
      potSlices.push(slice);
      drawPots.push(
        attachPotMeta(
          {
            potNumber: p + 1,
            label: `Play-Off Seed Pot ${p + 1}`,
            nationIds: slice.map((n) => n.id),
          },
          seeding
        )
      );
    }
  }

  // Shuffle within each pot so paths are drawn rather than deterministically fixed
  const shuffledPots = potSlices.map((slice) => shuffle(slice));

  // Resolve restrictions before emitting any ties. A later path can
  // swap opponents with an earlier one in either unseeded pot.
  for(const [high,low] of [[0,3],[1,2]]){
    const hosts=shuffledPots[high],visitors=shuffledPots[low]
    if(!hosts||!visitors)continue
    for(let i=0;i<pathCount;i++){
      if(!hosts[i]||!visitors[i]||!areTeamsDrawRestricted(hosts[i].id,visitors[i].id,year))continue
      const alt=visitors.findIndex((team,j)=>j!==i&&hosts[j]&&
        !areTeamsDrawRestricted(hosts[i].id,team.id,year)&&
        !areTeamsDrawRestricted(hosts[j].id,visitors[i].id,year))
      if(alt>=0)[visitors[i],visitors[alt]]=[visitors[alt],visitors[i]]
    }
  }
  for (let pathIdx = 0; pathIdx < pathCount; pathIdx++) {
    const pathLetter = letters[pathIdx] ?? String(pathIdx + 1);
    const pTeams=shuffledPots.flatMap(pot=>pot[pathIdx]?[pot[pathIdx].id]:[])
    const pairs: [string, string][] =
      pTeams.length >= 4
        ? [
            [pTeams[0], pTeams[3]],
            [pTeams[1], pTeams[2]],
          ]
        : pTeams.length >= 2
          ? [[pTeams[0], pTeams[1]]]
          : [];
    pairs.forEach(([h, a], sfIdx) => {
      const gName = `${prefix} ${pathLetter} · Semi-Final ${sfIdx + 1}`;
      groups.push({
        name: gName,
        nationIds: [h, a],
        matches: buildRoundRobinMatches([h, a], `${baseKey}_r2_${pathIdx}_${sfIdx}`, 'QUAL', gName, zoneName, false),
      });
    });
  }

  return {
    groups,
    drawPots,
    drawMethodLabel: seeding
      ? `${seeding.label} · Single-Leg Play-Off Semi-Finals (${pathCount} Paths)`
      : `Single-Leg Play-Off Semi-Finals (${pathCount} Paths)`,
  };
}

function buildSingleLegPlayoffPathFinals(
  standings: GroupStanding[][],
  baseKey: string,
  zoneName: string,
  hostSlots?: number[]
): { groups: TournamentGroup[]; drawPots: DrawPot[]; drawMethodLabel: string } {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const semiWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
  const pathCount = Math.floor(semiWinners.length / 2);
  const groups: TournamentGroup[] = [];
  for (let i = 0; i < pathCount; i++) {
    const rawH = semiWinners[i * 2];
    const rawA = semiWinners[i * 2 + 1];
    if (!rawH || !rawA) continue;
    // Draw home advantage for the single-leg Path Final
    const firstHosts = hostSlots ? hostSlots[i] === 1 : simulationRandom() < 0.5;
    const [h, a] = firstHosts ? [rawH, rawA] : [rawA, rawH];
    const pathLetter = letters[i] ?? String(i + 1);
    const gName = `Path ${pathLetter} · Final`;
    groups.push({
      name: gName,
      nationIds: [h, a],
      directSlots: 1,
      ruleHint: 'Winner Qualifies',
      matches: buildRoundRobinMatches([h, a], `${baseKey}_r3_${i}`, 'QUAL', gName, zoneName, false),
    });
  }
  return {
    groups,
    drawPots: [{ potNumber: 1, label: 'Play-Off Path Finalists', nationIds: semiWinners }],
    drawMethodLabel: `Single-Leg Play-Off Path Finals (${groups.length} Spots · ${hostSlots ? 'Historical host draw' : 'Host Drawn'})`,
  };
}

// AFC 2026 groups in pot order. Round 2 was drawn before the preliminary
// ties finished, so each playoff place belongs to the winner of that tie.
const asianGroups2026: Record<number, string[][]> = {
  2: [
    ['qatar', 'india', 'kuwait', 'afghanistan'],
    ['japan', 'syria', 'north_korea', 'myanmar'],
    ['south_korea', 'china', 'thailand', 'singapore'],
    ['oman', 'kyrgyzstan', 'malaysia', 'chinese_taipei'],
    ['iran', 'uzbekistan', 'turkmenistan', 'hong_kong'],
    ['iraq', 'vietnam', 'philippines', 'indonesia'],
    ['saudi_arabia', 'jordan', 'tajikistan', 'pakistan'],
    ['uae', 'bahrain', 'yemen', 'nepal'],
    ['australia', 'palestine', 'lebanon', 'bangladesh'],
  ],
  3: [
    ['iran', 'qatar', 'uzbekistan', 'uae', 'kyrgyzstan', 'north_korea'],
    ['south_korea', 'iraq', 'jordan', 'oman', 'palestine', 'kuwait'],
    ['japan', 'australia', 'saudi_arabia', 'bahrain', 'china', 'indonesia'],
  ],
  4: [['qatar', 'uae', 'oman'], ['saudi_arabia', 'iraq', 'indonesia']],
};

function drawAsianGroups2026(zone: QualificationZone, pool: Nation[], nations: Record<string, Nation>,
  year: number, seeding: SeedingResult, baseKey: string) {
  const round = (zone.currentRound ?? 1) + 1;
  const template = asianGroups2026[round];
  const doubleLeg = round !== 4;
  const key = baseKey + '_r' + round;
  const historical = year === 2026 && wantsRecordedRound(zone, round);
  if (historical) {
    const ids = pool.map(team => team.id);
    const field = new Set(ids);
    const slots = template.map(group => group.map(id => {
      if (round !== 2) return id;
      const tie = zone.groups.find(g => g.nationIds.includes(id));
      return tie?.nationIds.find(team => field.has(team)) ?? id;
    }));
    const fill = fitRecordedGroups(slots, ids, nations, 'QUAL', year);
    if (fill) {
      const groups = slots.map((row, i) => {
        const name = 'Group ' + String.fromCharCode(65 + i);
        const nationIds = row.map(id => fill.get(id) ?? id);
        return {name, nationIds, matches: buildRoundRobinMatches(nationIds, 'q_' + key + '_' + i, 'QUAL', name, zone.name, doubleLeg)};
      });
      const drawPots = namedPots(template[0].map((_, i) => groups.map(g => g.nationIds[i])));
      const changed = groups.some((g, i) => g.nationIds.some((id, j) => id !== template[i][j]));
      return {groups, drawPots, drawMethodLabel: changed ? 'Historical draw · simulated qualifiers' : 'Official Historical Draw'};
    }
  }
  const size = template[0].length;
  const count = round === 4 ? 2 : Math.max(2, Math.round(pool.length / size));
  const label = round === 4 ? 'Round 4 Playoff' : 'Round ' + round;
  const draw = drawSeededGroups(pool, key, zone.name + ' (' + label + ')', size, doubleLeg, false, year, count, 'Group', seeding);
  if (historical) draw.drawMethodLabel = 'Historical field incompatible · ' + draw.drawMethodLabel;
  return draw;
}

const asianGroups2022 = [
  ['syria','china','philippines','maldives','guam'],['australia','kuwait','jordan','nepal','chinese_taipei'],
  ['iran','iraq','bahrain','hong_kong','cambodia'],['saudi_arabia','uzbekistan','palestine','singapore','yemen'],
  ['qatar','oman','india','afghanistan','bangladesh'],['japan','tajikistan','kyrgyzstan','myanmar','mongolia'],
  ['uae','vietnam','malaysia','thailand','indonesia'],['south_korea','lebanon','turkmenistan','sri_lanka','north_korea']
];
const asianFinalGroups2018 = [
  ['iran','south_korea','uzbekistan','china','qatar','syria'],
  ['australia','japan','saudi_arabia','uae','iraq','thailand']
];
const asianFinalGroups2022 = [
  ['iran','south_korea','uae','iraq','syria','lebanon'],
  ['japan','australia','saudi_arabia','china','oman','vietnam']
];

// Recorded Asian third-round slots are regional, without World Cup finals confederation limits.
function asianFinalRound(zone:QualificationZone,nations:Record<string,Nation>,ids:string[],historical:boolean,year:number) {
  const recorded=year===2018?asianFinalGroups2018:asianFinalGroups2022;
  const mapped=historical?fitRecordedGroups(recorded,ids,nations,'ASIAN_CUP',year):undefined;
  const groups=mapped ? recorded.map((pool,i)=>{
    const nationIds=pool.map(id=>mapped.get(id) ?? id);
    const name='Group '+'AB'[i];
    return {name,nationIds,matches:buildRoundRobinMatches(nationIds,'afc22_final_'+i,'QUAL',name,zone.name,true)};
  }) : drawSeededGroups(ids.map(id=>nations[id]),'afc22_final',zone.name,6,true,false,year,2).groups;
  return {...zone,currentRound:3,byeTeamIds:[],groups,drawPots:[],isKnockoutTies:false,isDoubleLeg:true,
    drawMethodLabel:mapped?mapped.size?'Recorded third-round draw · constrained replacements':'Recorded third-round draw':
      historical?'Alternative draw · incompatible third-round field':'Seeded third-round draw',roundLabel:'Third round · two groups of six'};
}

export function stageOptions(zone:QualificationZone,year:number) {
  const round=zone.currentRound ?? 1;
  const stages:number[]=recordedSecondRound(zone,year)?[2]:[];
  if (zone.zoneStageType==='AFC_WC_32' && [2018,2022].includes(year) && round<3) stages.push(3);
  if (zone.zoneStageType==='CAF_1990' && year===1990 && zone.totalRounds===3 && round<3) stages.push(3);
  if (zone.zoneStageType==='AFCON_2015' || zone.zoneStageType==='AFRO_ASIA_1958') return [2,3,4].filter(r=>r>round);
  if (zone.zoneStageType==='CONCACAF_1934') return [2,3].filter(r=>r>round);
  return stages;
}

import {afcon2027Winners,afcon2027Groups} from '../data/historical/continentalDraws';

export function recordedSecondRound(zone: QualificationZone, year: number): string[] | undefined {
  if (zone.currentRound !== 1) return;
  if (zone.zoneStageType==='AFCON_2027') return afcon2027Winners;
  if (year===2006 && zone.zoneStageType==='CAF_KO_TO_5GROUPS') return caf2006.flatMap(g=>g.standings);
  if (year===1990 && zone.zoneStageType==='CAF_1990') return ['angola','zimbabwe','zambia','malawi','libya','liberia','tunisia','gabon'];
  if (year===2022 && zone.zoneStageType==='AFC_WC_32') return ['mongolia','sri_lanka','bangladesh','malaysia','cambodia','guam'];
  if (year===2018 && zone.zoneStageType==='AFC_WC_32') return ['india','yemen','timor_leste','cambodia','chinese_taipei','bhutan'];
}

export function startRecordedStage(zone:QualificationZone,nations:Record<string,Nation>,year:number,target:number,competition:CompetitionType) {
  if (!stageOptions(zone,year).includes(target) || zone.groups.some(g=>g.matches.some(m=>m.played)) || zone.completedRounds?.length) return zone;
  if (zone.zoneStageType==='CAF_1990' && target===3) {
    const next=advanceQualificationZoneRoundImpl({...zone,currentRound:2,groups:[]},nations,year,competition,undefined,[],['algeria','egypt','cameroon','tunisia']);
    return stampZoneMatchYears(next,competition,year);
  }
  if (zone.zoneStageType==='AFC_WC_32' && target===3) {
    return stampZoneMatchYears({...asianFinalRound(zone,nations,(year===2018?asianFinalGroups2018:asianFinalGroups2022).flat(),wantsRecordedRound(zone,3),year),completedRounds:[]},competition,year);
  }
  if (!['AFCON_2015','CONCACAF_1934','AFRO_ASIA_1958'].includes(zone.zoneStageType ?? '')) return startRecordedSecondRound(zone,nations,year);
  const qualifiers=zone.zoneStageType==='AFRO_ASIA_1958' ? [
    ['indonesia'],['indonesia','israel','egypt','sudan'],['israel','sudan']
  ] : zone.zoneStageType==='CONCACAF_1934' ? [['cuba'],['mexico']] : [
    ['south_sudan','mauritania'],
    'botswana guinea_bissau sierra_leone seychelles uganda mauritania congo rwanda benin malawi lesotho kenya tanzania mozambique'.split(' '),
    'botswana sierra_leone uganda congo malawi lesotho mozambique'.split(' ')
  ];
  let next=zone;
  while ((next.currentRound ?? 1)<target) {
    const r=next.currentRound ?? 1;
    const winners=qualifiers[r-1];
    // Reconstruct skipped draws in recorded order so each next feeder is known.
    const options={...next.historicalDraws,[r+1]:r+1===target ? wantsRecordedRound(zone,target) : true};
    next=stampZoneMatchYears(advanceQualificationZoneRoundImpl({...next,historicalDraws:options},nations,year,competition,undefined,[],winners),competition,year);
    if (next.currentRound===r) return zone;
  }
  return {...next,historicalDraws:zone.historicalDraws};
}

export function startRecordedSecondRound(zone: QualificationZone, nations: Record<string,Nation>, year:number) {
  const entrants=recordedSecondRound(zone,year);
  if (!entrants || zone.groups.some(g=>g.matches.some(m=>m.played))) return zone;
  const winners=zone.groups.map(g=>g.nationIds.filter(id=>entrants.includes(id)));
  if (winners.some(ids=>ids.length!==1)) return zone;
  const competition=zone.zoneStageType==='AFCON_2027'?'AFCON':'WORLD_CUP';
  const next=advanceQualificationZoneRoundImpl(zone,nations,year,competition,undefined,[],winners.flat());
  return stampZoneMatchYears(next,competition,year);
}

// Stage shortcuts reconstruct prior results. A draw switch only changes
// the next fixtures and always keeps the campaign's actual entrants.
// Keep the regional paths and late entry rounds when drawing new opponents.
// The two Central American groups in 2002 play alongside the Caribbean ties.
function seededHexOpening(zone:QualificationZone,year:number,field:string[],nations:Record<string,Nation>) {
  const opening=hexOpening(year);
  const waiting=opening.byeTeamIds ?? [];
  const active=new Set(field);
  const pick=(slot:string)=> {
    const id=resolveHistoricalId(slot,nations) ?? slot;
    if (active.delete(id)) return id;
    return undefined;
  };
  // Respect the selected hosts and active associations in a fresh campaign.
  // Extra entrants contest preliminary ties for the first late-entry seats.
  const seeds=waiting.map(pick);
  const rows=opening.groups.map(g=>g.nationIds.map(id=>pick(id)));
  const reserves=[...active].sort((a,b)=>nations[b].elo-nations[a].elo);
  const byes=seeds.map(id=>id ?? reserves.shift());
  const entrants=rows.map(row=>row.map(id=>id ?? reserves.pop()).filter((id):id is string=>!!id));
  if (entrants.some(row=>!row.length) || byes.some(id=>!id) || reserves.length>byes.length) return;
  const delayed=byes.filter((id):id is string=>!!id);
  while (reserves.length) entrants.push([delayed.shift()!,reserves.pop()!]);
  const groups=entrants.map((nationIds,i)=>({
    name:opening.groups[i]?.name ?? 'Preliminary tie '+(i+1),nationIds,matches:[],
  }));
  return freshHexOpening({...zone,groups,byeTeamIds:delayed,zoneStageType:'CONCACAF_HEX',
    currentRound:1,totalRounds:opening.totalRounds,roundLabel:opening.roundLabel,formatLabel:opening.formatLabel,
    isKnockoutTies:opening.isKnockoutTies,isDoubleLeg:true,drawPots:[]},year);
}


function asianCupRoute(zone:QualificationZone, tables:GroupStanding[][], nations:Record<string,Nation>,
  year:number, round:number, layout:string[], locked:string[]) {
  const waiting=zone.byeTeamIds??[];
  const winners=tables.map(t=>t[0].nationId);
  const losers=tables.map(t=>t.at(-1)!.nationId);
  let field:string[];
  let carry:string[]=[];
  if(round===2){
    const rank=(place:number)=>computeNormalizedPlaceRanking(zone.groups,place,nations,year,'ASIAN_CUP','AFC');
    const order=[...winners,...[1,2,3,4].flatMap(rank)].filter(id=>!zone.groups.some(g=>g.annulAfter?.[id]));
    const host=zone.automaticIds?.[0] ?? (year===2019?'uae':'qatar');
    const available=order.filter(id=>id!==host);
    // Qatar also occupied a direct berth through joint qualifying. The host
    // seat is always separate from the places played for in the final groups.
    const count=year===2019?11:12;
    locked.push(...available.splice(0,count));
    // The lowest ranked entrant in 2019 waits for playoff II. With
    // reinstated North Korea, play an extra tie for the last 2023 place.
    const places=year===2019?16:available.length===27?21:22;
    if(year===2023 && available.length===27) layout=[...layout,'x x'];
    carry=available.splice(0,places);
    if (year===2019) carry.push(available.pop()!);
    field=available;
  } else if(year===2019 && round===3){
    field=[...losers,...waiting.slice(-1)];
    carry=[...waiting.slice(0,-1),...winners];
  } else {
    field=[...waiting,...winners];
    if(year===2019){
      // Kuwait's suspension and Guam's withdrawal opened two berths for
      // the Solidarity Cup finalists. A team already through cannot re-enter.
      const vacancies=field.filter(id=>id==='kuwait'||id==='guam').length;
      const replacements=['nepal','macau',...losers,...zone.completedRounds?.[0]?.groups.flatMap(g=>g.nationIds)??[]];
      const used=new Set([...field,...locked,'uae']);
      const reserves=[...new Set(replacements)].filter(id=>!used.has(id)&&nations[id]);
      if(reserves.length>=vacancies)field=field.map(id=>id==='kuwait'||id==='guam'?reserves.shift()!:id);
    }
  }
  return {rows:partitionRoute(field,layout),carry,layout};
}

function advanceRegionalRoute(zone:QualificationZone, route:RegionalPath,
  completedRounds:NonNullable<QualificationZone['completedRounds']>, tables:GroupStanding[][],
  nations:Record<string,Nation>, year:number, competition:CompetitionType):QualificationZone {
  const round=zone.currentRound ?? 1;
  const step=route.steps[round];
  const recorded=!!step.draw && wantsRecordedRound(zone,round+1);
  const incoming=zone.byeTeamIds??[];
  const waiting=new Set(incoming);
  const slotFor=(id:string)=>{
    const index=Number(id.slice(1))-1;
    if (routeId(id)){
      if (id.startsWith('b'))return incoming[index];
      const table=tables[index];
      return table?.[id[0]==='l'?table.length-1:id[0]==='r'?1:id[0]==='t'?2:0]?.nationId;
    }
    return resolveHistoricalId(id,nations) ?? id;
  };
  const consume=(id:string)=>{
    const actual=slotFor(id);
    waiting.delete(actual);
    return actual;
  };
  const held=step.carry?.split(' ').map(consume) ?? [];
  let layout=step.rows;
  let rows=layout.map(line=>line.split(' ').map(consume));
  const locked=[...zone.lockedQualifiedIds??[]];
  const winners=tables.map(t=>t[0]?.nationId).filter(Boolean);
  if (competition==='WORLD_CUP' && zone.confederation==='AFC' && (year===2010 || year===2014)){
    if (year===2010 && round===1){
      // Eleven highest-ranked first-round winners skip the four return ties.
      const seeded=[...winners].sort((a,b)=>asianSeeds2010.indexOf(a)-asianSeeds2010.indexOf(b));
      const exempt=seeded.slice(0,11);
      const pool=seeded.slice(11);
      const seen=new Set(rows.flat().filter(id=>pool.includes(id)));
      const alternates=pool.filter(id=>!seen.has(id));
      rows=rows.map(row=>row.map(id=>seen.has(id)?id:alternates.shift()!));
      held.push(...exempt);
    }
    if(round===2) rows=partitionRoute([...winners,...waiting],step.rows);
    if(round===3) rows=partitionRoute(tables.flatMap(table=>table.slice(0,2).map(row=>row.nationId)),step.rows);
    if(round===4)locked.push(...tables.flatMap(table=>table.slice(0,2).map(r=>r.nationId)));
    if(round===2)waiting.clear();
  }
  if(competition==='ASIAN_CUP' && round>=2){
    const playoff=asianCupRoute(zone,tables,nations,year,round,step.rows,locked);
    rows=playoff.rows;
    layout=playoff.layout;
    held.push(...playoff.carry);
    waiting.clear();
  }
  if (competition==='ASIAN_CUP' && recorded && round>=2 && !step.archiveRound) {
    const ids=rows.flat();
    rows=layout.map(line=>line.split(' '));
    const vacancies=ids.filter(id=>!rows.flat().includes(id));
    rows=rows.map(pool=>pool.map(id=>ids.includes(id)?id:vacancies.shift()!));
  }
  if (step.draw && !recorded){
    // Keep teams in the regions that staged their qualifying matches.
    const regions=step.drawRegions ?? [rows.map((_,index)=>index+1)];
    for(const indices of regions){
      const pool=shuffle(indices.flatMap(i=>rows[i-1]));
      for(const i of indices)rows[i-1]=pool.splice(0,rows[i-1].length);
    }
  }
  const groups=rows.map((nationIds,i)=>{
    const name=step.names?.[i] ?? (nationIds.length===2?'Tie '+(i+1):'Group '+String.fromCharCode(65+i));
    const double=step.doubleRows?.includes(i+1) || !(step.single || step.singleRows?.includes(i+1));
    const matches=buildRoundRobinMatches(nationIds,'q_'+zone.id+'_r'+(round+1)+'_'+i,'QUAL',name,zone.name,double);
    const slot=step.slots?.[i];
    return {name,nationIds,matches,directSlots:slot?.directSlots,playoffSlots:slot?.playoffSlots,
      interconfedPlayoffSlots:slot?.interconfedPlayoffSlots,ruleHint:slot?.ruleHint};
  });
  const active=groups.flatMap(g=>g.nationIds);
  const byes=[...held,...waiting].filter(id=>!active.includes(id)&&!locked.includes(id));
  if(active.some(id=>!nations[id])||new Set(active).size!==active.length)throw new Error(zone.name+' · invalid entrants for '+step.label);
  return {...zone,groups,completedRounds,byeTeamIds:byes,lockedQualifiedIds:locked,qualifiedIds:locked,
    currentRound:round+1,roundLabel:'Round '+(round+1)+' · '+step.label,isDoubleLeg:!step.single,
    isKnockoutTies:groups.every(g=>g.nationIds.length<=2),drawPots:[],
    drawMethodLabel:step.draw ? recorded?'Historical draw · simulated qualifiers':'Fresh draw':'Advancement by qualifying position'};
}

function partitionRoute(ids:string[],rows:string[]) {
  const pool=ids.slice();
  const result=rows.map(row=>pool.splice(0,row.split(' ').length));
  if (pool.length || result.some((g,i)=>g.length!==rows[i].split(' ').length))
    throw new Error('Regional qualifying draw has an unexpected number of entrants');
  return result;
}

// Preserve uneven fields, single-site schedules and recorded byes. A fresh
// draw changes the entrants in each fixture slot, including home/away order.
function freshRegionalOpening(zone:QualificationZone,year:number) {
  if(zone.zoneStageType==='CONCACAF_HEX') return freshHexOpening(zone,year);
  const pool=shuffle(zone.groups.flatMap(g=>g.nationIds));
  const groups=zone.groups.map(g=>{
    const nationIds=pool.splice(0,g.nationIds.length);
    const ids=new Map(g.nationIds.map((id,j)=>[id,nationIds[j]]));
    const matches=g.matches.map(m=>({...m,homeId:ids.get(m.homeId!)!,awayId:ids.get(m.awayId!)!}));
    return {...g,nationIds,matches};
  });
  return {...zone,groups,drawPots:[],drawMethodLabel:'Fresh qualifying draw'};
}

function freshHexOpening(zone:QualificationZone,year:number) {
  const rows=freshHexDraw(zone.groups.map(g=>g.nationIds),year,1);
  const groups=zone.groups.map((g,i)=>{
    const nationIds=rows[i];
    const matches=buildRoundRobinMatches(nationIds,'q_hex_r1_'+i,'QUAL',g.name,zone.name,!hexSteps(year)[0].singles?.includes(i+1));
    return {...g,nationIds,matches};
  });
  return {...zone,groups,drawMethodLabel:'Fresh preliminary draw'};
}

function freshHexDraw(rows:string[][], year:number, round:number) {
  const regions = year===2002 && round===1 ? [rows.slice(0,2),rows.slice(2)] :
    year===1998 && round===2 ? [rows.slice(0,8),rows.slice(8)] :
    year===2002 && round===2 ? [rows.slice(0,2),rows.slice(2,4),rows.slice(4)] : [rows];
  return regions.flatMap(region=>{
    const pool=shuffle(region.flat());
    return region.map(row=>pool.splice(0,row.length));
  });
}

export function roundDrawOptions(zone: QualificationZone, year: number, type: CompetitionType) {
  const next = (zone.currentRound ?? 1) + 1;
  // The African group winners had three drawn ties before the 1966 boycott.
  if (zone.zoneStageType === 'AFRO_ASIA_1966' && next === 2 && zone.groups.slice(0,6).every(g=>g.nationIds.length)) return [2];
  const path=regionalPath(type,year,zone);
  if (path) return path.steps[next-1]?.draw ? [next] : [];
  if (zone.zoneStageType === 'CONCACAF_HEX') return next <= hexSteps(year).length ? [next] : [];
  const rounds = stageOptions(zone, year);
  if (type === 'WORLD_CUP' && year === 2026 && zone.zoneStageType === 'AFC_2026' && asianGroups2026[next]) return [next];
  if (recordedStage(type, year, zone) || recordedPathHosts(type,year,zone)) return [next];
  return rounds;
}

// Only unplayed AFCON 2027 groups can be restored without rolling back results.
export function restoreAfcon2027Draw(zone:QualificationZone,nations:Record<string,Nation>,year:number) {
  if (year!==2027 || zone.zoneStageType!=='AFCON_2027' || zone.currentRound!==2 ||
    zone.groups.some(g=>g.matches.some(m=>m.played))) return zone;
  const previous=zone.completedRounds?.find(r=>r.round===1);
  const restored=applyRecordedStage({...zone,groups:previous?.groups??[]},zone,afcon2027Groups,nations,year);
  return stampZoneMatchYears({...restored,historicalDraws:{...zone.historicalDraws,2:true}},'AFCON',year);
}

// Keep three co-hosts in separate pools even in fresh seeded draws. Swap
// within the same pot so the seeding and the two-place group quota survive.
function separateAfconHosts(zone:QualificationZone):QualificationZone {
  const hosts=['kenya','tanzania','uganda'];
  const rows=zone.groups.map(g=>[...g.nationIds]);
  for (let i=0;i<rows.length;i++) {
    while (rows[i].filter(id=>hosts.includes(id)).length>1) {
      const id=rows[i].filter(id=>hosts.includes(id)).at(-1)!;
      const pot=zone.drawPots?.find(p=>p.nationIds.includes(id));
      const j=rows.findIndex(r=>!r.some(x=>hosts.includes(x)) && r.some(x=>pot?.nationIds.includes(x)));
      if(j<0) break;
      const k=rows[j].findIndex(x=>pot?.nationIds.includes(x));
      const l=rows[i].indexOf(id);
      [rows[i][l],rows[j][k]]=[rows[j][k],rows[i][l]];
    }
  }
  return {...zone,groups:zone.groups.map((g,i)=>rows[i].every((id,j)=>id===g.nationIds[j]) ? g : {...g,nationIds:rows[i],
    matches:buildRoundRobinMatches(rows[i],'q_afcon_r2_'+i,'QUAL',g.name,zone.name,true)})};
}

export function wantsRecordedRound(zone: QualificationZone, round: number) {
  const choice=zone.historicalDraws?.[round] ?? (round===2 ? zone.historicalRound2 : undefined);
  if(choice!==undefined)return choice;
  // Pre-policy shared timelines had implicit defaults for a few stages.
  // Never infer an opt-in for a new seeded draw or for newly added templates.
  if(!simulationRules()?.legacyQualificationDraws)return false;
  switch(zone.zoneStageType){
    case 'AFRO_ASIA_1958':
    case 'AFCON_2015':
      return true;
    case 'CAF_1990':
      if(round===3)return true;
      break;
    case 'AFC_WC_32':
    case 'AFCON_2027':
    case 'CAF_KO_TO_5GROUPS':
      break;
    default:
      return false;
  }
  return round===2 && zone.drawMethodLabel==='Official Historical Draw';
}

function applyRecordedStage(previous: QualificationZone, next: QualificationZone, template: string[][],
  nations: Record<string, Nation>, year: number) {
  const field = next.groups.flatMap(g => g.nationIds);
  const recordedField = new Set(template.flat());
  // A tie winner or sole group winner inherits the berth of that route.
  // With a fresh preceding draw, two recorded qualifiers can share a group.
  // In that case preserve any qualifiers still present and fit the open seats.
  const routes = new Map<string,string>();
  for (const group of previous.groups) {
    const seats = group.nationIds.filter(id=>recordedField.has(id));
    const survivors = group.nationIds.filter(id=>field.includes(id));
    if (seats.length === 1 && survivors.length === 1 && !field.includes(seats[0]) && !recordedField.has(survivors[0])) {
      routes.set(seats[0],survivors[0]);
    }
  }
  const slots = template.map(row => row.map(id => routes.get(id) ?? id));
  const fill = fitRecordedGroups(slots, field, nations, 'QUAL', year);
  if (!fill || slots.length !== next.groups.length) {
    return {...next,drawMethodLabel:'Historical field incompatible · ' + next.drawMethodLabel};
  }
  const groups = next.groups.map((g,i) => {
    const nationIds = slots[i].map(id => fill.get(id) ?? id);
    // Withdrawals can leave smaller pools in different positions (CAF 2010).
    // Generate the complete schedule before applying suspensions or awards.
    if (nationIds.length !== g.nationIds.length) {
      const matches = buildRoundRobinMatches(nationIds, `q_${next.id}_r${next.currentRound}_${i}`, 'QUAL', g.name, next.name, next.isDoubleLeg);
      return {...g,nationIds,matches};
    }
    const slotsByTeam = new Map(g.nationIds.map((id,j) => [id, nationIds[j]]));
    const replace = (id: string | null) => id ? slotsByTeam.get(id) ?? id : null;
    const matches = g.matches
      .map(m => ({...m, homeId:replace(m.homeId), awayId:replace(m.awayId)}));
    return {...g,nationIds,matches};
  });
  const changed = groups.some((g,i) => g.nationIds.some((id,j) => id !== template[i][j]));
  const drawPots = next.isKnockoutTies && next.drawPots?.every(p=>p.nationIds.length===groups.length)
    && next.drawPots.length===2 && groups.every(g=>g.nationIds.length===2)
    ? namedPots([groups.map(g=>g.nationIds[0]), groups.map(g=>g.nationIds[1])]) : [];
  return {...next,groups,drawPots,drawMethodLabel:changed ? 'Historical draw · simulated qualifiers' : 'Official Historical Draw'};
}

export function advanceQualificationZoneRound(
  zone: QualificationZone,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType = 'WORLD_CUP',
  linkedNationsLeague?: NationsLeagueStandings,
  completedTournaments: Tournament[] = []
): QualificationZone {
  const next = advanceQualificationZoneRoundImpl(zone, nations, year, competitionType, linkedNationsLeague, completedTournaments);
  if (next === zone) return zone;
  const template = wantsRecordedRound(zone, next.currentRound ?? 1) && recordedStage(competitionType, year, zone);
  const result = template ? applyRecordedStage(zone,next,template,nations,year) : next;
  // Eligibility applies to the actual fixture, including its recorded opponent.
  if (result.zoneStageType === 'UEFA_WC_32' && year === 2022 && result.currentRound === 2) {
    const excluded = zone.playoffExclusions ?? [];
    for (const g of result.groups) {
      if (!g.nationIds.some(id=>excluded.includes(id))) continue;
      g.walkoverWinnerId=g.nationIds.find(id=>!excluded.includes(id));
      g.cancelledPlayoffFixture = g.matches[0];
      g.matches=[];
    }
  }
  return stampZoneMatchYears(result, competitionType, year);
}

function advanceQualificationZoneRoundImpl(
  zone: QualificationZone,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType = 'WORLD_CUP',
  linkedNationsLeague?: NationsLeagueStandings,
  completedTournaments: Tournament[] = [],
  recordedWinners?: string[]
): QualificationZone {
  const curRound = zone.currentRound ?? 1;
  const totalRounds = zone.totalRounds ?? 1;
  if (curRound >= totalRounds) return zone;
  if (!recordedWinners && !zone.groups.every((g) => g.matches.every((m) => m.played))) return zone;

  const standings = zone.groups.map((g,i) => {
    const table = computeGroupStandings(g,nations,year,competitionType,zone.confederation);
    return recordedWinners ? table.filter(row=>row.nationId===recordedWinners[i]) : table;
  });
  const completedEntry = {
    round: curRound,
    label: zone.roundLabel ?? `Round ${curRound}`,
    groups: zone.groups.map((g,i)=>recordedWinners?g:{...g,officialTable:standings[i]}),
    drawMethodLabel: zone.drawMethodLabel,
    drawPots: zone.drawPots,
    byeTeamIds: zone.byeTeamIds && zone.byeTeamIds.length > 0 ? [...zone.byeTeamIds] : undefined,
  };
  const completedRounds = recordedWinners ? [] : [...(zone.completedRounds ?? []), completedEntry];
  const stageType = zone.zoneStageType ?? 'STANDARD';
  const nextRound = curRound + 1;
  const hostSlots = wantsRecordedRound(zone,nextRound) ? recordedPathHosts(competitionType,year,zone) : undefined;
  const baseKey = zone.id.replace('zone_', '').toLowerCase();
  const toNations = (ids: string[]) =>
    [...new Set(ids)].map((id) => nations[id]).filter(Boolean);
  if (stageType==='AFCON_2027' && curRound===1) {
    const winners=standings.map(table=>table[0].nationId);
    const recorded=wantsRecordedRound(zone,2);
    const draw=drawSeededGroups(toNations([...(zone.byeTeamIds??[]),...winners]),baseKey+'_r2',zone.name,4,true,false,year,12);
    const next={...zone,...draw,currentRound:2,completedRounds,roundLabel:'Twelve groups of four',byeTeamIds:[],
      groups:draw.groups.map(g=>({...g,directSlots:2})),isDoubleLeg:true,isKnockoutTies:false};
    return recorded ? applyRecordedStage(zone,next,afcon2027Groups,nations,year) : separateAfconHosts(next);
  }
  if (stageType === 'AFRO_ASIA_1958') {
    const winners = standings.map((rows,i) => rows.find(r => zone.groups[i].nationIds.includes(r.nationId))?.nationId);
    let pools = curRound === 1 ? [[winners[0],'china'],['israel','turkey'],['egypt','cyprus'],['sudan','syria']]
      : curRound === 2 ? [[winners[0],winners[1]],[winners[2],winners[3]]] : [winners];
    if (!wantsRecordedRound(zone,nextRound)) {
      const pool=toNations(pools.flat().filter((id):id is string=>Boolean(id)));
      if (pool.length>=2) {
        const draw=drawSeededGroups(pool,baseKey+nextRound,zone.name,2,true,true,year,pools.length,'Tie');
        // Two withdrawals in the same seeded tie would leave the next
        // bracket without a winner. Give the available sides separate byes.
        const withdrawn = new Set(zone.roundWithdrawals?.filter(d=>d.round===nextRound).map(d=>d.team));
        if (draw.groups.every(g=>g.nationIds.some(id=>!withdrawn.has(id)))) {
          return {...zone,...draw,currentRound:nextRound,completedRounds,roundLabel:'Afro-Asian round '+(nextRound-1)};
        }
        const ids = draw.groups.flatMap(g=>g.nationIds).filter(id=>!withdrawn.has(id));
        pools = draw.groups.map((_,i)=>[ids[i],ids[i+draw.groups.length]]);
      }
    }
    const groups = pools.map((pool,i) => {
      const ids = pool.filter((id): id is string => Boolean(id));
      const name = 'Tie ' + (i+1);
      return {name,nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+nextRound+'_'+i,'QUAL',name,zone.name,true)};
    });
    return {...zone,currentRound:nextRound,groups,completedRounds,roundLabel:'Afro-Asian round '+(nextRound-1)};
  }
  if (stageType === 'AFRO_ASIA_1966') {
    const winners = standings.map((rows,i) => rows.find(r => zone.groups[i].nationIds.includes(r.nationId))?.nationId);
    const africa = winners.slice(0,6).filter((id):id is string=>Boolean(id));
    if (curRound === 1 && africa.length === 6 && !wantsRecordedRound(zone,2)) {
      const draw = drawSeededGroups(toNations(africa),baseKey+'_r2',zone.name,2,true,true,year,3,'Tie');
      return {...zone,...draw,currentRound:2,completedRounds,byeTeamIds:winners[6] ? [winners[6]] : [],
        isKnockoutTies:true,roundLabel:'African second-round ties'};
    }
    const pools = curRound === 1 ? [[winners[0],winners[4]], [winners[1],winners[3]], [winners[2],winners[5]]]
      : [[...(zone.byeTeamIds ?? []), ...winners]];
    const groups = pools.map((pool,i) => {
      const ids = pool.filter((id): id is string => Boolean(id));
      const name = curRound === 1 ? 'African tie ' + (i+1) : 'Africa–Asia final group';
      return {name,nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+nextRound+'_'+i,'QUAL',name,zone.name,true)};
    });
    return {...zone, currentRound:nextRound, completedRounds, groups,
      byeTeamIds:curRound === 1 && winners[6] ? [winners[6]] : [], isKnockoutTies:curRound === 1,
      roundLabel:curRound === 1 ? 'African second-round ties' : 'Africa–Asia final group'};
  }
  if (stageType === 'AFCON_2015') {
    const winners=standings.map(rows=>rows[0]?.nationId);
    let pools:string[][];
    if(curRound===1) pools=[['burundi','botswana'],['central_african_rep','guinea_bissau'],['eswatini','sierra_leone'],['gambia','seychelles'],
      ['madagascar','uganda'],[winners[1],'equatorial_guinea'],['namibia','congo'],['libya','rwanda'],['sao_tome','benin'],['malawi','chad'],
      ['liberia','lesotho'],['kenya','comoros'],['tanzania','zimbabwe'],['mozambique',winners[0]]];
    else if(curRound===2) pools=Array.from({length:7},(_,i)=>[winners[2*i],winners[2*i+1]]);
    else pools=[['nigeria','south_africa','sudan',winners[3]],['algeria','mali','ethiopia',winners[4]],
      ['gabon','burkina_faso','angola',winners[5]],['ivory_coast','cameroon','dr_congo',winners[1]],
      ['ghana','guinea','togo',winners[2]],['cape_verde','zambia','niger',winners[6]],['tunisia','senegal','egypt',winners[0]]];
    if (!wantsRecordedRound(zone,nextRound)) {
      const draw=drawSeededGroups(toNations(pools.flat()),baseKey+nextRound,zone.name,pools[0].length,true,nextRound<4,year,pools.length);
      return {...zone,...draw,currentRound:nextRound,completedRounds,isKnockoutTies:nextRound<4,roundLabel:'Round '+nextRound};
    }
    const groups=pools.map((ids,i)=>{
      const name=nextRound===4?'Group '+'ABCDEFG'[i]:'Tie '+(i+1);
      return {name,nationIds:ids,matches:buildRoundRobinMatches(ids,'af15_'+nextRound+'_'+i,'QUAL',name,zone.name,true)};
    });
    return {...zone,groups,currentRound:nextRound,completedRounds,isKnockoutTies:nextRound<4,
      roundLabel:nextRound===4?'Group stage · top two and best third qualify':'Elimination round '+(nextRound-1)};
  }
  if (stageType === 'CONCACAF_1934') {
    const entrant = zone.byeTeamIds?.[0];
    const winner = standings[0]?.[0]?.nationId;
    if (!entrant || !winner) return zone;
    const name = nextRound === 2 ? 'Second round in Mexico' : 'Final qualifier in Rome';
    const matches = Array.from({ length: nextRound === 2 ? 3 : 1 }, (_, i): Match => ({
      id: `q_1934_11_${nextRound}_${i}`, stage: 'QUAL', groupName: name, zoneName: zone.name,
      matchYear: 1934, matchday: i + 1, homeId: entrant, awayId: winner, homeScore: null, awayScore: null, played: false,
    }));
    return { ...zone, currentRound: nextRound, roundLabel: name, completedRounds,
      byeTeamIds: zone.byeTeamIds!.slice(1), groups: [{ name, nationIds: [entrant, winner], matches }] };
  }
  const nextRoundSeeding = resolveSeedingSystem({
    competitionType,
    year,
    phase: 'QUAL_NEXT_ROUND',
    confederation: zone.confederation,
    nations,
    completedTournaments,
    currentZone: zone,
    linkedNationsLeague,
  });
  const playoffSeeding = resolveSeedingSystem({
    competitionType,
    year,
    phase: 'QUAL_PLAYOFF',
    confederation: zone.confederation,
    nations,
    completedTournaments,
    currentZone: zone,
    linkedNationsLeague,
  });

  if (stageType === 'AFC_2026') {
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = Math.max(2, Math.round(r2Pool.length / 4));
      const drawn = drawAsianGroups2026(zone, r2Pool, nations, year, nextRoundSeeding, baseKey);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups of 4 (${r2Pool.length} Teams · Top 2 Advance)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const topTwoEach = standings.flatMap((s) =>
        s.slice(0, 2).map((row) => row.nationId)
      );
      const r3Pool = toNations(topTwoEach).slice(0, 18);
      const gCount = r3Pool.length >= 15 ? 3 : Math.max(2, Math.round(r3Pool.length / 6));
      const drawn = drawAsianGroups2026(zone, r3Pool, nations, year, nextRoundSeeding, baseKey);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: `Round 3: ${gCount} Groups of 6 (${r3Pool.length} Teams · Top 2 Qualify Directly)`,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const directQualifiers = standings.flatMap((s) =>
        s.slice(0, 2).map((row) => row.nationId)
      );
      const r4Contenders = standings.flatMap((s) =>
        s.slice(2, 4).map((row) => row.nationId)
      );
      const r4Pool = toNations(r4Contenders);
      const drawn = drawAsianGroups2026(zone, r4Pool, nations, year, nextRoundSeeding, baseKey);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: 'Round 4: 2 Groups of 3 (Group Winners Qualify · 2nd to Round 5)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQualifiers],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQualifiers],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 4) {
      const r4Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r4Runners = standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
      const allLocked = [...(zone.lockedQualifiedIds ?? []), ...r4Winners];
      const r5Pair = toNations(r4Runners).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 5,
        roundLabel: 'Round 5: AFC Playoff Tie (Winner to IC Playoff)',
        lockedQualifiedIds: allLocked,
        qualifiedIds: allLocked,
        completedRounds,
        groups: r5Pair.length === 2
          ? [
              {
                name: 'AFC Round 5 Playoff',
                nationIds: r5Pair,
                matches: buildRoundRobinMatches(r5Pair, `${baseKey}_r5_0`, 'QUAL', 'AFC Round 5 Playoff', zone.name, true),
                directSlots: 0,
                interconfedPlayoffSlots: 1,
                ruleHint: 'Winner to IC Play-Off',
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'R4 Runners-Up', nationIds: r5Pair }],
        drawMethodLabel: 'AFC Two-Legged 5th-Round Playoff',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'CONCACAF_2026') {
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = Math.max(2, Math.round(r2Pool.length / 5));
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        `${zone.name} (Round 2)`,
        5,
        false,
        false,
        year,
        gCount,
        'Group',
        nextRoundSeeding
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups of 5 (${r2Pool.length} Teams · Top 2 Advance)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const topTwoEach = standings.flatMap((s) =>
        s.slice(0, 2).map((row) => row.nationId)
      );
      const r3Pool = toNations(topTwoEach).slice(0, 12);
      const drawn = drawSeededGroups(
        r3Pool,
        `${baseKey}_r3`,
        `${zone.name} (Round 3)`,
        4,
        true,
        false,
        year,
        3,
        'Group',
        nextRoundSeeding
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: Final 3 Groups of 4 (Winners Direct + 2 Best 2nd to IC Playoff)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  if (stageType === 'OFC_2026') {
    if (curRound === 1) {
      const semiWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(semiWinners).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: Preliminary Final (Single Leg · Winner Joins Round 3 Groups)',
        byeTeamIds: [...(zone.byeTeamIds ?? [])],
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'R1 Prelim Final',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r2_0`, 'QUAL', 'R1 Prelim Final', zone.name, false),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'Prelim Semi Winners', nationIds: pair }],
        drawMethodLabel: 'Single-Leg Preliminary Final',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const prelimWinner = standings[0]?.[0]?.nationId ? [standings[0][0].nationId] : [];
      const r3Pool = toNations([...(zone.byeTeamIds ?? []), ...prelimWinner]);
      const drawn = drawSeededGroups(
        r3Pool,
        `${baseKey}_r3`,
        `${zone.name} (Round 2 Groups)`,
        4,
        false,
        false,
        year,
        2
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: `Round 3: 2 Groups of 4 (${r3Pool.length} Teams · Top 2 to Semi-Finals)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const a1 = standings[0]?.[0]?.nationId;
      const a2 = standings[0]?.[1]?.nationId;
      const b1 = standings[1]?.[0]?.nationId;
      const b2 = standings[1]?.[1]?.nationId;
      const semis = [
        { name: 'OFC Semi-Final 1', ids: [a1, b2].filter(Boolean) as string[] },
        { name: 'OFC Semi-Final 2', ids: [b1, a2].filter(Boolean) as string[] },
      ].filter((s) => s.ids.length === 2);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: 'Round 4: OFC Single-Leg Semi-Finals',
        completedRounds,
        groups: semis.map((s, idx) => ({
          name: s.name,
          nationIds: s.ids,
          matches: buildRoundRobinMatches(s.ids, `${baseKey}_r4_${idx}`, 'QUAL', s.name, zone.name, false),
        })),
        drawPots: [{ potNumber: 1, label: '4 Semi-Finalists', nationIds: semis.flatMap((s) => s.ids) }],
        drawMethodLabel: 'Group A/B Crossover Semi-Finals',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
    if (curRound === 4) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(finalists).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 5,
        roundLabel: 'Round 5: OFC Final (Winner Direct to World Cup · Runner-Up to IC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'OFC Final',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r5_0`, 'QUAL', 'OFC Final', zone.name, false),
                directSlots: 1,
                interconfedPlayoffSlots: 1,
                ruleHint: 'Winner Direct · Runner-Up IC PO',
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'OFC Finalists', nationIds: pair }],
        drawMethodLabel: 'Single-Leg OFC World Cup Final',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'UEFA_2026') {
    if (curRound === 1) {
      const groupWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const runners = standings
        .map((s) => s[1])
        .filter(Boolean)
        .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
        .map((row) => row.nationId);
      const fallbackRest: string[] = [];
      for (let rank = 2; rank <= 4; rank++) {
        const ranked = standings
          .map((s) => s[rank])
          .filter(Boolean)
          .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
          .map((r) => r.nationId);
        fallbackRest.push(...ranked);
      }
      const unlNeed = Math.max(0, 16 - runners.length);
      const unlPick = pickUnlPlayoffTeams(zone,
        unlNeed,
        new Set([...groupWinners, ...runners]),
        nations,
        linkedNationsLeague,
        fallbackRest,
        year
      );
      const playoffPool = toNations([...runners, ...unlPick.ids]).slice(0, 16);
      const poSemis = buildSingleLegPlayoffPathSemis(
        playoffPool,
        4,
        baseKey,
        zone.name,
        'Path',
        playoffSeeding,
        year,
        unlPick.ids
      );
      return {
        ...zone,
        currentRound: 2,
        totalRounds: Math.max(totalRounds, 3),
        roundLabel: `Round 2/3: 4 Play-Off Paths Semi-Finals (${runners.length} Runners-Up + ${unlPick.ids.length} via ${unlPick.sourceLabel})`,
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        unlPlayoffIds: unlPick.ids,
        completedRounds,
        groups: poSemis.groups,
        drawPots: poSemis.drawPots,
        drawMethodLabel: poSemis.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const finals = buildSingleLegPlayoffPathFinals(standings.map((rows,i)=>zone.groups[i].walkoverWinnerId ? rows.filter(r=>r.nationId===zone.groups[i].walkoverWinnerId) : rows), baseKey, zone.name,hostSlots);
      return {
        ...zone,
        currentRound: 3,
        totalRounds: 3,
        roundLabel: 'Round 3/3: 4 Play-Off Path Finals (4 Winners Qualify for World Cup)',
        completedRounds,
        groups: finals.groups,
        drawPots: finals.drawPots,
        drawMethodLabel: finals.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'CAF_2026') {
    if (curRound === 1) {
      const groupWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const runners = computeNormalizedPlaceRanking(zone.groups, 1, nations, year, competitionType, zone.confederation).slice(0, 4);
      const semis = [
        { name: 'CAF Playoff Semi 1', ids: [runners[0], runners[3]].filter(Boolean) },
        { name: 'CAF Playoff Semi 2', ids: [runners[1], runners[2]].filter(Boolean) },
      ].filter((s) => s.ids.length === 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: CAF Play-Off Semi-Finals (Best 4 Runners-Up)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        completedRounds,
        groups: semis.map((s, idx) => ({
          name: s.name,
          nationIds: s.ids,
          matches: buildRoundRobinMatches(s.ids, `${baseKey}_r2_${idx}`, 'QUAL', s.name, zone.name, false),
        })),
        drawPots: [{ potNumber: 1, label: '4 Best Runners-Up', nationIds: runners }],
        drawMethodLabel: 'Seeded Single-Leg Semi-Finals',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(finalists).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: CAF Play-Off Final (Winner to IC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'CAF Playoff Final',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'CAF Playoff Final', zone.name, false),
                directSlots: 0,
                interconfedPlayoffSlots: 1,
                ruleHint: 'Winner to IC Play-Off',
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'Play-Off Finalists', nationIds: pair }],
        drawMethodLabel: 'Single-Leg Play-Off Final',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'UEFA_WC_32' && curRound === 1) {
    const directCount = zone.directSlots ?? zone.slots;
    const groupWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = computeNormalizedPlaceRanking(
      zone.groups,
      1,
      nations,
      year,
      competitionType,
      zone.confederation
    );
    const thirds = computeNormalizedPlaceRanking(
      zone.groups,
      2,
      nations,
      year,
      competitionType,
      zone.confederation
    );

    const excluded=zone.playoffExclusions ?? [];
    for (const [idx,rows] of standings.entries()) {
      if (excluded.includes(groupWinners[idx]) && rows[2]) {
        groupWinners[idx]=rows[1].nationId;
        const runnerIndex=runners.indexOf(rows[1].nationId);
        if(runnerIndex>=0) runners[runnerIndex]=rows[2].nationId;
      }
    }
    const remainingAfterWinners = Math.max(1, directCount - groupWinners.length);
    // 2002 WC UEFA: 9 group winners direct + 8 runners-up in 4 play-off ties + 1 runner-up to UEFA-AFC IC PO
    if (zone.groups.length === 9 && (zone.playoffBerths ?? 0) === 1 && remainingAfterWinners === 4 && runners.length >= 9) {
      const icRunner = runners[8];
      const poRunners = toNations(runners.slice(0, 8));
      const drawn = drawSeededGroups(
        poRunners,
        `${baseKey}_r2`,
        'UEFA Play-Offs',
        2,
        true,
        true,
        year,
        4,
        'Tie',
        playoffSeeding
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 4 UEFA Play-Off Ties + 1 Runner-Up to UEFA–AFC Play-Off',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...groupWinners],
        lockedPlayoffIds: [...(zone.lockedPlayoffIds ?? []), icRunner],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }

    if (year===2022 && zone.groups.length === 10 && remainingAfterWinners === 3) {
      const pathCount = remainingAfterWinners;
      const lockedWinners = groupWinners.slice(0, directCount);
      const unlNeed = Math.max(0, pathCount * 4 - runners.length);
      const unlPick = pickUnlPlayoffTeams(zone,
        unlNeed,
        new Set([...lockedWinners, ...runners,...excluded]),
        nations,
        linkedNationsLeague,
        thirds,
        year
      );
      const pathPool = toNations([...runners, ...unlPick.ids]).slice(0, pathCount * 4);
      const poSemis = buildSingleLegPlayoffPathSemis(
        pathPool,
        pathCount,
        baseKey,
        zone.name,
        'Path',
        playoffSeeding,
        year,
        unlPick.ids
      );
      return {
        ...zone,
        currentRound: 2,
        totalRounds: Math.max(totalRounds, 3),
        roundLabel: `Round 2/3: ${pathCount} Play-Off Path Semi-Finals (${runners.length} Runners-Up + ${unlPick.ids.length} via ${unlPick.sourceLabel})`,
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedWinners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedWinners],
        unlPlayoffIds: unlPick.ids,
        completedRounds,
        groups: poSemis.groups,
        drawPots: poSemis.drawPots,
        drawMethodLabel: poSemis.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }

    // e.g. WC 2006 (8 groups -> 13 spots: 8 winners + 2 best 2nd + 3 ties); WC 1998 (9 groups -> 14 spots: 9 + 1 best 2nd + 4 ties)
    const bestRunnersLockedCount = Math.max(0, 2 * remainingAfterWinners - runners.length);
    const bestRunnersLocked = runners.slice(0, bestRunnersLockedCount);
    const lockedDirect = [...groupWinners, ...bestRunnersLocked].slice(0, directCount);
    const tieCount = Math.max(1, directCount - lockedDirect.length);
    const remainingRunners = runners.slice(bestRunnersLockedCount);
    const tieEntrants = toNations([...remainingRunners, ...thirds]).slice(0, tieCount * 2);
    const drawn = drawSeededGroups(
      tieEntrants,
      `${baseKey}_r2`,
      'UEFA Play-Offs',
      2,
      true,
      true,
      year,
      tieCount,
      'Tie',
      playoffSeeding
    );
    return {
      ...zone,
      currentRound: 2,
      roundLabel:
        bestRunnersLockedCount > 0
          ? `Round 2: ${bestRunnersLockedCount} Best 2nd Qualified + ${tieCount} Play-Off Ties`
          : `Round 2: UEFA Two-Legged Play-Offs (${tieCount} Home & Away Ties)`,
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'UEFA_WC_32' && year===2022 && curRound === 2 && zone.isKnockoutTies) {
    const finals = buildSingleLegPlayoffPathFinals(standings.map((rows,i)=>zone.groups[i].walkoverWinnerId ? rows.filter(r=>r.nationId===zone.groups[i].walkoverWinnerId) : rows), baseKey, zone.name,hostSlots);
    return {
      ...zone,
      currentRound: 3,
      totalRounds: 3,
      roundLabel: `Round 3/3: ${finals.groups.length} UEFA Play-Off Path Finals (Winners Qualify)`,
      completedRounds,
      groups: finals.groups,
      drawPots: finals.drawPots,
      drawMethodLabel: finals.drawMethodLabel,
      isDoubleLeg: false,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'AFC_WC_32') {
    const directCount = zone.directSlots ?? zone.slots;
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const real=['mongolia','sri_lanka','bangladesh','malaysia','cambodia','guam'];
      if (year===2022 && wantsRecordedRound(zone,2) && tieWinners.length===6 &&
          real.every((id,i)=>zone.groups[i].nationIds.includes(id))) {
        const groups=asianGroups2022.map((ids,i)=>{
          const nationIds=ids.map(id=>real.includes(id)?tieWinners[real.indexOf(id)]:id);
          const name='Group '+'ABCDEFGH'[i];
          return {name,nationIds,matches:buildRoundRobinMatches(nationIds,baseKey+'_r2_'+i,'QUAL',name,zone.name,true)};
        });
        return {...zone,groups,completedRounds,byeTeamIds:[],currentRound:2,isDoubleLeg:true,isKnockoutTies:false,roundLabel:'Round 2 · eight groups'};
      }
      if (year === 2018 && wantsRecordedRound(zone,2) && tieWinners.length === 6 &&
          ['india','yemen','timor_leste','cambodia','chinese_taipei','sri_lanka'].every((id,i) => zone.groups[i].nationIds.includes(id))) {
        const [india,yemen,timor,cambodia,taiwan,bhutan] = tieWinners;
        const pools = [
          ['saudi_arabia','uae','palestine','malaysia',timor], ['australia','jordan','kyrgyzstan','tajikistan','bangladesh'],
          ['qatar','china','hong_kong','maldives',bhutan], ['iran','oman','turkmenistan','guam',india],
          ['japan','syria','singapore','afghanistan',cambodia], ['thailand','iraq','vietnam',taiwan,'indonesia'],
          ['south_korea','lebanon','kuwait','myanmar','laos'], ['uzbekistan','north_korea','philippines','bahrain',yemen],
        ];
        const groups = pools.map((ids,i) => {
          const name = 'Group ' + 'ABCDEFGH'[i];
          const matches = buildRoundRobinMatches(ids,baseKey+'_r2_'+i,'QUAL',name,zone.name,true);
          if (i === 6) {
            // RSSSF Group G, June 2015 to March 2016. Two fixtures per matchday.
            const schedule = ['4-3','1-2','4-1','3-0','0-4','2-3','4-2','1-0','3-1','2-0',
              '3-4','2-1','0-3','1-4','4-0','3-2','0-1','2-4','0-2','1-3'];
            for (const m of matches) {
              const index = schedule.indexOf(ids.indexOf(m.homeId!)+'-'+ids.indexOf(m.awayId!));
              m.matchday = 1 + Math.floor(index/2);
            }
            matches.sort((a,b) => a.matchday! - b.matchday!);
          }
          return {name,nationIds:ids,matches};
        });
        return {...zone,currentRound:2,roundLabel:'Second round · eight qualifying groups',completedRounds,
          groups,drawPots:[],byeTeamIds:[],isDoubleLeg:true,isKnockoutTies:false};
      }
      const gCount = r2Pool.length >= 36 ? 8 : Math.max(2, Math.round(r2Pool.length / 5));
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        `${zone.name} (Round 2)`,
        5,
        true,
        false,
        year,
        gCount
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups (${r2Pool.length} Teams -> Top 12 Advance)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const r3Pool = toNations(afcThirdRoundEntrants(zone.groups, nations, year, competitionType));
      if ([2018,2022].includes(year) && r3Pool.length===12 && zone.historicalDraws?.[3]===true) {
        return {...asianFinalRound(zone,nations,r3Pool.map(n=>n.id),true,year),completedRounds};
      }
      const drawn = drawSeededGroups(
        r3Pool,
        `${baseKey}_r3`,
        `${zone.name} (Final Groups)`,
        6,
        true,
        false,
        year,
        2
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: `Round 3: 2 Groups of 6 (Top ${Math.max(1, Math.floor(directCount / 2))} per Group Direct · 3rd to Playoff)`,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const perGrpLock = Math.max(1, Math.floor(directCount / 2));
      const directQuals = standings
        .flatMap((s) => s.slice(0, perGrpLock).map((r) => r.nationId))
        .slice(0, directCount);
      const contenders = standings.map((s) => s[perGrpLock]?.nationId).filter(Boolean) as string[];
      const r4Pool = toNations(contenders).slice(0, 2);
      const isSingleLegPo = year >= 2022;
      const pair = r4Pool.map((n) => n.id);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: isSingleLegPo
          ? 'Round 4: AFC Single-Leg Playoff (Winner to IC Playoff)'
          : 'Round 4: AFC Two-Legged Playoff (Winner to IC Playoff)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'AFC Playoff',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r4_0`, 'QUAL', 'AFC Playoff', zone.name, !isSingleLegPo),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: '3rd-Place Contenders', nationIds: pair }],
        drawMethodLabel: isSingleLegPo ? 'Single-Leg 4th-Round Playoff' : 'Two-Legged 4th-Round Playoff',
        isDoubleLeg: !isSingleLegPo,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'CAF_WC_32') {
    const directCount = zone.directSlots ?? zone.slots;
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = Math.max(4, Math.min(10, Math.round(r2Pool.length / 4)));
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        `${zone.name} (Round 2)`,
        4,
        true,
        false,
        year,
        gCount,
        'Group',
        nextRoundSeeding
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups of 4 (Group Winners to Final Play-Offs)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const ranked = rankStandingsOfGroups(zone.groups, nations, year, competitionType, zone.confederation);
      const tieCount = Math.max(2, directCount);
      const r3Pool = toNations(ranked).slice(0, tieCount * 2);
      const drawn = drawSeededGroups(
        r3Pool,
        `${baseKey}_r3`,
        'CAF Final Play-Offs',
        2,
        true,
        true,
        year,
        tieCount,
        'Tie',
        playoffSeeding
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: `Round 3: ${tieCount} Two-Legged CAF Play-Offs (Winners Qualify)`,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  const route=regionalPath(competitionType,year,zone);
  if (route) return advanceRegionalRoute(zone, route, completedRounds, standings, nations,year,competitionType);
  if (stageType === 'CONCACAF_HEX') {
    const steps = hexSteps(year);
    const step = steps[curRound];
    const byes = [...(zone.byeTeamIds ?? [])];
    if (curRound === 1) {
      const extras = standings.slice(steps[0].rows.length).map(table=>table[0].nationId);
      byes.unshift(...extras);
    }
    const historical = Boolean(step && wantsRecordedRound(zone,nextRound));
    const remaining = new Set(byes);
    const reserved = steps[curRound-1].carry?.split(' ').length ?? 0;
    // Named entrants join in the same slot order as the initial bye list.
    // In a customised field a swapped entrant inherits that seat.
    const entering = byes.slice(reserved);

    const seat = (slot:string) => {
      if (!isRoute(slot)) {
        const id = entering.shift();
        if (!id || !remaining.delete(id)) throw new Error('Missing CONCACAF entrant: '+slot);
        return id;
      }
      const i = Number(slot.slice(1))-1;
      if (slot.startsWith('b')) {
        const id = byes[i];
        if (!remaining.delete(id)) throw new Error('Missing CONCACAF bye: '+slot);
        return id;
      }
      const id = standings[i]?.[slot.startsWith('l') ? 1 : 0]?.nationId;
      if (!id) throw new Error('Undecided CONCACAF route: '+slot);
      return id;
    };
    const pools = step ? step.rows.map(row=>row.split(' ').map(seat)) :
      [standings.flatMap(table=>table.slice(0,2).map(r=>r.nationId))];
    const carry = step?.carry?.split(' ').map(seat) ?? [];
    const semis = nextRound === totalRounds-1;
    const ties = Boolean(step && !semis && !(year===2014 && nextRound===2));
    const names = step?.names;
    const label = step?.label ?? 'Hexagonal · six teams, home and away';
    const rows = step ? historical ? pools : freshHexDraw(pools,year,nextRound) : pools;
    const groups = rows.map((nationIds,i)=>{
      const name = !step ? 'CONCACAF Hexagonal' : names?.[i] ?? (ties ? 'Tie '+(i+1) : 'Group '+String.fromCharCode(65+i));
      const matches = buildRoundRobinMatches(nationIds,baseKey+'_r'+nextRound+'_'+i,'QUAL',name,zone.name,true);
      return {name,nationIds,matches,ruleHint:semis?'Top two advance to the Hexagonal':step?'Winner advances':undefined};
    });
    return {...zone, groups, completedRounds,currentRound:nextRound,
      roundLabel:'Round '+nextRound+' · '+label,isDoubleLeg:true,isKnockoutTies:ties,
      byeTeamIds:[...carry,...remaining],drawPots:[],
      drawMethodLabel:!step?'Top two from each semifinal group':historical?'Historical draw · simulated qualifiers':'Fresh draw'};
  }

  if (stageType === 'CONCACAF_WC_32') {
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = r2Pool.length >= 20 ? 6 : 3;
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        `${zone.name} (Round 2)`,
        4,
        true,
        false,
        year,
        gCount,
        'Group',
        nextRoundSeeding
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups (${r2Pool.length} Teams -> Top 6 to Hexagonal)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const ranked = rankStandingsOfGroups(zone.groups, nations, year, competitionType, zone.confederation);
      const hexTeams = toNations(ranked).slice(0, 6);
      const ids = hexTeams.map((t) => t.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: The Hexagonal (6-Team Home & Away League)',
        completedRounds,
        groups: [
          {
            name: 'CONCACAF Hexagonal',
            nationIds: ids,
            matches: buildRoundRobinMatches(
              ids,
              `q_${baseKey}_hex`,
              'QUAL',
              'CONCACAF Hexagonal',
              zone.name,
              true
            ),
          },
        ],
        drawPots: [{ potNumber: 1, label: 'Hexagonal Finalists', nationIds: ids }],
        drawMethodLabel: 'Final 6-Team Round-Robin League',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  if (stageType === 'OFC_WC_32') {
    if (curRound === 1) {
      const poolWinner = standings[0]?.[0]?.nationId ? [standings[0][0].nationId] : [];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...poolWinner]);
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        `${zone.name} (Round 2)`,
        4,
        false,
        false,
        year,
        2
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: 2 Groups of 4 (${r2Pool.length} Teams -> Group Winners to Final)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r3Pool = toNations(finalists).slice(0, 2);
      const drawn = drawSeededGroups(
        r3Pool,
        `${baseKey}_r3`,
        'OFC Final Tie',
        2,
        true,
        true,
        year
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: OFC Two-Legged Final (Winner to IC Playoff)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'EURO_QF_TIES' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
    const directCount = zone.directSlots ?? zone.slots;
    const neededEntrants = Math.max(4, Math.min(8, directCount * 2));
    const qfPool = toNations([...winners, ...runners]).slice(0, neededEntrants);
    const drawn = drawSeededGroups(
      qfPool,
      `${baseKey}_r2`,
      'Euro Quarter-Finals',
      2,
      true,
      true,
      year,
      Math.floor(qfPool.length / 2),
      'Tie',
      playoffSeeding
    );
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Round 2: Home & Away Quarter-Final Play-Off Ties',
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'EURO_PLAYOFF_16' && curRound === 1) {
    const directCount = zone.directSlots ?? zone.slots;
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = computeNormalizedPlaceRanking(
      zone.groups,
      1,
      nations,
      year,
      competitionType,
      zone.confederation
    );
    const thirds = computeNormalizedPlaceRanking(
      zone.groups,
      2,
      nations,
      year,
      competitionType,
      zone.confederation
    );

    const remAfterWinners = Math.max(1, directCount - winners.length);
    const bestRunnersLocked = Math.max(0, 2 * remAfterWinners - runners.length);
    const lockedDirect = [...winners, ...runners.slice(0, bestRunnersLocked)].slice(0, directCount);
    const tieCount = Math.max(1, directCount - lockedDirect.length);
    const tieEntrants = toNations([...runners.slice(bestRunnersLocked), ...thirds]).slice(0, tieCount * 2);
    const drawn = drawSeededGroups(
      tieEntrants,
      `${baseKey}_r2`,
      'Euro Two-Legged Play-Offs',
      2,
      true,
      true,
      year,
      tieCount,
      'Tie',
      playoffSeeding
    );
    return {
      ...zone,
      currentRound: 2,
      roundLabel:
        bestRunnersLocked > 0
          ? `Round 2: ${bestRunnersLocked} Best 2nd Qualified + ${tieCount} Two-Legged Play-Off Ties`
          : `Round 2: ${tieCount} Two-Legged Play-Off Ties (Runners-Up)`,
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'EURO_PLAYOFF_24' && curRound === 1) {
    const directCount = zone.directSlots ?? zone.slots;
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runnersRanked = computeNormalizedPlaceRanking(
      zone.groups,
      1,
      nations,
      year,
      competitionType,
      zone.confederation
    );
    const thirdsRanked = computeNormalizedPlaceRanking(
      zone.groups,
      2,
      nations,
      year,
      competitionType,
      zone.confederation
    );
    const fourthsRanked = computeNormalizedPlaceRanking(
      zone.groups,
      3,
      nations,
      year,
      competitionType,
      zone.confederation
    );

    if (year === 2028 && competitionType === 'EUROS' && zone.groups.length === 12) {
      const direct = [...winners,...runnersRanked.slice(0,8)];
      const overall = [...runnersRanked,...thirdsRanked,...fourthsRanked,
        ...computeNormalizedPlaceRanking(zone.groups,4,nations,year,competitionType,zone.confederation)];
      const reserved = overall.filter(id => EURO_2028_HOSTS.includes(id) && !direct.includes(id)).slice(0,2);
      const locked = [...direct,...reserved];
      const remaining = runnersRanked.slice(8).filter(id => !reserved.includes(id));
      const paths = 24 - locked.length;
      const twoLegs = paths === 4;
      const excluded = new Set([...locked,...remaining]);
      const eligible = new Set(zone.groups.flatMap(g => g.nationIds));
      for (const id of Object.keys(nations)) if (!eligible.has(id)) excluded.add(id);
      const picks = pickUnlPlayoffTeams(zone,paths*(twoLegs ? 2 : 4)-remaining.length,excluded,nations,linkedNationsLeague,overall,year);
      const entrants = toNations([...remaining,...picks.ids]);
      const draw = twoLegs ? drawSeededGroups(entrants,baseKey+'_po',zone.name,2,true,true,year,paths,'Tie',playoffSeeding)
        : buildSingleLegPlayoffPathSemis(entrants,paths,baseKey,zone.name,'Path',playoffSeeding,year);
      return {...zone,...draw,completedRounds,currentRound:2,totalRounds:twoLegs ? 2 : 3,
        lockedQualifiedIds:locked,qualifiedIds:locked,unlPlayoffIds:picks.ids,isKnockoutTies:true,isDoubleLeg:twoLegs,
        roundLabel:twoLegs ? 'Four home-and-away play-offs' : paths+' play-off paths · semi-finals'};
    }

    // Euro 2016: 9 groups -> Top 2 (18) + best 3rd (1) direct; remaining 8 thirds play 4 two-legged ties
    if ((zone.groups.length === 9 || zone.groups.length === 8) && directCount >= 22) {
      const topTwo = [...winners, ...runnersRanked];
      const remAfterTop2 = Math.max(1, directCount - topTwo.length);
      const bestThirdsLocked = Math.max(0, 2 * remAfterTop2 - thirdsRanked.length);
      const lockedDirect = [...topTwo, ...thirdsRanked.slice(0, bestThirdsLocked)].slice(0, directCount);
      const tieCount = Math.max(1, directCount - lockedDirect.length);
      const tieEntrants = toNations([...thirdsRanked.slice(bestThirdsLocked), ...fourthsRanked]).slice(0, tieCount * 2);
      const drawn = drawSeededGroups(
        tieEntrants,
        `${baseKey}_r2`,
        'Euro Two-Legged Play-Offs',
        2,
        true,
        true,
        year,
        tieCount,
        'Tie',
        playoffSeeding
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${bestThirdsLocked > 0 ? 'Best 3rd Direct + ' : ''}${tieCount} Two-Legged 3rd-Place Play-Offs`,
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }

    const pathCount = zone.groups.length >= 10 && directCount >= 24 ? 4 : 3;
    const targetLock = Math.max(0, directCount - pathCount);
    const directPool = [...winners, ...runnersRanked];
    const lockedDirect = directPool.slice(0, targetLock);
    const leftoverFromTop2 = directPool.slice(targetLock);
    const unlPick = pickUnlPlayoffTeams(zone,
      pathCount * 4,
      new Set(lockedDirect),
      nations,
      linkedNationsLeague,
      [...leftoverFromTop2, ...thirdsRanked, ...fourthsRanked],
      year
    );
    const poEntrants = toNations(unlPick.ids).slice(0, pathCount * 4);
    const poSemis = buildSingleLegPlayoffPathSemis(
      poEntrants,
      pathCount,
      baseKey,
      zone.name,
      'Path',
      playoffSeeding,
      year
    );
    return {
      ...zone,
      currentRound: 2,
      totalRounds: Math.max(totalRounds, 3),
      roundLabel: `Round 2/3: ${pathCount} Euro Play-Off Semi-Finals (via ${unlPick.sourceLabel})`,
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...lockedDirect],
      unlPlayoffIds: unlPick.ids,
      completedRounds,
      groups: poSemis.groups,
      drawPots: poSemis.drawPots,
      drawMethodLabel: poSemis.drawMethodLabel,
      isDoubleLeg: false,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'EURO_PLAYOFF_24' && curRound === 2 && zone.isKnockoutTies) {
    const finals = buildSingleLegPlayoffPathFinals(standings.map((rows,i)=>zone.groups[i].walkoverWinnerId ? rows.filter(r=>r.nationId===zone.groups[i].walkoverWinnerId) : rows), baseKey, zone.name,hostSlots);
    return {
      ...zone,
      currentRound: 3,
      totalRounds: 3,
      roundLabel: `Round 3/3: ${finals.groups.length} Euro Play-Off Path Finals (Winners Qualify)`,
      completedRounds,
      groups: finals.groups,
      drawPots: finals.drawPots,
      drawMethodLabel: finals.drawMethodLabel,
      isDoubleLeg: false,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'ASIAN_R2_R3' && curRound === 1) {
    const directCount = zone.directSlots ?? zone.slots;
    const winners = standings
      .map((s) => s[0])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const runnersRanked = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const restRanked: string[] = [];
    for (let rank = 2; rank <= 5; rank++) {
      const tier = standings
        .map((s) => s[rank])
        .filter(Boolean)
        .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
        .map((r) => r.nationId);
      restRanked.push(...tier);
    }
    const r2LockCount = Math.min(winners.length + 4, Math.max(8, directCount - 11));
    const directR2 = [...winners, ...runnersRanked].slice(0, r2LockCount);
    const directSet = new Set(directR2);
    const r3Candidates = [...winners, ...runnersRanked, ...restRanked].filter((id) => !directSet.has(id));
    const r3Size = Math.min(24, Math.floor(r3Candidates.length / 4) * 4);
    const gCount = Math.max(2, Math.floor(r3Size / 4));
    const drawn = drawSeededGroups(
      toNations(r3Candidates.slice(0, r3Size)),
      `${baseKey}_r2`,
      'AFC Asian Cup Third Round',
      4,
      true,
      false,
      year,
      gCount
    );
    return {
      ...zone,
      currentRound: 2,
      totalRounds: 2,
      roundLabel: `Round 2/2: Asian Cup Third Round — ${gCount} Groups of 4 (${directCount - directR2.length} Spots Left)`,
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directR2],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directR2],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'ASIAN_MULTI_24') {
    const directCount = zone.directSlots ?? zone.slots;
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const tieLosers = standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = Math.max(4, Math.floor(r2Pool.length / 4));
      const drawn = drawSeededGroups(
        r2Pool,
        `${baseKey}_r2`,
        'AFC Asian Cup Joint R2',
        4,
        true,
        false,
        year,
        gCount
      );
      return {
        ...zone,
        currentRound: 2,
        totalRounds: 3,
        roundLabel: `Round 2/3: ${gCount} Groups of 4 (${r2Pool.length} Teams · Top Direct to Asian Cup)`,
        byeTeamIds: [],
        r1LoserIds: tieLosers,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const winnersRanked = standings
        .map((s) => s[0])
        .filter(Boolean)
        .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
        .map((r) => r.nationId);
      const runnersRanked = standings
        .map((s) => s[1])
        .filter(Boolean)
        .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
        .map((r) => r.nationId);
      const restR2: string[] = [];
      for (let rank = 2; rank <= 4; rank++) {
        const tier = standings
          .map((s) => s[rank])
          .filter(Boolean)
          .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
          .map((r) => r.nationId);
        restR2.push(...tier);
      }
      const maxR2Direct = Math.max(winnersRanked.length, directCount - 6);
      const r2Direct = [...winnersRanked, ...runnersRanked].slice(0, maxR2Direct);
      const r2Set = new Set(r2Direct);
      const remainingPool = [
        ...[...winnersRanked, ...runnersRanked, ...restR2].filter((id) => !r2Set.has(id)),
        ...(zone.r1LoserIds ?? []).filter((id) => !r2Set.has(id)),
      ];
      const r3Size = Math.min(24, Math.floor(remainingPool.length / 4) * 4);
      const gCount = Math.max(2, Math.floor(r3Size / 4));
      const drawn = drawSeededGroups(
        toNations(remainingPool.slice(0, r3Size)),
        `${baseKey}_r3`,
        'AFC Asian Cup Third Round',
        4,
        true,
        false,
        year,
        gCount
      );
      const needFromR3 = Math.max(1, directCount - r2Direct.length);
      const taggedGroups =
        gCount === needFromR3
          ? drawn.groups.map((g) => ({ ...g, directSlots: 1, ruleHint: 'Group Winner Qualifies' }))
          : drawn.groups;
      return {
        ...zone,
        currentRound: 3,
        totalRounds: 3,
        roundLabel: `Round 3/3: ${gCount} Groups of 4 (${needFromR3} Final Asian Cup Spots)`,
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...r2Direct],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...r2Direct],
        completedRounds,
        groups: taggedGroups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  if (stageType === 'GOLD_2023_PATHS' && curRound === 1) {
    const winners = standings
      .map((s) => s[0])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const runners = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const thirds = standings
      .map((s) => s[2])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const directR1 = [...winners, ...runners.slice(0, 4)];
    const prelimFinalPool = [...runners.slice(4), ...thirds].slice(0, 6);
    const drawn = drawSeededGroups(
      toNations(prelimFinalPool),
      `${baseKey}_r2`,
      'CONCACAF Gold Cup Prelims',
      2,
      false,
      true,
      year,
      3,
      'Prelim Tie'
    );
    return {
      ...zone,
      currentRound: 2,
      totalRounds: 2,
      roundLabel: 'Round 2/2: 3 Gold Cup Play-Off Finals (3 Winners Qualify)',
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directR1],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directR1],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: 'Single-Leg Gold Cup Play-Off Finals',
      isDoubleLeg: false,
      isKnockoutTies: true,
    };
  }

  if (
    (stageType === 'AFCON_MULTI' || stageType === 'ASIAN_MULTI' || stageType === 'GOLD_MULTI') &&
    curRound === 1
  ) {
    const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
    const gCount = Math.max(3, Math.floor(r2Pool.length / 4));
    const drawn = drawSeededGroups(
      r2Pool,
      `${baseKey}_r2`,
      `${zone.name} (Group Stage)`,
      4,
      true,
      false,
      year,
      gCount
    );
    return {
      ...zone,
      currentRound: 2,
      roundLabel: `Round 2: ${gCount} Groups of 4 (${r2Pool.length} Teams)`,
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  // Historical Expansion Era (1979–1994) & Classic Post-War (1966–1978) transitions
  if (stageType === 'CAF_KO_4ROUND') {
    const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
    const tieCount = Math.max(2, Math.floor(pool.length / 2));
    const drawn = drawSeededGroups(
      pool.slice(0, tieCount * 2),
      `${baseKey}_r${nextRound}`,
      nextRound >= totalRounds ? 'CAF Final Qualifying Ties' : `${zone.name} (Round ${nextRound})`,
      2,
      true,
      true,
      year,
      tieCount,
      'Tie'
    );
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel:
        nextRound >= totalRounds
          ? `Final Round: ${tieCount} Two-Legged Knockout Ties (Winners Qualify)`
          : `Round ${nextRound}: ${tieCount} Two-Legged Knockout Ties (${pool.length} Teams)`,
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'CAF_KO_FINAL_GROUP') {
    const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
    if (nextRound >= totalRounds || pool.length <= 3) {
      const ids = pool.map((t) => t.id);
      return {
        ...zone,
        currentRound: totalRounds,
        roundLabel: `Final Round: ${ids.length}-Team Double Round-Robin Group (Winner Qualifies)`,
        byeTeamIds: [],
        completedRounds,
        groups: [
          {
            name: 'CAF Final Group',
            nationIds: ids,
            matches: buildRoundRobinMatches(ids, `q_${baseKey}_fg`, 'QUAL', 'CAF Final Group', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: 'Final Group Contenders', nationIds: ids }],
        drawMethodLabel: 'Final 3-Team Double Round-Robin',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    // Carry the unpaired team forward in older saves with an odd field.
    const bye = pool.length % 2 ? pool.pop()?.id : undefined;
    const tieCount = pool.length / 2;
    const drawn = drawSeededGroups(
      pool.slice(0, tieCount * 2),
      `${baseKey}_r${nextRound}`,
      `${zone.name} (Round ${nextRound})`,
      2,
      true,
      true,
      year,
      tieCount,
      'Tie'
    );
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel: `Round ${nextRound}: ${tieCount} Two-Legged Knockout Ties (${pool.length} Teams)`,
      byeTeamIds: bye ? [bye] : [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'CAF_1990') {
    const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
    if (nextRound === totalRounds) {
      const winners = recordedWinners ?? standings.flatMap(rows=>rows.slice(0,1).map(r=>r.nationId));
      if (wantsRecordedRound(zone,3) && winners.length===4) {
        const groups=[[winners[0],winners[1]],[winners[2],winners[3]]].map((nationIds,i)=>{
          const name='Final tie '+(i+1);
          return {name,nationIds,matches:buildRoundRobinMatches(nationIds,baseKey+'_final_'+i,'QUAL',name,zone.name,true)};
        });
        return {...zone,groups,currentRound:3,completedRounds,byeTeamIds:[],isDoubleLeg:true,isKnockoutTies:true,
          roundLabel:'Final qualifying ties',drawPots:[]};
      }
      const tieCount = Math.max(2, Math.floor(winners.length / 2));
      const drawn = drawSeededGroups(
        toNations(winners).slice(0, tieCount * 2),
        `${baseKey}_r${nextRound}`,
        'CAF Final Play-Offs',
        2,
        true,
        true,
        year,
        tieCount,
        'Tie'
      );
      return {
        ...zone,
        currentRound: nextRound,
        roundLabel: `Final Round: ${tieCount} Two-Legged Play-Off Ties (Winners Qualify)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    if (year === 1990 && curRound === 1 && wantsRecordedRound(zone,2)) {
      const pools = [['algeria','ivory_coast',tieWinners[1],tieWinners[4]],
        ['egypt','kenya',tieWinners[3],tieWinners[5]], ['cameroon','nigeria',tieWinners[0],tieWinners[7]],
        ['morocco',zone.byeTeamIds![7],tieWinners[2],tieWinners[6]]];
      const groups = pools.map((ids,i) => {
        const name = 'Group ' + 'ABCD'[i];
        return {name,nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+'_r2_'+i,'QUAL',name,zone.name,true)};
      });
      return {...zone,currentRound:2,completedRounds,groups,byeTeamIds:[],drawPots:[],isKnockoutTies:false,roundLabel:'Second round · four groups'};
    }
    if (pool.length <= 16 && (nextRound === totalRounds - 1 || totalRounds === 3)) {
      const gCount = 4;
      const drawn = drawSeededGroups(pool, `${baseKey}_r${nextRound}`, `${zone.name} (Group Stage)`, 4, true, false, year, gCount);
      return {
        ...zone,
        currentRound: nextRound,
        roundLabel: `Round ${nextRound}: 4 Groups of 4 (Winners to Final Play-Off Ties)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    const tieCount = Math.max(8, Math.floor(pool.length / 2));
    const drawn = drawSeededGroups(
      pool.slice(0, tieCount * 2),
      `${baseKey}_r${nextRound}`,
      `${zone.name} (Round ${nextRound})`,
      2,
      true,
      true,
      year,
      tieCount,
      'Tie'
    );
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel: `Round ${nextRound}: ${tieCount} Knockout Ties (-> 4 Groups of 4)`,
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'CAF_1994' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const pool = toNations([...winners, ...runners]).slice(0, 9);
    const drawn = drawSeededGroups(pool, `${baseKey}_r2`, 'CAF Final Round', 3, true, false, year, 3);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 3 Groups of 3 (Group Winners Qualify)',
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'AFC_1986') {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    if (curRound === 1) {
      const tieCount = Math.max(2, Math.floor(winners.length / 2));
      const drawn = drawSeededGroups(
        toNations(winners).slice(0, tieCount * 2),
        `${baseKey}_r2`,
        'AFC Zone Semi-Finals',
        2,
        true,
        true,
        year,
        tieCount,
        'Zone Semi'
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${tieCount} Two-Legged Zone Semi-Finals`,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const tieCount = Math.max(1, Math.min(zone.directSlots ?? 2, Math.floor(winners.length / 2)));
      const drawn = drawSeededGroups(
        toNations(winners).slice(0, tieCount * 2),
        `${baseKey}_r3`,
        'AFC Zone Finals',
        2,
        true,
        true,
        year,
        tieCount,
        'Zone Final'
      );
      return {
        ...zone,
        currentRound: 3,
        roundLabel: `Final Round: ${tieCount} Two-Legged Zone Finals (Winners Qualify)`,
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'AFC_1994' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const finalIds = toNations([...winners, ...runners]).slice(0, 6).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 6-Team Round-Robin League (Top 2 Qualify)',
      completedRounds,
      groups: [
        {
          name: 'AFC Final Round',
          nationIds: finalIds,
          matches: buildRoundRobinMatches(finalIds, `q_${baseKey}_fr`, 'QUAL', 'AFC Final Round', zone.name, false),
        },
      ],
      drawPots: [{ potNumber: 1, label: '6 Group Winners', nationIds: finalIds }],
      drawMethodLabel: 'Final 6-Team Round-Robin Pool',
      isDoubleLeg: false,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CONCACAF_1986') {
    const firsts = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...firsts]);
    if (nextRound >= totalRounds) {
      const runners = zone.groups.length === 3 ? [] : standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
      const ids = toNations([...firsts, ...runners]).slice(0, 3).map((n) => n.id);
      return {
        ...zone,
        currentRound: totalRounds,
        roundLabel: 'Final Round: 3-Team Championship Group',
        byeTeamIds: [],
        completedRounds,
        groups: [
          {
            name: 'CONCACAF Final Round',
            nationIds: ids,
            matches: buildRoundRobinMatches(ids, `q_${baseKey}_fr`, 'QUAL', 'CONCACAF Final Round', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: '3 Semifinal Group Winners', nationIds: ids }],
        drawMethodLabel: 'Final 3-Team Double Round-Robin',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (nextRound === totalRounds - 1) {
      const drawn = drawSeededGroups(pool.slice(0, 9), `${baseKey}_r${nextRound}`, 'CONCACAF Group Stage', 3, true, false, year, 3);
      return {
        ...zone,
        currentRound: nextRound,
        roundLabel: `Round ${nextRound}: 3 Groups of 3 (Group Winners to Final Round)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    const tieCount = Math.max(4, Math.floor(pool.length - 9));
    const slice = pool.slice(pool.length - tieCount * 2);
    const byes = pool.slice(0, pool.length - tieCount * 2);
    const drawn = drawSeededGroups(slice, `${baseKey}_r${nextRound}`, `${zone.name} (Round ${nextRound})`, 2, true, true, year, tieCount, 'Tie');
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel: `Round ${nextRound}: ${tieCount} Preliminary Knockout Ties (${byes.length} Byes)`,
      byeTeamIds: byes.map((b) => b.id),
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'CONCACAF_1994') {
    const firsts = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...firsts]);
    if (nextRound >= totalRounds) {
      const seconds = standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
      const ids = toNations([...firsts, ...seconds]).slice(0, 4).map((n) => n.id);
      return {
        ...zone,
        currentRound: totalRounds,
        roundLabel: 'Final Round: 4-Team Double Round-Robin Group',
        byeTeamIds: [],
        completedRounds,
        groups: [
          {
            name: 'CONCACAF Final 4',
            nationIds: ids,
            matches: buildRoundRobinMatches(ids, `q_${baseKey}_f4`, 'QUAL', 'CONCACAF Final 4', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: '4 Finalists', nationIds: ids }],
        drawMethodLabel: 'Final 4-Team Home & Away Pool',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (nextRound === totalRounds - 1) {
      const drawn = drawSeededGroups(pool.slice(0, 8), `${baseKey}_r${nextRound}`, 'CONCACAF Second Round', 4, true, false, year, 2);
      return {
        ...zone,
        currentRound: nextRound,
        roundLabel: `Round ${nextRound}: 2 Groups of 4 (Top 2 Advance to Final 4)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    const tieCount = Math.max(4, pool.length - 8);
    const slice = pool.slice(pool.length - tieCount * 2);
    const byes = pool.slice(0, pool.length - tieCount * 2);
    const drawn = drawSeededGroups(slice, `${baseKey}_r${nextRound}`, `${zone.name} (Round ${nextRound})`, 2, true, true, year, tieCount, 'Tie');
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel: `Round ${nextRound}: ${tieCount} Knockout Ties (${byes.length} Byes)`,
      byeTeamIds: byes.map((b) => b.id),
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'UEFA_1986' && curRound === 1) {
    const directWinners: string[] = [];
    const uefaPoEntrants: string[] = [];
    const icPoEntrants: string[] = [];
    zone.groups.forEach((g, idx) => {
      const s = standings[idx] ?? [];
      const dSlots = g.directSlots ?? (g.nationIds.length >= 5 ? 2 : 1);
      for (let i = 0; i < dSlots; i++) {
        if (s[i]?.nationId) directWinners.push(s[i].nationId);
      }
      if ((g.playoffSlots ?? 0) > 0 && s[dSlots]?.nationId) {
        uefaPoEntrants.push(s[dSlots].nationId);
      }
      if ((g.interconfedPlayoffSlots ?? 0) > 0 && s[dSlots]?.nationId) {
        icPoEntrants.push(s[dSlots].nationId);
      }
    });
    const poPair = toNations(uefaPoEntrants).slice(0, 2).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Round 2: UEFA Two-Legged Play-Off (Group 1 & Group 5 Runners-Up)',
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directWinners],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directWinners],
      lockedPlayoffIds: [...(zone.lockedPlayoffIds ?? []), ...icPoEntrants],
      completedRounds,
      groups: poPair.length === 2
        ? [
            {
              name: 'UEFA Play-Off Tie',
              nationIds: poPair,
              matches: buildRoundRobinMatches(poPair, `${baseKey}_r2_po`, 'QUAL', 'UEFA Play-Off Tie', zone.name, true),
              directSlots: 1,
              ruleHint: 'Winner qualifies · Loser eliminated',
            },
          ]
        : [],
      drawPots: [{ potNumber: 1, label: 'Play-Off Runners-Up', nationIds: poPair }],
      drawMethodLabel: 'Group 1 & 5 Runners-Up Home & Away Tie',
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'CONMEBOL_1986' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const playOffPool: string[] = [];
    zone.groups.forEach((g, idx) => {
      const s = standings[idx] ?? [];
      const dSlots = g.directSlots ?? 1;
      const pSlots = g.playoffSlots ?? (idx === 0 && g.nationIds.length >= 4 ? 2 : 1);
      for (let i = 0; i < pSlots; i++) {
        const nid = s[dSlots + i]?.nationId;
        if (nid && !playOffPool.includes(nid)) playOffPool.push(nid);
      }
    });
    const nonWinners = rankStandingsOfGroups(zone.groups, nations, year, competitionType, zone.confederation).filter(
      (id) => !winners.includes(id)
    );
    for (const id of nonWinners) {
      if (playOffPool.length >= 4) break;
      if (!playOffPool.includes(id)) playOffPool.push(id);
    }
    const poIds = playOffPool.slice(0, 4);
    if (totalRounds >= 3 && poIds.length === 4) {
      const semiA = [poIds[0], poIds[3]];
      const semiB = [poIds[1], poIds[2]];
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: CONMEBOL Play-Off Semifinals (Home & Away)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
        completedRounds,
        groups: [
          {
            name: 'CONMEBOL PO Semi A',
            nationIds: semiA,
            matches: buildRoundRobinMatches(semiA, `${baseKey}_r2_0`, 'QUAL', 'CONMEBOL PO Semi A', zone.name, true),
          },
          {
            name: 'CONMEBOL PO Semi B',
            nationIds: semiB,
            matches: buildRoundRobinMatches(semiB, `${baseKey}_r2_1`, 'QUAL', 'CONMEBOL PO Semi B', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: '4 Play-Off Contenders', nationIds: poIds }],
        drawMethodLabel: 'CONMEBOL 2-Round Play-Off Ties',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    const drawn = drawSeededGroups(
      toNations(poIds),
      `${baseKey}_r2`,
      'CONMEBOL Play-Off Round',
      4,
      false,
      false,
      year,
      1,
      'Play-Off Group'
    );
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Round 2: CONMEBOL Runners-Up Play-Off Pool (Winner Qualifies)',
      lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
      qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: false,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CONMEBOL_1986' && curRound === 2 && totalRounds >= 3) {
    const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pair = finalists.slice(0, 2);
    return {
      ...zone,
      currentRound: 3,
      roundLabel: 'Final Round: CONMEBOL Play-Off Final (Winner Qualifies)',
      completedRounds,
      groups: pair.length === 2
        ? [
            {
              name: 'CONMEBOL Play-Off Final',
              nationIds: pair,
              matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'CONMEBOL Play-Off Final', zone.name, true),
            },
          ]
        : [],
      drawPots: [{ potNumber: 1, label: 'CONMEBOL PO Finalists', nationIds: pair }],
      drawMethodLabel: 'Two-Legged Play-Off Final',
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'ASIA_OFC_CLASSIC' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const finalIds = toNations([...winners, ...runners]).slice(0, 4).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 4-Team Asia-Oceania Final Group',
      completedRounds,
      groups: [
        {
          name: 'Asia-Oceania Final Group',
          nationIds: finalIds,
          matches: buildRoundRobinMatches(finalIds, `q_${baseKey}_fr`, 'QUAL', 'Asia-Oceania Final Group', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: '4 Zonal Winners', nationIds: finalIds }],
      drawMethodLabel: 'Final 4-Team Home & Away Pool',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  // === AUTHENTIC OFC HISTORICAL FORMATS (1990–2022) ===
  if (stageType === 'OFC_1990' && curRound === 1) {
    const r1Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...r1Winners]).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 3-Team Double Round-Robin Group (Winner to IC Play-Off)',
      byeTeamIds: [],
      completedRounds,
      groups: [
        {
          name: 'OFC Final Group',
          nationIds: pool,
          matches: buildRoundRobinMatches(pool, `q_${baseKey}_fr`, 'QUAL', 'OFC Final Group', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: 'R2 OFC Finalists', nationIds: pool }],
      drawMethodLabel: '3-Team Home & Away Group',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'OFC_TWO_GROUPS_FINAL' && curRound === 1) {
    if (zone.groups.length===1 && zone.byeTeamIds?.length) {
      const ids=[...zone.byeTeamIds,...standings[0].slice(0,2).map(r=>r.nationId)];
      return {...zone,currentRound:2,completedRounds,byeTeamIds:[],roundLabel:'OFC final group',
        groups:[{name:'Final group',nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+'_final','QUAL','Final group',zone.name,false)}]};
    }
    const gWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pair = toNations(gWinners).slice(0, 2).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: Two-Legged OFC Final (Winner to IC Play-Off)',
      completedRounds,
      groups: pair.length === 2
        ? [
            {
              name: 'OFC Final Tie',
              nationIds: pair,
              matches: buildRoundRobinMatches(pair, `${baseKey}_r2_0`, 'QUAL', 'OFC Final Tie', zone.name, true),
            },
          ]
        : [],
      drawPots: [{ potNumber: 1, label: 'OFC Group Winners', nationIds: pair }],
      drawMethodLabel: 'Two-Legged OFC Championship Final',
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'OFC_1998') {
    if (curRound === 1) {
      const melWinner = standings[0]?.[0]?.nationId;
      const polyWinner = standings[1]?.[0]?.nationId;
      const topRanked = rankStandingsOfGroups(zone.groups, nations, year, competitionType, zone.confederation);
      const prelimAdv = [melWinner, polyWinner].filter(Boolean) as string[];
      for (const id of topRanked) {
        if (prelimAdv.length >= 2) break;
        if (!prelimAdv.includes(id)) prelimAdv.push(id);
      }
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...prelimAdv]);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, `${zone.name} (Second Round)`, 3, true, false, year, 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 2 Groups of 3 Double Round-Robin (Winners to Final)',
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(finalists).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Final Round: Two-Legged OFC Final (Winner to AFC–OFC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'OFC Final Tie',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'OFC Final Tie', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'OFC Group Winners', nationIds: pair }],
        drawMethodLabel: 'Two-Legged OFC Final',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'OFC_2006') {
    if (curRound === 1) {
      const topTwoEach = standings.flatMap((s) => s.slice(0, 2).map((r) => r.nationId));
      const r2Ids = toNations([...(zone.byeTeamIds ?? []), ...topTwoEach]).slice(0, 6).map((n) => n.id);
      const cup=completedTournaments.find(x=>x.type==='OFC_CUP'&&ofcSeries(x));
      const pool:TournamentGroup={name:'OFC Second Round Group',nationIds:r2Ids,
        matches:buildRoundRobinMatches(r2Ids, `${baseKey}_r2_0`, 'QUAL', 'OFC Second Round Group', zone.name, false)};
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 6-Team OFC Nations Cup Pool (Top 2 to Two-Legged Final)',
        byeTeamIds: [],
        completedRounds,
        groups: [cup?sharedPool(pool,cup.groups[0],cup):pool],
        drawPots: [{ potNumber: 1, label: 'OFC Nations Cup 6', nationIds: r2Ids }],
        drawMethodLabel: '6-Team Single Round-Robin Stage',
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const pair = standings[0]?.slice(0, 2).map((r) => r.nationId) ?? [];
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Final Round: Two-Legged OFC Final (Winner to IC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'OFC Final Tie',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'OFC Final Tie', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'OFC Top 2', nationIds: pair }],
        drawMethodLabel: 'Two-Legged OFC Final',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'OFC_2010' && curRound === 1) {
    const medalists = rankStandingsOfGroups(zone.groups, nations, year, competitionType, zone.confederation).slice(0, 3);
    const r2Ids = toNations([...(zone.byeTeamIds ?? []), ...medalists]).slice(0, 4).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 2008 OFC Nations Cup 4-Team Double RR (Winner to AFC–OFC PO)',
      byeTeamIds: [],
      completedRounds,
      groups: [
        {
          name: 'OFC Nations Cup Pool',
          nationIds: r2Ids,
          matches: buildRoundRobinMatches(r2Ids, `${baseKey}_r2_0`, 'QUAL', 'OFC Nations Cup Pool', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: 'OFC Final 4', nationIds: r2Ids }],
      drawMethodLabel: '4-Team Double Round-Robin Group',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'OFC_2014') {
    if (curRound === 1) {
      const r1Winner = standings[0]?.[0]?.nationId ? [standings[0][0].nationId] : [];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...r1Winner]);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, 'OFC Nations Cup (Round 2)', 4, false, false, year, 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 2012 OFC Nations Cup (2 Groups of 4 · Top 2 to Final Stage)',
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const semiFour = standings.flatMap((s) => s.slice(0, 2).map((r) => r.nationId)).slice(0, 4);
      const ids = toNations(semiFour).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Final Round: 4-Team Double Round-Robin Pool (Winner to CONCACAF–OFC PO)',
        completedRounds,
        groups: [
          {
            name: 'OFC Third Round Group',
            nationIds: ids,
            matches: buildRoundRobinMatches(ids, `${baseKey}_r3_0`, 'QUAL', 'OFC Third Round Group', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: '4 Finalists', nationIds: ids }],
        drawMethodLabel: '4-Team Double Round-Robin League',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  if (stageType === 'OFC_2018') {
    if (curRound === 1) {
      const r1Winner = standings[0]?.[0]?.nationId ? [standings[0][0].nationId] : [];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...r1Winner]);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, 'OFC Nations Cup (Round 2)', 4, false, false, year, 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 2016 OFC Nations Cup (2 Groups of 4 · Top 3 Advance)',
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: false,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const topThreeEach = standings.flatMap((s) => s.slice(0, 3).map((r) => r.nationId)).slice(0, 6);
      const r3Pool = toNations(topThreeEach);
      const drawn = drawSeededGroups(r3Pool, `${baseKey}_r3`, `${zone.name} (Round 3)`, 3, true, false, year, 2);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: 2 Groups of 3 Double Round-Robin (Winners to Final)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(finalists).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: 'Final Round: Two-Legged OFC Final (Winner to CONMEBOL–OFC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'OFC Final Tie',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r4_0`, 'QUAL', 'OFC Final Tie', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'OFC Finalists', nationIds: pair }],
        drawMethodLabel: 'Two-Legged OFC Final',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'OFC_2022') {
    if (curRound === 1) {
      const a1 = standings[0]?.[0]?.nationId;
      const a2 = standings[0]?.[1]?.nationId;
      const b1 = standings[1]?.[0]?.nationId;
      const b2 = standings[1]?.[1]?.nationId;
      const semis = [
        { name: 'OFC Semi-Final 1', ids: [a1, b2].filter(Boolean) as string[] },
        { name: 'OFC Semi-Final 2', ids: [b1, a2].filter(Boolean) as string[] },
      ].filter((s) => s.ids.length === 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: OFC Single-Leg Semi-Finals (Qatar)',
        completedRounds,
        groups: semis.map((s, idx) => ({
          name: s.name,
          nationIds: s.ids,
          matches: buildRoundRobinMatches(s.ids, `${baseKey}_r2_${idx}`, 'QUAL', s.name, zone.name, false),
        })),
        drawPots: [{ potNumber: 1, label: '4 Semi-Finalists', nationIds: semis.flatMap((s) => s.ids) }],
        drawMethodLabel: 'Single-Leg Semi-Finals',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const finalists = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const pair = toNations(finalists).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: Single-Leg OFC Final (Winner to CONCACAF–OFC Play-Off)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'OFC Final',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'OFC Final', zone.name, false),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'OFC Finalists', nationIds: pair }],
        drawMethodLabel: 'Single-Leg OFC Final',
        isDoubleLeg: false,
        isKnockoutTies: true,
      };
    }
  }

  // === AUTHENTIC CAF 1998–2018 FORMATS ===
  if (stageType === 'CAF_KO_TO_5GROUPS' && curRound === 1) {
    const winners = standings.map(rows => rows.find(r => !zone.postTieWithdrawals?.includes(r.nationId))?.nationId).filter(Boolean) as string[];
    const pool = toNations([...(zone.byeTeamIds ?? []), ...winners]);
    if (year === 2006 && wantsRecordedRound(zone,2) && winners.length === 21) {
      // Each preliminary tie supplies its winner to the recorded group berth.
      const pools = [
        [winners[4], 'senegal', winners[2], winners[14], winners[0], winners[18]],
        [winners[19], 'dr_congo', 'south_africa', winners[20], winners[11], winners[8]],
        ['ivory_coast', 'cameroon', 'egypt', winners[5], winners[9], winners[1]],
        [winners[13], 'nigeria', winners[10], winners[12], winners[7], winners[16]],
        ['tunisia', 'morocco', winners[17], winners[6], winners[3], winners[15]],
      ];
      const groups = pools.map((ids,index) => {
        const name = 'Group ' + (index + 1);
        return {name,nationIds:ids,matches:buildRoundRobinMatches(ids,baseKey+'_r2_'+index,'QUAL',name,zone.name,true)};
      });
      return {...zone,groups,completedRounds,currentRound:2,byeTeamIds:[],drawPots:[],
        roundLabel:'Final round · five group winners qualify',isDoubleLeg:true,isKnockoutTies:false};
    }
    const grpSize = Math.max(4, Math.ceil(pool.length / 5));
    const drawn = drawSeededGroups(pool, `${baseKey}_r2`, `${zone.name} (Final Groups)`, grpSize, true, false, year, 5);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: `Final Round: 5 Groups of ${grpSize} (Group Winners Qualify)`,
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CAF_2010') {
    if (curRound === 1 && zone.isKnockoutTies) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const gCount = Math.min(12, Math.max(8, Math.round(r2Pool.length / 4)));
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, `${zone.name} (Second Round)`, 4, true, false, year, gCount);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${gCount} Groups of 4 (12 Winners + 8 Best 2nd Advance)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings
      .map((s) => s[1])
      .filter(Boolean)
      .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
      .map((r) => r.nationId);
    const final20 = toNations([...winners, ...runners]).slice(0, 20);
    const drawn = drawSeededGroups(final20, `${baseKey}_r${nextRound}`, 'CAF Final Groups', 4, true, false, year, 5);
    return {
      ...zone,
      currentRound: nextRound,
      roundLabel: 'Final Round: 5 Groups of 4 (Group Winners Qualify)',
      byeTeamIds: [],
      completedRounds,
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CAF_2018') {
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const tieCount = Math.floor(r2Pool.length / 2);
      const drawn = drawSeededGroups(
        r2Pool.slice(0, tieCount * 2),
        `${baseKey}_r2`,
        'CAF Second Round',
        2,
        true,
        true,
        year,
        tieCount,
        'R2 Tie'
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: `Round 2: ${tieCount} Two-Legged Knockout Ties (${r2Pool.length} Teams -> 20 Advance)`,
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const r2Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const final20 = toNations(r2Winners).slice(0, 20);
      const drawn = drawSeededGroups(final20, `${baseKey}_r3`, 'CAF Final Round (5 Groups of 4)', 4, true, false, year, 5);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: 5 Groups of 4 Double Round-Robin (Winners Qualify)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  // === AUTHENTIC AFC 1998–2014 FORMATS ===
  if (stageType === 'AFC_1998' || stageType === 'AFC_2002') {
    if (curRound === 1) {
      const r1Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations(r1Winners).slice(0, 10);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, `${zone.name} (Final Round)`, 5, true, false, year, 2);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 2 Groups of 5 (Group Winners Qualify · 2nd to AFC Play-Off)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const runners = standings.map((s) => s[1]?.nationId).filter(Boolean) as string[];
      const pair = toNations(runners).slice(0, 2).map((n) => n.id);
      const is1998 = stageType === 'AFC_1998';
      return {
        ...zone,
        currentRound: 3,
        roundLabel: is1998
          ? 'Round 3: Single-Leg Play-Off (Winner Qualifies Direct · Loser to AFC–OFC PO)'
          : 'Round 3: Two-Legged Play-Off (Winner to UEFA–AFC IC Play-Off)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...winners],
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'AFC Runners-Up Playoff',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'AFC Runners-Up Playoff', zone.name, !is1998),
                directSlots: is1998 ? 1 : 0,
                interconfedPlayoffSlots: 1,
                ruleHint: is1998 ? 'Winner Direct · Loser IC PO' : 'Winner to UEFA–AFC IC PO',
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'AFC Group Runners-Up', nationIds: pair }],
        drawMethodLabel: is1998 ? 'Single-Leg Neutral-Venue Playoff' : 'Home & Away Playoff Tie',
        isDoubleLeg: !is1998,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'AFC_2006') {
    if (curRound === 1) {
      const tieWinners = standings.map((rows,i) => rows.find(r => zone.groups[i].nationIds.includes(r.nationId))?.nationId).filter(Boolean) as string[];
      if (zone.withdrawnIds?.includes('guam') && zone.withdrawnIds.includes('nepal')) {
        const losers = standings.flatMap((rows,i) => rows.filter(r => zone.groups[i].nationIds.includes(r.nationId)).slice(1));
        losers.sort((a,b) => b.points-a.points || b.gd-a.gd || b.gf-a.gf);
        if (losers[0]) tieWinners.push(losers[0].nationId);
      }
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, `${zone.name} (Second Round)`, 4, true, false, year, 8);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 8 Groups of 4 (Group Winners to Third Round)',
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const r2Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r3Pool = toNations(r2Winners).slice(0, 8);
      const drawn = drawSeededGroups(r3Pool, `${baseKey}_r3`, `${zone.name} (Third Round)`, 4, true, false, year, 2);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: 2 Groups of 4 (Top 2 Each Qualify · 3rd to Round 4 Play-Off)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const directQuals = standings.flatMap((s) => s.slice(0, 2).map((r) => r.nationId)).slice(0, 4);
      const thirds = standings.map((s) => s[2]?.nationId).filter(Boolean) as string[];
      const pair = toNations(thirds).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: 'Round 4: AFC Two-Legged Play-Off (Winner to CONCACAF–AFC IC Play-Off)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'AFC 5th-Place Playoff',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r4_0`, 'QUAL', 'AFC 5th-Place Playoff', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: '3rd-Place Contenders', nationIds: pair }],
        drawMethodLabel: 'Home & Away 5th-Place Playoff',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'AFC_2010_14') {
    if (curRound === 1) {
      const tieWinners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const r2Pool = toNations([...(zone.byeTeamIds ?? []), ...tieWinners]);
      const drawn = drawSeededGroups(r2Pool, `${baseKey}_r2`, `${zone.name} (Round 3 Groups)`, 4, true, false, year, 5);
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 5 Groups of 4 Double Round-Robin (Top 2 Each Advance)',
        byeTeamIds: [],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 2) {
      const topTwoEach = standings.flatMap((s) => s.slice(0, 2).map((r) => r.nationId)).slice(0, 10);
      const r3Pool = toNations(topTwoEach);
      const drawn = drawSeededGroups(r3Pool, `${baseKey}_r3`, `${zone.name} (Final Groups)`, 5, true, false, year, 2);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: 2 Groups of 5 Double RR (Top 2 Each Qualify · 3rd to Play-Off)',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
    if (curRound === 3) {
      const directQuals = standings.flatMap((s) => s.slice(0, 2).map((r) => r.nationId)).slice(0, 4);
      const thirds = standings.map((s) => s[2]?.nationId).filter(Boolean) as string[];
      const pair = toNations(thirds).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 4,
        roundLabel: 'Round 4: AFC Two-Legged 5th-Place Play-Off (Winner to IC PO)',
        lockedQualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        qualifiedIds: [...(zone.lockedQualifiedIds ?? []), ...directQuals],
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'AFC 5th-Place Playoff',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r4_0`, 'QUAL', 'AFC 5th-Place Playoff', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: '3rd-Place Contenders', nationIds: pair }],
        drawMethodLabel: 'Home & Away 5th-Place Playoff',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  // === AUTHENTIC CONCACAF HISTORICAL FORMATS (1958–2022) ===
  if (stageType === 'CONCACAF_2022') {
    if (curRound === 1) {
      const r1Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const drawn = drawSeededGroups(
        toNations(r1Winners).slice(0, 6),
        `${baseKey}_r2`,
        'CONCACAF Second Round Ties',
        2,
        true,
        true,
        year,
        3,
        'R2 Tie'
      );
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: 3 Two-Legged Ties (Winners Join Top 5 Seeds in Octagonal)',
        byeTeamIds: [...(zone.byeTeamIds ?? [])],
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const r2Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
      const octIds = toNations([...(zone.byeTeamIds ?? []), ...r2Winners]).slice(0, 8).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Round 3: CONCACAF Octagonal (8-Team Double RR · Top 3 Direct + 4th IC PO)',
        byeTeamIds: [],
        completedRounds,
        groups: [
          {
            name: 'CONCACAF Octagonal',
            nationIds: octIds,
            matches: buildRoundRobinMatches(octIds, `q_${baseKey}_oct`, 'QUAL', 'CONCACAF Octagonal', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: 'Octagonal Finalists', nationIds: octIds }],
        drawMethodLabel: '8-Team Home & Away Continental League',
        isDoubleLeg: true,
        isKnockoutTies: false,
      };
    }
  }

  if (stageType === 'CONCACAF_1958_66' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const ids = toNations(winners).map((n) => n.id);
    if (ids.length === 2) {
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Final Round: Two-Legged CONCACAF Championship Final',
        completedRounds,
        groups: [
          {
            name: 'CONCACAF Final Tie',
            nationIds: ids,
            matches: buildRoundRobinMatches(ids, `${baseKey}_r2_0`, 'QUAL', 'CONCACAF Final Tie', zone.name, true),
          },
        ],
        drawPots: [{ potNumber: 1, label: 'Zone Winners', nationIds: ids }],
        drawMethodLabel: 'Home & Away Final Tie',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 3-Team Final Double Round-Robin Group',
      completedRounds,
      groups: [
        {
          name: 'CONCACAF Final Group',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, `${baseKey}_r2_0`, 'QUAL', 'CONCACAF Final Group', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: 'Zone Winners', nationIds: ids }],
      drawMethodLabel: '3-Team Home & Away Final Pool',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CONCACAF_1970') {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    if (curRound === 1) {
      const drawn = drawSeededGroups(toNations(winners).slice(0, 4), `${baseKey}_r2`, 'CONCACAF Semi-Finals', 2, true, true, year, 2, 'Semi-Final');
      return {
        ...zone,
        currentRound: 2,
        roundLabel: 'Round 2: CONCACAF Two-Legged Semi-Finals',
        completedRounds,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
    if (curRound === 2) {
      const pair = toNations(winners).slice(0, 2).map((n) => n.id);
      return {
        ...zone,
        currentRound: 3,
        roundLabel: 'Final Round: CONCACAF Two-Legged Play-Off Final (Winner Qualifies)',
        completedRounds,
        groups: pair.length === 2
          ? [
              {
                name: 'CONCACAF Final',
                nationIds: pair,
                matches: buildRoundRobinMatches(pair, `${baseKey}_r3_0`, 'QUAL', 'CONCACAF Final', zone.name, true),
              },
            ]
          : [],
        drawPots: [{ potNumber: 1, label: 'CONCACAF Finalists', nationIds: pair }],
        drawMethodLabel: 'Two-Legged CONCACAF Final',
        isDoubleLeg: true,
        isKnockoutTies: true,
      };
    }
  }

  if (stageType === 'CONCACAF_1974_82' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const runners = standings.flatMap((s) => s.slice(1, 2).map((r) => r.nationId));
    const final6 = toNations([...winners, ...runners]).slice(0, 6).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 6-Team CONCACAF Championship Pool',
      completedRounds,
      groups: [
        {
          name: 'CONCACAF Championship',
          nationIds: final6,
          matches: buildRoundRobinMatches(final6, `q_${baseKey}_champ`, 'QUAL', 'CONCACAF Championship', zone.name, false),
        },
      ],
      drawPots: [{ potNumber: 1, label: '6 Championship Finalists', nationIds: final6 }],
      drawMethodLabel: '6-Team Centralized Championship',
      isDoubleLeg: false,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'CONCACAF_1990' && curRound === 1) {
    const r1Winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const ids = toNations([...(zone.byeTeamIds ?? []), ...r1Winners]).slice(0, 5).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 1989 CONCACAF Championship (5-Team Double RR · Top 2 Qualify)',
      byeTeamIds: [],
      completedRounds,
      groups: [
        {
          name: 'CONCACAF Championship',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, `q_${baseKey}_champ`, 'QUAL', 'CONCACAF Championship', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: '5 Championship Finalists', nationIds: ids }],
      drawMethodLabel: '5-Team Double Round-Robin',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  // === CLASSIC CONMEBOL / ASIA-OFC / AFRO-ASIA FORMATS ===
  if (stageType === 'CONMEBOL_1978' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const ids = toNations(winners).slice(0, 3).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: CONMEBOL 3-Team Final Pool (Top 2 Direct · 3rd IC PO)',
      completedRounds,
      groups: [
        {
          name: 'CONMEBOL Final Group',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, `q_${baseKey}_fr`, 'QUAL', 'CONMEBOL Final Group', zone.name, false),
        },
      ],
      drawPots: [{ potNumber: 1, label: '3 Group Winners', nationIds: ids }],
      drawMethodLabel: 'Cali 3-Team Final Tournament',
      isDoubleLeg: false,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'ASIA_OFC_1970_74' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const pair = toNations(winners).slice(0, 2).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: Two-Legged Asia–Oceania Final (Winner Qualifies)',
      completedRounds,
      groups: pair.length === 2
        ? [
            {
              name: 'Asia-Oceania Final',
              nationIds: pair,
              matches: buildRoundRobinMatches(pair, `${baseKey}_r2_0`, 'QUAL', 'Asia-Oceania Final', zone.name, true),
            },
          ]
        : [],
      drawPots: [{ potNumber: 1, label: 'Zone Finalists', nationIds: pair }],
      drawMethodLabel: 'Home & Away Zone Final',
      isDoubleLeg: true,
      isKnockoutTies: true,
    };
  }

  if (stageType === 'ASIA_OFC_1978' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const ids = toNations(winners).slice(0, 5).map((n) => n.id);
    return {
      ...zone,
      currentRound: 2,
      roundLabel: 'Final Round: 5-Team Asia–Oceania Final Group (Winner Qualifies)',
      completedRounds,
      groups: [
        {
          name: 'Asia-Oceania Final Group',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, `q_${baseKey}_fr`, 'QUAL', 'Asia-Oceania Final Group', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: '5 Zonal Winners', nationIds: ids }],
      drawMethodLabel: '5-Team Home & Away Pool',
      isDoubleLeg: true,
      isKnockoutTies: false,
    };
  }

  if (stageType === 'AFRO_ASIA_1962' && curRound === 1) {
    const winners = standings.map((s) => s[0]?.nationId).filter(Boolean) as string[];
    const ids = toNations([...(zone.byeTeamIds ?? []), ...winners]).map((n) => n.id);
    const isTwo = ids.length === 2;
    return {
      ...zone,
      currentRound: 2,
      roundLabel: isTwo
        ? 'Final Round: Two-Legged Zonal Final (Winner to UEFA IC Play-Off)'
        : 'Final Round: Final Qualification Group (Winner to IC Play-Off)',
      byeTeamIds: [],
      completedRounds,
      groups: [
        {
          name: 'Zonal Final',
          nationIds: ids,
          matches: buildRoundRobinMatches(ids, `${baseKey}_r2_0`, 'QUAL', 'Zonal Final', zone.name, true),
        },
      ],
      drawPots: [{ potNumber: 1, label: 'Zonal Contenders', nationIds: ids }],
      drawMethodLabel: isTwo ? 'Two-Legged Zonal Final' : 'Final Group Stage',
      isDoubleLeg: true,
      isKnockoutTies: isTwo,
    };
  }

  return zone;
}

function calcPrelimPlanMultipleOf4(total: number, desiredR2: number) {
  const minMultiple4 = Math.ceil(total / 2 / 4) * 4;
  let targetR2 = Math.max(minMultiple4, Math.floor(desiredR2 / 4) * 4);
  if (targetR2 >= total) targetR2 = Math.max(minMultiple4, Math.floor((total - 2) / 4) * 4);
  const tieCount = Math.max(0, total - targetR2);
  const prelimTeamCount = Math.min(total, tieCount * 2);
  const byeCount = total - prelimTeamCount;
  return { targetR2, prelimTeamCount, byeCount };
}

function buildPowerReductionZone(
  sortedTeams: Nation[],
  targetNextCount: number,
  baseKey: string,
  zoneName: string,
  roundNum: number,
  year: number,
  seeding?: SeedingResult
) {
  const tieCount = Math.max(1, sortedTeams.length - targetNextCount);
  const r1Teams = sortedTeams.slice(sortedTeams.length - tieCount * 2);
  const byeTeams = sortedTeams.slice(0, sortedTeams.length - tieCount * 2);
  const drawn = drawSeededGroups(
    r1Teams,
    `${baseKey}_r${roundNum}`,
    `${zoneName} (Round ${roundNum})`,
    2,
    true,
    true,
    year,
    tieCount,
    'Tie',
    seeding
  );
  return { byeTeams, r1Teams, tieCount, drawn };
}

function buildEraQualificationPlan(
  year: number,
  type: CompetitionType,
  eligible: Nation[],
  hostIdOrIds: string | string[],
  teamCount: number,
  mode: QualificationFormatMode = 'ERA_AUTO',
  nations?: Record<string, Nation>,
  completedTournaments: Tournament[] = [],
  linkedNationsLeague?: NationsLeagueStandings
): {
  zones: QualificationZone[];
  playoffSlots: number;
  formatName: string;
  formatDesc: string;
} | null {
  const hostIds = Array.isArray(hostIdOrIds) ? hostIdOrIds : [hostIdOrIds];
  const hostSet = new Set(hostIds);
  const nonHost = eligible.filter((n) => !hostSet.has(n.id));
  const totalSlotsNeeded = teamCount - hostIds.length;
  const nationsMap = nations ?? Object.fromEntries(eligible.map((n) => [n.id, n]));
  if (nonHost.length <= totalSlotsNeeded || totalSlotsNeeded <= 0) return null;

  const { formatName, formatDesc, effectiveStyle } = describeQualificationFormat(
    year,
    type,
    eligible.length,
    teamCount,
    mode
  );

  // Single-confederation / continental competitions
  if (type !== 'WORLD_CUP' && type !== 'OLYMPICS') {
    const contSeeding = resolveSeedingSystem({
      competitionType: type,
      year,
      phase: 'QUAL_R1',
      confederation: COMPETITION_META[type].confederation,
      nations: nationsMap,
      completedTournaments,
      linkedNationsLeague,
    });
    const sortedContinental = [...nonHost].sort(
      (a, b) => (contSeeding.scores[b.id] ?? b.elo) - (contSeeding.scores[a.id] ?? a.elo)
    );

    // Era Auto multi-stage continental formats
    if (mode === 'ERA_AUTO') {
      if (type === 'EUROS') {
        if (year >= 1968 && year <= 1976 && sortedContinental.length >= 20) {
          const gCount = Math.max(4, Math.min(8, Math.round(sortedContinental.length / 4)));
          const drawn = drawSeededGroups(
            sortedContinental,
            'euros_r1',
            'UEFA Euro Qualifiers',
            4,
            true,
            false,
            year,
            gCount,
            'Group',
            contSeeding
          );
          return {
            formatName: 'Early Euro Groups + Quarter-Final Ties (1968–1976)',
            formatDesc: `${gCount} qualifying groups followed by home-and-away Quarter-Final play-off ties for the 4 Finals places.`,
            playoffSlots: 0,
            zones: [
              {
                id: `zone_${type}`,
                name: 'EURO Qualifiers',
                confederation: 'UEFA',
                slots: totalSlotsNeeded,
                directSlots: totalSlotsNeeded,
                playoffBerths: 0,
                formatLabel: `${gCount} Groups + QF Ties`,
                isDoubleLeg: true,
                isKnockoutTies: false,
                zoneStageType: 'EURO_QF_TIES',
                currentRound: 1,
                totalRounds: 2,
                roundLabel: `Round 1: ${gCount} Groups (Winners to Quarter-Final Ties)`,
                lockedQualifiedIds: [],
                completedRounds: [],
                groups: drawn.groups,
                drawPots: drawn.drawPots,
                drawMethodLabel: drawn.drawMethodLabel,
                qualifiedIds: [],
              },
            ],
          };
        }

        if (year >= 1996 && year <= 2012 && sortedContinental.length >= 30 && teamCount === 16) {
          const gCount = sortedContinental.length >= 46 ? 10 : Math.max(6, Math.round(sortedContinental.length / 5));
          const drawn = drawSeededGroups(
            sortedContinental,
            'euros_r1',
            'UEFA Euro Qualifiers',
            5,
            true,
            false,
            year,
            gCount,
            'Group',
            contSeeding
          );
          return {
            formatName: 'Euro Qualifying Groups + Two-Legged Play-Offs (1996–2012)',
            formatDesc: `${gCount} qualifying groups (Winners direct; Runners-up meet in two-legged home & away Play-Off ties).`,
            playoffSlots: 0,
            zones: [
              {
                id: `zone_${type}`,
                name: 'EURO Qualifiers',
                confederation: 'UEFA',
                slots: totalSlotsNeeded,
                directSlots: totalSlotsNeeded,
                playoffBerths: 0,
                formatLabel: `${gCount} Groups + Two-Legged Play-Offs`,
                isDoubleLeg: true,
                isKnockoutTies: false,
                zoneStageType: 'EURO_PLAYOFF_16',
                currentRound: 1,
                totalRounds: 2,
                roundLabel: `Round 1: ${gCount} Qualifying Groups (Winners Direct · 2nd to Play-Offs)`,
                lockedQualifiedIds: [],
                completedRounds: [],
                groups: drawn.groups,
                drawPots: drawn.drawPots,
                drawMethodLabel: drawn.drawMethodLabel,
                qualifiedIds: [],
              },
            ],
          };
        }

        if (year >= 2016 && sortedContinental.length >= 36 && teamCount === 24) {
          const isUnlEra = year >= 2020 && sortedContinental.length >= 45;
          // Nine groups of at least four also fit smaller alternate federations.
          // Eight groups leave four finals places unfilled by the playoff paths.
          const gCount = isUnlEra ? 10 : 9;
          const drawn = drawSeededGroups(
            sortedContinental,
            'euros_r1',
            'UEFA Euro Qualifiers',
            5,
            true,
            false,
            year,
            gCount,
            'Group',
            contSeeding
          );
          return {
            formatName: isUnlEra
              ? '24-Team Euro Qualifiers + UNL Play-Off Paths (2020+)'
              : '24-Team Euro Qualifiers + 3rd-Place Play-Offs (2016)',
            formatDesc: isUnlEra
              ? `${gCount} qualifying groups (Top 2 qualify directly) plus Nations League Play-Off Paths (Semi-Finals -> Finals) for the remaining Finals places.`
              : `${gCount} qualifying groups (Top 2 + best 3rd direct) plus 4 two-legged 3rd-place play-off ties.`,
            playoffSlots: 0,
            zones: [
              {
                id: `zone_${type}`,
                name: 'EURO Qualifiers',
                confederation: 'UEFA',
                slots: totalSlotsNeeded,
                directSlots: totalSlotsNeeded,
                playoffBerths: 0,
                formatLabel: isUnlEra
                  ? `${gCount} Groups + UNL Play-Off Paths`
                  : `${gCount} Groups + 4 Play-Off Ties`,
                isDoubleLeg: true,
                isKnockoutTies: false,
                zoneStageType: 'EURO_PLAYOFF_24',
                currentRound: 1,
                totalRounds: isUnlEra ? 3 : 2,
                roundLabel: isUnlEra
                  ? `Round 1/3: ${gCount} Qualifying Groups (Top 2 Direct · UNL Play-Off Paths)`
                  : `Round 1: ${gCount} Qualifying Groups (Top 2 + Best 3rd Direct)`,
                lockedQualifiedIds: [],
                completedRounds: [],
                groups: drawn.groups,
                drawPots: drawn.drawPots,
                drawMethodLabel: drawn.drawMethodLabel,
                qualifiedIds: [],
              },
            ],
          };
        }
      }

      if (type === 'AFCON' && year >= 1992 && sortedContinental.length >= 36) {
        const desiredR2 = teamCount >= 24 ? 48 : 36;
        const { prelimTeamCount, byeCount } = calcPrelimPlanMultipleOf4(sortedContinental.length, desiredR2);
        const byeTeams = sortedContinental.slice(0, byeCount);
        const r1Teams = sortedContinental.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          'afcon_r1',
          'AFCON Preliminary Round',
          2,
          true,
          true,
          year
        );
        return {
          formatName: `Multi-Stage AFCON Qualifiers (${teamCount}T Era)`,
          formatDesc: `Round 1 two-legged preliminary playoff (${prelimTeamCount} lowest-ranked teams; ${byeTeams.length} seeded byes) -> Groups of 4.`,
          playoffSlots: 0,
          zones: [
            {
              id: `zone_${type}`,
              name: 'AFCON Qualifiers',
              confederation: 'CAF',
              slots: totalSlotsNeeded,
              directSlots: totalSlotsNeeded,
              playoffBerths: 0,
              formatLabel: 'R1 Prelim Ties + Groups of 4',
              isDoubleLeg: true,
              isKnockoutTies: true,
              zoneStageType: 'AFCON_MULTI',
              currentRound: 1,
              totalRounds: 2,
              roundLabel: `Round 1: Preliminary Ties (${byeTeams.length} Byes)`,
              byeTeamIds: byeTeams.map((t) => t.id),
              lockedQualifiedIds: [],
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: drawn.drawMethodLabel,
              qualifiedIds: [],
            },
          ],
        };
      }

      if (type === 'ASIAN_CUP' && year >= 2019 && teamCount >= 24 && sortedContinental.length >= 30) {
        const { targetR2, prelimTeamCount, byeCount } = calcPrelimPlanMultipleOf4(
          sortedContinental.length,
          36
        );
        const byeTeams = sortedContinental.slice(0, byeCount);
        const r1Teams = sortedContinental.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          'asian_r1',
          'AFC Preliminary Round',
          2,
          true,
          true,
          year
        );
        return {
          formatName: `3-Round AFC Asian Cup Qualifiers (${teamCount}T Era)`,
          formatDesc: `Round 1 two-legged Prelims (${prelimTeamCount} teams; ${byeTeams.length} byes) -> Round 2 (${targetR2 / 4} Groups of 4) -> Round 3 (6 Groups of 4).`,
          playoffSlots: 0,
          zones: [
            {
              id: `zone_${type}`,
              name: 'ASIAN Qualifiers',
              confederation: 'AFC',
              slots: totalSlotsNeeded,
              directSlots: totalSlotsNeeded,
              playoffBerths: 0,
              formatLabel: `R1 Prelims -> ${targetR2 / 4}×4 R2 -> 6×4 R3`,
              isDoubleLeg: true,
              isKnockoutTies: true,
              zoneStageType: 'ASIAN_MULTI_24',
              currentRound: 1,
              totalRounds: 3,
              roundLabel: `Round 1/3: Preliminary Ties (${byeTeams.length} Byes)`,
              byeTeamIds: byeTeams.map((t) => t.id),
              lockedQualifiedIds: [],
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: drawn.drawMethodLabel,
              qualifiedIds: [],
            },
          ],
        };
      }

      if (type === 'ASIAN_CUP' && year >= 2004 && sortedContinental.length >= 28) {
        const desiredR2 = sortedContinental.length >= 32 ? 28 : 24;
        const { prelimTeamCount, byeCount } = calcPrelimPlanMultipleOf4(sortedContinental.length, desiredR2);
        const byeTeams = sortedContinental.slice(0, byeCount);
        const r1Teams = sortedContinental.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          'asian_r1',
          'AFC Preliminary Round',
          2,
          true,
          true,
          year
        );
        return {
          formatName: `Multi-Stage AFC Asian Cup Qualifiers (${teamCount}T Era)`,
          formatDesc: `Round 1 two-legged preliminary playoff (${prelimTeamCount} teams; ${byeTeams.length} byes) -> Qualifying Groups of 4.`,
          playoffSlots: 0,
          zones: [
            {
              id: `zone_${type}`,
              name: 'ASIAN Qualifiers',
              confederation: 'AFC',
              slots: totalSlotsNeeded,
              directSlots: totalSlotsNeeded,
              playoffBerths: 0,
              formatLabel: 'R1 Prelim Ties + Groups of 4',
              isDoubleLeg: true,
              isKnockoutTies: true,
              zoneStageType: 'ASIAN_MULTI',
              currentRound: 1,
              totalRounds: 2,
              roundLabel: `Round 1: Preliminary Ties (${byeTeams.length} Byes)`,
              byeTeamIds: byeTeams.map((t) => t.id),
              lockedQualifiedIds: [],
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: drawn.drawMethodLabel,
              qualifiedIds: [],
            },
          ],
        };
      }

      if (type === 'GOLD_CUP' && year >= 2000 && sortedContinental.length >= 24) {
        const { prelimTeamCount, byeCount } = calcPrelimPlanMultipleOf4(sortedContinental.length, 24);
        const byeTeams = sortedContinental.slice(0, byeCount);
        const r1Teams = sortedContinental.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          'gold_r1',
          'CONCACAF Preliminary Round',
          2,
          true,
          true,
          year
        );
        return {
          formatName: `Multi-Stage Gold Cup Qualifiers (${teamCount}T Era)`,
          formatDesc: `Round 1 preliminary two-legged playoff (${prelimTeamCount} teams; ${byeTeams.length} byes) -> 6 Groups of 4.`,
          playoffSlots: 0,
          zones: [
            {
              id: `zone_${type}`,
              name: 'GOLD Qualifiers',
              confederation: 'CONCACAF',
              slots: totalSlotsNeeded,
              directSlots: totalSlotsNeeded,
              playoffBerths: 0,
              formatLabel: 'R1 Prelim Ties + Groups of 4',
              isDoubleLeg: true,
              isKnockoutTies: true,
              zoneStageType: 'GOLD_MULTI',
              currentRound: 1,
              totalRounds: 2,
              roundLabel: `Round 1: Preliminary Ties (${byeTeams.length} Byes)`,
              byeTeamIds: byeTeams.map((t) => t.id),
              lockedQualifiedIds: [],
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: drawn.drawMethodLabel,
              qualifiedIds: [],
            },
          ],
        };
      }

      if (type === 'ARAB_CUP' && year >= 2021 && sortedContinental.length > totalSlotsNeeded) {
        const tieCount = Math.min(
          Math.floor(sortedContinental.length / 2),
          sortedContinental.length - totalSlotsNeeded
        );
        const prelimTeamCount = tieCount * 2;
        const byeCount = sortedContinental.length - prelimTeamCount;
        const byeTeams = sortedContinental.slice(0, byeCount);
        const r1Teams = sortedContinental.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          'arab_r1',
          'FIFA Arab Cup Qualifiers',
          2,
          false,
          true,
          year,
          tieCount,
          'Prelim Tie'
        );
        return {
          formatName: 'FIFA Arab Cup Single-Leg Qualifiers',
          formatDesc: `Top ${byeCount} FIFA-ranked Arab nations qualify automatically; ${prelimTeamCount} lowest-ranked play ${tieCount} single-leg ties.`,
          playoffSlots: 0,
          zones: [
            {
              id: `zone_${type}`,
              name: 'ARAB Qualifiers',
              slots: totalSlotsNeeded,
              directSlots: totalSlotsNeeded,
              playoffBerths: 0,
              formatLabel: `${tieCount} Single-Leg Ties (${byeCount} Auto)`,
              isDoubleLeg: false,
              isKnockoutTies: true,
              zoneStageType: 'STANDARD',
              currentRound: 1,
              totalRounds: 1,
              roundLabel: `${tieCount} Single-Leg Qualifying Ties (${byeCount} Top Seeds Auto-Qualified)`,
              lockedQualifiedIds: byeTeams.map((t) => t.id),
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: 'Seeded Single-Leg Arab Cup Qualifiers',
              qualifiedIds: byeTeams.map((t) => t.id),
            },
          ],
        };
      }
    }

    const isKnockoutTies = effectiveStyle === 'KNOCKOUT_TIES';
    const isDoubleLeg = effectiveStyle !== 'MINI_GROUPS';
    const targetSize = isKnockoutTies
      ? 2
      : effectiveStyle === 'MINI_GROUPS'
        ? 3
        : effectiveStyle === 'CLASSIC_DOUBLE_RR'
          ? 4
          : 5;

    let playoffSlots = 0;
    if (
      (effectiveStyle === 'MODERN_PLAYOFFS' || effectiveStyle === 'EXPANDED_48_ERA' || effectiveStyle === 'MODERN_32_ERA') &&
      nonHost.length >= totalSlotsNeeded + 6
    ) {
      playoffSlots = totalSlotsNeeded >= 15 ? 4 : totalSlotsNeeded >= 7 ? 2 : 0;
      if (nonHost.length < totalSlotsNeeded + playoffSlots) playoffSlots = 0;
    }

    const directSlots = totalSlotsNeeded - playoffSlots;
    const playoffBerths = playoffSlots * 2;
    const drawn = drawSeededGroups(
      nonHost,
      type.toLowerCase(),
      `${COMPETITION_META[type].shortLabel} Qualifiers`,
      targetSize,
      isDoubleLeg,
      isKnockoutTies,
      year,
      undefined,
      'Group',
      contSeeding
    );

    return {
      formatName,
      formatDesc,
      playoffSlots,
      zones: [
        {
          id: `zone_${type}`,
          name: `${COMPETITION_META[type].shortLabel} Qualifiers`,
          confederation: COMPETITION_META[type].confederation,
          slots: directSlots,
          directSlots,
          playoffBerths,
          formatLabel: isKnockoutTies
            ? 'Two-Legged Ties'
            : `${targetSize}T Home & Away`,
          isDoubleLeg,
          isKnockoutTies,
          zoneStageType: 'STANDARD',
          currentRound: 1,
          totalRounds: 1,
          roundLabel: isKnockoutTies ? 'Two-Legged Knockout Ties' : 'Qualification Group Stage',
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        },
      ],
    };
  }

  // Global competitions (WORLD_CUP / OLYMPICS)
  type ZoneDraft = {
    key: string;
    name: string;
    conf?: Confederation;
    teams: Nation[];
    directSlots: number;
    playoffBerths: number;
  };

  const confOrder: Confederation[] = ['UEFA', 'CONMEBOL', 'CAF', 'AFC', 'CONCACAF', 'OFC'];
  const byConf = new Map<Confederation, Nation[]>();
  for (const c of confOrder) {
    const list = nonHost.filter((n) => getEffectiveConfederation(n, year) === c);
    if (list.length > 0) byConf.set(c, list);
  }

  const zoneDrafts: ZoneDraft[] = [];

  if (mode === 'ERA_AUTO' && effectiveStyle === 'EARLY_MINI_GROUPS') {
    for (const c of ['UEFA', 'CONMEBOL', 'CONCACAF'] as Confederation[]) {
      const list = byConf.get(c);
      if (list && list.length > 0) {
        zoneDrafts.push({ key: c, name: `${c} Qualifiers`, conf: c, teams: list, directSlots: 0, playoffBerths: 0 });
      }
    }
    const rowTeams = [
      ...(byConf.get('CAF') ?? []),
      ...(byConf.get('AFC') ?? []),
      ...(byConf.get('OFC') ?? []),
    ];
    if (rowTeams.length > 0) {
      zoneDrafts.push({
        key: 'ROW',
        name: 'Afro-Asian / RoW Zone',
        conf: rowTeams.length > 0 ? getEffectiveConfederation(rowTeams[0], year) : 'AFC',
        teams: rowTeams,
        directSlots: 0,
        playoffBerths: 0,
      });
    }
  } else if (mode === 'ERA_AUTO' && effectiveStyle === 'CLASSIC_POSTWAR') {
    for (const c of ['UEFA', 'CONMEBOL', 'CONCACAF'] as Confederation[]) {
      const list = byConf.get(c);
      if (list && list.length > 0) {
        zoneDrafts.push({ key: c, name: `${c} Qualifiers`, conf: c, teams: list, directSlots: 0, playoffBerths: 0 });
      }
    }
    if (year < 1966) {
      const afroAsian = [
        ...(byConf.get('CAF') ?? []),
        ...(byConf.get('AFC') ?? []),
        ...(byConf.get('OFC') ?? []),
      ];
      if (afroAsian.length > 0) {
        zoneDrafts.push({
          key: 'AFRO_ASIAN',
          name: 'Afro-Asian Zone',
          conf: 'CAF',
          teams: afroAsian,
          directSlots: 0,
          playoffBerths: 0,
        });
      }
    } else {
      const cafList = byConf.get('CAF');
      if (cafList && cafList.length > 0) {
        zoneDrafts.push({ key: 'CAF', name: 'CAF Qualifiers', conf: 'CAF', teams: cafList, directSlots: 0, playoffBerths: 0 });
      }
      const asiaOceania = [...(byConf.get('AFC') ?? []), ...(byConf.get('OFC') ?? [])];
      if (asiaOceania.length > 0) {
        zoneDrafts.push({
          key: 'ASIA_OFC',
          name: 'Asia-Oceania Zone',
          conf: 'AFC',
          teams: asiaOceania,
          directSlots: 0,
          playoffBerths: 0,
        });
      }
    }
  } else {
    if (mode === 'ERA_AUTO' && year >= 1966 && year <= 1982) {
      for (const c of ['UEFA', 'CONMEBOL', 'CAF', 'CONCACAF'] as Confederation[]) {
        const list = byConf.get(c);
        if (list && list.length > 0) {
          zoneDrafts.push({ key: c, name: `${c} Qualifiers`, conf: c, teams: list, directSlots: 0, playoffBerths: 0 });
        }
      }
      const asiaOceania = [...(byConf.get('AFC') ?? []), ...(byConf.get('OFC') ?? [])];
      if (asiaOceania.length > 0) {
        zoneDrafts.push({
          key: 'ASIA_OFC',
          name: 'Asia-Oceania Zone',
          conf: 'AFC',
          teams: asiaOceania,
          directSlots: 0,
          playoffBerths: 0,
        });
      }
    } else {
      for (const c of confOrder) {
        const list = byConf.get(c);
        if (list && list.length > 0) {
          zoneDrafts.push({ key: c, name: `${c} Qualifiers`, conf: c, teams: list, directSlots: 0, playoffBerths: 0 });
        }
      }
    }
  }

  // Merge any lone 1-team zone into a neighboring regional zone when multiple zones exist
  let mergeGuard = 0;
  while (zoneDrafts.length > 1 && zoneDrafts.some((z) => z.teams.length === 1) && mergeGuard < 10) {
    mergeGuard++;
    const loneIdx = zoneDrafts.findIndex((z) => z.teams.length === 1);
    const lone = zoneDrafts[loneIdx];
    zoneDrafts.splice(loneIdx, 1);

    const pickPartner = (preferKeys: string[]): number => {
      for (const pk of preferKeys) {
        const idx = zoneDrafts.findIndex((z) => z.key === pk);
        if (idx !== -1) return idx;
      }
      let bestIdx = 0;
      for (let j = 1; j < zoneDrafts.length; j++) {
        if (zoneDrafts[j].teams.length < zoneDrafts[bestIdx].teams.length) bestIdx = j;
      }
      return bestIdx;
    };

    let partnerIdx = 0;
    if (lone.key === 'CONCACAF') {
      partnerIdx = pickPartner(['CONMEBOL']);
      if (zoneDrafts[partnerIdx].key === 'CONMEBOL') {
        zoneDrafts[partnerIdx].key = 'AMERICAS';
        zoneDrafts[partnerIdx].name = 'Americas Qualifiers';
      }
    } else if (lone.key === 'OFC') {
      partnerIdx = pickPartner(['AFC', 'ASIA_OFC', 'AFRO_ASIAN', 'ROW']);
      if (zoneDrafts[partnerIdx].key === 'AFC') {
        zoneDrafts[partnerIdx].key = 'ASIA_OFC';
        zoneDrafts[partnerIdx].name = 'Asia-Oceania Qualifiers';
      }
    } else if (lone.key === 'CAF' || lone.key === 'AFC') {
      partnerIdx = pickPartner(['AFC', 'CAF', 'ASIA_OFC', 'AFRO_ASIAN', 'ROW']);
      if (zoneDrafts[partnerIdx].key === 'CAF' || zoneDrafts[partnerIdx].key === 'AFC') {
        zoneDrafts[partnerIdx].key = 'AFRO_ASIAN';
        zoneDrafts[partnerIdx].name = 'Afro-Asian Zone';
      }
    } else {
      partnerIdx = pickPartner([]);
    }
    zoneDrafts[partnerIdx].teams.push(...lone.teams);
  }

  let playoffSlots = 0;
  let isTwoRoundSeeded = false;

  if (
    effectiveStyle === 'CLASSIC_POSTWAR' ||
    effectiveStyle === 'EXPANSION_ERA'
  ) {
    if (zoneDrafts.length >= 2 && totalSlotsNeeded >= 10 && nonHost.length >= totalSlotsNeeded + 8) {
      playoffSlots = effectiveStyle === 'EXPANSION_ERA' && totalSlotsNeeded >= 20 ? 2 : 1;
    }
  } else if (effectiveStyle === 'MODERN_32_ERA' || effectiveStyle === 'MODERN_PLAYOFFS') {
    if (zoneDrafts.length >= 2 && totalSlotsNeeded >= 12 && nonHost.length >= totalSlotsNeeded + 10) {
      playoffSlots = 2;
    }
  } else if (effectiveStyle === 'EXPANDED_48_ERA') {
    if (zoneDrafts.length >= 4 && totalSlotsNeeded >= 30 && nonHost.length >= totalSlotsNeeded + 12) {
      playoffSlots = 2;
      isTwoRoundSeeded = zoneDrafts.length >= 5 && teamCount >= 40;
    }
  }

  const allocateDirectSlots = (targetDirectTotal: number) => {
    zoneDrafts.forEach((z) => {
      z.directSlots = 0;
    });

    if (
      effectiveStyle === 'EXPANDED_48_ERA' &&
      (teamCount === 48 || teamCount === 64) &&
      zoneDrafts.length === 6
    ) {
      const baseAllocation: Record<string, number> =
        teamCount === 64
          ? {
              UEFA: 20,
              CAF: 12,
              AFC: 12,
              CONMEBOL: 7,
              CONCACAF: 8,
              OFC: 3,
            }
          : {
              UEFA: 16,
              CAF: 9,
              AFC: 8,
              CONMEBOL: 6,
              CONCACAF: 6,
              OFC: 1,
            };
      for (const hId of hostIds) {
        const hn = nationsMap[hId];
        const hc = hn ? getEffectiveConfederation(hn, year) : 'UEFA';
        if (baseAllocation[hc] && baseAllocation[hc] > 0) {
          baseAllocation[hc] -= 1;
        }
      }
      for (const z of zoneDrafts) {
        z.directSlots = Math.min(z.teams.length, Math.max(0, baseAllocation[z.key] ?? 1));
      }
    } else if (
      effectiveStyle === 'CLASSIC_POSTWAR' &&
      year >= 1966 &&
      teamCount === 16 &&
      zoneDrafts.length >= 4 &&
      targetDirectTotal >= 14
    ) {
      const base16: Record<string, number> = {
        UEFA: 8,
        CONMEBOL: 3,
        CAF: 1,
        CONCACAF: 1,
        ASIA_OFC: 1,
        AFC: 1,
        OFC: 0,
      };
      for (const z of zoneDrafts) {
        z.directSlots = Math.min(z.teams.length, Math.max(0, base16[z.key] ?? 1));
      }
    } else if (
      effectiveStyle === 'EXPANSION_ERA' &&
      teamCount === 24 &&
      zoneDrafts.length >= 5 &&
      targetDirectTotal >= 20
    ) {
      const base24: Record<string, number> =
        year <= 1982
          ? {
              UEFA: 13,
              CONMEBOL: 3,
              CAF: 2,
              ASIA_OFC: 2,
              AFC: 2,
              CONCACAF: 2,
              OFC: 0,
            }
          : year >= 1992
            ? {
                UEFA: 12,
                CONMEBOL: 3,
                CAF: 3,
                AFC: 2,
                CONCACAF: 1,
                OFC: 0,
              }
            : {
                UEFA: 13,
                CONMEBOL: 3,
                CAF: 2,
                AFC: 2,
                CONCACAF: 1,
                OFC: 0,
              };
      for (const hId of hostIds.slice(1)) {
        const hn = nationsMap[hId];
        const hc = hn ? getEffectiveConfederation(hn, year) : 'UEFA';
        if (base24[hc] && base24[hc] > 0) {
          base24[hc] -= 1;
        }
      }
      for (const z of zoneDrafts) {
        z.directSlots = Math.min(z.teams.length, Math.max(0, base24[z.key] ?? 0));
      }
    } else if (
      effectiveStyle === 'MODERN_32_ERA' &&
      teamCount === 32 &&
      zoneDrafts.length === 6 &&
      targetDirectTotal >= 28
    ) {
      const base32: Record<string, number> = {
        UEFA: 13,
        CAF: 5,
        AFC: 4,
        CONMEBOL: 4,
        CONCACAF: 3,
        OFC: 0,
      };
      // If multi-hosted (e.g. 2002 KOR/JPN), deduct extra co-host spots beyond the 1st host
      for (const hId of hostIds.slice(1)) {
        const hn = nationsMap[hId];
        const hc = hn ? getEffectiveConfederation(hn, year) : 'AFC';
        if (base32[hc] && base32[hc] > 0) {
          base32[hc] -= 1;
        }
      }
      for (const z of zoneDrafts) {
        z.directSlots = Math.min(z.teams.length, Math.max(0, base32[z.key] ?? 0));
      }
    } else {
      const weights = zoneDrafts.map((z) => {
        const avgElo = z.teams.reduce((s, n) => s + n.elo, 0) / z.teams.length;
        const eraMult =
          effectiveStyle === 'EARLY_MINI_GROUPS' && (z.key === 'UEFA' || z.key === 'CONMEBOL')
            ? 1.85
            : avgElo > 1720
              ? 1.5
              : avgElo > 1600
                ? 1.1
                : 0.85;
        return z.teams.length * eraMult;
      });
      const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
      zoneDrafts.forEach((z, idx) => {
        const share = Math.floor((weights[idx] / totalWeight) * targetDirectTotal);
        z.directSlots = Math.min(z.teams.length, Math.max(zoneDrafts.length <= targetDirectTotal ? 1 : 0, share));
      });
    }

    let assigned = zoneDrafts.reduce((s, z) => s + z.directSlots, 0);
    let guard = 0;
    while (assigned < targetDirectTotal && guard < 200) {
      guard++;
      for (const z of zoneDrafts) {
        if (assigned >= targetDirectTotal) break;
        if (z.directSlots < z.teams.length) {
          z.directSlots++;
          assigned++;
        }
      }
    }
    while (assigned > targetDirectTotal && guard < 400) {
      guard++;
      for (const z of [...zoneDrafts].reverse()) {
        if (assigned <= targetDirectTotal) break;
        if (z.directSlots > 1) {
          z.directSlots--;
          assigned--;
        }
      }
    }
  };

  allocateDirectSlots(totalSlotsNeeded - playoffSlots);
  const playoff2030: Record<string, number> = {AFC:1, CAF:2, CONCACAF:1, CONMEBOL:2, OFC:1, UEFA:1};
  const official2030 = type==='WORLD_CUP' && year===2030 && teamCount===48 &&
    mode==='ERA_AUTO' && playoffSlots===2 && zoneDrafts.length===6 &&
    zoneDrafts.every(z=>playoff2030[z.key] && z.teams.length-z.directSlots>=playoff2030[z.key]);

  if (playoffSlots > 0) {
    const neededEntrants = official2030 ? 8 : isTwoRoundSeeded ? playoffSlots * 3 : playoffSlots * 2;
    const totalSpare = zoneDrafts.reduce((s, z) => s + Math.max(0, z.teams.length - z.directSlots), 0);
    if (totalSpare < neededEntrants || neededEntrants === 0) {
      playoffSlots = 0;
      isTwoRoundSeeded = false;
      allocateDirectSlots(totalSlotsNeeded);
    } else {
      if (official2030) {
        for (const z of zoneDrafts) z.playoffBerths = playoff2030[z.key];
      } else if (isTwoRoundSeeded && neededEntrants === 6) {
        const desiredPlayoff: Record<string, number> = {
          CAF: 1,
          AFC: 1,
          CONMEBOL: 1,
          CONCACAF: 2,
          OFC: 1,
          UEFA: 0,
        };
        for (const z of zoneDrafts) {
          const spare = z.teams.length - z.directSlots;
          z.playoffBerths = Math.min(spare, desiredPlayoff[z.key] ?? 0);
        }
      } else if (effectiveStyle === 'MODERN_32_ERA' && teamCount === 32 && neededEntrants === 4 && zoneDrafts.length === 6) {
        const desiredPlayoff32: Record<string, number> = {
          AFC: 1,
          CONMEBOL: 1,
          CONCACAF: 1,
          OFC: 1,
          CAF: 0,
          UEFA: 0,
        };
        for (const z of zoneDrafts) {
          const spare = z.teams.length - z.directSlots;
          z.playoffBerths = Math.min(spare, desiredPlayoff32[z.key] ?? 0);
        }
      } else if (effectiveStyle === 'EXPANSION_ERA' && teamCount === 24 && neededEntrants === 4 && zoneDrafts.length === 6) {
        const desiredPlayoff24: Record<string, number> = {
          OFC: 1,
          CONMEBOL: 1,
          CONCACAF: 1,
          UEFA: 1,
          CAF: 0,
          AFC: 0,
        };
        for (const z of zoneDrafts) {
          const spare = z.teams.length - z.directSlots;
          z.playoffBerths = Math.min(spare, desiredPlayoff24[z.key] ?? 0);
        }
      } else {
        // Prioritize non-UEFA zones first for inter-confederation playoff berths
        const priority = [...zoneDrafts].sort((a, b) => {
          const score = (k: string) =>
            k === 'OFC' || k === 'ASIA_OFC' ? 0 : k === 'CONCACAF' ? 1 : k === 'CONMEBOL' ? 2 : k === 'CAF' ? 3 : k === 'AFC' ? 4 : 5;
          return score(a.key) - score(b.key);
        });
        let berthsAssigned = 0;
        let safety = 0;
        while (berthsAssigned < neededEntrants && safety < 50) {
          safety++;
          for (const z of priority) {
            if (berthsAssigned >= neededEntrants) break;
            if (z.directSlots + z.playoffBerths < z.teams.length) {
              z.playoffBerths++;
              berthsAssigned++;
            }
          }
        }
      }

      // Top up any shortfall from zones with remaining spare teams
      let berthsAssigned = zoneDrafts.reduce((s, z) => s + z.playoffBerths, 0);
      let topGuard = 0;
      while (berthsAssigned < neededEntrants && topGuard < 50) {
        topGuard++;
        for (const z of zoneDrafts) {
          if (berthsAssigned >= neededEntrants) break;
          if (z.directSlots + z.playoffBerths < z.teams.length) {
            z.playoffBerths++;
            berthsAssigned++;
          }
        }
      }

      if (berthsAssigned !== neededEntrants) {
        zoneDrafts.forEach((z) => {
          z.playoffBerths = 0;
        });
        playoffSlots = 0;
        allocateDirectSlots(totalSlotsNeeded);
      }
    }
  }

  // Configure confederation formats & multi-round pathways (e.g. AFC/CONCACAF/OFC/UEFA 2026)
  const isKnockoutTies = effectiveStyle === 'KNOCKOUT_TIES';
  const zones: QualificationZone[] = zoneDrafts.map((z) => {
    const baseKey = z.key.toLowerCase();
    const zoneSeeding = resolveSeedingSystem({
      competitionType: type,
      year,
      phase: 'QUAL_R1',
      confederation: z.conf,
      nations: nationsMap,
      completedTournaments,
      linkedNationsLeague,
    });
    const sortedZoneTeams = [...z.teams].sort(
      (a, b) => (zoneSeeding.scores[b.id] ?? b.elo) - (zoneSeeding.scores[a.id] ?? a.elo)
    );

    if (!official2030 && mode === 'ERA_AUTO' && type==='WORLD_CUP' && teamCount===48 && effectiveStyle === 'EXPANDED_48_ERA') {
      if (z.key === 'AFC' && z.directSlots === 8 && z.playoffBerths === 1 && sortedZoneTeams.length >= 36) {
        const prelimCount = sortedZoneTeams.length % 2 === 0 ? 20 : 19;
        const byeCount = sortedZoneTeams.length - prelimCount;
        const byeTeams = sortedZoneTeams.slice(0, byeCount);
        const r1Teams = sortedZoneTeams.slice(byeCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          true,
          true,
          year
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '5-Round AFC Path (R1 Playoff -> R2 -> R3 -> R4 -> R5 Playoff)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'AFC_2026',
          currentRound: 1,
          totalRounds: 5,
          roundLabel: `Round 1: Preliminary Playoff (Bottom ${r1Teams.length})`,
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CONCACAF' && z.directSlots === 3 && z.playoffBerths === 2 && sortedZoneTeams.length >= 28) {
        const prelimCount = 4;
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          true,
          true,
          year
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '3-Round CONCACAF Path (R1 -> R2 -> R3)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'CONCACAF_2026',
          currentRound: 1,
          totalRounds: 3,
          roundLabel: 'Round 1: Preliminary Playoff (Bottom 4)',
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'OFC' && z.directSlots === 1 && z.playoffBerths === 1 && sortedZoneTeams.length >= 8) {
        const prelimCount = 4;
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          false,
          true,
          year,
          2,
          'Prelim Semi'
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '5-Round OFC Path (R1/R2 Prelim -> 2×4 Groups -> Semis -> Final)',
          isDoubleLeg: false,
          isKnockoutTies: true,
          zoneStageType: 'OFC_2026',
          currentRound: 1,
          totalRounds: 5,
          roundLabel: 'Round 1: Preliminary Semi-Finals (Bottom 4 · 7 Byes)',
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: year===2026 ? drawn.groups.map(g=>({...g,matches:g.matches.slice(0,1)})) : drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'UEFA' && sortedZoneTeams.length >= 48 && z.directSlots === 16) {
        const drawn = drawSeededGroups(
          sortedZoneTeams,
          `${baseKey}_r1`,
          z.name,
          5,
          true,
          false,
          year,
          12
        );
        const groups = year===2026 && sortedZoneTeams.length===54 ?
          [...drawn.groups].sort((a,b)=>a.nationIds.length-b.nationIds.length).map((g,i)=>{
            const name='Group '+String.fromCharCode(65+i);
            return {...g,name,matches:g.matches.map(m=>({...m,groupName:name}))};
          }) : drawn.groups;
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '12 Groups (4–5T) + 4 UNL/Runner-Up Play-Off Paths',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'UEFA_2026',
          currentRound: 1,
          totalRounds: 3,
          roundLabel: 'Round 1/3: 12 Qualification Groups (A–L · Winners Direct)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CAF' && z.directSlots >= 4 && z.playoffBerths === 1 && sortedZoneTeams.length >= 48) {
        const drawn = drawSeededGroups(
          sortedZoneTeams,
          `${baseKey}_r1`,
          z.name,
          6,
          true,
          false,
          year,
          z.directSlots
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: `${z.directSlots} Groups + 4-Team Runners-Up Playoff`,
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'CAF_2026',
          currentRound: 1,
          totalRounds: 3,
          roundLabel: `Round 1 · ${z.directSlots} groups · Winners qualify directly`,
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }
    }

    // Modern 32-Team Era (1995-2022) multi-stage confederation pathways
    if (mode === 'ERA_AUTO' && type==='WORLD_CUP' && teamCount===32 && effectiveStyle === 'MODERN_32_ERA') {
      if (z.key === 'UEFA' && sortedZoneTeams.length >= 45 && z.directSlots >= 12) {
        const gCount = year >= 2020 && sortedZoneTeams.length >= 52 ? 10 : 9;
        const isPathRound3 = gCount >= 10 && year >= 2020;
        const drawn = drawSeededGroups(
          sortedZoneTeams,
          `${baseKey}_r1`,
          z.name,
          6,
          true,
          false,
          year,
          gCount
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: isPathRound3 ? `${gCount} Groups + UNL Play-Off Paths` : `${gCount} Groups + UEFA Play-Offs`,
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'UEFA_WC_32',
          currentRound: 1,
          totalRounds: isPathRound3 ? 3 : 2,
          roundLabel: isPathRound3
            ? `Round 1/3: ${gCount} UEFA Groups (Winners Direct · 2nd + UNL to Play-Offs)`
            : `Round 1: ${gCount} UEFA Groups (Winners Direct · 2nd to Play-Offs)`,
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'AFC' && sortedZoneTeams.length >= 28) {
        if (year <= 2002) {
          const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, 4, true, false, year, 10);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '3-Round AFC Path (10 Groups -> 2×5 Final -> 2nd Play-Off)',
            isDoubleLeg: true,
            isKnockoutTies: false,
            zoneStageType: year <= 1998 ? 'AFC_1998' : 'AFC_2002',
            currentRound: 1,
            totalRounds: 3,
            roundLabel: 'Round 1: 10 Qualification Groups',
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        if (year <= 2006) {
          const r1Count = 14;
          const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - r1Count);
          const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - r1Count);
          const drawn = drawSeededGroups(r1Teams, `${baseKey}_r1`, `${z.name} (Round 1)`, 2, true, true, year);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '4-Round AFC Path (R1 -> 8×4 -> 2×4 -> 5th-Place PO)',
            isDoubleLeg: true,
            isKnockoutTies: true,
            zoneStageType: 'AFC_2006',
            currentRound: 1,
            totalRounds: 4,
            roundLabel: `Round 1: 7 Preliminary Ties (${byeTeams.length} Byes)`,
            byeTeamIds: byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const prelimCount = Math.min(16, Math.max(8, (sortedZoneTeams.length - 34) * 2));
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          true,
          true,
          year
        );
        const isMid = year <= 2014;
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: isMid
            ? '4-Round AFC Path (R1 -> 5×4 -> 2×5 -> 5th-Place Play-Off)'
            : '4-Round AFC Path (R1 -> 8×5 -> 2×6 Final -> Playoff)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: isMid ? 'AFC_2010_14' : 'AFC_WC_32',
          currentRound: 1,
          totalRounds: 4,
          roundLabel: `Round 1: Preliminary Playoff (${r1Teams.length} Teams · ${byeTeams.length} Byes)`,
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CAF' && sortedZoneTeams.length >= 36) {
        const prelimCount = Math.min(28, Math.max(8, (sortedZoneTeams.length - 36) * 2));
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          true,
          true,
          year
        );
        const cafStage =
          year <= 2006
            ? 'CAF_KO_TO_5GROUPS'
            : year <= 2010
              ? 'CAF_2010'
              : year === 2018
                ? 'CAF_2018'
                : 'CAF_WC_32';
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel:
            cafStage === 'CAF_KO_TO_5GROUPS'
              ? '2-Round CAF Path (R1 Ties -> 5 Final Groups)'
              : cafStage === 'CAF_2010'
                ? '3-Round CAF Path (R1 -> 12×4 -> 5×4 Final Groups)'
                : cafStage === 'CAF_2018'
                  ? '3-Round CAF Path (R1 Ties -> R2 Ties -> 5×4 Final Groups)'
                  : '3-Round CAF Path (R1 -> 10×4 -> 5 Two-Legged Play-Offs)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: cafStage,
          currentRound: 1,
          totalRounds: cafStage === 'CAF_KO_TO_5GROUPS' ? 2 : 3,
          roundLabel: `Round 1: Preliminary Playoff (${r1Teams.length} Teams · ${byeTeams.length} Byes)`,
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CONCACAF' && sortedZoneTeams.length >= 20) {
        if (year >= 2020) {
          const byeTeams = sortedZoneTeams.slice(0, 5);
          const r1Teams = sortedZoneTeams.slice(5);
          const drawn = drawSeededGroups(r1Teams, `${baseKey}_r1`, `${z.name} (Round 1)`, 5, false, false, year, 6);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '3-Round CONCACAF Path (6×5 -> 3 Ties -> Octagonal)',
            isDoubleLeg: false,
            isKnockoutTies: false,
            zoneStageType: 'CONCACAF_2022',
            currentRound: 1,
            totalRounds: 3,
            roundLabel: 'Round 1: 6 Groups of 5 (5 Top Seeds Bye to Octagonal)',
            byeTeamIds: byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const prelimCount = 10;
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          2,
          true,
          true,
          year
        );
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '3-Round CONCACAF Path (R1 -> Semis -> Hexagonal)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'CONCACAF_WC_32',
          currentRound: 1,
          totalRounds: 3,
          roundLabel: `Round 1: Preliminary Ties (${byeTeams.length} Byes)`,
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'OFC' && sortedZoneTeams.length >= 8) {
        if (year >= 2020) {
          const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, 4, false, false, year, 2);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '3-Round OFC Path (2×4 -> Semis -> Single-Leg Final)',
            isDoubleLeg: false,
            isKnockoutTies: false,
            zoneStageType: 'OFC_2022',
            currentRound: 1,
            totalRounds: 3,
            roundLabel: 'Round 1: 2 Groups of 4 Single Round-Robin',
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const prelimCount = 4;
        const byeTeams = sortedZoneTeams.slice(0, sortedZoneTeams.length - prelimCount);
        const r1Teams = sortedZoneTeams.slice(sortedZoneTeams.length - prelimCount);
        const drawn = drawSeededGroups(
          r1Teams,
          `${baseKey}_r1`,
          `${z.name} (Round 1)`,
          4,
          false,
          false,
          year,
          1,
          'R1 Preliminary Pool'
        );
        const ofcStage =
          year <= 1998
            ? 'OFC_1998'
            : year <= 2002
              ? 'OFC_TWO_GROUPS_FINAL'
              : year <= 2006
                ? 'OFC_2006'
                : year <= 2010
                  ? 'OFC_2010'
                  : year <= 2014
                    ? 'OFC_2014'
                    : 'OFC_2018';
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'Multi-Stage OFC Path',
          isDoubleLeg: false,
          isKnockoutTies: false,
          zoneStageType: ofcStage,
          currentRound: 1,
          totalRounds: ofcStage === 'OFC_2018' ? 4 : ofcStage === 'OFC_2010' || ofcStage === 'OFC_TWO_GROUPS_FINAL' ? 2 : 3,
          roundLabel: 'Round 1: Preliminary Pool (Bottom 4)',
          byeTeamIds: byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }
    }

    // Expansion Era (1979–1994 · 24-Team WC) authentic multi-stage confederation pathways
    if (mode === 'ERA_AUTO' && effectiveStyle === 'EXPANSION_ERA') {
      if (z.key === 'CAF' && sortedZoneTeams.length >= 12) {
        if (year <= 1988) {
          // 1982 & 1986 CAF: Pure Home & Away Two-Legged Knockout Bracket (2 Final Winners)
          const N = sortedZoneTeams.length;
          const targetNext = N > 32 ? 32 : N > 16 ? 16 : 8;
          const totalRounds = targetNext === 32 ? 5 : targetNext === 16 ? 4 : 3;
          const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: `${totalRounds}-Round CAF Two-Legged Knockout Path (1982–1986)`,
            isDoubleLeg: true,
            isKnockoutTies: true,
            zoneStageType: 'CAF_KO_4ROUND',
            currentRound: 1,
            totalRounds,
            roundLabel: `Round 1: ${red.tieCount} Two-Legged Ties (${red.byeTeams.length} Byes)`,
            byeTeamIds: red.byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: red.drawn.groups,
            drawPots: red.drawn.drawPots,
            drawMethodLabel: red.drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        if (year <= 1991 && sortedZoneTeams.length >= 16) {
          // 1990 CAF: Preliminary Knockouts -> 4 Groups of 4 -> 2 Final Ties
          const N = sortedZoneTeams.length;
          const targetNext = N > 32 ? 32 : 16;
          const totalRounds = targetNext === 32 ? 4 : N > 16 ? 3 : 2;
          if (N === 16) {
            const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, 4, true, false, year, 4);
            return {
              id: `zone_${z.key}`,
              name: z.name,
              confederation: z.conf,
              slots: z.directSlots,
              directSlots: z.directSlots,
              playoffBerths: z.playoffBerths,
              formatLabel: 'CAF 4 Groups of 4 -> Final Play-Off Ties',
              isDoubleLeg: true,
              isKnockoutTies: false,
              zoneStageType: 'CAF_1990',
              currentRound: 1,
              totalRounds: 2,
              roundLabel: 'Round 1: 4 Groups of 4 (Winners to Final Ties)',
              lockedQualifiedIds: [],
              completedRounds: [],
              groups: drawn.groups,
              drawPots: drawn.drawPots,
              drawMethodLabel: drawn.drawMethodLabel,
              qualifiedIds: [],
            };
          }
          const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: 'CAF Path: Knockouts -> 4 Groups of 4 -> Final Ties (1990)',
            isDoubleLeg: true,
            isKnockoutTies: true,
            zoneStageType: 'CAF_1990',
            currentRound: 1,
            totalRounds,
            roundLabel: `Round 1: ${red.tieCount} Preliminary Knockout Ties (${red.byeTeams.length} Byes)`,
            byeTeamIds: red.byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: red.drawn.groups,
            drawPots: red.drawn.drawPots,
            drawMethodLabel: red.drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        if (sortedZoneTeams.length >= 18) {
          // 1994 CAF: 9 Groups -> Final 3 Groups of 3 (Winners Qualify)
          const gCount = sortedZoneTeams.length >= 27 ? 9 : 6;
          const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / gCount), true, false, year, gCount);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: `2-Round CAF Path (${gCount} Groups -> 3 Final Groups of 3)`,
            isDoubleLeg: true,
            isKnockoutTies: false,
            zoneStageType: 'CAF_1994',
            currentRound: 1,
            totalRounds: 2,
            roundLabel: `Round 1: ${gCount} Qualification Groups`,
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
      }

      if (z.key === 'AFC' && sortedZoneTeams.length >= 16) {
        if (year <= 1988) {
          const gCount = 8;
          const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / gCount), true, false, year, gCount);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '3-Round AFC Path (8 Groups -> Zone Semis -> Zone Finals)',
            isDoubleLeg: true,
            isKnockoutTies: false,
            zoneStageType: 'AFC_1986',
            currentRound: 1,
            totalRounds: 3,
            roundLabel: 'Round 1: 8 West & East Zone Groups (Winners Advance)',
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const gCount = 6;
        const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / gCount), true, false, year, gCount);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '2-Round AFC Path (6 Groups -> Final 6-Team Group)',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'AFC_1994',
          currentRound: 1,
          totalRounds: 2,
          roundLabel: 'Round 1: 6 Qualification Groups (Winners Advance)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CONCACAF' && sortedZoneTeams.length >= 10) {
        const N = sortedZoneTeams.length;
        if (year <= 1988) {
          const targetNext = N > 18 ? 18 : 9;
          const totalRounds = targetNext === 18 ? 4 : N > 9 ? 3 : 2;
          const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: 'CONCACAF Championship (Ties -> 3x3 -> Final 3 Group)',
            isDoubleLeg: true,
            isKnockoutTies: true,
            zoneStageType: 'CONCACAF_1986',
            currentRound: 1,
            totalRounds,
            roundLabel: `Round 1: ${red.tieCount} Preliminary Knockout Ties (${red.byeTeams.length} Byes)`,
            byeTeamIds: red.byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: red.drawn.groups,
            drawPots: red.drawn.drawPots,
            drawMethodLabel: red.drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const targetNext = N > 16 ? 16 : 8;
        const totalRounds = targetNext === 16 ? 4 : N > 8 ? 3 : 2;
        const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'CONCACAF Path (Prelims -> 2x4 Groups -> Final 4 Group)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'CONCACAF_1994',
          currentRound: 1,
          totalRounds,
          roundLabel: `Round 1: ${red.tieCount} Preliminary Knockout Ties (${red.byeTeams.length} Byes)`,
          byeTeamIds: red.byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: red.drawn.groups,
          drawPots: red.drawn.drawPots,
          drawMethodLabel: red.drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CONMEBOL' && year <= 1990 && sortedZoneTeams.length >= 9 && z.directSlots + z.playoffBerths >= 4) {
        const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, 4, true, false, year, 3);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'CONMEBOL 3 Groups (Winners Direct) + Play-Off Round',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'CONMEBOL_1986',
          currentRound: 1,
          totalRounds: 2,
          roundLabel: 'Round 1: 3 Groups (Group Winners Direct · Others to Play-Off)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'ASIA_OFC' && sortedZoneTeams.length >= 10) {
        const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / 4), true, false, year, 4);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'Asia-Oceania: 4 Groups -> Final 4-Team Double RR',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'ASIA_OFC_CLASSIC',
          currentRound: 1,
          totalRounds: 2,
          roundLabel: 'Round 1: 4 Regional Groups (Winners to Final 4 Group)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'OFC' && sortedZoneTeams.length >= 4) {
        if (year <= 1991) {
          const byeTeams = sortedZoneTeams.slice(0, Math.max(1, sortedZoneTeams.length - 4));
          const r1Teams = sortedZoneTeams.slice(byeTeams.length);
          const drawn = drawSeededGroups(r1Teams, `${baseKey}_r1`, `${z.name} (Round 1)`, 2, true, true, year, Math.floor(r1Teams.length / 2), 'Tie');
          return {
            id: `zone_${z.key}`,
            name: z.name,
            confederation: z.conf,
            slots: z.directSlots,
            directSlots: z.directSlots,
            playoffBerths: z.playoffBerths,
            formatLabel: '2-Round OFC Path (R1 Ties -> 3-Team Final Pool)',
            isDoubleLeg: true,
            isKnockoutTies: true,
            zoneStageType: 'OFC_1990',
            currentRound: 1,
            totalRounds: 2,
            roundLabel: 'Round 1: OFC Two-Legged Ties',
            byeTeamIds: byeTeams.map((t) => t.id),
            lockedQualifiedIds: [],
            completedRounds: [],
            groups: drawn.groups,
            drawPots: drawn.drawPots,
            drawMethodLabel: drawn.drawMethodLabel,
            qualifiedIds: [],
          };
        }
        const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / 2), true, false, year, 2);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: '2-Round OFC Path (2 Groups -> Two-Legged Final)',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'OFC_TWO_GROUPS_FINAL',
          currentRound: 1,
          totalRounds: 2,
          roundLabel: 'Round 1: 2 OFC Groups (Winners to Two-Legged Final)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }
    }

    // Classic Post-War (1966–1978) multi-stage confederation formats
    if (mode === 'ERA_AUTO' && effectiveStyle === 'CLASSIC_POSTWAR' && year >= 1966) {
      if (z.key === 'CAF' && sortedZoneTeams.length >= 6) {
        const N = sortedZoneTeams.length;
        const targetNext = N > 24 ? 24 : N > 12 ? 12 : N > 6 ? 6 : 3;
        const totalRounds = targetNext === 24 ? 5 : targetNext === 12 ? 4 : targetNext === 6 ? 3 : 2;
        const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'CAF Knockouts -> Final 3-Team Double RR Group (1970–1978)',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'CAF_KO_FINAL_GROUP',
          currentRound: 1,
          totalRounds,
          roundLabel: `Round 1: ${red.tieCount} Two-Legged Knockout Ties (${red.byeTeams.length} Byes)`,
          byeTeamIds: red.byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: red.drawn.groups,
          drawPots: red.drawn.drawPots,
          drawMethodLabel: red.drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'ASIA_OFC' && sortedZoneTeams.length >= 10) {
        const drawn = drawSeededGroups(sortedZoneTeams, `${baseKey}_r1`, z.name, Math.ceil(sortedZoneTeams.length / 4), true, false, year, 4);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'Asia-Oceania: 4 Groups -> Final 4-Team Double RR (1970–1978)',
          isDoubleLeg: true,
          isKnockoutTies: false,
          zoneStageType: 'ASIA_OFC_CLASSIC',
          currentRound: 1,
          totalRounds: 2,
          roundLabel: 'Round 1: 4 Regional Groups (Winners to Final 4 Group)',
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }

      if (z.key === 'CONCACAF' && sortedZoneTeams.length >= 10) {
        const N = sortedZoneTeams.length;
        const targetNext = N > 18 ? 18 : 9;
        const totalRounds = targetNext === 18 ? 4 : 3;
        const red = buildPowerReductionZone(sortedZoneTeams, targetNext, baseKey, z.name, 1, year, zoneSeeding);
        return {
          id: `zone_${z.key}`,
          name: z.name,
          confederation: z.conf,
          slots: z.directSlots,
          directSlots: z.directSlots,
          playoffBerths: z.playoffBerths,
          formatLabel: 'CONCACAF Championship Ties -> 3x3 -> Final Group',
          isDoubleLeg: true,
          isKnockoutTies: true,
          zoneStageType: 'CONCACAF_1986',
          currentRound: 1,
          totalRounds,
          roundLabel: `Round 1: ${red.tieCount} Preliminary Knockout Ties (${red.byeTeams.length} Byes)`,
          byeTeamIds: red.byeTeams.map((t) => t.id),
          lockedQualifiedIds: [],
          completedRounds: [],
          groups: red.drawn.groups,
          drawPots: red.drawn.drawPots,
          drawMethodLabel: red.drawn.drawMethodLabel,
          qualifiedIds: [],
        };
      }
    }

    let targetGroupSize = 5;
    let doubleLeg = true;
    let forcedGroups: number | undefined;
    if (isKnockoutTies) {
      targetGroupSize = 2;
      doubleLeg = true;
    } else if (effectiveStyle === 'EARLY_MINI_GROUPS' || effectiveStyle === 'MINI_GROUPS') {
      if (effectiveStyle === 'EARLY_MINI_GROUPS' && z.key === 'UEFA' && z.directSlots >= 6 && z.teams.length >= 16) {
        forcedGroups = Math.max(3, Math.floor(z.directSlots / 2));
        targetGroupSize = Math.ceil(z.teams.length / forcedGroups);
        doubleLeg = false;
      } else {
        targetGroupSize = 3;
        doubleLeg = z.teams.length <= 2;
      }
    } else if (effectiveStyle === 'CLASSIC_POSTWAR' || effectiveStyle === 'CLASSIC_DOUBLE_RR') {
      targetGroupSize = z.key === 'CONMEBOL' ? 3 : 4;
      doubleLeg = true;
    } else if (effectiveStyle === 'EXPANSION_ERA') {
      if (z.key === 'UEFA' && z.directSlots >= 8) {
        forcedGroups = Math.max(4, Math.min(7, Math.floor(z.directSlots / 2)));
        targetGroupSize = Math.ceil(z.teams.length / forcedGroups);
        doubleLeg = true;
      } else if (z.key === 'OFC' && z.teams.length <= 6) {
        forcedGroups = 1;
        targetGroupSize = z.teams.length;
        doubleLeg = true;
      } else {
        targetGroupSize = 4;
        doubleLeg = true;
      }
    } else {
      if (z.key === 'CONMEBOL') {
        targetGroupSize = 10;
        doubleLeg = true;
      } else if (z.key === 'CAF' && z.teams.length >= 48) {
        targetGroupSize = 6;
        forcedGroups = 9;
        doubleLeg = true;
      } else if (z.key === 'UEFA') {
        targetGroupSize = 5;
        doubleLeg = true;
      } else if (z.key === 'OFC' && z.teams.length <= 6) {
        forcedGroups = 1;
        targetGroupSize = z.teams.length;
        doubleLeg = true;
      } else {
        targetGroupSize = 4;
        doubleLeg = true;
      }
    }

    if(type==='OLYMPICS'&&mode==='ERA_AUTO'&&year>=1996){
      forcedGroups=Math.min(z.directSlots+z.playoffBerths||1,Math.ceil(z.teams.length/4));
      targetGroupSize=Math.ceil(z.teams.length/forcedGroups);
      doubleLeg=targetGroupSize<=6;
    }
    if (effectiveStyle === 'EARLY_MINI_GROUPS' && z.directSlots > 0) {
      forcedGroups = Math.min(forcedGroups ?? Math.ceil(z.teams.length / targetGroupSize), z.directSlots);
      targetGroupSize = Math.ceil(z.teams.length / forcedGroups);
    }
    const drawn = drawSeededGroups(
      sortedZoneTeams,
      baseKey,
      z.name,
      targetGroupSize,
      doubleLeg,
      isKnockoutTies,
      year,
      forcedGroups,
      'Group',
      zoneSeeding
    );

    if (effectiveStyle === 'EARLY_MINI_GROUPS' && !z.playoffBerths) {
      // Assign each berth to a group before play, larger groups first.
      const ordered = [...drawn.groups].sort((a, b) => b.nationIds.length - a.nationIds.length);
      for (const group of ordered) group.directSlots = 0;
      let remaining = z.directSlots;
      for (let place = 1; remaining && place <= sortedZoneTeams.length; place++) {
        for (const group of ordered) {
          if (remaining && group.nationIds.length >= place) {
            group.directSlots = place;
            remaining--;
          }
        }
      }
    }
    const formatLabel = isKnockoutTies
      ? 'Two-Legged Ties'
      : z.key === 'CONMEBOL' && targetGroupSize >= 10
        ? 'Single Round-Robin League'
        : `${targetGroupSize}T ${doubleLeg ? 'Home & Away' : 'Single RR'}`;

    return {
      id: `zone_${z.key}`,
      name: z.name,
      confederation: z.conf,
      slots: z.directSlots,
      directSlots: z.directSlots,
      playoffBerths: z.playoffBerths,
      formatLabel,
      isDoubleLeg: doubleLeg,
      isKnockoutTies,
      zoneStageType: 'STANDARD',
      currentRound: 1,
      totalRounds: 1,
      roundLabel:
        z.key === 'CONMEBOL' && targetGroupSize >= 10
          ? 'Single Continental League'
          : `${drawn.groups.length} Qualification Groups`,
      completedRounds: [],
      groups: drawn.groups,
      drawPots: drawn.drawPots,
      drawMethodLabel: drawn.drawMethodLabel,
      qualifiedIds: [],
    };
  });

  return { zones, playoffSlots, formatName: year===2030 && type==='WORLD_CUP' && teamCount===48 && !official2030 ? 'Alternative-world qualification' : formatName,
    formatDesc: year===2030 && type==='WORLD_CUP' && teamCount===48 && !official2030 ? 'Projected allocations adapted to the available associations or custom format.' : formatDesc };
}

// Only use a reservation for its original participants. Propagation works
// on detached slots, so a corrected semifinal cannot mutate the old save.
function discardChangedPairing(slot:Match){
  const report=slot.predetermined;
  if(report&&(slot.homeId!==report.homeId||slot.awayId!==report.awayId)){
    delete slot.predetermined;
    delete slot.predictionRevision;
  }
}

export function propagateQualificationPlayoffs(matches: Match[],includePredicted=false): Match[] {
  const copy = matches.map((m) => ({ ...m }));
  const finals = copy.filter((m) => m.id.startsWith('PF_'));
  for (const pf of finals) {
    const idx = pf.id.replace('PF_', '');
    const pair = ['a','b'].map(side=>copy.find(m=>m.id===`PS_${idx}${side}`));
    if (pair.every(Boolean)) {
      const [homeId,awayId] = pair.map(m=>m?.played?m.winnerId??null:includePredicted?m?.predetermined?.winnerId??null:null);
      if(pf.played && (pf.homeId!==homeId || pf.awayId!==awayId)) throw new Error('Reset the affected playoff final first.');
      pf.homeId=homeId; pf.awayId=awayId;
      continue;
    }
    const semi = copy.find((m) => m.id === `PS_${idx}`);
    if (semi) {
      const entrant=semi.played?semi.winnerId??null:includePredicted?semi.predetermined?.winnerId??null:null;
      if(pf.played && pf.awayId!==entrant) throw new Error('Reset the affected playoff final first.');
      pf.awayId=entrant;
    }
  }
  for(const slot of finals)discardChangedPairing(slot);
  return copy;
}

function matchPlayoffRoutes<T extends {route: string; nationId: string}>(paths: string[][], entrants: T[]) {
  // CONCACAF has two berths in 2026. Preserve both qualifiers' paths if
  // they return, even if they finish in a different order in the simulation.
  const remaining = [...entrants];
  const preference = (id: string) => id === 'jamaica' ? -1 : id === 'suriname' ? 1 : 0;
  remaining.sort((a,b) => preference(a.nationId) - preference(b.nationId));
  const bracket: T[][] = [];
  for (const path of paths) {
    const row: T[] = [];
    for (const confed of path) {
      const index = remaining.findIndex(e => e.route === confed);
      if (index < 0) return;
      row.push(remaining.splice(index, 1)[0]);
    }
    bracket.push(row);
  }
  if (!remaining.length) return bracket;
}

export function drawQualificationPlayoffs(
  tournament: Tournament,
  nations: Record<string, Nation>,
  completedTournaments: Tournament[] = []
): Tournament {
  if (!tournament.qualificationZones || tournament.qualificationZones.some(pendingReview) || !tournament.playoffSlots || tournament.playoffSlots <= 0) {
    return tournament;
  }

  if(tournament.status!=='QUALIFYING'||tournament.playoffPhase!=='PENDING'||
    !tournament.qualificationZones.every(isZoneQualifyingDone)) return tournament;
  const poSeeding = resolveSeedingSystem({
    competitionType: tournament.type,
    year: tournament.year,
    phase: 'IC_PLAYOFF',
    nations,
    completedTournaments,
    currentTournament: tournament,
  });

  const entrants: { nationId: string; zoneName: string; route: string; seedScore: number }[] = [];
  const updatedZones = tournament.qualificationZones.map((zone) => {
    const outcomes = extractZoneSlotOutcomes(zone, nations, tournament.year, tournament.type);
    const directIds = outcomes.directIds;
    const poIds = outcomes.icPoIds;
    for (const id of poIds) {
      entrants.push({
        nationId: id,
        zoneName: zone.name,
        route: zone.confederation ?? zone.id.replace('zone_', ''),
        seedScore: poSeeding.scores[id] ?? nations[id]?.elo ?? 1500,
      });
    }
    return { ...zone, qualifiedIds:directIds,groups:zone.groups.map(g=>({...g,
      officialTable:computeGroupStandings(g,nations,tournament.year,tournament.type,zone.confederation)})) };
  });

  const slots = tournament.playoffSlots;
  const drawnIds=[...automaticHosts(tournament),...tournament.autoQualifiedIds??[],
    ...updatedZones.flatMap(z=>z.qualifiedIds),...entrants.map(e=>e.nationId)];
  // The seeded 1958 bracket can pair two withdrawals. If the sole
  // remaining Afro-Asian finalist then withdraws, the other route wins
  // by walkover. Never redraw completed ties or invent a participant.
  const region=updatedZones.find(z=>z.zoneStageType==='AFRO_ASIA_1958')
  if(tournament.type==='WORLD_CUP'&&tournament.year===1958&&slots===1&&
    entrants.length===1&&entrants[0].route==='UEFA'&&region?.currentRound===4&&
    region.groups.length===1&&!region.groups[0].nationIds.length&&
    region.groups[0].withdrawnIds?.includes('sudan')&&region.playoffBerths===1&&
    new Set(drawnIds).size===drawnIds.length&&drawnIds.length===tournament.teamCount&&
    updatedZones.every(z=>z.qualifiedIds.length===(z.directSlots??z.slots))){
    const winnerId=entrants[0].nationId
    return stampTournamentMatchYears({...tournament,qualificationZones:updatedZones,
      pendingHistoricalPlayoffs:undefined,usedHistoricalPlayoffs:false,playoffPhase:'DONE',
      playoffMatches:[{id:'PF_0',stage:'PLAYOFF',slotIndex:0,groupName:'Playoff Final 1',
        zoneName:'Qualification Playoffs',homeId:winnerId,awayId:null,homeScore:null,awayScore:null,
        played:true,resolution:'WALKOVER',winnerId,narrative:'Walkover — no remaining Afro-Asian entrant.'}]})
  }
  const eightTeam2030 = tournament.type==='WORLD_CUP' && tournament.year===2030 && slots===2 && entrants.length===8;
  if ((!eightTeam2030 && ![2*slots,3*slots].includes(entrants.length)) || new Set(drawnIds).size!==drawnIds.length ||
      updatedZones.some(z=>z.qualifiedIds.length!==(z.directSlots??z.slots))) {
    throw new Error(tournament.name+' — playoff draw stopped. Check duplicate entrants and zone allocations.');
  }
  const sortedByElo = [...entrants].sort((a, b) => b.seedScore - a.seedScore);
  const playoffMatches: Match[] = [];

  const paths = tournament.pendingHistoricalPlayoffs === true ? recordedPlayoffRoutes(tournament) : undefined;
  const bracket = paths && matchPlayoffRoutes(paths, entrants);
  if (eightTeam2030) {
    // Rank the eight entrants, place the first two in separate paths, then
    // partition the remaining six without duplicate confederations in a path.
    const [first,second,...rest] = sortedByElo;
    const paths = [first,second].map(e=>[e]);
    const distribute = (i:number):boolean => {
      if(i===rest.length) return paths.every(p=>p.length===4);
      const e=rest[i];
      for(const p of paths) {
        if(p.length===4 || p.some(x=>x.route===e.route)) continue;
        p.push(e);
        if(distribute(i+1)) return true;
        p.pop();
      }
      return false;
    };
    if(!distribute(0)) throw Error('2030 playoff draw: no valid confederation-separated pathways.');
    for (const [i,p] of paths.entries()) {
      for (const [side,h,a] of [['a',p[0],p[3]],['b',p[1],p[2]]] as const) {
        playoffMatches.push({id:`PS_${i}${side}`,stage:'PLAYOFF',slotIndex:playoffMatches.length,
          groupName:`Path ${i+1} · Semifinal ${side.toUpperCase()}`,zoneName:'Inter-Confederation Playoff',
          homeId:h.nationId,awayId:a.nationId,homeScore:null,awayScore:null,played:false,matchday:1,centralVenue:true});
      }
    }
    for(let i=0;i<2;i++) playoffMatches.push({id:`PF_${i}`,stage:'PLAYOFF',slotIndex:4+i,
      groupName:`Path ${i+1} · Final`,zoneName:'Inter-Confederation Playoff',
      homeId:null,awayId:null,homeScore:null,awayScore:null,played:false,matchday:2,centralVenue:true});
  } else if (sortedByElo.length === slots * 3) {
    // Two-round seeded bracket (e.g., FIFA 2026 6-team IC Playoff for 2 spots)
    const seeded = bracket ? bracket.map(path => path[2]) : sortedByElo.slice(0, slots);
    const unseeded = sortedByElo.slice(slots);
    let freshPaths: typeof bracket;
    if (!bracket && tournament.type==='WORLD_CUP' && tournament.year===2026 && tournament.ruleVersion===2 &&
        slots===2 && entrants.length===6) {
      for(const a of unseeded) {
        for(const b of unseeded) {
          if(a===b) continue;
          const remainder=unseeded.filter(e=>e!==a&&e!==b);
          const paths=[[a,b,seeded[0]],[...remainder,seeded[1]]];
          if(paths.every(p=>new Set(p.map(e=>e.route)).size===3)) {freshPaths=paths; break;}
        }
        if(freshPaths) break;
      }
      // Alternate-world allocations can require repeated confederations.
      // The official six-team field always has a valid split.
    }
    const assignedPaths=bracket??freshPaths;
    for (let i = 0; i < slots; i++) {
      const h = assignedPaths ? assignedPaths[i][0] : unseeded[i];
      const a = assignedPaths ? assignedPaths[i][1] : unseeded[unseeded.length - 1 - i];
      playoffMatches.push({
        id: `PS_${i}`,
        stage: 'PLAYOFF',
        slotIndex: i,
        groupName: `Playoff Semifinal ${i + 1}`,
        zoneName: 'Inter-Confederation Playoff',
        homeId: h?.nationId ?? null,
        awayId: a?.nationId ?? null,
        ...(tournament.type==='WORLD_CUP' && tournament.year===2026 && tournament.ruleVersion===2 ? {matchday:1,centralVenue:true} : {}),
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < slots; i++) {
      playoffMatches.push({
        id: `PF_${i}`,
        stage: 'PLAYOFF',
        slotIndex: slots + i,
        groupName: `Playoff Final ${i + 1}`,
        zoneName: 'Inter-Confederation Playoff',
        homeId: seeded[i]?.nationId ?? null,
        awayId: null,
        ...(tournament.type==='WORLD_CUP' && tournament.year===2026 && tournament.ruleVersion===2 ? {matchday:2,centralVenue:true} : {}),
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
  } else {
    // Single-round knockout playoff ties
    const pairCount = Math.min(slots, Math.floor(sortedByElo.length / 2));
    const topHalf = sortedByElo.slice(0, pairCount);
    const botHalf = sortedByElo.slice(pairCount, pairCount * 2).reverse();
    // Swap bottom-half pairs if needed to reduce same-zone clashes
    for (let i = 0; i < pairCount - 1; i++) {
      if (topHalf[i].zoneName === botHalf[i].zoneName && topHalf[i].zoneName !== botHalf[i + 1].zoneName) {
        [botHalf[i], botHalf[i + 1]] = [botHalf[i + 1], botHalf[i]];
      }
    }
    for (let i = 0; i < pairCount; i++) {
      playoffMatches.push({
        id: `PF_${i}`,
        stage: 'PLAYOFF',
        slotIndex: i,
        groupName: `Playoff Final ${i + 1}`,
        zoneName: 'Qualification Playoffs',
        homeId: bracket?.[i][0]?.nationId ?? topHalf[i].nationId,
        awayId: bracket?.[i][1]?.nationId ?? botHalf[i].nationId,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
  }

  return stampTournamentMatchYears({
    ...tournament,
    qualificationZones: updatedZones,
    pendingHistoricalPlayoffs: undefined,
    usedHistoricalPlayoffs: Boolean(bracket),
    playoffMatches,
    playoffPhase: playoffMatches.length > 0 ? 'ACTIVE' : 'NONE',
  });
}

export function recordedFinalsOption(t: Tournament) {
  const spec = getHistoricalFinalsDraw(t.type, t.year);
  if (!spec || t.drawMode === 'TIMELINE' || t.finalsFormat === 'SWISS_LEAGUE') return;
  const slots = spec.initialKnockoutPairs ? spec.initialKnockoutPairs.length * 2
    : spec.groups.reduce((count, group) => count + group.nationIds.length, 0);
  if (slots !== t.teamCount || (!spec.initialKnockoutPairs && spec.groups.length < 2)) return;
  const format = t.pinnedFinals || (t.finalsFormat && t.finalsFormat !== 'STANDARD_GROUPS')
    ? t.finalsFormat : getHistoricalFinalsFormat(t.type, t.year, slots).finalsFormat;
  if (!!spec.initialKnockoutPairs !== (format === 'STRAIGHT_KNOCKOUT')) return;
  return spec;
}

function fitHistoricalFinals(t: Tournament, ids: string[], nations: Record<string, Nation>) {
  const spec = recordedFinalsOption(t);
  if (!spec) return;
  const resolve = (id: string) => resolveHistoricalId(id, nations) ?? id;
  const slots = spec.initialKnockoutPairs?.map(p => [p.homeId, p.awayId]) ?? spec.groups.map(g => g.nationIds);
  const fill = fitRecordedGroups(slots.map(row => row.map(resolve)), ids, nations, t.type, t.year);
  if (!fill) return;
  const team = (id: string) => fill.get(resolve(id)) ?? resolve(id);
  const pairs = spec.initialKnockoutPairs?.map(p => ({
    stage: p.stage, homeId: team(p.homeId), awayId: team(p.awayId),
  }));
  const groups = spec.groups.map((g, i) => {
    const nationIds = g.nationIds.map(team);
    return {...g, nationIds, matches: buildRoundRobinMatches(nationIds, 'recorded_finals_' + i, 'GROUP', g.name)};
  });
  const pots = spec.pots?.map(row => row.map(team));
  const listed = pots?.flat() ?? [];
  const drawPots = pots && listed.length === ids.length && ids.every(id => listed.includes(id)) ? namedPots(pots) : [];
  const drawMethodLabel = (pairs ? 'Historical knockout draw' : 'Historical finals groups') +
    (fill.size ? ' · ' + fill.size + (fill.size === 1 ? ' replacement' : ' replacements') : '');
  return { pairs, groups, drawPots, drawMethodLabel };
}

export function finalizeQualificationsAndDrawFinals(
  tournament: Tournament,
  nations: Record<string, Nation>,
  completedTournaments: Tournament[] = []
): Tournament {
  if (!tournament.qualificationZones||tournament.qualificationZones.some(pendingReview)) return tournament;

  if (tournament.status !== 'QUALIFYING' || !tournament.qualificationZones.every(isZoneQualifyingDone) || ['ACTIVE','PENDING'].includes(tournament.playoffPhase ?? '')) return tournament;
  const hasPlayoffs = (tournament.playoffMatches ?? []).length > 0;
  const updatedZones = tournament.qualificationZones.map((zone) => {
    if(tournament.type==='AFCON' && zone.directSlots===tournament.teamCount && !zone.automaticIds){
      const automaticIds=automaticHosts(tournament);
      const directSlots=zone.directSlots-automaticIds.length;
      zone={...zone,automaticIds,directSlots,slots:directSlots};
    }
    const directCount = zone.directSlots ?? zone.slots;
    if (hasPlayoffs && zone.qualifiedIds.length >= directCount) {
      const evidence=extractZoneSlotOutcomes(zone,nations,tournament.year,tournament.type).directIds;
      if(zone.groups.some(g=>g.officialTable) && evidence.some(id=>!zone.qualifiedIds.includes(id)))
        throw new Error('Direct qualifiers no longer match the playoff draw in '+zone.name+'.');
      return zone;
    }
    const { directIds } = extractZoneSlotOutcomes(zone, nations, tournament.year, tournament.type);
    return { ...zone, qualifiedIds: directIds };
  });

  const playoffWinnerIds = hasPlayoffs
    ? (tournament.playoffMatches ?? [])
        .filter((m) => m.id.startsWith('PF_') && m.winnerId)
        .map((m) => m.winnerId!)
    : [];

  const hostIds = getTournamentHostIds(tournament);
  const routes = automaticRoutes(tournament);
  const problem = (detail: string) => new Error(tournament.name + ' — finals draw stopped. ' + detail);
  for (const z of updatedZones) {
    const seats = z.directSlots ?? z.slots;
    if (z.qualifiedIds.length !== seats) throw problem(z.name + ' supplied ' + z.qualifiedIds.length + ' of ' + seats + ' direct qualifiers.');
    for (const nationId of z.qualifiedIds) routes.push({nationId,kind:'Direct',zoneId:z.id});
  }
  if (playoffWinnerIds.length !== (tournament.playoffSlots ?? 0)) throw problem('Playoff places are unresolved.');
  for (const m of tournament.playoffMatches ?? []) {
    if (!m.id.startsWith('PF_')) continue;
    if (!m.played || !m.winnerId || ![m.homeId,m.awayId].includes(m.winnerId)) throw problem('Invalid playoff winner in ' + m.id);
    routes.push({nationId:m.winnerId,kind:'Playoff',matchId:m.id});
  }
  if (tournament.type === 'EUROS' && tournament.year === 1992 && !nations.ussr?.active && nations.cis) {
    for (const route of routes) if (route.nationId === 'ussr') route.nationId = 'cis';
  }
  const finalIds = routes.map(r => r.nationId);
  const bad = finalIds.find((id,i) => !nations[id] || finalIds.indexOf(id) !== i);
  if (bad) throw problem('Duplicate or missing association ' + bad + '. Check the qualification routes.');
  if (routes.length !== tournament.teamCount) throw problem(routes.length + ' qualifying routes for ' + tournament.teamCount + ' places.');
  const legacyDraws=!!simulationRules()?.legacyQualificationDraws;
  const requested = !legacyDraws && tournament.pendingHistoricalFinals === true;
  const recorded = requested ? fitHistoricalFinals(tournament, finalIds, nations) : undefined;
  const fallback = requested && !recorded ? 'Historical draw incompatible · ' : '';
  tournament = legacyDraws ? {...tournament,qualificationRoutes:routes} : {...tournament, qualificationRoutes: routes, pendingHistoricalFinals: undefined, useRecordedFinals: !!recorded};
  for (const [i,z] of updatedZones.entries()) updatedZones[i]={...z,groups:z.groups.map(g=>({...g,
    officialTable:computeGroupStandings(g,nations,tournament.year,tournament.type,z.confederation)}))};
  const participants = finalIds.map(id => nations[id]);
  const baseHistFmt = tournament.drawMode === 'TIMELINE' ? {
    finalsFormat: (tournament.year === 1934 ? 'WINNERS_ONLY_SF' : 'STANDARD_GROUPS') as FinalsFormatType,
    procedureNote: tournament.year === 1934 ? 'Group winners advance to semifinals.' : 'Top two advance to quarterfinals.'
  } : getHistoricalFinalsFormat(tournament.type, tournament.year, participants.length);
  const histFmt =
    tournament.finalsFormat && (tournament.pinnedFinals || tournament.finalsFormat !== 'STANDARD_GROUPS')
      ? {
          finalsFormat: tournament.finalsFormat,
          procedureNote:
            tournament.finalsFormat === 'SWISS_LEAGUE'
              ? `Fixed league phase Format: ${participants.length} nations in a single seeded League Phase table -> Top ${leagueCutoff(participants.length)} advance to Knockouts.`
              : tournament.finalsFormat === baseHistFmt.finalsFormat ? baseHistFmt.procedureNote : undefined,
        }
      : baseHistFmt;

  if (histFmt.finalsFormat === 'STRAIGHT_KNOCKOUT') {
    tournament=applyStageTransitionCardAmnesty(tournament,'QUALS_TO_FINALS');
    if(legacyDraws){
      // Keep recorded bracket positions for returning qualifiers. New qualifiers fill vacant slots.
      const recorded = tournament.drawMode === 'HISTORICAL_DRAW' &&
        (tournament.useRecordedFinals ?? (tournament.type==='WORLD_CUP' && (tournament.year===1934 || tournament.austriaWithdraws!==undefined)))
        ? getHistoricalFinalsDraw(tournament.type, tournament.year)?.initialKnockoutPairs : undefined;
      if (recorded && finalIds.length === recorded.length * 2) {
        const original = new Set(recorded.flatMap(p => [p.homeId, p.awayId]));
        const replacements = finalIds.filter(id => !original.has(id));
        const slot = (id: string) => finalIds.includes(id) ? id : replacements.shift()!;
        const pairs = recorded.map(p => ({
          stage: p.stage, homeId: slot(p.homeId), awayId: slot(p.awayId),
          walkoverWinner: tournament.austriaWithdraws && finalIds.includes('austria') ? p.walkoverWinner : undefined
        }));
        const bracket = buildStraightKnockoutFromPairs(pairs, nations);
        return stampTournamentMatchYears({
          ...tournament, ...bracket, teamCount: bracket.participantIds.length, qualificationZones: updatedZones,
          qualificationRoutes:routes.map(r=>bracket.participantIds.includes(r.nationId)?r:{...r,vacated:true}),
          finalsFormat: histFmt.finalsFormat, procedureNote: histFmt.procedureNote,
          finalsDrawMethodLabel: 'Historical knockout paths', groups: [], status: 'KNOCKOUT'
        });
      }
    }
    const ko = recorded?.pairs ? buildStraightKnockoutFromPairs(recorded.pairs, nations).knockoutMatches
      : buildStraightKnockoutFromParticipants(participants);
    // A withdrawal still gives the newly drawn opponent a bye.
    if (!legacyDraws && tournament.austriaWithdraws && finalIds.includes('austria')) {
      const tie = ko.find(m => m.homeId === 'austria' || m.awayId === 'austria')!;
      if (tie.homeId === 'austria') tie.homeId = null;
      else tie.awayId = null;
      Object.assign(tie, { played: true, resolution: 'WALKOVER', homeScore: 0, awayScore: 0,
        winnerId: tie.homeId ?? tie.awayId, narrative: 'Walkover — Austria withdrew prior to kickoff.' });
      routes.find(r => r.nationId === 'austria')!.vacated = true;
    }
    const entrants = routes.filter(r => !r.vacated).map(r => r.nationId);
    return stampTournamentMatchYears({
      ...tournament,
      qualificationZones: updatedZones,
      playoffPhase: hasPlayoffs ? 'DONE' : tournament.playoffPhase,
      finalsFormat: histFmt.finalsFormat,
      procedureNote: histFmt.procedureNote,
      participantIds: entrants,
      teamCount: entrants.length,
      finalsDrawMethodLabel: recorded?.drawMethodLabel ?? fallback + 'Era Straight Knockout Bracket',
      groups: [],
      knockoutMatches: propagateKnockoutWinners(ko),
      status: 'KNOCKOUT',
    });
  }

  // New timelines seed all actual qualifiers. Older shared saves retain
  // the original pot-slot draws, including the consumed random stream.
  const spec=legacyDraws&&tournament.useRecordedFinals ? getHistoricalFinalsDraw(tournament.type,tournament.year) : null;
  const original=spec?.groups.flatMap(g=>g.nationIds.map(id=>resolveHistoricalId(id,nations) ?? id)) ?? [];
  const template=spec?.groups.map(g=>g.nationIds.map(id=>resolveHistoricalId(id,nations)??id))??[];
  const replacements=template.length?fitRecordedGroups(template,finalIds,nations,tournament.type,tournament.year):undefined;
  const fill=replacements??new Map<string,string>();
  const recordedGroups=spec && replacements
    ? spec.groups.map((g,i)=>{
        const ids=g.nationIds.map(id=>resolveHistoricalId(id,nations) ?? id).map(id=>fill.get(id) ?? id);
        return {...g,nationIds:ids,matches:buildRoundRobinMatches(ids,'recorded_finals_'+i,'GROUP',g.name)};
      }) : undefined;
  const potRecord=legacyDraws&&(tournament.drawMode==='HISTORICAL_DRAW' || tournament.drawMode==='HISTORICAL_POTS') ? getHistoricalFinalsDraw(tournament.type,tournament.year) : null;
  const recordAnchors=tournament.type==='COPA_AMERICA' && tournament.year===2024 ? ['argentina','brazil','mexico','usa'] : hostIds;
  const fixedDraw=potRecord?.pots && redrawPotSlots(potRecord.groups.map(g=>g.nationIds),namedPots(potRecord.pots),
    participants.map(n=>n.id),nations,tournament.year,recordAnchors,tournament.type==='WORLD_CUP',false);
  const drawn = recordedGroups ? {groups:recordedGroups,drawPots:spec?.pots ? namedPots(spec.pots.map(row=>row.map(id=>fill.get(id) ?? id))) : [],drawMethodLabel:fill.size?"Historical finals groups · constrained replacements · "+[...fill].map(([a,b])=>(nations[a]?.code??a)+" → "+nations[b].code).join(", "):"Historical finals groups"} : fixedDraw && potRecord ? {
    drawPots:fixedDraw.drawPots,drawMethodLabel:'Historical finals pots',
    groups:fixedDraw.groups.map((ids,i)=>({...potRecord.groups[i],nationIds:ids,matches:buildRoundRobinMatches(
      ids,'historical_finals_'+i,'GROUP',potRecord.groups[i].name)}))
  } :
    recorded ?? (histFmt.finalsFormat === 'SWISS_LEAGUE'
      ? buildSwissLeagueFromParticipants(participants, hostIds, tournament.year)
      : buildFinalsGroupsFromParticipants(
          participants,
          hostIds,
          tournament.type,
          tournament.year,
          completedTournaments,
          tournament,
          tournament.linkedNationsLeague,
          nations
        ));

  freezeRanking({...tournament,status:'GROUPS',groups:drawn.groups,qualificationZones:updatedZones},nations,completedTournaments);
  return applyStageTransitionCardAmnesty(
    stampTournamentMatchYears({
      ...tournament,
      qualificationZones: updatedZones,
      playoffPhase: hasPlayoffs ? 'DONE' : tournament.playoffPhase,
      finalsFormat: histFmt.finalsFormat,
      procedureNote: histFmt.procedureNote,
      participantIds: participants.map((p) => p.id),
      teamCount: participants.length,
      finalsDrawPots: drawn.drawPots,
      finalsDrawMethodLabel: spec&&!recordedGroups
        ? 'Alternative draw · '+(original.length!==finalIds.length?'recorded field size differs':'recorded slots could not satisfy draw restrictions')+' · '+drawn.drawMethodLabel
        : fallback + drawn.drawMethodLabel,
      groups: drawn.groups,
      status: 'GROUPS',
    }),
    'QUALS_TO_FINALS'
  );
}

export function needsFinalsSecondGroupStage(tournament: Tournament): boolean {
  if (tournament.status !== 'GROUPS') return false;
  if (tournament.firstStageGroups && tournament.firstStageGroups.length > 0) return false;
  return (
    (tournament.finalsFormat === 'FINAL_GROUP_STAGE' && tournament.groups.length > 1) ||
    tournament.finalsFormat === 'SECOND_GROUP_STAGE_2X4' ||
    tournament.finalsFormat === 'SECOND_GROUP_STAGE_4X3'
  );
}

export function advanceFinalsSecondGroupStage(
  tournament: Tournament,
  nations: Record<string, Nation>
): Tournament {
  if (!needsFinalsSecondGroupStage(tournament)) return tournament;
  const firstStandings = tournament.groups.map((g) =>
    computeGroupStandings(g, nations, tournament.year, tournament.type)
  );
  let nextGroups: TournamentGroup[] = [];
  let secondStageLabel = 'Second Group Stage';

  if (tournament.finalsFormat === 'FINAL_GROUP_STAGE') {
    const winners = firstStandings
      .map((s) => s[0]?.nationId)
      .filter((id): id is string => Boolean(id));
    nextGroups = [
      {
        name: 'Final Round-Robin Group',
        nationIds: winners,
        matches: buildRoundRobinMatches(winners, 'final_rr_0', 'GROUP', 'Final Round-Robin Group'),
      },
    ];
    secondStageLabel = 'Final Round-Robin Group (4 Group Winners)';
  } else if (tournament.finalsFormat === 'SECOND_GROUP_STAGE_2X4' && firstStandings.length >= 4) {
    // 1974 / 1978 authentic pairing:
    // Group A = [1st G1, 2nd G2, 1st G3, 2nd G4]; Group B = [2nd G1, 1st G2, 2nd G3, 1st G4]
    const gAIds = [
      firstStandings[0]?.[0]?.nationId,
      firstStandings[1]?.[1]?.nationId,
      firstStandings[2]?.[0]?.nationId,
      firstStandings[3]?.[1]?.nationId,
    ].filter((id): id is string => Boolean(id));
    const gBIds = [
      firstStandings[0]?.[1]?.nationId,
      firstStandings[1]?.[0]?.nationId,
      firstStandings[2]?.[1]?.nationId,
      firstStandings[3]?.[0]?.nationId,
    ].filter((id): id is string => Boolean(id));
    nextGroups = [
      {
        name: 'Second Round Group A',
        nationIds: gAIds,
        matches: buildRoundRobinMatches(gAIds, 'sgs_2x4_A', 'GROUP', 'Second Round Group A'),
      },
      {
        name: 'Second Round Group B',
        nationIds: gBIds,
        matches: buildRoundRobinMatches(gBIds, 'sgs_2x4_B', 'GROUP', 'Second Round Group B'),
      },
    ];
    secondStageLabel = 'Second Group Stage (2 Groups of 4 · Winners to Final)';
  } else if (tournament.finalsFormat === 'SECOND_GROUP_STAGE_4X3' && firstStandings.length >= 6) {
    // 1982 authentic 4x3 pairing:
    // A: [1st G1, 1st G3, 2nd G6]; B: [1st G2, 1st G4, 2nd G5]; C: [2nd G1, 2nd G3, 1st G6]; D: [2nd G2, 2nd G4, 1st G5]
    const buckets: { name: string; ids: (string | undefined)[] }[] = [
      {
        name: 'Second Round Group A',
        ids: [firstStandings[0]?.[0]?.nationId, firstStandings[2]?.[0]?.nationId, firstStandings[5]?.[1]?.nationId],
      },
      {
        name: 'Second Round Group B',
        ids: [firstStandings[1]?.[0]?.nationId, firstStandings[3]?.[0]?.nationId, firstStandings[4]?.[1]?.nationId],
      },
      {
        name: 'Second Round Group C',
        ids: [firstStandings[0]?.[1]?.nationId, firstStandings[2]?.[1]?.nationId, firstStandings[5]?.[0]?.nationId],
      },
      {
        name: 'Second Round Group D',
        ids: [firstStandings[1]?.[1]?.nationId, firstStandings[3]?.[1]?.nationId, firstStandings[4]?.[0]?.nationId],
      },
    ];
    nextGroups = buckets.map((b, idx) => {
      const cleanIds = b.ids.filter((id): id is string => Boolean(id));
      return {
        name: b.name,
        nationIds: cleanIds,
        matches: buildRoundRobinMatches(cleanIds, `sgs_4x3_${idx}`, 'GROUP', b.name),
      };
    });
    secondStageLabel = 'Second Group Stage (4 Groups of 3 · Winners to SF)';
  }

  return stampTournamentMatchYears({
    ...tournament,
    firstStageGroups: tournament.groups,
    groups: nextGroups,
    secondStageLabel,
    status: 'GROUPS',
  });
}

export function groupShootout(m:Match,t:Tournament,nations:Record<string,Nation>,target?:Pair){
  const ids=[m.homeId!,m.awayId!];
  const kicks:PenaltyKick[]=[], pools:NonNullable<Match['shootoutPools']>=[];
  const squads=ids.map(id=>{
    const nation=fixtureYear(m,t.year)<2031?fixtureAssociation(nations[id],nations[id===m.homeId?m.awayId!:m.homeId!]):nations[id];
    const squad=getSquadForNation(nation,fixtureYear(m,t.year),t.type);
    const appearances=m.stats?.lineups?.[id];
    // A score-only archive supplies no evidence of who finished the game.
    if(!appearances?.length)return fixtureYear(m,t.year)>=2031&&!m.stats?.teamOnly&&hasStartingXI(squad)?squad:[];
    // Suspensions can shift generated squad slots. Keep the actual final
    // lineup's names, identities and keeper when resolving a group tie.
    if(fixtureYear(m,t.year)<2031&&appearances.some(a=>a.generated))return []
    const active = appearances.filter(a => a.off == null);
    if(fixtureYear(m,t.year)<2031&&active.some(a=>!squad.some(p=>p.id===a.playerId&&p.name===a.name)))return []
    const keeper = active.find(a => a.keeperFrom != null);
    const players = active.map(a => {
      const known = squad.find(p => p.id===a.playerId&&p.name===a.name);
      const position = a === keeper ? 'GK' : keeper && known?.position === 'GK' ? 'MF' : known?.position ?? 'MF';
      return { id: a.playerId ?? known?.id ?? id+'::'+a.name, name: a.name,
        position, rating: known?.rating ?? 65, isReal: known?.isReal ?? false };
    });
    if(!players.length||fixtureYear(m,t.year)<2031&&players.some(p=>!p.isReal))return []
    if(!players.some(p=>p.position==='GK'))players[0]={...players[0],position:'GK'};
    return players;
  });
  const [home,away]=playShootout(ids,squads,kicks,pools,target);
  return {matchId:m.id,home,away,kicks,pools:pools.length?pools:undefined,winnerId:ids[Number(away>home)]};
}

export function resolveFinalsGroupPlayoffs(groups: TournamentGroup[], t: Tournament, nations: Record<string, Nation>, settings: SimSettings,play?:(m:Match)=>Match,projected=false): TournamentGroup[] {
  return groups.map(g => {
    if(t.type==='EUROS' && t.year>=2004 && (g.rankingMode?? simulationRules()?.ranking ?? activeTiebreakerOverride)==='ERA_AUTO' && g.matches.every(m=>m.played)){
      const clean={...g,rankingShootout:undefined};
      const table=computeGroupStandings(clean,nations,t.year,t.type);
      const day=Math.max(...g.matches.map(m=>m.matchday??0));
      for(const m of g.matches){
        if(!day || m.matchday!==day || !m.homeId || !m.awayId || m.homeScore!==m.awayScore) continue;
        const h=table.find(r=>r.nationId===m.homeId),a=table.find(r=>r.nationId===m.awayId);
        if(!h||!a||h.points!==a.points||h.gf!==a.gf||h.ga!==a.ga||table.filter(r=>r.points===h.points).length!==2) continue;
        if(g.rankingShootout?.matchId===m.id) return g;
        const shootout=()=>groupShootout(m,t,nations);
        return {...g,rankingShootout:projected||t.status==='GROUPS'&&t.knockoutMatches.length
          ?withPrediction(t.id+'/group-rank-shootout/'+g.name,0,shootout):shootout()};
      }
      return clean;
    }
    const early = t.type === 'WORLD_CUP' && t.year < 1930;
    if ((!early && !g.lotOrder) || g.matches.some(m => !m.played || m.stage === 'PLAYOFF')) return g;
    const table = computeGroupStandings(g, nations, t.year, t.type);
    const cutoff = t.finalsFormat === 'WINNERS_ONLY_SF' ? 1 : 2;
    if (!table[cutoff] || table[cutoff-1].points !== table[cutoff].points) return g;
    if (early) g = {...g, lotOrder: table.map(row => row.nationId)};
    const match: Match = { id: `playoff_${t.year}_${g.name}`, stage: 'PLAYOFF', groupName: g.name,
      homeId: table[cutoff-1].nationId, awayId: table[cutoff].nationId, matchday: early ? 4 : 3, matchYear: t.year, played: false, homeScore: null, awayScore: null };
    if(play) return {...g,matches:[...g.matches,play(match)]};
    const res = simulateMatch(tournamentFixture(t, match), nations, getTournamentHostIds(t), t.year, settings, true, t.type);
    for (const [id, delta] of [[match.homeId!, res.eloDeltaHome], [match.awayId!, res.eloDeltaAway]] as const) {
      nations[id].elo = clampElo(nations[id].elo + delta);
    }
    return { ...g, matches: [...g.matches, res.updatedMatch] };
  });
}

export function buildKnockoutBracket(
  tournament: Tournament,
  nations: Record<string, Nation>
): Match[] {
  return editionKnockouts(tournament,buildBracketSlots(tournament,nations));
}

function buildBracketSlots(tournament:Tournament,nations:Record<string,Nation>):Match[]{
  const standings = tournament.groups.map((g) =>
    computeGroupStandings(g, nations, tournament.year, tournament.type)
  );
  if(ofcSeries(tournament)) return [{id:'FINAL_0',stage:'FINAL',homeId:standings[0][0].nationId,
    awayId:standings[0][1].nationId,played:false,homeScore:null,awayScore:null}];
  const groupCount = tournament.groups.length;
  const fmt = tournament.finalsFormat ?? 'STANDARD_GROUPS';
  const matches: Match[] = [];

  if(tournament.cnlGoldCup){
    const blank=(id:string,stage:Match['stage'],slotIndex:number,homeId:string|null=null,awayId:string|null=null):Match=>({id,stage,slotIndex,homeId,awayId,played:false,homeScore:null,awayScore:null});
    return [...[0,1,2,3].map(i=>blank('QF_'+i,'QF',i,standings[0][i].nationId,standings[1][3-i].nationId)),blank('SF_0','SF',0),blank('SF_1','SF',1),blank('FINAL_0','FINAL',0)];
  }
  if(tournament.type==='CONCACAF_NATIONS_LEAGUE'){
    const {seeds,winners,runners}=cnlTables(tournament,g=>computeGroupStandings(g,nations,tournament.year,tournament.type));
    const blank=(id:string,stage:Match['stage'],slotIndex:number,homeId:string|null=null,awayId:string|null=null):Match=>({id,stage,slotIndex,homeId,awayId,played:false,homeScore:null,awayScore:null});
    const entrants=[...winners,...runners];
    seeds.sort((a,b)=>nations[b].elo-nations[a].elo||a.localeCompare(b));
    return [...cnlExtraFixtures(tournament,g=>computeGroupStandings(g,nations,tournament.year,tournament.type)),...seeds.slice().reverse().map((id,i)=>({...blank('QF_'+i,'QF',i,id,entrants[i]),matchYear:tournament.year-1})),blank('SF_0','SF',0),blank('SF_1','SF',1),blank('THIRD_0','THIRD',0),blank('FINAL_0','FINAL',0)];
  }
  if (tournament.type === 'NATIONS_LEAGUE') {
    const leagueAGroups = tournament.groups.filter((g) => g.leagueTier === 'A');
    const aGroups = leagueAGroups.length > 0 ? leagueAGroups : tournament.groups.slice(0, 4);
    const aStandings = aGroups.map((g) =>
      computeGroupStandings(g, nations, tournament.year, tournament.type, 'UEFA')
    );
    if(leagueYear(tournament)>=2025){
      const {bands,routes}=leagueProjection(tournament,nations);
      const field=bands.A.flat().filter(id=>routes.get(id)==='quarter');
      const lots=Object.assign({},...aGroups.map(g=>g.drawLots));
      const group=(id:string)=>aGroups.findIndex(g=>g.nationIds.includes(id));
      // Backtrack when a late choice would force a same-group rematch.
      function pair(rest:string[]):string[]|undefined{
        if(!rest.length) return [];
        for(const id of rest){
          if(group(id)===group(field[4-rest.length])) continue;
          const tail=pair(rest.filter(x=>x!==id));
          if(tail) return [id,...tail];
        }
      }
      const pairs=():string[][]=>{
        if(tournament.year===2025&&tournament.drawMode==='HISTORICAL_DRAW')
          return [[2,1],[0,3],[3,2],[1,0]].map(([a,b])=>[aStandings[a][0].nationId,aStandings[b][1].nationId]);
        const unseeded=field.slice(4).sort((a,b)=>(lots[a]??stableLot(a))-(lots[b]??stableLot(b)));
        const opponents=pair(unseeded);
        if(field.length!==8||!opponents) throw new Error('Incomplete Nations League quarter-final field');
        return opponents.map((id,i)=>[field[i],id]);
      };
      pairs().forEach(([homeId,awayId],i)=>matches.push({id:'QF_'+i,stage:'QF',slotIndex:i,homeId,
        awayId,homeScore:null,awayScore:null,played:false}));
      for(let i=0;i<2;i++) matches.push({id:'SF_'+i,stage:'SF',slotIndex:i,homeId:null,awayId:null,homeScore:null,awayScore:null,played:false});
    } else if (aStandings.length === 4) {
      matches.push({
        id: 'SF_0',
        stage: 'SF',
        slotIndex: 0,
        homeId: aStandings[0][0]?.nationId ?? null,
        awayId: aStandings[3][0]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
      matches.push({
        id: 'SF_1',
        stage: 'SF',
        slotIndex: 1,
        homeId: aStandings[1][0]?.nationId ?? null,
        awayId: aStandings[2][0]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if (fmt === 'SWISS_LEAGUE' && standings[0]) {
    const table = standings[0];
    if (table.length >= 96) {
      for (let i = 0; i < 32; i++) {
        matches.push({
          id: `R64_${i}`,
          stage: 'R64',
          slotIndex: i,
          homeId: table[i]?.nationId ?? null,
          awayId: table[63 - i]?.nationId ?? null,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      }
      for (let i = 0; i < 16; i++) {
        matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 8; i++) {
        matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 4; i++) {
        matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
    } else if (table.length >= 48) {
      for (let i = 0; i < 16; i++) {
        matches.push({
          id: `R32_${i}`,
          stage: 'R32',
          slotIndex: i,
          homeId: table[i]?.nationId ?? null,
          awayId: table[31 - i]?.nationId ?? null,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      }
      for (let i = 0; i < 8; i++) {
        matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 4; i++) {
        matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
    } else if (table.length >= 24) {
      const pairs: [number, number][] = [
        [0, 15], [7, 8], [4, 11], [3, 12],
        [2, 13], [5, 10], [6, 9], [1, 14],
      ];
      pairs.forEach(([h, a], idx) => {
        matches.push({
          id: `R16_${idx}`,
          stage: 'R16',
          slotIndex: idx,
          homeId: table[h]?.nationId ?? null,
          awayId: table[a]?.nationId ?? null,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      });
      for (let i = 0; i < 4; i++) {
        matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
    } else if (table.length >= 12) {
      const pairs: [number, number][] = [
        [0, 7], [3, 4], [2, 5], [1, 6],
      ];
      pairs.forEach(([h, a], idx) => {
        matches.push({
          id: `QF_${idx}`,
          stage: 'QF',
          slotIndex: idx,
          homeId: table[h]?.nationId ?? null,
          awayId: table[a]?.nationId ?? null,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      });
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
    } else {
      matches.push({ id: 'SF_0', stage: 'SF', slotIndex: 0, homeId: table[0]?.nationId ?? null, awayId: table[3]?.nationId ?? null, homeScore: null, awayScore: null, played: false });
      matches.push({ id: 'SF_1', stage: 'SF', slotIndex: 1, homeId: table[1]?.nationId ?? null, awayId: table[2]?.nationId ?? null, homeScore: null, awayScore: null, played: false });
    }
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if (fmt === 'WINNERS_ONLY_SF' && groupCount === 4) {
    matches.push({
      id: 'SF_0',
      stage: 'SF',
      slotIndex: 0,
      homeId: standings[0][0]?.nationId ?? null,
      awayId: standings[tournament.year === 1910 ? 1 : 3][0]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    matches.push({
      id: 'SF_1',
      stage: 'SF',
      slotIndex: 1,
      homeId: standings[tournament.year === 1910 ? 2 : 1][0]?.nationId ?? null,
      awayId: standings[tournament.year === 1910 ? 3 : 2][0]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    if (!(tournament.type === 'WORLD_CUP' && [1910,1930].includes(tournament.year))) matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if ((fmt === 'SECOND_GROUP_STAGE_2X4' || fmt === 'WINNERS_TO_FINAL') && groupCount === 2) {
    matches.push({
      id: 'THIRD_0',
      stage: 'THIRD',
      slotIndex: 0,
      homeId: standings[0][1]?.nationId ?? null,
      awayId: standings[1][1]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    matches.push({
      id: 'FINAL_0',
      stage: 'FINAL',
      slotIndex: 0,
      homeId: standings[0][0]?.nationId ?? null,
      awayId: standings[1][0]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    return matches;
  }

  if (fmt === 'SECOND_GROUP_STAGE_4X3' && groupCount === 4) {
    matches.push({
      id: 'SF_0',
      stage: 'SF',
      slotIndex: 0,
      homeId: standings[0][0]?.nationId ?? null,
      awayId: standings[2][0]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    matches.push({
      id: 'SF_1',
      stage: 'SF',
      slotIndex: 1,
      homeId: standings[1][0]?.nationId ?? null,
      awayId: standings[3][0]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if (groupCount === 32) {
    for (let i = 0; i < 16; i++) {
      const gA = i * 2;
      const gB = i * 2 + 1;
      matches.push({
        id: `R64_${i * 2}`,
        stage: 'R64',
        slotIndex: i * 2,
        homeId: standings[gA]?.[0]?.nationId ?? null,
        awayId: standings[gB]?.[1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
      matches.push({
        id: `R64_${i * 2 + 1}`,
        stage: 'R64',
        slotIndex: i * 2 + 1,
        homeId: standings[gB]?.[0]?.nationId ?? null,
        awayId: standings[gA]?.[1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if (groupCount === 24) {
    const winners = standings
      .map((s, gIdx) => ({ id: s[0]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const runners = standings
      .map((s, gIdx) => ({ id: s[1]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const thirds = placeRows(tournament.groups,2,nations,tournament.year,tournament.type)
      .slice(0,16).map(r=>({id:r.nationId,groupIdx:standings.findIndex(t=>t[2]?.nationId===r.nationId)}));

    const potA = [...winners, ...runners.slice(0, 8)];
    const potB = [...runners.slice(8), ...thirds];

    for (let i = 0; i < 32; i++) {
      const bIdx = 31 - i;
      if (potA[i] && potB[bIdx] && potA[i].groupIdx === potB[bIdx].groupIdx) {
        for (let k = 0; k < 32; k++) {
          const j = 31 - k;
          if (
            j !== bIdx &&
            potA[i].groupIdx !== potB[j].groupIdx &&
            potA[k]?.groupIdx !== potB[bIdx].groupIdx
          ) {
            [potB[bIdx], potB[j]] = [potB[j], potB[bIdx]];
            break;
          }
        }
      }
    }

    for (let i = 0; i < 32; i++) {
      matches.push({
        id: `R64_${i}`,
        stage: 'R64',
        slotIndex: i,
        homeId: potA[i]?.id ?? null,
        awayId: potB[31 - i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 16; i++) {
      matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if (groupCount === 16) {
    if ((standings[0]?.length ?? 0) >= 6) {
      for (let i = 0; i < 8; i++) {
        const gA = i * 2;
        const gB = i * 2 + 1;
        const pairs: [number, number, number, number][] = [
          [gA, 0, gB, 3],
          [gB, 1, gA, 2],
          [gB, 0, gA, 3],
          [gA, 1, gB, 2],
        ];
        pairs.forEach(([xG, xR, yG, yR], sub) => {
          const idx = i * 4 + sub;
          matches.push({
            id: `R64_${idx}`,
            stage: 'R64',
            slotIndex: idx,
            homeId: standings[xG]?.[xR]?.nationId ?? null,
            awayId: standings[yG]?.[yR]?.nationId ?? null,
            homeScore: null,
            awayScore: null,
            played: false,
          });
        });
      }
      for (let i = 0; i < 16; i++) {
        matches.push({ id: `R32_${i}`, stage: 'R32', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 8; i++) {
        matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 4; i++) {
        matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
      matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      return matches;
    }
    for (let i = 0; i < 8; i++) {
      const gA = i * 2;
      const gB = i * 2 + 1;
      matches.push({
        id: `R32_${i * 2}`,
        stage: 'R32',
        slotIndex: i * 2,
        homeId: standings[gA]?.[0]?.nationId ?? null,
        awayId: standings[gB]?.[1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
      matches.push({
        id: `R32_${i * 2 + 1}`,
        stage: 'R32',
        slotIndex: i * 2 + 1,
        homeId: standings[gB]?.[0]?.nationId ?? null,
        awayId: standings[gA]?.[1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    return matches;
  }

  if(groupCount===6||groupCount===12){
    const thirds=placeRows(tournament.groups,2,nations,tournament.year,tournament.type)
      .slice(0,groupCount===6?4:8).map(r=>standings.findIndex(rows=>rows[2]?.nationId===r.nationId));
    const slots=thirdPlaceSlots(tournament.type,tournament.year,groupCount,thirds);
    if(slots){
      const ids=slots.map(s=>standings[s.charCodeAt(1)-65][Number(s[0])-1]?.nationId);
      if(ids.some(id=>!id)||new Set(ids).size!==ids.length) throw Error('Incomplete knockout field.');
      for(const [stage,count] of [['R32',16],['R16',8],['QF',4],['SF',2],['THIRD',1],['FINAL',1]] as const){
        if(count>ids.length/2) continue;
        for(let i=0;i<count;i++) matches.push({
          id:stage+'_'+i,stage,slotIndex:i,played:false,homeScore:null,awayScore:null,
          homeId:count===ids.length/2?ids[2*i]:null,awayId:count===ids.length/2?ids[2*i+1]:null,
        });
      }
      return matches;
    }
  }

  if (groupCount === 12) {
    const winners = standings
      .map((s, gIdx) => ({ id: s[0]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const runners = standings
      .map((s, gIdx) => ({ id: s[1]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const thirds = placeRows(tournament.groups,2,nations,tournament.year,tournament.type)
      .slice(0,8).map(r=>({id:r.nationId,groupIdx:standings.findIndex(t=>t[2]?.nationId===r.nationId)}));

    const potA = [...winners, ...runners.slice(0, 4)];
    const potB = [...runners.slice(4), ...thirds];

    // Prevent any same-group R32 rematch via pairwise swaps
    for (let i = 0; i < 16; i++) {
      const bIdx = 15 - i;
      if (potA[i] && potB[bIdx] && potA[i].groupIdx === potB[bIdx].groupIdx) {
        for (let k = 0; k < 16; k++) {
          const j = 15 - k;
          if (
            j !== bIdx &&
            potA[i].groupIdx !== potB[j].groupIdx &&
            potA[k]?.groupIdx !== potB[bIdx].groupIdx
          ) {
            [potB[bIdx], potB[j]] = [potB[j], potB[bIdx]];
            break;
          }
        }
      }
    }

    for (let i = 0; i < 16; i++) {
      matches.push({
        id: `R32_${i}`,
        stage: 'R32',
        slotIndex: i,
        homeId: potA[i]?.id ?? null,
        awayId: potB[15 - i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({ id: `R16_${i}`, stage: 'R16', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (groupCount === 8) {
    const pairs: [number, number][] = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [1, 0],
      [3, 2],
      [5, 4],
      [7, 6],
    ];
    pairs.forEach(([g1, g2], idx) => {
      matches.push({
        id: `R16_${idx}`,
        stage: 'R16',
        slotIndex: idx,
        homeId: standings[g1][0]?.nationId ?? null,
        awayId: standings[g2][1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    });
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (groupCount === 6) {
    const winners = standings
      .map((s, gIdx) => ({ id: s[0]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const runners = standings
      .map((s, gIdx) => ({ id: s[1]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const thirds = placeRows(tournament.groups,2,nations,tournament.year,tournament.type)
      .slice(0,4).map(r=>({id:r.nationId,groupIdx:standings.findIndex(t=>t[2]?.nationId===r.nationId)}));

    const potA = [...winners, ...runners.slice(0, 2)];
    const potB = [...runners.slice(2), ...thirds];

    for (let i = 0; i < 8; i++) {
      const bIdx = 7 - i;
      if (potA[i] && potB[bIdx] && potA[i].groupIdx === potB[bIdx].groupIdx) {
        for (let k = 0; k < 8; k++) {
          const j = 7 - k;
          if (
            j !== bIdx &&
            potA[i].groupIdx !== potB[j].groupIdx &&
            potA[k]?.groupIdx !== potB[bIdx].groupIdx
          ) {
            [potB[bIdx], potB[j]] = [potB[j], potB[bIdx]];
            break;
          }
        }
      }
    }

    for (let i = 0; i < 8; i++) {
      matches.push({
        id: `R16_${i}`,
        stage: 'R16',
        slotIndex: i,
        homeId: potA[i]?.id ?? null,
        awayId: potB[7 - i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({ id: `QF_${i}`, stage: 'QF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (groupCount === 4) {
    const swiss = uses1954Groups(tournament);
    const pairs: [number, number][] = [
      [0, swiss ? 2 : 1],
      [swiss ? 1 : 2, 3],
      [swiss ? 0 : 1, swiss ? 1 : 0],
      [3, 2],
    ];
    pairs.forEach(([g1, g2], idx) => {
      matches.push({
        id: `QF_${idx}`,
        stage: 'QF',
        slotIndex: idx,
        homeId: standings[g1][swiss && idx >= 2 ? 1 : 0]?.nationId ?? null,
        awayId: standings[g2][swiss && idx < 2 ? 0 : 1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    });
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (groupCount === 3) {
    // 12-team tournament (3 groups of 4): 3 winners + 3 runners + 2 best 3rds -> Quarter-Finals
    const winners = standings
      .map((s, gIdx) => ({ id: s[0]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const runners = standings
      .map((s, gIdx) => ({ id: s[1]?.nationId, groupIdx: gIdx }))
      .filter((x): x is { id: string; groupIdx: number } => Boolean(x.id));
    const thirds = placeRows(tournament.groups,2,nations,tournament.year,tournament.type)
      .slice(0,2).map(r=>({id:r.nationId,groupIdx:standings.findIndex(t=>t[2]?.nationId===r.nationId)}));

    const potA = [...winners, runners[0]].filter(Boolean);
    const potB = [runners[1], runners[2], ...thirds].filter(Boolean);
    for (let i = 0; i < 4; i++) {
      const bIdx = 3 - i;
      if (potA[i] && potB[bIdx] && potA[i].groupIdx === potB[bIdx].groupIdx) {
        for (let k = 0; k < 4; k++) {
          const j = 3 - k;
          if (
            j !== bIdx &&
            potA[i].groupIdx !== potB[j]?.groupIdx &&
            potA[k]?.groupIdx !== potB[bIdx]?.groupIdx
          ) {
            [potB[bIdx], potB[j]] = [potB[j], potB[bIdx]];
            break;
          }
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      matches.push({
        id: `QF_${i}`,
        stage: 'QF',
        slotIndex: i,
        homeId: potA[i]?.id ?? null,
        awayId: potB[3 - i]?.id ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
    }
  } else if (groupCount === 2) {
    if (
      tournament.type === 'COPA_AMERICA' &&
      (tournament.groups[0]?.nationIds.length ?? 0) >= 5 &&
      (tournament.groups[1]?.nationIds.length ?? 0) >= 5
    ) {
      const qfPairs: [number, number, number, number][] = [
        [0, 0, 1, 3],
        [1, 1, 0, 2],
        [1, 0, 0, 3],
        [0, 1, 1, 2],
      ];
      qfPairs.forEach(([g1, r1, g2, r2], idx) => {
        matches.push({
          id: `QF_${idx}`,
          stage: 'QF',
          slotIndex: idx,
          homeId: standings[g1][r1]?.nationId ?? null,
          awayId: standings[g2][r2]?.nationId ?? null,
          homeScore: null,
          awayScore: null,
          played: false,
        });
      });
      for (let i = 0; i < 2; i++) {
        matches.push({ id: `SF_${i}`, stage: 'SF', slotIndex: i, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
      }
    } else {
      matches.push({
        id: 'SF_0',
        stage: 'SF',
        slotIndex: 0,
        homeId: standings[0][0]?.nationId ?? null,
        awayId: standings[1][1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
      matches.push({
        id: 'SF_1',
        stage: 'SF',
        slotIndex: 1,
        homeId: standings[1][0]?.nationId ?? null,
        awayId: standings[0][1]?.nationId ?? null,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
  } else {
    matches.push({
      id: 'THIRD_0',
      stage: 'THIRD',
      slotIndex: 0,
      homeId: standings[0][2]?.nationId ?? null,
      awayId: standings[0][3]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    matches.push({
      id: 'FINAL_0',
      stage: 'FINAL',
      slotIndex: 0,
      homeId: standings[0][0]?.nationId ?? null,
      awayId: standings[0][1]?.nationId ?? null,
      homeScore: null,
      awayScore: null,
      played: false,
    });
    return matches;
  }

  matches.push({ id: 'THIRD_0', stage: 'THIRD', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });
  matches.push({ id: 'FINAL_0', stage: 'FINAL', slotIndex: 0, homeId: null, awayId: null, homeScore: null, awayScore: null, played: false });

  return matches;
}

export function propagateKnockoutWinners(matches: Match[], includePredetermined=true): Match[] {
  const copy = matches.map((m) => ({ ...m }));
  const find = (id: string) => copy.find((m) => m.id === id);
  // Future knockout reports can supply provisional entrants without applying
  // the result to the world. A correction invalidates the old report if its
  // pairing changed, even within this same cascading propagation pass.
  const result = (m:Match) => includePredetermined&&m.predetermined&&
    m.predetermined.homeId===m.homeId&&m.predetermined.awayId===m.awayId?m.predetermined:m;
  const winner=(m:Match,tie=false)=>{
    const r=result(m);
    return (tie?r.tieWinnerId:undefined)??r.winnerId??null;
  };


  if (find('R128_0')) {
    if (find('R128_63')) {
      for (let i = 0; i < 32; i++) {
        const r64 = find(`R64_${i}`);
        const m1 = find(`R128_${i * 2}`);
        const m2 = find(`R128_${i * 2 + 1}`);
        if (r64 && m1 && m2) {
          r64.homeId = winner(m1);
          r64.awayId = winner(m2);
        }
      }
    } else {
      // 96-team straight knockout: 32 R128 play-ins feed awayId of R64_0..31
      for (let i = 0; i < 32; i++) {
        const r64 = find(`R64_${i}`);
        const playIn = find(`R128_${i}`);
        if (r64 && playIn) {
          r64.awayId = winner(playIn);
        }
      }
    }
  }

  if (find('R64_0')) {
    if (find('R64_31')) {
      for (let i = 0; i < 16; i++) {
        const r32 = find(`R32_${i}`);
        const m1 = find(`R64_${i * 2}`);
        const m2 = find(`R64_${i * 2 + 1}`);
        if (r32 && m1 && m2) {
          r32.homeId = winner(m1);
          r32.awayId = winner(m2);
        }
      }
    } else {
      // 48-team straight knockout: 16 R64 play-ins feed awayId of R32_0..15
      for (let i = 0; i < 16; i++) {
        const r32 = find(`R32_${i}`);
        const playIn = find(`R64_${i}`);
        if (r32 && playIn) {
          r32.awayId = winner(playIn);
        }
      }
    }
  }

  for (let i = 0; i < 8; i++) {
    const r16 = find(`R16_${i}`);
    const m1 = find(`R32_${i * 2}`);
    const m2 = find(`R32_${i * 2 + 1}`);
    if (r16 && m1 && m2) {
      r16.homeId = winner(m1);
      r16.awayId = winner(m2);
    }
  }

  for (let i = 0; i < 4; i++) {
    const qf = find(`QF_${i}`);
    const m1 = find(`R16_${i * 2}`);
    const m2 = find(`R16_${i * 2 + 1}`);
    if (qf && m1 && m2) {
      qf.homeId = winner(m1);
      qf.awayId = winner(m2);
    }
  }

  for (let i = 0; i < 2; i++) {
    const sf = find(`SF_${i}`);
    const m1 = find(`QF_${i * 2}`);
    const m2 = find(`QF_${i * 2 + 1}`);
    if (sf && m1 && m2) {
      sf.homeId = winner(m1,true);
      sf.awayId = winner(m2,true);
    }
  }

  const sf0 = find('SF_0');
  const sf1 = find('SF_1');
  const finalM = find('FINAL_0');
  const thirdM = find('THIRD_0');
  if (sf0 && sf1 && finalM) {
    finalM.homeId = winner(sf0,true);
    finalM.awayId = winner(sf1,true);
    const first=find('FINAL_first_0');
    if(first){first.homeId=finalM.awayId;first.awayId=finalM.homeId;}

    const sf0Loser = winner(sf0,true) ? (winner(sf0,true) === sf0.homeId ? sf0.awayId : sf0.homeId) : null;
    const sf1Loser = winner(sf1,true) ? (winner(sf1,true) === sf1.homeId ? sf1.awayId : sf1.homeId) : null;
    if (thirdM) thirdM.homeId = sf0Loser;
    if (thirdM) thirdM.awayId = sf1Loser;
  }

  for(const [i,m] of copy.entries()){
    discardChangedPairing(m);
    if(m.played&&(m.homeId!==matches[i].homeId||m.awayId!==matches[i].awayId))
      throw new Error('Reset dependent knockout results before changing entrants.');
  }
  return copy;
}

export function getAllTournamentMatches(tournament: Tournament, includeQualifiers = true): Match[] {
  const qualMatches = includeQualifiers
    ? [
        ...(tournament.qualificationZones ?? []).flatMap((z) => [
          ...(z.completedRounds ?? []).flatMap((r) => r.groups.flatMap((g) => g.matches)),
          ...z.groups.flatMap((g) => g.matches),
        ]),
        ...(tournament.playoffMatches ?? []),
      ]
    : [];
  const firstStageMatches = (tournament.firstStageGroups ?? []).flatMap((g) => g.matches);
  const groupMatches = tournament.groups.flatMap((g) => g.matches);
  const live=[...qualMatches, ...firstStageMatches, ...groupMatches, ...tournament.knockoutMatches].flatMap(withReplay);
  if(!tournament.projectedPath)return live;
  const existing=new Set(live.map(m=>m.id));
  const projected=getAllTournamentMatches(tournament.projectedPath,includeQualifiers);
  const byId=new Map(projected.map(m=>[m.id,m]));
  return [...live.map(m=>!m.played&&!m.predetermined&&(!m.homeId||!m.awayId)?byId.get(m.id)??m:m),
    ...projected.filter(m=>!existing.has(m.id))];
}

export interface HeadToHeadRecord {
  played: number;
  aWins: number;
  draws: number;
  bWins: number;
  aGoals: number;
  bGoals: number;
  lastMeeting?: { year: number; tournamentName: string; score: string };
}

export function computeHeadToHead(
  nationAId: string,
  nationBId: string,
  tournaments: Tournament[],
  activeTournament: Tournament | null
): HeadToHeadRecord {
  const list = activeTournament ? [...tournaments, activeTournament] : [...tournaments];
  let played = 0;
  let aWins = 0;
  let draws = 0;
  let bWins = 0;
  let aGoals = 0;
  let bGoals = 0;
  let lastMeeting: HeadToHeadRecord['lastMeeting'];

  for (const t of list) {
    const matches = getAllTournamentMatches(t, true).filter(
      (m) =>
        m.played && !m.sharedFrom &&
        ((m.homeId === nationAId && m.awayId === nationBId) ||
          (m.homeId === nationBId && m.awayId === nationAId))
    );
    for (const m of matches) {
      if (m.homeScore === null || m.awayScore === null) continue;
      played++;
      const aIsHome = m.homeId === nationAId;
      const ga = aIsHome ? m.homeScore : m.awayScore;
      const gb = aIsHome ? m.awayScore : m.homeScore;
      aGoals += ga;
      bGoals += gb;
      if (ga > gb) aWins++;
      else if (gb > ga) bWins++;
      else draws++;
      if(!lastMeeting || (m.matchYear??t.year)>=lastMeeting.year) lastMeeting = {
        year: m.matchYear??t.year,
        tournamentName: t.name,
        score: `${ga}-${gb}`,
      };
    }
  }

  return { played, aWins, draws, bWins, aGoals, bGoals, lastMeeting };
}

export interface NationCareerRecord {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  podiums: { year: number; tournamentName: string; finish: '1st' | '2nd' | '3rd' }[];
}

export function computeNationAllTimeRecord(
  nationId: string,
  tournaments: Tournament[],
  activeTournament: Tournament | null
): NationCareerRecord {
  const list = activeTournament ? [...tournaments, activeTournament] : [...tournaments];
  let played = 0;
  let won = 0;
  let drawn = 0;
  let lost = 0;
  let gf = 0;
  let ga = 0;
  const podiums: NationCareerRecord['podiums'] = [];

  for (const t of list) {
    if (t.status === 'FINISHED') {
      if (t.championId === nationId) podiums.push({ year: t.year, tournamentName: t.name, finish: '1st' });
      else if (t.runnerUpId === nationId) podiums.push({ year: t.year, tournamentName: t.name, finish: '2nd' });
      else if (t.thirdPlaceId === nationId) podiums.push({ year: t.year, tournamentName: t.name, finish: '3rd' });
    }
    const matches = getAllTournamentMatches(t, true).filter(
      (m) => m.played && !m.sharedFrom && (m.homeId === nationId || m.awayId === nationId)
    );
    for (const m of matches) {
      if (m.homeScore === null || m.awayScore === null) continue;
      played++;
      const isHome = m.homeId === nationId;
      const myG = isHome ? m.homeScore : m.awayScore;
      const oppG = isHome ? m.awayScore : m.homeScore;
      gf += myG;
      ga += oppG;
      if (myG > oppG) won++;
      else if (oppG > myG) lost++;
      else drawn++;
    }
  }

  return { played, won, drawn, lost, gf, ga, podiums };
}

interface Scorer {
  playerName:string;
  nationId:string;
  goals:number;
  isReal?:boolean;
}
interface TeamTotals {
  nationId:string;
  played:number;
  onField:number;
  gf:number;
  ga:number;
  possessionSamples:number;
  xgSamples:number;
  shotSamples:number;
}
export interface TournamentLeaderboards {
  topScorers: Scorer[];
  topAssisters: {playerName:string; nationId:string; assists:number}[];
  teamStats: (TeamTotals & {avgPossession:number|null; totalXg:number|null; totalShots:number|null})[];
}

export function computeTournamentLeaderboards(tournament:Tournament,includeQualifiers=false):TournamentLeaderboards {
  const scorers=new Map<string,Scorer>();
  const assists=new Map<string,TournamentLeaderboards['topAssisters'][number]>();
  const teams=new Map<string,TeamTotals & {possSum:number;xg:number;shots:number}>();
  const games=getAllTournamentMatches(tournament,includeQualifiers);
  // Old saves only have names. Resolve a name to an ID only if it is unambiguous.
  const identities=new Map<string,string|null>();
  for(const m of games){
    if(!m.played || m.awardedScore) continue;
    for(const g of m.goals??[]){
      if(!g.scorerId || g.isOwnGoal) continue;
      const name=g.teamId+'::'+g.scorerName;
      identities.set(name,identities.has(name)&&identities.get(name)!==g.scorerId?null:g.scorerId);
    }
  }
  for(const m of games){
    if(!m.played || !m.homeId || !m.awayId || m.homeScore==null || m.awayScore==null) continue;
    for(const home of [true,false]){
      const nationId=home?m.homeId:m.awayId;
      const row=teams.get(nationId)??{nationId,played:0,onField:0,gf:0,ga:0,possSum:0,xg:0,shots:0,
        possessionSamples:0,xgSamples:0,shotSamples:0};
      teams.set(nationId,row);
      row.played++;
      row.gf+=home?m.homeScore:m.awayScore;
      row.ga+=home?m.awayScore:m.homeScore;
      if(m.awardedScore) continue;
      row.onField++;
      if(!m.stats) continue;
      const poss=home?m.stats.homePossession:m.stats.awayPossession;
      const xg=home?m.stats.homeXg:m.stats.awayXg;
      const shots=home?m.stats.homeShots:m.stats.awayShots;
      if(Number.isFinite(poss)){row.possSum+=poss;row.possessionSamples++}
      if(Number.isFinite(xg)){row.xg+=xg;row.xgSamples++}
      if(Number.isFinite(shots)){row.shots+=shots;row.shotSamples++}
    }
    if(m.awardedScore) continue;
    for(const g of m.goals??[]){
      if(g.teamOnly||g.isOwnGoal) continue;
      const name=g.teamId+'::'+g.scorerName;
      const key=name+'::'+(g.scorerId??identities.get(name)??'legacy');
      const scorer=scorers.get(key);
      if(scorer){
        scorer.goals++;
        if(scorer.isReal!==g.isReal) scorer.isReal=undefined;
      }else scorers.set(key,{playerName:g.scorerName,nationId:g.teamId,goals:1,isReal:g.isReal});
      if(g.assistName){
        const ak=g.teamId+'::'+g.assistName;
        const prev=assists.get(ak);
        if(prev) prev.assists++;
        else assists.set(ak,{playerName:g.assistName,nationId:g.teamId,assists:1});
      }
    }
  }
  const assistCount=(s:Scorer)=>assists.get(s.nationId+'::'+s.playerName)?.assists??0;
  return {
    topScorers:[...scorers.values()].sort((a,b)=>b.goals-a.goals||assistCount(b)-assistCount(a)||a.playerName.localeCompare(b.playerName)),
    topAssisters:[...assists.values()].sort((a,b)=>b.assists-a.assists||a.playerName.localeCompare(b.playerName)),
    teamStats:[...teams.values()].map(({possSum,xg,shots,...row})=>({...row,
      avgPossession:row.possessionSamples?Math.round(possSum/row.possessionSamples):null,
      totalXg:row.xgSamples?Number(xg.toFixed(2)):null,totalShots:row.shotSamples?shots:null
    })).sort((a,b)=>b.gf-a.gf||(b.totalXg??-1)-(a.totalXg??-1))
  };
}

// Rankings use a stable name order for display only. An unresolved award is shared.
export function goldenBootLeaders(t:Tournament,boards=computeTournamentLeaderboards(t,false)) {
  let leaders=boards.topScorers.filter(s=>s.goals===boards.topScorers[0]?.goals);
  const euro=t.type==='EUROS' && [2012,2016,2020].includes(t.year);
  if(leaders.length<2 || !(euro || (t.type==='WORLD_CUP' && t.year>=1994))) return leaders;
  const assists=(s:Scorer)=>boards.topAssisters.find(a=>a.nationId===s.nationId && a.playerName===s.playerName)?.assists??0;
  const highest=Math.max(...leaders.map(assists));
  leaders=leaders.filter(s=>assists(s)===highest);
  if(leaders.length<2 || (!euro && t.year<2006)) return leaders;
  const matches=getAllTournamentMatches(t,false).filter(m=>m.played && !m.awardedScore);
  const minutes=leaders.map(s=>{
    let sum=0;
    for(const m of matches){
      if(m.homeId!==s.nationId && m.awayId!==s.nationId) continue;
      const lineup=m.stats?.lineups?.[s.nationId];
      if(!lineup?.length) return null;
      const apps=lineup.filter(p=>p.name===s.playerName);
      if(apps.length>1) return null;
      const end=matchDuration(m);
      if(apps[0]) sum+=Math.max(0,(apps[0].off??end)-apps[0].on);
    }
    return sum||null;
  });
  if(minutes.some(n=>n==null)) return leaders;
  const shortest=Math.min(...minutes.map(Number));
  return leaders.filter((_,i)=>minutes[i]===shortest);
}

export function isSingleTableTournament(t: Tournament): boolean {
  if(ofcSeries(t)&&(t.status!=='FINISHED'||t.knockoutMatches.length>0)) return false;
  if (
    (t.type === 'BRITISH_HOME' || t.type === 'EAFF_CUP' || t.type === 'BALTIC_CUP') &&
    t.groups.length === 1
  ) {
    return true;
  }
  return (
    t.finalsFormat === 'FINAL_GROUP_STAGE' &&
    t.groups.length === 1 &&
    (Boolean(t.firstStageGroups?.length) || t.groups[0].nationIds.length >= 4)
  );
}

export function finalizeTournamentSummary(
  tournament: Tournament,
  nations: Record<string, Nation>
): Tournament {
  let championId: string | null = null;
  let runnerUpId: string | null = null;
  let thirdPlaceId: string | null = null;
  let scoreStr = '';
  let penDrama = '';

  const isFinalRoundRobin = isSingleTableTournament(tournament);

  if (isFinalRoundRobin) {
    const table = computeGroupStandings(tournament.groups[0], nations, tournament.year, tournament.type);
    championId = table[0]?.nationId ?? null;
    runnerUpId = table[1]?.nationId ?? null;
    thirdPlaceId = table[2]?.nationId ?? null;
    scoreStr = `${table[0]?.points ?? 0} pts`;
  } else {
    const second=tournament.knockoutMatches.find(m=>m.stage==='FINAL'&&m.leg===2);
    const first=second&&tournament.knockoutMatches.find(m=>m.id===second.firstLegId);
    const finalMatch = second && first ? {...second,winnerId:second.tieWinnerId,
      homeScore:second.homeScore!+first.awayScore!,awayScore:second.awayScore!+first.homeScore!}:
      tournament.knockoutMatches.find((m) => m.stage === 'FINAL');
    const thirdMatch = tournament.knockoutMatches.find((m) => m.stage === 'THIRD');
    if (!finalMatch?.played || !finalMatch.winnerId || ![finalMatch.homeId,finalMatch.awayId].includes(finalMatch.winnerId))
      return {...tournament,status:'KNOCKOUT',championId:null,runnerUpId:null,thirdPlaceId:null,headline:'',highlights:[],goldenBoot:undefined,sharedGoldenBoot:undefined,goldenBall:undefined};
    championId = finalMatch.winnerId;
    runnerUpId = finalMatch.winnerId === finalMatch.homeId ? finalMatch.awayId : finalMatch.homeId;
    thirdPlaceId = thirdMatch?.winnerId&&[thirdMatch.homeId,thirdMatch.awayId].includes(thirdMatch.winnerId)?thirdMatch.winnerId:null;
    const awayWonFinal = finalMatch.awayId === championId && finalMatch.homeId !== championId;
    const winScore = awayWonFinal ? finalMatch.awayScore : finalMatch.homeScore;
    const loseScore = awayWonFinal ? finalMatch.homeScore : finalMatch.awayScore;
    const winPen = awayWonFinal ? finalMatch.awayPen : finalMatch.homePen;
    const losePen = awayWonFinal ? finalMatch.homePen : finalMatch.awayPen;
    scoreStr =
      finalMatch.decidedBy === 'REPLAY' && finalMatch.replayScore
        ? `${winScore}-${loseScore} AET (Replay ${finalMatch.replayScore})`
        : `${winScore}-${loseScore}${
            winPen !== null && winPen !== undefined && losePen !== null && losePen !== undefined
              ? ` (${winPen}-${losePen} pen)`
              : finalMatch.decidedBy === 'GOLDEN_GOAL'
                ? ' (Golden Goal)'
                : finalMatch.decidedBy === 'SILVER_GOAL'
                  ? ' (Silver Goal)'
                  : finalMatch.wentToExtraTime
                    ? ' AET'
                    : ''
          }`;
    if(second) scoreStr+=' agg.';
    if(tournament.type==='AFCON'&&tournament.year===1957&&!thirdMatch){
      const semi=tournament.knockoutMatches.find(m=>m.stage==='SF'&&m.homeId&&m.awayId);
      if(semi) thirdPlaceId=semi.winnerId===semi.homeId?semi.awayId:semi.homeId;
    }
    if (winPen !== null && winPen !== undefined && losePen !== null && losePen !== undefined) {
      penDrama = `Penalty shootout drama in the Final (${winPen}-${losePen}).`;
    } else if (finalMatch.decidedBy === 'REPLAY' && finalMatch.replayScore) {
      penDrama = `Final went to a Replay after Extra Time (${finalMatch.replayScore}).`;
    } else if (finalMatch.decidedBy === 'GOLDEN_GOAL') {
      penDrama = 'Decided by a dramatic Golden Goal in Extra Time.';
    } else if (finalMatch.decidedBy === 'SILVER_GOAL') {
      penDrama = 'Decided by a Silver Goal in the first period of Extra Time.';
    }
  }

  if (!championId) return tournament;

  const champ = nations[championId];
  const runner = runnerUpId ? nations[runnerUpId] : null;
  const hostIds = getTournamentHostIds(tournament);
  const hostNames =
    hostIds
      .map((id) => nations[id]?.name)
      .filter(Boolean)
      .join(' / ') || 'host nation';

  const finalsMatches = getAllTournamentMatches(tournament,false);
  const totals=matchTotals(finalsMatches);
  const totalGoals=totals.goals;

  const boards = computeTournamentLeaderboards(tournament, false);
  const leaders=goldenBootLeaders(tournament,boards);
  const goldenBoot=leaders[0];

  let goldenBall: Tournament['goldenBall'];
  if (champ) {
    // Award only an actual participant, using the season of the appearance.
    const played=new Map<string,ReturnType<typeof getSquadForNation>[number]>()
    const byYear=new Map<number,ReturnType<typeof getSquadForNation>>()
    for(const m of finalsMatches){
      const apps=m.stats?.lineups?.[champ.id]
      if(!apps?.length||m.stats?.teamOnly)continue
      const year=fixtureYear(m,tournament.year)
      if(!byYear.has(year))byYear.set(year,getSquadForNation(champ,year,tournament.type))
      for(const player of byYear.get(year)!)if(apps.some(a=>a.playerId===player.id&&a.name===player.name))
        played.set(player.id,player)
    }
    const champSquad = Array.from(played.values());
    const scorerLookup = new Map(boards.topScorers.map((s) => [`${s.nationId}::${s.playerName}`, s.goals]));
    const scoredByChamp = champSquad.map((pl) => ({
      player: pl,
      score:
        pl.rating +
        (scorerLookup.get(`${champ.id}::${pl.name}`) ?? 0) * 3 +
        (pl.isReal ? 2 : 0),
    }));
    scoredByChamp.sort((a, b) => b.score - a.score);
    const star = scoredByChamp[0]?.player;
    if (star) {
      goldenBall = {
        playerName: star.name,
        nationId: champ.id,
        rating: star.rating,
        isReal: star.isReal,
      };
    }
  }

  const prevTitles = champ?.titles[tournament.type] ?? 0;
  const newTitleCount = prevTitles + 1;

  const titleFlavor =
    newTitleCount === 1
      ? `claim their maiden ${COMPETITION_META[tournament.type].label}`
      : `lift their ${newTitleCount}${newTitleCount === 2 ? 'nd' : newTitleCount === 3 ? 'rd' : 'th'} ${COMPETITION_META[tournament.type].label}`;

  const headline =
    tournament.type === 'BRITISH_HOME'
      ? `${champ?.name ?? 'Unknown'} win the ${tournament.year} British Home Championship (${scoreStr}), ahead of ${runner?.name ?? 'rival'}!`
      : isFinalRoundRobin
        ? `${champ?.name ?? 'Unknown'} win the ${tournament.year} Final Round-Robin Group (${scoreStr}) in ${hostNames}, ahead of ${runner?.name ?? 'rival'}!`
        : `${champ?.name ?? 'Unknown'} ${titleFlavor} in ${hostNames}, defeating ${runner?.name ?? 'rival'} ${scoreStr}!`;

  const highlights: string[] = [];
  if (hostIds.includes(championId)) {
    highlights.push(`Home glory: ${champ.name} lift the trophy on home soil!`);
  }
  if (goldenBoot) {
    const names=leaders.map(s=>s.playerName+' ('+(nations[s.nationId]?.name??s.nationId)+')').join(', ');
    highlights.push(
      `Golden Boot: ${names} — ${goldenBoot.goals} goal${goldenBoot.goals > 1 ? 's' : ''}`
    );
  }
  if (goldenBall) {
    highlights.push(
      `Golden Ball: ${goldenBall.playerName} (${nations[goldenBall.nationId]?.name ?? goldenBall.nationId})`
    );
  }
  const upsets = finalsMatches.filter((m) => m.isUpset && m.narrative);
  upsets.slice(0, 2).forEach((u) => {
    if (u.narrative) highlights.push(u.narrative);
  });
  if (penDrama) highlights.push(penDrama);
  let unlStandings =
    tournament.type === 'NATIONS_LEAGUE'
      ? tournament.nationsLeagueStandings ?? computeNationsLeagueStandings(tournament, nations)
      : tournament.nationsLeagueStandings;
  if(tournament.type==='NATIONS_LEAGUE'&&unlStandings){
    // Keep the interim ranking for EURO/WC pathways. Seed the next draw by
    // final order within each destination league, with the finals podium first.
    const semis=tournament.knockoutMatches.filter(m=>m.stage==='SF').flatMap(m=>[m.homeId,m.awayId]);
    const order=[...new Set([championId,runnerUpId,thirdPlaceId,...semis,...unlStandings.overallRanking])];
    const members={...unlStandings.leagueMembers};
    for(const tier of ['A','B','C','D'] as const)
      members[tier]=[...members[tier]].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    unlStandings={...unlStandings,leagueMembers:members};
  }
  if (unlStandings) {
    const promoCodes = unlStandings.promotedIds
      .slice(0, 5)
      .map((id) => nations[id]?.code)
      .filter(Boolean)
      .join(', ');
    const relCodes = unlStandings.relegatedIds
      .slice(0, 5)
      .map((id) => nations[id]?.code)
      .filter(Boolean)
      .join(', ');
    if (promoCodes || relCodes) {
      highlights.push(
        `Nations League movement — Promoted: ${promoCodes || '—'} · Relegated: ${relCodes || '—'}.`
      );
    }
  }
  highlights.push(
    `${totals.fieldGoals} goals in ${totals.played} finals matches on the field (${totals.perGame} per game).${totals.awards ? " Awarded results excluded from average: "+totals.awards+"." : ""}`
  );

  return {
    ...tournament,
    status: 'FINISHED',
    championId,
    runnerUpId,
    thirdPlaceId,
    headline,
    highlights,
    totalGoals,
    goldenBoot,
    sharedGoldenBoot:leaders.length>1?leaders.slice(1):undefined,
    goldenBall,
    nationsLeagueStandings: unlStandings,
  };
}

export function applyGeopoliticalEvent(
  event: GeopoliticalEvent,
  nations: Record<string, Nation>
): { updatedNations: Record<string, Nation>; chronicleEntry: ChronicleEntry } {
  const updated: Record<string, Nation> = {};
  for (const [k, v] of Object.entries(nations)) {
    updated[k] = {
      ...v,
      titles: { ...v.titles },
      constituentIds: v.constituentIds ? [...v.constituentIds] : undefined,
    };
  }

  if (event.type === 'DISSOLVE') {
    const HISTORICAL_TITLE_SUCCESSORS: Record<string, string> = {
      west_germany: 'germany',
      east_germany: 'germany',
      germany: 'west_germany',
      ussr: 'russia',
      yugoslavia: 'serbia_montenegro',
      serbia_montenegro: 'serbia',
      czechoslovakia: 'czechia',
      uar: 'egypt',
      zaire: 'dr_congo',
      dr_congo: 'zaire',
      north_yemen: 'yemen',
      south_yemen: 'yemen',
      north_vietnam: 'vietnam',
      south_vietnam: 'vietnam',
      malaya: 'malaysia',
      tanganyika: 'tanzania',
      gold_coast: 'ghana',
      dahomey: 'benin',
      upper_volta: 'burkina_faso',
      rhodesia: 'zimbabwe',
      dutch_east_indies: 'indonesia',
      dutch_guiana: 'suriname',
      netherlands_antilles: 'curacao',
    };
    const targets = event.targetIds ?? [];
    const spawns = event.spawnIds ?? [];
    const spawnSet = new Set(spawns);
    const isOneToOneRename = targets.length === 1 && spawns.length === 1;
    const renameSrc = isOneToOneRename ? updated[targets[0]] : undefined;
    targets.forEach((id) => {
      if (updated[id]) {
        updated[id].active = false;
        updated[id].dissolvedYear = event.year;
      }
    });
    spawns.forEach((id) => {
      if (updated[id]) {
        updated[id].active = true;
        updated[id].foundedYear = event.year;
        updated[id].dissolvedYear = undefined;
        if (isOneToOneRename && renameSrc) {
          updated[id].elo = renameSrc.elo;
          for (const comp of Object.keys(updated[id].titles) as CompetitionType[]) {
            updated[id].titles[comp] = Math.max(
              updated[id].titles[comp] ?? 0,
              renameSrc.titles[comp] ?? 0
            );
          }
        }
      }
    });
    // Inherit historical titles for multi-target / multi-spawn dissolutions (e.g. West Germany -> Germany, USSR -> Russia)
    targets.forEach((tId) => {
      const src = updated[tId];
      const succId = HISTORICAL_TITLE_SUCCESSORS[tId];
      if (!src || !succId || !spawnSet.has(succId) || !updated[succId]) return;
      for (const comp of Object.keys(updated[succId].titles) as CompetitionType[]) {
        updated[succId].titles[comp] = Math.max(
          updated[succId].titles[comp] ?? 0,
          src.titles[comp] ?? 0
        );
      }
    });
  } else if (event.type === 'CREATE') {
    (event.spawnIds ?? []).forEach((id) => {
      if (updated[id]) {
        updated[id].active = true;
        updated[id].dissolvedYear = undefined;
        // Prevent predecessor/constituent coexistence (e.g. restoring Czechoslovakia must keep Czechia/Slovakia inactive)
        (updated[id].constituentIds ?? []).forEach((cid) => {
          if (updated[cid]) updated[cid].active = false;
        });
      }
    });
    if (event.newNation && event.newNation.id && event.newNation.name) {
      updated[event.newNation.id] = {
        id: event.newNation.id,
        name: event.newNation.name,
        code: event.newNation.code ?? event.newNation.name.slice(0, 3).toUpperCase(),
        flag: '',
        colors: event.newNation.colors ?? ['#7c5cff', '#141724'],
        confederation: event.newNation.confederation ?? 'UEFA',
        elo: event.newNation.elo ?? 1750,
        fifaJoinYear: event.year,
        namePool: event.newNation.namePool ?? 'BRITISH',
        attackBias: event.newNation.attackBias ?? 0,
        defenseBias: event.newNation.defenseBias ?? 0,
        active: true,
        titles: emptyTitles(),
        note: event.description,
      };
    }
  } else if (event.type === 'MERGE' && event.newNation && event.newNation.id && event.newNation.name) {
    const targets = (event.targetIds ?? []).map((id) => updated[id]).filter(Boolean);
    const constituentSet = new Set<string>();
    targets.forEach((t) => {
      t.active = false;
      t.dissolvedYear = event.year;
      constituentSet.add(t.id);
      (t.constituentIds ?? []).forEach((cid) => constituentSet.add(cid));
    });
    const maxElo = Math.max(...targets.map((t) => t.elo), 1700);
    const mergedElo = Math.min(2160, Math.round(maxElo + Math.min(75, (targets.length - 1) * 35)));
    updated[event.newNation.id] = {
      id: event.newNation.id,
      name: event.newNation.name,
      code: event.newNation.code ?? event.newNation.name.slice(0, 3).toUpperCase(),
      flag: '',
      colors: event.newNation.colors ?? targets[0]?.colors ?? ['#7c5cff', '#141724'],
      confederation: event.newNation.confederation ?? targets[0]?.confederation ?? 'UEFA',
      elo: event.newNation.elo ?? mergedElo,
      fifaJoinYear: event.year,
      namePool: targets[0]?.namePool ?? 'BRITISH',
      constituentIds: [...constituentSet],
      attackBias: event.newNation.attackBias ?? 5,
      defenseBias: event.newNation.defenseBias ?? 5,
      active: true,
      isHistorical: true,
      titles: emptyTitles(),
      note: `Formed in ${event.year} from ${targets.map((t) => t.name).join(' + ')}.`,
    };
  } else if (event.type === 'ELO_SHIFT') {
    const delta = event.eloDelta ?? 80;
    (event.targetIds ?? []).forEach((id) => {
      if (updated[id]) {
        updated[id].elo = clampElo(updated[id].elo + delta);
      }
    });
  } else if (event.type === 'BAN_NATION') {
    const years = event.banYears ?? 4;
    (event.targetIds ?? []).forEach((id) => {
      if (updated[id]) {
        updated[id].bannedUntilYear = event.year + years;
      }
    });
  } else if (event.type === 'UNBAN_NATION') {
    (event.targetIds ?? []).forEach((id) => {
      if (updated[id]) {
        updated[id].bannedUntilYear = undefined;
      }
    });
  }

  return {
    updatedNations: updated,
    chronicleEntry: {
      id: `evt_log_${event.id}_${simulationId()}`,
      year: event.year,
      kind: 'EVENT',
      title: event.title,
      summary: event.description,
    },
  };
}

export function simulateQualificationGroupMatch(
  group: TournamentGroup,
  match: Match,
  nations: Record<string, Nation>,
  hostIdOrIds: string | string[],
  year: number,
  settings: SimSettings,
  competitionType: CompetitionType,
  confederation?: Confederation,
  strengthSnapshot?: Record<string, number>,
  suspendedKeys?: Set<string>
): { updatedMatch: Match; eloDeltaHome: number; eloDeltaAway: number } {
  const {tie,knockout}=tieFor(group,match,confederation);
  return simulateMatch(match,nations,hostIdOrIds,year,settings,knockout,competitionType,suspendedKeys,strengthSnapshot,tie);
}

export function pendingReview(z:QualificationZone){
  return z.reviewPlayoffEligibility && z.currentRound===1 && !z.eligibilityResolution &&
    z.groups.every(g=>g.matches.every(m=>m.played));
}

export function advanceReviewedZone(z:QualificationZone,t:Tournament,nations:TimelineState['nations'],history:Tournament[],automatic=false){
  if(z.groups.some(g=>g.matches.some(m=>!m.played)) || isZoneQualifyingDone(z)) return z;
  const reviewed:QualificationZone=pendingReview(z)?{...z,eligibilityResolution:automatic?'AUTOMATIC':'CONFIRMED'}:z;
  return advanceQualificationZoneRound(reviewed,nations,t.year,t.type,t.linkedNationsLeague,history);
}

function withReplay(m:Match){return m.replay?[m,m.replay]:[m]}

export function restoreDiscipline(t:Tournament, revise?:(before:Tournament,fixture:Match)=>Match){
  let next={...t,suspendedPlayerKeys:{...t.initialDiscipline?.suspendedPlayerKeys},yellowCardCounts:{...t.initialDiscipline?.yellowCardCounts}} as Tournament;
  const confs=new Map<Match,Confederation|undefined>();
  for(const zone of t.qualificationZones??[]){
    for(const g of [...(zone.completedRounds??[]).flatMap(r=>r.groups),...zone.groups])
      for(const m of g.matches) confs.set(m,zone.confederation);
  }
  function replay(fixtures:Match[]){
    const played=fixtures.flatMap(withReplay).filter(m=>m.played&&!m.sharedFrom&&m.homeId&&m.awayId&&!m.awardedScore).sort((a,b)=>(a.effects?.order??0)-(b.effects?.order??0));
    for(const m of played){
      const updated=revise?.(next,m)??m;
      // Old saves have no violent-conduct roll. Use the standard suspension
      // for those records only, without mutating the imported fixture.
      const report=updated===m?{...m,cards:m.cards?.map(c=>({...c,banLength:c.banLength??1}))}:updated;
      next=applyDisciplinaryCardUpdates(next,report,{confederation:confs.get(m)});
    }
  }
  replay([...confs.keys(),...t.playoffMatches??[]]);
  if(t.status!=='QUALIFYING'&&t.qualificationZones?.length) next=applyStageTransitionCardAmnesty(next,'QUALS_TO_FINALS');
  replay([...(t.firstStageGroups??[]),...t.groups].flatMap(g=>g.matches));
  if(t.status!=='GROUPS'&&t.knockoutMatches.length&&t.groups.length) next=applyStageTransitionCardAmnesty(next,'GROUPS_TO_KO');
  replay(t.knockoutMatches.filter(m=>!['SF','THIRD','FINAL'].includes(m.stage)));
  const quarters=t.knockoutMatches.filter(m=>m.stage==='QF');
  if(quarters.length&&quarters.every(m=>m.played)) next=applyStageTransitionCardAmnesty(next,'AFTER_QF');
  replay(t.knockoutMatches.filter(m=>['SF','THIRD','FINAL'].includes(m.stage)));
  return next;
}

export function updateLeagueMovement(t:Tournament):Tournament {
  const base=t.movementBaseline;
  if(!base) return t;
  const standings=structuredClone(base);
  for(const leg of t.knockoutMatches){
    if(leg.stage!=='PLAYOFF'||leg.matchday!==2||!leg.played||!leg.homeId||!leg.awayId) continue;
    const {homeId,awayId,tieWinnerId}=leg;
    if(tieWinnerId!==homeId&&tieWinnerId!==awayId) continue;
    const upper=leg.id.split('_')[1] as 'A'|'B'|'C';
    const lower=({A:'B',B:'C',C:'D'} as const)[upper];
    const members=standings.leagueMembers;
    if(!lower||!members[upper].includes(homeId)) continue;
    if(upper==='C'&&leagueYear(t)<2025){
      const loser=tieWinnerId===homeId?awayId:homeId;
      if(!members.C.includes(loser)) continue;
      members.C=members.C.filter(id=>id!==loser);
      members.D.unshift(loser);
      standings.relegatedIds.push(loser);
    }else if(tieWinnerId===awayId&&members[lower].includes(awayId)){
      standings.relegatedIds.push(homeId);
      standings.promotedIds.push(awayId);
      members[upper]=members[upper].map(id=>id===homeId?awayId:id);
      members[lower]=members[lower].map(id=>id===awayId?homeId:id);
    }
  }
  return {...t,nationsLeagueStandings:standings};
}

export function canStartRecordedUnl(t:Tournament){
  return t.type==='NATIONS_LEAGUE'&&t.year===2027&&t.drawMode==='HISTORICAL_DRAW'&&t.status==='GROUPS'&&
    t.groups.length===14&&t.groups.every(g=>g.matches.every(m=>!m.played)&&
      unl2027Scores.every(([, ,home,away])=>g.nationIds.includes(home)===g.nationIds.includes(away)));
}

export function startRecordedUnlKnockouts(t:Tournament):Tournament {
  if(!canStartRecordedUnl(t)) return t;
  const groups=t.groups.map(g=>{
    const scores=unl2027Scores.filter(([, ,home])=>g.nationIds.includes(home));
    return {...g,matches:scores.map(([,day,home,away,h,a]):Match=>({
      id:'unl2027_'+home+'_'+away,groupName:g.name,stage:'GROUP',matchday:day,matchYear:2026,
      homeId:home,awayId:away,homeScore:h,awayScore:a,played:true,winnerId:h===a?null:h>a?home:away,
    }))};
  });
  const ko:Match[]=[];
  function add(id:string,stage:Match['stage'],homeId:string|null,awayId:string|null,leg?:number){
    ko.push({id,stage,matchday:leg,homeId,awayId,played:false,homeScore:null,awayScore:null});
  }
  const movement=[
    ['A','bosnia','denmark'],['A','hungary','serbia'],['A','ireland','croatia'],['A','slovenia','wales'],
    ['B','cyprus','north_macedonia'],['B','estonia','romania'],['B','faroe_islands','georgia'],['B','belarus','israel'],
  ];
  movement.forEach(([tier,low,high],i)=>{
    add('UNL_'+tier+'_'+i+'_1','PLAYOFF',low,high,1);
    add('UNL_'+tier+'_'+i+'_2','PLAYOFF',high,low,2);
  });
  [1,0,3,2].forEach((pair,i)=>{
    const [home,away]=EURO_2028_QUARTERS[pair];
    add('QF_first_'+i,'QF',home,away,1);
    add('QF_'+i,'QF',away,home,2);
  });
  add('SF_0','SF',null,null);
  add('SF_1','SF',null,null);
  add('THIRD_0','THIRD',null,null);
  add('FINAL_0','FINAL',null,null);
  const standings=unl2027Standings();
  return {...t,status:'KNOCKOUT',groups,knockoutMatches:ko,nationsLeagueStandings:standings,movementBaseline:standings};
}

// Retain reservations only while their actual participants and slot agree.
// Re-propagate the retained winners after every pass.
function mergeProjectedKnockouts(fresh:Match[],previous:Match[]):Match[]{
  if(!previous.some(m=>m.predetermined))return fresh;
  const byId=new Map(previous.map(m=>[m.id,m]));
  let slots=fresh;
  for(let pass=0;pass<9;pass++){
    let changed=false;
    slots=slots.map(m=>{
      const old=byId.get(m.id);
      if(m.predetermined||!m.homeId||!m.awayId||!old?.predetermined||
        m.homeId!==old.homeId||m.awayId!==old.awayId||m.stage!==old.stage||
        m.leg!==old.leg||m.matchday!==old.matchday||m.firstLegId!==old.firstLegId)return m;
      changed=true;
      return {...m,fixtureDate:old.fixtureDate,matchYear:old.matchYear,projectedFixtureDate:old.projectedFixtureDate,
        originalFixtureDate:old.originalFixtureDate,predetermined:old.predetermined,predictionRevision:old.predictionRevision};
    });
    if(!changed)break;
    slots=propagateCnlExtras(propagateKnockoutWinners(slots));
  }
  return slots;
}

// Derive a bracket from a detached table of realised + reserved scorelines.
// Official tables, discipline, titles and the live RNG remain untouched.
export function refreshProjectedFinals(t:Tournament,nations:TimelineState['nations'],settings:SimSettings):Tournament{
  if(t.status!=='GROUPS')return t;
  if(!t.groups.length||t.groups.some(g=>g.matches.some(m=>!m.played&&!m.predetermined)))
    return t.knockoutMatches.length?{...t,knockoutMatches:[]}:t;
  if(!t.knockoutMatches.length&&!t.groups.some(g=>g.matches.some(m=>!m.played)))return t;
  if(needsFinalsSecondGroupStage(t)||isSingleTableTournament(t))return t;
  const groups=t.groups.map(g=>({...g,officialTable:undefined,matches:g.matches.map(m=>m.predetermined??m)}));
  const resolved=resolveFinalsGroupPlayoffs(groups,t,nations,settings,m=>m,true);
  const projected=withPrediction(t.id+'/projected-finals-draw',0,()=>
    startFinalRounds({...t,groups:resolved,knockoutMatches:[]},nations));
  if(projected.status!=='KNOCKOUT')return t.knockoutMatches.length?{...t,knockoutMatches:[]}:t;
  return {...t,knockoutMatches:mergeProjectedKnockouts(projected.knockoutMatches,t.knockoutMatches)};
}

export function startFinalRounds(t:Tournament,nations:TimelineState['nations']):Tournament{
  if(t.status!=='GROUPS'||!t.groups.length||t.groups.some(g=>g.matches.some(m=>!m.played))) return t;
  t={...t,groups:t.groups.map(g=>({...g,officialTable:computeGroupStandings(g,nations,t.year,t.type)}))};
  if(needsFinalsSecondGroupStage(t)) return advanceFinalsSecondGroupStage(t,nations);
  if(isSingleTableTournament(t)) return finalizeTournamentSummary(t,nations);
  const movement:Match[]=[];
  const standings=t.type==='CONCACAF_NATIONS_LEAGUE'?cnlTables(t,g=>computeGroupStandings(g,nations,t.year,t.type)).standings:t.type==='NATIONS_LEAGUE'?computeNationsLeagueStandings(t,nations,movement):t.nationsLeagueStandings;
  const ko=buildKnockoutBracket({...t,nationsLeagueStandings:standings},nations);
  const playoffs=editionKnockouts(t,movement);
  return applyStageTransitionCardAmnesty({...t,nationsLeagueStandings:standings,movementBaseline:movement.length?standings:undefined,status:'KNOCKOUT',knockoutMatches:mergeProjectedKnockouts([...playoffs,...ko],t.knockoutMatches)},'GROUPS_TO_KO');
}

export function simulateTournamentMatchesUpToYear(t:Tournament,maxYear:number,nations:TimelineState['nations'],settings:SimSettings,history:Tournament[]=[]){
  return runFixtures(t,nations,settings,{mode:'window',maxYear,history});
}

export function creditTitle(t:Tournament,nations:TimelineState['nations']){
  const id=t.championId;
  if(t.status!=='FINISHED'||!id||!nations[id]||t.type==='CUSTOM'&&t.customConfig?.affectRatings===false) return;
  const titles={...nations[id].titles};
  titles[t.type]=(titles[t.type]??0)+1;
  nations[id]={...nations[id],titles};
}

export function runFullTournamentInstant(
  year: number,
  type: CompetitionType,
  nations: Record<string, Nation>,
  settings: SimSettings,
  preferredHostIdOrIds?: string | string[],
  withQualifications = false,
  recentHostIds: string[] = [],
  drawMode: DrawMode = 'SEEDED_POTS',
  explicitSize?: TournamentSize | 'AUTO',
  guestIds: string[] = [],
  completedTournaments: Tournament[] = [], editionId?:string, hostVote?:HostVoteResult
) {
  const t=createEdition({year,type,nations,settings,preferredHostIdOrIds,withQualifications,hostVote,
    recentHostIds,drawMode,explicitSize,guestIds,completedTournaments,editionId});
  return completeEdition(t,nations,settings,completedTournaments);
}

interface EditionRequest {
  year:number;
  type:CompetitionType;
  nations:TimelineState['nations'];
  settings:SimSettings;
  preferredHostIdOrIds?:string|string[];
  withQualifications?:boolean;
  hostVote?:HostVoteResult;
  recentHostIds?:string[];
  drawMode:DrawMode;
  explicitSize?:TournamentSize|'AUTO';
  guestIds?:string[];
  completedTournaments:Tournament[];
  editionId?:string;
}

export function createEdition({year,type,nations,settings,preferredHostIdOrIds,withQualifications,hostVote,
  drawMode,explicitSize,guestIds,completedTournaments,editionId,
  recentHostIds=completedTournaments.slice(-4).map(t=>t.hostId)}:EditionRequest){
  const desiredSize: TournamentSize | 'AUTO' =
    explicitSize ??
    (drawMode === 'HISTORICAL_DRAW' || settings.useHistoricalSize !== false
      ? 'AUTO'
      : settings.worldCupSize);
  return createTournament(
    year,
    type,
    nations,
    desiredSize,
    preferredHostIdOrIds,
    withQualifications,
    hostVote,
    recentHostIds,
    settings.historicalDrift,
    settings.qualificationFormatMode ?? 'ERA_AUTO',
    drawMode,
    guestIds,
    completedTournaments,
    settings.finalsFormatOverride,
    settings.disableNationsLeague,
    settings.ignoreHistoricalBans,
    settings.ignoreWw2Pause, settings.forcedEntries, settings.cancelledFixtureKeys, editionId
  );
}

export function completeEdition(t:Tournament|null,nations:TimelineState['nations'],settings:SimSettings,
  completedTournaments:Tournament[],onProgress?:(played:number)=>void){
  if (!t) return null;

  const world={settings:{...settings,tiebreakerOverride:simulationRules()?.ranking??activeTiebreakerOverride},
    customStadiums:getActiveCustomStadiums(),playerRatingOffsets:getActivePlayerRatingOffsets()};
  const {allCustomStadiums}=withWorld(world,()=>prepareVenues({...world,nations},t));
  let result=withWorld({...world,customStadiums:allCustomStadiums},()=>
    runFixtures(t,nations,settings,{mode:'instant',history:completedTournaments,onProgress}));
  if(t.type==='CONCACAF_NATIONS_LEAGUE')for(let pass=0;pass<4&&result.playedCount>0&&result.updatedTournament.status!=='FINISHED';pass++){
    const prior=result;
    result=withWorld({...world,customStadiums:allCustomStadiums},()=>runFixtures(prior.updatedTournament,prior.updatedNations,settings,{mode:'instant',history:completedTournaments,onProgress}));
  }
  const {updatedTournament:tournament,updatedNations}=result;
  if(tournament.status!=='FINISHED') return null;
  creditTitle(tournament,updatedNations);
  return {tournament,updatedNations,allCustomStadiums};
}

export function prepareVenues(state:Pick<TimelineState,'nations'|'customStadiums'>,t:Tournament,nations=state.nations){
  return ensureHostExpansionStadiums(getTournamentHostIds(t),t.type,t.year,t.teamCount,nations,state.customStadiums??[]);
}

export function exportChronicleMarkdown(state: TimelineState): string {
  const lines: string[] = [];
  lines.push(`# ${state.scenarioName} — Alternate Football History Chronicle`);
  lines.push(`*Simulated up to ${state.currentYear}*\n`);

  const worldCupWinners = Object.values(state.nations)
    .filter((n) => n.titles.WORLD_CUP > 0)
    .sort((a, b) => b.titles.WORLD_CUP - a.titles.WORLD_CUP);

  if (worldCupWinners.length > 0) {
    lines.push(`## All-Time World Cup Winners`);
    worldCupWinners.forEach((n) => {
      lines.push(`- [${n.code}] **${n.name}** — ${n.titles.WORLD_CUP} title${n.titles.WORLD_CUP > 1 ? 's' : ''}`);
    });
    lines.push('');
  }

  lines.push(`## Historical Timeline`);
  const sorted = [...state.chronicle].sort((a, b) => a.year - b.year);
  for (const entry of sorted) {
    const tag =
      entry.kind === 'EVENT'
        ? '[GEOPOLITICS]'
        : entry.kind === 'TOURNAMENT'
          ? '[TOURNAMENT]'
          : entry.kind === 'HOST_VOTE'
            ? '[CONGRESS VOTE]'
            : '[TIMELINE]';
    lines.push(`### ${entry.year} ${tag} ${entry.title}`);
    lines.push(entry.summary);
    if (entry.highlights && entry.highlights.length > 0) {
      entry.highlights.forEach((h) => lines.push(`  - ${h}`));
    }
    lines.push('');
  }

  return lines.join('\n');
}

export type QualSwapSlot =
  | { kind: 'GROUP'; groupIndex: number; nationId: string }
  | { kind: 'BYE'; nationId: string };

export function revertMatchEloForReset(matches:Match[], nations:Record<string,Nation>){
  const changes=new Map<string,{elo:number;prestige:number}>();
  function include(id:string|null,elo:number,prestige:number){
    if(!id||!nations[id]) return;
    const total=changes.get(id)??{elo:0,prestige:0};
    changes.set(id,{elo:total.elo+elo,prestige:total.prestige+prestige});
  }
  for(const m of new Set(matches.flatMap(withReplay))){
    if(m.workloadKey)for(const id of [m.homeId,m.awayId]){
      if(id&&nations[id]?.workloads)nations[id]={...nations[id],workloads:nations[id].workloads!.filter(w=>w.key!==m.workloadKey)}
    }
    if(!m.played||m.awardedScore||m.unrated) continue;
    include(m.homeId,m.effects?.home??m.eloDeltaHome??0,m.effects?.homePrestige??0);
    include(m.awayId,m.effects?.away??m.eloDeltaAway??0,m.effects?.awayPrestige??0);
  }
  for(const [id,delta] of changes){
    const n=nations[id];
    nations[id]={...n,elo:clampElo(n.elo-delta.elo)};
    if(delta.prestige) nations[id].tempPrestigeBoost=Math.max(0,(n.tempPrestigeBoost??0)-delta.prestige);
  }
}

export function swapQualificationZoneTeams(
  zone: QualificationZone,
  slotA: QualSwapSlot,
  slotB: QualSwapSlot,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType
): { updatedZone: QualificationZone; updatedNations: Record<string, Nation> } {
  if (slotA.nationId === slotB.nationId) {
    return { updatedZone: zone, updatedNations: nations };
  }
  const updatedNations = { ...nations };
  const nextGroups = zone.groups.map((g) => ({ ...g, nationIds: [...g.nationIds] }));
  const nextByes = [...(zone.byeTeamIds ?? [])];

  if (slotA.kind === 'GROUP' && slotB.kind === 'GROUP') {
    const gA = nextGroups[slotA.groupIndex];
    const gB = nextGroups[slotB.groupIndex];
    if (!gA || !gB) return { updatedZone: zone, updatedNations: nations };
    const idxA = gA.nationIds.indexOf(slotA.nationId);
    const idxB = gB.nationIds.indexOf(slotB.nationId);
    if (idxA === -1 || idxB === -1) return { updatedZone: zone, updatedNations: nations };
    gA.nationIds[idxA] = slotB.nationId;
    gB.nationIds[idxB] = slotA.nationId;
  } else if (slotA.kind === 'BYE' && slotB.kind === 'GROUP') {
    const bIdx = nextByes.indexOf(slotA.nationId);
    const gB = nextGroups[slotB.groupIndex];
    const gIdx = gB ? gB.nationIds.indexOf(slotB.nationId) : -1;
    if (bIdx === -1 || !gB || gIdx === -1) return { updatedZone: zone, updatedNations: nations };
    nextByes[bIdx] = slotB.nationId;
    gB.nationIds[gIdx] = slotA.nationId;
  } else if (slotA.kind === 'GROUP' && slotB.kind === 'BYE') {
    const gA = nextGroups[slotA.groupIndex];
    const gIdx = gA ? gA.nationIds.indexOf(slotA.nationId) : -1;
    const bIdx = nextByes.indexOf(slotB.nationId);
    if (!gA || gIdx === -1 || bIdx === -1) return { updatedZone: zone, updatedNations: nations };
    gA.nationIds[gIdx] = slotB.nationId;
    nextByes[bIdx] = slotA.nationId;
  } else if (slotA.kind === 'BYE' && slotB.kind === 'BYE') {
    const bIdxA = nextByes.indexOf(slotA.nationId);
    const bIdxB = nextByes.indexOf(slotB.nationId);
    if (bIdxA === -1 || bIdxB === -1) return { updatedZone: zone, updatedNations: nations };
    nextByes[bIdxA] = slotB.nationId;
    nextByes[bIdxB] = slotA.nationId;
    return {
      updatedZone: { ...zone, byeTeamIds: nextByes },
      updatedNations,
    };
  }

  const affected = new Set<number>();
  if (slotA.kind === 'GROUP') affected.add(slotA.groupIndex);
  if (slotB.kind === 'GROUP') affected.add(slotB.groupIndex);

  const curR = zone.currentRound ?? 1;
  const baseKey = zone.id.replace('zone_', '').toLowerCase();
  const isDouble = zone.isDoubleLeg ?? (year >= 1954 && nextGroups.every((g) => g.nationIds.length <= 6));

  for (const idx of affected) {
    const g = nextGroups[idx];
    revertMatchEloForReset(g.matches, updatedNations);
    g.rankingShootout=undefined;
    g.officialTable=undefined;
    g.drawLots=undefined;
    if(g.ranking)g.ranking=Object.assign({},...zone.groups.map(row=>row.ranking));
    g.matches = buildRoundRobinMatches(
      g.nationIds,
      `q_${baseKey}_r${curR}_swap_${idx}_${simulationId() % 10000}`,
      'QUAL',
      g.name,
      zone.name,
      zone.zoneStageType === 'CONCACAF_HEX' ? g.matches.length !== 1 : isDouble
    );
  }

  const prevLabel = zone.drawMethodLabel ?? 'Official Draw';
  const drawMethodLabel = prevLabel.includes('Custom') ? prevLabel : `${prevLabel} (Custom Swapped)`;

  return {
    updatedZone: stampZoneMatchYears(
      {
        ...zone,
        groups: nextGroups,
        byeTeamIds: zone.byeTeamIds ? nextByes : undefined,
        drawMethodLabel,
      },
      competitionType,
      year
    ),
    updatedNations,
  };
}

// Start from the recorded slots. Swapping two occupants of the same pot preserves
// uneven groups, seeded playoff pairings and the places reserved for co-hosts.
// Australia qualified through Oceania for the December 2005 draw.
// The 24-team World Cups could put three UEFA entrants in one group.
function drawRegion(nation:Nation,year:number){
  return year===2006&&nation.id==='australia'?'OFC':getEffectiveConfederation(nation,year);
}
function regionalLimit(region:Confederation,year:number){
  return region==='UEFA'?(year<=1994?3:2):1;
}

// Preserve returning teams in their recorded seats. Only the unresolved
// vacancies participate in the search, with the most constrained seat first.
export function fitRecordedGroups(template:string[][],ids:string[],nations:Record<string,Nation>,type:CompetitionType | 'QUAL',year:number){
  const original=template.flat();
  if(original.length!==ids.length||new Set(original).size!==ids.length||new Set(ids).size!==ids.length||ids.some(x=>!nations[x])) return;
  const available=new Set(ids.filter(id=>!original.includes(id)).sort());
  const pending=original.filter(id=>!ids.includes(id));
  const groups=template.map(g=>g.filter(id=>ids.includes(id)));
  const fill=new Map<string,string>();
  const conf=(id:string)=>nations[id]&&drawRegion(nations[id],year);
  function legal(group:string[],id:string){
    if(group.some(other=>areTeamsDrawRestricted(other,id,year))) return false;
    if(type!=='WORLD_CUP'||year<1982) return true;
    const c=conf(id);
    return group.filter(other=>conf(other)===c).length<regionalLimit(c,year);
  }
  if(groups.some(g=>g.some((id,i)=>!legal(g.slice(0,i),id)))) return;
  let budget=10000;
  function fit():boolean{
    if(!available.size) return true;
    if(--budget<0) return false;
    const [seat]=pending.filter(x=>!fill.has(x)).map(x=>{
      const group=groups[template.findIndex(g=>g.includes(x))];
      return {x,group,options:[...available].filter(id=>legal(group,id))};
    }).sort((a,b)=>a.options.length-b.options.length);
    const {x,group,options}=seat;
    options.sort((a,b)=>Number(conf(b)===conf(x))-Number(conf(a)===conf(x))||a.localeCompare(b));
    for(const id of options){
      group.push(id);
      fill.set(x,id);
      available.delete(id);
      if(fit()) return true;
      available.add(id);
      fill.delete(x);
      group.pop();
    }
    return false;
  }
  if(fit()) return fill;
}

function redrawPotSlots(
  template: string[][], pots: DrawPot[], entrants: string[], nations: Record<string,Nation>,
  year: number, hosts: string[], worldFinals: boolean, european2026: boolean
) {
  const actual = new Set(entrants);
  const original = template.flat();
  const listed = pots.flatMap(p=>p.nationIds);
  if (actual.size!==entrants.length || original.length<actual.size || listed.length!==original.length ||
      new Set(original).size!==original.length || new Set(listed).size!==original.length ||
      !original.every(id=>listed.includes(id))) return undefined;
  const vacant=original.filter(id=>!actual.has(id)).sort();
  const incoming=entrants.filter(id=>!original.includes(id)).sort();
  const replace=new Map(incoming.map((id,i)=>[vacant[i],id]));
  const resolve=(id:string)=>replace.get(id) ?? id;
  const groups=template.map(g=>g.map(resolve).filter(id=>actual.has(id)));
  const drawnPots=pots.map(p=>({...p,nationIds:p.nationIds.map(resolve).filter(id=>actual.has(id))}));
  const marchBusy=new Set('italy netherlands denmark croatia belgium austria ukraine turkey hungary serbia greece slovakia scotland slovenia ireland georgia iceland bulgaria kosovo armenia'.split(' '));
  const finalists=new Set(['spain','france','portugal','germany']);
  const winter=new Set('estonia faroe_islands finland iceland latvia lithuania norway'.split(' '));
  const travelPairs:Record<string,string[]> = {
    azerbaijan:['gibraltar','iceland','portugal'],iceland:['armenia','cyprus'],
    kazakhstan:'andorra england france gibraltar iceland malta n_ireland portugal ireland scotland spain wales'.split(' ')
  };
  function valid(group:string[]) {
    if (group.some((a,i)=>group.slice(i+1).some(b=>areTeamsDrawRestricted(a,b,year)))) return false;
    if (european2026) {
      if (group.length===5 && (group.some(id=>finalists.has(id)) || group.filter(id=>marchBusy.has(id)).length>1)) return false;
      if (group.filter(id=>winter.has(id)).length>2 || (group.includes('spain') && group.includes('gibraltar'))) return false;
      const trips=group.flatMap(id=>(travelPairs[id] ?? []).filter(b=>group.includes(b)));
      if (trips.length>1) return false;
    }
    if (worldFinals && year>=1982) {
      const confs=group.map(id=>drawRegion(nations[id],year));
      if (confs.some(c=>confs.filter(conf=>conf===c).length>regionalLimit(c,year))) return false;
    }
    return true;
  }
  for (const pot of drawnPots) {
    const slots=groups.flatMap((g,i)=>g.flatMap((id,j)=>pot.nationIds.includes(id) && !hosts.includes(id)?[{i,j}]:[]));
    for (const a of shuffle(slots)) {
      const b=slots[Math.floor(simulationRandom()*slots.length)];
      if (a.i===b.i) continue;
      const left=groups[a.i], right=groups[b.i];
      [left[a.j],right[b.j]]=[right[b.j],left[a.j]];
      if (!valid(left) || !valid(right)) [left[a.j],right[b.j]]=[right[b.j],left[a.j]];
    }
  }
  if(!groups.every(valid)) return undefined;
  return {groups,drawPots:drawnPots};
}

function namedPots(rows:string[][],historicalRanks?:Record<string,number>,rankDate?:string,labels?:string[]):DrawPot[] {
  return rows.map((nationIds,i)=>({potNumber:i+1,label:labels?.[i] ?? 'Pot '+(i+1),nationIds,historicalRanks,rankDate}));
}

export function redrawQualificationZone(
  zone: QualificationZone,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType,
  completedTournaments: Tournament[] = [],
  linkedNationsLeague?: NationsLeagueStandings,
  historical = false
): { updatedZone: QualificationZone; updatedNations: Record<string, Nation> } {
  const updatedNations = { ...nations };
  for (const g of zone.groups) {
    revertMatchEloForReset(g.matches, updatedNations);
  }

  if (zone.zoneStageType==='AFCON_2027' && year===2027 && zone.currentRound===2) {
    const teams=zone.groups.flatMap(g=>g.nationIds).map(id=>updatedNations[id]);
    const draw=drawSeededGroups(teams,'afcon_redraw_'+simulationId(),zone.name,4,true,false,year,12);
    const redrawn=separateAfconHosts({...zone,...draw,historicalDraws:{...zone.historicalDraws,2:false},
      groups:draw.groups.map(g=>({...g,directSlots:2}))});
    return {updatedNations,updatedZone:stampZoneMatchYears(redrawn,competitionType,year)};
  }
  if (zone.zoneStageType === 'CONCACAF_HEX') {
    const first = zone.currentRound === 1;
    const rows = freshHexDraw(zone.groups.map(g=>g.nationIds),year,zone.currentRound ?? 1);
    const groups = zone.groups.map((g,i)=>{
      const nationIds=rows[i];
      const matches=buildRoundRobinMatches(nationIds,'q_hex_redraw_'+zone.currentRound+'_'+i,'QUAL',g.name,zone.name,g.matches.length!==1);
      return {...g,nationIds,matches};
    });
    return {updatedZone:stampZoneMatchYears({...zone,groups,drawMethodLabel:first?'Fresh preliminary draw':'Fresh draw'},competitionType,year),updatedNations};
  }
  const record=historical ? getHistoricalQualifyingDraw(competitionType,year)?.zones.find(
    z=>z.id===zone.id && z.currentRound===(zone.currentRound ?? 1)
  ) : undefined;
  const pots=record?.pots ? namedPots(record.pots,record.drawRanks,record.rankDate,record.potLabels) : zone.drawPots;
  const entrantIds=zone.groups.flatMap(g=>g.nationIds);
  if (historical && pots?.length && (record?.pots || pots.flatMap(p=>p.nationIds).length===entrantIds.length)) {
    const slots=record?.pots ? record.groups.map(g=>g.nationIds) : zone.groups.map(g=>g.nationIds);
    const lateEntries = competitionType==='WORLD_CUP' && year===2018 && zone.id==='zone_UEFA' && zone.currentRound===1
      ? ['gibraltar','kosovo'] : [];
    const draw=redrawPotSlots(slots,pots,entrantIds,nations,year,lateEntries,false,
      zone.zoneStageType==='UEFA_2026' && zone.currentRound===1);
    if (draw && draw.groups.length===zone.groups.length) {
      const groups=zone.groups.map((g,i)=>({...g,nationIds:draw.groups[i],
        matches:buildRoundRobinMatches(draw.groups[i],'qual_redraw_'+zone.id+'_'+zone.currentRound+'_'+i,'QUAL',g.name,zone.name,zone.isDoubleLeg)}));
      return {updatedNations,updatedZone:stampZoneMatchYears({...zone,groups,drawPots:draw.drawPots,
        drawMethodLabel:record?.pots?'Historical pots · redrawn':zone.drawMethodLabel?.startsWith('Simulated')?'Simulated pots · redrawn':'Round pots · redrawn'},competitionType,year)};
    }
  }

  const seeding = resolveSeedingSystem({
    competitionType,
    year,
    phase: zone.isKnockoutTies ? 'QUAL_PLAYOFF' : 'QUAL_R1',
    confederation: zone.confederation,
    nations: updatedNations,
    completedTournaments,
    currentZone: zone,
    linkedNationsLeague,
  });

  const allGroupTeamIds = zone.groups.flatMap((g) => g.nationIds);
  const allTeams = allGroupTeamIds
    .map((id) => updatedNations[id])
    .filter(Boolean)
    .sort((a, b) => (seeding.scores[b.id] ?? b.elo) - (seeding.scores[a.id] ?? a.elo));

  const groupCount = zone.groups.length;
  if (groupCount <= 1 || allTeams.length < 2) {
    const reshuffled = shuffle(allGroupTeamIds);
    const g0 = zone.groups[0];
    const nextGroups = g0
      ? [
          {
            ...g0,
            nationIds: reshuffled,
            matches: buildRoundRobinMatches(
              reshuffled,
              `q_redraw_${zone.id}_${simulationId() % 10000}`,
              'QUAL',
              g0.name,
              zone.name,
              zone.isDoubleLeg ?? false
            ),
          },
        ]
      : zone.groups;
    return {
      updatedZone: stampZoneMatchYears(
        {
          ...zone,
          groups: nextGroups,
          drawMethodLabel: 'Redrawn Order (Custom)',
        },
        competitionType,
        year
      ),
      updatedNations,
    };
  }

  const stamp = simulationId() % 100000;
  if (zone.isKnockoutTies && zone.groups.every((g) => g.nationIds.length === 2)) {
    const pot1Raw = allTeams.slice(0, groupCount);
    const pot2Raw = allTeams.slice(groupCount);
    const seeded = shuffle(pot1Raw);
    const unseeded = shuffle(pot2Raw);
    for (let i = 0; i < groupCount; i++) {
      if (!seeded[i] || !unseeded[i]) continue;
      if (areTeamsDrawRestricted(seeded[i].id, unseeded[i].id, year)) {
        for (let j = 0; j < unseeded.length; j++) {
          if (j === i || !unseeded[j]) continue;
          const jSeed = seeded[j];
          if (
            !areTeamsDrawRestricted(seeded[i].id, unseeded[j].id, year) &&
            (!jSeed || !areTeamsDrawRestricted(jSeed.id, unseeded[i].id, year))
          ) {
            [unseeded[i], unseeded[j]] = [unseeded[j], unseeded[i]];
            break;
          }
        }
      }
    }
    const nextGroups: TournamentGroup[] = zone.groups.map((orig, idx) => {
      const sTeam = seeded[idx];
      const uTeam = unseeded[idx];
      const ids =
        sTeam && uTeam
          ? simulationRandom() < 0.5
            ? [sTeam.id, uTeam.id]
            : [uTeam.id, sTeam.id]
          : orig.nationIds;
      return {
        ...orig,
        nationIds: ids,
        matches: buildRoundRobinMatches(
          ids,
          `q_rd_${zone.id}_${stamp}_${idx}`,
          'QUAL',
          orig.name,
          zone.name,
          zone.isDoubleLeg ?? true
        ),
      };
    });
    return {
      updatedZone: stampZoneMatchYears(
        {
          ...zone,
          groups: nextGroups,
          drawPots: [
            attachPotMeta({ potNumber: 1, label: 'Pot 1 (Seeded)', nationIds: pot1Raw.map((t) => t.id) }, seeding),
            attachPotMeta({ potNumber: 2, label: 'Pot 2 (Unseeded)', nationIds: pot2Raw.map((t) => t.id) }, seeding),
          ],
          drawMethodLabel: `${historical?'Simulated pots · ':''}${seeding.label} · Seeded vs Unseeded (Leg Order Redrawn)`,
        },
        competitionType,
        year
      ),
      updatedNations,
    };
  }

  // Distribute sorted seeds into pots matching groupCount so top seeds stay separated across groups/ties
  const buckets: string[][] = Array.from({ length: groupCount }, () => []);
  const potSize = groupCount;
  const drawPots: DrawPot[] = [];
  for (let p = 0; p * potSize < allTeams.length; p++) {
    const slice = allTeams.slice(p * potSize, (p + 1) * potSize).map((n) => n.id);
    drawPots.push(
      attachPotMeta(
        {
          potNumber: p + 1,
          label: `Pot ${p + 1}`,
          nationIds: slice,
        },
        seeding
      )
    );
    const mixed = shuffle(slice);
    const targets=shuffle([...buckets.keys()]).sort((a,b)=>
      (zone.groups[b].nationIds.length-buckets[b].length)-(zone.groups[a].nationIds.length-buckets[a].length));
    mixed.forEach((id,i)=>buckets[targets[i]].push(id));
  }

  const isDouble = zone.isDoubleLeg ?? (year >= 1954 && buckets.every((b) => b.length <= 6));
  const nextGroups: TournamentGroup[] = zone.groups.map((orig, idx) => {
    const ids = buckets[idx] ?? orig.nationIds;
    return {
      ...orig,
      nationIds: ids,
      matches: buildRoundRobinMatches(
        ids,
        `q_rd_${zone.id}_${stamp}_${idx}`,
        'QUAL',
        orig.name,
        zone.name,
        isDouble
      ),
    };
  });

  return {
    updatedZone: stampZoneMatchYears(
      {
        ...zone,
        groups: nextGroups,
        drawPots,
        drawMethodLabel: `${historical?'Simulated pots · ':''}${seeding.label} (Redrawn)`,
      },
      competitionType,
      year
    ),
    updatedNations,
  };
}

export function swapFinalsGroupTeams(
  tournament: Tournament,
  groupIdxA: number,
  nationIdA: string,
  groupIdxB: number,
  nationIdB: string,
  nations: Record<string, Nation>
): { updatedTournament: Tournament; updatedNations: Record<string, Nation> } {
  if (tournament.status!=='GROUPS'||tournament.type==='CONCACAF_NATIONS_LEAGUE'||tournament.cnlGoldCup||tournament.finalsFormat==='SWISS_LEAGUE'||nationIdA === nationIdB) {
    return { updatedTournament: tournament, updatedNations: nations };
  }
  const updatedNations = { ...nations };
  const nextGroups = tournament.groups.map((g) => ({ ...g, nationIds: [...g.nationIds] }));
  const gA = nextGroups[groupIdxA];
  const gB = nextGroups[groupIdxB];
  if (!gA || !gB) return { updatedTournament: tournament, updatedNations: nations };
  const idxA = gA.nationIds.indexOf(nationIdA);
  const idxB = gB.nationIds.indexOf(nationIdB);
  if (idxA === -1 || idxB === -1) return { updatedTournament: tournament, updatedNations: nations };

  gA.nationIds[idxA] = nationIdB;
  gB.nationIds[idxB] = nationIdA;

  const affected = new Set<number>([groupIdxA, groupIdxB]);
  const stamp = simulationId() % 100000;
  for (const idx of affected) {
    const g = nextGroups[idx];
    revertMatchEloForReset(g.matches, updatedNations);
    g.rankingShootout=undefined;
    g.officialTable=undefined;
    g.drawLots=undefined;
    if(gA.ranking||gB.ranking)g.ranking={...gA.ranking,...gB.ranking};
    g.matches = tournament.type==='NATIONS_LEAGUE'&&leagueYear(tournament)>=2029
      ?sixTeamFixtures(g.nationIds,`grp_swap_${stamp}_${idx}`,g.name):buildRoundRobinMatches(
      g.nationIds,
      `grp_swap_${stamp}_${idx}`,
      'GROUP',
      g.name,
      undefined,
      tournament.type === 'NATIONS_LEAGUE'
    );
  }

  const prevLabel = tournament.finalsDrawMethodLabel ?? 'Finals Draw';
  return {
    updatedTournament: restoreDiscipline(stampTournamentMatchYears({
      ...tournament,
      groups: nextGroups,
      finalsDrawMethodLabel: prevLabel.includes('Custom') ? prevLabel : `${prevLabel} (Custom Swapped)`,
    })),
    updatedNations,
  };
}

export function redrawFinalsGroups(
  tournament: Tournament,
  nations: Record<string, Nation>,
  completedTournaments: Tournament[] = []
): { updatedTournament: Tournament; updatedNations: Record<string, Nation> } {
  if (tournament.status!=='GROUPS'||tournament.type==='CONCACAF_NATIONS_LEAGUE'||tournament.cnlGoldCup||tournament.groups.length === 0) {
    return { updatedTournament: tournament, updatedNations: nations };
  }
  const updatedNations = { ...nations };
  for (const g of tournament.groups) {
    revertMatchEloForReset(g.matches, updatedNations);
  }
  const participantIds = tournament.groups.flatMap((g) => g.nationIds);
  const participants = participantIds.map((id) => updatedNations[id]).filter(Boolean);
  const hostIds = getTournamentHostIds(tournament);
  const historical = (!!simulationRules()?.legacyQualificationDraws || (!tournament.hasQualifications && !tournament.qualificationZones?.length)) &&
    (tournament.drawMode === 'HISTORICAL_DRAW' || tournament.drawMode === 'HISTORICAL_POTS');
  const record=historical && !tournament.firstStageGroups?.length ? getHistoricalFinalsDraw(tournament.type,tournament.year) : undefined;
  const archived=record?.pots;
  const saved=tournament.finalsDrawPots;
  const available=archived ? namedPots(archived) : saved?.flatMap(p=>p.nationIds).length===participantIds.length ? saved : undefined;
  const slots=archived ? record.groups.map(g=>g.nationIds) : tournament.groups.map(g=>g.nationIds);
  const fixed=historical && available?.length && tournament.type!=='NATIONS_LEAGUE' &&
    !(tournament.type==='WORLD_CUP' && tournament.year<=1930) ?
    redrawPotSlots(slots,available,participantIds,nations,tournament.year,
      tournament.type==='COPA_AMERICA' && tournament.year===2024 ? ['argentina','brazil','mexico','usa'] : hostIds,
      tournament.type==='WORLD_CUP',false) : undefined;
  const access=tournament.type==='NATIONS_LEAGUE'?Object.assign({},...tournament.groups.map(g=>g.ranking)):undefined;
  const drawn = tournament.finalsFormat==='SWISS_LEAGUE' ? buildSwissLeagueFromParticipants(participants,hostIds,tournament.year) : fixed && fixed.groups.length===tournament.groups.length ? {
    drawPots:fixed.drawPots,drawMethodLabel:archived?'Historical pots':'Saved finals pots',
    groups:tournament.groups.map((g,i)=>({...g,nationIds:fixed.groups[i],matches:buildRoundRobinMatches(
      fixed.groups[i],'finals_redraw_'+i,'GROUP',g.name)}))
  } :
    tournament.type === 'NATIONS_LEAGUE'
      ? buildNationsLeagueGroups(participants,leagueYear(tournament),{year:tournament.year-2,leagueMembers:Object.fromEntries(
        ['A','B','C','D'].map(tier=>[tier,tournament.groups.filter(g=>g.leagueTier===tier).flatMap(g=>g.nationIds).sort((a,b)=>access[a]-access[b])])
      ) as NationsLeagueStandings['leagueMembers']})
      : buildFinalsGroupsFromParticipants(
          participants,
          hostIds,
          tournament.type,
          tournament.year,
          completedTournaments,
          tournament,
          tournament.linkedNationsLeague,
          updatedNations
        );

  for(const g of drawn.groups){
    g.rankingShootout=undefined;
    g.drawLots=undefined;
    g.officialTable=undefined;
  }
  freezeRanking({...tournament,groups:drawn.groups},updatedNations,completedTournaments);
  return {
    updatedTournament: restoreDiscipline(stampTournamentMatchYears({
      ...tournament,
      ...(!simulationRules()?.legacyQualificationDraws?{useRecordedFinals:false}:{}),
      groups: drawn.groups,
      finalsDrawPots: drawn.drawPots,
      finalsDrawMethodLabel: `${historical && !fixed && drawn.drawPots.length?'Simulated · ':''}${drawn.drawMethodLabel} (Redrawn)`,
    })),
    updatedNations,
  };
}

// Reuse the national field rules without running a host vote, draw or simulation.
export function eligibleCustomNations(
  year: number,
  template: Pick<CustomTournamentTemplate, 'eligibilityMode' | 'allowedConfederations' | 'customNationIds'>,
  nations: Record<string, Nation>,
  settings: SimSettings
): Nation[] {
  const ignoreBans = Boolean(settings.ignoreHistoricalBans);
  const allActive = Object.values(nations)
    .filter((n) => n.active && n.id !== 'great_britain' && (ignoreBans || !n.bannedUntilYear || n.bannedUntilYear <= year))
    .sort((a, b) => b.elo - a.elo);

  let eligible: Nation[] = allActive;
  if (template.eligibilityMode === 'CONFEDERATIONS') {
    const confSet = new Set(template.allowedConfederations ?? []);
    eligible = allActive.filter((n) => confSet.has(getEffectiveConfederation(n, year)));
  } else if (template.eligibilityMode === 'CUSTOM_NATIONS') {
    const idSet = new Set(template.customNationIds ?? []);
    eligible = allActive.filter((n) => idSet.has(n.id));
  }
  return eligible;
}

export function createCustomTournamentFromTemplate(
  year: number,
  template: CustomTournamentTemplate,
  nations: Record<string, Nation>,
  settings: SimSettings,
  completedTournaments: Tournament[] = [],
  onError?: (message:string)=>void
): Tournament | null {
  const eligible = eligibleCustomNations(year,template,nations,settings);
  const fail=(reason:string)=>{onError?.(reason);return null;};
  const size=template.teamCount;
  if (![4,8,12,16,24,32,48,64,96,128].includes(size) || eligible.length < size)
    return fail('Requested '+size+' teams, but only '+eligible.length+' eligible. Change the field or eligibility.');
  if (template.finalsFormat==='STRAIGHT_KNOCKOUT' && !Number.isInteger(Math.log2(size)))
    return fail('Choose a power of two for straight knockouts.');
  if (template.finalsFormat==='STANDARD_GROUPS' &&
      (![3,4,6,8].includes(template.groupSize??4)||size%(template.groupSize??4)!==0))
    return fail('Choose a group size that divides the field evenly.');
  const quota=template.confederationSlots;
  if (quota && (!template.hasQualifications || template.eligibilityMode==='CUSTOM_NATIONS' || eligible.length===size))
    return fail('Regional places require a larger qualifying pool and regional or global eligibility.');
  const eligibleSet = new Set(eligible.map((n) => n.id));
  const clampedSize = clampTournamentSize(template.teamCount, eligible.length);

  let hostIds = (template.manualHostIds ?? []).filter((id) => eligibleSet.has(id));
  let resolvedVote: HostVoteResult | undefined;
  if (template.hostMode==='MANUAL' && (!hostIds.length||hostIds.length>=size||
      hostIds.length!==template.manualHostIds?.length||new Set(hostIds).size!==hostIds.length))
    return fail('Select distinct eligible hosts and leave space for entrants.');
  if (template.hostMode === 'AUTO_VOTE') {
    const bids = eligible.filter(n => {
      const conf = getEffectiveConfederation(n,year);
      return (!quota || (quota[conf]??0) < eligible.filter(p => getEffectiveConfederation(p,year) === conf).length)
        && qualifiesHostBid([n.id], 'CUSTOM', year, nations, size);
    }).map(n=>[n.id]);
    if (!bids.length) return fail('No eligible host meets the venue requirements.');
    const vote = runHostVote(year,'CUSTOM',nations,[],settings.historicalDrift,undefined,bids,false,size);
    if (!vote) return fail('No qualified host bid is available.');
    hostIds = [vote.winnerId];
    resolvedVote = vote;
  }
  const hostId = hostIds[0];

  const strengthSnapshot: Record<string, number> = {};
  for (const n of eligible) strengthSnapshot[n.id] = n.elo;

  const canQualify = template.hasQualifications && eligible.length > clampedSize;
  if (canQualify) {
    const hostSet = new Set(hostIds);
    const nonHost = eligible.filter((n) => !hostSet.has(n.id));
    const totalSlotsNeeded = Math.max(1, clampedSize - hostIds.length);
    const byConf = new Map<Confederation, Nation[]>();
    for (const n of nonHost) {
      const c = getEffectiveConfederation(n, year);
      const arr = byConf.get(c) ?? [];
      arr.push(n);
      byConf.set(c, arr);
    }

    const zones: QualificationZone[] = [];
    if(quota){
      const entries=Object.entries(quota);
      const sum=entries.reduce((n,[,v])=>n+v,0);
      if(sum!==totalSlotsNeeded) return fail('Allocated '+sum+' places. Exactly '+totalSlotsNeeded+' required after hosts.');
      for(const [c,value] of entries) if(!Number.isInteger(value)||value<0||value>(byConf.get(c as Confederation)?.length??0))
        return fail('Not enough eligible non-hosts for the '+c+' allocation.');
    }
    if (quota || (template.eligibilityMode !== 'CUSTOM_NATIONS' && byConf.size > 1 && totalSlotsNeeded>=byConf.size)) {
      const confEntries = [...byConf.entries()].sort((a, b) => b[1].length - a[1].length);
      const slotMap = new Map<Confederation, number>();
      let assigned = 0;
      const hasCustomSlots =
        template.confederationSlots &&
        Object.values(template.confederationSlots).some((v) => (v ?? 0) > 0);

      if (hasCustomSlots) {
        for (const [conf, pool] of confEntries) {
          const req = Math.min(pool.length, Math.max(0, template.confederationSlots?.[conf] ?? 0));
          slotMap.set(conf, req);
          assigned += req;
        }
      } else {
        for (const [conf, pool] of confEntries) {
          const share = Math.max(
            1,
            Math.min(pool.length, Math.round((pool.length / nonHost.length) * totalSlotsNeeded))
          );
          slotMap.set(conf, share);
          assigned += share;
        }
      }

      // Balance assigned slots to equal totalSlotsNeeded
      let guard = 0;
      while (assigned !== totalSlotsNeeded && guard < 200) {
        guard++;
        if (assigned > totalSlotsNeeded) {
          const cand = confEntries
            .filter(([c]) => (slotMap.get(c) ?? 0) > 1)
            .sort((a, b) => (slotMap.get(b[0]) ?? 0) - (slotMap.get(a[0]) ?? 0))[0];
          if (!cand) break;
          slotMap.set(cand[0], (slotMap.get(cand[0]) ?? 1) - 1);
          assigned--;
        } else {
          const cand = confEntries
            .filter(([c, p]) => (slotMap.get(c) ?? 0) < p.length)
            .sort((a, b) => b[1].length - a[1].length)[0];
          if (!cand) break;
          slotMap.set(cand[0], (slotMap.get(cand[0]) ?? 0) + 1);
          assigned++;
        }
      }

      if(assigned!==totalSlotsNeeded) return fail('Cannot balance regional places. Check the allocation.');
      for (const [conf, pool] of confEntries) {
        const slots = slotMap.get(conf) ?? 0;
        if (slots <= 0) continue;
        if (pool.length <= slots) {
          zones.push({
            id: `zone_custom_${conf.toLowerCase()}`,
            name: `${conf} Qualifiers`,
            confederation: conf,
            slots,
            directSlots: slots,
            formatLabel: `${pool.length} teams · Direct entry`,
            groups: [
              {
                name: `${conf} Direct Qualifiers`,
                nationIds: pool.map((n) => n.id),
                matches: [],
              },
            ],
            qualifiedIds: pool.map((n) => n.id),
            currentRound: 1,
            totalRounds: 1,
            roundLabel: 'Direct Allocation',
            zoneStageType: 'STANDARD',
          });
          continue;
        }
        const gCount = Math.max(1, Math.min(slots, Math.floor(pool.length / 3)));
        const drawn = drawSeededGroups(
          pool,
          `custom_${conf.toLowerCase()}`,
          `${conf} Qualifiers`,
          4,
          true,
          false,
          year,
          gCount
        );
        zones.push({
          id: `zone_custom_${conf.toLowerCase()}`,
          name: `${conf} Qualifiers`,
          confederation: conf,
          slots,
          directSlots: slots,
          formatLabel: `${gCount} Groups · ${slots} Qualify`,
          isDoubleLeg: true,
          groups: drawn.groups,
          drawPots: drawn.drawPots,
          drawMethodLabel: drawn.drawMethodLabel,
          qualifiedIds: [],
          currentRound: 1,
          totalRounds: 1,
          roundLabel: `${conf} Group Stage`,
          zoneStageType: 'STANDARD',
        });
      }
    } else {
      // Small global fields use a shared ranking instead of guaranteeing six places.
      const gCount = Math.max(Math.ceil(nonHost.length/8), Math.min(totalSlotsNeeded, Math.floor(nonHost.length / 3)));
      const drawn = drawSeededGroups(
        nonHost,
        'custom_open',
        `${template.shortLabel} Qualifiers`,
        4,
        true,
        false,
        year,
        gCount
      );
      zones.push({
        id: 'zone_custom_open',
        name: `${template.shortLabel} Qualifiers`,
        confederation: byConf.size===1 ? template.allowedConfederations?.[0] : undefined,
        slots: totalSlotsNeeded,
        directSlots: totalSlotsNeeded,
        formatLabel: `${gCount} Groups · ${totalSlotsNeeded} Qualify`,
        isDoubleLeg: true,
        groups: drawn.groups,
        drawPots: drawn.drawPots,
        drawMethodLabel: drawn.drawMethodLabel,
        qualifiedIds: [],
        currentRound: 1,
        totalRounds: 1,
        roundLabel: 'Qualification Group Stage',
        zoneStageType: 'STANDARD',
      });
    }

    return stampTournamentMatchYears({
      id: `CUSTOM_${template.id}_${year}_${simulationId()}`,
      year,
      type: 'CUSTOM',
      name: `${year} ${template.name}`,
      hostId,
      hostIds,
      hostVote: resolvedVote,
      drawMode: 'SEEDED_POTS',
      rulesetSummary: getEraCompetitionRules('CUSTOM', year).summaryLabel,
      teamCount: clampedSize,
      participantIds: hostIds,
      hasQualifications: true,
      qualificationFormatName: `${template.name} Custom Qualifiers`,
      qualificationFormatDesc: `${hostIds.length} hosts + ${totalSlotsNeeded} qualifying places = ${clampedSize} finalists. ${zones.map(z=>z.name+' · '+z.slots).join(', ')}`,
      qualificationZones: zones,
      strengthSnapshot,
      playoffMatches: [],
      playoffSlots: 0,
      playoffPhase: 'NONE',
      finalsFormat: template.finalsFormat,
      customTemplateId: template.id,
      customConfig: {...template,affectRatings:template.affectRatings === true},
      groups: [],
      knockoutMatches: [],
      status: 'QUALIFYING',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      headline: '',
      highlights: [],
      totalGoals: 0,
    });
  }

  const hostSet = new Set(hostIds);
  const hosts = eligible.filter((n) => hostSet.has(n.id));
  const nonHosts = eligible.filter((n) => !hostSet.has(n.id));
  const participants = [...hosts, ...nonHosts.slice(0, Math.max(0, clampedSize - hosts.length))];

  if (template.finalsFormat === 'STRAIGHT_KNOCKOUT') {
    const ko = buildStraightKnockoutFromParticipants(participants);
    return stampTournamentMatchYears({
      id: `CUSTOM_${template.id}_${year}_${simulationId()}`,
      year,
      type: 'CUSTOM',
      name: `${year} ${template.name}`,
      hostId,
      hostIds,
      hostVote: resolvedVote,
      drawMode: 'SEEDED_POTS',
      finalsFormat: 'STRAIGHT_KNOCKOUT',
      procedureNote: `Custom Straight Knockout (${participants.length} teams)`,
      rulesetSummary: getEraCompetitionRules('CUSTOM', year).summaryLabel,
      teamCount: participants.length,
      participantIds: participants.map((p) => p.id),
      hasQualifications: false,
      strengthSnapshot,
      customTemplateId: template.id,
      customConfig: {...template,affectRatings:template.affectRatings === true},
      groups: [],
      knockoutMatches: ko,
      status: 'KNOCKOUT',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      headline: '',
      highlights: [],
      totalGoals: 0,
    });
  }

  const stubTournament = { customConfig: template } as Tournament;
  if(template.finalsFormat==='SWISS_LEAGUE' && participants.length===4 &&
      participants.some(a=>participants.filter(b=>areTeamsDrawRestricted(a.id,b.id,year)).length>1))
    return fail('No balanced league is possible. Replace a restricted team or add teams.');
  const drawn =
    template.finalsFormat === 'SWISS_LEAGUE'
      ? buildSwissLeagueFromParticipants(participants, hostIds, year)
      : buildFinalsGroupsFromParticipants(
          participants,
          hostIds,
          'CUSTOM',
          year,
          completedTournaments,
          stubTournament,
          undefined,
          nations
        );

  return stampTournamentMatchYears({
    id: `CUSTOM_${template.id}_${year}_${simulationId()}`,
    year,
    type: 'CUSTOM',
    name: `${year} ${template.name}`,
    hostId,
    hostIds,
    hostVote: resolvedVote,
    drawMode: 'SEEDED_POTS',
    finalsFormat: template.finalsFormat,
    procedureNote:
      template.finalsFormat === 'SWISS_LEAGUE'
        ? `Custom fixed league phase (${participants.length} teams)`
        : `Custom Group Stage (${drawn.groups.length} groups · ${participants.length} teams)`,
    rulesetSummary: getEraCompetitionRules('CUSTOM', year).summaryLabel,
    finalsDrawPots: drawn.drawPots,
    finalsDrawMethodLabel: drawn.drawMethodLabel,
    teamCount: participants.length,
    participantIds: participants.map((p) => p.id),
    hasQualifications: false,
    strengthSnapshot,
    customTemplateId: template.id,
    customConfig: {...template,affectRatings:template.affectRatings === true},
    groups: drawn.groups,
    knockoutMatches: [],
    status: 'GROUPS',
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
    headline: '',
    highlights: [],
    totalGoals: 0,
  });
}

// Bind the original public entry points once. The fixture engine only depends
// on these operations and never needs to import this module at runtime.
const {playFixture,recordFixture,runFixtures:runFixturesBase,predetermineFixture,recalculateFixture}=createFixtureEngine({
  computeMatchEloAndNarrative,
  computeGroupStandings, simulateMatch, tournamentFixture, getTournamentHostIds, applyMatchPrestigeBoost,
  getAllTournamentMatches, applyDisciplinaryCardUpdates, resolveFinalsGroupPlayoffs,
  isZoneQualifyingDone, pendingReview, advanceReviewedZone, drawQualificationPlayoffs,
  propagateQualificationPlayoffs, finalizeQualificationsAndDrawFinals, startFinalRounds,
  needsFinalsSecondGroupStage, refreshProjectedFinals, propagateKnockoutWinners, applyStageTransitionCardAmnesty,
  updateLeagueMovement, finalizeTournamentSummary
});

export {playFixture,recordFixture,predetermineFixture,recalculateFixture};

// The official edition remains at its chronological phase. A separate
// frontier can draw and reserve later rounds without advancing the clock.
export function runFixtures(input:Tournament,source:TimelineState['nations'],settings:SimSettings,cmd:FixtureCommand){
  const configureHistorical=(t:Tournament):Tournament=>{
    if(!cmd.firstUnplayed||t.status!=='QUALIFYING'||t.drawMode!=='HISTORICAL_DRAW'&&cmd.historicalRound===undefined)return t;
    return {...t,
      pendingHistoricalFinals:t.pendingHistoricalFinals??(t.drawMode==='HISTORICAL_DRAW'&&!!recordedFinalsOption(t)),
      pendingHistoricalPlayoffs:t.pendingHistoricalPlayoffs??(t.drawMode==='HISTORICAL_DRAW'&&!!recordedPlayoffRoutes(t)),
      qualificationZones:t.qualificationZones?.map((z,i)=>{
        const historicalDraws={...z.historicalDraws};
        for(let r=(z.currentRound??1)+1;r<=(z.totalRounds??1);r++){
          if(historicalDraws[r]===undefined&&!(r===2&&z.historicalRound2===false)&&
            (t.drawMode==='HISTORICAL_DRAW'&&roundDrawOptions({...z,currentRound:r-1},t.year,t.type).includes(r)||cmd.zone===i&&cmd.historicalRound===r))historicalDraws[r]=true;
        }
        return {...z,historicalDraws};
      })};
  };
  const actual=configureHistorical(withoutForecast(input));
  const path=input.projectedPath&&configureHistorical(input.projectedPath);
  const liveTarget=!!cmd.id&&phaseMatches(actual).some(m=>m.id===cmd.id&&m.homeId&&m.awayId);
  const activateLive=!cmd.firstUnplayed||!!(path&&liveTarget);
  if(activateLive){
    const result=runFixturesBase(actual,source,settings,{...cmd,forecastReservations:path?forecastReservations(path):undefined,forecastPath:path});
    return {...result,updatedTournament:path?syncForecast(result.updatedTournament,path):result.updatedTournament};
  }
  let result=path
    ?{updatedTournament:actual,updatedNations:source,playedCount:0}
    :runFixturesBase(actual,source,settings,cmd);
  const live=result.updatedTournament;
  let frontier=path??live;
  let count=result.playedCount;
  const initialPhase=frontier.status;
  for(let step=0;step<40;step++){
    if(path||step>0){
      const mode=frontier.status==='QUALIFYING'&&frontier.playoffPhase==='ACTIVE'&&cmd.mode==='all'?'playoffs':cmd.mode;
      const projected=runFixturesBase(frontier,result.updatedNations,settings,{...cmd,mode,forcePrediction:true,
        onProgress:cmd.onProgress?n=>cmd.onProgress!(count+n):undefined});
      count+=projected.playedCount;
      frontier=projected.updatedTournament;
    }
    if(!phaseMatches(frontier).some(m=>m.predetermined))break;
    if(cmd.historicalRound!==undefined&&cmd.zone!==undefined&&(frontier.qualificationZones?.[cmd.zone]?.currentRound??1)>=cmd.historicalRound)break;
    const next=frontier.status==='QUALIFYING'
      ?projectQualificationStep(frontier,result.updatedNations,cmd.history??[],true)
      :projectSecondGroupStep(frontier,result.updatedNations,settings);
    if(next===frontier)break;
    frontier=next;
    if(cmd.historicalRound!==undefined&&cmd.zone!==undefined){
      if((frontier.qualificationZones?.[cmd.zone]?.currentRound??1)>=cmd.historicalRound)break;
    }else if(cmd.id||cmd.mode!=='instant'&&cmd.mode!=='all')break;
    if(cmd.mode==='all'&&initialPhase==='QUALIFYING'&&frontier.status!=='QUALIFYING')break;
    if(cmd.mode==='all'&&initialPhase==='GROUPS'&&phaseKey(frontier)!==phaseKey(live))break;
  }
  return {updatedTournament:frontier===live?live:syncForecast(live,frontier),updatedNations:result.updatedNations,playedCount:count};
}

// Score corrections do not run the fixture generator. Rebuild only ready
// structural draws and keep reports for unchanged fixture identities.
export function rebuildPhaseForecast(live:Tournament,old:Tournament,nations:TimelineState['nations'],settings:SimSettings,history:Tournament[]){
  let frontier=live;
  for(let i=0;i<40;i++){
    const next=frontier.status==='QUALIFYING'?projectQualificationStep(frontier,nations,history,true):projectSecondGroupStep(frontier,nations,settings);
    if(next===frontier)break;
    frontier=attachReservations(next,old);
  }
  if(frontier.status==='GROUPS'){
    frontier=refreshProjectedFinals(frontier,nations,settings);
    if(frontier.knockoutMatches.length)frontier={...frontier,knockoutMatches:mergeProjectedKnockouts(frontier.knockoutMatches,old.knockoutMatches)};
  }else if(frontier.status==='KNOCKOUT')frontier={...frontier,knockoutMatches:mergeProjectedKnockouts(frontier.knockoutMatches,old.knockoutMatches)};
  return syncForecast(live,frontier);
}
