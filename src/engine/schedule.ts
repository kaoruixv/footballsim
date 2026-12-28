import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import { wartimeCancellation } from './wartime';
import {
  CompetitionType,
  Confederation,
  CustomTournamentTemplate,
  ScheduledCalendarActivity,
  SimSettings,
  TournamentSize,
  WcExpansionMilestone,
  WorldCupSizeMode,
} from '../types';

const COPA_YEARS = new Set([
  1916, 1917, 1919, 1920, 1921, 1922, 1923, 1924, 1925, 1926, 1927, 1929, 1935, 1937, 1939,
  1941, 1942, 1945, 1946, 1947, 1949, 1953, 1955, 1956, 1957, 1959, 1963, 1967, 1975, 1979,
  1983, 1987, 1989, 1991, 1993, 1995, 1997, 1999, 2001, 2004, 2007, 2011, 2015, 2016, 2019,
  2021, 2024,
]);

const AFCON_EARLY = new Set([1957, 1959, 1962, 1963, 1965]);

const GOLD_CUP_EARLY = new Set([
  1963, 1965, 1967, 1969, 1971, 1973, 1977, 1981, 1985, 1989, 1991, 1993, 1996, 1998, 2000, 2002,
]);

const OFC_EARLY = new Set([1973, 1980, 1996, 1998, 2000, 2002, 2004]);

const CONFED_YEARS = new Set([1992, 1995, 1997, 1999, 2001, 2003, 2005, 2009, 2013, 2017]);

const ARAB_EARLY = new Set([1963, 1964, 1966, 1985, 1988, 1992, 1998, 2002, 2012]);

const EAFF_EARLY = new Set([2003, 2005, 2008, 2010, 2013, 2015, 2017, 2019, 2022, 2025]);

const AFF_EARLY = new Set([1996, 1998, 2000, 2002, 2004, 2007, 2008, 2010, 2012, 2014, 2016, 2018, 2020, 2022, 2024]);

const GULF_EARLY = new Set([
  1970, 1972, 1974, 1976, 1979, 1982, 1984, 1986, 1988, 1990, 1992, 1994, 1996, 1998,
  2002, 2003, 2004, 2007, 2009, 2010, 2013, 2014, 2017, 2019, 2023, 2024,
]);

const CECAFA_EARLY = new Set([
  1973, 1975, 1977, 1979, 1981, 1983, 1985, 1987, 1989, 1991, 1994, 1995, 1999,
  2001, 2003, 2005, 2007, 2009, 2011, 2013, 2015, 2017, 2019, 2021, 2025,
]);

const ALL_COMPETITIONS: CompetitionType[] = [
  'WORLD_CUP',
  'EUROS',
  'COPA_AMERICA',
  'AFCON',
  'ASIAN_CUP',
  'GOLD_CUP',
  'OFC_CUP',
  'OLYMPICS',
  'NATIONS_LEAGUE',
  'CONCACAF_NATIONS_LEAGUE',
  'CONFED_CUP',
  'FINALISSIMA',
  'BRITISH_HOME',
  'ARAB_CUP',
  'EAFF_CUP',
  'BALTIC_CUP',
  'AFF_CUP',
  'GULF_CUP',
  'COSAFA_CUP',
  'CECAFA_CUP',
];

export function worldCup1930Mode(state: Pick<import('../types').TimelineState,'settings'|'startYear'|'scenarioId'>) {
  const mode = state.settings.worldCup1930Mode;
  if (mode) return mode === 'SEEDED_POTS' ? 'INVITATIONS' : mode;
  return (state.scenarioId === 'classic_1930' || (state.startYear ?? 1930) < 1930)
    ? 'INVITATIONS' : 'HISTORICAL_DRAW';
}

export function fieldSize(mode:import('../types').DrawMode): number | undefined {
  if (!mode.startsWith('FIELD_')) return undefined;
  const count = Number(mode.slice(6).split('/')[0]);
  return Number.isInteger(count) && count >= 2 && count <= 128 ? count : undefined;
}

export function editionMode(state: Pick<import('../types').TimelineState,'settings'|'startYear'|'scenarioId'>, year: number): import('../types').DrawMode {
  if (year === 1942 || year === 1946) return 'TIMELINE';
  if (year === 1930) return worldCup1930Mode(state);
  return state.settings.editionRules?.[year] ?? (worldCup1930Mode(state) === 'INVITATIONS' ? 'TIMELINE' : 'HISTORICAL_DRAW');
}

import {cancellation,ecuador59} from './editionCalendar';

export function isCompetitionScheduledInYear(
  type: CompetitionType,
  year: number,
  scenarioId?: string,
  disableNationsLeague = false,
  startYear?: number,
  disableWw2 = false,
  disableWw1 = false,
  enableConcacafNationsLeague = false
): boolean {
  if(cancellation(type,year)) return false;
  if(type==='BALTIC_CUP'&&(year===1994||year===1996)) return true;
  if (type === 'WORLD_CUP' && year === 1918 && !disableWw1) return false;
  if (wartimeCancellation(type, year, disableWw2)) return false;
  if (type === 'NATIONS_LEAGUE' && disableNationsLeague) return false;
  switch (type) {
    case 'WORLD_CUP':
      return (
        (year >= 1930 && year % 4 === 2) ||
        (((scenarioId === 'early_1910' || scenarioId === 'birth_1904') ||
          (startYear !== undefined && startYear < 1930)) &&
          year >= 1906 &&
          year % 4 === 2)
      );
    case 'EUROS':
      return year >= 1960 && year % 4 === 0;
    case 'OLYMPICS':
      return year >= 1904 && year % 4 === 0 && year !== 1932;
    case 'COPA_AMERICA':
      return COPA_YEARS.has(year) || (year >= 2024 && year % 4 === 0);
    case 'AFCON':
      return (
        AFCON_EARLY.has(year) ||
        (year >= 1968 && year <= 2012 && year % 2 === 0) ||
        (year >= 2013 && year % 2 === 1)
      );
    case 'ASIAN_CUP':
      return (year >= 1956 && year <= 2004 && year % 4 === 0) || (year >= 2007 && year % 4 === 3);
    case 'GOLD_CUP':
      return GOLD_CUP_EARLY.has(year) || (year >= 2003 && year % 2 === 1);
    case 'OFC_CUP':
      return OFC_EARLY.has(year) || (year >= 2008 && year % 4 === 0);
    case 'CONCACAF_NATIONS_LEAGUE':
      return enableConcacafNationsLeague && year >= 2027 && year % 2 === 1;
    case 'NATIONS_LEAGUE':
      return year >= 2019 && year % 2 === 1;
    case 'CONFED_CUP':
      return CONFED_YEARS.has(year);
    case 'FINALISSIMA':
      return year === 1985 || year === 1993 || (year >= 2022 && year % 4 === 2);
    case 'BRITISH_HOME':
      return (
        year >= 1904 &&
        year <= 1984 &&
        !(year >= 1915 && year <= 1919)
      );
    case 'ARAB_CUP':
      return ARAB_EARLY.has(year) || (year >= 2021 && year % 4 === 1);
    case 'EAFF_CUP':
      return EAFF_EARLY.has(year) || (year >= 2027 && year % 2 === 1);
    case 'BALTIC_CUP':
      return (
        (year >= 1928 && year <= 1938 && year !== 1934) ||
        year === 1991 ||
        year === 1993 ||
        year === 1995 ||
        (year >= 1998 && year % 2 === 0)
      );
    case 'AFF_CUP':
      return AFF_EARLY.has(year) || (year >= 2026 && year % 2 === 0);
    case 'GULF_CUP':
      return GULF_EARLY.has(year) || (year >= 2026 && year % 2 === 0);
    case 'COSAFA_CUP':
      return (year >= 1997 && year % 2 === 1) || year === 1998 || year === 2000 || year === 2002 || year === 2004 || year === 2006 || year === 2008 || year === 2016 || year === 2018 || year === 2022 || year === 2024;
    case 'CECAFA_CUP':
      return CECAFA_EARLY.has(year) || (year >= 2027 && year % 2 === 1);
    case 'CUSTOM':
      return false;
  }
}

export function getNextCompetitionYear(
  type: CompetitionType,
  fromYear: number,
  scenarioId?: string,
  startYear?: number,
  disableWw2 = false,
  disableWw1 = false
): number | null {
  // All recurring competitions have begun by 2035 and recur within twelve seasons.
  const end = Math.min(MAX_TIMELINE_YEAR, Math.max(2035, fromYear + 12));
  for (let y = fromYear + 1; y <= end; y++) {
    if (isCompetitionScheduledInYear(type, y, scenarioId, false, startYear, disableWw2, disableWw1)) return y;
  }
  return null;
}

export function getScheduledCompetitionsForYear(
  year: number,
  scenarioId?: string,
  disableNationsLeague = false,
  startYear?: number,
  disableWw2 = false,
  disableWw1 = false
): CompetitionType[] {
  return ALL_COMPETITIONS.filter((c) =>
    isCompetitionScheduledInYear(c, year, scenarioId, disableNationsLeague, startYear, disableWw2, disableWw1)
  );
}

export function getCompetitionCalendarWindow(
  type: CompetitionType,
  finalsYear: number
): {
  finalsYear: number;
  qualStartYear: number;
  qualEndYear: number;
  leaguePhaseYear?: number;
  label: string;
} {
  switch (type) {
    case 'WORLD_CUP':
      if (finalsYear <= 1930) {
        return { finalsYear, qualStartYear: finalsYear, qualEndYear: finalsYear, label: 'Invitation only' };
      }
      if (finalsYear <= 1938) {
        return {
          finalsYear,
          qualStartYear: finalsYear - 1,
          qualEndYear: finalsYear,
          label: `Qualifiers (${finalsYear - 1}–${finalsYear})`,
        };
      }
      if (finalsYear <= 1994) {
        return {
          finalsYear,
          qualStartYear: finalsYear - 2,
          qualEndYear: finalsYear - 1,
          label: `Qualifiers (${finalsYear - 2}–${finalsYear - 1})`,
        };
      }
      return {
        finalsYear,
        qualStartYear: finalsYear - 3,
        qualEndYear: finalsYear,
        label: `Qualifiers (${finalsYear - 3}–${finalsYear})`,
      };
    case 'EUROS':
      if (finalsYear <= 1992) {
        return {
          finalsYear,
          qualStartYear: finalsYear - 2,
          qualEndYear: finalsYear - 1,
          label: `Qualifiers (${finalsYear - 2}–${finalsYear - 1})`,
        };
      }
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear,
        label: `Qualifiers (${finalsYear - 1}–${finalsYear})`,
      };
    case 'AFCON':
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear - 1,
        label: `Qualifiers (Late ${finalsYear - 1})`,
      };
    case 'ASIAN_CUP':
      if (finalsYear >= 2019) {
        return {
          finalsYear,
          qualStartYear: finalsYear - 4,
          qualEndYear: finalsYear - 1,
          label: `Qualifiers (${finalsYear - 4}–${finalsYear - 1})`,
        };
      }
      return {
        finalsYear,
        qualStartYear: finalsYear - 2,
        qualEndYear: finalsYear - 1,
        label: `Qualifiers (${finalsYear - 2}–${finalsYear - 1})`,
      };
    case 'GOLD_CUP':
    case 'OFC_CUP':
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear,
        label: `Qualifiers (${finalsYear - 1}–${finalsYear})`,
      };
    case 'OLYMPICS':
      if (finalsYear <= 1952) {
        return {
          finalsYear,
          qualStartYear: finalsYear,
          qualEndYear: finalsYear,
          label: `Finals (${finalsYear})`,
        };
      }
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear,
        label: `Qualifiers (${finalsYear - 1}–${finalsYear})`,
      };
    case 'CONCACAF_NATIONS_LEAGUE':
    case 'NATIONS_LEAGUE':
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear - 1,
        leaguePhaseYear: finalsYear - 1,
        label: `League Phase (Autumn ${finalsYear - 1}) · Finals (${finalsYear})`,
      };
    case 'EAFF_CUP':
      return {
        finalsYear,
        qualStartYear: finalsYear - 1,
        qualEndYear: finalsYear - 1,
        label: `Qualifiers (${finalsYear - 1})`,
      };
    default:
      return {
        finalsYear,
        qualStartYear: finalsYear,
        qualEndYear: finalsYear,
        label: `Finals (${finalsYear})`,
      };
  }
}

export function getQualificationMatchYear(
  type: CompetitionType,
  finalsYear: number,
  confederation: Confederation | undefined,
  round: number,
  totalRounds: number,
  matchday: number,
  maxMatchday: number
): number {
  const safeMax = Math.max(1, maxMatchday);
  const ratio = Math.max(1, matchday) / safeMax;

  switch (type) {
    case 'WORLD_CUP': {
      if (finalsYear === 1934) return 1934;
      if (finalsYear <= 1930) {
        return totalRounds > 1 && round === totalRounds ? finalsYear : finalsYear - 1;
      }
      if (finalsYear <= 1938) {
        return totalRounds > 1 && round === totalRounds ? finalsYear : finalsYear - 1;
      }
      if (finalsYear <= 1994) {
        return totalRounds <= 1 ? finalsYear - 1 : round < totalRounds ? finalsYear - 2 : finalsYear - 1;
      }
      // Modern 1998+ cycle (F-3 to F)
      switch (confederation) {
        case 'CONMEBOL':
          if (ratio <= 0.34) return finalsYear - 3;
          if (ratio <= 0.67) return finalsYear - 2;
          return finalsYear - 1;
        case 'UEFA':
          return round >= 2 ? finalsYear : finalsYear - 1;
        case 'AFC':
          if (round === 1) return finalsYear - 3;
          if (round === 2) return ratio <= 0.35 ? finalsYear - 3 : finalsYear - 2;
          if (round === 3) return ratio <= 0.6 ? finalsYear - 2 : finalsYear - 1;
          return finalsYear - 1;
        case 'CAF':
          if (round === 1 && safeMax >= 8) {
            if (matchday <= 2) return finalsYear - 3;
            if (matchday <= 4) return finalsYear - 2;
            return finalsYear - 1;
          }
          if (round === 1) return finalsYear - 2;
          return finalsYear - 1;
        case 'CONCACAF':
          if (round === 1) return finalsYear - 2;
          if (round === 2) return ratio <= 0.5 ? finalsYear - 2 : finalsYear - 1;
          return finalsYear - 1;
        case 'OFC':
          return round <= 3 ? finalsYear - 2 : finalsYear - 1;
        default:
          return finalsYear - 1;
      }
    }
    case 'EUROS':
      if (finalsYear >= 1996) return round >= 2 ? finalsYear : finalsYear - 1;
      return totalRounds > 1 && round < totalRounds ? finalsYear - 2 : finalsYear - 1;
    case 'AFCON':
      return finalsYear - 1;
    case 'ASIAN_CUP':
      if (finalsYear >= 2019) {
        if (totalRounds >= 3) {
          if (round === 1) return finalsYear - 4;
          if (round === 2) return ratio <= 0.5 ? finalsYear - 3 : finalsYear - 2;
          return ratio <= 0.5 ? finalsYear - 2 : finalsYear - 1;
        }
        if (totalRounds === 2) {
          if (round === 1) return ratio <= 0.5 ? finalsYear - 3 : finalsYear - 2;
          return ratio <= 0.5 ? finalsYear - 2 : finalsYear - 1;
        }
        return finalsYear - 1;
      }
      return totalRounds > 1 && round < totalRounds ? finalsYear - 2 : finalsYear - 1;
    case 'GOLD_CUP':
    case 'OFC_CUP':
      return totalRounds >= 2 && round === totalRounds ? finalsYear : finalsYear - 1;
    case 'OLYMPICS':
      if (finalsYear <= 1952) return finalsYear;
      return totalRounds >= 2 && round === totalRounds ? finalsYear : finalsYear - 1;
    case 'EAFF_CUP':
    case 'CONCACAF_NATIONS_LEAGUE':
    case 'NATIONS_LEAGUE':
      return finalsYear - 1;
    case 'CUSTOM':
      return finalsYear - 1;
    default:
      return finalsYear;
  }
}

const UPCOMING_QUAL_TYPES = new Set<CompetitionType>([
  'WORLD_CUP',
  'EUROS',
  'AFCON',
  'ASIAN_CUP',
  'GOLD_CUP',
  'OFC_CUP',
  'OLYMPICS',
  'EAFF_CUP',
]);

export function isCompetitionEnabledInSettings(
  type: CompetitionType,
  settings?: Partial<SimSettings>
): boolean {
  if (type === 'CONCACAF_NATIONS_LEAGUE' && !settings?.enableConcacafNationsLeague) return false;
  if (type === 'NATIONS_LEAGUE' && settings?.disableNationsLeague) return false;
  if (settings?.disabledCompetitions?.includes(type)) return false;
  return true;
}

export function getScheduledActivitiesForYear(
  year: number,
  scenarioId?: string,
  disableNationsLeague = false,
  opts?: {
    startYear?: number;
    disabledCompetitions?: CompetitionType[];
    disableWw2?: boolean;
    disableWw1?: boolean;
    customTemplates?: CustomTournamentTemplate[];
    enableConcacafNationsLeague?: boolean;
  }
): ScheduledCalendarActivity[] {
  const disabledSet = new Set(opts?.disabledCompetitions ?? []);
  const out: ScheduledCalendarActivity[] = [];
  for (const comp of ALL_COMPETITIONS) {
    if (disabledSet.has(comp) || comp==='CONCACAF_NATIONS_LEAGUE'&&!opts?.enableConcacafNationsLeague) continue;
    if (isCompetitionScheduledInYear(comp, year, scenarioId, disableNationsLeague, opts?.startYear, opts?.disableWw2, opts?.disableWw1, opts?.enableConcacafNationsLeague)) {
      out.push({
        type: comp,
        finalsYear: year,
        phase: 'FINALS',
        windowLabel: `Finals (${year})`,
        spanLabel: String(year),
      });
    }
  }

  if(year===1959&&!disabledSet.has('COPA_AMERICA')){
    out.push({type:'COPA_AMERICA',phase:'FINALS',finalsYear:year,editionId:ecuador59,spanLabel:'1959',windowLabel:'December · Ecuador'});
  }
  const seenUpcoming = new Set<CompetitionType>();
  for (let futureY = year + 1; futureY <= year + 4; futureY++) {
    for (const comp of ALL_COMPETITIONS) {
      if (disabledSet.has(comp) || comp==='CONCACAF_NATIONS_LEAGUE'&&!opts?.enableConcacafNationsLeague) continue;
      if (seenUpcoming.has(comp)) continue;
      if (!isCompetitionScheduledInYear(comp, futureY, scenarioId, disableNationsLeague, opts?.startYear, opts?.disableWw2, opts?.disableWw1, opts?.enableConcacafNationsLeague)) continue;
      if (comp === 'WORLD_CUP' && futureY <= 1930) continue;
      if (comp === 'OLYMPICS' && futureY <= 1952) continue;
      const win = getCompetitionCalendarWindow(comp, futureY);
      if (comp === 'NATIONS_LEAGUE' || comp==='CONCACAF_NATIONS_LEAGUE') {
        if (win.leaguePhaseYear === year) {
          seenUpcoming.add(comp);
          out.push({
            type: comp,
            finalsYear: futureY,
            phase: 'LEAGUE_PHASE',
            windowLabel: `League Phase (Autumn ${year})`,
            spanLabel: `${year}–${String(futureY).slice(-2)}`,
          });
        }
      } else if (UPCOMING_QUAL_TYPES.has(comp) && year >= win.qualStartYear && year <= win.qualEndYear) {
        seenUpcoming.add(comp);
        const wLabel =
          comp === 'AFCON'
            ? `Qualifiers (Late ${year})`
            : win.qualStartYear === win.qualEndYear
              ? `Qualifiers (${win.qualStartYear})`
              : `Qualifiers (${win.qualStartYear}–${String(win.qualEndYear).slice(-2)})`;
        out.push({
          type: comp,
          finalsYear: futureY,
          phase: 'QUALIFYING',
          windowLabel: wLabel,
          spanLabel: `${futureY}`,
        });
      }
    }
  }

  for (const tpl of opts?.customTemplates ?? []) {
    if (!tpl.enabled) continue;
    const isFinalsYear =
      tpl.cycleYears === null
        ? year === tpl.firstYear
        : year >= tpl.firstYear && (year - tpl.firstYear) % tpl.cycleYears === 0;
    if (isFinalsYear) {
      out.push({
        type: 'CUSTOM',
        finalsYear: year,
        phase: 'FINALS',
        windowLabel: `Finals (${year})`,
        spanLabel: String(year),
        customTemplateId: tpl.id,
        customName: tpl.name,
      });
    } else if (tpl.hasQualifications) {
      const nextFinals = year + 1;
      const nextIsFinals =
        tpl.cycleYears === null
          ? nextFinals === tpl.firstYear
          : nextFinals >= tpl.firstYear && (nextFinals - tpl.firstYear) % tpl.cycleYears === 0;
      if (nextIsFinals) {
        out.push({
          type: 'CUSTOM',
          finalsYear: nextFinals,
          phase: 'QUALIFYING',
          windowLabel: `Qualifiers (${year})`,
          spanLabel: String(nextFinals),
          customTemplateId: tpl.id,
          customName: tpl.name,
        });
      }
    }
  }

  return out;
}

const VALID_SIZES_DESC: TournamentSize[] = [128, 96, 64, 48, 32, 24, 16, 12, 8, 4];

export const DEFAULT_CUSTOM_WC_EXPANSION: WcExpansionMilestone[] = [
  { fromYear: 1904, size: 8 },
  { fromYear: 1922, size: 16 },
  { fromYear: 1982, size: 24 },
  { fromYear: 1998, size: 32 },
  { fromYear: 2026, size: 48 },
  { fromYear: 2034, size: 64 },
];

export function invitationLimit(year: number): 8 | 12 | 16 {
  if (year === 1930) return 16;
  return [1906,1914].includes(year) ? 8 : 12;
}

export function resolveWorldCupSizeForYear(
  year: number,
  eligibleCount: number,
  settings?: Partial<SimSettings>
): TournamentSize {
  if (year < 1930) return clampTournamentSize(invitationLimit(year), eligibleCount);
  const mode: WorldCupSizeMode =
    settings?.worldCupSizeMode ??
    (settings?.useHistoricalSize === false ? 'FIXED' : 'HISTORICAL_ERA');

  if (mode === 'FIXED') {
    return clampTournamentSize(settings?.worldCupSize ?? 32, eligibleCount);
  }
  if (mode === 'DYNAMIC_MEMBERSHIP') {
    const raw: TournamentSize =
      eligibleCount < 20
        ? 8
        : eligibleCount < 35
          ? 12
          : eligibleCount < 65
            ? 16
            : eligibleCount < 110
              ? 24
              : eligibleCount < 170
                ? 32
                : eligibleCount < 205
                  ? 48
                  : 64;
    return clampTournamentSize(raw, eligibleCount);
  }
  if (mode === 'CUSTOM_TIMELINE') {
    const milestones = [...(
      settings?.customWcExpansion?.length
        ? settings.customWcExpansion
        : DEFAULT_CUSTOM_WC_EXPANSION
    )].sort((a, b) => a.fromYear - b.fromYear);
    let chosen: TournamentSize = milestones[0]?.size ?? 16;
    for (const m of milestones) {
      if (m.fromYear <= year) chosen = m.size;
    }
    return clampTournamentSize(chosen, eligibleCount);
  }
  // HISTORICAL_ERA
  const raw: TournamentSize =
    year <= 1978
        ? 16
        : year <= 1994
          ? 24
          : year <= 2022
            ? 32
            : year >= 2030 && settings?.enable64TeamWorldCup2030
              ? 64
              : 48;
  return clampTournamentSize(raw, eligibleCount);
}

export function clampTournamentSize(
  desired: number,
  eligibleCount: number
): TournamentSize {
  const maxAllowed = Math.max(4, eligibleCount);
  const clamped = Math.min(desired, maxAllowed);
  for (const sz of VALID_SIZES_DESC) {
    if (sz <= clamped && sz <= maxAllowed) return sz;
  }
  return 4;
}

export function getHistoricalTournamentSize(
  type: CompetitionType,
  year: number,
  eligibleCount: number
): TournamentSize {
  let raw: TournamentSize = 16;
  switch (type) {
    case 'WORLD_CUP':
      raw = year < 1930 ? invitationLimit(year) : year <= 1978 ? 16 : year <= 1994 ? 24 : year <= 2022 ? 32 : 48;
      break;
    case 'EUROS':
      raw = year <= 1976 ? 4 : year <= 1992 ? 8 : year <= 2012 ? 16 : 24;
      break;
    case 'AFCON':
      raw =
        year <= 1962
          ? 4
          : year <= 1990
            ? 8
            : year <= 1994
              ? 12
              : year <= 2017
                ? 16
                : 24;
      break;
    case 'ASIAN_CUP':
      raw =
        year <= 1968
          ? 4
          : year <= 1992
            ? 8
            : year <= 2000
              ? 12
              : year <= 2015
                ? 16
                : 24;
      break;
    case 'GOLD_CUP':
      raw = year <= 1998 ? 8 : year <= 2017 ? 12 : 16;
      break;
    case 'COPA_AMERICA':
      raw = year <= 1967 ? 8 : year === 2016 || year >= 2024 ? 16 : 12;
      break;
    case 'OFC_CUP':
      raw = year <= 1996 ? 4 : 8;
      break;
    case 'OLYMPICS':
      raw = year <= 1908 ? 8 : 16;
      break;
    case 'CONFED_CUP':
      raw = year <= 1995 ? 4 : 8;
      break;
    case 'ARAB_CUP':
      raw = year <= 1966 ? 8 : year <= 2012 ? 12 : 16;
      break;
    case 'EAFF_CUP':
    case 'BALTIC_CUP':
      raw = 4;
      break;
    case 'AFF_CUP':
      raw = 8;
      break;
    case 'GULF_CUP':
      raw = year <= 1972 ? 4 : 8;
      break;
    case 'COSAFA_CUP':
      raw = year <= 2006 ? 8 : 12;
      break;
    case 'CECAFA_CUP':
      raw = year <= 1995 ? 8 : 12;
      break;
    case 'CONCACAF_NATIONS_LEAGUE':
      raw = 48;
      break;
    case 'NATIONS_LEAGUE':
      raw = 16;
      break;
    case 'BRITISH_HOME':
    case 'FINALISSIMA':
      raw = 4;
      break;
  }
  return clampTournamentSize(raw, eligibleCount);
}
