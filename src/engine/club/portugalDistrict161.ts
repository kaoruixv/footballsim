import {warning,type Calendar} from './calendar'
import {promotable} from './eligibility'
import {reserveTeam} from './reserveRules'
import associationDistrict from './portugalDistrictRegions161.json'
import type {Edition} from './types'

const districts=associationDistrict as Record<string,string>
export const portugalDistrictCodes=['acores','algarve','aveiro','beja','braga','braganca','castelo-branco','coimbra','evora','guarda','leiria','lisboa','madeira','portalegre','porto','santarem','setubal','viana','vila-real','viseu'].map(d=>'POR.5.'+d)
const upperCodes=['POR.4.a','POR.4.b','POR.4.c','POR.4.d']
export const portugalDistrict=(id:string)=>districts[id]

// Approximate district association north-to-south order for the
// projected geographic congregation, not club stadium coordinates.
const mainland=['viana','braga','vila-real','braganca','porto','aveiro','viseu','guarda','coimbra','castelo-branco','leiria','santarem','portalegre','lisboa','evora','setubal','beja','algarve']
const islands=['madeira','acores']

// FPF Reg. 2026/27, arts.10, 11, 13, 15: full district nominations,
// seasonal training certification, financial/venue confirmation, island caps.
// Membership alone cannot authorize these moves. An explicit seasonal
// feederEntrants single entry is the district's accepted sporting nomination
// (already top-four and paperwork checked); promotionLicensed is explicit
// administrative clearance. Neither is manufactured from Elo.
export function settlePortugalDistricts(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  if(!portugalDistrictCodes.every(code=>cal.input.packs.some(p=>p.competition===code)))return
  const low=portugalDistrictCodes.map(code=>leagues.get(code)),high=upperCodes.map(code=>leagues.get(code))
  if(low.some(e=>!e?.complete||e.deferred||cal.input.settings[e.competition]!=='database-only')||
    high.some(e=>!e?.complete||e.deferred||!e.feederDecision||e.table?.length!==14||
      cal.input.settings[e.competition]==='database-only'))return
  const higher=high as Edition[],lower=low as Edition[]
  const hold=(reason:string)=>higher.forEach(e=>warning(e,'Portugal district exchange held: '+reason))
  // Historical opening withheld by the database-only feeder ledger. After
  // the 64-team reform, competition format is not sufficiently established.
  if(year!==2026)return
  const down=higher.flatMap(e=>e.feederDecision!.relegated)
  if(down.length!==12||new Set(down).size!==12||higher.some(e=>e.feederDecision!.relegated.some(id=>!fields.get(e.competition)!.includes(id))))return hold('complete sporting relegation set unavailable.')
  if(down.some(id=>!portugalDistrict(id)))return hold('relegated club without verified district association.')
  const selected=lower.map(e=>{
    const admin=cal.regulation(e.competition,e.season)
    const nominations=admin?.feederEntrants
    const code=e.competition
    if(!admin||nominations?.length!==1)return
    const id=nominations[0]
    if(!admin.promotionLicensed?.includes(id)||admin.excluded?.includes(id)||
      admin.forceDown?.includes(id)||!fields.get(code)?.includes(id)||
      code!=='POR.5.'+portugalDistrict(id)||reserveTeam(cal.clubs[id],cal.input.options))return
    return id
  })
  if(selected.some(id=>!id))return hold('twenty separate district nominations with explicit administrative clearance required.')
  const up=selected as string[]
  if(new Set(up).size!==20||up.some(id=>down.includes(id)||higher.some(e=>fields.get(e.competition)!.includes(id))))return hold('duplicate, immediate return, or already playable nomination.')
  const members=[...higher.flatMap(e=>fields.get(e.competition)!).filter(id=>!down.includes(id)),...up]
  if(members.length!==64||new Set(members).size!==64||members.some(id=>!portugalDistrict(id)))return hold('64 unique members with verified district association required.')
  const layout:string[][]=upperCodes.map(()=>[])

  // FPF art.10: island sides in the one proximate airport series for up
  // to four clubs, otherwise 3+2 / 3+3. 2026/27 Madeira B, Azores D:
  // alternate in 2027/28 to A and C. At over six the island nomination
  // requires a separately recorded playoff or exceptional Liga 3 descent.
  for(const [i,island] of islands.entries()){
    const field=members.filter(id=>portugalDistrict(id)===island)
    if(field.length>6)return hold('island capacity exceeded; separate FPF exception or island playoff required.')
    if(field.length<=4)layout[2*i].push(...field)
    else {
      // Exact intra-island grouping requires association-level draw.
      // Avoid a guessed split of five or six clubs.
      return hold('five/six island clubs require confirmed association-level regional redraw.')
    }
  }
  const existing=new Map(higher.flatMap((e,i)=>fields.get(e.competition)!.map(id=>[id,i] as const)))
  const land=members.filter(id=>!islands.includes(portugalDistrict(id))).sort((a,b)=>
    mainland.indexOf(portugalDistrict(a))-mainland.indexOf(portugalDistrict(b))||
    (existing.get(a)??4)-(existing.get(b)??4)||a.localeCompare(b))
  if(land.some(id=>!mainland.includes(portugalDistrict(id))))return hold('district geography unavailable.')
  for(const g of layout)g.push(...land.splice(0,16-g.length))
  if(land.length||layout.some(g=>g.length!==16))return hold('verified geographic division sizes cannot be filled.')
  const target=new Map(layout.flatMap((ids,i)=>ids.map(id=>[id,upperCodes[i]] as const)))
  if(up.some((id,i)=>!promotable(cal,lower[i],id,target.get(id)!,fields)))return hold('receiving series administrative exclusion.')
  for(const [i,e] of higher.entries()){
    fields.set(e.competition,layout[i])
    const own=e.feederDecision!.relegated
    e.feederDecision!.admitted=up.filter(id=>target.get(id)===e.competition)
    for(const club of own)e.movements.push({club,kind:'relegation',target:'POR.5.'+portugalDistrict(club)})
    e.warnings=e.warnings.filter(w=>!w.startsWith('District promotion requires')&&!w.startsWith('The 2027/28 increase'))
    warning(e,'2027/28 64-member field admitted using explicit district nominations; district-based north/south geographic allocation projected. Future competition format not yet verified.')
  }
  // Update earlier Liga 3 relegations to the actual geographically
  // regrouped destination rather than a now-vacant old series.
  for(const e of leagues.values())for(const movement of e.movements)
    if(movement.kind==='relegation'&&upperCodes.includes(movement.target)&&target.has(movement.club))movement.target=target.get(movement.club)!
  for(const [i,e] of lower.entries()){
    const id=up[i],incoming=down.filter(c=>'POR.5.'+portugalDistrict(c)===e.competition)
    fields.set(e.competition,[...fields.get(e.competition)!.filter(c=>c!==id),...incoming])
    e.movements.push({club:id,kind:'promotion',target:target.get(id)!})
  }
}
