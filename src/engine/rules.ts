import { CompetitionType, Confederation, TiebreakerMode } from '../types';

export type KnockoutDeciderRule =
  | 'REPLAY'
  | 'STANDARD_ET_PENS'
  | 'GOLDEN_GOAL'
  | 'SILVER_GOAL';

export type OlympicEligibilityMode =
  | 'SENIOR_FIFA'
  | 'AMATEUR_ONLY'
  | 'NON_WC_PROS'
  | 'U23_ONLY'
  | 'U23_PLUS_3';

export interface OlympicEligibilityRule {
  mode: OlympicEligibilityMode;
  shortTag: string;
  label: string;
  description: string;
  eloImpactMult: number;
  parityCompression: number;
  easternBlocStateAmateur: boolean;
  maxSeniorStars: number;
}

export const EASTERN_BLOC_STATE_AMATEUR_IDS = new Set([
  'hungary',
  'ussr',
  'yugoslavia',
  'poland',
  'east_germany',
  'czechoslovakia',
  'bulgaria',
  'romania',
  'cuba',
]);

/**
 * Returns authentic Olympic Football player eligibility rules across history:
 * - <= 1928: Senior international squads (FIFA Amateur Championship)
 * - 1936–1980: Strict Amateur Only (Eastern Bloc state-amateurs fielded full senior stars)
 * - 1984–1988: Non-World Cup professionals allowed for UEFA/CONMEBOL; full teams elsewhere
 * - 1992: Strictly Under-23 squads only
 * - 1996+: Under-23 squads + up to 3 over-age wildcard players
 */
export function getOlympicEligibilityRule(year: number): OlympicEligibilityRule {
  if (year <= 1928) {
    return {
      mode: 'SENIOR_FIFA',
      shortTag: 'Senior Squads',
      label: 'Full Senior International Squads (1904–1928)',
      description:
        'Before the World Cup launched in 1930, FIFA organized Olympic football as the senior world championship.',
      eloImpactMult: 1.0,
      parityCompression: 0,
      easternBlocStateAmateur: false,
      maxSeniorStars: 15,
    };
  }
  if (year === 1936) {
    return {
      mode: 'AMATEUR_ONLY',
      shortTag: 'Amateur Only',
      label: 'Amateur Players Only (Berlin 1936)',
      description:
        'IOC amateurism barred full-time Western European & South American professionals prior to the post-WWII state-amateur era.',
      eloImpactMult: 0.40,
      parityCompression: 0.35,
      easternBlocStateAmateur: false,
      maxSeniorStars: 0,
    };
  }
  if (year <= 1980) {
    return {
      mode: 'AMATEUR_ONLY',
      shortTag: 'Amateur Only',
      label: 'Amateur Players Only (1948–1980 · State-Amateur Era)',
      description:
        'IOC amateurism barred Western European & South American pros, giving Eastern Bloc state-amateurs (Hungary, USSR, Yugoslavia, Poland, East Germany) a historic edge.',
      eloImpactMult: 0.35,
      parityCompression: 0.42,
      easternBlocStateAmateur: true,
      maxSeniorStars: 0,
    };
  }
  if (year <= 1988) {
    return {
      mode: 'NON_WC_PROS',
      shortTag: 'Non-WC Pros',
      label: 'No Prior World Cup Players (1984–1988)',
      description:
        'IOC opened the Games to professionals for UEFA & CONMEBOL only if they had not played in a FIFA World Cup finals.',
      eloImpactMult: 0.45,
      parityCompression: 0.28,
      easternBlocStateAmateur: false,
      maxSeniorStars: 4,
    };
  }
  if (year === 1992) {
    return {
      mode: 'U23_ONLY',
      shortTag: 'U-23 Only',
      label: 'Under-23 Squads Only (Barcelona 1992)',
      description:
        'Starting in 1992, Olympic men\'s football switched exclusively to Under-23 age-restricted youth squads with no over-age exceptions.',
      eloImpactMult: 0.30,
      parityCompression: 0.40,
      easternBlocStateAmateur: false,
      maxSeniorStars: 0,
    };
  }
  return {
    mode: 'U23_PLUS_3',
    shortTag: 'U-23 + 3 OA',
    label: 'Under-23 + 3 Over-Age Wildcards (1996–Present)',
    description:
      'Atlanta 1996 introduced up to three over-age wildcard players alongside Under-23 youth squads (reduced senior Elo weight & flatter youth parity).',
    eloImpactMult: 0.30,
    parityCompression: 0.38,
    easternBlocStateAmateur: false,
    maxSeniorStars: 3,
  };
}

export interface EraCompetitionRules {
  pointsPerWin: 2 | 3;
  tiebreaker: TiebreakerMode;
  awayGoalsRule: boolean;
  knockoutDecider: KnockoutDeciderRule;
  olympicRule?: OlympicEligibilityRule;
  summaryLabel: string;
}

/**
 * Returns authentic historical competition rules by tournament type, year, and confederation:
 * - Points per win: 2 pts/win historically -> 3 pts/win at the exact competition switchover
 *   (1994 WC, 1995 Copa America & Confed Cup, 1996 Euros/AFCON/Asian Cup/Gold Cup/Olympics/OFC; British Home always 2)
 * - Group tiebreaker: Goal Average (GF/GA) before 1970 -> Goal Difference (1970+ WC onwards)
 * - Away Goals Rule: 1965–2021 globally in two-legged ties (abolished 2022+; CAF/AFCON qualifiers retained)
 * - Knockout Extra-Time decider:
 *   - Replays (<= 1970, before IFAB approved penalty shootouts in June 1970)
 *   - Golden Goal strictly for the real-life sudden-death editions (WC 1998/2002, Euros 1996/2000, Confed 1997–2003, Gold Cup 2000–2003, Olympics 1996/2000, Asian Cup 2000)
 *   - Silver Goal (Euro 2004 only)
 *   - Standard ET + Pens otherwise (AFCON & Copa America never used Golden/Silver Goal)
 */
export function getEraCompetitionRules(
  type: CompetitionType = 'WORLD_CUP',
  year = 2026,
  confederation?: Confederation
): EraCompetitionRules {
  let pointsPerWin: 2 | 3 = 3;
  if (type === 'BRITISH_HOME') {
    pointsPerWin = 2;
  } else if (type === 'WORLD_CUP') {
    pointsPerWin = year <= 1990 ? 2 : 3; // Switched at USA 1994
  } else if (type === 'EUROS') {
    pointsPerWin = year <= 1992 ? 2 : 3; // Switched at England 1996
  } else if (type === 'AFCON') {
    pointsPerWin = year <= 1994 ? 2 : 3; // Switched at South Africa 1996 (Tunisia 1994 was 2 pts)
  } else if (type === 'COPA_AMERICA' || type === 'CONFED_CUP') {
    pointsPerWin = year <= 1993 ? 2 : 3; // Switched in 1995 (Uruguay Copa / King Fahd Cup)
  } else {
    pointsPerWin = year <= 1993 ? 2 : 3; // Asian Cup, Gold Cup, OFC, Olympics, regional cups 1996+
  }

  const tiebreaker: TiebreakerMode =
    year <= 1969 ? 'GOAL_AVERAGE' : 'GOAL_DIFFERENCE';

  const awayGoalsRule =
    type === 'CONCACAF_NATIONS_LEAGUE' || (type === 'AFCON' || confederation === 'CAF'
      ? year >= 1965
      : type !== 'NATIONS_LEAGUE' && year >= 1965 && year <= 2021);

  let knockoutDecider: KnockoutDeciderRule = 'STANDARD_ET_PENS';
  if (year <= 1970) {
    knockoutDecider = 'REPLAY';
  } else if (type === 'EUROS' && year === 2004) {
    knockoutDecider = 'SILVER_GOAL';
  } else if (
    (type === 'WORLD_CUP' && (year === 1998 || year === 2002)) ||
    (type === 'EUROS' && (year === 1996 || year === 2000)) ||
    (type === 'CONFED_CUP' && year >= 1997 && year <= 2003) ||
    (type === 'GOLD_CUP' && year >= 2000 && year <= 2003) ||
    (type === 'OLYMPICS' && (year === 1996 || year === 2000)) ||
    (type === 'ASIAN_CUP' && year === 2000)
  ) {
    knockoutDecider = 'GOLDEN_GOAL';
  }

  const olympicRule = type === 'OLYMPICS' ? getOlympicEligibilityRule(year) : undefined;
  const ptsTag = `${pointsPerWin} pts/win`;
  const tbTag = (type==='EUROS' && year>=1996 || type==='WORLD_CUP' && year>=2026) ? 'Finals H2H' : tiebreaker === 'GOAL_AVERAGE' ? 'Goal Avg' : 'Goal Diff';
  const decTag =
    knockoutDecider === 'REPLAY'
      ? 'Replay'
      : knockoutDecider === 'GOLDEN_GOAL'
        ? 'Golden Goal'
        : knockoutDecider === 'SILVER_GOAL'
          ? 'Silver Goal'
          : 'ET + Pens';
  const agTag = awayGoalsRule ? 'Away Goals' : 'No Away Goals';
  const olyTag = olympicRule ? ` · ${olympicRule.shortTag}` : '';

  return {
    pointsPerWin,
    tiebreaker,
    awayGoalsRule,
    knockoutDecider,
    olympicRule,
    summaryLabel: `${ptsTag} · ${tbTag} · ${decTag} · ${agTag}${olyTag}`,
  };
}

/**
 * Returns an explicit era-accurate description of the two-legged knockout tiebreaker chain.
 */
export function describeTwoLegTiebreakers(
  type: CompetitionType = 'WORLD_CUP',
  year = 2026,
  confederation?: Confederation
): string {
  const rules = getEraCompetitionRules(type, year, confederation);
  if (rules.knockoutDecider === 'REPLAY') {
    return rules.awayGoalsRule
      ? 'Aggregate -> Away Goals (a) -> Extra Time -> Neutral Replay (Pre-Penalties Era)'
      : 'Aggregate -> Extra Time -> Neutral Replay (No Away Goals, No Penalties)';
  }
  const etStage =
    rules.knockoutDecider === 'GOLDEN_GOAL'
      ? 'Golden Goal (gg)'
      : rules.knockoutDecider === 'SILVER_GOAL'
        ? 'Silver Goal (sg)'
        : 'Extra Time';
  if (rules.awayGoalsRule) {
    return `Aggregate -> Away Goals (a) -> ${etStage} -> Penalties (p)`;
  }
  return year >= 2022
    ? `Aggregate -> ${etStage} -> Penalties (p) (Away Goals Abolished)`
    : `Aggregate -> ${etStage} -> Penalties (p)`;
}

export interface DisciplinaryRuleProfile {
  cardsExist: boolean;
  yellowThresholdForBan: number | null;
  amnestyStage: 'NONE' | 'AFTER_GROUPS' | 'AFTER_QF';
  wipeSingleYellowsEnteringFinals: boolean;
  violentConductTwoMatchProb: number;
  summaryLabel: string;
}

/**
 * Era- & region-accurate yellow/red card suspension rules:
 * - Pre-1970: No yellow/red cards (verbal cautions & expulsions only)
 * - 1970–1973: Cards introduced, direct red = ban, no 2-yellow accumulation yet
 * - 1974+: Yellow accumulation triggers 1-match ban (3 yellows in UEFA 2012–2019 quals; 2 yellows otherwise)
 * - Single-yellow amnesty: none <= 1985; after Group Stage (1986–2007/2009); after QF (Euro 2008+, WC 2010+, Copa 2019+)
 */
export function getEraDisciplinaryRules(
  type: CompetitionType = 'WORLD_CUP',
  year = 2026,
  confederation?: Confederation,
  isQualifying = false
): DisciplinaryRuleProfile {
  if (year < 1970) {
    return {
      cardsExist: false,
      yellowThresholdForBan: null,
      amnestyStage: 'NONE',
      wipeSingleYellowsEnteringFinals: true,
      violentConductTwoMatchProb: year >= 1930 ? 0.18 : 0,
      summaryLabel: 'Pre-1970 Era: Verbal Cautions & Expulsions Only (No Yellow Cards)',
    };
  }
  if (year < 1974) {
    return {
      cardsExist: true,
      yellowThresholdForBan: null,
      amnestyStage: 'NONE',
      wipeSingleYellowsEnteringFinals: true,
      violentConductTwoMatchProb: 0.2,
      summaryLabel: '1970 Card Intro: Direct Red = Ban (No Yellow Accumulation)',
    };
  }

  if (isQualifying) {
    const threshold =
      confederation === 'UEFA' && year >= 2012 && year <= 2019 ? 3 : 2;
    return {
      cardsExist: true,
      yellowThresholdForBan: threshold,
      amnestyStage: 'NONE',
      wipeSingleYellowsEnteringFinals: true,
      violentConductTwoMatchProb: 0.22,
      summaryLabel:
        threshold === 3
          ? 'UEFA Qualifying: 3 Yellows = 1-Match Ban · Red = 1–2 Match Ban'
          : 'Qualifying: 2 Yellows = 1-Match Ban · Red = 1–2 Match Ban',
    };
  }

  let amnestyStage: 'NONE' | 'AFTER_GROUPS' | 'AFTER_QF' = 'AFTER_GROUPS';
  if (year <= 1985) {
    amnestyStage = 'NONE';
  } else if (
    (type === 'EUROS' && year >= 2008) ||
    (type === 'WORLD_CUP' && year >= 2010) ||
    (type === 'COPA_AMERICA' && year >= 2019) ||
    (type !== 'WORLD_CUP' && type !== 'EUROS' && type !== 'COPA_AMERICA' && year >= 2010)
  ) {
    amnestyStage = 'AFTER_QF';
  }

  const amnestyText =
    amnestyStage === 'NONE'
      ? 'No Knockout Card Wipe'
      : amnestyStage === 'AFTER_QF'
        ? 'Single Yellows Wiped After QF'
        : 'Single Yellows Wiped After Groups';

  return {
    cardsExist: true,
    yellowThresholdForBan: 2,
    amnestyStage,
    wipeSingleYellowsEnteringFinals: true,
    violentConductTwoMatchProb: 0.22,
    summaryLabel: `2 Yellows = 1-Match Ban · ${amnestyText}`,
  };
}
