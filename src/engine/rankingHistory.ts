import type { Nation, TimelineState, Tournament, RankingSnapshot } from '../types';
import { computeFifaRankingScores } from './seeding';

/** Same worldwide FIFA-points ordering as World Rankings; filters never affect rank. */
export function makeRankingSnapshot(nations: Record<string, Nation>, year: number, tournaments: Tournament[]): RankingSnapshot {
  const { scores } = computeFifaRankingScores(nations, year, tournaments);
  const ranked = Object.values(nations).filter(n => n.active)
    .sort((a,b) => scores[b.id] - scores[a.id] || b.elo - a.elo || a.id.localeCompare(b.id));
  return { year, ranks: Object.fromEntries(ranked.map((n,i) => [n.id,i+1])) };
}

/** Record the end of the season before affiliation changes or annual Elo drift. */
export function recordRankingYear(state: TimelineState, year: number): RankingSnapshot[] {
  const snapshot = makeRankingSnapshot(state.nations,year,state.tournaments);
  return [...(state.rankingHistory ?? []).filter(s => s.year < year), snapshot];
}
