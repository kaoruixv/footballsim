import {clubPlayers,type Preparation} from './players'
import {dateDay} from '../management'
import {possessionShift} from '../management'
import { sampleDixonColesScores, samplePoisson } from '../goalSampling'
import { estimatedXg, formNoise, possession, scoringShare } from '../metrics'
import { shootoutFinished } from '../shootout'
import { scoreLimit } from '../resultRules'
import type { Club, Fixture, MatchOptions, Score } from './types'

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

type Sides=Pick<Fixture,'home'|'away'|'neutral'|'tie'>
export function matchRates(f:Sides,home:number,away:number,seed:number,key:string,
  {homeAdvantage=60,chaos=35,goalRate=1}:MatchOptions){
  const gap = home - away + (f.neutral ? 0 : homeAdvantage)
  const random = randomFor(seed, key + '/score')
  const share = scoringShare(gap, chaos, 1)
  const total = 2.52 * goalRate * (f.tie ? .90 : .95) + Math.min(1.15, Math.max(0, Math.abs(gap) - 380) / 360)
  const rate = (p: number) => Math.max(.05, total * p * (1 + (random() * 2 - 1) * formNoise(chaos)))
  const base=[rate(share),rate(1-share)]
  return {gap,base,random}
}

// The on-demand background view uses the same timing, possession and xG draws.
export function fixtureDetail(f:Sides,score:Score,seed:number,key:string,gap:number,h:number,a:number,
  players?:ReturnType<typeof clubPlayers>):NonNullable<Fixture['detail']>{
    const roll = randomFor(seed, key + '/detail')
    const goals = [score.hg, score.ag].flatMap((n, i) => Array.from({ length: n }, (_, j) => ({
      club: i ? f.away : f.home, minute: j < (score.regulation?.[i] ?? n) ? players?.exposure.minute(i)??1 + Math.floor(90 * roll()) : 91 + Math.floor(30 * roll())
    }))).sort((a, b) => a.minute - b.minute)
    const share=possession(gap,roll())+(players?possessionShift(players.sheets):0)
    return { possession: Math.max(15,Math.min(85,share)), xg: [estimatedXg(score.hg, h, roll()), estimatedXg(score.ag, a, roll())], goals }
}

export function playMatch(f: Fixture, clubs: Record<string, Club>, seed: number, key: string,
  options: MatchOptions = {}, detailed = false, first?: Fixture, fixed?: Score, preparation?:Preparation): Fixture {
  const { homeAdvantage = 60, chaos = 35, goalRate = 1 } = options
  check(Number.isFinite(homeAdvantage) && chaos >= 0 && chaos <= 100 && goalRate > 0 && goalRate <= 5, 'Invalid match settings')
  check(f.home !== f.away && clubs[f.home] && clubs[f.away], 'Invalid pairing')
  if (f.firstLeg || first) check(first?.score && first.id === f.firstLeg && first.home === f.away &&
    first.away === f.home && first.tie === f.tie, 'Invalid or unfinished first leg')
  // Reverse the first leg to the return venue. Away goals never break a modern club tie.
  const carry = first?.score ? first.score.ag - first.score.hg : 0
  const {gap,base,random}=matchRates(f,strength(clubs[f.home]),strength(clubs[f.away]),seed,key,options)
  const prepared=options.realRosters!==undefined
    ? ((detailed||preparation)&&f.date ? {...(preparation??{teams:{},day:dateDay(f.date),forms:{}}),extended:options.extendedShapes===true,adaptive:options.gridPolicy==='adaptive-v1',naturalOnly:options.naturalPositions===true,realRosters:options.realRosters}:undefined)
    : preparation
  const players=prepared?clubPlayers(f,prepared,base,randomFor(seed,key+'/players'),options.substitutionPolicy):undefined
  const automaticReal=options.realRosters!==undefined&&!preparation
  const [h,a]=automaticReal?base:players?.exposure.regulation??base
  const rho = (f.tie ? -.10 : -.09) * Math.max(0, Math.min(1, (360 - Math.abs(gap)) / 180))
  let score: Score
  if (fixed) {
    validateScore(fixed)
    score = structuredClone(fixed)
    const reg = score.regulation
    if(reg)players?.extra()
    if (reg) check(f.deciding && !f.directKicks && !f.noExtraTime && reg[0] - reg[1] + carry === 0 && reg[0] <= score.hg && reg[1] <= score.ag, 'Invalid extra time')
  } else {
    const [hg, ag] = sampleDixonColesScores(h, a, rho, random)
    score = { hg, ag }
    if (f.deciding && !f.directKicks && !f.noExtraTime && hg - ag + carry === 0) {
      score.regulation = [hg, ag]
      const extraExposure=players?.extra()
      const extra=automaticReal?[h,a]:extraExposure??[h,a]
      score.hg += samplePoisson(extra[0] * .31, random)
      score.ag += samplePoisson(extra[1] * .31, random)
    }
  }
  let margin = score.hg - score.ag + carry
  if (f.deciding && !margin && f.drawWinner) margin = f.drawWinner === f.home ? 1 : -1
  if (f.deciding && !margin) {
    score.kicks ??= shootout(randomFor(seed, key + '/kicks'))
    margin = score.kicks[0] - score.kicks[1]
    check(margin, 'Shootout must decide the tie')
  } else check(score.kicks === undefined, 'Unexpected shootout')
  const result: Fixture = { ...f, score, source: fixed ? 'edited' : 'simulated' }
  if (f.deciding) result.winner = margin > 0 ? f.home : f.away
  if (detailed || players) {
    const detail=fixtureDetail(f,score,seed,key,gap,h,a,players)
    if(players)result.players=players.finish(detail.goals,score.regulation?120:90)
    result.detail=detail
  }
  return result
}
