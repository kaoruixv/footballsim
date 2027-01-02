import {recordPlayMatchCall} from './replayTelemetry'
import {startingPlan} from './styles'
import {preparationMultiplier} from '../matchDynamics'
import {manpowerPossessionShift} from '../matchStats'
import {scoringExposure} from '../scoringExposure'
import {clubPlayers,type Preparation} from './players'
import {dateDay} from '../management'
import {possessionShift} from '../management'
import { sampleDixonColesScores, samplePoisson } from '../goalSampling'
import { estimatedXg, formNoise, possession, scoringShare } from '../metrics'
import { shootoutFinished } from '../shootout'
import { scoreLimit } from '../resultRules'
import type { Club, Fixture, MatchOptions, Pack, Score } from './types'

export function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}

// Each fixture, draw and optional detail record owns a disjoint deterministic stream.
export function randomFor(seed: number, key: string) {
  let n = seed ^ 2166136261
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619)
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle<T>(input: T[], seed: number, key: string) {
  const values = input.slice(), random = randomFor(seed, key)
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const value = values[i]
    values[i] = values[j]
    values[j] = value
  }
  return values
}

export function strength(club: Club) {
  const value = club.simulationElo ?? club.elo ?? club.estimate
  check(Number.isFinite(value), 'Missing strength for ' + club.id)
  return value!
}

export function shootout(random: () => number, trace?:boolean[]): [number, number] {
  const scores:[number,number]=[0,0]
  for(let i=0;;i++){
    const scored=random()<.76
    trace?.push(scored)
    scores[i%2]+=Number(scored)
    if(shootoutFinished(i+1,scores[0],scores[1]))return scores
  }
}

export function validateScore(score: Score) {
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= scoreLimit
  check(score && valid(score.hg) && valid(score.ag), 'Invalid score')
  for (const p of [score.kicks, score.regulation]) if (p !== undefined)
    check(Array.isArray(p) && p.length === 2 && valid(p[0]) && valid(p[1]), 'Invalid decider')
}

// Fits in scripts/clubScoring{,Refined,Seasons,Margins}.mjs. Absence of a
// policy is the original scoring contract, including on unstarted previews.
export const currentScoringPolicy='club-goals-v5' as const
export const experimentalScoringPolicy='club-goals-v6' as const
export const usesMatchDynamics=(policy:unknown)=>policy===currentScoringPolicy||policy===experimentalScoringPolicy
export function usesWinterRates(policy:unknown){
  return policy==='club-goals-v3'||policy==='club-goals-v4'||usesMatchDynamics(policy)
}
function usesRefinedRates(policy:unknown){
  return policy==='club-goals-v2'||usesWinterRates(policy)
}
export function supportedScoringPolicy(policy:unknown){
  return policy==='club-goals-v1'||usesRefinedRates(policy)
}
export function homeEdge(options:MatchOptions){
  if(options.homeAdvantage!==undefined)return options.homeAdvantage
  if(usesRefinedRates(options.scoringPolicy))return 45
  return options.scoringPolicy==='club-goals-v1'?40:60
}

// Derived once per projection from immutable pre-start results. Do not
// learn from edits, simulated seasons, the selection size or future games.
type FixtureOptions=MatchOptions & {leagueMean?:number; shareSpread?:number; winterUpperTier?:boolean}
export function competitionRates(options:MatchOptions,packs:Pick<Pack,'competition'|'tier'|'results'|'start'|'season'>[]){
  if(!supportedScoringPolicy(options.scoringPolicy))return
  const rates=new Map<string,FixtureOptions>()
  for(const pack of packs){
    if(!pack.tier)continue
    // Use the competition calendar, independent of the chosen start date.
    // Pool the small fourth and fifth division samples.
    const summer=usesRefinedRates(options.scoringPolicy)&&pack.season.length===4
    let prior=pack.tier===1?2.77:pack.tier===2?2.68:3.07
    let shareSpread=0
    if(summer&&pack.tier>=2){
      prior=pack.tier===2?3.09:pack.tier===3?3.34:4.95
      if(pack.tier>=3)shareSpread=pack.tier===3 ? .33 : .45
    }
    // Ten matches of prior weight keep a short opening sample from
    // dominating the tier estimate. Empty packs use the prior unchanged.
    let count=10,goals=prior*count
    for(const r of pack.results)if(r.counts&&r.date<pack.start&&!r.regulation&&!r.kicks){
      count++
      goals+=r.hg+r.ag
    }
    const winterUpperTier=usesWinterRates(options.scoringPolicy)&&!summer&&pack.tier<=2
    rates.set(pack.competition,{...options,leagueMean:goals/count,shareSpread,winterUpperTier})
  }
  return rates
}

// Preserve the original 30-minute scoring calibration for unmarked fixtures.
// Irish FA Intermediate Cup rule 11 uses two periods of ten minutes.
export function extraFactor(f:Pick<Fixture,'extraMinutes'>){
  return f.extraMinutes===20 ? .31*2/3 : .31
}
export function playedMinutes(f:Pick<Fixture,'extraMinutes'|'score'>,score=f.score){
  if(score?.regulation)return 90+(f.extraMinutes??30)
  return f.extraMinutes&&score?.kicks?90+f.extraMinutes:90
}

type Sides=Pick<Fixture,'home'|'away'|'neutral'|'tie'|'extraMinutes'>
export function matchRates(f:Sides & {stage?:string},home:number,away:number,seed:number,key:string,
  options:FixtureOptions){
  const {chaos=35,goalRate=1}=options
  const gap = home - away + (f.neutral ? 0 : homeEdge(options))
  const random = randomFor(seed, key + '/score')
  // V9 better aligns score probabilities to the Elo settlement expectation.
  let share = scoringShare(gap, chaos, (options.eloPolicy==='half-year-v9'||options.eloPolicy==='half-year-v10'||options.eloPolicy==='half-year-v11'||options.eloPolicy==='half-year-v12'||(options.eloPolicy==='half-year-v13'||(options.eloPolicy==='half-year-v14'||(options.eloPolicy==='half-year-v15'||options.eloPolicy==='half-year-v16'))))?1.06:1)
  // Lower summer divisions show more lopsided results than the opening
  // ratings explain. Redistribute chances symmetrically, tapering at extreme
  // gaps. Keep the total and the score stream independent of this draw.
  if(usesRefinedRates(options.scoringPolicy)&&options.shareSpread&&!f.tie){
    const swing=2*randomFor(seed,key+'/share')()-1
    share+=swing*options.shareSpread*2*Math.min(share,1-share)
  }
  const calibrated=supportedScoringPolicy(options.scoringPolicy)
  // Repeated scoring shortfall for clear home favourites in winter
  // tiers 1–2. Use the raw rating difference before venue effects and
  // cap the supplement independently of the existing mismatch bonus.
  const winterLeague=usesWinterRates(options.scoringPolicy)&&options.winterUpperTier&&
    options.homeAdvantage===undefined&&f.stage==='league'&&!f.tie&&!f.neutral
  const adjustment=winterLeague
    ? Math.min(.45,Math.max(0,home-away-100)*.002) : 0
  // Preserve knockout tightness relative to the league mean. There is no
  // independent sample of regulation-only domestic knockout scores.
  const mean=calibrated
    ? ((options.leagueMean??2.77)+adjustment)*goalRate*(f.tie ? .90/.95 : 1)
    : 2.52 * goalRate * (f.tie ? .90 : .95)
  const total = mean + Math.min(1.15, Math.max(0, Math.abs(gap) - 380) / 360)
  const rate = (p: number) => Math.max(.05, total * p * (1 + (random() * 2 - 1) * formNoise(chaos)))
  const base=[rate(share),rate(1-share)]
  const closeGame=(options.scoringPolicy==='club-goals-v4'||usesMatchDynamics(options.scoringPolicy))&&winterLeague&&Math.abs(home-away)<=100
  return {gap,base,random,closeGame}
}

// The on-demand background view uses the same timing, possession and xG draws.
export function fixtureDetail(f:Sides,score:Score,seed:number,key:string,gap:number,h:number,a:number,
  players?:ReturnType<typeof clubPlayers>,plans?:import('../management').TeamPlan[],refined=false,goalsOnly=false):NonNullable<Fixture['detail']>{
    const roll = randomFor(seed, key + '/detail')
    const fallback=refined&&!players&&plans?scoringExposure([],[1,1],randomFor(seed,key+'/players'),plans,true):undefined
    const goals = [score.hg, score.ag].flatMap((n, i) => Array.from({ length: n }, (_, j) => ({
      club: i ? f.away : f.home, minute: j < (score.regulation?.[i] ?? n) ? players?.exposure.minute(i)??fallback?.minute(i)??1 + Math.floor(90 * roll()) : 91 + Math.floor((f.extraMinutes??30) * roll())
    }))).sort((a, b) => a.minute - b.minute)
    if(goalsOnly)return {possession:0,xg:[0,0],goals}
    const share=possession(gap,roll())+(refined&&players?manpowerPossessionShift(players.cards(),f.home,playedMinutes(f,score)):0)+(players?possessionShift(players.sheets):plans?possessionShift(plans.map(p=>({formation:'4-4-2',captain:'',...p}))):0)
    return { possession: Math.max(15,Math.min(85,share)), xg: [estimatedXg(score.hg, h, roll()), estimatedXg(score.ag, a, roll())], goals }
}

export function playMatch(f: Fixture, clubs: Record<string, Club>, seed: number, key: string,
  options: FixtureOptions = {}, detailed = false, first?: Fixture, fixed?: Score, preparation?:Preparation, compact=false): Fixture {
  recordPlayMatchCall()
  if(f.regeneration)key+='/regeneration/'+f.regeneration
  const { chaos = 35, goalRate = 1 } = options
  check(Number.isFinite(homeEdge(options)) && chaos >= 0 && chaos <= 100 && goalRate > 0 && goalRate <= 5, 'Invalid match settings')
  check(f.home !== f.away && clubs[f.home] && clubs[f.away], 'Invalid pairing')
  if (f.firstLeg || first) check(first?.score && first.id === f.firstLeg && first.home === f.away &&
    first.away === f.home && first.tie === f.tie, 'Invalid or unfinished first leg')
  // Reverse the first leg to the return venue. Only editions explicitly opting in use regulation away goals.
  const awayMargin=(away:number)=>f.awayGoalsRule&&first?.score?first.score.ag-away:0
  const carry = first?.score ? first.score.ag - first.score.hg : 0
  const {gap,base,random,closeGame}=matchRates(f,strength(clubs[f.home]),strength(clubs[f.away]),seed,key,options)
  const modern=usesMatchDynamics(options.scoringPolicy)
  const refined=options.scoringPolicy===experimentalScoringPolicy
  let prepared=options.realRosters!==undefined
    ? ((modern||detailed||preparation)&&f.date ? {...(preparation??{teams:{},day:dateDay(f.date),forms:{}}),extended:options.extendedShapes===true,adaptive:options.gridPolicy==='adaptive-v1',naturalOnly:options.naturalPositions===true,realRosters:options.realRosters}:undefined)
    : preparation
  const ids=[f.home,f.away]
  const automatic=modern&&!prepared?.teams[f.home]&&!prepared?.teams[f.away]
  const morale=preparation?.morale??[0,0]
  const fatigue=preparation?.fatigue??[0,0]
  const survival=options.survivalPolicy==='survival-race-v1'?preparation?.survival:undefined
  const plans=modern?ids.map((id,i)=>{
    const explicit=prepared?.teams[id]?.plan
    const plan=startingPlan(id,explicit)
    if(!refined||explicit?.tactics||explicit?.switchAt||fatigue[i]<.015||(plan.tactics.pressing??0)<=0)return plan
    return {...plan,switchAt:60,late:{pressing:0,tempo:0}}
  }):undefined
  if(plans){
    for(const i of [0,1])base[i]*=refined?preparationMultiplier(morale[i],fatigue[i]):1+morale[i]/1000
    if(survival)for(const i of [0,1])base[i]*=1+survival[i]
    if(prepared){
      const teams={...prepared.teams}
      for(const [i,id] of ids.entries())teams[id]={plan:plans[i],roster:teams[id]?.roster??[]}
      prepared={...prepared,teams}
    }
  }
  const emptySide=prepared?.realRosters&&ids.some(id=>!prepared!.realRosters![id]?.length)
  const players=prepared&&!prepared.teamOnly&&!emptySide?clubPlayers(f,prepared,base,randomFor(seed,key+'/players'),options.substitutionPolicy,refined):undefined
  // Only the original scoring policies skipped automatic lineup modifiers.
  const legacyAutomatic=!modern&&options.realRosters!==undefined&&!preparation
  const exposure=players?.exposure??(plans?scoringExposure([],base,randomFor(seed,key+'/players'),plans,refined):undefined)
  const [h,a]=legacyAutomatic?base:exposure?.regulation??base
  const correlation=f.tie ? -.10 : supportedScoringPolicy(options.scoringPolicy) ? -.07 : -.09
  const rho = correlation * Math.max(0, Math.min(1, (360 - Math.abs(gap)) / 180))
  let score: Score
  if (fixed) {
    validateScore(fixed)
    score = structuredClone(fixed)
    const reg = score.regulation
    if(reg)players?.extra()
    if (reg) check(f.deciding && !f.directKicks && !f.noExtraTime && !awayMargin(reg[1]) && reg[0] - reg[1] + carry === 0 && reg[0] <= score.hg && reg[1] <= score.ag, 'Invalid extra time')
  } else {
    // A shared Poisson component narrows the margin without reducing either
    // team's expected goals. Respect the sampler's .05 floor on both rates.
    const common=closeGame&&!f.deciding&&Math.min(h,a)>=.11 ? .06 : 0
    const [homeGoals,awayGoals]=sampleDixonColesScores(h-common,a-common,rho,random)
    const shared=common ? samplePoisson(common,random) : 0
    const hg=homeGoals+shared,ag=awayGoals+shared
    score = { hg, ag }
    if (f.deciding && !f.directKicks && !f.noExtraTime && !awayMargin(ag) && hg - ag + carry === 0) {
      score.regulation = [hg, ag]
      const extraExposure=players?.extra()??exposure?.extra
      const extra=legacyAutomatic?[h,a]:extraExposure??[h,a]
      score.hg += samplePoisson(extra[0] * extraFactor(f), random)
      score.ag += samplePoisson(extra[1] * extraFactor(f), random)
    }
  }
  let margin = score.hg - score.ag + carry
  if (f.deciding && !margin && !score.regulation) margin=awayMargin(score.ag)
  if (f.deciding && !margin && f.drawWinner) margin = f.drawWinner === f.home ? 1 : -1
  if (f.deciding && !margin) {
    score.kicks ??= shootout(randomFor(seed, key + '/kicks'))
    margin = score.kicks[0] - score.kicks[1]
    check(margin, 'Shootout must decide the tie')
  } else check(score.kicks === undefined, 'Unexpected shootout')
  const result: Fixture = { ...f, score, source: fixed ? 'edited' : 'simulated' }
  if (f.deciding) result.winner = margin > 0 ? f.home : f.away
  if(plans){
    const sheets=automatic?plans:plans.map(({tactics,switchAt,late,formation,grid})=>({
      tactics,...switchAt&&late?{switchAt,late}:{},...formation?{formation}:{},...grid?{grid}:{}
    }))
    result.kickoff={morale,...(survival?{survival}:{}),plans:sheets,rates:[h,a],...(refined?{fatigue}:{}),...(refined&&score.regulation?{extraRates:(exposure?.extra??[h,a]) as [number,number]}:{})}
  }
  if (detailed || players) {
    const total=refined&&score.regulation?[h+(result.kickoff?.extraRates?.[0]??h)*extraFactor(f),a+(result.kickoff?.extraRates?.[1]??a)*extraFactor(f)]:[h,a]
    const detail=fixtureDetail(f,score,seed,key,gap,total[0],total[1],players,plans,refined,compact)
    if(players)result.players=players.finish(detail.goals,playedMinutes(f,score),compact)
    if(!compact)result.detail=detail
  }
  return result
}

// Apply a user-edited score to a completed regular-season league fixture
// without invoking playMatch or sampling any match outcomes.
export function applyEditedLeagueScore(
  f: Fixture,
  clubs: Record<string, Club>,
  seed: number,
  key: string,
  options: FixtureOptions = {},
  detailed = false,
  fixed: Score,
  preparation?: Preparation,
  compact = false
): Fixture {
  validateScore(fixed)
  check(!f.deciding && fixed.regulation === undefined && fixed.kicks === undefined, 'Expected regular league score edit')
  const score: Score = structuredClone(fixed)
  const modern = usesMatchDynamics(options.scoringPolicy)
  const refined = options.scoringPolicy === experimentalScoringPolicy
  const { detail: _detail, players: _players, kickoff: _kickoff, compact: _compact, ...baseFixture } = f
  if (!detailed && !f.players && !f.compact && !compact && (!modern || f.kickoff) && f.source !== 'historical') {
    return { ...baseFixture, score, source: 'edited', ...(f.kickoff ? { kickoff: f.kickoff } : {}) }
  }
  const effectiveKey = f.regeneration ? key + '/regeneration/' + f.regeneration : key
  const { chaos = 35, goalRate = 1 } = options
  check(Number.isFinite(homeEdge(options)) && chaos >= 0 && chaos <= 100 && goalRate > 0 && goalRate <= 5, 'Invalid match settings')
  check(f.home !== f.away && clubs[f.home] && clubs[f.away], 'Invalid pairing')
  const { gap, base } = matchRates(f, strength(clubs[f.home]), strength(clubs[f.away]), seed, effectiveKey, options)
  let prepared = options.realRosters !== undefined
    ? ((modern || detailed || preparation) && f.date ? { ...(preparation ?? { teams: {}, day: dateDay(f.date), forms: {} }), extended: options.extendedShapes === true, adaptive: options.gridPolicy === 'adaptive-v1', naturalOnly: options.naturalPositions === true, realRosters: options.realRosters } : undefined)
    : preparation
  const ids = [f.home, f.away]
  const automatic = modern && !prepared?.teams[f.home] && !prepared?.teams[f.away]
  const morale = preparation?.morale ?? [0, 0]
  const fatigue = preparation?.fatigue ?? [0, 0]
  const plans = modern ? ids.map((id, i) => {
    const explicit = prepared?.teams[id]?.plan
    const plan = startingPlan(id, explicit)
    if (!refined || explicit?.tactics || explicit?.switchAt || fatigue[i] < .015 || (plan.tactics.pressing ?? 0) <= 0) return plan
    return { ...plan, switchAt: 60, late: { pressing: 0, tempo: 0 } }
  }) : undefined
  if (plans) {
    for (const i of [0, 1]) base[i] *= refined ? preparationMultiplier(morale[i], fatigue[i]) : 1 + morale[i] / 1000
    if (prepared) {
      const teams = { ...prepared.teams }
      for (const [i, id] of ids.entries()) teams[id] = { plan: plans[i], roster: teams[id]?.roster ?? [] }
      prepared = { ...prepared, teams }
    }
  }
  const emptySide = prepared?.realRosters && ids.some(id => !prepared!.realRosters![id]?.length)
  const players = prepared && !prepared.teamOnly && !emptySide ? clubPlayers(f, prepared, base, randomFor(seed, effectiveKey + '/players'), options.substitutionPolicy, refined) : undefined
  const legacyAutomatic = !modern && options.realRosters !== undefined && !preparation
  const exposure = players?.exposure ?? (plans ? scoringExposure([], base, randomFor(seed, effectiveKey + '/players'), plans, refined) : undefined)
  const [h, a] = legacyAutomatic ? base : exposure?.regulation ?? base
  const result: Fixture = { ...baseFixture, score, source: 'edited' }
  if (plans) {
    const sheets = automatic ? plans : plans.map(({ tactics, switchAt, late, formation, grid }) => ({
      tactics, ...switchAt && late ? { switchAt, late } : {}, ...formation ? { formation } : {}, ...grid ? { grid } : {}
    }))
    result.kickoff = { morale, plans: sheets, rates: [h, a], ...(refined ? { fatigue } : {}) }
  }
  if (detailed || players) {
    const detail = fixtureDetail(f, score, seed, effectiveKey, gap, h, a, players, plans, refined, compact)
    if (players) result.players = players.finish(detail.goals, playedMinutes(f, score), compact)
    if (!compact) result.detail = detail
  }
  return result
}
