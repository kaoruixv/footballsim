import {warning,type Calendar} from './calendar'
import {poolOrder,type RatingAt} from './pools'
import {promotable} from './eligibility'
import {reserveTeam} from './reserveRules'
import {allocate} from './geography'
import {randomFor} from './match'
import type {Edition} from './types'

export const frenchPools='abcdefgh'.split('').map(g=>'FRA.5.'+g)
const upperCodes=['FRA.4.a','FRA.4.b','FRA.4.c']
const region=(january:boolean,i:number)=>i<3?(january?0:1):i<(january?6:5)?(january?1:0):2
// FFF comparison of each 14th against the five teams immediately above it.
// Sporting fixtures only; no retrospective table is constructed.
function comparison(e:Edition,id:string){
  const opponents=new Set(e.table!.slice(8,13).map(r=>r.club))
  let pts=0,gd=0,gf=0,n=0
  for(const f of e.fixtures){
    if(!f.score||f.stage!=='league')continue
    const home=f.home===id,away=f.away===id
    if(!(home&&opponents.has(f.away)||away&&opponents.has(f.home)))continue
    const [a,b]=home?[f.score.hg,f.score.ag]:[f.score.ag,f.score.hg]
    n++;pts+=a>b?3:a===b?1:0;gd+=a-b;gf+=a
  }
  return {pts,gd,gf,n,discipline:e.discipline?.[id]??0}
}

// The pools are part of new saves only; the pack requirement prevents changes
// to existing selective-v9 saves. One seeded candidate per actual source group.
export function settleFranceFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  const pools=frenchPools.map(c=>leagues.get(c)),upper=upperCodes.map(c=>leagues.get(c))
  if(!pools.every(e=>e&&cal.input.settings[e.competition]==='database-only')||!upper.every(e=>e&&cal.input.settings[e.competition]!=='database-only'))return
  const lower=pools as Edition[],higher=upper as Edition[]
  if(lower.some(e=>!e.complete||e.deferred)||higher.some(e=>!e.complete||e.deferred||!e.table||!([16,17].includes(e.table.length))))return
  const down=higher.flatMap(e=>e.table!.slice(14).map(r=>({id:r.club,e})))
  const candidates=higher.map(e=>({id:e.table![13].club,e,...comparison(e,e.table![13].club)}))
  if(candidates.some(c=>c.n!==10))return // missing actual cross-group comparison games
  candidates.sort((a,b)=>a.pts-b.pts||a.gd-b.gd||a.gf-b.gf||b.discipline-a.discipline||
    randomFor(cal.input.seed,a.e.season+'/FRA.4/14th/'+a.id)()-randomFor(cal.input.seed,b.e.season+'/FRA.4/14th/'+b.id)()||a.id.localeCompare(b.id))
  down.push(...candidates.slice(0,2))
  if(down.some(d=>!fields.get(d.e.competition)?.includes(d.id)))return
  const occupied=new Set(higher.flatMap(e=>fields.get(e.competition)!))
  const up=lower.map(e=>{
    const ids=fields.get(e.competition)!
    return poolOrder(cal,e,ids,rating).find(id=>!occupied.has(id)&&!reserveTeam(cal.clubs[id],cal.input.options)&&
      higher.some(dest=>promotable(cal,e,id,dest.competition,fields)))
  })
  if(up.some(id=>!id)){
    for(const e of higher)warning(e,'French feeder exchange held: a complete eligible eight-group admission field is unavailable.')
    return
  }
  const admitted=up as string[],january=cal.input.start==='2026-01-01'
  // The FFF redraws groups annually. Prefer geographically adjacent opening
  // source groups; this is a projected reallocation, not a published draw.
  const slots=higher.map(e=>down.filter(x=>x.e===e).length-(e.table!.length-16))
  const assignment=allocate(admitted,slots,(id,i)=>{
    const group=admitted.indexOf(id),src=lower[group],dest=higher[i]
    if(!promotable(cal,src,id,dest.competition,fields))return Infinity
    return region(january,group)===i?0:10+Math.abs(region(january,group)-i)
  },()=>false,8)
  if(!assignment)return
  // Relegated clubs occupy the vacated feeder slots; the one exceptional
  // additional departure from the 17-club group increases pool size by one.
  const lowerSlots=lower.map(()=>1)
  if(down.length===9){const extra=down.find(d=>d.e.table!.length===17);if(!extra)return;const preferred=lowerSlots.findIndex((_,i)=>region(january,i)===higher.indexOf(extra.e));if(preferred<0)return;lowerSlots[preferred]++}
  const destinations=allocate(down.map(d=>d.id),lowerSlots,(id,i)=>region(january,i)===higher.indexOf(down.find(d=>d.id===id)!.e)?0:10+Math.abs(region(january,i)-higher.indexOf(down.find(d=>d.id===id)!.e)),()=>false,9)
  if(!destinations)return
  higher.forEach((e,i)=>{
    const out=down.filter(d=>d.e===e).map(d=>d.id),incoming=admitted.filter(id=>assignment.get(id)===i)
    fields.set(e.competition,[...fields.get(e.competition)!.filter(id=>!out.includes(id)),...incoming])
    e.feederDecision={from:'FRA.5',relegated:out,admitted:incoming}
    for(const id of out)e.movements.push({club:id,kind:'relegation',target:lower[destinations.get(id)!].competition})
    warning(e,'Eight feeder admissions projected from the verified source groups, conditional on future DNCG and eligibility decisions. Regional allocation projected; no historical results inferred.')
  })
  lower.forEach((e,i)=>{
    const id=admitted[i],incoming=down.filter(d=>destinations.get(d.id)===i).map(d=>d.id)
    fields.set(e.competition,[...fields.get(e.competition)!.filter(c=>c!==id),...incoming])
    e.movements.push({club:id,kind:'promotion',target:higher[assignment.get(id)!].competition})
  })
}
