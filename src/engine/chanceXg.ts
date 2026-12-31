import type { GoalEvent, Match, MatchIncident, MatchStats, PenaltyKick } from '../types'

export interface ChanceXgBreakdown {
  openGoals: number[]
  saved: number[]
  wide: number[]
  penalties: number[]
  total: number
}

const PENALTY_XG_CENTS = 76

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value))
}

function hashUnit(key: string): number {
  let n = 2166136261
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619)
  n = (n + 0x6d2b79f5) | 0
  let x = Math.imul(n ^ (n >>> 15), 1 | n)
  x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

/**
 * Deterministic, RNG-stream-safe per-chance xG allocation for one team.
 * Uses integer hundredths (cents) so event sums equal full-time totals with zero drift.
 */
export function buildTeamChanceXg(
  salt: string,
  lambda: number,
  openPlayGoals: number,
  savedShots: number,
  wideShots: number,
  regulationPenalties: number
): ChanceXgBreakdown {
  const nonPenTotal = Math.max(0, openPlayGoals) + Math.max(0, savedShots) + Math.max(0, wideShots)
  // Mild quality scaling by team expected rate and shot volume damping so routs stay realistic.
  const quality = clamp(0.76 + 0.14 * clamp(lambda, 0.2, 4.5), 0.78, 1.24)
  const volumeDamp = nonPenTotal > 14 ? clamp(1 - (nonPenTotal - 14) * 0.018, 0.74, 1) : 1
  const scale = quality * volumeDamp

  const drawCents = (kind: string, index: number, lo: number, hi: number): number => {
    const u = hashUnit(`${salt}/${kind}/${index}`)
    const val = (lo + u * (hi - lo)) * scale
    return Math.max(1, Math.round(val * 100))
  }

  const openGoalCents = Array.from({ length: Math.max(0, openPlayGoals) }, (_, i) => drawCents('goal', i, 0.22, 0.42))
  const savedCents = Array.from({ length: Math.max(0, savedShots) }, (_, i) => drawCents('saved', i, 0.09, 0.18))
  const wideCents = Array.from({ length: Math.max(0, wideShots) }, (_, i) => drawCents('wide', i, 0.03, 0.07))
  const penCents = Array.from({ length: Math.max(0, regulationPenalties) }, () => PENALTY_XG_CENTS)

  const sumCents =
    openGoalCents.reduce((s, v) => s + v, 0) +
    savedCents.reduce((s, v) => s + v, 0) +
    wideCents.reduce((s, v) => s + v, 0) +
    penCents.reduce((s, v) => s + v, 0)

  return {
    openGoals: openGoalCents.map(c => c / 100),
    saved: savedCents.map(c => c / 100),
    wide: wideCents.map(c => c / 100),
    penalties: penCents.map(c => c / 100),
    total: sumCents / 100
  }
}

/**
 * Computes chance-summed xG plans for both sides of a match from shot counts, goals, and penalties.
 */
export function matchChanceXgPlans(
  salt: string,
  homeId: string,
  awayId: string,
  lambdaHome: number,
  lambdaAway: number,
  shots: {
    homeScore: number
    awayScore: number
    homeShots: number
    awayShots: number
    homeShotsOnTarget: number
    awayShotsOnTarget: number
    homeSaved: number
    awaySaved: number
    homeMissed: number
    awayMissed: number
  },
  goals: readonly GoalEvent[],
  penalties: readonly PenaltyKick[]
): [ChanceXgBreakdown, ChanceXgBreakdown] {
  const buildSide = (teamId: string, side: 0 | 1, lambda: number): ChanceXgBreakdown => {
    const regPens = penalties.filter(k => k.minute !== undefined && k.teamId === teamId)
    const penGoals = goals.filter(g => g.teamId === teamId && g.isPenalty && !g.isOwnGoal).length
    const totalNonOwnGoals = goals.filter(g => g.teamId === teamId && !g.isOwnGoal).length
    const openPlayGoals = Math.max(0, totalNonOwnGoals - penGoals)
    const totalShots = side ? shots.awayShots : shots.homeShots
    const target = side ? shots.awayShotsOnTarget : shots.homeShotsOnTarget
    const penSaved = side ? shots.awaySaved : shots.homeSaved
    const penMissed = side ? shots.awayMissed : shots.homeMissed
    const nonOwnScore = side ? shots.awayScore : shots.homeScore
    const savedNonPen = Math.max(0, target - (nonOwnScore + penSaved))
    const wideNonPen = Math.max(0, totalShots - target - penMissed)
    return buildTeamChanceXg(`${salt}/${teamId}`, lambda, openPlayGoals, savedNonPen, wideNonPen, regPens.length)
  }
  return [buildSide(homeId, 0, lambdaHome), buildSide(awayId, 1, lambdaAway)]
}

/**
 * Attaches precomputed per-chance xG values directly onto a match's event arrays.
 * Own goals always receive 0.00 xG; regulation penalty goals carry 0.76 on the goal
 * (and 0 on the matching penalty record to prevent double-counting), while saved/missed
 * regulation penalties carry 0.76 on the penalty kick record.
 */
export function attachMatchChanceXg(
  homeId: string,
  awayId: string,
  plans: readonly [ChanceXgBreakdown, ChanceXgBreakdown],
  goals: GoalEvent[],
  penalties: PenaltyKick[],
  savedShots: NonNullable<MatchStats['savedShots']>,
  incidents: MatchIncident[]
): void {
  const ids = [homeId, awayId] as const
  for (const [side, teamId] of ids.entries()) {
    const plan = plans[side]
    let gi = 0
    let pi = 0
    let si = 0
    let wi = 0

    for (const g of goals) {
      if (g.teamId !== teamId) continue
      if (g.isOwnGoal) {
        g.xg = 0
      } else if (g.isPenalty) {
        g.xg = plan.penalties[pi++] ?? PENALTY_XG_CENTS / 100
      } else {
        g.xg = plan.openGoals[gi++] ?? 0
      }
    }
    for (const k of penalties) {
      if (k.teamId !== teamId || k.minute === undefined) continue
      if (k.outcome === 'scored') {
        // Already attributed to the scored penalty GoalEvent above.
        k.xg = 0
      } else {
        k.xg = plan.penalties[pi++] ?? PENALTY_XG_CENTS / 100
      }
    }
    for (const s of savedShots) {
      if (s.teamId !== teamId) continue
      s.xg = plan.saved[si++] ?? 0
    }
    for (const e of incidents) {
      if (e.teamId !== teamId || e.kind !== 'wide') continue
      e.xg = plan.wide[wi++] ?? 0
    }
  }
}

/**
 * Sums event-level chance xG for a team up to `minute` (inclusive).
 * Returns null if the match does not carry chance-level xG data.
 */
export function liveChanceXg(match: Match, teamId: string, minute: number): number | null {
  const stats = match.stats
  if (!stats || stats.homeChanceXg === undefined || stats.awayChanceXg === undefined) return null
  let cents = 0
  for (const g of match.goals ?? []) {
    if (g.teamId === teamId && g.minute <= minute && typeof g.xg === 'number') {
      cents += Math.round(g.xg * 100)
    }
  }
  for (const k of match.penalties ?? []) {
    if (k.teamId === teamId && k.minute !== undefined && k.minute <= minute && typeof k.xg === 'number') {
      cents += Math.round(k.xg * 100)
    }
  }
  for (const s of stats.savedShots ?? []) {
    if (s.teamId === teamId && s.minute <= minute && typeof s.xg === 'number') {
      cents += Math.round(s.xg * 100)
    }
  }
  for (const e of stats.incidents ?? []) {
    if (e.teamId === teamId && e.kind === 'wide' && e.minute <= minute && typeof e.xg === 'number') {
      cents += Math.round(e.xg * 100)
    }
  }
  return cents / 100
}
