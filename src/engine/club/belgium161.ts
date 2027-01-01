import {warning,type Calendar} from './calendar'
import {reserveRulesEnabled,reserveTeam,reservePromotion} from './reserveRules'
import type {Edition} from './types'

const wings=['BEL.3.ffa','BEL.3.vv'] as const
type Wing=typeof wings[number]
const poolsByWing={ 'BEL.3.ffa':['BEL.4.ffa'], 'BEL.3.vv':['BEL.4.vv-a','BEL.4.vv-b'] } as const
type Move={club:string;from:string;to:string;kind:'promotion'|'relegation'}

// Outside bilingual Brussels, affiliation follows the province; see KBVB
// common competition rules B7. A Brussels club needs a known wing or explicit
// declaration. Use exact dated pack membership first, not name-based guesses.
const ffa=new Set(['31a062b51e83c32443a0','28ab56e21f1fcb9c57d0','3d4676f2272e12509cc4','aba21680fe4654ca5525','ca1881f365269bdc88a9','b85dc15006bfb43786bd','b9cffced3b52cb43c5b5','5dddc540c1d7a2de9e5e','582f5a7583b8d9d8f0b0','8a0ec7b1faa99e33a517','fd358cae8f585a591b88'])
const vv=new Set(['1d3691261cf679059e11','1e917ca4ffa077d9f6f4','3342f0fa38cd11f667cb','81161262499ae5851c83','3f6b08d31048fdb791d6','841dae14e8c5b9c8f0a7','91ac76b82cf1613dcd54','b81bb17fa0ce4013af73','763e36aa3449b2c7e69b','bad35cde5f26a36b4dfb','ce0b228db41b4b13ea80','cf9e5f68e527d67b5fc3','b00481faad4bb87353bd','b2fa94ef3b722487877f','e57146033ec686de022d','01748ee0d43a0ad1446b','1a14ae36b2e13d104732','779d35502e3e78ccd05d','94be2984c673acd21fba','94c2de40e9bddfebdde6','b7b9ef9de60896a048f4','bc4b2afd1a4e1a28723c','c908d20343c95ea4c14e','d14d228c92c2f46e1c0a','f4d5e01176abdc6c66b7'])
function wingOf(cal:Calendar,id:string):Wing|undefined{
  const explicit=cal.input.options.regions?.[id]
  if(explicit==='BEL.3.ffa'||explicit==='BEL.4.ffa')return 'BEL.3.ffa'
  if(explicit==='BEL.3.vv'||explicit==='BEL.4.vv-a'||explicit==='BEL.4.vv-b')return 'BEL.3.vv'
  const first=cal.input.packs.find(p=>p.competition.startsWith('BEL.')&&Number(p.competition.split('.')[1])>=3&&p.clubs[id])?.competition
  if(first?.endsWith('.ffa'))return 'BEL.3.ffa'
  if(first?.includes('.vv'))return 'BEL.3.vv'
  if(ffa.has(id))return 'BEL.3.ffa'
  if(vv.has(id))return 'BEL.3.vv'
}
function poolOf(cal:Calendar,id:string,wing:Wing):string|undefined{
  if(wing==='BEL.3.ffa')return 'BEL.4.ffa'
  const explicit=cal.input.options.regions?.[id]
  if(explicit==='BEL.4.vv-a'||explicit==='BEL.4.vv-b')return explicit
  return cal.input.packs.find(p=>p.competition.startsWith('BEL.4.vv-')&&p.clubs[id])?.competition
}
function applyMoves(leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>,moves:Move[]){
  // All source checks precede mutation; do not partially settle a conditional draw.
  if(new Set(moves.map(m=>m.club)).size!==moves.length||moves.some(m=>!fields.get(m.from)?.includes(m.club)||!fields.has(m.to)||fields.get(m.to)!.includes(m.club)))return false
  for(const m of moves){
    fields.set(m.from,fields.get(m.from)!.filter(id=>id!==m.club))
    fields.get(m.to)!.push(m.club)
    const e=leagues.get(m.from)!
    e.movements.push({club:m.club,kind:m.kind,target:m.to})
    if(m.kind==='promotion')e.promoted=[...e.promoted??[],m.club]
    sizes.set(m.from,sizes.get(m.from)!-1);sizes.set(m.to,sizes.get(m.to)!+1)
  }
  return true
}

// Each regulation list belongs to the source edition and target licence tier.
// In Belgium the same D1 regulation's professional list must not reject an
// incoming D2 applicant: the two licence types are distinct.
function eligible(cal:Calendar,e:Edition,id:string,to:string,fields:Map<string,string[]>){
  const admin=cal.regulation(e.competition,e.season)
  if(admin?.excluded?.includes(id)||admin?.forceDown?.includes(id)||admin?.promotionLicensed&&!admin.promotionLicensed.includes(id))return false
  const c=e.clubs[id]
  if(!c)return false
  if(!reserveTeam(c,cal.input.options))return true
  return reserveRulesEnabled(cal.input.options)&&reservePromotion(cal,e,id,to,fields)
}

// Professional promotion is a conditional allocation of two places, not
// automatic promotion for finishing first. A missing licence list is unknown,
// not a denied licence and not permission to invent one.
function professional(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>):Move[]|undefined{
  const upper=leagues.get('BEL.2')
  const groups=wings.map(code=>leagues.get(code)!)
  if(!upper?.complete||!upper.table||cal.input.settings['BEL.2']==='database-only')return
  // The 2025/26 U23 quota transition cannot be reconstructed from unknown
  // opening amateur results. The later two-relegation rule is separate.
  if(upper.season<'2026-27')return
  const licensed=groups.map(e=>cal.regulation(e.competition,e.season)?.promotionLicensed)
  if(licensed.some(list=>list===undefined))return
  const candidates=groups.map((e,i)=>e.table!.slice(0,i===0?-2:5).filter(r=>licensed[i]!.includes(r.club)&&eligible(cal,e,r.club,'BEL.2',fields)&&fields.get(e.competition)!.includes(r.club)).map(r=>r.club))
  const up:Move[]=[]
  for(let i=0;i<2;i++)if(candidates[i].length)up.push({club:candidates[i].shift()!,from:wings[i],to:'BEL.2',kind:'promotion'})
  // A missed wing may offer a second eligible entrant, but that optional
  // allocation is an administrative decision, not an automatic sporting right.
  if(up.length===1){
    const available=candidates.findIndex(ids=>ids.length>0)
    if(available>=0){
      const club=candidates[available][0],e=groups[available]
      if(cal.regulation(e.competition,e.season)?.promotionAdmissions?.includes(club))
        up.push({club,from:wings[available],to:'BEL.2',kind:'promotion'})
    }
  }
  const down=upper.table.slice(-2).map(r=>r.club)
  if(up.length!==2||down.some(id=>!fields.get('BEL.2')?.includes(id)||!wingOf(cal,id)))return
  return [...up,...down.map(club=>({club,from:'BEL.2',to:wingOf(cal,club)!,kind:'relegation' as const}))]
}

function lower(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,wing:Wing,upper:Move[]):Move[]|undefined{
  const top=leagues.get(wing)!,poolCodes=poolsByWing[wing],poolEditions=poolCodes.map(code=>leagues.get(code))
  const incoming=upper.filter(m=>m.to===wing),outgoing=upper.filter(m=>m.from===wing)
  const net=incoming.length-outgoing.length
  if(poolEditions.some(e=>!e?.complete||!e.table||cal.input.settings[e.competition]!=='database-only'))return net===0?[]:undefined
  const lists=poolEditions.map(e=>cal.regulation(e!.competition,e!.season))
  const known=lists.every(r=>r?.promotionAdmissions!==undefined||r?.promotionLicensed!==undefined)
  if(!known)return net===0?[]:undefined
  const admitted:Move[]=[]
  for(let i=0;i<poolCodes.length;i++){
    const code=poolCodes[i],e=poolEditions[i]!,r=lists[i]!
    const ranked=e.table!.map(row=>row.club).filter(id=>fields.get(code)!.includes(id)&&eligible(cal,e,id,wing,fields))
    // Explicit final nominations take precedence. An eligibility list alone
    // permits the standard weighted candidate draw: two FFA, one per VV group.
    const nominations=r.promotionAdmissions
    if(nominations&&(new Set(nominations).size!==nominations.length||nominations.some(id=>!ranked.includes(id))))return
    const ids=nominations??ranked.filter(id=>r.promotionLicensed!.includes(id)).slice(0,wing==='BEL.3.ffa'?2:1)
    if(wing==='BEL.3.vv'&&ids.length===0)return
    admitted.push(...ids.map(club=>({club,from:code,to:wing,kind:'promotion' as const})))
  }
  const need=admitted.length+net
  // FFA's published transition options permit up to two normal exits plus
  // the net upper arrivals. The 10/11-team reform cases are held: a 12-team
  // split cannot silently be reused for a changed field. VV has two direct
  // relegations plus the possible extra places due to 1B arrivals.
  if(need<0||need>4||wing==='BEL.3.ffa'&&(admitted.length>2+outgoing.length||need>2+incoming.length)||wing==='BEL.3.vv'&&(need<2||admitted.length>4))return
  const remaining=top.table!.map(r=>r.club).filter(id=>!outgoing.some(m=>m.club===id)&&fields.get(wing)!.includes(id))
  if(need>remaining.length)return
  const bottom=need?remaining.slice(-need):[]
  if(bottom.some(id=>!poolOf(cal,id,wing)))return
  const down=bottom.map(club=>({club,from:wing,to:poolOf(cal,club,wing)!,kind:'relegation' as const}))
  return [...admitted,...down]
}

export function belgiumExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  // Existing saves without these new fields do not enter this branch. Partial
  // selections also stay closed instead of pretending their missing wing exists.
  const groups=wings.map(code=>leagues.get(code))
  if(groups.some(e=>!e?.complete||!e.table||cal.input.settings[e.competition]==='database-only'))return
  if(groups.some(e=>e!.season<'2026-27'))return
  // The administrative refusal/non-registration paths may change the number
  // and order of relegations. Neither sporting exchange can decide them.
  const boundary=['BEL.2',...wings,...Object.values(poolsByWing).flat()]
  if(boundary.some(code=>cal.regulation(code,groups[0]!.season)?.forceDown?.length)){
    for(const e of groups)warning(e!,'Belgian boundary exchange held: administrative relegation requires a confirmed allocation.')
    return
  }
  const pro=professional(cal,leagues,fields)
  const projected=pro&&wings.map(wing=>lower(cal,leagues,fields,wing,pro))
  if(pro&&projected?.every(moves=>moves!==undefined)&&applyMoves(leagues,fields,sizes,[...pro,...projected.flatMap(m=>m!)])){
    for(const [i,e] of groups.entries())if(!projected[i]!.length)warning(e!,'Feeder promotion held: confirmed admissions or regional allocations unavailable.')
    return
  }
  for(const wing of wings){
    const e=leagues.get(wing)!
    warning(e,'Professional promotion held: season-specific licence, placement or balanced admission decision unavailable.')
    const moves=lower(cal,leagues,fields,wing,[])
    if(!moves?.length||!applyMoves(leagues,fields,sizes,moves))warning(e,'Feeder promotion held: confirmed admissions or regional allocations unavailable.')
  }
}
