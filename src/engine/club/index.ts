import { Calendar, day, editionKey, matchKey, season, validDate, warning } from './calendar'
import { cup, definedCup, exchange, league, pilotRules } from './domestic'
import { europe, qualify } from './europe'
import { unique } from './formats'
import { check, strength, validateScore } from './match'
import type { Command, Edition, Inputs, Options, Pack, Settings, Start, State } from './types'

export type * from './types'
export { standings, roundRobin, leaguePhase, resolveSlot, europeanOrder } from './formats'
export { playMatch } from './match'
export { pilotRules } from './domestic'

const version = 'club-c2.1'
function checkSettings(packs: Pack[], settings: Settings) {
  check(Object.keys(settings).length === packs.length && packs.every(p =>
    ['background', 'detailed'].includes(settings[p.competition])), 'Settings must cover exactly the selected competitions')
}

function project(input: Inputs): State {
  // The committed inputs are the replay log. Projecting it again also
  // corrects downstream brackets after edits without trusting cached tables.
  const { start, seed, date, options, settings } = input
  const packs = input.packs.slice().sort((a, b) => a.competition < b.competition ? -1 : 1)
  check(start === '2026-01-01' || start === '2026-07-01', 'Unsupported historical start')
  validDate(date)
  check(date >= start && date < '9999-01-01', 'Invalid calendar range')
  check(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Expected uint32 seed')
  checkSettings(packs, settings)
  check(packs.length, 'Empty club snapshot')
  const codes = unique(packs.map(p => p.competition), 'competition list')
  const cal = new Calendar({ ...input, packs })
  const continental = packs.filter(p => ['UEFA.cl', 'UEFA.el', 'UEFA.co'].includes(p.competition))
  const domestic = packs.filter(p => options.cups?.[p.competition] || ['ENG.FA', 'ENG.EFL'].includes(p.competition))
  const initialWinter = start === '2026-01-01' ? 2025 : 2026
  const fields = new Map<string, string[]>()
  const bySeason = new Map<string, Edition>()
  let previous = new Map<string, Edition>()
  for (const p of packs) {
    check(!p.drawn || p.drawn <= start, 'Future draw')
    for (const tie of p.ties ?? []) {
      const drawn = (tie as { drawn?: string }).drawn
      check(!drawn || drawn <= start, 'Future tie')
    }
    const rule = options.leagues?.[p.competition] ?? pilotRules(initialWinter)[p.competition]
    if (!rule && !continental.includes(p) && !domestic.includes(p)) {
      const e = cal.open(p.competition, p.title, p.season, Object.keys(p.clubs), p)
      warning(e, 'No competition definition. Historical records only.')
    } else {
      check(p.season === (rule?.calendar === 'summer' ? '2026' : season(initialWinter)), 'Invalid initial season ' + p.competition)
      fields.set(p.competition, Object.keys(p.clubs).sort())
    }
  }

  for (let y = initialWinter; y <= Number(date.slice(0, 4)); y++) {
    const rules = { ...pilotRules(y), ...options.leagues }
    for (const calendar of ['summer', 'winter'] as const) {
      const summer = calendar === 'summer'
      if (summer ? y < 2026 : date < y + '-07-01') continue
      const first = summer ? y === 2026 : y === initialWinter
      const leagues = new Map<string, Edition>()
      for (const p of packs) {
        const code = p.competition, rule = rules[code], ids = fields.get(code)
        if (rule?.calendar !== calendar || !ids?.length) continue
        const e = league(cal, code, p.title, ids, y, rule, first ? p : undefined)
        leagues.set(code, e)
        bySeason.set(editionKey(e), e)
      }
      for (const [code, ids] of exchange(cal, leagues, rules, y)) fields.set(code, ids)
      if (summer) continue

      const sweden = bySeason.get('SWE.1/' + (y - 1))
      const routes = qualify(previous, sweden)
      // July packs include only qualifying draws. Never consult another
      // start to infer the missing direct entrants or Swedish finishers.
      const provisional = (code: string, slots: string[]) => {
        const pack = packs.find(p => p.competition === code)
        if (!pack) return
        const taken = new Set(Object.values(routes).flat())
        const ranked = Object.values(pack.clubs).filter(c => !taken.has(c.id)).sort((a, b) => strength(cal.clubs[b.id]) - strength(cal.clubs[a.id]) || (a.id < b.id ? -1 : 1))
        slots.forEach((slot, i) => { if (ranked[i]) (routes[slot] ??= []).push(ranked[i].id) })
      }
      if (continental.length === 3 && y === 2026) {
        if (first) provisional('ENG.1', ['cl.direct', 'cl.direct', 'cl.direct', 'cl.direct', 'el.direct', 'el.direct', 'co.PM'])
        else if (!sweden) provisional('SWE.1', ['cl.Q2C', 'el.Q2', 'co.Q2M', 'co.Q2M'])
      }
      for (const p of domestic) {
        if (!first && !previous.get(p.competition)?.complete) continue
        const rule = options.cups?.[p.competition]
        const e = rule ? definedCup(cal, p, y, leagues, rule) :
          cup(cal, p.competition, p.title, y, leagues, first ? p : undefined, new Set(Object.values(routes).flat()))
        leagues.set(p.competition, e)
      }
      const before = cal.editions.length
      europe(cal, y, codes, first ? continental : [], routes)
      for (const e of cal.editions.slice(before)) {
        if (y === 2026) warning(e, 'Missing prior-season domestic qualifiers approximated by starting strength.')
        leagues.set(e.competition, e)
      }
      previous = leagues
    }
  }
  for (const e of cal.editions) e.fixtures.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)
  const invalidated = [...new Set([...input.played, ...Object.keys(input.edits)])].filter(k => !cal.keys.has(k))
  return {
    ...input, version, editions: cal.editions, invalidated,
    played: input.played.filter(k => cal.keys.has(k)),
    edits: Object.fromEntries(Object.entries(input.edits).filter(([k]) => cal.keys.has(k)))
  }
}

export function create(packs: Pack[], seed: number, settings: Settings, options: Options = {}): State {
  check(packs.length, 'Select competitions')
  const input = structuredClone({ packs, seed, settings, options: { restrictReserve: true, ...options }, start: packs[0].start, date: packs[0].start, played: [], edits: {} })
  return project(input)
}

export function current(state: State, code: string) {
  const e = state.editions.slice().reverse().find(e => e.competition === code)
  check(e, 'No edition for ' + code)
  return e
}
export function history(state: State) {
  return state.editions.filter(e => e.complete && e !== current(state, e.competition))
}

export function apply(state: State, command: Command, settings: Settings = state.settings): State {
  check(state.version === version, 'Unsupported engine version')
  const { packs, seed, start, date, options, played, edits } = state
  const input: Inputs = { packs, seed, start, date, options, played, edits, settings: { ...settings } }
  if (command.type === 'advance') {
    validDate(command.through)
    input.date = day(command.through, 1)
    check(input.date >= date, 'Cannot reverse the calendar')
  } else {
    const e = command.type === 'edit' && command.season ?
      state.editions.find(x => x.competition === command.competition && x.season === command.season) :
      current(state, command.competition)
    check(e, 'Unknown edition')
    if (command.type === 'rollover') {
      const year = Number(e.season.slice(0, 4))
      input.date = (year + 1) + (e.season.length === 4 ? '-01-01' : '-07-01')
      check(input.date > date, 'Competition cannot progress with the available data')
      const next = project(input)
      check(current(next, e.competition).season !== e.season &&
        history(next).some(old => editionKey(old) === editionKey(e)), 'Incomplete edition or missing next field')
      return next
    }
    const f = e.fixtures.find(g => g.id === command.match)
    check(f?.counts, 'Unknown or annulled match')
    check(!f.firstLeg || e.fixtures.some(first => first.id === f.firstLeg && first.score), 'Play the first leg first')
    const key = matchKey(e, f.id)
    if (command.type === 'edit') {
      validateScore(command.score)
      input.edits = { ...edits, [key]: structuredClone(command.score) }
      // An upstream edit can invalidate a previously supplied extra-time
      // split or shootout. Keep the return score and re-resolve its decider.
      if (f.leg === 1 && f.score && f.score.hg - f.score.ag !== command.score.hg - command.score.ag) {
        const second = e.fixtures.find(g => g.firstLeg === f.id)
        if (second) {
          const returnKey = matchKey(e, second.id)
          const fixed = edits[returnKey]
          if (fixed) input.edits[returnKey] = { hg: fixed.hg, ag: fixed.ag }
        }
      }
    } else {
      check(command.type === 'simulate' && !f.score, 'Expected unplayed match')
      input.played = [...played, key]
    }
  }
  return project(input)
}

function validate(value: unknown, start: Start, settings: Settings): asserts value is State {
  const state = value as State
  check(state?.version === version && state.start === start, 'Invalid club engine snapshot')
  const { packs, seed, date, options, played, edits } = state
  checkSettings(packs, settings) // C1 can toggle detail between engine commands.
  check(Array.isArray(state.invalidated) && state.invalidated.every(id => typeof id === 'string'), 'Invalid correction list')
  check(Array.isArray(played) && new Set(played).size === played.length, 'Invalid played IDs')
  for (const score of Object.values(edits)) validateScore(score)
  const replay = project({ packs, seed, start, date, options, played, edits, settings: state.settings })
  check(!replay.invalidated.length && JSON.stringify(replay.editions) === JSON.stringify(state.editions),
    'Inconsistent club results or progression')
}

export const clubEngine = { version, create, apply, current, history, date: (state: State) => state.date, validate }
