import type {Match} from '../types';

export function matchDuration(match: Pick<Match, 'decidedBy' | 'goals' | 'wentToExtraTime' | 'extraMinutes'>) {
  if (match.decidedBy === 'GOLDEN_GOAL') return Math.max(91, ...(match.goals ?? []).map(g => g.minute));
  if (match.decidedBy === 'SILVER_GOAL') return Math.max(105, ...(match.goals ?? []).map(g => g.minute));
  return match.wentToExtraTime ? 90+(match.extraMinutes??30) : 90;
}
