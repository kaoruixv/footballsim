import type { ActivePlayer, PlayerPosition } from '../types'
import type { Club, Edition, Fixture } from '../club/contract'
import type { MatchOptions, Pack, State } from './club/types'
import { competitionRates, experimentalScoringPolicy, homeEdge, strength, supportedScoringPolicy, usesMatchDynamics, usesWinterRates } from './club/match'
import { fixtureRating } from './club/seasonalElo'
import { clubStyle, startingPlan, styleName } from './club/styles'
import { preparationMultiplier } from './matchDynamics'
import { formationName, gridFeatures, gridRole, position, roles, tacticsAt, type Formation, type Tactics, type TeamPlan } from './management'
import { scoringShare } from './metrics'
import { scoringExposure } from './scoringExposure'

export interface MatchupFactor {
  side: 'home' | 'away' | 'neutral'
  category: 'tactics' | 'formation' | 'strength' | 'venue' | 'dynamics'
  label: string
  detail: string
  impact: number
}

export interface SidePreview {
  id: string
  name: string
  rating: number
  attackStrength: number
  defenceStrength: number
  formation: string
  playingStyle: string
  tactics: Required<Tactics>
  expectedXg: number
  winProbability: number
  advantages: string[]
  disadvantages: string[]
}

export interface PreMatchPreview {
  home: SidePreview
  away: SidePreview
  drawProbability: number
  expectedTotalGoals: number
  neutral: boolean
  factors: MatchupFactor[]
}

const TACTIC_KEYS: (keyof Tactics)[] = ['mentality', 'pressing', 'line', 'tempo', 'width', 'possession', 'counter']

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value))
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function resolveTactics(plan: TeamPlan): Required<Tactics> {
  const base = tacticsAt({ formation: plan.formation ?? '4-4-2', captain: '', ...plan }, 45)
  const out = {} as Required<Tactics>
  for (const k of TACTIC_KEYS) out[k] = base[k] ?? 0
  return out
}

function unitCounts(plan: TeamPlan): Record<PlayerPosition, number> {
  const formation: Formation = plan.formation ?? '4-4-2'
  const slots = plan.grid?.map(gridRole) ?? roles(formation)
  const count: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 }
  for (const role of slots) count[position(role)]++
  return count
}

function rosterUnitRatings(roster?: readonly ActivePlayer[]): { attackDelta: number; defenceDelta: number } {
  if (!roster?.length) return { attackDelta: 0, defenceDelta: 0 }
  const byPos: Record<PlayerPosition, number[]> = { GK: [], DF: [], MF: [], FW: [] }
  for (const p of roster) byPos[p.position].push(p.rating)
  const topAvg = (arr: number[], n: number) => {
    if (!arr.length) return undefined
    const sorted = arr.slice().sort((a, b) => b - a).slice(0, n)
    return sorted.reduce((s, v) => s + v, 0) / sorted.length
  }
  const all = roster.map(p => p.rating)
  const mean = all.reduce((s, v) => s + v, 0) / all.length
  const fw = topAvg(byPos.FW, 3) ?? mean
  const mf = topAvg(byPos.MF, 4) ?? mean
  const df = topAvg(byPos.DF, 4) ?? mean
  const gk = topAvg(byPos.GK, 1) ?? mean
  return {
    attackDelta: (0.6 * fw + 0.4 * mf - mean) * 0.8,
    defenceDelta: (0.6 * df + 0.4 * gk - mean) * 0.8
  }
}

/**
 * Exact RNG-free Dixon-Coles bivariate Poisson match outcome probabilities.
 */
export function outcomeProbabilities(lambdaH: number, lambdaA: number, rho = -0.07): {
  homeWin: number
  draw: number
  awayWin: number
} {
  const lH = clamp(lambdaH, 0.05, 12.0)
  const lA = clamp(lambdaA, 0.05, 12.0)
  const maxK = 12
  const pH = new Array<number>(maxK + 1)
  const pA = new Array<number>(maxK + 1)
  pH[0] = Math.exp(-lH)
  pA[0] = Math.exp(-lA)
  for (let i = 1; i <= maxK; i++) {
    pH[i] = (pH[i - 1] * lH) / i
    pA[i] = (pA[i - 1] * lA) / i
  }
  const useDc = lH <= 3.6 && lA <= 3.6
  const safeRho = Math.max(rho, -0.85 / Math.max(1, lH, lA))
  let homeWin = 0
  let draw = 0
  let awayWin = 0
  let total = 0
  for (let i = 0; i <= maxK; i++) {
    for (let j = 0; j <= maxK; j++) {
      let tau = 1
      if (useDc) {
        if (i === 0 && j === 0) tau = Math.max(0.05, 1 - lH * lA * safeRho)
        else if (i === 0 && j === 1) tau = Math.max(0.05, 1 + lH * safeRho)
        else if (i === 1 && j === 0) tau = Math.max(0.05, 1 + lA * safeRho)
        else if (i === 1 && j === 1) tau = Math.max(0.05, 1 - safeRho)
      }
      const w = pH[i] * pA[j] * tau
      total += w
      if (i > j) homeWin += w
      else if (i === j) draw += w
      else awayWin += w
    }
  }
  if (total <= 0) return { homeWin: 1 / 3, draw: 1 / 3, awayWin: 1 / 3 }
  return { homeWin: homeWin / total, draw: draw / total, awayWin: awayWin / total }
}

function buildMatchupFactors(
  homeName: string,
  awayName: string,
  homeRating: number,
  awayRating: number,
  homePlan: TeamPlan,
  awayPlan: TeamPlan,
  neutral: boolean,
  venueEdge: number,
  morale: [number, number],
  fatigue: [number, number]
): MatchupFactor[] {
  const factors: MatchupFactor[] = []
  const ht = resolveTactics(homePlan)
  const at = resolveTactics(awayPlan)
  const hc = unitCounts(homePlan)
  const ac = unitCounts(awayPlan)
  const hMid = hc.MF - 4
  const aMid = ac.MF - 4
  const hGeo = gridFeatures(homePlan.grid, homePlan.formation ?? '4-4-2')
  const aGeo = gridFeatures(awayPlan.grid, awayPlan.formation ?? '4-4-2')

  const ratingDiff = homeRating - awayRating
  if (Math.abs(ratingDiff) >= 35) {
    const favored = ratingDiff > 0 ? 'home' : 'away'
    factors.push({
      side: favored,
      category: 'strength',
      label: 'Quality edge',
      detail: `${favored === 'home' ? homeName : awayName} holds a +${Math.round(Math.abs(ratingDiff))} Elo rating edge`,
      impact: clamp(Math.abs(ratingDiff) / 250, 0.1, 1)
    })
  }

  if (!neutral && venueEdge > 0) {
    factors.push({
      side: 'home',
      category: 'venue',
      label: 'Home advantage',
      detail: `${homeName} benefits from +${Math.round(venueEdge)} home venue boost`,
      impact: clamp(venueEdge / 120, 0.1, 0.6)
    })
  }

  // Counter vs High Line
  const counterDiff = ht.counter * at.line - at.counter * ht.line
  if (counterDiff !== 0) {
    const side = counterDiff > 0 ? 'home' : 'away'
    const winner = side === 'home' ? homeName : awayName
    const loser = side === 'home' ? awayName : homeName
    factors.push({
      side,
      category: 'tactics',
      label: 'Space behind high line',
      detail: `${winner}'s counter-attacking setup targets ${loser}'s high defensive line`,
      impact: Math.min(0.6, Math.abs(counterDiff) * 0.28)
    })
  }

  // Pressing vs Possession
  const pressDiff = ht.pressing * at.possession - at.pressing * ht.possession
  if (pressDiff !== 0) {
    const side = pressDiff > 0 ? 'home' : 'away'
    const winner = side === 'home' ? homeName : awayName
    const loser = side === 'home' ? awayName : homeName
    factors.push({
      side,
      category: 'tactics',
      label: 'Press disrupts build-up',
      detail: `${winner}'s pressing disrupts ${loser}'s possession-focused build-up`,
      impact: Math.min(0.55, Math.abs(pressDiff) * 0.24)
    })
  }

  // Width vs Midfield compactness
  const widthDiff = ht.width * aMid - at.width * hMid
  if (widthDiff !== 0) {
    const side = widthDiff > 0 ? 'home' : 'away'
    const winner = side === 'home' ? homeName : awayName
    const loser = side === 'home' ? awayName : homeName
    factors.push({
      side,
      category: 'formation',
      label: 'Wide overloads',
      detail: `${winner}'s width stretches ${loser}'s midfield structure`,
      impact: Math.min(0.45, Math.abs(widthDiff) * 0.18)
    })
  }

  // Midfield numbers
  if (hc.MF !== ac.MF) {
    const side = hc.MF > ac.MF ? 'home' : 'away'
    const winner = side === 'home' ? homeName : awayName
    factors.push({
      side,
      category: 'formation',
      label: 'Midfield numbers',
      detail: `${winner} fields an extra midfielder (${Math.max(hc.MF, ac.MF)} vs ${Math.min(hc.MF, ac.MF)})`,
      impact: Math.min(0.45, Math.abs(hc.MF - ac.MF) * 0.18)
    })
  }

  // Late pressing exposure
  for (const [side, name, t, plan] of [
    ['home', homeName, ht, homePlan],
    ['away', awayName, at, awayPlan]
  ] as const) {
    if (t.pressing > 0 && !plan.switchAt) {
      factors.push({
        side: side === 'home' ? 'away' : 'home',
        category: 'tactics',
        label: 'Late pressing fatigue',
        detail: `${name}'s sustained high press risks late defensive gaps after 60′`,
        impact: 0.18
      })
    }
  }

  // Custom grid depth / central control
  const centralDiff = hGeo.central - aGeo.central
  if (Math.abs(centralDiff) >= 0.08) {
    const side = centralDiff > 0 ? 'home' : 'away'
    factors.push({
      side,
      category: 'formation',
      label: 'Central density',
      detail: `${side === 'home' ? homeName : awayName}'s custom shape packs central zones`,
      impact: Math.min(0.35, Math.abs(centralDiff) * 1.4)
    })
  }

  // Morale & fatigue
  const moraleDiff = morale[0] - morale[1]
  if (Math.abs(moraleDiff) >= 6) {
    const side = moraleDiff > 0 ? 'home' : 'away'
    factors.push({
      side,
      category: 'dynamics',
      label: 'Morale edge',
      detail: `${side === 'home' ? homeName : awayName} enters in stronger form (${moraleDiff > 0 ? '+' : ''}${moraleDiff.toFixed(1)} morale delta)`,
      impact: clamp(Math.abs(moraleDiff) / 50, 0.12, 0.45)
    })
  }

  const fatigueDiff = fatigue[1] - fatigue[0]
  if (Math.abs(fatigueDiff) >= 0.012) {
    const side = fatigueDiff > 0 ? 'home' : 'away'
    const fresher = side === 'home' ? homeName : awayName
    const tired = side === 'home' ? awayName : homeName
    factors.push({
      side,
      category: 'dynamics',
      label: 'Fresher legs',
      detail: `${fresher} carries less schedule congestion than ${tired}`,
      impact: clamp(Math.abs(fatigueDiff) * 12, 0.12, 0.45)
    })
  }

  return factors.sort((a, b) => b.impact - a.impact)
}

function summarizeAdvantages(factors: readonly MatchupFactor[], side: 'home' | 'away'): {
  advantages: string[]
  disadvantages: string[]
} {
  const advantages: string[] = []
  const disadvantages: string[] = []
  for (const f of factors) {
    if (f.side === side) advantages.push(f.detail)
    else if (f.side !== 'neutral') disadvantages.push(f.detail)
  }
  return { advantages: advantages.slice(0, 4), disadvantages: disadvantages.slice(0, 4) }
}

function strengthScore(
  elo: number,
  unitDelta: number,
  tacticsBonus: number,
  venueBonus: number
): number {
  // Map typical global club Elo (~900–2050) onto an intuitive 25–99 strength scale.
  const raw = 50 + (elo - 1350) / 14.5 + unitDelta + tacticsBonus + venueBonus
  return Math.round(clamp(raw, 20, 99))
}

export interface PreviewInput {
  home: { id: string; name: string; rating: number; plan: TeamPlan; roster?: readonly ActivePlayer[] }
  away: { id: string; name: string; rating: number; plan: TeamPlan; roster?: readonly ActivePlayer[] }
  neutral?: boolean
  tie?: boolean
  stage?: string
  options?: MatchOptions & { leagueMean?: number; winterUpperTier?: boolean }
  morale?: [number, number]
  fatigue?: [number, number]
}

/**
 * Pure, RNG-free pre-match xG and tactical matchup preview.
 * Never calls Math.random() or consumes any simulation random stream.
 */
export function preMatchPreview(input: PreviewInput): PreMatchPreview {
  const options = input.options ?? {}
  const neutral = !!input.neutral
  const chaos = options.chaos ?? 35
  const goalRate = options.goalRate ?? 1
  const venueEdge = neutral ? 0 : homeEdge(options)
  const gap = input.home.rating - input.away.rating + venueEdge

  const share = scoringShare(gap, chaos, options.eloPolicy === 'half-year-v9' ? 1.06 : 1)
  const calibrated = supportedScoringPolicy(options.scoringPolicy)
  const winterLeague =
    usesWinterRates(options.scoringPolicy) &&
    !!options.winterUpperTier &&
    options.homeAdvantage === undefined &&
    input.stage === 'league' &&
    !input.tie &&
    !neutral
  const adjustment = winterLeague ? Math.min(0.45, Math.max(0, input.home.rating - input.away.rating - 100) * 0.002) : 0
  const mean = calibrated
    ? ((options.leagueMean ?? 2.77) + adjustment) * goalRate * (input.tie ? 0.9 / 0.95 : 1)
    : 2.52 * goalRate * (input.tie ? 0.9 : 0.95)
  const total = mean + Math.min(1.15, Math.max(0, Math.abs(gap) - 380) / 360)

  const base: [number, number] = [Math.max(0.05, total * share), Math.max(0.05, total * (1 - share))]
  const morale: [number, number] = input.morale ?? [0, 0]
  const fatigue: [number, number] = input.fatigue ?? [0, 0]
  const refined = options.scoringPolicy === experimentalScoringPolicy
  const modern = usesMatchDynamics(options.scoringPolicy) || refined

  if (modern) {
    for (const i of [0, 1] as const) {
      base[i] *= refined ? preparationMultiplier(morale[i], fatigue[i]) : 1 + morale[i] / 1000
    }
  }

  // Deterministic RNG stub (scoringExposure.regulation never invokes random;
  // passing a throwing guard guarantees zero accidental RNG usage).
  const noRng = (): number => {
    throw new Error('preMatchPreview must remain RNG-free')
  }
  const exposure = scoringExposure([], base, noRng, [input.home.plan, input.away.plan], refined)
  const [homeXgRaw, awayXgRaw] = exposure.regulation
  const homeXg = round2(homeXgRaw)
  const awayXg = round2(awayXgRaw)

  const correlation = input.tie ? -0.1 : calibrated ? -0.07 : -0.09
  const rho = correlation * clamp((360 - Math.abs(gap)) / 180, 0, 1)
  const probs = outcomeProbabilities(homeXgRaw, awayXgRaw, rho)

  const factors = buildMatchupFactors(
    input.home.name,
    input.away.name,
    input.home.rating,
    input.away.rating,
    input.home.plan,
    input.away.plan,
    neutral,
    venueEdge,
    morale,
    fatigue
  )

  const buildSide = (side: 'home' | 'away', data: PreviewInput['home'], xg: number, winProb: number): SidePreview => {
    const t = resolveTactics(data.plan)
    const c = unitCounts(data.plan)
    const units = rosterUnitRatings(data.roster)
    const formation = formationName({ formation: data.plan.formation ?? '4-4-2', grid: data.plan.grid })
    const attackTactics = t.mentality * 2.2 + t.tempo * 1.1 + t.width * 0.8 + (c.FW - 2) * 1.6
    const defenceTactics = -t.mentality * 1.6 - t.line * 1.0 + t.pressing * 0.8 + (c.DF - 4) * 1.8
    const venueLift = side === 'home' && !neutral ? venueEdge / 30 : 0
    const summary = summarizeAdvantages(factors, side)
    return {
      id: data.id,
      name: data.name,
      rating: Math.round(data.rating),
      attackStrength: strengthScore(data.rating, units.attackDelta, attackTactics, venueLift),
      defenceStrength: strengthScore(data.rating, units.defenceDelta, defenceTactics, venueLift * 0.8),
      formation,
      playingStyle: styleName(t),
      tactics: t,
      expectedXg: xg,
      winProbability: winProb,
      advantages: summary.advantages,
      disadvantages: summary.disadvantages
    }
  }

  return {
    home: buildSide('home', input.home, homeXg, probs.homeWin),
    away: buildSide('away', input.away, awayXg, probs.awayWin),
    drawProbability: probs.draw,
    expectedTotalGoals: round2(homeXgRaw + awayXgRaw),
    neutral,
    factors
  }
}

type ClubPreviewState = Pick<State, 'packs' | 'start' | 'options' | 'ratingHistory' | 'ratingAsOf'>
type ClubPreviewScope = Pick<Edition, 'competition' | 'season' | 'clubs'>

/**
 * RNG-free pre-match xG and tactical matchup preview for any club fixture.
 */
export function clubPreMatchPreview(
  f: Fixture,
  e: ClubPreviewScope,
  state?: ClubPreviewState
): PreMatchPreview | undefined {
  const homeClub: Club | undefined = e.clubs[f.home]
  const awayClub: Club | undefined = e.clubs[f.away]
  if (!homeClub || !awayClub || f.historicalUnknown) return undefined

  const identity = `${e.competition}/${e.season}/${f.id}`
  const homeRating = state ? fixtureRating(state, homeClub, identity, f.date ?? state.start) : strength(homeClub)
  const awayRating = state ? fixtureRating(state, awayClub, identity, f.date ?? state.start) : strength(awayClub)

  const rateMap = state?.options?.scoringPolicy
    ? competitionRates(state.options, state.packs as Pick<Pack, 'competition' | 'tier' | 'results' | 'start' | 'season'>[])
    : undefined
  const opts = rateMap?.get(e.competition) ?? state?.options ?? {}

  const homePlan: TeamPlan = f.kickoff?.plans?.[0] ?? startingPlan(f.home)
  const awayPlan: TeamPlan = f.kickoff?.plans?.[1] ?? startingPlan(f.away)
  const morale: [number, number] = f.kickoff?.morale ? [f.kickoff.morale[0], f.kickoff.morale[1]] : [0, 0]
  const fatigue: [number, number] = f.kickoff?.fatigue ? [f.kickoff.fatigue[0], f.kickoff.fatigue[1]] : [0, 0]

  return preMatchPreview({
    home: {
      id: homeClub.id,
      name: homeClub.name,
      rating: homeRating,
      plan: homePlan,
      roster: state?.options?.realRosters?.[homeClub.id]
    },
    away: {
      id: awayClub.id,
      name: awayClub.name,
      rating: awayRating,
      plan: awayPlan,
      roster: state?.options?.realRosters?.[awayClub.id]
    },
    neutral: f.neutral,
    tie: !!f.tie,
    stage: f.stage,
    options: opts,
    morale,
    fatigue
  })
}

export function defaultClubStyle(id: string): string {
  return clubStyle(id)
}


export * from './chanceXg'
