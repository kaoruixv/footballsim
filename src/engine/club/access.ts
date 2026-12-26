import { Calendar, day, warning } from './calendar'
import type { Club, Edition } from './types'

// Frozen 2026/27 access bands. Ordered by competition priority. A domestic
// cup place passes down when absent or already claimed by a higher award.
// Reserve two CL direct places and one EL place for C2's titleholders.
// England and Sweden continue to use the pilot routes in europe.ts.
type Slot = 'cl.direct' | 'cl.Q3L' | 'cl.Q2L' | 'cl.PC' | 'cl.Q2C' | 'cl.Q1' |
  'el.direct' | 'el.P' | 'el.Q3M' | 'el.Q2' | 'el.Q1' | 'co.PM' | 'co.Q2M' | 'co.Q1'
export type Allocation = { champions: Slot[]; cup: Slot; league: Slot[] }
export const allocations: Record<string, Allocation> = {}
function band(hosts: string, champions: Slot[], cup: Slot, ...league: Slot[]) {
  for (const host of hosts.split(' ')) allocations[host] = { champions, cup, league }
}
const direct = 'cl.direct', c2 = 'cl.Q2C', c1 = 'cl.Q1', q2 = 'co.Q2M', q1 = 'co.Q1'
band('ITA ESP GER', [direct, direct, direct, direct], 'el.direct', 'el.direct', 'co.PM')
band('FRA', [direct, direct, direct, 'cl.Q3L'], 'el.direct', 'el.direct', 'co.PM')
band('NED', [direct, direct, 'cl.Q3L'], 'el.direct', 'el.Q2', q2)
band('POR', [direct, direct], 'el.direct', 'el.Q2', q2)
band('BEL CZE', [direct, 'cl.Q3L'], 'el.P', 'el.Q2', q2)
band('TUR', [direct, 'cl.Q2L'], 'el.P', 'el.Q2', q2)
band('NOR GRE', ['cl.PC', 'cl.Q3L'], 'el.P', 'el.Q2', q2)
band('AUT SCO', ['cl.PC', 'cl.Q2L'], 'el.Q3M', q2, q2)
band('POL', [c2, 'cl.Q2L'], 'el.Q3M', q2, q2)
band('DEN SUI ISR CYP', [c2], 'el.Q2', q2, q2)
band('CRO SRB SVK SVN', [c2], 'el.Q1', q2, q2)
band('UKR', [direct], 'el.Q1', q2, q2)
band('HUN ROU BUL', [c1], 'el.Q1', q2, q2)
band('AZE IRL MDA ISL', [c1], 'el.Q1', q2, q1)
band('BIH ARM LVA KOS FIN KAZ FRO MLT NIR LTU', [c1], q2, q1, q1)
band('EST ALB MNE LUX WAL GEO', [c1], q1, q1, q1)
band('MKD BLR AND GIB SMR', [c1], q1, q1)

export type Access = Record<string, string[]>
// The Conference title grants Europa League entry only if a domestic
// Champions League route has not already been earned.
export function hasChampionsPlace(prior: Map<string, Edition>, clubs: Record<string, Club>, id?: string) {
  if (!id) return false
  const host = clubs[id].association
  const league = prior.get(host + '.1')
  const quota = allocations[host]?.champions.length
  return !!(quota && league?.complete && league.table?.filter(r => clubs[r.club].association === host)
    .slice(0, quota).some(r => r.club === id))
}

export function domesticAccess(routes: Access, prior: Map<string, Edition>, clubs: Record<string, Club>) {
  const taken = new Set(Object.values(routes).flat())
  const covered = new Set<string>()
  for (const [host, plan] of Object.entries(allocations)) {
    const league = prior.get(host + '.1')
    if (!league?.complete || !league.table) continue
    covered.add(host)
    const cup = prior.get(host + '.Cup')
    const ranked = league.table.map(r => r.club).filter(id => clubs[id].association === host)
    const award = (slot: Slot, source: Edition, club?: string) => {
      if (!club || taken.has(club) || clubs[club].association !== host) return false
      taken.add(club)
      const entrants = routes[slot] ??= []
      entrants.push(club)
      source.movements.push({ club, kind: 'qualification', target: 'UEFA.' + slot.split('.')[0], entry: slot })
      return true
    }
    // A titleholder already inside the CL places vacates its slot. Do not
    // promote a lower finisher into an extra domestic Champions League berth.
    plan.champions.forEach((slot, i) => award(slot, league, ranked[i]))
    const next = (slot: Slot) => award(slot, league, ranked.find(id => !taken.has(id)))
    if (!cup?.complete || !award(plan.cup, cup, cup.champion)) next(plan.cup)
    plan.league.forEach((slot, i) => {
      if (i !== plan.league.length - 1 || !award(slot, league, league.continentalWinner)) next(slot)
    })
  }
  const lie = prior.get('LIE.Cup')
  if (lie?.complete && lie.champion) {
    covered.add('LIE')
    if (!taken.has(lie.champion)) {
      const entrants = routes[q2] ??= []
      entrants.push(lie.champion)
      lie.movements.push({ club: lie.champion, kind: 'qualification', target: 'UEFA.co', entry: q2 })
    }
  }
  return covered
}

const continentalFields=[['NED',4],['DEN',2]] as const
const splitFields=(year:number)=>['AUT',...(year===2025?['BEL']:[])]
export function hasEuropeanPlayoff(host:string,year:number){
  return continentalFields.some(([code])=>code===host)||splitFields(year).includes(host)||host==='GIB'
}

// Resolve the last Conference place before the domestic season ends. If
// there is no cup draw, reserve the corresponding spot for the next team.
export function continentalPlayoffs(cal: Calendar, leagues: Map<string, Edition>, year: number, planFor?:(host:string)=>{slots:string[],league:string[]}) {
  for (const [host, fieldSize] of continentalFields) {
    const league = leagues.get(host + '.1')
    if (!league?.complete || !league.table) continue
    const cup = leagues.get(host + '.Cup')
    const plan = planFor?.(host) ?? allocations[host]
    const ranked = league.table.map(r => r.club)
    if (cup && !cup.complete && !cup.deferred) {
      league.complete=false
      continue
    }
    const pool = ranked.slice('slots' in plan ? plan.slots.length : plan.champions.length)
    const reserved = cup?.champion && pool.includes(cup.champion) ? cup.champion :
      !cup?.champion || ranked.includes(cup.champion) ? pool[0] : undefined
    const open = pool.filter(id => id !== reserved).slice(plan.league.length - 1)
    // At a high association rank, direct places can exhaust Denmark's
    // championship group. With no opponent for the lower-group leader,
    // leave the league complete so the ordinary ranked allocation applies.
    if (fieldSize === 2 && ranked.indexOf(open[0]) >= 6) continue
    const date = (year + 1) + '-06-03'
    const field = fieldSize === 4 ? open.slice(0, 4) : [open[0], open.find(id => ranked.indexOf(id) >= 6)!]
    league.complete = false
    let finalists = field
    if (fieldSize === 4) {
      const winners = cal.round(league, 'europe-SF', [0, 1].map(i => ({ home: field[i], away: field[3-i] })), date)
      if (!winners) continue
      finalists = winners.sort((a,b) => ranked.indexOf(a) - ranked.indexOf(b))
    }
    const result = cal.tie(league, 'europe-final', finalists[0], finalists[1], day(date, 6))
    if (result) {
      league.continentalWinner = result.winner
      league.complete = true
    }
  }
}

// The bottom group supplies a challenger even if its best club has
// already secured the cup berth. Remove that club before picking seeds.
export function splitPlayoffs(cal:Calendar, leagues:Map<string,Edition>, year:number, places:Record<string,number>) {
  for (const host of splitFields(year)) {
    const e=leagues.get(host+'.1'), cup=leagues.get(host+'.Cup')
    if (!e?.complete || !e.table) continue
    e.complete=false
    if (cup && !cup.complete && !cup.deferred) continue
    const all=e.table.map(r=>r.club)
    const first=all.slice(0,6).filter(id=>id!==cup?.champion)
    const challenger=all.slice(6,12).find(id=>id!==cup?.champion)!
    const n=Math.min(places[host],first.length)
    const start=year+1+'-05-27'
    const top=first[n-2]
    let result
    if (host==='AUT') {
      const opponent=first[n-1]
      const semi=cal.tie(e,'europe-SF',challenger,opponent,start)
      if (!semi) continue
      result=cal.tie(e,'europe-final',semi.winner,top,day(start,4),2)
    } else result=cal.tie(e,'europe-final',top,challenger,start)
    if (result) {
      e.continentalWinner=result.winner
      e.complete=true
    }
  }
}

// GFL 2026/27 §§3–4. A missing Rock Cup cannot be treated as evidence
// that the champion won both competitions.
export function gibraltarPlayoff(cal:Calendar, leagues:Map<string,Edition>,year:number,places:number) {
  const e=leagues.get('GIB.1'), cup=leagues.get('GIB.Cup')
  if(!e?.complete || e.table?.length!==11) return
  if(!cup?.champion) { warning(e,'Rock Cup result unavailable. European playoff withheld.'); return }
  const ids=e.table.map(r=>r.club), winner=cup.champion
  const date=(md:string)=>year+1+'-'+md
  let field:string[]
  if(places===3) {
    if(!ids.slice(0,2).includes(winner)) return
    e.complete=false
    const play=cal.tie(e,'play-in',ids[5],ids[6],date('05-01'))
    if(!play) return
    field=[...ids.slice(2,5),play.winner]
  } else if(places===4) {
    field=[...ids.slice(2,6).filter(id=>id!==winner).slice(-3),ids[6]]
    if(field.includes(winner)) { warning(e,'Challenge winner also won the cup. Ruling required.'); return }
    e.complete=false
  } else return
  const winners=cal.round(e,'europe-SF',[{home:field[0],away:field[3]},{home:field[1],away:field[2]}],date('05-08'))
  if(!winners) return
  const final=cal.tie(e,'europe-final',winners[0],winners[1],date('05-15'))
  e.continentalWinner=final?.winner
  e.complete=!!final
}
