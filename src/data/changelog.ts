export type UpdateLogTag = 'ENGINE' | 'SEEDING' | 'DATA' | 'UI' | 'FIX';

export interface UpdateLogItem {
  tag: UpdateLogTag;
  text: string;
}

export interface UpdateLogEntry {
  version: string;
  date: string;
  title: string;
  highlights: UpdateLogItem[];
}

export const CURRENT_APP_VERSION = '2.4.0';
export const UPDATE_LOG_STORAGE_KEY = 'chronicle_pitch_last_seen_version';

export const UPDATE_LOGS: UpdateLogEntry[] = [
  {
    version: '2.4.0',
    date: 'Dec 2026',
    title: 'Match Engine Calibration, Career Age Curves & Update Logs',
    highlights: [
      {
        tag: 'ENGINE',
        text: 'Recalibrated Elo-to-goal probability curve for realistic 100–250 Elo matchups (e.g. Brazil vs Scotland, Japan vs Saudi Arabia) while tightening 500+ Elo mismatches against fluke 0–0 extra-time upsets.',
      },
      {
        tag: 'ENGINE',
        text: 'Fixed squad-strength double-counting so player ratings and suspensions adjust match strength relative to each nation’s Elo baseline (±24 Elo max).',
      },
      {
        tag: 'DATA',
        text: 'Added dynamic Career Age-Curve scaling (aging veterans decline naturally in late career while prime stars keep peak OVR) and recalibrated over-inflated mid-tier & minnow squads in player_database.csv.',
      },
      {
        tag: 'FIX',
        text: 'Fixed Final headline score order when the away team lifts the trophy (now always displays winner’s score first, e.g. 2-1 AET instead of 1-2 AET).',
      },
      {
        tag: 'UI',
        text: 'Added this Update Logs panel with version acknowledgement tracking.',
      },
    ],
  },
  {
    version: '2.3.0',
    date: 'Dec 2026',
    title: 'Authentic Confederation & Era Pot Seeding Overhaul',
    highlights: [
      {
        tag: 'SEEDING',
        text: 'Implemented UEFA National Team Coefficient (40% current cycle + 40% prior WC + 20% prior Euro) for Euro 2012/2016 qualifiers, play-offs, and finals.',
      },
      {
        tag: 'SEEDING',
        text: 'Added FIFA World Ranking, Geographical World Cup Pots (1962–2014), CAF 3-Edition AFCON Points, CONCACAF Ranking Index, UNL Ranking, and Euro Qualifying Overall Ranking pots.',
      },
      {
        tag: 'FIX',
        text: 'Randomized home/away leg order for two-legged play-off ties and normalized 2nd/3rd-place rankings across unequal group sizes.',
      },
      {
        tag: 'UI',
        text: 'Surfaced seeding scores inside Draw Pot cards and added FIFA Pts & UEFA Coeff tabs in World Rankings.',
      },
    ],
  },
  {
    version: '2.2.0',
    date: 'Dec 2026',
    title: '10-Team H2H Matrix & Clickable Fixture Editor',
    highlights: [
      {
        tag: 'UI',
        text: 'Expanded H2H results matrix up to 12 teams (including 10-team CONMEBOL Qualifiers).',
      },
      {
        tag: 'UI',
        text: 'Made every H2H fixture cell clickable to open the Match Report, Score Editor, and Rematch modal.',
      },
    ],
  },
  {
    version: '2.1.0',
    date: 'Dec 2026',
    title: 'Historical Elo v6, Archive Games & Starting Page',
    highlights: [
      {
        tag: 'DATA',
        text: 'Comprehensive historical Elo recalibration across 1904–2026, Turkiye/Greece era updates, and expanded historical squads.',
      },
      {
        tag: 'UI',
        text: 'Added Starting Page configurator, Archive Games viewer, and compact non-scrolling group tables.',
      },
    ],
  },
];
