import {managedProjection,configure} from './coaching'
import { interzone,latvianFinals } from './regional'
import { specialCup } from './specialCups'
import { julyEntries, julySeeding } from './july'
import { allocation, associationOrder, pathways } from './pathways'
import { clubRanks,seasonScores, type SeasonScores } from './coefficients'
import type { Seeding } from './europe'
import { Calendar, day, editionKey, matchKey, season, validDate, warning } from './calendar'
import { cup, definedCup, exchange, league, pilotRules } from './domestic'
import { europe, qualify } from './europe'
import { domesticRules } from './catalogue'
import { allocations, gibraltarPlayoff, splitPlayoffs, continentalPlayoffs, domesticAccess, hasChampionsPlace } from './access'
import { cupDefinition } from './cups'
import { unique } from './formats'
import { check, playMatch, strength, validateScore } from './match'
import type { Command, Edition, Inputs, Options, Pack, Settings, Start, State } from './types'

export { domesticRules, cupDefinition, domesticAccess }
export { allocations }
export { cupEntries } from './cups'
export type * from './types'
export { standings, roundRobin, leaguePhase, resolveSlot, europeanOrder } from './formats'
export { playMatch } from './match'
export { pilotRules } from './domestic'

const version = 'club-c45.1'
export const defaultDomesticVersion = 3 as const
// Preserve the C2 projection for existing timelines, including competitions
// that were only browsable when the user created the save.
export function versionFor(options: Options) {
  return options.domesticVersion === undefined ? 'club-c2.1' : options.domesticVersion===1?'club-c3b.1':options.domesticVersion===2?'club-c4.1':version
}
export function leagueRulesFor(start: Start, year: number, options: Options) {
  const c45 = options.domesticVersion === 3
  const c4 = c45 || options.domesticVersion === 2
  const rules = { ...pilotRules(year,c4), ...(options.domesticVersion ? domesticRules(start,year,c4,c45) : {}), ...options.leagues }
  for (const [code,rule] of Object.entries(rules)) {
    const label = rule.calendar === 'summer' ? String(Math.max(2026,year)) : season(year)
    const override = c45 ? options.regulations?.[code+'/'+label]?.league : undefined
    if (override) rules[code] = {...rule,...override}
  }
  return rules
}
function checkSettings(packs: Pack[], settings: Settings) {
  check(Object.keys(settings).length === packs.length && packs.every(p =>
    ['background', 'detailed'].includes(settings[p.competition])), 'Settings must cover exactly the selected competitions')
}

function project(input:Inputs,previous?:State):State {
  return input.options.coaching?managedProjection(input,previous,build):build(input)
}

function build(input: Inputs,play=playMatch): State {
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
  const cal = new Calendar({ ...input, packs },play)
  const continental = packs.filter(p => ['UEFA.cl', 'UEFA.el', 'UEFA.co'].includes(p.competition))
  const c4=cal.modern
  const history:SeasonScores[]=cal.c45 && continental.length===3 ? [...options.coefficientHistory??[]] : []
  for (const [i,s] of history.entries()) {
    check(Number.isInteger(s.year) && s.year < (start==='2026-01-01'?2025:2026) &&
      (!i || s.year===history[i-1].year+1) && [...Object.values(s.clubs),...Object.values(s.associations)]
      .every(n=>Number.isFinite(n)&&n>=0),'Invalid pre-start coefficient series')
  }
  check(c4 || options.domesticVersion === undefined || options.domesticVersion === 1, 'Unsupported domestic rules')
  const initialWinter = start === '2026-01-01' ? 2025 : 2026
  const rulesFor = (year: number) => leagueRulesFor(start,year,options)
  const cupRule = (code: string, year=initialWinter) => {
    const rule=options.cups?.[code] ?? (options.domesticVersion ? cupDefinition(code,start,c4) : undefined)
    const label=rule?.calendar==='summer'?String(Math.max(2026,year)):season(year)
    const override=cal.regulation(code,label)?.cup
    return rule && override ? {...rule,...override} : rule
  }
  const domestic = packs.filter(p => cupRule(p.competition) || ['ENG.FA', 'ENG.EFL'].includes(p.competition))
  const opening = rulesFor(initialWinter)
  const fields = new Map<string, string[]>()
  const summers = new Map<number, Map<string, Edition>>()
  let previous = new Map<string, Edition>()
  for (const p of packs) {
    check(!p.drawn || p.drawn <= start, 'Future draw')
    for (const tie of p.ties ?? []) {
      const drawn = (tie as { drawn?: string }).drawn
      check(!drawn || drawn <= start, 'Future tie')
    }
    const rule = opening[p.competition] ?? cupRule(p.competition)
    if (!rule && !continental.includes(p) && !domestic.includes(p)) {
      const e = cal.open(p.competition, p.title, p.season, Object.keys(p.clubs), p)
      warning(e, 'No competition definition. Historical records only.')
    } else {
      check(p.season === (rule?.calendar === 'summer' ? '2026' : season(initialWinter)), 'Invalid initial season ' + p.competition)
      fields.set(p.competition, Object.keys(p.clubs).sort())
    }
  }

  for (let y = initialWinter; y <= Number(date.slice(0, 4)); y++) {
    const rules = rulesFor(y)
    if (c4 && start==='2026-01-01' && y>=2026 && fields.get('BEL.1')?.length!==18) {
      // The expansion needs both fields. A closed boundary cannot create two clubs.
      rules['BEL.1'].size=16
      rules['BEL.2'].size=17
    }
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
      }
      if (cal.c45 && summer) latvianFinals(cal,leagues)
      if (c4) interzone(cal,leagues,rules)
      for (const [code, ids] of exchange(cal, leagues, rules, y)) {
        if (!leagues.get(code)?.deferred) fields.set(code, ids)
      }
      const priorSummer = summers.get(y - 1)
      if (summer) {
        for (const p of domestic) {
          const rule = cupRule(p.competition,y)
          if (rule?.calendar === 'summer') leagues.set(p.competition, definedCup(cal, p, y, leagues, rule, priorSummer))
        }
        summers.set(y, leagues)
        continue
      }

      const sweden = priorSummer?.get('SWE.1')
      const priorEditions = new Map([...previous, ...(priorSummer ?? [])])
      const conferenceInChampions = !!options.domesticVersion &&
        hasChampionsPlace(priorEditions, cal.clubs, previous.get('UEFA.co')?.champion)
      let routes:Record<string,string[]> = c4 ? {} : qualify(previous, sweden, conferenceInChampions)
      const covered = !c4 && options.domesticVersion ? domesticAccess(routes, priorEditions, cal.clubs) : new Set<string>()
      // July packs include only qualifying draws. Never consult another
      // start to infer the missing direct entrants or Swedish finishers.
      const published = new Set(first ? continental.flatMap(p => Object.keys(p.clubs)) : [])
      const provisional = (code: string, slots: string[]) => {
        const pack = packs.find(p => p.competition === code)
        if (!pack || !slots.length) return
        const taken = new Set(Object.values(routes).flat())
        const ranked = Object.values(pack.clubs).filter(c => !taken.has(c.id) && !published.has(c.id) && (!options.domesticVersion || c.association !== 'LIE')).sort((a, b) => strength(cal.clubs[b.id]) - strength(cal.clubs[a.id]) || (a.id < b.id ? -1 : 1))
        slots.forEach((slot, i) => { if (ranked[i]) (routes[slot] ??= []).push(ranked[i].id) })
      }
      let seeding:Seeding|undefined
      if (c4) {
        seeding={scores:{},eps:[]}
        if (first && history.length && y===2025) {
          seeding.scores=clubRanks(history,y-1,cal.clubs,previous)
        } else if (first && y===2026 && (continental.length===3 || codes.includes('ENG.EFL'))) {
          routes=julyEntries(cal.clubs,published)
          seeding.scores=history.length>=5?clubRanks(history,y-1,cal.clubs,previous):julySeeding(routes,continental)
          seeding.eps=['ENG','ESP']
          seeding.holder=routes['cl.direct'].find(id=>cal.clubs[id].name.includes('Paris Saint-Germain'))
        } else if (!first) {
          const list=pathways(cal,priorEditions,history,y)
          routes=list.routes
          seeding={scores:list.scores,eps:list.eps,holder:previous.get('UEFA.cl')?.champion}
        }
      } else if (continental.length === 3 && y === 2026) {
        if (first) {
          provisional('ENG.1', ['cl.direct', 'cl.direct', 'cl.direct', 'cl.direct', 'el.direct', 'el.direct', 'co.PM'])
          // Only later entry rounds are missing from the published draw.
          if (options.domesticVersion) for (const [host, plan] of Object.entries(allocations)) {
            const slots = [...plan.champions, plan.cup, ...plan.league].filter(slot => !/\.Q[12]/.test(slot))
            provisional(host + '.1', slots)
          }
        } else if (!sweden) provisional('SWE.1', ['cl.Q2C', 'el.Q2', 'co.Q2M', 'co.Q2M'])
      }
      for (const p of domestic) {
        const rule = cupRule(p.competition,y)
        if (rule?.calendar === 'summer') continue
        const prior = previous.get(p.competition)
        if (!first && !prior?.complete && !prior?.deferred) continue
        const field = rule?.generated ? new Map([...leagues, ...(summers.get(y) ?? [])]) : leagues
        const e = rule?.special ? specialCup(cal,p,y,field,previous,new Set([...Object.values(routes).flat(),...published])) : rule ? definedCup(cal, p, y, field, rule, previous) :
          cup(cal, p.competition, p.title, y, leagues, first ? p : undefined, new Set(Object.values(routes).flat()))
        leagues.set(p.competition, e)
      }
      if (options.domesticVersion) continentalPlayoffs(cal, leagues, y)
      if (c4) {
        const order=associationOrder(history,y+1,cal.c45 && start==='2026-07-01'?0:2026)
        const quota=(host:string)=>{
          const plan=allocation(order.indexOf(host)+1)
          return plan.slots.length+1+plan.league.length
        }
        if(cal.c45) gibraltarPlayoff(cal,leagues,y,quota('GIB'))
        splitPlayoffs(cal,leagues,y,{AUT:quota('AUT'),BEL:quota('BEL')})
      }
      const before = cal.editions.length
      europe(cal, y, codes, first ? continental : [], routes, covered, seeding)
      for (const e of cal.editions.slice(before)) {
        if (!c4 && y === 2026) warning(e, 'Missing prior-season domestic qualifiers approximated by starting strength.')
        leagues.set(e.competition, e)
      }
      const european=cal.editions.slice(before)
      if (c4 && european.length===3 && european.every(e=>e.complete)) {
        const results=seasonScores(y,european)
        history.push(results)
        european[0].coefficients=results
      }
      previous = leagues
    }
  }
  for (const e of cal.editions) e.fixtures.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)
  const invalidated = [...new Set([...input.played, ...Object.keys(input.edits)])].filter(k => !cal.keys.has(k))
  return {
    ...input, version: versionFor(options), editions: cal.editions, invalidated,
    played: input.played.filter(k => cal.keys.has(k)),
    edits: Object.fromEntries(Object.entries(input.edits).filter(([k]) => cal.keys.has(k)))
  }
}

export function create(packs: Pack[], seed: number, settings: Settings, options: Options = {}): State {
  check(packs.length, 'Select competitions')
  const input = structuredClone({ packs, seed, settings, options: { domesticVersion: defaultDomesticVersion, restrictReserve: true, ...options }, start: packs[0].start, date: packs[0].start, played: [], edits: {} })
  return project(input)
}

export function current(state: State, code: string) {
  for (let i=state.editions.length-1;i>=0;i--) {
    const edition=state.editions[i]
    if (edition.competition===code) return edition
  }
  throw new Error('No edition for '+code)
}
export function history(state: State) {
  const latest = new Map(state.editions.map(e => [e.competition, e]))
  return state.editions.filter(e => e.complete && e !== latest.get(e.competition))
}

export function apply(state: State, command: Command, settings: Settings = state.settings): State {
  check(state.version === versionFor(state.options), 'Unsupported engine version')
  const { packs, seed, start, date, options, played, edits } = state
  const input: Inputs = { packs, seed, start, date, options, played, edits, settings: { ...settings } }
  if(command.type==='manage')return configure(state,command)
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
      const next = project(input,state)
      check(current(next, e.competition).season !== e.season &&
        (e.deferred || history(next).some(old => editionKey(old) === editionKey(e))), 'Incomplete edition or missing next field')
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
  return project(input,state)
}

function validate(value: unknown, start: Start, settings: Settings): asserts value is State {
  const state = value as State
  check(state?.options && state.version === versionFor(state.options) && state.start === start, 'Invalid club engine snapshot')
  const { packs, seed, date, options, played, edits } = state
  checkSettings(packs, settings) // C1 can toggle detail between engine commands.
  check(Array.isArray(state.invalidated) && state.invalidated.every(id => typeof id === 'string'), 'Invalid correction list')
  check(Array.isArray(played) && new Set(played).size === played.length, 'Invalid played IDs')
  for (const score of Object.values(edits)) validateScore(score)
  const replay = project({ packs, seed, start, date, options, played, edits, settings: state.settings })
  check(!replay.invalidated.length && Array.isArray(state.editions) && replay.editions.length===state.editions.length &&
    replay.editions.every((edition,i)=>JSON.stringify(edition)===JSON.stringify(state.editions[i])),
    'Inconsistent club results or progression')
}

export const clubEngine = { version, create, apply, current, history, date: (state: State) => state.date, validate }
