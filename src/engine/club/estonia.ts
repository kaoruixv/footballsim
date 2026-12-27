import {reserveLevel,reserveOwner,reserveTeam} from './reserveRules'
import { day, warning, type Calendar } from './calendar'
import type { Edition, Promotion } from './types'

// EJL 2027 arts. 12.3, 12.8–12.12, 13.7–8, 17.5 and 18.4.
// Decide this boundary after the Premium playoff. The final membership
// above determines which U21s can enter or must leave Esiliiga.
export function estonianBoundary(code:string,route:Promotion) {
  return code==='EST.3' && route.to==='EST.2' &&
    route.automatic===2 && route.challenge && !route.playoff && !route.ladder
}

const owners:Record<string,string>={
  'Flora':'FC Flora Tallinn', 'Levadia':'FC Levadia Tallinn',
  'Nõmme United':'FC Nõmme United', 'Nõmme Kalju':'JK Nõmme Kalju',
  'Kalev':'Kalev Tallinn', 'Trans':'JK Trans Narva',
  'Tammeka':'JK Tammeka Tartu', 'Vaprus':'Pärnu JK Vaprus'
}

export function estonianExchange(cal:Calendar,lower:Edition,upper:Edition,fields:Map<string,string[]>) {
  if(!upper.complete) { lower.complete=false; return }
  const ranking=lower.table!.map(r=>r.club)
  const incumbents=upper.table!.map(r=>r.club).reverse()
  const top=fields.get('EST.1')
  const current=fields.get('EST.2')!
  const youth=(id:string)=>/\bU21\b/.test(cal.clubs[id].name)
  const policy=cal.regulation(lower.competition,lower.season)
  const forced=new Set(cal.regulation(upper.competition,upper.season)?.forceDown)
  const senior=(id:string)=>{
    if(cal.input.options.reservePolicy)return reserveOwner(cal,id)
    const mapped=cal.input.options.reserveParents?.[id]
    if(mapped) return mapped
    const name=owners[cal.clubs[id].name.split(' U21')[0]]
    return [...(top??[]),...current,...ranking].find(c=>cal.clubs[c].name===name)
  }
  function eligible(id:string) {
    if(policy?.excluded?.includes(id)||policy?.forceDown?.includes(id)) return false
    // A third team cannot leapfrog its U21. Only an independent side
    // or the direct reserve of a first-tier side may play in Esiliiga.
    if(/\bU19\b/.test(cal.clubs[id].name)) return false
    if(cal.input.options.reservePolicy&&reserveTeam(cal.clubs[id],cal.input.options)&&
      (!youth(id)||reserveLevel(cal.clubs[id],cal.input.options)!==2))return false
    if(!youth(id)) return !cal.input.options.reserveParents?.[id]
    const owner=senior(id)
    if(cal.input.options.reservePolicy)return !!owner&&!!top?.includes(owner)
    return !!owner && (top ? top.includes(owner) : !current.includes(owner) && !ranking.includes(owner))
  }
  for(const id of incumbents) if(youth(id)) {
    const owner=senior(id)
    if(owner && (top ? !top.includes(owner) : current.includes(owner))) forced.add(id)
  }
  const bottom=incumbents.slice().sort((a,b)=>Number(forced.has(b))-Number(forced.has(a)))
  const automatic=ranking.slice(0,4).filter(eligible).slice(0,2)
  const threeAllowed=ranking.slice(0,3).every(youth) && incumbents.slice(0,2).every(youth)
  // EJL 12.11.3 restricts a third U21 promotion. An unfilled direct
  // place does not count toward that limit. Preserve older draws on replay.
  const atLimit=cal.c455 ? automatic.filter(youth).length===2 : automatic.every(youth)
  const challenger=ranking.slice(2,6).find(id=>eligible(id) && !automatic.includes(id) &&
    (!youth(id) || threeAllowed || !atLimit))
  const hopefuls=challenger?[...automatic,challenger]:automatic
  const reserves=hopefuls.filter(youth)
  const retained=current.filter(id=>!bottom.slice(0,automatic.length).includes(id))
  const restricted=retained.filter(youth).length+reserves.length>5 || youth(incumbents[2])
  // If the five-team ceiling is at stake, a U21 must displace another
  // U21. Never use the same incumbent twice or reprieve a forced drop.
  const opponents=incumbents.filter(id=>youth(id)&&!forced.has(id))
  const ties:{home:string;away:string}[]=[]
  // Article 12.8 takes precedence over optional U21 ties. A parent
  // coming down creates a compulsory vacancy, never a survival match
  // the reserve could win and thereby join its parent.
  const mandatory=cal.c453 ? automatic.slice(0,forced.size) : []
  if(restricted) for(const home of reserves.slice(0,2).filter(id=>!mandatory.includes(id))) {
    const away=opponents.shift()
    if(away) ties.push({home,away})
  }
  const used=(id:string)=>ties.some(t=>t.home===id || t.away===id)
  const up=automatic.filter(id=>!used(id))
  const available=bottom.filter(id=>!used(id))
  const down=available.slice(0,up.length)
  if(challenger && !used(challenger)) ties.push({home:challenger,away:available[down.length]})
  if(automatic.length<2 || !challenger)
    warning(lower,'EJL 12.12 eligibility exhausted. Unfilled places retained in Esiliiga by rank pending federation confirmation.')
  if([...forced].some(id=>!down.includes(id)))
    warning(upper,'Insufficient eligible replacements for all mandatory demotions. Federation ruling required.')
  lower.promoted=up.slice()
  const last=[...upper.fixtures,...lower.fixtures].reduce((date,f)=>f.date>date?f.date:date,lower.season+'-01-01')
  const results=ties.map(({home,away},i)=>cal.tie(lower,ties.length===1?'survival':'survival-'+(i+1),
    home,away,day(last,5),2))
  if(results.some(r=>!r)) { lower.complete=false; return }
  ties.forEach(({home,away},i)=>{
    if(results[i]!.winner===home) { up.push(home); down.push(away) }
  })
  for(const [from,to,ids,kind] of [[lower,upper,up,'promotion'],[upper,lower,down,'relegation']] as const) {
    fields.set(from.competition,fields.get(from.competition)!.filter(id=>!ids.includes(id)))
    fields.get(to.competition)!.push(...ids)
    for(const club of ids) from.movements.push({club,kind,target:to.competition})
  }
}
