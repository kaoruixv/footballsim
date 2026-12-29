import {day} from '../dateMath'
import openingAccess from './uefaAccess2025.json'
import {europeanLeague,europeanPairs,expandedHistory} from './europeResults'
import {playoffPolicy} from './federations'
import { recoverScheduled } from './reconstruction'
import { discipline } from './discipline'
import { barredPairs, phaseDraw, protectedDraw, seededOrder, type RankingList } from './draw'
import { europeanDates } from './windows'
export type Seeding = { scores:RankingList; eps:string[]; holder?:string }
import { Calendar, editionKey, season, warning } from './calendar'
import { pairs } from './domestic'
import { europeanOrder, leaguePhase, resolveSlot, standings, unique, type Outcome } from './formats'
import { check, shuffle, strength } from './match'
import type { Draw, Edition, Pack, Pairing } from './types'

const restrictions=(cal:Calendar,e:Edition)=>cal.regulation(e.competition,e.season)?.prohibited ?? (cal.c45?barredPairs:undefined)
const codes = ['UEFA.cl', 'UEFA.el', 'UEFA.co'] as const
const titles = ['Champions League', 'Europa League', 'Conference League']
type Access = Record<string, string[]>
type Competitions = Map<string, Edition>

// 2026 pilot quotas. A titleholder already in the higher competition never
// enters twice. Cup places pass down to the next eligible league finisher.
export function qualify(previous: Competitions, sweden?: Edition, conferenceInChampions = false): Access {
  const routes: Access = {}
  const taken = new Set<string>()
  function award(source: Edition | undefined, slot: string, club = source?.champion) {
    if (!source || !club || taken.has(club)) return false
    taken.add(club)
    const places = routes[slot] ??= []
    places.push(club)
    source.movements.push({ club, kind: 'qualification', target: 'UEFA.' + slot.split('.')[0] })
    return true
  }
  const pl = previous.get('ENG.1')
  const ranked = pl?.complete ? pl.table!.map(r => r.club) : []
  for (const id of ranked.slice(0, 4)) award(pl, 'cl.direct', id)
  award(previous.get('UEFA.cl'), 'cl.direct')
  award(previous.get('UEFA.el'), 'cl.direct')
  const swe = sweden?.complete ? sweden.table!.map(r => r.club) : []
  award(sweden, 'cl.Q2C', swe[0])
  if (!conferenceInChampions) award(previous.get('UEFA.co'), 'el.direct')
  const next = () => ranked.find(id => !taken.has(id))
  award(pl, 'el.direct', next())
  if (!award(previous.get('ENG.FA'), 'el.direct')) award(pl, 'el.direct', next())
  if (!award(previous.get('ENG.EFL'), 'co.PM')) award(pl, 'co.PM', next())
  for (const slot of ['el.Q2', 'co.Q2M', 'co.Q2M']) award(sweden, slot, swe.find(id => !taken.has(id)))
  return routes
}

// Fill only uncovered access slots, keeping the research draw immutable.
// A supplied reserve is preferable to a named synthetic participant.
function access(cal: Calendar, editions: Edition[], routes: Access, drawn: boolean, covered: Set<string>) {
  const used = new Set(unique([...editions.flatMap(e => Object.keys(e.clubs)), ...Object.values(routes).flat()], 'UEFA access'))
  // Browsing another association's records must not change qualifying.
  // Only the start's reserve and its original UEFA entrants can fill gaps.
  const available = new Set(cal.input.options.restrictReserve ? [
    ...(cal.input.options.reserve ?? []).map(c => c.id),
    ...cal.input.packs.filter(p => p.competition.startsWith('UEFA.')).flatMap(p => Object.keys(p.clubs))
  ] : Object.keys(cal.clubs))
  const pool = [...available].map(id => cal.clubs[id])
    .filter(c => !used.has(c.id) && !['ENG', 'SWE'].includes(c.association) &&
      !(cal.input.options.domesticVersion && (c.association === 'RUS' || covered.has(c.association))) && !c.placeholder)
    .sort((a, b) => strength(b) - strength(a) || (a.id < b.id ? -1 : 1))
  let serial = 0
  function fill(slot: string, n: number) {
    const group = (routes[slot] ??= []).slice()
    check(group.length <= n, 'Excess entries ' + slot)
    while (group.length < n) {
      const club = pool.shift()
      if (club) group.push(club.id)
      else {
        let id: string
        do { id = 'c2-reserve-' + (++serial) } while (used.has(id))
        cal.clubs[id] = { id, name: 'Unconfirmed entrant ' + serial, association: 'UNK', elo: null, estimate: 1450, placeholder: true }
        used.add(id)
        group.push(id)
      }
    }
    routes[slot] = group
  }
  for (const e of editions) warning(e, 'Provisional access list. Vacancies filled by available strengths, then placeholders. Draws omit country and pot constraints.')
  fill('cl.direct', 29); fill('el.direct', 13)
  fill('cl.PC', 4); fill('cl.Q3L', 6); fill('el.P', 5); fill('el.Q3M', 3); fill('co.PM', 5)
  if (!drawn) {
    fill('cl.Q2C', 10); fill('cl.Q2L', 4); fill('cl.Q1', 28)
    fill('el.Q2', 12); fill('el.Q1', 12)
    fill('co.Q2M', 54); fill('co.Q1', 52)
  }
  for (const [slot, ids] of Object.entries(routes)) {
    const e = editions.find(e => e.competition === 'UEFA.' + slot.split('.')[0])!
    for (const id of ids) cal.add(e, id)
  }
  return routes
}

// Q1/Q2 sizes vary with the holder vacancies. Check the fixed
// boundaries independently of the draw implementation.
const fieldSizes:Record<string,Record<string,number>>={
  'UEFA.cl':{Q2C:24,Q3C:12,Q3L:8,'PO-C':10,'PO-L':4},
  'UEFA.el':{Q3C:12,Q3M:14,PO:24},
  'UEFA.co':{Q3C:8,Q3M:52,'PO-C':10,'PO-M':38}
}

type Path = { win: string[]; lose: string[] }
function qualifying(cal: Calendar, year: number, editions: Edition[], packs: Pack[], routes: Access, covered = new Set<string>(), seed?:Seeding) {
  const drawn = packs.length > 0
  const a = seed ? routes : access(cal, editions, routes, drawn, covered)
  if (seed) {
    unique([...editions.flatMap(e=>Object.keys(e.clubs)),...Object.values(a).flat()], 'UEFA entry')
    for (const e of editions) {
      e.entries=Object.fromEntries(Object.entries(a).filter(([slot])=>slot.startsWith(e.competition.slice(5)+'.')))
      for (const id of Object.values(e.entries).flat()) cal.add(e,id)
      if (e.competition==='UEFA.cl') e.performanceSpots=seed.eps
      if(cal.input.options.uefaPolicy) {
        if(year===2025&&drawn)warning(e,'Published 2025 first and second qualifying draws. Later draws depend on the qualifying results.')
        else warning(e,drawn?'Published opening ties. Later entries reflect the July cutoff.':
          cal.input.options.qualificationPolicy?'Projected Annex access; domestic regulation review remains incomplete. No unknown nominees are filled from strength.':
          'Projected access. Missing leagues use same-association reserves.')
      } else warning(e,drawn?'Published opening ties. Later entrants and relative seeds reflect the July cutoff.':
        'Projected access. Missing leagues use same-association reserves. Coefficients cover simulated seasons only.')
    }
  }
  const [cl, el, co] = editions
  // Karviná's July 2 exclusion moved Plzeň to the EL play-off,
  // Hradec to EL Q2 and Jablonec to Conference Q2.
  const substitutions=new Map<string,string>()
  if(drawn&&year===2026&&cal.cutoff&&cal.cutoff>'2026-07-02'){
    const [plzen,hradec,jablonec]=['Plzeň','Hradec Králové','Jablonec'].map(name=>
      Object.values(cal.clubs).find(c=>c.association==='CZE'&&c.name.includes(name))?.id)
    const entrants=a['el.P']
    const index=entrants.findIndex(id=>cal.clubs[id].name.includes('Karvin'))
    if(plzen&&hradec&&jablonec&&index!==-1){
      substitutions.set(plzen,hradec)
      substitutions.set(hradec,jablonec)
      delete el.clubs[entrants[index]]
      entrants[index]=plzen
      cal.add(el,hradec)
      cal.add(co,jablonec)
      delete co.clubs[hradec]
    }
  }
  // Q2, Q3 and PO draws precede the resolution of the previous ties.
  // The winner proxy uses the higher coefficient, a transfer the lower.
  const proxies:RankingList = {...seed?.scores}
  const outcomes = new Map<string, Outcome>()
  const publishedIds = new Set<string>()
  if (drawn) for (const p of packs) {
    check(p.status === 'qualifying_draw' && Array.isArray(p.ties), 'Expected the July qualifying draw')
    const direct: string[] = []
    for (const tie of p.ties as Draw[]) {
      check(tie.id.startsWith(p.competition.slice(5) + '.Q' + tie.round + '.') && !publishedIds.has(tie.id), 'Invalid draw ID')
      publishedIds.add(tie.id)
      const entries=editions.find(e=>e.competition===p.competition)?.entries
      const suffix=tie.round===1 || p.competition==='UEFA.el' ? '' :
        tie.path==='champions'?'C':tie.path==='league'?'L':'M'
      const route=p.competition.slice(5)+'.Q'+tie.round+suffix
      for (const slot of [tie.first, tie.second]) if ('club' in slot) {
        direct.push(slot.club)
        if (entries) (entries[route]??=[]).push(substitutions.get(slot.club)??slot.club)
      }
    }
    check(unique(direct, p.competition).length === Object.keys(p.clubs).length, 'Incomplete direct entries')
  }
  const transfer = (from: Edition, to: Edition, stage: string, ids: string[]) => {
    for (const club of ids) (from.transfers ??= []).push({ club, target: to.competition, stage })
  }
  const consumed = new Set<string>()
  const expected: Record<string, number[]> = year===2025 ? {
    Q1:[14,8,24],Q2C:[12,0,6],Q2L:[3,0,0],Q2:[0,8,0],Q2M:[0,0,44]
  } : { Q1: [14, 6, 26], Q2C: [12, 0, 6], Q2L: [2, 0, 0], Q2: [0, 9, 0], Q2M: [0, 0, 43] }
  let pending = false
  // Round barriers ensure that loser slots never draw from a partially
  // completed tie, even when the caller plays matches out of date order.
  function path(e: Edition, stage: string, r: number, ids: string[], name = 'main'): Path {
    const code = e.competition
    const p = packs.find(p => p.competition === code)
    const published = p && r <= 2
    const selected = published ? (p.ties as Draw[]).filter(t => t.round === r && t.path === name).sort((a, b) => a.id < b.id ? -1 : 1) : []
    let draw = published ? selected.map(t => {
      function club(slot: Draw['first']) {
        if ('tie' in slot) {
          const k = slot.tie + '/' + slot.take
          check(!consumed.has(k), 'Repeated dependency ' + k)
          consumed.add(k)
        } else check(p!.clubs[slot.club], 'Unlisted draw club')
        const id=resolveSlot(slot, outcomes)
        return 'club' in slot?substitutions.get(id)??id:id
      }
      return { id: t.id, home: club(t.first), away: club(t.second) }
    }) : (seed ? protectedDraw(ids,cal.clubs,proxies,cal.input.seed,editionKey(e)+stage,restrictions(cal,e))
      : pairs(shuffle(unique(ids, stage).slice().sort(), cal.input.seed, editionKey(e) + stage)))
      .map((pair, i) => ({ ...pair, id: code.slice(5) + '.' + stage + '.' + (i + 1) }))
    const actual=europeanPairs(cal.input.start,cal.input.options,e,stage,draw.flatMap(t=>[t.home,t.away]))
    if(actual){
      // A venue reversal must preserve the published tie ID consumed by Q2.
      const tieIds=new Map(draw.map(t=>[[t.home,t.away].sort().join('/'),t.id]))
      const ordered=actual.map((g,i)=>({
        home:g.home,away:g.away,id:published?tieIds.get([g.home,g.away].sort().join('/')):draw[i].id
      }))
      if(ordered.every(g=>g.id))draw=ordered.map(g=>({...g,id:g.id!}))
    }
    if (seed && !published && draw.some(g=>cal.clubs[g.home].association===cal.clubs[g.away].association))
      warning(e,'Country protection relaxed in '+stage+' due to the available draw.')
    if ((drawn || !seed) && expected[stage]) check(draw.length === expected[stage][editions.indexOf(e)], 'Incomplete draw ' + code + ' ' + stage)
    const entrants=unique(draw.flatMap(g => [g.home, g.away]), stage)
    if(cal.input.options.uefaPolicy) {
      const required=fieldSizes[code][stage]
      if(required) check(entrants.length===required,'Incorrect field '+code+' '+stage)
      if(!published) check(entrants.length===ids.length,'Incomplete draw '+code+' '+stage)
    }
    const dates = code === 'UEFA.cl' ? ['07-07', '07-14', '07-21', '07-28', '08-04', '08-11', '08-18', '08-25'] :
      ['07-09', '07-16', '07-23', '07-30', '08-06', '08-13', '08-20', '08-27']
    const opening=year+'-07-'+(code==='UEFA.cl'?'08':'10')
    const when = (i: number) => (published && p.legWindows?.[i]?.[0]) ||
      (year===2025&&drawn?day(opening,7*i):year+'-'+dates[i])
    const win: string[] = [], lose: string[] = []
    for (const t of draw) {
      check(!outcomes.has(t.id), 'Duplicate tie ' + t.id)
      const result = cal.tie(e, stage, t.home, t.away, when(2 * r - 2), 2, false, t.id, when(2 * r - 1))
      if (result) {
        outcomes.set(t.id,result)
        win.push(result.winner)
        lose.push(result.loser)
        if (seed) {
          const a=seed.scores[t.home]??0, b=seed.scores[t.away]??0
          proxies[result.winner]=Math.max(a,b)
          proxies[result.loser]=Math.min(a,b)
        }
      }
      else pending = true
    }
    return { win, lose }
  }
  const c1 = path(cl, 'Q1', 1, a['cl.Q1'], 'champions')
  const e1 = path(el, 'Q1', 1, a['el.Q1'])
  const f1 = path(co, 'Q1', 1, a['co.Q1'])
  if (pending) return
  const cc = path(cl, 'Q2C', 2, [...c1.win, ...a['cl.Q2C'] ?? []], 'champions')
  const lc = path(cl, 'Q2L', 2, a['cl.Q2L'], 'league')
  const e2 = path(el, 'Q2', 2, [...e1.win, ...a['el.Q2'] ?? []])
  const byeCount=seed && !drawn ? 16-c1.lose.length : 2
  const losers=seed && !drawn ? shuffle(c1.lose,cal.input.seed,editionKey(co)+'/byes') : c1.lose
  const fc = path(co, 'Q2C', 2, losers.slice(byeCount), 'champions')
  const fm = path(co, 'Q2M', 2, [...f1.win, ...e1.lose, ...a['co.Q2M'] ?? []])
  const byes = drawn ? [...outcomes].filter(([id]) => id.startsWith('cl.Q1.') && !consumed.has(id + '/loser'))
    .map(([, v]) => v.loser) : losers.slice(0, byeCount)
  check(byes.length === byeCount, 'Incorrect Conference byes')
  transfer(cl, co, 'Q2C', c1.lose.filter(id => !byes.includes(id)))
  transfer(cl, co, 'Q3C', byes)
  transfer(el, co, 'Q2M', e1.lose)
  if(drawn && cal.input.options.uefaPolicy) {
    for(const id of outcomes.keys()) if(id.includes('.Q1.')) {
      check(consumed.has(id+'/winner'),'Unassigned qualifying winner '+id)
      if(id.startsWith('el.')) check(consumed.has(id+'/loser'),'Unassigned Europa loser '+id)
    }
  }
  if (pending) return
  transfer(cl, el, 'Q3C', cc.lose)
  transfer(cl, el, 'Q3M', lc.lose)
  transfer(el, co, 'Q3M', e2.lose)
  const c3 = path(cl, 'Q3C', 3, cc.win)
  const l3 = path(cl, 'Q3L', 3, [...lc.win, ...a['cl.Q3L']])
  const ec = path(el, 'Q3C', 3, cc.lose)
  const em = path(el, 'Q3M', 3, [...lc.lose, ...e2.win, ...a['el.Q3M']])
  const f3 = path(co, 'Q3C', 3, [...byes, ...fc.win])
  const m3 = path(co, 'Q3M', 3, [...e2.lose, ...fm.win])
  if (pending) return
  transfer(cl, el, 'PO', c3.lose)
  transfer(cl, el, 'league', l3.lose)
  transfer(el, co, 'PO-C', ec.lose)
  transfer(el, co, 'PO-M', em.lose)
  const cp = path(cl, 'PO-C', 4, [...c3.win, ...a['cl.PC']])
  const lp = path(cl, 'PO-L', 4, l3.win)
  const ep = path(el, 'PO', 4, [...ec.win, ...em.win, ...c3.lose, ...a['el.P']])
  const fp = path(co, 'PO-C', 4, [...f3.win, ...ec.lose])
  const mp = path(co, 'PO-M', 4, [...m3.win, ...em.lose, ...a['co.PM']])
  if (pending) return
  transfer(cl, el, 'league', [...cp.lose, ...lp.lose])
  transfer(el, co, 'league', ep.lose)
  const fields = [
    [...a['cl.direct'], ...cp.win, ...lp.win],
    [...a['el.direct'], ...ep.win, ...cp.lose, ...lp.lose, ...l3.lose],
    [...fp.win, ...mp.win, ...ep.lose]
  ]
  unique(fields.flat(), 'UEFA league phases')
  return fields
}

function finals(cal: Calendar, e: Edition, year: number, field: string[], p?: Pack, seed?:Seeding) {
  const windows=europeanDates(e.competition,year)
  const key = editionKey(e), games = e.competition === 'UEFA.co' ? 6 : 8
  const n = year + 1
  check(unique(field).length === 36, 'Invalid league phase field '+key+' '+field.length)
  e.field = field.slice().sort()
  const recorded=europeanLeague(cal.input.start,cal.input.options,e,field)
  if(recorded){
    for(const {date,home,away,round} of recorded)cal.game(e,{date,home,away,round,stage:'league'},undefined,true)
  }else if (p) {
    const recovered=!cal.input.options.uefaPolicy && cal.c45 && recoverScheduled(cal,e,p,field,games)
    const schedule=recovered ? [...p.scheduled??[],recovered].sort((a,b)=>a.round-b.round) : p.scheduled??[]
    for (const g of schedule) cal.game(e, { ...g, stage: 'league' }, undefined, g!==recovered)
  } else {
    const dates = seed ? windows.league : games === 6 ? ['10-02', '10-23', '11-06', '11-27', '12-11', '12-18'] :
      ['09-16', '10-01', '10-22', '11-05', '11-26', '12-10', '01-20', '01-28']
    const draw = seed && phaseDraw(seededOrder(field,seed.scores,cal.input.seed,key,
      e.competition==='UEFA.cl'?seed.holder:undefined),cal.clubs,games===6,cal.input.seed,key,restrictions(cal,e),playoffPolicy(cal.input.options.domesticPolicy))
    if (draw) {
      e.pots=draw.pots
      if (draw.adjusted) warning(e,'Pot boundary adjusted because the country limits were mathematically impossible.')
      if (draw.penalty) warning(e,'Country constraints relaxed for the league draw.')
    }
    const rounds=draw?.games ?? leaguePhase(field,games,cal.input.seed,key)
    rounds.forEach((round, i) => {
      for (const g of round) cal.game(e, { ...g, stage: 'league', round: i + 1, date: (i < 6 ? year : n) + '-' + dates[i] })
    })
  }
  const phase = e.fixtures.filter(f => f.stage === 'league' && f.counts)
  if (field.some(id => {
    const played = phase.filter(g => g.home === id || g.away === id)
    if(cal.c45 && (new Set(played.map(f=>f.round)).size!==games ||
      played.filter(f=>f.home===id).length!==games/2)) return true
    return played.length !== games || new Set(played.map(g => g.home === id ? g.away : g.home)).size !== games
  })) {
    warning(e, 'Incomplete league phase. Progression withheld.')
    return
  }
  const configured=cal.input.options.rankings?.[e.competition]
  const rules=cal.c45?{...configured,...cal.regulation(e.competition,e.season)?.ranking}:configured
  if(cal.c45 && rules) {
    e.discipline=rules.discipline=discipline(cal,e,phase,field,rules.discipline)
    if(e.discipline && !configured?.discipline && !cal.regulation(e.competition,e.season)?.ranking?.discipline)
      warning(e,'League discipline uses player reports and estimated cards where reports are absent.')
  }
  e.table = standings(field, phase, {}, { order: europeanOrder, coefficient:seed?.scores, ...rules }, cal.input.seed, key)
  if (phase.some(g => !g.score)) return
  if (seed && !rules?.discipline) warning(e,cal.c45?'Discipline unavailable. Coefficient then lots resolve residual ties.':'Discipline unavailable. Residual ties use seeded lots.')
  else if (!seed && (!rules?.discipline || !rules.coefficient)) warning(e, 'Unavailable discipline or coefficients omitted. Residual ties use seeded lots.')
  const ranked = e.table.map(row => row.club)
  // Rank bands 9/10 meet 23/24, 11/12 meet 21/22, etc. The best
  // eight receive byes and host the returns against the opposite bands.
  const band = (i: number) => shuffle(ranked.slice(i, i + 2), cal.input.seed, key + '/band/' + i)
  const play: Pairing[] = []
  for (let i = 8; i < 16; i += 2) band(i).forEach((away, j) => play.push({ home: band(30 - i)[j], away }))
  const survivors = cal.round(e, 'knockout-playoff', play, seed?windows.knockout[0]:n + '-02-15', 2)
  if (!survivors) return
  const last16: Pairing[] = []
  for (let i = 0; i < 8; i += 2) band(i).forEach((away, j) => last16.push({ home: survivors[6 - i + j], away }))
  let winners = cal.round(e, 'R16', last16, seed?windows.knockout[1]:n + '-03-07', 2)
  if (!winners) return
  for (const [stage, date] of [['QF', '04-06'], ['SF', '04-28'], ['final', '05-27']] as const) {
    // R16 positions are [1/2 left,right, 3/4 left,right, 5/6 ..., 7/8 ...].
    // Keep each side intact and carry the seed's return leg through upsets.
    const field = winners
    const matches = seed ? (stage==='final' ? [{home:field[0],away:field[1]}] :
      field.slice(0,field.length/2).map((away,i)=>({home:field[field.length-2-i+2*(i%2)],away}))) :
      pairs(winners).map(({ home, away }) => ({ home: away, away: home }))
    winners = cal.round(e, stage, matches, seed?windows.knockout[stage==='QF'?2:stage==='SF'?3:4]:n + '-' + date, stage === 'final' ? 1 : 2, stage === 'final')
    if (!winners) return
  }
  e.complete = true
  e.champion = winners[0]
}

export function europe(cal: Calendar, year: number, active: string[], packs: Pack[], routes: Access, covered = new Set<string>(), seed?:Seeding) {
  // The January packs already contain the eventual league entrants and
  // autumn results. Start from June's draw instead, including eliminated
  // teams. The normal transfer rules then determine all three fields.
  if(year===2025&&packs.length===3&&expandedHistory(cal.input.options)){
    routes=openingAccess.entries
    seed={...seed,scores:{...seed?.scores},eps:['ENG','ESP']}
    packs=packs.map(p=>{
      const ties=openingAccess.ties[p.competition.slice(5) as keyof typeof openingAccess.ties]
      const clubs:Pack['clubs']={}
      for(const tie of ties)for(const slot of [tie.first,tie.second]){
        if('club' in slot&&slot.club)clubs[slot.club]=cal.clubs[slot.club]
      }
      return {...p,status:'qualifying_draw',clubs,ties,results:[],scheduled:[]}
    })
  }
  const editions: Edition[] = []
  for (const [i, code] of codes.entries()) {
    if (!active.includes(code)) continue
    const p = packs.find(p => p.competition === code)
    const e = cal.open(code, titles[i], season(year), p ? Object.keys(p.clubs) : [], p)
    if (p?.status === 'league_phase') finals(cal, e, year, Object.keys(p.clubs), p, seed)
    else editions.push(e)
  }
  if (!editions.length) return
  if (editions.length !== 3) {
    for (const e of editions) warning(e, 'All three UEFA competitions are required for linked qualifying.')
    return
  }
  const fields = qualifying(cal, year, editions, packs, routes, covered, seed)
  if (fields) editions.forEach((e, i) => finals(cal, e, year, fields[i], undefined, seed))
}
