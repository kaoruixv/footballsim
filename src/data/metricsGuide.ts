import { SimSettings } from '../types';

export interface MetricDoc {
  id: string;
  category: 'RATINGS' | 'MATCH_ENGINE' | 'PLAYERS' | 'GOVERNANCE';
  name: string;
  range: string;
  formula: string;
  summary: string;
  details: string[];
  liveSettingNote?: (s: SimSettings) => string;
}

export const METRICS_GUIDE: MetricDoc[] = [
  {
    id: 'elo_rating',
    category: 'RATINGS',
    name: 'World Elo Rating (R), Anti-Snowball Ceiling & Era Strength Drift',
    range: '800 – 2200 (Transfer damping > 1940)',
    formula: 'ΔR_transfer = rawΔ × max(0.22, 1 − ((R − 1940)/210) × 0.78) ; AnnualDrift = EraPullback + BoundaryDamping + GenWave',
    summary:
      'Measures each national team’s relative strength on a unified global scale while preventing infinite Elo snowballing. Wins by teams above 1940 transfer fewer Elo points from the losing side, and annual mean-reversion plus historical era gravity allow dynasties to rise and decline realistically.',
    details: [
      'Stage K-factors: Qualifiers = 24, Finals Group Stage = 30, Round of 32 / 16 = 36, Quarter-Final = 40, Semi-Final = 46, Final = 56 (capped at ±48 / ±56 per match).',
      'Soft Ceiling (>1940 Elo): gains by highly rated teams and the opponent’s corresponding losses scale down together, preserving the match rating pool.',
      'Annual mean reversion: teams far above or below their era strength move gradually toward it every year. Pullback is mild inside the era band and stronger outside it, allowing alternate golden generations. Default annual strength drift is 60%. The band widens after 2026.',
      'Match rating expectation accounts for live Elo changes even when pitch strength is held near the tournament-start snapshot.',
      'Squad quality contributes a maximum ±24 Elo, weighted by genuine recorded-player coverage. Synthetic placeholders cannot override historical team strength.',
      'Shootout results count as 0.75 (winner) / 0.25 (loser) in Expected vs. Actual.',
    ],
    liveSettingNote: (s) =>
      `Active: Anti-Snowball = ${s.eloMeanReversion !== false ? 'ON' : 'OFF'} · Drift Rate = ${s.strengthDriftRate ?? 60}%`,
  },
  {
    id: 'prestige_index',
    category: 'RATINGS',
    name: 'National Team Prestige Index (0–100)',
    range: '0 – 100 (5 Historical & Dynamic Pillars)',
    formula: 'Prestige = clamp(0, 100, Trophies(44) + WC_Pedigree(32) + Continental(11) + Hosting(3) + EloStature(18))',
    summary:
      'Measures global football renown rather than trophies alone—combining silverware, World Cup Finals appearances and deep runs, continental finals reached, tournament hosting renown, and current + historical Elo stature.',
    details: [
      '1. Trophies (max 44): World Cups (10 for first 2, 8 beyond), Euros/Copa América (4.5), AFCON/Asian/Gold/OFC (2.0), Olympics (1.5), Confed/Nations League/Finalissima (1.2), British Home (0.1).',
      '2. World Cup Pedigree (max 32): +1.25 per Finals appearance (max 16) + deep runs (+6.0 Finals Runner-Up, +4.0 Semi-Final, +2.0 Quarter-Final, max 18), including pre-year historical draws & simulated campaigns.',
      '3. Continental Pedigree (max 11): Euros appearances (+0.7, max 7) + major continental runners-up (+1.5, max 6) + simulated continental appearances (+0.5).',
      '4. Hosting Renown (max 3): Modest nod with strong diminishing returns — first World Cup solo host (+1.4) or co-host (+0.85), additional WCs (+0.35/+0.2, cap 2.3), and major continental hosts (+0.3 first, +0.1 additional, cap 0.7).',
      '5. Global Standing (max 18): Current Elo stature (0–12 above 1350) + top-3 historical era prominence up to timeline year (0–6 above 1480). Grants up to +22 Elo composure in Finals knockouts.',
    ],
  },
  {
    id: 'poisson_goals',
    category: 'MATCH_ENGINE',
    name: 'Dixon-Coles Likelihood Engine & Era Rulesets',
    range: '0 – 12+ goals per team',
    formula: 'Share_home = 1 / (1 + 10^(−ΔE_eff / 420)) ; (G_h, G_a) ~ DixonColes(T × Share_home, T × Share_away, ρ = −0.10/−0.12)',
    summary:
      'Calibrated so simulated win/draw/loss frequencies align closely with theoretical Elo likelihoods while reproducing authentic football scorelines via a 1997 Dixon-Coles low-score correlation grid and historical competition rule transitions.',
    details: [
      'Stage Tightness & Pedigree Composure: Finals groups (0.94x goals) and Knockouts (0.88x) play tighter than qualifiers; historic title-winners earn up to +22 Elo composure in Finals knockouts.',
      'Chasm Tail (Disparity ON): When Elo gap exceeds the era mismatch threshold, total expected goals and favorite share amplify smoothly for authentic 5–0 to 10–0 giant-vs-minnow routs.',
      'Points & Tiebreakers: 2 pts/win historically — switching to 3 pts/win at Copa América 1995 (not yet World Cup 1986/1990), World Cup 1994, and Euros/AFCON/Asian Cup/Gold Cup/Olympics 1996 (AFCON 1994 still 2 pts; British Home always 2). Goal Average (GF/GA) before 1970 -> Goal Difference from 1970+.',
      'Away Goals Rule & Knockout Deciders: Away Goals active 1965–2021 globally (abolished 2022+; retained in CAF/AFCON); Replay (RPL) <= 1970; Golden Goal (GG) strictly in real sudden-death editions (WC 1998/2002, Euros 1996/2000, Confed 1997–2003, Gold Cup 2000–2003, Olympics 1996/2000, Asian Cup 2000); Silver Goal (SG) at Euro 2004; Standard ET + Pens otherwise.',
    ],
    liveSettingNote: (s) =>
      `Active: Chaos = ${s.chaosLevel}% · Era Disparity = ${s.eraDisparityScaling !== false ? 'ON' : 'OFF'} · Goal Rate = ${s.goalRateMultiplier.toFixed(2)}x · Host Adv = +${s.hostAdvantage} Elo`,
  },
  {
    id: 'chaos_factor',
    category: 'MATCH_ENGINE',
    name: 'Chaos / Upset Factor',
    range: '0% (Chalk) – 95% (Wild Upsets)',
    formula: 'ΔE_eff = (E_home − E_away) × (1 − 0.65 × Chaos) ; Noise = ±(0.14 + 0.28 × Chaos)',
    summary:
      'Controls how tightly Elo favorites dominate versus how often underdog giant-killings occur.',
    details: [
      'Compresses the effective Elo gap between heavyweights and minnows.',
      'Widens matchday form variance (Noise) so hot underdogs can out-shoot favorites.',
      'Upset & Shock Draw Detection (Home-Advantage-Free): Compares raw pre-match Elo and National Team Prestige (without home/host advantage) — flagging pure Elo giant-killings, historic pedigree upsets when a low-prestige nation defeats a footballing superpower, and shock draws against heavy favorites, while treating top-contender clashes (e.g. Colombia vs Argentina) naturally.',
    ],
    liveSettingNote: (s) =>
      `Active: Chaos = ${s.chaosLevel}% -> Elo gap scaled to ${Math.round((1 - (s.chaosLevel / 100) * 0.65) * 100)}%`,
  },
  {
    id: 'xg_and_stats',
    category: 'MATCH_ENGINE',
    name: 'Expected Goals (xG), Possession & Shot Metrics',
    range: 'Poss: 28%–72% · xG: 0.05–5.50',
    formula: 'Poss_home = clamp(28, 72, 50 + ΔE_eff / 18 + noise) ; xG = max(0.45×G, 0.72×λ + 0.28×G + noise)',
    summary:
      'Every match generates coherent box-score statistics linked directly to the underlying Elo balance, Poisson λ, and realized goals. Editing a score recalculates xG, shots, scorers, and MOTM.',
    details: [
      'Total Shots scale with λ × 7.2 + possession share, guaranteed >= goals + 2.',
      'Shots on Target equal 32%–48% of total shots, guaranteed >= realized goals.',
      'Corners scale at ~38% of shots; Attendance scales by historical era (18k–82k).',
    ],
  },
  {
    id: 'motm_and_awards',
    category: 'PLAYERS',
    name: 'Man of the Match (MOTM), Golden Boot & Golden Ball',
    range: 'MOTM: 6.0 – 9.9',
    formula: 'Match rating starts at 6. Goals, assists, estimated saves, penalty stops and team defending contribute to the award. Goals conceded reduce the goalkeeper’s score.',
    summary:
      'Players from both teams can earn Man of the Match. Keeper saves use opposing shots on target less goals conceded.',
    details: [
      'Golden Boot ranks top Finals scorers (tiebreakers: Champion team -> Real historical player).',
      'Golden Ball selects the highest-impact player from the tournament Champion’s active squad.',
    ],
  },
  {
    id: 'player_ovr',
    category: 'PLAYERS',
    name: 'Player OVR & Superstate Inheritance',
    range: '52 – 99 OVR',
    formula: 'Generated OVR = clamp(52, 89, round(55 + 0.036 × (Elo − 1200) + rand(−3.6, +4.4)))',
    summary:
      'Every nation fields a 15-man era-locked squad (1 GK, 4 DF, 5 MF, 5 FW) combining curated real legends with deterministic cultural-pool players.',
    details: [
      'Real players appear strictly within their active international career window (eraStart <= year <= eraEnd).',
      'Multi-nation states and user-merged unions (e.g., Yugoslavia, USSR, Czechoslovakia, Iberian Union) automatically inherit real players from their constituentIds.',
      'Procedural players regenerate smoothly every 8-year epoch using 18 cultural name pools.',
    ],
  },
  {
    id: 'host_voting',
    category: 'GOVERNANCE',
    name: 'FIFA Congress Host Voting & Historical Drift',
    range: '0% (Historical) – 100% (Open Vote)',
    formula: 'Utility = SameConf(1.15) + Prestige + Freshness + Rotation(0.6) + HistGravity(4.5×(1−Drift)) + Lobby',
    summary:
      'Multi-round elimination voting across all active member associations to elect tournament hosts.',
    details: [
      'Up to four qualified bids are nominated. A documented host qualifies for its own edition.',
      'At 0% Historical Drift, real historical hosts carry +4.5 utility gravity and almost always win.',
      'At higher Drift (e.g. 50–100%), continental rotation, Elo prestige, and Congress lobbying frequently crown alternate hosts.',
    ],
    liveSettingNote: (s) => `Active: Historical Drift = ${s.historicalDrift}%`,
  },
  {
    id: 'qual_formats',
    category: 'GOVERNANCE',
    name: 'Era-Specific Qualification Formats & Playoff Bracket',
    range: '1904 – 9999 (Auto by Era or Manual Override)',
    formula: '1 (Host) + Σ ZoneDirectSlots + PlayoffSpots = TournamentSize',
    summary:
      'Qualification automatically adapts to the real historical era or can be overridden per campaign on the Tournament Launchpad.',
    details: [
      '1904–1938 World Cup: Regional 2–3 team mini-groups; World Cups in 1930 and earlier are direct-entry (no qualifiers).',
      '1939–1978 World Cup: Europe & South America home-and-away groups; 1966–1978 CAF two-legged knockout rounds -> Final 3-team double RR; Asia-Oceania 4 regional groups -> Final 4; CONCACAF Championship ties & pools + IC Playoff.',
      '1979–1994 World Cup (24T Expansion Era): 1982/1986 CAF pure two-legged knockout bracket (1990 ties -> 4x4 -> Final ties; 1994 9 groups -> 3x3 final); AFC 8 West/East groups -> zone semis & finals (1990/1994 6 groups -> Final 6); CONMEBOL 3 groups + PO; CONCACAF prelims -> 3x3 / 2x4 -> Final Group; UEFA 6 Top-2 groups.',
      '1960–1964 UEFA Euros: Two-legged knockout ties (with away goals tiebreaker) instead of large group tables.',
      '1995–2022 Modern 32T: CONMEBOL unified single round-robin league alongside UEFA/CAF/AFC/CONCACAF groups + 2-spot Inter-Confederation Playoffs.',
      '2023+ Expanded 48T: Real multi-round 2026 confederation pathways — AFC 4-round (R1 bottom-20 two-legged playoff + 26 byes -> 9x4 -> 3x6 -> R4 playoff groups), CONCACAF 3-round (R1 + 28 byes -> 6x5 -> 3x4), OFC 3-round, UEFA 12 groups + 4 playoff paths, CAF 9x6 + 4-team runners-up playoff, CONMEBOL 10-team league + 6-team IC Playoff.',
      'Tournament Expansion History (Era Auto): Finals sizes expand historically across eras — World Cup (16T -> 24T -> 32T -> 48T), Euros (4T -> 8T -> 16T -> 24T), AFCON & Asian Cup (4T -> 8T -> 12T -> 16T -> 24T), Gold Cup (8T -> 12T -> 16T).',
      'Confederation & Era Seeding Evolution: 1930–1958 uses Committee Pot 1 + Open Unseeded Draw; 1962–2014 World Cups use Seeded/FIFA Pot 1 + Geographical Pots 2–4 (2018+ uses full FIFA World Ranking Pots 1–4); Euro 2012/2016 Qualifiers, Play-Offs (with randomized leg order), and Finals use the UEFA National Team Coefficient (40% current cycle + 40% prior World Cup + 20% prior Euro points per game); Euro 2020+ uses Nations League Ranking for qualifiers and Qualifying Overall Ranking for Finals; AFCON 2012–2019 uses 3-edition AFCON points; Gold Cup/CONCACAF 2018+ uses the CONCACAF Ranking Index.',
      'Universal Historical Mode & Joint Hosting: Supports multi-nation bids & real co-hosts (e.g. 2002 KOR/JPN, 2026 USA/CAN/MEX, 2030 ESP/POR/MAR, 2028 UK/IRL Euros) plus authentic Wikipedia draws and Finals procedures for ALL played World Cups (1930–2022) and Euros (1960–2024): 1934/1938 Straight R16 Knockout, 1930 Winners-Only SF, 1950 4-team Final Round-Robin Group, 1974/1978 2x4 Second Group Stage, 1982 4x3 Second Group Stage, 1960–1976 4T Knockout Euros, and 1980 Euro Winners-to-Final.',
      'Historical Competition Cycles: Enforces real tournament schedules (WC 1930+ 4Y, Euros 1960+ 4Y, Olympics 4Y, AFCON/Gold Cup 2Y, Asian Cup/OFC 4Y, Confed Cup 1992–2017, British Home 1904–1984). Toggle Strict Historical Cycles OFF for Free Sandbox Calendar.',
    ],
    liveSettingNote: (s) =>
      `Format: ${s.qualificationFormatMode ?? 'ERA_AUTO'} · Strict Cycles: ${s.strictCompetitionCycles !== false ? 'ON' : 'OFF'}`,
  },
  {
    id: 'fifa_sync',
    category: 'GOVERNANCE',
    name: 'FIFA Affiliation Sync & Historical Borders',
    range: '1904 – 9999',
    formula: 'Active(N, Y) <=> (fifaJoinYear <= Y) && (N not in ActiveEmpire.constituentIds)',
    summary:
      'Controls when each of the 211 FIFA associations enters international play (starting from FIFA’s founding in 1904) while respecting historical federations, bans, and confederation switches.',
    details: [
      'Founding Era: Austria (FIFA 1905), Hungary (FIFA 1907, active 1902), Italy (FIFA 1905), England (1905), Scotland & Wales (1910), and Ireland IFA (1911) compete separately.',
      'Confederation Switches: Australia (OFC < 2006 -> AFC), Israel (AFC <= 1974 -> OFC -> UEFA 1991+), and Kazakhstan (AFC < 2002 -> UEFA).',
      'Border Timeline: USSR forms in 1924 while Estonia, Latvia, and Lithuania play independently until 1940; Syria exits UAR in 1961; South Africa suspended 1961–1992; Aruba joins separately in 1988.',
    ],
    liveSettingNote: (s) =>
      `Active: Auto-Join by FIFA Year = ${s.autoJoinByFifaYear ? 'ON' : 'OFF'}`,
  },
];
