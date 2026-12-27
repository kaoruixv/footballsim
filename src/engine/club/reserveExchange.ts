import {warning,type Calendar} from './calendar'
import {promotable} from './eligibility'
import {reserveLevel,reserveMinimumTier,reserveOwner,reserveSeason,reserveTeam,tierNumber} from './reserveRules'
import type {Edition} from './types'

// Evaluate the receiving field once for all regions, after compulsory
// departures have priority. Do not give the first iterated zone priority.
export function limitSecondTeams(cal:Calendar,upper:Edition,feeders:Edition[],bottom:string[],fields:Map<string,string[]>){
  const target=upper.competition
  if(target!=='AUT.2')return
  const limit=reserveSeason('AUT',upper.season).maxSeconds
  if(limit===undefined)return
  const reserve=(id:string)=>reserveTeam(cal.clubs[id],cal.input.options)
  const arrivals=feeders.flatMap(e=>e.promoted!)
  const retained=fields.get(target)!.filter(id=>reserve(id)&&!bottom.slice(0,arrivals.length).includes(id))
  if(retained.length+arrivals.filter(reserve).length<=limit)return
  // ÖFB selection between excess applicants is unresolved. Retain the
  // first eligible senior in each affected R3 route as a projection.
  for(const e of feeders)if(e.promoted!.some(reserve)){
    e.promoted=e.table!.map(r=>r.club).filter(id=>!reserve(id)&&promotable(cal,e,id,target,fields)).slice(0,e.promoted!.length)
    warning(e,'Three amateur teams maximum in 2. Liga. Senior place projected pending ÖFB admission decisions.')
  }
}

// Loaded exchanges already prioritise compulsory demotions. At the edge
// of the simulated pyramid retain a vacancy and the real movement. Never
// settle on the strength of an incomplete parent or neighbouring group.
export function reserveExits(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  for(const [code,ids] of fields){
    const e=leagues.get(code)!,association=code.slice(0,3),tier=tierNumber(code)
    if(!e.complete||tier<2||!reserveSeason(association,e.season).compulsory)continue
    // BFU §5(5) requires the lowest local group below tier three.
    // Neither the district nor that group's level is in the database.
    if(['AUT','BUL','LVA'].includes(association)&&tier!==2)continue
    const target=association+'.'+(tier+1)
    if([...leagues.keys()].some(key=>key===target||key.startsWith(target+'.')))continue
    const local=[...fields].filter(([key])=>key.startsWith(association+'.'))
    for(const id of [...ids]){
      const owner=reserveOwner(cal,id)
      if(!owner||(reserveMinimumTier(cal,id,fields)??0)<=tier)continue
      const level=reserveLevel(cal.clubs[id],cal.input.options)
      const pending=local.some(([key,members])=>!leagues.get(key)?.complete&&members.some(other=>
        other===owner||reserveLevel(cal.clubs[other],cal.input.options)<level&&reserveOwner(cal,other)===owner))
      if(pending)continue
      const previous=[...leagues.values()].flatMap(g=>g.movements).find(m=>m.club===id&&m.target===code&&m.kind==='relegation')
      if(previous)previous.target=target
      else e.movements.push({club:id,kind:'relegation',target})
      ids.splice(ids.indexOf(id),1)
      sizes.set(code,sizes.get(code)!-1)
      warning(e,'Compulsory reserve relegation. Lower division unavailable, replacement pending.')
    }
  }
}

// A parent or higher sibling can drop into the last loaded division.
// Compare the complete projected fields, including parallel groups, before
// removing anyone. Otherwise an early B exit can hide a C collision.
export function holdConflictingAdmissions(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  const options=cal.input.options
  const location=new Map<string,string>()
  const families=new Map<string,string[]>()
  for(const [code,ids] of fields){
    for(const id of ids){
      location.set(id,code)
      if(!reserveTeam(cal.clubs[id],options))continue
      const owner=reserveOwner(cal,id)
      if(!owner)continue
      const family=families.get(owner)??[owner]
      family.push(id)
      families.set(owner,family)
    }
  }
  const level=(id:string)=>reserveLevel(cal.clubs[id],options)
  for(const family of families.values()){
    for(const id of family.slice(1)){
      const code=location.get(id)!,e=leagues.get(code)!
      if(!e.complete||e.deferred)continue
      const blocked=family.some(other=>{
        const league=location.get(other)
        return league&&leagues.get(league)?.complete&&level(other)<level(id)&&tierNumber(league)>=tierNumber(code)
      })
      if(!blocked)continue
      // Known destinations have already been handled by the exchanges.
      // Withhold only next season's place. Preserve the completed table,
      // historical results and club ID while awaiting a federation ruling.
      const members=fields.get(code)!
      members.splice(members.indexOf(id),1)
      sizes.set(code,sizes.get(code)!-1)
      ;(e.pendingReserveAdmissions??=[]).push(id)
      warning(e,cal.clubs[id].name+' cannot share or outrank a higher team. Next placement awaits a federation decision.')
    }
  }
}
