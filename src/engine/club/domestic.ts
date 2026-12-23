import { finishOrder, promotion, senior } from './progression'
import { Calendar, day, editionKey, season, validDate, warning } from './calendar'
import { resolveSlot, roundRobin, standings, unique, type Outcome } from './formats'
import { check, shuffle } from './match'
import type { CupRule, Draw, Edition, LeagueRule, Pack, Pairing } from './types'

export { exchange } from './progression'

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

function schedule(cal: Calendar, e: Edition, ids: string[], legs: number, stage: string, start: string, end: string, pause?: LeagueRule['winterBreak']) {
  const historical = new Map<string, number>()
  for (const g of e.fixtures.filter(f => f.counts && f.stage === stage)) {
    const k = JSON.stringify([g.home, g.away])
    historical.set(k, (historical.get(k) ?? 0) + 1)
  }
  const rounds = roundRobin(shuffle(ids.slice().sort(), cal.input.seed, editionKey(e) + stage), legs)
  // With an odd number of meetings the extra home fixture may already
  // have been played at the other venue (notably FIN.2 and FRO.1).
  if (legs % 2 && historical.size) {
    for (const round of rounds.slice(-rounds.length / legs)) for (const g of round) {
      if ((historical.get(JSON.stringify([g.away, g.home])) ?? 0) > Math.floor(legs / 2))
        [g.home, g.away] = [g.away, g.home]
    }
  }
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
  function window(from: string, to: string, offset: number, count: number) {
    const span = (Date.parse(to) - Date.parse(from)) / 86400000
    check(!count || span >= count - 1, 'Insufficient matchdays')
    for (let i = 0; i < count; i++) {
      const date = day(from, Math.floor(span * i / Math.max(1, count - 1)))
      for (const g of slots[offset + i].games) cal.game(e, { ...g, date, stage, round: offset + i + 1 })
    }
  }
  if (pause && !historical.size && pause.after < slots.length) {
    window(start, start.slice(0, 5) + pause.last, 0, pause.after)
    window(end.slice(0, 5) + pause.resume, end, pause.after, slots.length - pause.after)
  } else window(start, end, 0, slots.length)
}

export function league(cal: Calendar, code: string, title: string, ids: string[], year: number, rule: LeagueRule, p?: Pack) {
  const summer = rule.calendar === 'summer', finish = summer ? year : year + 1
  const label = summer ? String(year) : season(year)
  const e = cal.open(code, title, label, ids, p)
  const opening = year + '-' + (rule.opens ?? (summer ? '04-01' : '08-03'))
  const closed = finish + '-' + (rule.closes ?? (summer ? '11-05' : '05-01'))
  if (rule.provisional) warning(e, 'Partial rules. Membership is retained where linked divisions, licence decisions or format changes are unavailable.')
  const wrongSize = rule.size && ids.length !== rule.size && !(rule.excludeAnnulled && !p)
  const missing = p && cal.input.start > opening && !p.results.some(r => r.counts)
  if (missing && !wrongSize && rule.provisional) {
    e.deferred = true
    warning(e, 'No opening scores. Next season starts with this membership. No results or awards inferred.')
    return e
  }
  if (wrongSize || missing) {
    warning(e, 'Incomplete membership or missing mid-season results. Table and progression unavailable.')
    return e
  }
  if (rule.excludeAnnulled && p?.results.some(r => !r.counts)) {
    const active = new Set(p.results.filter(r => r.counts).flatMap(r => [r.home, r.away]))
    const voided = new Set(p.results.filter(r => !r.counts).flatMap(r => [r.home, r.away]))
    ids = ids.filter(id => !voided.has(id) || active.has(id))
    warning(e, 'Clubs with only annulled matches are excluded from future fixtures and standings.')
  }
  const adjustments: Record<string, number> = {}
  for (const d of p?.deductions ?? []) {
    validDate(d.knownBy)
    check(d.knownBy <= cal.input.start && Number.isInteger(d.delta) && !!e.clubs[d.club], 'Invalid deduction')
    adjustments[d.club] = (adjustments[d.club] ?? 0) + d.delta
  }
  if (!p?.deductions?.length) for (const [id, r] of Object.entries(p?.standings ?? {})) if (ids.includes(id)) adjustments[id] = r.adjustment
  warning(e, 'Generated league dates. Ties still level after the configured criteria use seeded lots.')
  const start = opening < cal.input.start ? cal.input.start : opening
  if (rule.championship === 'periods') {
    return periodLeague(cal, e, ids, rule, opening, closed, adjustments)
  }
  const split = rule.split
  const cutoff = rule.splitOn ? finish + '-' + rule.splitOn : split ? day(closed, -Math.floor((Date.parse(closed) - Date.parse(start)) / 259200000)) : closed
  schedule(cal, e, ids, rule.legs ?? 2, 'league', start, cutoff, rule.winterBreak)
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
      const legs = Array.isArray(split.legs) ? split.legs[i] : split.legs
      const policy = Array.isArray(split.carry) ? split.carry[i] : split.carry
      check(Number.isInteger(legs) && legs >= 0 && !!policy, 'Invalid split group')
      if (split.knockout === i) {
        check(size === 4, 'Expected four clubs in placement bracket')
        const winners = cal.round(e, stage + '-SF', [0, 1].map(j => ({ home: members[3-j], away: members[j] })), day(cutoff, 4), 2)
        if (!winners) return group
        const result = cal.tie(e, stage + '-final', winners[1], winners[0], day(cutoff, 18), 2)
        if (!result) return group
        return [result.winner, result.loser, ...members.filter(id => !winners.includes(id))]
          .map((id, j) => ({ ...group.find(r => r.club === id)!, rank: offset - size + j + 1 }))
      }
      if (legs) schedule(cal, e, members, legs, stage, day(cutoff, 4), closed)
      const rankingHere = { ...ranking }
      const prior = policy === 'reset' ? [] : e.fixtures.filter(g =>
        g.stage === 'league' && members.includes(g.home) && members.includes(g.away))
      const carry = policy === 'reset' ? [] : group.map(r => ({ ...r }))
      if (policy === 'meetings-half') {
        const mutual = standings(members, prior, {}, ranking, cal.input.seed, editionKey(e))
        for (const row of carry) row.points = mutual.find(r => r.club === row.club)!.points
      }
      if (policy === 'half' || policy === 'floor' || policy === 'meetings-half') {
        rankingHere.order = ['rounding', ...(ranking.order ?? ['gd', 'gf'] as const)]
        rankingHere.rounding = {}
        for (const row of carry) {
          const half = row.points / 2
          row.points = policy === 'floor' ? Math.floor(half) : Math.ceil(half)
          rankingHere.rounding[row.club] = half - row.points
        }
      }
      return standings(members, e.fixtures.filter(g => g.stage === stage), {}, rankingHere, cal.input.seed, editionKey(e), carry, prior)
        .map(row => ({ ...row, rank: offset - size + row.rank }))
    })
    if (e.fixtures.some(f => !f.score)) return e
  }
  if (!finishOrder(cal, e, rule, day(closed, 4))) return e
  e.champion = e.table[0].club
  e.complete = promotion(cal, e, rule, day(closed, 4))
  return e
}

// Two independent single-round seasons, each with a top/bottom split.
// Preserve both tables and use only league games in the aggregate records.
function periodLeague(cal: Calendar, e: Edition, ids: string[], rule: LeagueRule,
  opening: string, closed: string, adjustments: Record<string, number>) {
  const year = Number(opening.slice(0, 4))
  const key = editionKey(e)
  const ranking = { ...rule, ...cal.input.options.rankings?.[e.competition] }
  e.periods = []
  for (const [stage, start, stop, end] of [
    ['opening', opening, year + '-11-01', year + '-12-22'],
    ['closing', (year+1) + '-01-05', (year+1) + '-03-17', closed]
  ]) {
    schedule(cal, e, ids, 1, stage, start, stop)
    const games = e.fixtures.filter(f => f.stage === stage)
    const table = standings(ids, games, stage === 'opening' ? adjustments : {}, ranking, cal.input.seed, key + stage)
    e.table = table
    if (games.some(g => !g.score)) return e
    e.table = [0, 6].flatMap(offset => {
      const group = table.slice(offset, offset + 6), members = group.map(r => r.club)
      const name = stage + (offset ? '-bottom' : '-top')
      schedule(cal, e, members, 1, name, day(stop, 5), end)
      return standings(members, e.fixtures.filter(g => g.stage === name), {}, ranking, cal.input.seed, key + name, group, games)
        .map(r => ({ ...r, rank: offset + r.rank }))
    })
    if (e.fixtures.some(g => !g.score)) return e
    e.periods.push(e.table)
  }
  const total = standings(ids, e.fixtures, adjustments, ranking, cal.input.seed, key)
  const [first, second] = e.periods.map(rows => rows.map(r => r.club))
  const [a, b] = first, [c, d] = second
  const top = new Set([a, b, c, d])
  const ordered = total.map(r => r.club)
  const bottom = first.slice(-2), other = second.slice(-2)
  const relegated = bottom.filter(id => other.includes(id))
  const candidates = [...new Set([...bottom, ...other])].filter(id => !top.has(id) && !relegated.includes(id))
  const date = day(closed, 5)
  // Opposite-period top-two finishers are protected. Resolve byes before
  // pairing so two protected teams cannot relegate one another.
  const places = 2 - relegated.length
  if (candidates.length < places) {
    warning(e, 'Too few eligible relegation candidates. Remaining places use aggregate order.')
    for (const id of ordered.slice().reverse()) {
      if (candidates.length === places) break
      if (!top.has(id) && !relegated.includes(id) && !candidates.includes(id)) candidates.push(id)
    }
  }
  while (candidates.length < 2 * (2 - relegated.length)) relegated.push(candidates.shift()!)
  while (candidates.length) {
    const result = cal.tie(e, 'relegation-' + (relegated.length+1), candidates.shift()!, candidates.pop()!, date, 1, true)
    if (!result) return e
    relegated.push(result.loser)
  }
  let leaders: string[]
  if (a === c) leaders = [a, ...ordered.filter(id => id === b || id === d)]
  else {
    let finalists = [a, c]
    if (top.size === 4) {
      const winners = cal.round(e, 'title-SF', [{ home:a, away:d }, { home:c, away:b }], date, 1, true)
      if (!winners) return e
      finalists = winners
    } else if (top.size === 3 && b !== d) {
      const bye = a === d ? a : c
      const [h, v] = [...top].filter(id => id !== bye)
      const semi = cal.tie(e, 'title-SF', h, v, date, 1, true)
      if (!semi) return e
      finalists = [bye, semi.winner]
    }
    const final = cal.tie(e, 'title-final', finalists[0], finalists[1], day(date, 7), 1, true)
    if (!final) return e
    leaders = [final.winner, final.loser, ...ordered.filter(id => top.has(id) && !finalists.includes(id))]
  }
  const middle = ordered.filter(id => !leaders.includes(id) && !relegated.includes(id))
  e.table = unique([...leaders, ...middle, ...relegated]).map((club, i) => ({ ...total.find(r => r.club === club)!, rank: i+1 }))
  e.complete = true
  e.champion = leaders[0]
  return e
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
export function definedCup(cal: Calendar, p: Pack, year: number, leagues: Map<string, Edition>, rule: CupRule,
  previous = new Map<string, Edition>()) {
  const first = year === Number(p.season.slice(0, 4))
  const summer = rule.calendar === 'summer'
  const host = p.competition.split('.')[0]
  const eligible = (code: string, source: Map<string, Edition>) =>
    source.get(code)?.table?.map(r => r.club).filter(id => !rule.generated ||
      senior(cal.clubs[id]) && cal.clubs[id].association === host) ?? []
  const from = rule.generated && !rule.from ? [...leagues.keys()].filter(c => c.startsWith(host + '.') && /^\d/.test(c.split('.')[1])) : rule.from
  let ids = from?.flatMap(code => eligible(code, leagues)) ?? Object.keys(p.clubs)
  if (rule.previousTop && from) {
    ids = rule.previousTop.flatMap((limit, i) => {
      const codes = from.filter(code => Number(code.split('.')[1]) === i + 1)
      const groups = codes.map(code => previous.get(code)?.complete ? eligible(code, previous) :
        shuffle(eligible(code, leagues).sort(), cal.input.seed, code + year + '/entrants'))
      // Interleave parallel group finishers before applying a tier quota.
      return Array.from({ length: limit }, (_, rank) => groups.flatMap(g => g.slice(rank, rank + 1))).flat().slice(0, limit)
    })
  }
  const e = cal.open(p.competition, p.title, summer ? String(year) : season(year), ids)
  if (rule.generated) {
    warning(e, 'Partial cup. Generated draw, byes and dates from available senior divisions. Regional and preliminary qualifying omitted.')
    if (first && (summer ? cal.input.start.endsWith('07-01') : cal.input.start.endsWith('01-01'))) {
      e.deferred = true
      warning(e, 'Opening draw unavailable. The first simulated cup starts next season.')
      return e
    }
  }
  if ((!rule.generated && from?.some(code => !leagues.get(code)?.table)) || ids.length < 2) {
    warning(e, 'Incomplete entrant list. Knockout bracket unavailable.')
    return e
  }
  const late = rule.byesToLast16 && ids.length > 16 ? ids.slice(0, rule.byesToLast16) : []
  const depth = Math.ceil(Math.log2(ids.length - late.length)) + (late.length ? 1 : 0)
  const rounds = rule.generated ? rule.rounds.slice(-depth) : rule.rounds
  check(rounds.length === depth, 'Provide a round definition for each knockout stage ' + p.competition + ' ' + ids.length)
  let field = ids.slice(late.length)
  let earliest = year + (summer ? '-01-01' : '-07-01')
  for (const [index, round] of rounds.entries()) {
    const date = (!summer && round.on < '07-01' ? year + 1 : year) + '-' + round.on
    validDate(date)
    check(date >= earliest, 'Cup rounds overlap')
    if (first && date < cal.input.start) {
      warning(e, 'Earlier cup results unavailable. Progression withheld.')
      return e
    }
    const remaining = depth - index
    if (remaining === 4) field.push(...late)
    const target = 2 ** (remaining - 1) / (remaining > 4 && late.length ? 2 : 1)
    const n = 2 * (field.length - target)
    const draw = index === 0 && late.length ? field.slice(-n) : field
    const entrants = shuffle(draw.slice().sort(), cal.input.seed, editionKey(e) + '/' + index)
    if (draw !== field) entrants.push(...field.slice(0, -n))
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
