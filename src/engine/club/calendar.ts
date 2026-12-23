import { international } from './windows'
import { check, playMatch, validateScore } from './match'
import { unique, type Outcome } from './formats'
import type { Club, Edition, Fixture, Inputs, Pack, Pairing } from './types'

export const day = (date: string, n = 0) => new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
export function validDate(date: string) {
  check(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && day(date) === date, 'Invalid date ' + date)
}
export const season = (year: number) => year + '-' + String(year + 1).slice(-2)
export const editionKey = (e: Edition) => e.competition + '/' + e.season
export const matchKey = (e: Edition, id: string) => editionKey(e) + '/' + id
export function warning(e: Edition, message: string) {
  if (!e.warnings.includes(message)) e.warnings.push(message)
}

type Plan = Pairing & Pick<Fixture, 'stage' | 'date'> & Partial<Fixture>

// One temporary builder per projection. Neither a cursor nor a mutable cache
// survives the command. Recorded dates take priority over generated windows.
export class Calendar {
  readonly clubs: Record<string, Club> = {}
  readonly editions: Edition[] = []
  readonly keys = new Set<string>()
  private readonly booked = new Set<string>()
  private readonly fixed = new Set<string>()
  private readonly latest = new WeakMap<Edition,Map<string,string>>()
  private readonly adjacentDates = new Map<string, [string, string, string, string]>()
  private readonly europeanDates = new Map<string,string>()
  private readonly played: Set<string>
  constructor(readonly input: Inputs,private readonly play:typeof playMatch=playMatch) {
    this.played = new Set(input.played)
    const register = (c: Club, estimate?: number) => {
      unique([c.id])
      // UEFA eligibility follows the participating association. Preserve
      // geographic affiliations on the original pack and on older saves.
      if (input.options.domesticVersion===2) {
        if (c.association==='NIR' && c.name==='Derry City FC') c={...c,association:'IRL'}
        if (c.association==='WAL' && ['Cardiff City FC','Swansea City AFC','Wrexham AFC','Newport County AFC'].includes(c.name))
          c={...c,association:'ENG'}
      }
      if (c.eloDate) {
        validDate(c.eloDate)
        check(c.eloDate <= input.start && (c.eloSource !== 'clubelo_previous_close' || c.eloDate < input.start), 'Future rating')
      }
      check(c.elo === null || Number.isFinite(c.elo), 'Invalid Elo')
      const previous = this.clubs[c.id]
      if (previous?.elo != null && c.elo != null) check(previous.elo === c.elo, 'Conflicting Elo for ' + c.id)
      if (!previous || previous.elo === null) {
        const value = input.options.estimates?.[c.id] ?? estimate ?? c.estimate ?? previous?.estimate ?? 1450
        check(Number.isFinite(value), 'Invalid estimate')
        this.clubs[c.id] = c.elo == null ? { ...c, estimate: value } : c
      }
    }
    for (const p of input.packs) {
      check(p.start === input.start, 'Mixed historical starts')
      for (const [id, c] of Object.entries(p.clubs)) {
        check(id === c.id, 'Club ID mismatch')
        register(c, p.estimates?.[id])
      }
      for (const g of p.scheduled ?? []) {
        check(Object.keys(g).every(k => ['home', 'away', 'date', 'round'].includes(k)), 'Unexpected scheduled result')
      }
      for (const g of [...p.results, ...p.scheduled ?? []]) {
        validDate(g.date)
        check(g.home !== g.away && p.clubs[g.home] && p.clubs[g.away], 'Invalid historical clubs')
        check(('hg' in g) === (g.date < input.start), 'Historical cutoff violation')
        for (const club of [g.home, g.away]) this.fixed.add(g.date + '/' + club)
      }
    }
    for (const c of input.options.reserve ?? []) register(c)
  }
  add(e: Edition, id: string) {
    const c = this.clubs[id]
    check(c && Object.hasOwn(this.clubs, id), 'Unknown entrant ' + id)
    e.clubs[id] = c
    if (c.eloSource === 'archive_snapshot' || c.eloMarker) warning(e, 'Includes provisional or archive-snapshot Elo observations.')
    if (c.elo === null) warning(e, 'Unrated clubs use separate estimates (default 1450).')
    if (c.placeholder) warning(e, 'Missing access-list entrants represented by synthetic clubs.')
  }
  open(code: string, title: string, label: string, ids: string[], pack?: Pack, stage = 'league') {
    const e: Edition = { competition: code, title, season: label, clubs: {}, fixtures: [], movements: [], complete: false, warnings: [] }
    this.editions.push(e)
    for (const id of unique(ids, code).slice().sort()) this.add(e, id)
    if (pack) {
      if (pack.status === 'retrospective_membership_only') warning(e, 'Retrospective membership only. No verified results.')
      if (pack.status === 'provisional_results') warning(e, 'Provisional results. Unrecorded pairings scheduled as simulations.')
      for (const g of pack.results) {
        validateScore(g)
        check(typeof g.counts === 'boolean' && !!g.id, 'Invalid historical fixture')
        const f: Fixture = {
          id: g.id, stage, date: g.date, home: g.home, away: g.away, counts: g.counts,
          source: 'historical', score: { hg: g.hg, ag: g.ag }
        }
        if (g.round != null) f.round = g.round
        this.game(e, f, undefined, true)
      }
    }
    return e
  }
  game(e: Edition, plan: Plan, first?: Fixture, recorded = false) {
    const { home, away, stage } = plan
    check(home !== away, 'Self fixture')
    this.add(e, home)
    this.add(e, away)
    const id = plan.id ?? [stage, plan.round ?? '', plan.leg ?? '', home, away].map(encodeURIComponent).join(':')
    const key = matchKey(e, id)
    check(!this.keys.has(key), 'Duplicate match ' + key)
    this.keys.add(key)
    let date = plan.date
    validDate(date)
    if (recorded && !plan.score) check(date >= this.input.start, 'Pre-start schedule without result')
    if (!recorded) {
      check(date >= this.input.start, 'Cannot invent pre-start fixtures')
      const busy=(d:string)=>{
        const h=d+'/'+home, a=d+'/'+away
        return this.fixed.has(h)||this.booked.has(h)||this.fixed.has(a)||this.booked.has(a)
      }
      if (this.input.options.domesticVersion===2) {
        const latest=e.competition.startsWith('UEFA.') ? this.europeanDates :
          this.latest.get(e)??new Map<string,string>()
        this.latest.set(e,latest)
        const delay=this.input.options.postponements?.[key]
        if (delay) {
          validDate(delay)
          check(delay>=date && delay<=day(date,14),'Postponement outside rescheduling window')
          date=delay
        }
        // A delayed return leg cannot be overtaken by the next round.
        for (const id of [home,away]) {
          const prior=latest.get(id)
          if (prior && date<=prior) date=day(prior,1)
        }
        const league=/^[A-Z]{3}\.1$/.test(e.competition) && (stage==='league'||stage.startsWith('split-'))
        const blocked=(d:string)=>busy(d)||league && international(d)
        // Summer leagues can leave two qualifying opponents with disjoint
        // rest days for over 60 days. Search up to the actual edition boundary.
        const end=(Number(e.season.slice(0,4))+1)+(e.season.length===4?'-01-01':'-07-01')
        let available=''
        for (const gap of [3,2]) {
          for (let i=0;gap===2 || i<=2;i++) {
            const d=i?day(date,i):date
            if (d>=end) break
            if (blocked(d)) continue
            // Many competitions test the same rest windows. Cache only dates,
            // never bookings, within this projection.
            let adjacent=this.adjacentDates.get(d)
            if (!adjacent) {
              adjacent=[day(d,-1),day(d,1),day(d,-2),day(d,2)]
              this.adjacentDates.set(d,adjacent)
            }
            if (busy(adjacent[0])||busy(adjacent[1])) continue
            if (gap>2 && (busy(adjacent[2])||busy(adjacent[3]))) continue
            available=d
            break
          }
          if (available) {
            if (gap<3) warning(e,'Congestion reduced the target three-day gap between games.')
            break
          }
        }
        check(available, 'No date within season '+key)
        if (available>day(plan.date,14)) warning(e,'Fixture delayed over two weeks due to congestion.')
        date=available
        for (const id of [home,away]) latest.set(id,date)
      } else while (busy(date)) date=day(date,1)
    }
    for (const c of [home, away]) this.booked.add(date + '/' + c)
    const f: Fixture = { source: 'scheduled', counts: true, ...plan, id, date }
    if (this.input.options.domesticVersion===2 && plan.date!==date) f.originalDate=plan.date
    const edit = this.input.edits[key]
    const due = date < this.input.date || this.played.has(key) || edit
    const ready = !f.firstLeg || first?.score
    const result = ready && (edit || (!f.score && due)) ?
      this.play(f, this.clubs, this.input.seed, key, this.input.options, this.input.settings[e.competition] === 'detailed', first, edit) : f
    e.fixtures.push(result)
    return result
  }
  tie(e: Edition, stage: string, home: string, away: string, date: string, legs = 1, neutral = false,
    ref = stage, returnDate = day(date, 7), directKicks = false, drawWinner?: string, noExtraTime = false): Outcome | undefined {
    check(legs === 1 || (legs === 2 && returnDate > date), 'Invalid legs or return date')
    check(!drawWinner || drawWinner === home || drawWinner === away, 'Invalid tie preference')
    const preference = drawWinner ? { drawWinner, noExtraTime } : {}
    const first = this.game(e, { home, away, stage, tie: ref, date, leg: 1, neutral, deciding: legs === 1, directKicks: legs === 1 && directKicks,
      ...(legs === 1 ? preference : {}) })
    const last = legs === 1 ? first : this.game(e, {
      home: away, away: home, stage, tie: ref,
      date: returnDate > first.date ? returnDate : day(first.date, 1), leg: 2, firstLeg: first.id, deciding: true, ...(directKicks ? { directKicks } : {}), ...preference
    }, first)
    if (last.winner) return { winner: last.winner, loser: last.winner === home ? away : home }
  }
  round(e: Edition, stage: string, pairs: Pairing[], date: string, legs = 1, neutral = false, directKicks = false) {
    unique(pairs.flatMap(p => [p.home, p.away]), stage)
    const results = pairs.map(({ home, away }, i) => this.tie(e, stage, home, away, date, legs, neutral,
      stage + '.' + (i + 1), day(date, 7), directKicks))
    if (results.every(r => !!r)) return results.map(r => r!.winner)
  }
}
