import { Calendar, day, warning } from './calendar'
import { check } from './match'
import { standings, unique } from './formats'
import type { Edition, LeagueRule, Promotion } from './types'

import { parent, promotable } from './eligibility'
import { regionalPlayoffs } from './regional'

export function finishOrder(cal: Calendar, e: Edition, rule: LeagueRule, date: string) {
  const rows = e.table!
  if (rule.championship === 'four') {
    const winners = cal.round(e, 'title-SF', [0, 1].map(i => ({ home: rows[i].club, away: rows[3-i].club })), date, 1, true)
    if (!winners) return false
    const final = cal.tie(e, 'title-final', winners[0], winners[1], day(date, 7), 1, true)
    if (!final) return false
    const four = rows.slice(0, 4)
    const order = [final.winner, final.loser, ...four.map(r => r.club).filter(c => !winners.includes(c))]
    rows.splice(0, 4, ...order.map(id => four.find(r => r.club === id)!))
  }
  if (rule.playout) {
    const cut=rows.length-rule.playout.bottom
    const high=rows[cut-1], low=rows[cut]
    if (high.points-low.points<=rule.playout.gap) {
      const prefer=high.points===low.points?undefined:high.club
      const result=cal.tie(e,'playout',low.club,high.club,date,2,false,undefined,undefined,false,prefer,!!prefer)
      if (!result) return false
      if (result.winner===low.club) [rows[cut-1],rows[cut]]=[low,high]
    }
  }
  const cuts = []
  if (rule.championship === 'tie') cuts.push(1)
  if (rule.relegationTie) cuts.push(rows.length - rule.relegationTie)
  for (const cut of cuts) {
    const a = rows[cut - 1], b = rows[cut]
    if (a.points !== b.points) continue
    const result = cal.tie(e, cut === 1 ? 'title' : 'relegation', cut === 1 ? a.club : b.club, cut === 1 ? b.club : a.club, date, cut === 1 ? 1 : 2,
      false, undefined, undefined, true)
    if (!result) return false
    if (result.winner === b.club) [rows[cut - 1], rows[cut]] = [b, a]
  }
  rows.forEach((r, i) => { r.rank = i + 1 })
  return true
}

function bracket(cal: Calendar, e: Edition, route: Promotion, ids: string[], date: string) {
  const { playoff, semiLegs = 2, finalLegs = 1, higherSeed } = route
  check(playoff === 4 || playoff === 5 || playoff === 6, 'Invalid playoff format')
  check(ids.length >= playoff, 'Insufficient playoff entrants')
  const field = ids.slice(0, playoff)
  function seeded(stage: string, a: string, b: string, offset: number, legs: number, neutral = false) {
    const [high, low] = ids.indexOf(a) < ids.indexOf(b) ? [a, b] : [b, a]
    const level=route.equalFinalExtraTime && stage==='promotion-final' &&
      e.table!.find(r=>r.club===high)!.points===e.table!.find(r=>r.club===low)!.points
    const direct = higherSeed === 'aggregate' && legs === 2 && !level
    return cal.tie(e, stage, legs === 1 ? high : low, legs === 1 ? low : high, day(date, offset), legs,
      neutral, stage + '.' + high, undefined, false, higherSeed && !level ? high : undefined, direct)?.winner
  }
  if (playoff === 5) {
    const winners = [1, 2].map(i => seeded('eliminator', field[i], field[5-i], 0, 1))
    if (!winners[0] || !winners[1]) return
    const finalist = seeded('promotion-SF', winners[0], winners[1], 6, 2)
    if (finalist) return seeded('promotion-final', field[0], finalist, 18, 1, true)
    return
  }
  // Keep C2's round references, neutral final and date for the
  // original four/six-team path. Only rank-decided ties need a preference.
  if (playoff === 6) {
    const winners = route.eliminatorLegs===2 ?
      [2,3].map(i=>seeded('eliminator',field[i],field[7-i],0,2)) : higherSeed ?
      [2, 3].map(i => seeded('eliminator', field[i], field[7-i], 0, 1)) :
      cal.round(e, 'eliminator', [{ home: field[2], away: field[5] }, { home: field[3], away: field[4] }], date)
    if (!winners?.[0] || !winners[1]) return
    field.splice(2, 4, winners[0], winners[1])
  }
  const pairs = [0, 1].map(i => semiLegs === 2 ? { home: field[3-i], away: field[i] } : { home: field[i], away: field[3-i] })
  const finalists = route.eliminatorLegs===2 ?
    [0,1].map(i=>seeded('promotion-SF',field[i],field[3-i],11,2)) : higherSeed ? [0, 1].map(i => seeded('promotion-SF', field[i], field[3-i], 6, semiLegs)) :
    cal.round(e, 'promotion-SF', pairs, day(date, 6), semiLegs)
  if (!finalists?.[0] || !finalists[1]) return
  if (!higherSeed && finalLegs === 1 && !route.homeFinal)
    return cal.tie(e, 'promotion-final', finalists[0], finalists[1], day(date, 21), 1, true)?.winner
  return seeded('promotion-final', finalists[0], finalists[1], route.eliminatorLegs===2?22:18, finalLegs, finalLegs === 1 && !route.homeFinal)
}

// In a challenge the bracket winner still has to beat a higher-tier club.
// A ladder gives the best league finisher the last bye (France, Norway,
// Scottish Championship). No interdivision tie runs without its opponent.
export function promotion(cal: Calendar, e: Edition, rule: LeagueRule, date: string) {
  const route = rule.promotion
  if (!route) return true
  const { automatic: n, playoff, ladder, ladderLegs = 1 } = route
  const ids = e.table!.map(r => r.club).filter(c => !rule.provisional || promotable(cal,e,c,route.to))
  check(Number.isInteger(n) && n >= 0 && n <= ids.length, 'Invalid promotion places')
  e.promoted = ids.slice(0, n)
  if ((rule.provisional && !cal.input.settings[route.to]) || route.includeIncumbent) return true
  if (!ladder && !playoff) return true
  const field = ids.slice(n, n + (ladder ?? playoff!))
  if (route.periods && playoff) {
    const selected=new Set<string>()
    let offset=0
    for (const count of route.periods) {
      const games=e.fixtures.filter(f=>f.stage==='league' && (f.round??0)>offset && (f.round??0)<=offset+count)
      const table=standings(e.table!.map(r=>r.club),games,{},rule,cal.input.seed,e.competition+offset)
      const qualifier=table.find(r=>ids.slice(n).includes(r.club) && !selected.has(r.club))
      if (qualifier) selected.add(qualifier.club)
      offset+=count
    }
    for (const id of ids.slice(n)) if (selected.size<playoff) selected.add(id)
    field.splice(0,field.length,...ids.filter(id=>selected.has(id)))
  }
  check(field.length === (ladder ?? playoff), 'Insufficient playoff entrants')
  const points = (id: string) => e.table!.find(r => r.club === id)!.points
  let winner: string | undefined
  if (route.automaticGap && points(field[0]) - points(field[1]) > route.automaticGap) winner = field[0]
  else if (ladder) {
    winner = field.pop()!
    for (let i = 1; field.length; i++) {
      const next = field.pop()!
      const result = cal.tie(e, 'ladder-' + i, ladderLegs === 1 ? next : winner, ladderLegs === 1 ? winner : next,
        day(date, (i-1) * (ladderLegs === 2 ? 11 : 6)), ladderLegs)
      if (!result) return false
      winner = result.winner
    }
  } else winner = bracket(cal, e, route, field, date)
  if (!winner) return false
  if (route.challenge) e.challenger = winner
  else e.promoted.push(winner)
  return true
}

// Reserve distinct ranks for each regional feeder. Only selected, complete
// divisions participate. Read the original tables, then update all fields.
export function exchange(cal: Calendar, leagues: Map<string, Edition>, rules: Record<string, LeagueRule>, year: number) {
  const fields = new Map([...leagues].map(([code, e]) => [code, e.table?.map(r => r.club) ?? []]))
  const boundaries = new Map<string, Edition[]>()
  for (const [code, e] of leagues) {
    const route = rules[code].promotion
    if (!route || !e.complete) continue
    check(route.to !== code, 'Cannot promote into the same division')
    const upper = leagues.get(route.to)
    if (!upper) { warning(e, 'Destination division unavailable. No exchange.'); continue }
    if (!upper.complete && !(rules[code].provisional && upper.champion)) continue
    if (!boundaries.has(route.to)) boundaries.set(route.to, [])
    boundaries.get(route.to)!.push(e)
  }
  const sizes=new Map([...fields].map(([code,ids])=>[code,ids.length]))
  const modern=cal.input.options.domesticVersion===2
  for (const [target, feeders] of boundaries) {
    const upper = leagues.get(target)!
    const bottom = upper.table!.map(r => r.club).reverse()
    if (modern) {
      const allowed=(g:Edition,id:string)=>promotable(cal,g,id,target)
      for (const g of feeders) if (rules[g.competition].promotion!.combined) {
        const n=rules[g.competition].promotion!.automatic
        g.promoted=g.table!.filter(r=>allowed(g,r.club)).slice(0,n).map(r=>r.club)
      }
      if (!regionalPlayoffs(cal,feeders,rules,allowed)) {
        for (const g of feeders) if (rules[g.competition].promotion!.combined) g.complete=false
        continue
      }
      // A senior side coming down cannot share its new tier with a reserve.
      // Force the reserve into one of the relegation places, saving the
      // highest placed club that would otherwise have gone down.
      if (feeders.some(g=>rules[g.competition].promotion!.combined)) {
        const incoming=fields.get(target)!
        const forced=new Set(bottom.filter(id=>{
          const owner=parent(cal,id)
          return owner && incoming.includes(owner)
        }))
        bottom.sort((a,b)=>Number(forced.has(b))-Number(forced.has(a)))
      }
    }
    const vacancies=(e:Edition)=>e.promoted!.length-(rules[e.competition].promotion!.expansion??0)
    let automatic = 0, contested = feeders.reduce((n,e)=>n+vacancies(e),0)
    if (modern && feeders.length>1) {
      const slots=feeders.flatMap(g=>Array<string>(vacancies(g)).fill(g.competition))
      const unassigned=bottom.slice(0,slots.length)
      const preferences=new Map<string,string>()
      for (const p of cal.input.packs) if (slots.includes(p.competition))
        for (const id of Object.keys(p.clubs)) preferences.set(id,p.competition)
      const preferred=(id:string)=>cal.input.options.regions?.[id]??preferences.get(id)
      const allocated=slots.map(code=>{
        const i=unassigned.findIndex(id=>preferred(id)===code)
        return i<0?undefined:unassigned.splice(i,1)[0]
      })
      bottom.splice(0,slots.length,...allocated.map(id=>id??unassigned.shift()!))
    }
    for (const e of feeders) {
      const code = e.competition, rule = rules[code], route = rule.promotion!
      const up = e.promoted!.slice(), down = bottom.slice(automatic, automatic + vacancies(e))
      // C2 recorded automatic relegations in table order, then appended
      // any survival playoff loser. Replay must reproduce that exact sequence.
      if (cal.input.options.domesticVersion === undefined) down.reverse()
      automatic += vacancies(e)
      const candidates = e.table!.map(r => r.club).filter(id => !up.includes(id) && (!rule.provisional || promotable(cal,e,id,target)))
      const count = route.challenges ?? Number(!!(route.challenge || route.includeIncumbent || e.challenger))
      let pending = false
      for (let i = 0; i < count; i++) {
        const incumbent = bottom[contested++], challenger = e.challenger ?? candidates[i]
        check(incumbent && challenger, 'Missing survival entrant')
        const summer = rule.calendar === 'summer'
        const last = (division: Edition) => division.fixtures.reduce((d, f) =>
          d > f.date || (division === upper && !['league', 'title', 'relegation'].includes(f.stage) && !f.stage.startsWith('split-')) ? d : f.date, '')
        const date = rule.provisional || route.ladder || route.playoff ? day([last(e), last(upper)].sort()[1], 5)
          : summer ? year + '-11-13' : (year + 1) + '-05-13'
        let winner: string | undefined
        if (route.includeIncumbent) winner = bracket(cal, e, route, [incumbent, ...candidates.slice(0, 3)], date)
        else {
          const legs = route.challengeLegs ?? (route.combined==='runners'?1:2)
          const [a, b] = route.incumbentFirst ? [incumbent, challenger] : [challenger, incumbent]
          winner = cal.tie(e, count === 1 ? 'survival' : 'survival-' + (i+1), a, b, date, legs, legs === 1)?.winner
        }
        if (!winner) pending = true
        else if (winner !== incumbent) { up.push(winner); down.push(incumbent) }
      }
      if (pending) { e.complete = false; continue }
      if (route.expansion) {
        sizes.set(target,sizes.get(target)!+route.expansion)
        sizes.set(code,sizes.get(code)!-route.expansion)
      }
      for (const [source, dest, clubs, kind] of [[code, target, up, 'promotion'], [target, code, down, 'relegation']] as const) {
        const moving = new Set(clubs)
        fields.set(source, fields.get(source)!.filter(id => !moving.has(id)))
        fields.get(dest)!.push(...clubs)
        for (const club of clubs) leagues.get(source)!.movements.push({ club, kind, target: dest })
      }
    }
  }
  unique([...fields.values()].flat(), 'domestic pyramid')
  for (const [code, e] of leagues) if (e.table) check(fields.get(code)!.length === sizes.get(code), 'Unbalanced exchange')
  return fields
}
