import { check, randomFor, shuffle, validateScore } from './match'
import type { Criterion, Fixture, Pairing, Ranking, Row, Slot } from './types'

export function unique(ids: string[], label = 'field') {
  check(ids.every(id => typeof id === 'string' && id.length && !id.includes('/') && !Object.hasOwn(Object.prototype, id))
    && new Set(ids).size === ids.length, 'Duplicate or invalid club in ' + label)
  return ids
}

export function roundRobin(ids: string[], legs = 2): Pairing[][] {
  const ring = unique(ids).slice()
  check(ids.length >= 2 && Number.isInteger(legs) && legs >= 1, 'Invalid league size or legs')
  // Keep the bye fixed so each real club hosts exactly half its games.
  if (ring.length % 2) ring.unshift('')
  const rounds: Pairing[][] = []
  for (let i = 0; i < ring.length - 1; i++) {
    const games: Pairing[] = []
    for (let j = 0; j < ring.length / 2; j++) {
      const home = ring[j], away = ring[ring.length - 1 - j]
      if (home && away) games.push((j === 0 ? i : j) % 2 ? { home: away, away: home } : { home, away })
    }
    rounds.push(games)
    ring.splice(1, 0, ring.pop()!)
  }
  return Array.from({ length: legs }, (_, i) => rounds.map(r => r.map(({ home, away }) =>
    i % 2 ? { home: away, away: home } : { home, away }))).flat()
}

// Two perfect matchings form disjoint cycles. Orient each cycle so that
// every club hosts once per two matchdays and no opponent repeats.
export function leaguePhase(ids: string[], games: number, seed: number, key: string) {
  check(ids.length % 2 === 0 && games > 0 && games % 2 === 0 && games < ids.length, 'Invalid league phase size')
  const rounds = roundRobin(shuffle(ids.slice().sort(), seed, key), 1).slice(0, games)
  for (let i = 0; i < games; i += 2) {
    const edges = new Map<string, Pairing[]>()
    for (const game of [...rounds[i], ...rounds[i + 1]]) for (const id of [game.home, game.away]) {
      if (!edges.has(id)) edges.set(id, [])
      edges.get(id)!.push(game)
    }
    const seen = new Set<Pairing>()
    for (const start of ids.slice().sort()) {
      let id = start
      for (; ;) {
        const edge = edges.get(id)!.find(e => !seen.has(e))
        if (!edge) break
        seen.add(edge)
        if (edge.home !== id) [edge.home, edge.away] = [edge.away, edge.home]
        id = edge.away
      }
    }
  }
  return rounds
}

export type Outcome = { winner: string; loser: string }
export function resolveSlot(slot: Slot, outcomes: Map<string, Outcome>) {
  if ('club' in slot) return slot.club
  check(slot.take === 'winner' || slot.take === 'loser', 'Invalid dependency')
  const result = outcomes.get(slot.tie)
  check(result, 'Unresolved tie ' + slot.tie)
  return result[slot.take]
}

export const europeanOrder: Criterion[] = ['gd', 'gf', 'awayGoals', 'won', 'awayWins', 'oppPoints', 'oppGd', 'oppGf', 'discipline', 'coefficient']

export function emptyRow(club:string,adjustment=0,rank=0):Row {
  return {club, played:0, won:0, drawn:0, lost:0, gf:0, ga:0, gd:0, awayGoals:0, awayWins:0,
    oppPoints:0, oppGd:0, oppGf:0, points:adjustment, adjustment, rank}
}

type Game = Pick<Fixture, 'home' | 'away' | 'score' | 'counts'>
export function standings(ids: string[], fixtures: Game[], adjustments: Record<string, number> = {},
  rules: Ranking = {}, seed = 0, key = '', carried: Row[] = [], priorMeetings: Game[] = [], unresolved?:string[][]): Row[] {
  const points = rules.points ?? [3, 1, 0]
  check(points.length === 3 && points.every(Number.isFinite), 'Invalid league points')
  const rows = new Map<string, Row>()
  for (const id of unique(ids)) {
    const adjustment = adjustments[id] ?? 0
    check(Number.isSafeInteger(adjustment), 'Invalid adjustment')
    const prior = carried.find(r => r.club === id)
    rows.set(id, prior ? { ...prior } : emptyRow(id,adjustment))
  }
  for (const club of Object.keys(adjustments)) check(rows.has(club), 'Unknown deduction')
  const played = fixtures.filter(g => g.score && g.counts)
  for (const { home, away, score } of played) {
    check(rows.has(home) && rows.has(away) && home !== away, 'Unknown team in table')
    validateScore(score!)
    const { hg, ag } = score!
    for (const row of [rows.get(home)!, rows.get(away)!]) {
      const hosted = row.club === home
      const diff = hosted ? hg - ag : ag - hg
      row.played++
      row.gf += hosted ? hg : ag
      row.ga += hosted ? ag : hg
      row.gd += diff
      row[diff > 0 ? 'won' : diff < 0 ? 'lost' : 'drawn']++
      row.points += points[diff > 0 ? 0 : diff < 0 ? 2 : 1]
      if (rules.shootoutBonus && !diff && score!.kicks && (score!.kicks[0]>score!.kicks[1])===hosted) row.points++
      if (!hosted) { row.awayGoals += ag; row.awayWins += Number(diff > 0) }
    }
  }
  for (const { home, away } of played) {
    const h=rows.get(home)!, a=rows.get(away)!
    h.oppPoints+=a.points
    h.oppGd+=a.gd
    h.oppGf+=a.gf
    a.oppPoints+=h.points
    a.oppGd+=h.gd
    a.oppGf+=h.gf
  }
  // Rebuild a mini-table only for clubs still tied at a head-to-head criterion.
  let groups = [[...rows.values()]]
  const criteria = rules.order ?? ['gd','gf'] as Criterion[]
  // Consecutive head-to-head criteria reuse the same mini-table until
  // the tie splits. A subgroup must re-evaluate its own meetings.
  const minis=new Map<Row[],Map<string,Row>>()
  for (let step=-1;step<criteria.length;step++) {
    groups = groups.flatMap(group => {
      if (group.length < 2) return [group]
      const criterion=step<0?'points':group.length===2 && rules.twoClubOrder ? rules.twoClubOrder[step] : criteria[step]
      if (!criterion) return [group]
      let mini=minis.get(group)
      if(criterion.startsWith('head')&&!mini){
        const members=new Set(group.map(r=>r.club))
        const source=rules.priorHeadOnly?priorMeetings:priorMeetings.length?[...priorMeetings,...played]:played
        const meetings=source.filter(g=>g.score&&g.counts&&members.has(g.home)&&members.has(g.away))
        if(rules.headGames&&meetings.length<group.length*(group.length-1)*rules.headGames/2)return [group]
        const table=standings([...members],meetings,{}, {points,order:[],shootoutBonus:rules.shootoutBonus})
        mini=new Map(table.map(r=>[r.club,r]))
        minis.set(group,mini)
      }
      const value = (row: Row) => {
        switch (criterion) {
          case 'headPoints': return mini!.get(row.club)!.points
          case 'headAwayGoals': return mini!.get(row.club)!.awayGoals
          case 'headGd': return mini!.get(row.club)!.gd
          case 'headWins': return mini!.get(row.club)!.won
          case 'won': return row.won-(rules.phaseWinsOnly?carried.find(r=>r.club===row.club)?.won??0:0)
          case 'headGoals': return mini!.get(row.club)!.gf
          case 'rounding': return rules.rounding?.[row.club] ?? 0
          case 'discipline': return -(rules.discipline?.[row.club] ?? 0)
          case 'coefficient': return rules.coefficient?.[row.club] ?? 0
          default: return row[criterion]
        }
      }
      const buckets = new Map<number, Row[]>()
      for (const row of group) {
        const v = value(row)
        check(Number.isFinite(v), 'Bad ranking criterion ' + criterion)
        if (!buckets.has(v)) buckets.set(v, [])
        buckets.get(v)!.push(row)
      }
      if(buckets.size===1)return [group]
      return [...buckets.keys()].sort((a, b) => b - a).map(v => buckets.get(v)!)
    })
  }
  if(unresolved)for(const group of groups)if(group.length>1)unresolved.push(group.map(r=>r.club))
  const lot = (r: Row) => randomFor(seed, key + '/lot/' + r.club)()
  return groups.flatMap(g => g.sort((a, b) => lot(a) - lot(b) || (a.club < b.club ? -1 : 1)))
    .map((row, i) => ({ ...row, rank: i + 1 }))
}
