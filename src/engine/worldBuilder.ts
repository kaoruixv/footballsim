import { GeopoliticalEvent, Nation, TimelineState } from '../types';
import { createBaseNations, syncEraNationNames } from '../data/nations';
import { applyStartSaveEloSwing, calibrateNationsForYear } from '../data/historicalStrengths';
import { populateHistoricalTitlesBeforeYear } from '../data/historicalTitles';

// Historically accurate international football border & association transitions (1904-2010)
export const MASTER_HISTORICAL_EVENTS: GeopoliticalEvent[] = [
  {
    id: 'm_bohemia_expelled_1908',
    year: 1908,
    title: 'Bohemia Expelled from FIFA (Vienna Congress)',
    description:
      'At the 5th FIFA Congress in Vienna (June 1908), Bohemia’s membership is revoked following protests by the Austrian FA.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['bohemia'],
    spawnIds: [],
  },
  {
    id: 'm_ww1_1914',
    year: 1914,
    title: 'Outbreak of World War I',
    description: 'Europe plunges into conflict. Toggle OFF in the World Editor to simulate a peaceful "No WWI" timeline.',
    type: 'WAR_PAUSE',
    enabled: true,
    triggered: false,
  },
  {
    id: 'm_post_ww1_1918',
    year: 1918,
    title: 'Post-WWI European Football Reorganization',
    description:
      'Russian Empire dissolves after WWI. Austria and Hungary continue as separate national teams; Czechoslovakia joins FIFA in 1920, while Poland, Yugoslavia, Estonia, Latvia, and Lithuania affiliate in 1923.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['rus_emp'],
    spawnIds: [],
  },
  {
    id: 'm_ireland_split_1922',
    year: 1922,
    title: 'Partition of Irish Football',
    description: 'All-Ireland (IFA) splits into Northern Ireland (IFA) and the Republic of Ireland (FAI).',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['ireland_united'],
    spawnIds: ['n_ireland', 'ireland'],
  },
  {
    id: 'm_ussr_fifa_1946',
    year: 1946,
    title: 'Soviet Union Joins FIFA (1946)',
    description: 'The USSR affiliates with FIFA in 1946 (absorbing the Soviet republics, including the Baltic states annexed in 1940).',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: [
      'russia',
      'ukraine',
      'belarus',
      'georgia',
      'armenia',
      'azerbaijan',
      'kazakhstan',
      'uzbekistan',
      'lithuania',
      'latvia',
      'estonia',
      'moldova',
      'kyrgyzstan',
      'tajikistan',
      'turkmenistan',
    ],
    spawnIds: ['ussr'],
  },
  {
    id: 'm_anschluss_1938',
    year: 1938,
    title: 'Anschluss Suspends Austria (Optional WWII Event)',
    description: 'Optional WWII occupation event: disabled by default under the Legal Peacetime Borders policy so Austria retains continuous FIFA status.',
    type: 'DISSOLVE',
    enabled: false,
    triggered: false,
    targetIds: ['austria'],
    spawnIds: [],
  },
  {
    id: 'm_czech_occup_1939',
    year: 1939,
    title: 'Occupation of Czechoslovakia (Optional WWII Event)',
    description: 'Optional WWII occupation event: disabled by default under the Legal Peacetime Borders policy so Czechoslovakia remains active.',
    type: 'DISSOLVE',
    enabled: false,
    triggered: false,
    targetIds: ['czechoslovakia'],
    spawnIds: [],
  },
  {
    id: 'm_home_nations_withdraw_1928',
    year: 1928,
    title: 'Home Nations Withdraw from FIFA (1928–1946)',
    description:
      'England, Scotland, Wales, and Northern Ireland resign from FIFA over amateur payment rules. Toggle OFF to let the British Home Nations enter the early World Cups.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['england', 'scotland', 'wales', 'n_ireland'],
    banYears: 18,
  },
  {
    id: 'm_ww2_1940',
    year: 1940,
    title: 'World War II Suspends Global Play',
    description: 'Global conflict disrupts international tournaments. Toggle OFF to keep 1940s tournaments running.',
    type: 'WAR_PAUSE',
    enabled: true,
    triggered: false,
  },
  {
    id: 'm_baltic_annex_1940',
    year: 1940,
    title: 'Baltic States Absorbed into USSR',
    description: 'Estonia, Latvia, and Lithuania cease independent international play until 1991.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['estonia', 'latvia', 'lithuania'],
    spawnIds: [],
  },
  {
    id: 'm_post_ww2_restoration_1945',
    year: 1945,
    title: 'Post-WWII Restoration of Austria & Czechoslovakia (Optional)',
    description: 'Restores Austria and Czechoslovakia if optional WWII occupation events were enabled.',
    type: 'CREATE',
    enabled: false,
    triggered: false,
    spawnIds: ['austria', 'czechoslovakia'],
  },
  {
    id: 'm_dei_1945',
    year: 1945,
    title: 'Indonesian Independence',
    description: 'Dutch East Indies transitions into Indonesia.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['dutch_east_indies'],
    spawnIds: ['indonesia'],
  },
  {
    id: 'm_palestine_1948',
    year: 1948,
    title: 'End of Mandatory Palestine',
    description: 'Mandatory Palestine dissolves as Israel enters international play.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['mandatory_palestine'],
    spawnIds: ['israel'],
  },
  {
    id: 'm_germany_split_1949',
    year: 1949,
    title: 'Division of Germany',
    description: 'Germany splits into West Germany (FRG), East Germany (GDR), and Saarland.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['germany'],
    spawnIds: ['west_germany', 'east_germany', 'saarland'],
  },
  {
    id: 'm_magyars_1954',
    year: 1954,
    title: 'The Magical Magyars',
    description: 'Ferenc Puskas and Hungary revolutionize attacking football (+110 Elo).',
    type: 'ELO_SHIFT',
    enabled: true,
    triggered: false,
    targetIds: ['hungary'],
    eloDelta: 110,
  },
  {
    id: 'm_saarland_1956',
    year: 1956,
    title: 'Saarland Rejoins West Germany',
    description: 'Saarland integrates into the DFB (West Germany) after the Saar Treaty.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['saarland'],
    spawnIds: [],
  },
  {
    id: 'm_ghana_1957',
    year: 1957,
    title: 'Gold Coast Becomes Ghana',
    description: 'Gold Coast gains independence as Ghana.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['gold_coast'],
    spawnIds: ['ghana'],
  },
  {
    id: 'm_uar_1958',
    year: 1958,
    title: 'Formation of the United Arab Republic',
    description: 'Egypt and Syria unite as the United Arab Republic (won 1959 AFCON).',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['egypt', 'syria'],
    spawnIds: ['uar'],
  },
  {
    id: 'm_pele_1958',
    year: 1958,
    title: 'Rise of Joga Bonito',
    description: 'Pele and Garrincha elevate Brazil to global dominance (+120 Elo).',
    type: 'ELO_SHIFT',
    enabled: true,
    triggered: false,
    targetIds: ['brazil'],
    eloDelta: 120,
  },
  {
    id: 'm_syria_leaves_uar_1961',
    year: 1961,
    title: 'Syria Leaves the United Arab Republic',
    description: 'Syria exits the UAR and resumes its own national team; Egypt retains the UAR name until 1971.',
    type: 'CREATE',
    enabled: true,
    triggered: false,
    spawnIds: ['syria'],
  },
  {
    id: 'm_rsa_ban_1961',
    year: 1961,
    title: 'FIFA Suspends South Africa (Apartheid Era)',
    description: 'South Africa is suspended from FIFA (1961–1992). Toggle OFF in the World Editor for an alternate history.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['south_africa'],
    banYears: 31,
  },
  {
    id: 'm_malaysia_1963',
    year: 1963,
    title: 'Federation of Malaysia Formed',
    description: 'Malaya becomes Malaysia.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['malaya'],
    spawnIds: ['malaysia'],
  },
  {
    id: 'm_tanzania_1964',
    year: 1964,
    title: 'Tanganyika Becomes Tanzania',
    description: 'Tanganyika unites with Zanzibar to form Tanzania.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['tanganyika'],
    spawnIds: ['tanzania'],
  },
  {
    id: 'm_uar_end_1971',
    year: 1971,
    title: 'UAR Reverts to Egypt',
    description: 'The United Arab Republic ends as Egypt resumes its historical name.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['uar'],
    spawnIds: ['egypt'],
  },
  {
    id: 'm_zaire_1971',
    year: 1971,
    title: 'DR Congo Renamed Zaire',
    description: 'DR Congo competes internationally as Zaire.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['dr_congo'],
    spawnIds: ['zaire'],
  },
  {
    id: 'm_total_football_1974',
    year: 1974,
    title: 'Dutch Total Football',
    description: 'Johan Cruyff transforms the Netherlands (+115 Elo).',
    type: 'ELO_SHIFT',
    enabled: true,
    triggered: false,
    targetIds: ['netherlands'],
    eloDelta: 115,
  },
  {
    id: 'm_vietnam_1975',
    year: 1975,
    title: 'Reunification of Vietnam & Suriname / Benin Shifts',
    description: 'North & South Vietnam reunite; Dutch Guiana becomes Suriname; Dahomey becomes Benin.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['north_vietnam', 'south_vietnam', 'dutch_guiana', 'dahomey'],
    spawnIds: ['vietnam', 'suriname', 'benin'],
  },
  {
    id: 'm_zimbabwe_1980',
    year: 1980,
    title: 'Rhodesia Becomes Zimbabwe',
    description: 'Zimbabwe joins CAF and FIFA.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['rhodesia'],
    spawnIds: ['zimbabwe'],
  },
  {
    id: 'm_burkina_1984',
    year: 1984,
    title: 'Upper Volta Becomes Burkina Faso',
    description: 'Upper Volta is renamed Burkina Faso.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['upper_volta'],
    spawnIds: ['burkina_faso'],
  },
  {
    id: 'm_germany_reunify_1990',
    year: 1990,
    title: 'German & Yemeni Reunifications',
    description: 'West & East Germany reunite as Germany; North & South Yemen unite as Yemen.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['west_germany', 'east_germany', 'north_yemen', 'south_yemen'],
    spawnIds: ['germany', 'yemen'],
  },
  {
    id: 'm_ussr_1991',
    year: 1991,
    title: 'Dissolution of the Soviet Union',
    description: 'The USSR dissolves into 15 independent footballing nations.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['ussr'],
    spawnIds: [
      'russia',
      'ukraine',
      'belarus',
      'georgia',
      'armenia',
      'azerbaijan',
      'kazakhstan',
      'uzbekistan',
      'lithuania',
      'latvia',
      'estonia',
      'moldova',
      'kyrgyzstan',
      'tajikistan',
      'turkmenistan',
    ],
  },
  {
    id: 'm_yugo_1992',
    year: 1992,
    title: 'Breakup of Yugoslavia',
    description: 'Yugoslavia splits into FR Yugoslavia (Serbia & Montenegro), Croatia, Slovenia, Bosnia & Herzegovina, and North Macedonia.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['yugoslavia'],
    spawnIds: ['serbia_montenegro', 'croatia', 'slovenia', 'bosnia', 'north_macedonia'],
  },
  {
    id: 'm_czech_1993',
    year: 1993,
    title: 'Velvet Divorce of Czechoslovakia',
    description: 'Czechoslovakia splits peacefully into Czechia and Slovakia.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['czechoslovakia'],
    spawnIds: ['czechia', 'slovakia'],
  },
  {
    id: 'm_drc_1997',
    year: 1997,
    title: 'Zaire Becomes DR Congo',
    description: 'Zaire reverts to Democratic Republic of the Congo.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['zaire'],
    spawnIds: ['dr_congo'],
  },
  {
    id: 'm_scg_2006',
    year: 2006,
    title: 'Serbia & Montenegro Separate',
    description: 'Serbia and Montenegro split into independent associations.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['serbia_montenegro'],
    spawnIds: ['serbia', 'montenegro'],
  },
  {
    id: 'm_ant_2010',
    year: 2010,
    title: 'Dissolution of Netherlands Antilles',
    description: 'Netherlands Antilles dissolves; Curacao succeeds in CONCACAF.',
    type: 'DISSOLVE',
    enabled: true,
    triggered: false,
    targetIds: ['netherlands_antilles'],
    spawnIds: ['curacao'],
  },
  {
    id: 'm_russia_ban_2022',
    year: 2022,
    title: 'FIFA & UEFA Suspend Russia (2022)',
    description: 'Russia is suspended from FIFA & UEFA competitions. Toggle OFF in the World Editor to keep Russia active.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['russia'],
    banYears: 10,
  },
  {
    id: 'm_postww2_ban_1950',
    year: 1950,
    title: 'Germany & Japan Excluded (1950 World Cup)',
    description: 'Post-WWII FIFA exclusion keeps Germany and Japan out of 1950 World Cup qualifying.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['west_germany', 'germany', 'japan'],
    banYears: 1,
  },
  {
    id: 'm_mexico_ban_1988',
    year: 1988,
    title: 'Mexico Cachirules Ban (1988–1990)',
    description: 'FIFA bans Mexico for two years for fielding overage youth players, excluding them from 1990 World Cup.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['mexico'],
    banYears: 3,
  },
  {
    id: 'm_chile_ban_1990',
    year: 1990,
    title: 'Chile Maracanazo Ban (1990–1993)',
    description: 'FIFA bans Chile from the 1994 World Cup qualifiers following the Roberto Rojas flare incident.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['chile'],
    banYears: 4,
  },
  {
    id: 'm_yugoslavia_ban_1992',
    year: 1992,
    title: 'UN Sanctions Ban FR Yugoslavia (1992–1994)',
    description: 'UN sanctions exclude Yugoslavia / Serbia & Montenegro from Euro 1992 and 1994 World Cup qualifiers.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['yugoslavia', 'serbia_montenegro'],
    banYears: 3,
  },
  {
    id: 'm_indonesia_ban_2015',
    year: 2015,
    title: 'FIFA Suspends Indonesia (2015–2016)',
    description: 'Government interference leads to FIFA suspension during 2018 World Cup / 2019 Asian Cup qualifying.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['indonesia'],
    banYears: 2,
  },
  {
    id: 'm_kuwait_ban_2015',
    year: 2015,
    title: 'FIFA Suspends Kuwait (2015–2017)',
    description: 'Kuwait is suspended by FIFA and forfeits remaining 2018 World Cup qualifying fixtures.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['kuwait'],
    banYears: 3,
  },
  {
    id: 'm_north_korea_forfeit_2021',
    year: 2021,
    title: 'North Korea Withdraws from WCQ (2021)',
    description: 'North Korea withdraws from 2022 World Cup Asian qualifying; results declared void.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['north_korea'],
    banYears: 2,
  },
  {
    id: 'm_eritrea_forfeit_2023',
    year: 2023,
    title: 'Eritrea Withdraws from 2026 WCQ (2023)',
    description: 'Eritrea withdraws from 2026 FIFA World Cup qualifiers (CAF Group E) amid player defection concerns.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['eritrea'],
    banYears: 4,
  },
  {
    id: 'm_congo_ban_2025',
    year: 2025,
    title: 'FIFA Suspends Congo (2025)',
    description: 'FIFA suspends FECOFOOT over third-party interference during 2026 World Cup qualifying.',
    type: 'BAN_NATION',
    enabled: true,
    triggered: false,
    targetIds: ['congo'],
    banYears: 1,
  },
];

// Nations activate strictly by real fifaJoinYear (or historical predecessor windows)
const ACTIVE_BY_1904: Record<string, number> = {};

export function calibrateNationsForEra(nations: Record<string, Nation>, year: number): void {
  calibrateNationsForYear(nations, year);
}

export function createCustomYearState(
  rawYear: number,
  opts: { all211Immediate?: boolean; includeHistoricalBorders?: boolean; disableWw2?: boolean } = {}
): TimelineState {
  // Strictly enforce FIFA era launch window (1904-2027, including 2026 results)
  const startYear = Math.max(1904, Math.min(2027, Math.round(rawYear)));
  const allowAll211 = Boolean(opts.all211Immediate) && startYear >= 1993;
  const includeHistorical = opts.includeHistoricalBorders ?? !allowAll211;
  const nations = createBaseNations();

  if (allowAll211) {
    for (const nat of Object.values(nations)) {
      nat.active = !nat.isHistorical;
    }
    calibrateNationsForYear(nations, startYear);
  } else {
    const blocked = new Set<string>();
    if (includeHistorical) {
      for (const nat of Object.values(nations)) {
        if (!nat.isHistorical || nat.optionalHistorical) continue;
        const born = nat.foundedYear ?? nat.fifaJoinYear;
        const died = nat.dissolvedYear ?? 9999;
        if (born <= startYear && startYear < died && nat.fifaJoinYear <= startYear) {
          nat.active = true;
          (nat.constituentIds ?? []).forEach((cid) => {
            if (nat.id === 'ussr' && startYear < (opts.disableWw2 ? 1945 : 1940) && ['estonia', 'latvia', 'lithuania'].includes(cid)) {
              return;
            }
            if (nat.id === 'uar' && startYear >= 1961 && cid === 'syria') {
              return;
            }
            blocked.add(cid);
          });
        }
      }
      if (startYear >= 1961 && startYear < 1992 && nations['south_africa']) {
        nations['south_africa'].bannedUntilYear = 1992;
      }
      if (startYear >= 2022 && startYear < 2032 && nations['russia']) {
        nations['russia'].bannedUntilYear = 2032;
      }
      if (startYear === 1950 && !opts.disableWw2) {
        if (nations['west_germany']) nations['west_germany'].bannedUntilYear = 1951;
        if (nations['japan']) nations['japan'].bannedUntilYear = 1951;
      }
      if (startYear >= 1988 && startYear < 1991 && nations['mexico']) {
        nations['mexico'].bannedUntilYear = 1991;
      }
      if (startYear >= 1990 && startYear < 1994 && nations['chile']) {
        nations['chile'].bannedUntilYear = 1994;
      }
      if (startYear >= 1992 && startYear < 1995 && nations['serbia_montenegro']) {
        nations['serbia_montenegro'].bannedUntilYear = 1995;
      }
      if (startYear >= 2015 && startYear < 2017 && nations['indonesia']) {
        nations['indonesia'].bannedUntilYear = 2017;
      }
      if (startYear >= 2015 && startYear < 2018 && nations['kuwait']) {
        nations['kuwait'].bannedUntilYear = 2018;
      }
      if (startYear >= 2021 && startYear < 2023 && nations['north_korea']) {
        nations['north_korea'].bannedUntilYear = 2023;
      }
      if (startYear >= 2023 && startYear < 2027 && nations['eritrea']) {
        nations['eritrea'].bannedUntilYear = 2027;
      }
      if (startYear === 2025 && nations['congo']) {
        nations['congo'].bannedUntilYear = 2026;
      }
      if (startYear >= 1928 && startYear < 1946) {
        for (const hn of ['england', 'scotland', 'wales', 'n_ireland']) {
          if (nations[hn]) nations[hn].bannedUntilYear = 1946;
        }
      }
      if (startYear >= 1918 && startYear < 1946) {
        blocked.add('russia');
      }
      if (startYear >= (opts.disableWw2 ? 1945 : 1940) && startYear <= 1990) {
        blocked.add('estonia');
        blocked.add('latvia');
        blocked.add('lithuania');
      }
      if (startYear >= 1971 && startYear <= 1996) {
        blocked.add('dr_congo');
      }
      if (startYear < 1990) {
        blocked.add('yemen');
      }
      if (startYear >= 1945 && startYear <= 1989) {
        blocked.add('germany');
      }
    }

    for (const nat of Object.values(nations)) {
      if (nat.isHistorical) continue;
      if (blocked.has(nat.id)) continue;
      const effectiveStart = ACTIVE_BY_1904[nat.id] ?? nat.fifaJoinYear;
      if (effectiveStart <= startYear) {
        nat.active = true;
      }
    }

    // Safety invariant: no active historical nation may coexist with its constituents (e.g. Czechoslovakia with Czechia/Slovakia)
    for (const nat of Object.values(nations)) {
      if (!nat.active || !nat.isHistorical || !nat.constituentIds) continue;
      for (const cid of nat.constituentIds) {
        if (nat.id === 'ussr' && startYear < (opts.disableWw2 ? 1945 : 1940) && ['estonia', 'latvia', 'lithuania'].includes(cid)) continue;
        if (nat.id === 'uar' && startYear >= 1961 && cid === 'syria') continue;
        if (nations[cid]) nations[cid].active = false;
      }
    }

    calibrateNationsForYear(nations, startYear);
  }

  populateHistoricalTitlesBeforeYear(nations, startYear);
  syncEraNationNames(nations, startYear);
  applyStartSaveEloSwing(nations, 12);

  const events = includeHistorical
    ? MASTER_HISTORICAL_EVENTS.map(e => opts.disableWw2 && e.id === 'm_baltic_annex_1940' ? {...e,year:1945} : e).filter((e) => e.year > startYear).map((e) => ({
        ...e,
        triggered: false,
      }))
    : [];

  const activeCount = Object.values(nations).filter((n) => n.active).length;

  return {
    scenarioId: `custom_${startYear}`,
    scenarioName: allowAll211
      ? `${startYear}: Modern All-211 Multiverse`
      : `${startYear}: Historical Divergence`,
    startYear,
    currentYear: startYear,
    lastDriftYear: startYear,
    nations,
    events,
    tournaments: [],
    activeTournament: null,
    chronicle: [
      {
        id: `init_custom_${startYear}_${Date.now()}`,
        year: startYear,
        kind: 'MILESTONE',
        title: `Custom Timeline Started in ${startYear}`,
        summary: allowAll211
          ? `Launched in ${startYear} with all 211 modern FIFA nations active immediately.`
          : `Launched in ${startYear} with historically accurate associations & borders (${activeCount} active nations).`,
      },
    ],
    settings: {
      chaosLevel: 25,
      hostAdvantage: 48,
      goalRateMultiplier: 1.0,
      worldCupSize: activeCount >= 48 ? 48 : activeCount >= 32 ? 32 : activeCount >= 16 ? 16 : 8,
      useHistoricalSize: true,
      autoJoinByFifaYear: true,
      historicalDrift: 35,
      eraDisparityScaling: true,
      qualificationFormatMode: 'ERA_AUTO',
      strictCompetitionCycles: true,
      strengthDriftRate: 45,
      eloMeanReversion: true,
    },
  };
}
