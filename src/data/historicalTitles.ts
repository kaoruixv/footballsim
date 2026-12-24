import { CompetitionType, Nation, Tournament } from '../types';
import {
  getHistoricalFinalsAppearanceEntriesBeforeYear,
  getHistoricalFinalsAppearancesBeforeYear,
  getNationLineageIds,
  matchesHistoricalPredecessor,
} from './historicalDraws';
import { HISTORICAL_HOSTS } from './historicalHosts';
import { EPOCH_YEARS, HISTORICAL_ERA_ANCHORS } from './historicalStrengths';
import { emptyTitles } from './nations';

type WinRecord = [number, string];

const WORLD_CUP_WINNERS: WinRecord[] = [
  [1930, 'uruguay'],
  [1934, 'italy'],
  [1938, 'italy'],
  [1950, 'uruguay'],
  [1954, 'west_germany'],
  [1958, 'brazil'],
  [1962, 'brazil'],
  [1966, 'england'],
  [1970, 'brazil'],
  [1974, 'west_germany'],
  [1978, 'argentina'],
  [1982, 'italy'],
  [1986, 'argentina'],
  [1990, 'west_germany'],
  [1994, 'brazil'],
  [1998, 'france'],
  [2002, 'brazil'],
  [2006, 'italy'],
  [2010, 'spain'],
  [2014, 'germany'],
  [2018, 'france'],
  [2022, 'argentina'],
  [2026, 'spain'],
];

const WORLD_CUP_RUNNERS_UP: WinRecord[] = [
  [1930, 'argentina'],
  [1934, 'czechoslovakia'],
  [1938, 'hungary'],
  [1950, 'brazil'],
  [1954, 'hungary'],
  [1958, 'sweden'],
  [1962, 'czechoslovakia'],
  [1966, 'west_germany'],
  [1970, 'italy'],
  [1974, 'netherlands'],
  [1978, 'netherlands'],
  [1982, 'west_germany'],
  [1986, 'west_germany'],
  [1990, 'argentina'],
  [1994, 'italy'],
  [1998, 'brazil'],
  [2002, 'germany'],
  [2006, 'france'],
  [2010, 'netherlands'],
  [2014, 'argentina'],
  [2018, 'croatia'],
  [2022, 'france'],
  [2026, 'argentina'],
];

const WORLD_CUP_SEMIFINALISTS: WinRecord[] = [
  [1930, 'usa'], [1930, 'yugoslavia'],
  [1934, 'germany'], [1934, 'austria'],
  [1938, 'brazil'], [1938, 'sweden'],
  [1950, 'sweden'], [1950, 'spain'],
  [1954, 'austria'], [1954, 'uruguay'],
  [1958, 'france'], [1958, 'west_germany'],
  [1962, 'chile'], [1962, 'yugoslavia'],
  [1966, 'portugal'], [1966, 'ussr'],
  [1970, 'west_germany'], [1970, 'uruguay'],
  [1974, 'poland'], [1974, 'brazil'],
  [1978, 'brazil'], [1978, 'italy'],
  [1982, 'poland'], [1982, 'france'],
  [1986, 'france'], [1986, 'belgium'],
  [1990, 'italy'], [1990, 'england'],
  [1994, 'sweden'], [1994, 'bulgaria'],
  [1998, 'croatia'], [1998, 'netherlands'],
  [2002, 'turkey'], [2002, 'south_korea'],
  [2006, 'germany'], [2006, 'portugal'],
  [2010, 'germany'], [2010, 'uruguay'],
  [2014, 'netherlands'], [2014, 'brazil'],
  [2018, 'belgium'], [2018, 'england'],
  [2022, 'croatia'], [2022, 'morocco'],
];

const WORLD_CUP_QUARTERFINALISTS: WinRecord[] = [
  [1934, 'spain'], [1934, 'sweden'], [1934, 'switzerland'], [1934, 'hungary'],
  [1938, 'czechoslovakia'], [1938, 'france'], [1938, 'switzerland'], [1938, 'cuba'],
  [1954, 'brazil'], [1954, 'england'], [1954, 'switzerland'], [1954, 'yugoslavia'],
  [1958, 'n_ireland'], [1958, 'ussr'], [1958, 'wales'], [1958, 'yugoslavia'],
  [1962, 'england'], [1962, 'west_germany'], [1962, 'hungary'], [1962, 'ussr'],
  [1966, 'argentina'], [1966, 'hungary'], [1966, 'north_korea'], [1966, 'uruguay'],
  [1970, 'england'], [1970, 'mexico'], [1970, 'peru'], [1970, 'ussr'],
  [1974, 'argentina'], [1974, 'east_germany'], [1974, 'sweden'], [1974, 'yugoslavia'],
  [1978, 'austria'], [1978, 'west_germany'], [1978, 'peru'], [1978, 'poland'],
  [1982, 'brazil'], [1982, 'england'], [1982, 'austria'], [1982, 'ussr'],
  [1986, 'brazil'], [1986, 'england'], [1986, 'mexico'], [1986, 'spain'],
  [1990, 'cameroon'], [1990, 'czechoslovakia'], [1990, 'ireland'], [1990, 'yugoslavia'],
  [1994, 'germany'], [1994, 'netherlands'], [1994, 'romania'], [1994, 'spain'],
  [1998, 'argentina'], [1998, 'denmark'], [1998, 'germany'], [1998, 'italy'],
  [2002, 'england'], [2002, 'senegal'], [2002, 'spain'], [2002, 'usa'],
  [2006, 'argentina'], [2006, 'brazil'], [2006, 'england'], [2006, 'ukraine'],
  [2010, 'argentina'], [2010, 'brazil'], [2010, 'ghana'], [2010, 'paraguay'],
  [2014, 'belgium'], [2014, 'colombia'], [2014, 'costa_rica'], [2014, 'france'],
  [2018, 'brazil'], [2018, 'russia'], [2018, 'sweden'], [2018, 'uruguay'],
  [2022, 'brazil'], [2022, 'england'], [2022, 'netherlands'], [2022, 'portugal'],
];

const EURO_WINNERS: WinRecord[] = [
  [1960, 'ussr'],
  [1964, 'spain'],
  [1968, 'italy'],
  [1972, 'west_germany'],
  [1976, 'czechoslovakia'],
  [1980, 'west_germany'],
  [1984, 'france'],
  [1988, 'netherlands'],
  [1992, 'denmark'],
  [1996, 'germany'],
  [2000, 'france'],
  [2004, 'greece'],
  [2008, 'spain'],
  [2012, 'spain'],
  [2016, 'portugal'],
  [2020, 'italy'],
  [2024, 'spain'],
];

const COPA_AMERICA_WINNERS: WinRecord[] = [
  [1916, 'uruguay'],
  [1917, 'uruguay'],
  [1919, 'brazil'],
  [1920, 'uruguay'],
  [1921, 'argentina'],
  [1922, 'brazil'],
  [1923, 'uruguay'],
  [1924, 'uruguay'],
  [1925, 'argentina'],
  [1926, 'uruguay'],
  [1927, 'argentina'],
  [1929, 'argentina'],
  [1935, 'uruguay'],
  [1937, 'argentina'],
  [1939, 'peru'],
  [1941, 'argentina'],
  [1942, 'uruguay'],
  [1945, 'argentina'],
  [1946, 'argentina'],
  [1947, 'argentina'],
  [1949, 'brazil'],
  [1953, 'paraguay'],
  [1955, 'argentina'],
  [1956, 'uruguay'],
  [1957, 'argentina'],
  [1959, 'argentina'], [1959, 'uruguay'],
  [1963, 'bolivia'],
  [1967, 'uruguay'],
  [1975, 'peru'],
  [1979, 'paraguay'],
  [1983, 'uruguay'],
  [1987, 'uruguay'],
  [1989, 'brazil'],
  [1991, 'argentina'],
  [1993, 'argentina'],
  [1995, 'uruguay'],
  [1997, 'brazil'],
  [1999, 'brazil'],
  [2001, 'colombia'],
  [2004, 'brazil'],
  [2007, 'brazil'],
  [2011, 'uruguay'],
  [2015, 'chile'],
  [2016, 'chile'],
  [2019, 'brazil'],
  [2021, 'argentina'],
  [2024, 'argentina'],
];

const AFCON_WINNERS: WinRecord[] = [
  [1957, 'egypt'],
  [1959, 'uar'],
  [1962, 'ethiopia'],
  [1963, 'ghana'],
  [1965, 'ghana'],
  [1968, 'dr_congo'],
  [1970, 'sudan'],
  [1972, 'congo'],
  [1974, 'zaire'],
  [1976, 'morocco'],
  [1978, 'ghana'],
  [1980, 'nigeria'],
  [1982, 'ghana'],
  [1984, 'cameroon'],
  [1986, 'egypt'],
  [1988, 'cameroon'],
  [1990, 'algeria'],
  [1992, 'ivory_coast'],
  [1994, 'nigeria'],
  [1996, 'south_africa'],
  [1998, 'egypt'],
  [2000, 'cameroon'],
  [2002, 'cameroon'],
  [2004, 'tunisia'],
  [2006, 'egypt'],
  [2008, 'egypt'],
  [2010, 'egypt'],
  [2012, 'zambia'],
  [2013, 'nigeria'],
  [2015, 'ivory_coast'],
  [2017, 'cameroon'],
  [2019, 'algeria'],
  [2021, 'senegal'],
  [2023, 'ivory_coast'],
  [2025, 'senegal'],
];

const ASIAN_CUP_WINNERS: WinRecord[] = [
  [1956, 'south_korea'],
  [1960, 'south_korea'],
  [1964, 'israel'],
  [1968, 'iran'],
  [1972, 'iran'],
  [1976, 'iran'],
  [1980, 'kuwait'],
  [1984, 'saudi_arabia'],
  [1988, 'saudi_arabia'],
  [1992, 'japan'],
  [1996, 'saudi_arabia'],
  [2000, 'japan'],
  [2004, 'japan'],
  [2007, 'iraq'],
  [2011, 'japan'],
  [2015, 'australia'],
  [2019, 'qatar'],
  [2023, 'qatar'],
];

const GOLD_CUP_WINNERS: WinRecord[] = [
  [1963, 'costa_rica'],
  [1965, 'mexico'],
  [1967, 'guatemala'],
  [1969, 'costa_rica'],
  [1971, 'mexico'],
  [1973, 'haiti'],
  [1977, 'mexico'],
  [1981, 'honduras'],
  [1985, 'canada'],
  [1989, 'costa_rica'],
  [1991, 'usa'],
  [1993, 'mexico'],
  [1996, 'mexico'],
  [1998, 'mexico'],
  [2000, 'canada'],
  [2002, 'usa'],
  [2003, 'mexico'],
  [2005, 'usa'],
  [2007, 'usa'],
  [2009, 'mexico'],
  [2011, 'mexico'],
  [2013, 'usa'],
  [2015, 'mexico'],
  [2017, 'usa'],
  [2019, 'mexico'],
  [2021, 'usa'],
  [2023, 'mexico'],
  [2025, 'mexico'],
];

const OFC_CUP_WINNERS: WinRecord[] = [
  [1973, 'new_zealand'],
  [1980, 'australia'],
  [1996, 'australia'],
  [1998, 'new_zealand'],
  [2000, 'australia'],
  [2002, 'new_zealand'],
  [2004, 'australia'],
  [2008, 'new_zealand'],
  [2012, 'tahiti'],
  [2016, 'new_zealand'],
  [2024, 'new_zealand'],
];

const CONFED_CUP_WINNERS: WinRecord[] = [
  [1992, 'argentina'],
  [1995, 'denmark'],
  [1997, 'brazil'],
  [1999, 'mexico'],
  [2001, 'france'],
  [2003, 'france'],
  [2005, 'brazil'],
  [2009, 'brazil'],
  [2013, 'brazil'],
  [2017, 'germany'],
];

const NATIONS_LEAGUE_WINNERS: WinRecord[] = [
  [2019, 'portugal'],
  [2021, 'france'],
  [2023, 'spain'],
  [2025, 'portugal'],
];

const OLYMPIC_WINNERS: WinRecord[] = [
  [1908, 'england'],
  [1912, 'england'],
  [1920, 'belgium'],
  [1924, 'uruguay'],
  [1928, 'uruguay'],
  [1936, 'italy'],
  [1948, 'sweden'],
  [1952, 'hungary'],
  [1956, 'ussr'],
  [1960, 'yugoslavia'],
  [1964, 'hungary'],
  [1968, 'hungary'],
  [1972, 'poland'],
  [1976, 'east_germany'],
  [1980, 'czechoslovakia'],
  [1984, 'france'],
  [1988, 'ussr'],
  [1992, 'spain'],
  [1996, 'nigeria'],
  [2000, 'cameroon'],
  [2004, 'argentina'],
  [2008, 'argentina'],
  [2012, 'mexico'],
  [2016, 'brazil'],
  [2021, 'brazil'],
  [2024, 'spain'],
];

const CONTINENTAL_RUNNERS_UP: Partial<Record<CompetitionType, WinRecord[]>> = {
  EUROS: [
    [1960, 'yugoslavia'], [1964, 'ussr'], [1968, 'yugoslavia'], [1972, 'ussr'],
    [1976, 'west_germany'], [1980, 'belgium'], [1984, 'spain'], [1988, 'ussr'],
    [1992, 'germany'], [1996, 'czechia'], [2000, 'italy'], [2004, 'portugal'],
    [2008, 'germany'], [2012, 'italy'], [2016, 'france'], [2020, 'england'],
    [2024, 'england'],
  ],
  AFCON: [
    [1957, 'ethiopia'], [1959, 'sudan'], [1962, 'uar'], [1963, 'sudan'],
    [1965, 'tunisia'], [1968, 'ghana'], [1970, 'ghana'], [1972, 'mali'],
    [1974, 'zambia'], [1976, 'guinea'], [1978, 'uganda'], [1980, 'algeria'],
    [1982, 'libya'], [1984, 'nigeria'], [1986, 'cameroon'], [1988, 'nigeria'],
    [1990, 'nigeria'], [1992, 'ghana'], [1994, 'zambia'], [1996, 'tunisia'],
    [1998, 'south_africa'], [2000, 'nigeria'], [2002, 'senegal'], [2004, 'morocco'],
    [2006, 'ivory_coast'], [2008, 'cameroon'], [2010, 'ghana'], [2012, 'ivory_coast'],
    [2013, 'burkina_faso'], [2015, 'ghana'], [2017, 'egypt'], [2019, 'senegal'],
    [2021, 'egypt'], [2023, 'nigeria'],
  ],
  COPA_AMERICA: [
    [1916, 'argentina'], [1917, 'argentina'], [1919, 'uruguay'], [1920, 'argentina'],
    [1921, 'brazil'], [1922, 'paraguay'], [1923, 'argentina'], [1924, 'argentina'],
    [1925, 'brazil'], [1926, 'argentina'], [1927, 'uruguay'], [1929, 'paraguay'],
    [1935, 'argentina'], [1937, 'brazil'], [1939, 'uruguay'], [1941, 'uruguay'],
    [1942, 'argentina'], [1945, 'brazil'], [1946, 'brazil'], [1947, 'paraguay'],
    [1949, 'paraguay'], [1953, 'brazil'], [1955, 'chile'], [1956, 'chile'],
    [1957, 'brazil'], [1959, 'brazil'], [1959, 'argentina'], [1963, 'paraguay'], [1967, 'argentina'],
    [1975, 'colombia'], [1979, 'chile'], [1983, 'brazil'], [1987, 'chile'],
    [1989, 'uruguay'], [1991, 'brazil'], [1993, 'mexico'], [1995, 'brazil'],
    [1997, 'bolivia'], [1999, 'uruguay'], [2001, 'mexico'], [2004, 'argentina'],
    [2007, 'argentina'], [2011, 'paraguay'], [2015, 'argentina'], [2016, 'argentina'],
    [2019, 'peru'], [2021, 'brazil'], [2024, 'colombia'],
  ],
  ASIAN_CUP: [
    [1956, 'israel'], [1960, 'israel'], [1964, 'india'], [1968, 'myanmar'],
    [1972, 'south_korea'], [1976, 'kuwait'], [1980, 'south_korea'], [1984, 'china'],
    [1988, 'south_korea'], [1992, 'saudi_arabia'], [1996, 'uae'], [2000, 'saudi_arabia'],
    [2004, 'china'], [2007, 'saudi_arabia'], [2011, 'australia'], [2015, 'south_korea'],
    [2019, 'japan'], [2023, 'jordan'],
  ],
  GOLD_CUP: [
    [1963, 'el_salvador'], [1965, 'guatemala'], [1967, 'mexico'], [1969, 'guatemala'],
    [1971, 'haiti'], [1973, 'trinidad_tobago'], [1977, 'haiti'], [1981, 'el_salvador'],
    [1985, 'honduras'], [1989, 'usa'], [1991, 'honduras'], [1993, 'usa'],
    [1996, 'brazil'], [1998, 'usa'], [2000, 'colombia'], [2002, 'costa_rica'],
    [2003, 'brazil'], [2005, 'panama'], [2007, 'mexico'], [2009, 'usa'],
    [2011, 'usa'], [2013, 'panama'], [2015, 'jamaica'], [2017, 'jamaica'],
    [2019, 'usa'], [2021, 'mexico'], [2023, 'panama'],
  ],
};

const HISTORICAL_TITLE_LEDGER: Partial<Record<CompetitionType, WinRecord[]>> = {
  WORLD_CUP: WORLD_CUP_WINNERS,
  EUROS: EURO_WINNERS,
  COPA_AMERICA: COPA_AMERICA_WINNERS,
  AFCON: AFCON_WINNERS,
  ASIAN_CUP: ASIAN_CUP_WINNERS,
  GOLD_CUP: GOLD_CUP_WINNERS,
  OFC_CUP: OFC_CUP_WINNERS,
  CONFED_CUP: CONFED_CUP_WINNERS,
  NATIONS_LEAGUE: NATIONS_LEAGUE_WINNERS,
  OLYMPICS: OLYMPIC_WINNERS,
};

// Lookup by occurrence keeps both 1959 South American editions distinct.
export function recordedPodium(type:CompetitionType,year:number,occurrence=0){
  const at=(rows?:WinRecord[])=>rows?.filter(([y])=>y===year)[occurrence]?.[1];
  return {champion:at(HISTORICAL_TITLE_LEDGER[type]),
    runner:at(type==='WORLD_CUP'?WORLD_CUP_RUNNERS_UP:CONTINENTAL_RUNNERS_UP[type])};
}

function resolveTitleHolder(winnerId: string, year: number, nations: Record<string, Nation>): string | null {
  if (nations[winnerId]?.active) return winnerId;
  if (winnerId === 'west_germany') {
    if (year >= 1990 && nations['germany']?.active) return 'germany';
    if (nations['west_germany']) return nations['germany']?.active ? 'germany' : 'west_germany';
  }
  if (winnerId === 'ussr') {
    return nations['ussr']?.active ? 'ussr' : nations['russia']?.active ? 'russia' : 'ussr';
  }
  if (winnerId === 'czechoslovakia') {
    return nations['czechoslovakia']?.active ? 'czechoslovakia' : nations['czechia']?.active ? 'czechia' : 'czechoslovakia';
  }
  if (winnerId === 'yugoslavia') {
    return nations['yugoslavia']?.active
      ? 'yugoslavia'
      : nations['serbia_montenegro']?.active
        ? 'serbia_montenegro'
        : nations['serbia']?.active
          ? 'serbia'
          : 'yugoslavia';
  }
  if (winnerId === 'serbia_montenegro') {
    return nations['serbia_montenegro']?.active ? 'serbia_montenegro' : nations['serbia']?.active ? 'serbia' : 'serbia_montenegro';
  }
  if (winnerId === 'east_germany') {
    return nations['east_germany']?.active ? 'east_germany' : nations['germany']?.active ? 'germany' : 'east_germany';
  }
  if (winnerId === 'uar') {
    return nations['uar']?.active ? 'uar' : nations['egypt']?.active ? 'egypt' : 'uar';
  }
  if (winnerId === 'zaire') {
    return nations['zaire']?.active ? 'zaire' : nations['dr_congo']?.active ? 'dr_congo' : 'zaire';
  }
  const simpleSuccessors: Record<string, string> = {
    dutch_east_indies: 'indonesia',
    malaya: 'malaysia',
    north_yemen: 'yemen',
    south_yemen: 'yemen',
    north_vietnam: 'vietnam',
    south_vietnam: 'vietnam',
    tanganyika: 'tanzania',
    gold_coast: 'ghana',
    dahomey: 'benin',
    upper_volta: 'burkina_faso',
    rhodesia: 'zimbabwe',
    netherlands_antilles: 'curacao',
    dutch_guiana: 'suriname',
  };
  const succ = simpleSuccessors[winnerId];
  if (succ && nations[succ]?.active) return succ;
  return nations[winnerId] ? winnerId : null;
}

/**
 * Resets all nations' title cabinets and populates verified historical titles won
 * strictly before `year` (supporting historical successor inheritance).
 */
export function populateHistoricalTitlesBeforeYear(
  nations: Record<string, Nation>,
  year: number
): void {
  for (const nat of Object.values(nations)) {
    nat.titles = emptyTitles();
  }

  for (const [comp, records] of Object.entries(HISTORICAL_TITLE_LEDGER)) {
    if (!records) continue;
    const cType = comp as CompetitionType;
    for (const [winYear, rawWinnerId] of records) {
      if (winYear >= year) continue;
      const targetId = resolveTitleHolder(rawWinnerId, year, nations);
      if (targetId && nations[targetId]) {
        nations[targetId].titles[cType] = (nations[targetId].titles[cType] ?? 0) + 1;
      }
    }
  }

  // British Home Championship historical pre-year titles (1884–1984)
  if (year > 1884) {
    const endYear = Math.min(year - 1, 1984);
    const spanRatio = Math.max(0, (endYear - 1883) / (1984 - 1883));
    const engCount = Math.round(54 * spanRatio);
    const scoCount = Math.round(41 * spanRatio);
    const walCount = Math.round(12 * spanRatio);
    const ireCount = Math.round(8 * spanRatio);
    if (nations['england']) nations['england'].titles.BRITISH_HOME = engCount;
    if (nations['scotland']) nations['scotland'].titles.BRITISH_HOME = scoCount;
    if (nations['wales']) nations['wales'].titles.BRITISH_HOME = walCount;
    if (year < 1922 && nations['ireland_united']?.active) {
      nations['ireland_united'].titles.BRITISH_HOME = ireCount;
    } else if (nations['n_ireland']) {
      nations['n_ireland'].titles.BRITISH_HOME = ireCount;
    }
  }

  // Finalissima (1985 France, 1993 Argentina, 2022 Argentina)
  if (year > 1985 && nations['france']) nations['france'].titles.FINALISSIMA += 1;
  if (year > 1993 && nations['argentina']) nations['argentina'].titles.FINALISSIMA += 1;
  if (year > 2022 && nations['argentina']) nations['argentina'].titles.FINALISSIMA += 1;
}

export interface NationPrestigeBreakdown {
  total: number;
  trophyPts: number;
  wcPedigreePts: number;
  continentalPts: number;
  hostPts: number;
  standingPts: number;
  wcApps: number;
  wcFinals: number;
  wcSemis: number;
  wcQuarters: number;
  wcHosted: number;
  euroApps: number;
  contFinals: number;
  bestWcFinish: string;
}

const MAJOR_CONTINENTAL_COMPS = new Set<CompetitionType>([
  'EUROS',
  'COPA_AMERICA',
  'AFCON',
  'ASIAN_CUP',
  'GOLD_CUP',
]);

// Only the historical component of a match is shared. Titles, Elo and
// temporary boosts can change between fixtures. Archive views also have
// timeline-specific replacements for historical editions and bypass this cache.
const historyCache = new Map<string, ReturnType<typeof calculateHistory>>();
function prestigeHistory(nationId: string, year: number, tournaments: Tournament[]) {
  if (tournaments.length) return calculateHistory(nationId, year, tournaments);
  const key = year + '/' + nationId;
  const cached = historyCache.get(key);
  if (cached) return cached;
  const result = calculateHistory(nationId, year, tournaments);
  if (historyCache.size >= 2048) historyCache.clear();
  historyCache.set(key, result);
  return result;
}

function calculateHistory(nationId: string, year: number, tournaments: Tournament[]) {
  // Skip historical years that have already been simulated/re-played in this timeline
  const finishedTournaments = tournaments.filter((tr) => tr.status === 'FINISHED');
  const simYearsByComp = new Set<string>();
  for (const tr of finishedTournaments) {
    simYearsByComp.add(`${tr.type}_${tr.year}`);
  }

  // 2. World Cup Appearances & Deep Runs (Historical < year + Simulated FINISHED)
  const histApps = getHistoricalFinalsAppearancesBeforeYear(nationId, year, simYearsByComp);
  let wcApps = histApps.worldCup;
  let euroApps = histApps.euros;
  let wcFinals = 0;
  let wcSemis = 0;
  let wcQuarters = 0;
  let contFinals = 0;
  let simOtherContApps = 0;

  for (const [rYear, id] of WORLD_CUP_RUNNERS_UP) {
    if (rYear < year && !simYearsByComp.has(`WORLD_CUP_${rYear}`) && matchesHistoricalPredecessor(id, nationId)) {
      wcFinals += 1;
    }
  }
  for (const [rYear, id] of WORLD_CUP_SEMIFINALISTS) {
    if (rYear < year && !simYearsByComp.has(`WORLD_CUP_${rYear}`) && matchesHistoricalPredecessor(id, nationId)) {
      wcSemis += 1;
    }
  }
  for (const [rYear, id] of WORLD_CUP_QUARTERFINALISTS) {
    if (rYear < year && !simYearsByComp.has(`WORLD_CUP_${rYear}`) && matchesHistoricalPredecessor(id, nationId)) {
      wcQuarters += 1;
    }
  }
  for (const [comp, rows] of Object.entries(CONTINENTAL_RUNNERS_UP)) {
    if (!rows) continue;
    for (const [rYear, id] of rows) {
      if (rYear < year && !simYearsByComp.has(`${comp}_${rYear}`) && matchesHistoricalPredecessor(id, nationId)) {
        contFinals += 1;
      }
    }
  }

  for (const tr of finishedTournaments) {
    const isParticipant = tr.participantIds.includes(nationId);
    if (tr.type === 'WORLD_CUP') {
      if (isParticipant) wcApps += 1;
      if (tr.runnerUpId === nationId) {
        wcFinals += 1;
      } else {
        // Detect SF vs QF losers from knockout bracket
        const sfMatches = tr.knockoutMatches.filter((m) => m.stage === 'SF' && m.played);
        const lostInSf = sfMatches.some(
          (m) =>
            (m.homeId === nationId || m.awayId === nationId) &&
            m.winnerId !== null &&
            m.winnerId !== nationId
        );
        if (lostInSf || tr.thirdPlaceId === nationId) {
          wcSemis += 1;
        } else {
          const qfMatches = tr.knockoutMatches.filter((m) => m.stage === 'QF' && m.played);
          const lostInQf = qfMatches.some(
            (m) =>
              (m.homeId === nationId || m.awayId === nationId) &&
              m.winnerId !== null &&
              m.winnerId !== nationId
          );
          if (lostInQf) wcQuarters += 1;
        }
      }
    } else if (tr.type === 'EUROS') {
      if (isParticipant) euroApps += 1;
      if (tr.runnerUpId === nationId) contFinals += 1;
    } else if (MAJOR_CONTINENTAL_COMPS.has(tr.type)) {
      if (isParticipant) simOtherContApps += 1;
      if (tr.runnerUpId === nationId) contFinals += 1;
    }
  }

  // Note: Champion is included in Finals count ONLY via runner-up + champion titles? Wait:
  // `wcFinals` tracks non-winning Finals (or total Finals? Let's display Runner-Up separately from Champion trophies,
  // and award Finals score for Runner-Up finishes while Champion trophies already earn TrophyPts).
  const wcAppPts = Math.min(16, wcApps * 1.25);
  const wcDeepPts = Math.min(18, wcFinals * 6.0 + wcSemis * 4.0 + wcQuarters * 2.0);
  const wcPedigreePts = Math.min(32, Math.round((wcAppPts + wcDeepPts) * 10) / 10);

  // 3. Continental Pedigree (max 11)
  const rawContPts = Math.min(7, euroApps * 0.7) + Math.min(6, contFinals * 1.5) + simOtherContApps * 0.5;
  const continentalPts = Math.min(11, Math.round(rawContPts * 10) / 10);

  // 4. Hosting Renown (max 3 — modest nod with diminishing returns)
  let wcHosted = 0;
  let wcSoloCount = 0;
  let wcJointCount = 0;
  let contHostCount = 0;

  for (const [comp, hostMap] of Object.entries(HISTORICAL_HOSTS)) {
    const cType = comp as CompetitionType;
    if (!hostMap) continue;
    for (const [yStr, rawHosts] of Object.entries(hostMap)) {
      const hYear = Number(yStr);
      if (hYear >= year) continue;
      if (simYearsByComp.has(`${cType}_${hYear}`)) continue;
      const hostList = Array.isArray(rawHosts) ? rawHosts : [rawHosts];
      const matched = hostList.some((hid) => matchesHistoricalPredecessor(hid, nationId));
      if (!matched) continue;
      if (cType === 'WORLD_CUP') {
        wcHosted += 1;
        if (hostList.length > 1) wcJointCount += 1;
        else wcSoloCount += 1;
      } else if (MAJOR_CONTINENTAL_COMPS.has(cType)) {
        contHostCount += 1;
      }
    }
  }

  for (const tr of finishedTournaments) {
    const hList = tr.hostIds && tr.hostIds.length > 0 ? tr.hostIds : tr.hostId ? [tr.hostId] : [];
    if (!hList.includes(nationId)) continue;
    if (tr.type === 'WORLD_CUP') {
      wcHosted += 1;
      if (hList.length > 1) wcJointCount += 1;
      else wcSoloCount += 1;
    } else if (MAJOR_CONTINENTAL_COMPS.has(tr.type)) {
      contHostCount += 1;
    }
  }

  let wcHostPts = 0;
  if (wcHosted > 0) {
    if (wcSoloCount > 0) {
      wcHostPts = 1.4 + (wcSoloCount - 1) * 0.35 + wcJointCount * 0.2;
    } else {
      wcHostPts = 0.85 + Math.max(0, wcJointCount - 1) * 0.2;
    }
  }
  const contHostPts = contHostCount > 0 ? 0.3 + Math.max(0, contHostCount - 1) * 0.1 : 0;

  const hostPts = Math.min(
    3,
    Math.round((Math.min(2.3, wcHostPts) + Math.min(0.7, contHostPts)) * 10) / 10
  );

  return { wcApps, wcFinals, wcSemis, wcQuarters, wcHosted, euroApps, contFinals, wcPedigreePts, continentalPts, hostPts };
}

/**
 * Computes a transparent 0–100 National Team Prestige Index combining 5 pillars:
 * 1. Trophies (major global & continental silverware with soft caps)
 * 2. World Cup Pedigree (Finals appearances + Finals/Semi-Finals/Quarter-Finals)
 * 3. Continental Pedigree (Euros appearances + continental Finals reached)
 * 4. Hosting Renown (World Cup & major continental hosting)
 * 5. Global Standing (current Elo + historical era prominence up to `year`)
 */
export function computeNationPrestigeBreakdown(
  nation: Nation,
  year = 2026,
  tournaments: Tournament[] = []
): NationPrestigeBreakdown {
  const t = nation.titles;
  const wcWins = t.WORLD_CUP ?? 0;
  const euroCopaWins = (t.EUROS ?? 0) + (t.COPA_AMERICA ?? 0);
  const confedRegionalWins = (t.AFCON ?? 0) + (t.ASIAN_CUP ?? 0) + (t.GOLD_CUP ?? 0);
  const ofcWins = t.OFC_CUP ?? 0;
  const olyWins = t.OLYMPICS ?? 0;
  const secondaryWins = (t.CONFED_CUP ?? 0) + (t.NATIONS_LEAGUE ?? 0) + (t.FINALISSIMA ?? 0);
  const bhcWins = t.BRITISH_HOME ?? 0;

  // Competition size weighting (e.g. 4-team early AFCON/Euro < 24-team modern edition) + gentle historical time decay
  const getCompSizeWeight = (comp: CompetitionType, tYear: number): number => {
    if (comp === 'WORLD_CUP') return tYear <= 1978 ? 0.85 : tYear <= 1994 ? 0.94 : 1.0;
    if (comp === 'EUROS') return tYear <= 1976 ? 0.58 : tYear <= 1992 ? 0.8 : tYear <= 2012 ? 0.95 : 1.0;
    if (comp === 'AFCON') return tYear <= 1965 ? 0.52 : tYear <= 1990 ? 0.78 : tYear <= 2017 ? 0.94 : 1.0;
    if (comp === 'ASIAN_CUP') return tYear <= 1968 ? 0.55 : tYear <= 2000 ? 0.82 : 1.0;
    if (comp === 'GOLD_CUP') return tYear <= 1989 ? 0.65 : 0.95;
    if (comp === 'COPA_AMERICA') return tYear <= 1967 ? 0.78 : 1.0;
    return 1.0;
  };
  const getTimeDecay = (tYear: number): number =>
    Math.max(0.5, 1 - Math.max(0, year - tYear) * 0.0045);

  const weightedCompTitles = (comp: CompetitionType, totalTitles: number, basePts: number): number => {
    if (totalTitles <= 0) return 0;
    const histWinYears = (HISTORICAL_TITLE_LEDGER[comp] ?? [])
      .filter(([wy, wid]) => wy < year && matchesHistoricalPredecessor(wid, nation.id))
      .map(([wy]) => wy);
    const matchedHistCount = Math.min(totalTitles, histWinYears.length);
    let pts = 0;
    for (let i = 0; i < matchedHistCount; i++) {
      const wy = histWinYears[i];
      pts += basePts * getCompSizeWeight(comp, wy) * getTimeDecay(wy);
    }
    const extraSimCount = Math.max(0, totalTitles - matchedHistCount);
    pts += extraSimCount * basePts;
    return pts;
  };

  // 1. Trophies (max 44) — OFC weighted lower so guaranteed regional dominance never outweighs UEFA/CONMEBOL pedigree
  const wcTrophyPts = Math.min(
    40,
    weightedCompTitles('WORLD_CUP', Math.min(2, wcWins), 10) +
      Math.max(0, wcWins - 2) * 8 * 0.9
  );
  const euroCopaPts = Math.min(
    15,
    weightedCompTitles('EUROS', t.EUROS ?? 0, 4.5) +
      weightedCompTitles('COPA_AMERICA', t.COPA_AMERICA ?? 0, 4.5)
  );
  const regionalCupPts = Math.min(
    9,
    weightedCompTitles('AFCON', t.AFCON ?? 0, 2.2) +
      weightedCompTitles('ASIAN_CUP', t.ASIAN_CUP ?? 0, 2.2) +
      weightedCompTitles('GOLD_CUP', t.GOLD_CUP ?? 0, 1.8)
  );
  const ofcPts = Math.min(2.2, ofcWins * 0.45);
  const olyPts = Math.min(5, olyWins * 1.4);
  const secPts = Math.min(4, secondaryWins * 1.2);
  const bhcPts = Math.min(2, bhcWins * 0.1);
  const trophyPts = Math.min(
    44,
    Math.round((wcTrophyPts + euroCopaPts + regionalCupPts + ofcPts + olyPts + secPts + bhcPts) * 10) / 10
  );

  const { wcApps, wcFinals, wcSemis, wcQuarters, wcHosted, euroApps, contFinals, wcPedigreePts, continentalPts, hostPts } =
    prestigeHistory(nation.id, year, tournaments);

  // 5. Global Standing / Elo Stature (max 18)
  const currentEloPts = Math.max(0, Math.min(12, (nation.elo - 1350) / 52));
  const anchorKey =
    HISTORICAL_ERA_ANCHORS[nation.id]
      ? nation.id
      : nation.id === 'germany'
        ? 'germany'
        : nation.id === 'russia' && HISTORICAL_ERA_ANCHORS['ussr']
          ? 'russia'
          : nation.id;
  const anchors = HISTORICAL_ERA_ANCHORS[anchorKey];
  let eraPeakPts = 0;
  if (anchors) {
    const validVals: number[] = [];
    for (let i = 0; i < EPOCH_YEARS.length; i++) {
      if (EPOCH_YEARS[i] <= year && typeof anchors[i] === 'number') {
        validVals.push(anchors[i]);
      }
    }
    validVals.sort((a, b) => b - a);
    const top3 = validVals.slice(0, 3);
    if (top3.length > 0) {
      const top3Avg = top3.reduce((s, v) => s + v, 0) / top3.length;
      eraPeakPts = Math.max(0, Math.min(6, (top3Avg - 1480) / 85));
    }
  }
  const standingPts = Math.min(18, Math.round((currentEloPts + eraPeakPts) * 10) / 10);

  const tempBoost = Math.min(8, Math.max(0, nation.tempPrestigeBoost ?? 0));
  const total = Math.max(
    0,
    Math.min(100, Math.round(trophyPts + wcPedigreePts + continentalPts + hostPts + standingPts + tempBoost))
  );

  let bestWcFinish = 'None';
  if (wcWins > 0) bestWcFinish = `Champion (${wcWins}x)`;
  else if (wcFinals > 0) bestWcFinish = `Runner-Up (${wcFinals}x)`;
  else if (wcSemis > 0) bestWcFinish = wcSemis > 1 ? `Semi-Final (${wcSemis}x)` : 'Semi-Final';
  else if (wcQuarters > 0) bestWcFinish = wcQuarters > 1 ? `Quarter-Final (${wcQuarters}x)` : 'Quarter-Final';
  else if (wcApps > 0) bestWcFinish = `Finals (${wcApps}x)`;

  return {
    total,
    trophyPts,
    wcPedigreePts,
    continentalPts,
    hostPts,
    standingPts,
    wcApps,
    wcFinals: wcWins + wcFinals,
    wcSemis,
    wcQuarters,
    wcHosted,
    euroApps,
    contFinals,
    bestWcFinish,
  };
}

/**
 * Returns the 0–100 national team prestige index for gameplay composure & rankings.
 */
export function computeNationPrestige(
  nation: Nation,
  year = 2026,
  tournaments: Tournament[] = []
): number {
  return computeNationPrestigeBreakdown(nation, year, tournaments).total;
}

export interface TournamentEntityRecord {
  entityId: string;
  entityLabel: string;
  appearances: number;
  firstYear: number;
  bestFinishLabel: string;
  bestYears: number[];
}

export interface CompetitionHistorySection {
  competition: CompetitionType;
  title: string;
  totalAppearances: number;
  firstYear: number;
  entityRecords: TournamentEntityRecord[];
}

const COMP_HISTORY_LABELS: Partial<Record<CompetitionType, string>> = {
  WORLD_CUP: 'FIFA World Cup',
  EUROS: 'UEFA European Championship',
  COPA_AMERICA: 'Copa América',
  AFCON: 'Africa Cup of Nations',
  ASIAN_CUP: 'AFC Asian Cup',
  GOLD_CUP: 'CONCACAF Gold Cup',
  OFC_CUP: 'OFC Nations Cup',
  CONFED_CUP: 'FIFA Confederations Cup',
};

const ENTITY_DISPLAY_LABELS: Record<string, string> = {
  ussr: 'Soviet Union',
  cis: 'CIS',
  russia: 'Russia',
  yugoslavia: 'Yugoslavia',
  serbia_montenegro: 'FR Yugoslavia / Serbia & Montenegro',
  serbia: 'Serbia',
  czechoslovakia: 'Czechoslovakia',
  czechia: 'Czechia',
  west_germany: 'West Germany',
  east_germany: 'East Germany',
  germany: 'Germany',
  zaire: 'Zaire',
  dr_congo: 'DR Congo',
  uar: 'UAR',
  egypt: 'Egypt',
  gold_coast: 'Gold Coast',
  ghana: 'Ghana',
  dutch_east_indies: 'Dutch East Indies',
  indonesia: 'Indonesia',
  malaya: 'Malaya',
  malaysia: 'Malaysia',
  north_yemen: 'North Yemen',
  south_yemen: 'South Yemen',
  yemen: 'Yemen',
  north_vietnam: 'North Vietnam',
  south_vietnam: 'South Vietnam',
  vietnam: 'Vietnam',
  tanganyika: 'Tanganyika',
  tanzania: 'Tanzania',
  dahomey: 'Dahomey',
  benin: 'Benin',
  upper_volta: 'Upper Volta',
  burkina_faso: 'Burkina Faso',
  rhodesia: 'Rhodesia',
  zimbabwe: 'Zimbabwe',
  netherlands_antilles: 'Netherlands Antilles',
  curacao: 'Curaçao',
  dutch_guiana: 'Dutch Guiana',
  suriname: 'Suriname',
};

const FINISH_RANK_LABELS: Record<number, string> = {
  7: 'Champions',
  6: 'Runners-up',
  5: 'Third place',
  4: 'Fourth place / Semi-finals',
  3: 'Quarter-finals',
  2: 'Round of 16',
  1: 'Group stage',
};

/**
 * Builds Wikipedia-style tournament appearance & best-result summaries per competition,
 * preserving predecessor/successor lineage (e.g. Soviet Union -> CIS -> Russia,
 * Yugoslavia -> FR Yugoslavia/SCG -> Serbia, West Germany -> Germany).
 */
export function getNationTournamentRecordSummary(
  nation: Nation,
  year: number,
  tournaments: Tournament[],
  nations: Record<string, Nation>
): CompetitionHistorySection[] {
  const lineageIds = getNationLineageIds(nation.id);
  const finished = tournaments.filter((tr) => tr.status === 'FINISHED');
  const simYearsByComp = new Set<string>(finished.map((tr) => `${tr.type}_${tr.year}`));
  const histEntries = getHistoricalFinalsAppearanceEntriesBeforeYear(nation.id, year, simYearsByComp);

  const trackedComps: CompetitionType[] = [
    'WORLD_CUP',
    'EUROS',
    'COPA_AMERICA',
    'AFCON',
    'ASIAN_CUP',
    'GOLD_CUP',
    'OFC_CUP',
    'CONFED_CUP',
  ];

  const NOTABLE_FINISH_OVERRIDES: Partial<Record<CompetitionType, Record<number, Record<string, number>>>> = {
    WORLD_CUP: {
      1998: { serbia_montenegro: 2 },
    },
    EUROS: {
      2000: { serbia_montenegro: 3 },
      2008: { russia: 4 },
    },
  };

  // Historical finish rank helper for unsimulated years < `year`
  const getHistFinishRank = (comp: CompetitionType, tYear: number, entityId: string): number => {
    const ledgerRows = HISTORICAL_TITLE_LEDGER[comp] ?? [];
    if (ledgerRows.some(([ly, lw]) => ly === tYear && lw === entityId)) return 7;
    const override = NOTABLE_FINISH_OVERRIDES[comp]?.[tYear]?.[entityId];
    if (override) return override;
    if (comp === 'WORLD_CUP') {
      if (WORLD_CUP_RUNNERS_UP.some(([y, id]) => y === tYear && id === entityId)) return 6;
      if (WORLD_CUP_SEMIFINALISTS.some(([y, id]) => y === tYear && id === entityId)) return 4;
      if (WORLD_CUP_QUARTERFINALISTS.some(([y, id]) => y === tYear && id === entityId)) return 3;
      return 1;
    }
    if (CONTINENTAL_RUNNERS_UP[comp]?.some(([y, id]) => y === tYear && id === entityId)) return 6;
    return 1;
  };

  // Simulated finish rank helper
  const getSimFinishRank = (tr: Tournament, entityId: string): number => {
    if (tr.championId === entityId) return 7;
    const fin = tr.knockoutMatches.find((m) => m.stage === 'FINAL'&&m.leg!==1);
    if (fin && (fin.homeId === entityId || fin.awayId === entityId)) return 6;
    const third = tr.knockoutMatches.find((m) => m.stage === 'THIRD');
    if (third?.winnerId === entityId) return 5;
    if (tr.knockoutMatches.some((m) => (m.stage === 'SF' || m.stage === 'THIRD') && (m.homeId === entityId || m.awayId === entityId))) return 4;
    if (tr.knockoutMatches.some((m) => m.stage === 'QF' && (m.homeId === entityId || m.awayId === entityId))) return 3;
    if (tr.knockoutMatches.some((m) => (m.stage === 'R16' || m.stage === 'R32' || m.stage === 'R64' || m.stage === 'R128') && (m.homeId === entityId || m.awayId === entityId))) return 2;
    return 1;
  };

  const sections: CompetitionHistorySection[] = [];
  for (const comp of trackedComps) {
    const byEntity = new Map<string, Array<{ year: number; rank: number }>>();

    for (const he of histEntries) {
      if (he.competition !== comp) continue;
      const arr = byEntity.get(he.entityId) ?? [];
      arr.push({ year: he.year, rank: getHistFinishRank(comp, he.year, he.entityId) });
      byEntity.set(he.entityId, arr);
    }

    // Also include ledger winners < year not already in CURATED_FINALS_DRAWS
    for (const [yNum, winId] of HISTORICAL_TITLE_LEDGER[comp] ?? []) {
      if (yNum >= year || simYearsByComp.has(`${comp}_${yNum}`) || !winId) continue;
      if (!matchesHistoricalPredecessor(winId, nation.id)) continue;
      const arr = byEntity.get(winId) ?? [];
      if (!arr.some((e) => e.year === yNum)) {
        arr.push({ year: yNum, rank: 7 });
        byEntity.set(winId, arr);
      }
    }

    // Include simulated FINISHED tournaments
    for (const tr of finished) {
      if (tr.type !== comp) continue;
      const participants = new Set<string>();
      for (const g of tr.groups) for (const id of g.nationIds) participants.add(id);
      for (const m of tr.knockoutMatches) {
        if (m.homeId) participants.add(m.homeId);
        if (m.awayId) participants.add(m.awayId);
      }
      for (const pid of participants) {
        if (matchesHistoricalPredecessor(pid, nation.id)) {
          const arr = byEntity.get(pid) ?? [];
          arr.push({ year: tr.year, rank: getSimFinishRank(tr, pid) });
          byEntity.set(pid, arr);
        }
      }
    }

    if (byEntity.size === 0) continue;

    const entityRecords: TournamentEntityRecord[] = [];
    for (const eid of lineageIds) {
      const rows = byEntity.get(eid);
      if (!rows || rows.length === 0) continue;
      rows.sort((a, b) => a.year - b.year);
      const bestRank = Math.max(...rows.map((r) => r.rank));
      const bestYears = rows.filter((r) => r.rank === bestRank).map((r) => r.year);
      entityRecords.push({
        entityId: eid,
        entityLabel: ENTITY_DISPLAY_LABELS[eid] ?? nations[eid]?.name ?? eid,
        appearances: rows.length,
        firstYear: rows[0].year,
        bestFinishLabel: FINISH_RANK_LABELS[bestRank] ?? 'Group stage',
        bestYears,
      });
    }

    if (entityRecords.length === 0) continue;
    const totalAppearances = entityRecords.reduce((s, r) => s + r.appearances, 0);
    const firstYear = Math.min(...entityRecords.map((r) => r.firstYear));
    sections.push({
      competition: comp,
      title: COMP_HISTORY_LABELS[comp] ?? comp,
      totalAppearances,
      firstYear,
      entityRecords,
    });
  }

  return sections;
}
