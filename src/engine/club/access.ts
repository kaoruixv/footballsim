import { Calendar, day, warning } from './calendar'
import {domesticAwards} from './pathways'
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
    const result=splitFinal(cal,e,top,challenger,start,host==='AUT'?first[n-1]:undefined)
    if (result) {
      e.continentalWinner=result.winner
      e.complete=true
    }
  }
}

// GFL 2026/27 §§3–4. A missing Rock Cup cannot be treated as evidence
// that the champion won both competitions.
export function gibraltarPlayoff(cal:Calendar, leagues:Map<string,Edition>,year:number,places:number) {
  const v3=cal.input.options.qualificationPolicy==='annex-v3'
  // The GFA introduced European playoffs from 2026/27, not 2025/26.
  if(v3&&year<2026)return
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
    if(field.includes(winner)) {
      if(!v3){warning(e,'Challenge winner also won the cup. Ruling required.');return}
      // GFA §5.8 leaves the exceptional overlap to a merit-based ruling.
      // Project four remaining Championship Group clubs, not a duplicate.
      field=ids.slice(2,6).filter(id=>id!==winner)
      warning(e,'GFA §5.8 exceptional cup overlap: merit-based simulated playoff field; official decisions override.')
    }
    e.complete=false
  } else return
  const winners=cal.round(e,'europe-SF',[{home:field[0],away:field[3]},{home:field[1],away:field[2]}],date('05-08'))
  if(!winners) return
  const final=cal.tie(e,'europe-final',winners[0],winners[1],date('05-15'))
  e.continentalWinner=final?.winner
  e.complete=!!final
}

// Ranking is the order before the ties, including any cup exclusions.
// Byes go to the highest seeds. Never draw the next round from a partial one.
function seededPlayoff(cal:Calendar,e:Edition,field:string[],ranked:string[],date:string,finalDate:string,
  leagueCup?:string){
  const order=(a:string,b:string)=>ranked.indexOf(a)-ranked.indexOf(b)
  let remaining=field
  if(field.length>4){
    const byes=8-field.length
    const prelim=field.slice(byes)
    const pairs=prelim.slice(0,prelim.length/2).map((home,i)=>({home,away:prelim[prelim.length-i-1]}))
    const winners=cal.round(e,'europe-QF',pairs,day(date,-6))
    if(!winners)return
    remaining=[...field.slice(0,byes),...winners.sort(order)]
  }
  if(remaining.length>2){
    const pairs=remaining.length===3?[{home:remaining[1],away:remaining[2]}]:
      [0,1].map(i=>({home:remaining[i],away:remaining[3-i]}))
    const winners=cal.round(e,'europe-SF',pairs,date)
    if(!winners)return
    remaining=remaining.length===3?[remaining[0],...winners]:winners.sort(order)
  }
  if(leagueCup){
    if(remaining.length===2){
      const result=cal.tie(e,'europe-qualifier',remaining[0],remaining[1],day(finalDate,-5))
      if(!result)return
      remaining=[result.winner]
    }
    remaining.push(leagueCup)
    remaining.sort(order)
  }
  return cal.tie(e,'europe-final',remaining[0],remaining[1],finalDate)
}

function splitFinal(cal:Calendar,e:Edition,top:string,challenger:string,start:string,opponent?:string){
  if(!opponent)return cal.tie(e,'europe-final',top,challenger,start)
  const semi=cal.tie(e,'europe-SF',challenger,opponent,start)
  if(semi)return cal.tie(e,'europe-final',semi.winner,top,day(start,4),2)
}

// Use the same nominations as UEFA access, stopping just before the
// last Conference berth. This handles cup pass-down, licensing and the
// changing five-year association order without a second allocation table.
export function federationPlayoffs(cal:Calendar,leagues:Map<string,Edition>,year:number,order:string[]){
  const hosts=['AUT','DEN','NED','BUL','ROU','SVK','WAL','NIR']
  if(year===2025)hosts.push('BEL')
  if(year>=2027)hosts.push('SRB')
  if(!hosts.some(host=>leagues.get(host+'.1')?.complete))return
  const v3=cal.input.options.qualificationPolicy==='annex-v3'
  const review=v3||cal.input.options.qualificationPolicy==='annex-v2'
  const {awards,eligible}=domesticAwards(cal,leagues,order,year+1,true,review)
  for(const host of hosts){
    const e=leagues.get(host+'.1'),cup=leagues.get(host+'.Cup')
    if(!e?.complete||!e.table)continue
    if(cup&&!cup.complete&&!cup.deferred){e.complete=false;continue}
    const places=awards.filter(a=>a.host===host)
    if(!places.at(-1)?.slot.startsWith('co.'))continue
    const ruling=cal.regulation(e.competition,e.season)?.qualificationNomination
    if(review&&ruling?.source.trim()&&ruling.lastRoute)continue
    const taken=new Set(places.slice(0,-1).map(a=>a.id))
    const ranked=e.table.map(r=>r.club)
    const available=(id:string)=>!taken.has(id)&&eligible(id,host)
    const open=ranked.filter(available)
    const top=open.filter(id=>ranked.indexOf(id)<6)
    const lower=ranked.slice(6).filter(available)
    const holder=cup?.champion
    const last=[...e.fixtures,...(cup?.fixtures??[])].reduce((d,f)=>f.date>d?f.date:d,'')
    const start=[day(last,4),(year+1)+'-05-20'].sort()[1]
    const missing=()=>warning(e,'No eligible playoff field. The remaining league route follows the access order.')
    let result
    if(host==='AUT'||host==='BEL'||host==='DEN'){
      if(!top.length||!lower.length||host==='AUT'&&top.length<2){missing();continue}
      result=splitFinal(cal,e,top[0],lower[0],start,host==='AUT'?top[1]:undefined)
    }else if(host==='BUL'){
      const candidate=ranked.slice(0,4).find(available)
      const challenger=ranked[4]===holder?ranked[5]:ranked[4]
      if(!candidate||!challenger||!available(challenger)){missing();continue}
      result=splitFinal(cal,e,candidate,challenger,start)
    }else if(host==='ROU'){
      const candidates=ranked.slice(6,10).filter(available)
      if(!candidates.length)continue
      let challenger=candidates[0]
      if(candidates.length>1){
        const tie=cal.tie(e,'europe-SF',challenger,candidates[1],start)
        if(!tie){e.complete=false;continue}
        challenger=tie.winner
      }
      if(!top.length){e.continentalWinner=challenger;continue}
      result=splitFinal(cal,e,top[0],challenger,day(start,6))
    }else{
      let field=open.slice(0,4)
      if(host==='SRB')warning(e,'FSS specifies a four-team playoff. Seeding and home advantage are provisional.')
      let leagueCup:string|undefined
      if(host==='SVK'){
        if(!holder||!ranked.slice(0,3).includes(holder))continue
        field=ranked.slice(3,7).filter(available)
      }
      if(host==='WAL'||host==='NIR'){
        field=ranked.slice(0,7).filter(available)
        if(host==='NIR'){
          const edition=leagues.get('NIR.LeagueCup')
          const nominated=cal.regulation(e.competition,e.season)?.leagueCupWinner
          const native=cal.input.options.registryPolicy==='registry-v1'&&edition
          if(!review&&native&&!edition.complete&&!nominated){missing();continue}
          const winner=review&&edition?(edition.complete?edition.champion:undefined):nominated??(native&&edition.complete?edition.champion:undefined)
          if(review&&!v3){
            // NIFL §7(a,b): ordinary fields are the five ranked
            // teams (or four after an Irish Cup winner is removed),
            // then the League Cup winner enters the final. Overlapping
            // winners, altered quotas and exceptional licences require
            // the committee's explicit ruling under §7(c–e).
            const fifth=ranked.slice(2,7)
            const fieldWithoutHolder=fifth.filter(id=>id!==holder)
            const supported=!!winner&&!!holder&&fifth.length===5&&
              !ranked.slice(0,2).includes(holder)&&ranked.includes(winner)&&
              !fifth.includes(winner)&&available(winner)&&
              taken.has(holder)&&taken.has(ranked[0])&&taken.has(ranked[1])&&
              fieldWithoutHolder.every(available)
            if(!supported){
              warning(e,'NIFL League Cup or exceptional European playoff allocation requires an explicit regulation decision.')
              continue
            }
            field=fieldWithoutHolder
          }
          if(v3&&!winner){
            // Do not complete the European playoff before its cup feeder.
            warning(e,'League Cup winner pending or unavailable.')
            continue
          }
          if(v3){
            // Ordinary projected committee treatment: exclude all already
            // nominated teams; an otherwise eligible cup winner gets a bye
            // to the final. An explicit NIFL ruling overrides this branch.
            warning(e,'NIFL overlapping winners / eligibility: projected ordinary merit allocation; exceptional committee decisions require an explicit ruling.')
          }
          if(winner&&available(winner)){
            leagueCup=winner
            field=field.filter(id=>id!==winner)
            if(!ranked.includes(winner))ranked.push(winner)
          }else if(!winner)warning(e,'League Cup winner unavailable. Only the league entrants contest the European playoff.')
        }
      }
      if(v3&&host==='NIR'&&field.length+Number(!!leagueCup)===1){
        e.continentalWinner=leagueCup??field[0];continue
      }
      if(field.length+Number(!!leagueCup)<2||field.length>6){missing();continue}
      result=seededPlayoff(cal,e,field,ranked,day(start,6),day(start,leagueCup?17:12),leagueCup)
    }
    e.complete=!!result
    if(result)e.continentalWinner=result.winner
  }
}
