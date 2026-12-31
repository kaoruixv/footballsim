import {projectedOpening161} from './americasOpening161'
import {auditedPolicy} from './federations'
import {editionKey, season, warning, type Calendar} from './calendar'
import {emptyRow} from './formats'
import {check,randomFor,strength} from './match'
import {promotable} from './eligibility'
import {reserveTeam,reservePromotion} from './reserveRules'
import type {Club,Edition,LeagueRule,Pack,Promotion} from './types'

export type RatingAt=(club:Club,date:string)=>number

// Exponential races sample without replacement. Each club has its own
// stream so a licence exclusion never changes the order of the others.
export function poolOrder(cal:Calendar,e:Edition,ids:string[],rating:RatingAt=strength,source=e.competition,stream=source){
  const year=parseInt(e.season)
  const asOf=year+(e.season.length===4?'-01-01':'-07-01')
  const previous=e.season.length===4?String(year-1):season(year-1)
  const down=new Set(cal.editions.filter(g=>g.season===previous).flatMap(g=>
    g.movements.filter(m=>m.kind==='relegation'&&m.target===source).map(m=>m.club)))
  return ids.map(id=>{
    const club=cal.clubs[id]
    // Opening Elo already includes development from prior settlements.
    // Clamp extreme gaps and expire the relegation bonus after one season.
    const weight=Math.exp(Math.max(-3,Math.min(3,(rating(club,asOf)-1450)/220)))*(down.has(id)?1.45:1)
    const draw=randomFor(cal.input.seed,stream+'/'+e.season+'/pool/'+id)()
    return {id,key:-Math.log(1-draw)/weight}
  }).sort((a,b)=>a.key-b.key||a.id.localeCompare(b.id)).map(r=>r.id)
}

export function openPool(cal:Calendar,p:Pack,ids:string[],year:number,rule:LeagueRule,first:boolean,rating?:RatingAt){
  const summer=rule.calendar==='summer'
  const e=cal.open(p.competition,p.title,summer?String(year):season(year),ids,first?p:undefined)
  check(!rule.size||rule.size===ids.length,'Unexpected pool size '+editionKey(e))
  warning(e,'Database only. League fixtures are not simulated. Available promotion places use a seeded club pool.')
  // A transient order lets the existing cup and exchange builders read
  // membership. Never expose this as a table, champion or historical result.
  e.table=poolOrder(cal,e,ids,rating).map((id,i)=>emptyRow(id,0,i+1))
  e.complete=true
  if(first&&cal.input.start>year+'-'+(rule.opens??(summer?'04-01':'08-03'))&&!p.results.some(r=>r.counts)){
    if(projectedOpening161(p)){
      warning(e,'Missing opening feeder results: eligible admissions use seeded rating-based projections, not historical awards.')
    }else{
      e.deferred=true
      e.complete=false
      warning(e,'Opening results unavailable. Membership retained without an award.')
    }
  }
  return e
}

// Maximum exchanges without a survival challenge, before eligibility checks.
export const promotionPlaces=(route:Promotion)=>route.automatic+(route.parallelPlayoff?2:Number(!!(route.playoff||route.ladder)&&!route.challenge&&!route.includeIncumbent))

export function poolPlaces(cal:Calendar,e:Edition,route:Promotion,fields:Map<string,string[]>){
  const eligible=e.table!.map(r=>r.club).filter(id=>
    promotable(cal,e,id,route.to,fields)&&
    (!reserveTeam(cal.clubs[id],cal.input.options)||reservePromotion(cal,e,id,route.to,fields)))
  if(e.competition==='NIR.2'&&auditedPolicy(cal.input.options.domesticPolicy)){
    e.promoted=eligible.includes(e.table![0].club)?[e.table![0].club]:[]
    return e.table!.slice(1,6).map(r=>r.club).filter(id=>eligible.includes(id))
  }
  const places=promotionPlaces(route)
  e.promoted=eligible.slice(0,places)
  check(e.promoted.length>=(route.expansion??0),'Insufficient eligible clubs for expansion')
  if(e.promoted.length<places)warning(e,'Insufficient eligible clubs. Unfilled places remain with incumbents.')
  return eligible.slice(places)
}
