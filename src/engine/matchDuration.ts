import type {Match} from '../types';

export function matchDuration(match: Pick<Match, 'decidedBy' | 'goals' | 'wentToExtraTime'>) {
  if (match.decidedBy === 'GOLDEN_GOAL') return Math.max(91, ...(match.goals ?? []).map(g => g.minute));
  if (match.decidedBy === 'SILVER_GOAL') return Math.max(105, ...(match.goals ?? []).map(g => g.minute));
  return match.wentToExtraTime ? 120 : 90;
}
