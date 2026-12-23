import { Calendar, day, editionKey, season, validDate, warning } from './calendar'
import { resolveSlot, roundRobin, standings, unique, type Outcome } from './formats'
import { check, shuffle } from './match'
import type { CupRule, Draw, Edition, LeagueRule, Pack, Pairing } from './types'

export function pilotRules(year: number): Record<string, LeagueRule> {
  return {
    'ENG.1': { calendar: 'winter', size: 20, order: ['gd', 'gf', 'headPoints', 'headAwayGoals'] },
    'ENG.2': { calendar: 'winter', size: 24, promotion: { to: 'ENG.1', automatic: 2, playoff: year >= 2026 ? 6 : 4 } },
    'ENG.3': { calendar: 'winter', size: 24, promotion: { to: 'ENG.2', automatic: 2, playoff: 4 } },
    'ENG.4': { calendar: 'winter', size: 24, promotion: { to: 'ENG.3', automatic: 3, playoff: 4 } },
    'ENG.5': { calendar: 'winter', size: 24, promotion: { to: 'ENG.4', automatic: 1, playoff: 6, semiLegs: 1 } },
    'SWE.1': { calendar: 'summer', size: 16 },
    'SWE.2': { calendar: 'summer', size: 16, promotion: { to: 'SWE.1', automatic: 2, challenge: true } }
  }
}

function schedule(cal: Calendar, e: Edition, ids: string[], legs: number, stage: string, start: string, end: string) {
  const historical = new Map<string, number>()
  for (const g of e.fixtures.filter(f => f.counts && f.stage === stage)) {
    const k = JSON.stringify([g.home, g.away])
    historical.set(k, (historical.get(k) ?? 0) + 1)
  }
  const rounds = roundRobin(shuffle(ids.slice().sort(), cal.input.seed, editionKey(e) + stage), legs)
  const remaining = rounds.map(r => r.filter(({ home, away }) => {
    const k = JSON.stringify([home, away])
    if (!historical.get(k)) return true
    historical.set(k, historical.get(k)! - 1)
    return false
  })).filter(r => r.length)
  check(![...historical.values()].some(Boolean), 'Historical pairing outside format')
  // An incomplete season leaves holes in many matchdays. Pack compatible
  // games together without scheduling any club twice in one round.
  const slots: { busy: Set<string>; games: Pairing[] }[] = []
  for (const g of remaining.flat()) {
    let slot = slots.find(s => !s.busy.has(g.home) && !s.busy.has(g.away))
    if (!slot) { slot = { busy: new Set(), games: [] }; slots.push(slot) }
    slot.busy.add(g.home); slot.busy.add(g.away); slot.games.push(g)
  }
  const span = (Date.parse(end) - Date.parse(start)) / 86400000
  check(!slots.length || span >= slots.length - 1, 'Insufficient matchdays')
  slots.forEach(({ games }, i) => {
    const date = day(start, Math.floor(span * i / Math.max(1, slots.length - 1)))
    for (const g of games) cal.game(e, { ...g, date, stage, round: i + 1 })
  })
}

function promotion(cal: Calendar, e: Edition, rule: LeagueRule, date: string) {
  const route = rule.promotion
  if (!route) return true
  const { automatic: n, playoff, semiLegs = 2 } = route
  const ids = e.table!.map(r => r.club)
  check(Number.isInteger(n) && n >= 0 && n + (playoff ?? 0) <= ids.length, 'Invalid promotion places')
  e.promoted = ids.slice(0, n)
  if (!playoff) return true
  check(playoff === 4 || playoff === 6, 'Invalid playoff format')
  const field = ids.slice(n, n + playoff)
  if (playoff === 6) {
    const winners = cal.round(e, 'eliminator', [{ home: field[2], away: field[5] }, { home: field[3], away: field[4] }], date)
    if (!winners) return false
    field.splice(2, 4, ...winners)
  }
  const pairs = [0, 1].map(i => semiLegs === 2 ? { home: field[3 - i], away: field[i] } : { home: field[i], away: field[3 - i] })
  const finalists = cal.round(e, 'promotion-SF', pairs, day(date, 6), semiLegs)
  if (!finalists) return false
  const final = cal.tie(e, 'promotion-final', finalists[0], finalists[1], day(date, 21), 1, true)
  if (!final) return false
  e.promoted.push(final.winner)
  return true
}

export function league(cal: Calendar, code: string, title: string, ids: string[], year: number, rule: LeagueRule, p?: Pack) {
  const summer = rule.calendar === 'summer', finish = summer ? year : year + 1
  const label = summer ? String(year) : season(year)
  const e = cal.open(code, title, label, ids, p)
  const opening = year + (summer ? '-04-01' : '-08-03')
  const closed = finish + (summer ? '-11-05' : '-05-01')
  if ((rule.size && ids.length !== rule.size) || (p && cal.input.start > opening && !p.results.some(r => r.counts))) {
    warning(e, 'Incomplete membership or missing mid-season results. Table and progression unavailable.')
    return e
  }
  const adjustments: Record<string, number> = {}
  for (const d of p?.deductions ?? []) {
    validDate(d.knownBy)
    check(d.knownBy <= cal.input.start && Number.isInteger(d.delta) && !!e.clubs[d.club], 'Invalid deduction')
    adjustments[d.club] = (adjustments[d.club] ?? 0) + d.delta
  }
  if (!p?.deductions?.length) for (const [id, r] of Object.entries(p?.standings ?? {})) adjustments[id] = r.adjustment
  warning(e, 'Generated league dates. Ties still level after the configured criteria use seeded lots.')
  const start = opening < cal.input.start ? cal.input.start : opening
  const split = rule.split
  const cutoff = split ? day(closed, -Math.floor((Date.parse(closed) - Date.parse(start)) / 259200000)) : closed
  schedule(cal, e, ids, rule.legs ?? 2, 'league', start, cutoff)
  const ranking = { ...rule, ...cal.input.options.rankings?.[code] }
  e.table = standings(ids, e.fixtures, adjustments, ranking, cal.input.seed, editionKey(e))
  if (e.fixtures.some(f => !f.score)) return e
  if (split) {
    check(split.sizes.every(n => Number.isInteger(n) && n >= 2) && split.sizes.reduce((a, b) => a + b, 0) === ids.length, 'Bad split')
    let offset = 0
    e.splits = []
    e.table = split.sizes.flatMap((size, i) => {
      const group = e.table!.slice(offset, offset + size)
      offset += size
      const members = group.map(r => r.club), stage = 'split-' + (i + 1)
      e.splits!.push(members)
      schedule(cal, e, members, split.legs, stage, day(cutoff, 4), closed)
      const carry = split.carry === 'reset' ? [] : group.map(r => ({ ...r, points: split.carry === 'half' ? Math.ceil(r.points / 2) : r.points }))
      return standings(members, e.fixtures.filter(g => g.stage === stage), {}, ranking, cal.input.seed, editionKey(e), carry)
        .map(row => ({ ...row, rank: offset - size + row.rank }))
    })
    if (e.fixtures.some(f => !f.score)) return e
  }
  e.champion = e.table[0].club
  e.complete = promotion(cal, e, rule, day(closed, 4))
  return e
}

// Apply simultaneous exchanges against the original tables, including the
// middle divisions that send clubs in both directions.
export function exchange(cal: Calendar, leagues: Map<string, Edition>, rules: Record<string, LeagueRule>, year: number) {
  const fields = new Map([...leagues].map(([code, e]) => [code, e.table?.map(r => r.club) ?? []]))
  for (const [code, e] of leagues) {
    const route = rules[code].promotion
    if (!route || !e.complete) continue
    check(route.to !== code, 'Cannot promote into the same division')
    const upper = leagues.get(route.to)
    if (!upper) { warning(e, 'Destination division unavailable. No exchange.'); continue }
    if (!upper.complete) continue
    const up = e.promoted!.slice()
    const down = upper.table!.slice(upper.table!.length - up.length).map(r => r.club)
    if (route.challenge) {
      check(!route.playoff, 'Choose one promotion playoff type')
      const challenger = e.table![up.length].club, incumbent = upper.table![upper.table!.length - up.length - 1].club
      const tie = cal.tie(e, 'survival', challenger, incumbent, (rules[code].calendar === 'summer' ? year + '-11-13' : (year + 1) + '-05-13'), 2)
      if (!tie) { e.complete = false; continue }
      if (tie.winner === challenger) { up.push(challenger); down.push(incumbent) }
    }
    for (const [source, target, clubs, kind] of [[code, route.to, up, 'promotion'], [route.to, code, down, 'relegation']] as const) {
      const moving = new Set(clubs)
      fields.set(source, fields.get(source)!.filter(id => !moving.has(id)))
      fields.get(target)!.push(...clubs)
      for (const club of clubs) leagues.get(source)!.movements.push({ club, kind, target })
    }
  }
  unique([...fields.values()].flat(), 'domestic pyramid')
  for (const [code, e] of leagues) if (e.table) check(fields.get(code)!.length === e.table.length, 'Unbalanced exchange')
  return fields
}

export function pairs(ids: string[]): Pairing[] {
  check(ids.length % 2 === 0, 'Odd draw')
  return ids.slice(0, ids.length / 2).map((home, i) => ({ home, away: ids[ids.length - 1 - i] }))
}

export function cup(cal: Calendar, code: string, title: string, year: number, leagues: Map<string, Edition>, p?: Pack, european = new Set<string>()) {
  const fa = code === 'ENG.FA', winter = year + 1
  const division = (tier: number) => leagues.get('ENG.' + tier)?.table?.map(r => r.club).sort() ?? []
  const eligible = [1, 2, 3, 4, ...(fa ? [5] : [])].flatMap(division)
  const e = cal.open(code, title, season(year), p?.ties?.length ? Object.keys(p.clubs) : eligible, p)
  const draw = (ids: string[], stage: string) => shuffle(unique(ids).slice().sort(), cal.input.seed, editionKey(e) + stage)
  let pool: string[] = []
  if (p?.ties?.length && Array.isArray(p.ties[0])) {
    check(p.ties.length === (fa ? 32 : 2), 'Incomplete opening cup draw')
    const stage = p.round ?? (fa ? 'R3' : 'SF')
    const games = (p.ties as string[][]).map(([home, away]) => ({ home, away }))
    const winners = cal.round(e, stage, games, winter + (fa ? '-01-10' : '-01-13'), p.legs ?? (fa ? 1 : 2))
    if (!winners) return e
    pool = winners
  } else if (p?.ties?.length) {
    const ties = p.ties as Draw[], outcomes = new Map<string, Outcome>()
    check(ties.length === 37 && new Set(ties.map(t => t.id)).size === 37, 'Incomplete League Cup draw')
    for (const stage of ['PRE', 'R1']) {
      const games = ties.filter(t => t.round === stage).sort((a, b) => a.id < b.id ? -1 : 1)
      const used: string[] = []
      for (const t of games) {
        const h = resolveSlot(t.first, outcomes), a = resolveSlot(t.second, outcomes)
        used.push(h, a)
        const result = cal.tie(e, stage, h, a, year + (stage === 'PRE' ? '-08-01' : '-08-11'), 1, false, t.id, undefined, true)
        if (result) outcomes.set(t.id, result)
      }
      unique(used, stage)
      if (!games.every(g => outcomes.has(g.id))) return e
      if (stage === 'R1') pool = games.map(g => outcomes.get(g.id)!.winner)
    }
    if (!division(1).length) { warning(e, 'Missing Premier League entrants.'); return e }
    pool.push(...division(1))
  } else {
    if (eligible.length < 2) { warning(e, 'No cup field available.'); return e }
    warning(e, 'Generated domestic cup field from available divisions only.')
    pool = eligible
    if (!fa && pool.length === 92) {
      const early = draw(pool.slice(20), 'R1')
      const winners = cal.round(e, 'R1', pairs(early), year + '-08-12', 1, false, true)
      if (!winners) return e
      pool = [...winners, ...division(1)]
    }
    if (fa && pool.length > 64) {
      // Only selected divisions enter. Reduce to the December/January
      // bracket size before inserting clubs with third-round byes.
      const late = [...division(1), ...division(2)]
      const target = 64 - late.length
      pool = pool.slice(late.length)
      if (pool.length > 2 * target) {
        const entrants = draw(pool, 'R1')
        const n = 2 * (pool.length - 2 * target)
        const winners = cal.round(e, 'R1', pairs(entrants.slice(0, n)), year + '-11-01')
        if (!winners) return e
        pool = [...entrants.slice(n), ...winners]
      }
      const entrants = draw(pool, 'R2')
      const n = 2 * (pool.length - target)
      const winners = cal.round(e, 'R2', pairs(entrants.slice(0, n)), year + '-12-01')
      if (!winners) return e
      pool = [...entrants.slice(n), ...winners, ...late]
    }
  }
  const dates = fa ? ['01-10', '02-08', '03-05', '04-04', '04-25', '05-23'] : ['08-12', '08-26', '09-23', '10-28', '12-16', '01-13', '03-21']
  while (pool.length > 1) {
    const depth = Math.ceil(Math.log2(pool.length))
    const stage = depth === 1 ? 'final' : depth === 2 ? 'SF' : depth === 3 ? 'QF' : 'last-' + 2 ** depth
    const d = dates[dates.length - depth]
    check(d, 'Cup too large')
    const n = 2 * (pool.length - 2 ** (depth - 1))
    // Give byes to this season's European entrants first.
    const byes = !fa && depth === 6 ? division(1).filter(id => pool.includes(id) && european.has(id)).slice(0, pool.length - n) : []
    const entrants = [...draw(pool.filter(id => !byes.includes(id)), stage), ...byes]
    const winners = cal.round(e, stage, pairs(entrants.slice(0, n)), (fa || depth <= 2 ? winter : year) + '-' + d,
      !fa && depth === 2 ? 2 : 1, depth === 1 || fa && depth === 2, !fa && depth > 2)
    if (!winners) return e
    pool = [...entrants.slice(n), ...winners]
  }
  check(pool.length === 1, 'Empty cup')
  e.champion = pool[0]; e.complete = true
  return e
}

// A reusable knockout definition for other associations. The first draw
// trims to a power of two. Later rounds always use the surviving field.
export function definedCup(cal: Calendar, p: Pack, year: number, leagues: Map<string, Edition>, rule: CupRule) {
  const first = year === Number(p.season.slice(0, 4))
  const ids = rule.from?.flatMap(code => leagues.get(code)?.table?.map(row => row.club) ?? []) ?? Object.keys(p.clubs)
  const e = cal.open(p.competition, p.title, season(year), ids)
  if (rule.from?.some(code => !leagues.get(code)?.table) || ids.length < 2) {
    warning(e, 'Incomplete entrant list. Knockout bracket unavailable.')
    return e
  }
  const depth = Math.ceil(Math.log2(ids.length))
  check(rule.rounds.length === depth, 'Provide a round definition for each knockout stage')
  let field = ids
  let earliest = year + '-07-01'
  for (const [index, round] of rule.rounds.entries()) {
    const date = (round.on < '07-01' ? year + 1 : year) + '-' + round.on
    validDate(date)
    check(date >= earliest, 'Cup rounds overlap')
    if (first && date < cal.input.start) {
      warning(e, 'Earlier cup results unavailable. Progression withheld.')
      return e
    }
    const entrants = shuffle(field.slice().sort(), cal.input.seed, editionKey(e) + '/' + index)
    const n = 2 * (field.length - 2 ** (depth - index - 1))
    const stage = field.length === 2 ? 'final' : 'round-' + (index + 1)
    const winners = cal.round(e, stage, pairs(entrants.slice(0, n)), date, round.legs, round.neutral, round.directKicks)
    if (!winners) return e
    earliest = day(e.fixtures.reduce((max, f) => max > f.date ? max : f.date, date), 1)
    field = [...entrants.slice(n), ...winners]
  }
  e.complete = true
  e.champion = field[0]
  return e
}
