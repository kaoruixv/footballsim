import { day, warning, type Calendar } from './calendar'
import {reserveOwner,reserveTeam,reservePromotion} from './reserveRules'
import type {Edition} from './types'

// KNVB 2025/26 beloftenteams PD, pp. 2–3. The ordinary professional/
// amateur boundary stays closed. Future seasons use this format until a
// different verified regulation is supplied.
export function dutchReserveRoute(incumbentRank:number,challengerRank:number) {
  if(incumbentRank>=19&&challengerRank<=2)return 'direct' as const
  if(incumbentRank>=11&&incumbentRank<=18&&challengerRank===1)return 'playoff' as const
  return undefined
}
export function dutchReserveExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>) {
  const upper=leagues.get('NED.2'),lower=leagues.get('NED.3'),top=leagues.get('NED.1')
  if(!upper?.complete||!upper.table||(top&&!top.complete))return
  const upperIds=fields.get('NED.2')!, lowerIds=fields.get('NED.3')
  const isReserve=(id:string)=>reserveTeam(cal.clubs[id],cal.input.options)
  const reserves=upper.table.filter(r=>isReserve(r.club))
  const forced=reserves.filter(r=>{const owner=reserveOwner(cal,r.club);return !!owner&&upperIds.includes(owner)})
  // A reserve following a relegated parent down to the Eerste Divisie
  // must leave. Without Tweede Divisie data, record the actual exit
  // instead of inventing a replacement.
  if(!lower?.table||!lower.complete||!lowerIds) {
    if(lower?.table&&!lower.complete)return
    for(const r of forced){
      upper.movements.push({club:r.club,kind:'relegation',target:'NED.3'})
      fields.set('NED.2',fields.get('NED.2')!.filter(id=>id!==r.club))
      sizes.set('NED.2',sizes.get('NED.2')!-1)
      warning(upper,'Reserve relegated; eligible Tweede Divisie replacement unavailable.')
    }
    return
  }
  const excluded=cal.regulation('NED.3',lower.season)?.excluded??[]
  const blocked=cal.input.options.reservePolicy?cal.regulation('NED.3',lower.season)?.forceDown:undefined
  const eligible=lower.table.filter(r=>isReserve(r.club)&&!excluded.includes(r.club)&&!blocked?.includes(r.club)&&reservePromotion(cal,lower,r.club,'NED.2',fields))
  const pairs:{down:string;up?:string}[]=[]
  const used=new Set<string>()
  for(const r of forced){
    const candidate=eligible.find(c=>!used.has(c.club))
    pairs.push({down:r.club,up:candidate?.club})
    if(candidate)used.add(candidate.club)
  }
  // Only the lowest-ranked reserve normally faces relegation. If a
  // higher-ranked reserve is forced out, the lowest is protected.
  const last=reserves.at(-1),candidate=eligible.find(c=>!used.has(c.club))
  if(!forced.length&&last&&candidate){
    const route=dutchReserveRoute(last.rank,candidate.rank)
    if(route==='direct')pairs.push({down:last.club,up:candidate.club})
    if(route==='playoff'){
      const date=day([...upper.fixtures,...lower.fixtures].map(f=>f.date).sort().at(-1)??lower.season.slice(0,4)+'-05-01',5)
      const tie=cal.tie(lower,'reserve-survival',candidate.club,last.club,date,2)
      if(!tie){lower.complete=false;return}
      if(tie.winner===candidate.club)pairs.push({down:last.club,up:candidate.club})
    }
  }
  for(const {down,up} of pairs) {
    fields.set('NED.2',fields.get('NED.2')!.filter(id=>id!==down))
    fields.set('NED.3',fields.get('NED.3')!.filter(id=>id!==up))
    fields.get('NED.3')!.push(down)
    upper.movements.push({club:down,kind:'relegation',target:'NED.3'})
    if(up){
      fields.get('NED.2')!.push(up)
      lower.movements.push({club:up,kind:'promotion',target:'NED.2'})
    } else {
      sizes.set('NED.2',sizes.get('NED.2')!-1)
      sizes.set('NED.3',sizes.get('NED.3')!+1)
      warning(upper,'No eligible reserve entrant to fill the mandatory vacancy.')
    }
  }
}
