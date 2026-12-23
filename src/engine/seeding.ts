import {
  CompetitionType,
  Confederation,
  DrawPot,
  Match,
  Nation,
  NationsLeagueStandings,
  QualificationZone,
  Tournament,
  TournamentGroup,
} from '../types';
import { getHistoricalEraTargetElo } from '../data/historicalStrengths';

export type SeedingSystemId =
  | 'UEFA_COEFF_40_40_20'
  | 'UEFA_PPG_2CYCLE'
  | 'UEFA_UNL_RANKING'
  | 'UEFA_QUAL_OVERALL'
  | 'FIFA_WC_HISTORICAL_HYBRID'
  | 'FIFA_RANKING_GEO_POTS'
  | 'FIFA_RANKING'
  | 'CAF_3EDITION_AFCON'
  | 'AFC_PREV_CUP'
  | 'CONCACAF_INDEX'
  | 'CONMEBOL_LEGACY'
  | 'EARLY_COMMITTEE_SEEDS'
  | 'REGIONAL_POTS_CLASSIC';

export type SeedingPhase =
  | 'QUAL_R1'
  | 'QUAL_NEXT_ROUND'
  | 'QUAL_PLAYOFF'
  | 'IC_PLAYOFF'
  | 'FINALS';

export interface SeedingResult {
  systemId: SeedingSystemId;
  label: string;
  metricShort: string;
  scores: Record<string, number>;
  formatted: Record<string, string>;
  useGeographicalPots?: boolean;
  useEarlyCommitteeSeeds?: boolean;
  includeDefendingChampPot1?: boolean;
}

export interface ResolveSeedingParams {
  competitionType: CompetitionType;
  year: number;
  phase: SeedingPhase;
  confederation?: Confederation;
  nations: Record<string, Nation>;
  completedTournaments?: Tournament[];
  currentTournament?: Tournament;
  currentZone?: QualificationZone;
  linkedNationsLeague?: NationsLeagueStandings;
}

export function collectTournamentMatchesForNation(t: Tournament, nationId: string): Match[] {
  const out: Match[] = [];
  const pushFromGroups = (groups?: TournamentGroup[]) => {
    if (!groups) return;
    for (const g of groups) {
      for (const m of g.matches) {
        if (m.played && (m.homeId === nationId || m.awayId === nationId)) {
          out.push(m);
        }
      }
    }
  };
  if (t.qualificationZones) {
    for (const z of t.qualificationZones) {
      for (const cr of z.completedRounds ?? []) {
        pushFromGroups(cr.groups);
      }
      pushFromGroups(z.groups);
    }
  }
  if (t.playoffMatches) {
    for (const m of t.playoffMatches) {
      if (m.played && (m.homeId === nationId || m.awayId === nationId)) {
        out.push(m);
      }
    }
  }
  pushFromGroups(t.firstStageGroups);
  pushFromGroups(t.groups);
  if (t.knockoutMatches) {
    for (const m of t.knockoutMatches) {
      if (m.played && (m.homeId === nationId || m.awayId === nationId)) {
        out.push(m);
      }
    }
  }
  return out.filter(m=>!m.resolution&&!m.sharedFrom).flatMap(m=>m.replay?[m,m.replay]:[m]);
}

function collectZoneMatchesForNation(zone: QualificationZone, nationId: string): Match[] {
  const out: Match[] = [];
  for (const cr of zone.completedRounds ?? []) {
    for (const g of cr.groups) {
      for (const m of g.matches) {
        if (m.played && (m.homeId === nationId || m.awayId === nationId)) {
          out.push(m);
        }
      }
    }
  }
  for (const g of zone.groups) {
    for (const m of g.matches) {
      if (m.played && (m.homeId === nationId || m.awayId === nationId)) {
        out.push(m);
      }
    }
  }
  return out;
}

function getUefaMatchPoints(
  m: Match,
  nationId: string,
  competitionType: CompetitionType
): number {
  const isHome = m.homeId === nationId;
  const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
  const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;

  let pts = 10000;
  if (m.decidedBy === 'PENS' && m.winnerId) {
    pts += m.winnerId === nationId ? 20000 : 10000;
  } else if (gf > ga) {
    pts += 30000;
  } else if (gf === ga) {
    pts += 10000;
  }

  pts += 501 * gf - 500 * ga;

  if (m.stage === 'PLAYOFF') {
    pts += 6000;
  } else if (m.stage === 'GROUP') {
    pts += competitionType === 'EUROS' ? 9000 : 6000;
  } else if (m.stage === 'R16') {
    pts += 9000;
  } else if (m.stage === 'QF') {
    pts += 18000;
  } else if (m.stage === 'SF') {
    pts += 28000;
  } else if (m.stage === 'THIRD') {
    pts += 18000;
  } else if (m.stage === 'FINAL') {
    pts += 38000;
  }

  return pts;
}

function synthesizeUefaCycleAvg(nation: Nation, cycleYear: number): number {
  const cycleElo = getHistoricalEraTargetElo(nation.id, cycleYear) ?? nation.elo;
  const norm = Math.max(0, Math.min(1, (cycleElo - 1200) / 900));
  return Math.round(13500 + norm * 27500);
}

function findPriorCycleTournament(
  completedTournaments: Tournament[],
  type: CompetitionType,
  targetYear: number
): Tournament | undefined {
  return (
    completedTournaments.find((t) => t.type === type && t.year === targetYear) ??
    completedTournaments
      .filter((t) => t.type === type && t.year < targetYear + 2 && t.year >= targetYear - 2)
      .sort((a, b) => Math.abs(a.year - targetYear) - Math.abs(b.year - targetYear))[0]
  );
}

export function computeUefaCoefficient40_40_20(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[] = [],
  options?: {
    competitionType?: CompetitionType;
    phase?: SeedingPhase;
    currentTournament?: Tournament;
    currentZone?: QualificationZone;
  }
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};
  const phase = options?.phase ?? 'QUAL_R1';
  const compType = options?.competitionType ?? 'EUROS';

  const isInCycle = phase === 'QUAL_PLAYOFF' || phase === 'FINALS';

  const cycle1Type: CompetitionType = isInCycle
    ? compType
    : compType === 'EUROS'
      ? 'WORLD_CUP'
      : 'EUROS';
  const cycle1Year = isInCycle ? year : year - 2;
  const cycle2Type: CompetitionType = cycle1Type === 'EUROS' ? 'WORLD_CUP' : 'EUROS';
  const cycle2Year = isInCycle ? year - 2 : year - 4;
  const cycle3Type: CompetitionType = cycle1Type;
  const cycle3Year = isInCycle ? year - 4 : year - 6;

  const t2 = findPriorCycleTournament(completedTournaments, cycle2Type, cycle2Year);
  const t3 = findPriorCycleTournament(completedTournaments, cycle3Type, cycle3Year);
  const t1Fallback = !isInCycle
    ? findPriorCycleTournament(completedTournaments, cycle1Type, cycle1Year)
    : undefined;

  for (const [id, nat] of Object.entries(nations)) {
    // Cycle 1 (40%)
    let c1Matches: Match[] = [];
    if (isInCycle) {
      if (options?.currentZone) {
        c1Matches = collectZoneMatchesForNation(options.currentZone, id);
      } else if (options?.currentTournament) {
        c1Matches = collectTournamentMatchesForNation(options.currentTournament, id);
      }
    } else if (t1Fallback) {
      c1Matches = collectTournamentMatchesForNation(t1Fallback, id);
    }
    const c1 =
      c1Matches.length > 0
        ? c1Matches.reduce((s, m) => s + getUefaMatchPoints(m, id, cycle1Type), 0) / c1Matches.length
        : synthesizeUefaCycleAvg(nat, cycle1Year);

    // Cycle 2 (40%)
    const c2Matches = t2 ? collectTournamentMatchesForNation(t2, id) : [];
    const c2 =
      c2Matches.length > 0
        ? c2Matches.reduce((s, m) => s + getUefaMatchPoints(m, id, cycle2Type), 0) / c2Matches.length
        : synthesizeUefaCycleAvg(nat, cycle2Year);

    // Cycle 3 (20%)
    const c3Matches = t3 ? collectTournamentMatchesForNation(t3, id) : [];
    const c3 =
      c3Matches.length > 0
        ? c3Matches.reduce((s, m) => s + getUefaMatchPoints(m, id, cycle3Type), 0) / c3Matches.length
        : synthesizeUefaCycleAvg(nat, cycle3Year);

    const total = Math.round(0.4 * c1 + 0.4 * c2 + 0.2 * c3);
    scores[id] = total;
    formatted[id] = total.toLocaleString('en-US');
  }

  return { scores, formatted };
}

function computeUefaClassicPpg(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[],
  currentZone?: QualificationZone,
  currentTournament?: Tournament
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};

  const priorMajor = completedTournaments
    .filter((t) => (t.type === 'EUROS' || t.type === 'WORLD_CUP') && t.year < year)
    .sort((a, b) => b.year - a.year)
    .slice(0, 2);

  for (const [id, nat] of Object.entries(nations)) {
    let pts = 0;
    let games = 0;

    const addMatches = (matches: Match[]) => {
      for (const m of matches) {
        if (!m.played || (m.stage !== 'QUAL' && m.stage !== 'PLAYOFF')) continue;
        const isHome = m.homeId === id;
        const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
        const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
        games += 1;
        if (gf > ga) pts += 3;
        else if (gf === ga) pts += 1;
      }
    };

    if (currentZone) addMatches(collectZoneMatchesForNation(currentZone, id));
    else if (currentTournament) addMatches(collectTournamentMatchesForNation(currentTournament, id));

    for (const t of priorMajor) {
      addMatches(collectTournamentMatchesForNation(t, id));
    }

    let ppg: number;
    if (games >= 4) {
      ppg = pts / games;
    } else {
      const targetElo = getHistoricalEraTargetElo(id, year) ?? nat.elo;
      const norm = Math.max(0, Math.min(1, (targetElo - 1100) / 1000));
      const synthPpg = 0.35 + norm * 2.3;
      ppg = games > 0 ? (pts / games) * 0.5 + synthPpg * 0.5 : synthPpg;
    }
    const rounded = Math.round(ppg * 100) / 100;
    scores[id] = Math.round(rounded * 10000) + Math.round(nat.elo) * 0.01;
    formatted[id] = rounded.toFixed(2);
  }

  return { scores, formatted };
}

function computeUefaQualOverallScores(
  nations: Record<string, Nation>,
  year: number,
  currentTournament?: Tournament
): { scores: Record<string, number>; formatted: Record<string, string> } | null {
  const zones = currentTournament?.qualificationZones;
  if (!zones || zones.length === 0) return null;

  const uefaZone = zones.find((z) => z.confederation === 'UEFA') ?? zones[0];
  const r1Groups =
    uefaZone.completedRounds?.find((r) => r.round === 1)?.groups ?? uefaZone.groups;
  if (!r1Groups || r1Groups.length === 0) return null;

  const minGroupSize = Math.min(...r1Groups.map((g) => g.nationIds.length));
  const stats = new Map<string, { pts: number; gd: number; gf: number; games: number }>();

  for (const g of r1Groups) {
    // Identify excluded bottom teams if group has more teams than minGroupSize
    const excluded = new Set<string>();
    if (g.nationIds.length > minGroupSize) {
      const tbl = new Map<string, { pts: number; gd: number; gf: number }>();
      for (const nid of g.nationIds) tbl.set(nid, { pts: 0, gd: 0, gf: 0 });
      for (const m of g.matches) {
        if (!m.played || !m.homeId || !m.awayId || m.homeScore === null || m.awayScore === null) continue;
        const h = tbl.get(m.homeId);
        const a = tbl.get(m.awayId);
        if (!h || !a) continue;
        h.gf += m.homeScore;
        h.gd += m.homeScore - m.awayScore;
        a.gf += m.awayScore;
        a.gd += m.awayScore - m.homeScore;
        if (m.homeScore > m.awayScore) h.pts += 3;
        else if (m.awayScore > m.homeScore) a.pts += 3;
        else {
          h.pts += 1;
          a.pts += 1;
        }
      }
      const ordered = [...tbl.entries()].sort(
        (x, y) => y[1].pts - x[1].pts || y[1].gd - x[1].gd || y[1].gf - x[1].gf
      );
      for (let i = minGroupSize; i < ordered.length; i++) {
        excluded.add(ordered[i][0]);
      }
    }

    for (const nid of g.nationIds) {
      if (!stats.has(nid)) stats.set(nid, { pts: 0, gd: 0, gf: 0, games: 0 });
    }
    for (const m of g.matches) {
      if (!m.played || !m.homeId || !m.awayId || m.homeScore === null || m.awayScore === null) continue;
      if (excluded.has(m.homeId) || excluded.has(m.awayId)) continue;
      const h = stats.get(m.homeId);
      const a = stats.get(m.awayId);
      if (h) {
        h.games += 1;
        h.gf += m.homeScore;
        h.gd += m.homeScore - m.awayScore;
        if (m.homeScore > m.awayScore) h.pts += 3;
        else if (m.homeScore === m.awayScore) h.pts += 1;
      }
      if (a) {
        a.games += 1;
        a.gf += m.awayScore;
        a.gd += m.awayScore - m.homeScore;
        if (m.awayScore > m.homeScore) a.pts += 3;
        else if (m.homeScore === m.awayScore) a.pts += 1;
      }
    }
  }

  const anyGames = [...stats.values()].some((s) => s.games > 0);
  if (!anyGames) return null;

  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};
  for (const [id, nat] of Object.entries(nations)) {
    const st = stats.get(id);
    if (st && st.games > 0) {
      const ppg = st.pts / st.games;
      const gdPg = st.gd / st.games;
      const gfPg = st.gf / st.games;
      scores[id] = Math.round(ppg * 10000 + gdPg * 100 + gfPg);
      formatted[id] = `${ppg.toFixed(2)} PPG`;
    } else {
      // Auto-qualified hosts or direct entrants get a top-tier score tied to Elo
      const fallback = 25000 + Math.round(nat.elo);
      scores[id] = fallback;
      formatted[id] = year >= 2020 ? 'Host/Auto' : `${Math.round(nat.elo)}`;
    }
  }

  return { scores, formatted };
}

export function computeFifaRankingScores(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[] = []
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};
  const isSumEra = year >= 2018;
  const recent = completedTournaments.filter((t) => (t.type !== 'CUSTOM' || t.customConfig?.affectRatings !== false) && t.year >= year - 4 && t.year <= year);

  for (const [id, nat] of Object.entries(nations)) {
    let perfSum = 0;
    let weightSum = 0;

    for (const t of recent) {
      const age = Math.max(0, year - t.year);
      const w = age === 0 ? 1.0 : age === 1 ? 0.5 : age === 2 ? 0.3 : 0.2;
      const matches = collectTournamentMatchesForNation(t, id);
      if (matches.length === 0) continue;

      let tPts = 0;
      for (const m of matches) {
        const isHome = m.homeId === id;
        const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
        const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
        const stageBonus =
          m.stage === 'FINAL' || m.stage === 'SF'
            ? 1.5
            : m.stage === 'QF' || m.stage === 'R16'
              ? 1.25
              : 1.0;
        if (gf > ga) tPts += 3 * stageBonus;
        else if (gf === ga) tPts += 1 * stageBonus;
      }

      let finishBonus = 0;
      if (t.championId === id) finishBonus = t.type === 'WORLD_CUP' ? 18 : 10;
      else if (t.runnerUpId === id) finishBonus = t.type === 'WORLD_CUP' ? 12 : 6;
      else if (t.thirdPlaceId === id) finishBonus = t.type === 'WORLD_CUP' ? 8 : 4;

      const avgMatchScore = tPts / matches.length - 1.3; // centered around ~1.3 PPG
      perfSum += w * (avgMatchScore * 12 + finishBonus);
      weightSum += w;
    }

    const rawBonus = weightSum > 0 ? perfSum / Math.max(1, weightSum * 0.65) : 0;
    const clampedBonus = isSumEra
      ? Math.max(-20, Math.min(30, rawBonus * 0.6))
      : Math.max(-35, Math.min(55, rawBonus));

    const pts = Math.round(nat.elo + clampedBonus);
    scores[id] = pts;
    formatted[id] = String(pts);
  }

  return { scores, formatted };
}

function getFinishTier(t: Tournament, nationId: string): number {
  if (t.championId === nationId) return 32;
  if (t.runnerUpId === nationId) return 26;
  if (t.thirdPlaceId === nationId) return 20;
  const ko = t.knockoutMatches.filter((m) => m.played && (m.homeId === nationId || m.awayId === nationId));
  if (ko.some((m) => m.stage === 'SF')) return 20;
  if (ko.some((m) => m.stage === 'QF')) return 14;
  if (ko.some((m) => m.stage === 'R16')) return 9;
  if (t.participantIds.includes(nationId)) return 4;
  return 0;
}

function computeWcHistoricalHybridScores(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[]
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const pastWcs = completedTournaments
    .filter((t) => t.type === 'WORLD_CUP' && t.year < year)
    .sort((a, b) => b.year - a.year)
    .slice(0, 3);
  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};
  const weights = [3, 2, 1];

  for (const [id, nat] of Object.entries(nations)) {
    let wcPts = 0;
    let wcWeight = 0;
    pastWcs.forEach((wc, idx) => {
      const w = weights[idx] ?? 1;
      wcPts += getFinishTier(wc, id) * w;
      wcWeight += w;
    });
    const wcAvg = wcWeight > 0 ? wcPts / wcWeight : 0;
    const baseFifa = fifa.scores[id] ?? nat.elo;
    const hybrid = Math.round(baseFifa * 0.65 + wcAvg * 22);
    scores[id] = hybrid;
    formatted[id] = `${Math.round(baseFifa)}`;
  }

  return { scores, formatted };
}

function computeCaf3EditionScores(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[]
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const pastAfcons = completedTournaments
    .filter((t) => t.type === 'AFCON' && t.year < year)
    .sort((a, b) => b.year - a.year)
    .slice(0, 3);
  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  const weights = [3, 2, 1];
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};

  const getAfconPts = (t: Tournament, nid: string): number => {
    if (t.championId === nid) return 7;
    if (t.runnerUpId === nid) return 5;
    if (t.thirdPlaceId === nid) return 3;
    const ko = t.knockoutMatches.filter((m) => m.played && (m.homeId === nid || m.awayId === nid));
    if (ko.some((m) => m.stage === 'SF')) return 3;
    if (ko.some((m) => m.stage === 'QF')) return 2;
    if (t.participantIds.includes(nid)) return 1;
    return 0;
  };

  for (const [id, nat] of Object.entries(nations)) {
    let totalPts = 0;
    if (pastAfcons.length > 0) {
      pastAfcons.forEach((t, idx) => {
        totalPts += getAfconPts(t, id) * (weights[idx] ?? 1);
      });
    } else {
      const targetElo = getHistoricalEraTargetElo(id, year) ?? nat.elo;
      const norm = Math.max(0, Math.min(1, (targetElo - 1250) / 650));
      totalPts = Math.round(norm * 30 * 2) / 2;
    }
    const tiebreak = (fifa.scores[id] ?? nat.elo) * 0.001;
    scores[id] = totalPts + tiebreak;
    formatted[id] = `${totalPts.toFixed(1)} pts`;
  }

  return { scores, formatted };
}

function computeAfcPrevCupScores(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[]
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const prevAsianCup = completedTournaments
    .filter((t) => t.type === 'ASIAN_CUP' && t.year < year)
    .sort((a, b) => b.year - a.year)[0];
  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};

  for (const [id, nat] of Object.entries(nations)) {
    let bonus = 0;
    if (prevAsianCup) {
      if (prevAsianCup.championId === id) bonus = 400;
      else if (prevAsianCup.runnerUpId === id) bonus = 300;
      else if (prevAsianCup.thirdPlaceId === id) bonus = 220;
      else if (prevAsianCup.knockoutMatches.some((m) => m.stage === 'QF' && (m.homeId === id || m.awayId === id)))
        bonus = 140;
      else if (prevAsianCup.participantIds.includes(id)) bonus = 70;
    }
    const val = Math.round((fifa.scores[id] ?? nat.elo) + bonus);
    scores[id] = val;
    formatted[id] = String(val);
  }

  return { scores, formatted };
}

function computeConcacafIndexScores(
  nations: Record<string, Nation>,
  year: number,
  completedTournaments: Tournament[]
): { scores: Record<string, number>; formatted: Record<string, string> } {
  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  const recentGold = completedTournaments
    .filter((t) => (t.type === 'GOLD_CUP' || t.type === 'NATIONS_LEAGUE') && t.year >= year - 4 && t.year < year);
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};

  for (const [id, nat] of Object.entries(nations)) {
    let bonus = 0;
    for (const t of recentGold) {
      if (t.championId === id) bonus += 45;
      else if (t.runnerUpId === id) bonus += 25;
      else if (t.thirdPlaceId === id) bonus += 15;
    }
    const val = Math.round((fifa.scores[id] ?? nat.elo) + bonus);
    scores[id] = val;
    formatted[id] = `${val.toLocaleString('en-US')} pts`;
  }

  return { scores, formatted };
}

function computeUnlRankingScores(
  nations: Record<string, Nation>,
  year: number,
  linkedNationsLeague?: NationsLeagueStandings,
  completedTournaments: Tournament[] = []
): { scores: Record<string, number>; formatted: Record<string, string> } | null {
  if (!linkedNationsLeague || linkedNationsLeague.overallRanking.length === 0) return null;
  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  const scores: Record<string, number> = {};
  const formatted: Record<string, string> = {};
  const rankIdx = new Map<string, number>();
  linkedNationsLeague.overallRanking.forEach((id, idx) => rankIdx.set(id, idx + 1));

  for (const [id, nat] of Object.entries(nations)) {
    const r = rankIdx.get(id);
    if (r !== undefined) {
      scores[id] = 100000 - r * 100;
      formatted[id] = `UNL #${r}`;
    } else {
      scores[id] = Math.round(fifa.scores[id] ?? nat.elo);
      formatted[id] = String(Math.round(fifa.scores[id] ?? nat.elo));
    }
  }

  return { scores, formatted };
}

export function resolveSeedingSystem(params: ResolveSeedingParams): SeedingResult {
  const {
    competitionType,
    year,
    phase,
    confederation,
    nations,
    completedTournaments = [],
    currentTournament,
    currentZone,
    linkedNationsLeague,
  } = params;

  if (year <= 1958) {
    const scores: Record<string, number> = {};
    const formatted: Record<string, string> = {};
    for (const [id, nat] of Object.entries(nations)) {
      scores[id] = Math.round(nat.elo);
      formatted[id] = String(Math.round(nat.elo));
    }
    return {
      systemId: 'EARLY_COMMITTEE_SEEDS',
      label: 'Committee Top Seeds + Open Unseeded Draw (1930–1958)',
      metricShort: 'Seed Elo',
      scores,
      formatted,
      useEarlyCommitteeSeeds: true,
      includeDefendingChampPot1: phase === 'FINALS',
    };
  }

  if (competitionType === 'WORLD_CUP' && phase === 'FINALS') {
    if (year <= 1986) {
      const scores: Record<string, number> = {};
      const formatted: Record<string, string> = {};
      for (const [id, nat] of Object.entries(nations)) {
        scores[id] = Math.round(nat.elo);
        formatted[id] = String(Math.round(nat.elo));
      }
      return {
        systemId: 'REGIONAL_POTS_CLASSIC',
        label: 'Seeded Pot 1 + Geographical / Strength Pots (1962–1986)',
        metricShort: 'Strength',
        scores,
        formatted,
        useGeographicalPots: true,
        includeDefendingChampPot1: true,
      };
    }
    if (year <= 2006) {
      const res = computeWcHistoricalHybridScores(nations, year, completedTournaments);
      return {
        systemId: 'FIFA_WC_HISTORICAL_HYBRID',
        label: 'WC Historical Results + FIFA Ranking Hybrid (Geo Pots)',
        metricShort: 'FIFA/WC',
        scores: res.scores,
        formatted: res.formatted,
        useGeographicalPots: true,
        includeDefendingChampPot1: year <= 2002,
      };
    }
    if (year <= 2014) {
      const res = computeFifaRankingScores(nations, year, completedTournaments);
      return {
        systemId: 'FIFA_RANKING_GEO_POTS',
        label: 'FIFA World Ranking Pot 1 + Geographical Pots 2–4',
        metricShort: 'FIFA Pts',
        scores: res.scores,
        formatted: res.formatted,
        useGeographicalPots: true,
        includeDefendingChampPot1: false,
      };
    }
    const res = computeFifaRankingScores(nations, year, completedTournaments);
    return {
      systemId: 'FIFA_RANKING',
      label: 'FIFA World Ranking Seeded Pots (Pot 1–4)',
      metricShort: 'FIFA Pts',
      scores: res.scores,
      formatted: res.formatted,
      useGeographicalPots: false,
      includeDefendingChampPot1: false,
    };
  }

  if (competitionType === 'EUROS') {
    if (year >= 1998 && year <= 2008) {
      const res = computeUefaClassicPpg(
        nations,
        year,
        completedTournaments,
        currentZone,
        currentTournament
      );
      return {
        systemId: 'UEFA_PPG_2CYCLE',
        label: 'UEFA 2-Cycle Points-Per-Game Coefficient',
        metricShort: 'PPG',
        scores: res.scores,
        formatted: res.formatted,
        includeDefendingChampPot1: phase === 'FINALS',
      };
    }
    if (year >= 2009 && year <= 2017) {
      const res = computeUefaCoefficient40_40_20(nations, year, completedTournaments, {
        competitionType,
        phase,
        currentTournament,
        currentZone,
      });
      return {
        systemId: 'UEFA_COEFF_40_40_20',
        label: 'UEFA National Team Coefficient (40/40/20)',
        metricShort: 'UEFA Coeff',
        scores: res.scores,
        formatted: res.formatted,
        includeDefendingChampPot1: phase === 'FINALS',
      };
    }
    if (year >= 2018) {
      if (phase === 'FINALS') {
        const overall = computeUefaQualOverallScores(nations, year, currentTournament);
        if (overall) {
          return {
            systemId: 'UEFA_QUAL_OVERALL',
            label: 'UEFA Euro Qualifying Overall Ranking Pots',
            metricShort: 'Qual PPG',
            scores: overall.scores,
            formatted: overall.formatted,
            includeDefendingChampPot1: false,
          };
        }
      } else {
        const unlRes = computeUnlRankingScores(
          nations,
          year,
          linkedNationsLeague,
          completedTournaments
        );
        if (unlRes) {
          return {
            systemId: 'UEFA_UNL_RANKING',
            label: 'UEFA Nations League Overall Ranking Pots',
            metricShort: 'UNL Rank',
            scores: unlRes.scores,
            formatted: unlRes.formatted,
          };
        }
      }
    }
  }

  if (competitionType === 'WORLD_CUP' && phase !== 'IC_PLAYOFF') {
    if (confederation === 'UEFA' && year >= 1998 && year <= 2008) {
      const res = computeUefaClassicPpg(
        nations,
        year,
        completedTournaments,
        currentZone,
        currentTournament
      );
      return {
        systemId: 'UEFA_PPG_2CYCLE',
        label: 'UEFA 2-Cycle Points-Per-Game Coefficient',
        metricShort: 'PPG',
        scores: res.scores,
        formatted: res.formatted,
      };
    }
    if (confederation === 'CONCACAF' && year >= 2018) {
      const res = computeConcacafIndexScores(nations, year, completedTournaments);
      return {
        systemId: 'CONCACAF_INDEX',
        label: 'CONCACAF Ranking Index Seeded Pots',
        metricShort: 'CONCACAF',
        scores: res.scores,
        formatted: res.formatted,
      };
    }
  }

  if (competitionType === 'AFCON') {
    if (phase === 'FINALS' && year >= 2012 && year <= 2019) {
      const res = computeCaf3EditionScores(nations, year, completedTournaments);
      return {
        systemId: 'CAF_3EDITION_AFCON',
        label: 'CAF 3-Edition AFCON Coefficient Pots',
        metricShort: 'CAF Pts',
        scores: res.scores,
        formatted: res.formatted,
        includeDefendingChampPot1: true,
      };
    }
    const fifa = computeFifaRankingScores(nations, year, completedTournaments);
    return {
      systemId: 'FIFA_RANKING',
      label: 'FIFA World Ranking Seeded Pots',
      metricShort: 'FIFA Pts',
      scores: fifa.scores,
      formatted: fifa.formatted,
      includeDefendingChampPot1: phase === 'FINALS',
    };
  }

  if (competitionType === 'ASIAN_CUP' && phase === 'FINALS' && year >= 2007 && year <= 2011) {
    const res = computeAfcPrevCupScores(nations, year, completedTournaments);
    return {
      systemId: 'AFC_PREV_CUP',
      label: 'AFC Previous Asian Cup + FIFA Ranking Pots',
      metricShort: 'AFC Pts',
      scores: res.scores,
      formatted: res.formatted,
    };
  }

  if (competitionType === 'GOLD_CUP' && year >= 2018) {
    const res = computeConcacafIndexScores(nations, year, completedTournaments);
    return {
      systemId: 'CONCACAF_INDEX',
      label: 'CONCACAF Ranking Index Seeded Pots',
      metricShort: 'CONCACAF',
      scores: res.scores,
      formatted: res.formatted,
      includeDefendingChampPot1: phase === 'FINALS',
    };
  }

  if (competitionType === 'COPA_AMERICA') {
    const fifa = computeFifaRankingScores(nations, year, completedTournaments);
    if (year < 2015) {
      return {
        systemId: 'CONMEBOL_LEGACY',
        label: 'CONMEBOL Seeded Pots (Host + Holder + Seeds)',
        metricShort: 'Seed Pts',
        scores: fifa.scores,
        formatted: fifa.formatted,
        includeDefendingChampPot1: true,
      };
    }
    return {
      systemId: 'FIFA_RANKING',
      label: 'FIFA World Ranking Seeded Pots',
      metricShort: 'FIFA Pts',
      scores: fifa.scores,
      formatted: fifa.formatted,
      includeDefendingChampPot1: true,
    };
  }

  const fifa = computeFifaRankingScores(nations, year, completedTournaments);
  return {
    systemId: 'FIFA_RANKING',
    label: 'FIFA World Ranking Seeded Pots',
    metricShort: 'FIFA Pts',
    scores: fifa.scores,
    formatted: fifa.formatted,
    includeDefendingChampPot1: false,
  };
}

export function buildGeographicalFinalsPots(
  nonPot1Teams: Nation[],
  groupCount: number,
  year: number,
  seeding: SeedingResult,
  getConfederation: (n: Nation, y: number) => Confederation
): { potSlices: Nation[][]; potLabels: string[] } {
  const byScoreDesc = (a: Nation, b: Nation) =>
    (seeding.scores[b.id] ?? b.elo) - (seeding.scores[a.id] ?? a.elo);

  const bandA = nonPot1Teams
    .filter((n) => {
      const c = getConfederation(n, year);
      return c === 'CAF' || c === 'CONMEBOL';
    })
    .sort(byScoreDesc);
  const bandB = nonPot1Teams
    .filter((n) => {
      const c = getConfederation(n, year);
      return c === 'AFC' || c === 'CONCACAF' || c === 'OFC';
    })
    .sort(byScoreDesc);
  const bandC = nonPot1Teams
    .filter((n) => getConfederation(n, year) === 'UEFA')
    .sort(byScoreDesc);

  const orderedPool = [...bandA, ...bandB, ...bandC];
  const remainingPots = Math.ceil(orderedPool.length / groupCount);
  const potSlices: Nation[][] = [];
  const potLabels: string[] = [];

  for (let p = 0; p < remainingPots; p++) {
    const slice = orderedPool.slice(p * groupCount, (p + 1) * groupCount);
    potSlices.push(slice);
    const confs = [...new Set(slice.map((n) => getConfederation(n, year)))];
    const confLabel = confs.length <= 3 ? confs.join(' / ') : 'Mixed Confederations';
    potLabels.push(`Pot ${p + 2} (${confLabel})`);
  }

  return { potSlices, potLabels };
}

export function attachPotMeta(pot: DrawPot, seeding?: SeedingResult): DrawPot {
  if (!seeding) return pot;
  const seedValues: Record<string, string> = {};
  for (const id of pot.nationIds) {
    if (seeding.formatted[id] !== undefined) {
      seedValues[id] = seeding.formatted[id];
    }
  }
  return {
    ...pot,
    seedValues,
    seedMetricLabel: seeding.metricShort,
  };
}
