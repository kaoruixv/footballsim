import {warning,type Calendar} from './calendar'
import {promotable} from './eligibility'
import {poolOrder,type RatingAt} from './pools'
import {reserveTeam} from './reserveRules'
import type {Edition} from './types'

// Destinations for original senior fields, by stable ID and home region.
// A promoted feeder club retains its original region. Explicit reviewed
// regional overrides take priority; an unknown location is never randomized.
const home:Record<string,string>={}
function region(code:string,ids:string){for(const id of ids.split(' '))home[id]=code}
region('GHA.2.1a','7af3279eb13457b2dcb0')
region('GHA.2.1b','0704cd8d58c1f5dfe4ec 428e9cedb2fd628ff4d5 759431ea8298c34b8467 bbba6ad50aa0396f2b26 cdabc3220c200998e206')
region('GHA.2.2','2320f3d287c056eabecc 9dd45f485f2d8415ff7a a0cf6eeeaa1db3d36782 aa39bd17642d8269f925 daafa90dd1ff4cb5ab5f e28960f2acccc75d7eda f6ab1384496590e06721')
region('GHA.2.3','392a1d3eaabf11d70211 584e9dbf7b1e91d262f1 deb3de9c9d9756d8f032 e60dbc2d37f606ac8b8f ee96251453770d2ddf2a')
region('EGY.3.1a','066e6395771e11566916 16fe9d8a04228c5d6c39 9880048bd485c5d989d3 69c2fc568ed6b17e10cd')
region('EGY.3.1b','c11623d39d0929285309')
region('EGY.3.2a','1f213ae19aec9e793422 4174ed2870f93b52e32e 4f7f6711ab85e8642e50 b857ee65b87e9a5816ec d6652addcd19da1726e9 f4b4e6ddf8f91d0c7375 13a34163a72538f4f005 305b56e51fbc0c7ea194 44001f070de20ba97fe1 48b2a47e36122c99051b 68b7b52888c62e4603b1 70f4030d7eb6ccd441a9 8ebb268b55d2c65d8cd3 b1fe4bda2cd53c3c8db8 b47c4c21669aff4f39be e0a3991feaa07032b618 e8857211be2426d921c8 ed1f1ab143cfcc8e1fe1')
region('EGY.3.2b','44810c77df573985fad9 226c494451acf97a0154 54683de7e12ba28e428a a5e7ae3f2cd22eec95d9')
region('EGY.3.3a','4e180da7ae7765a90f49 7e98be7b5132d3fd751c dc2220450d012d59a179 dec699e0097df0bbde43 0b6f1cd68693d62fb4ec')
region('EGY.3.3b','30fa78680db4a4d45230 b00caf1e46180a3dc50c b302a0380b5654d7a89f 7190f58511ce51aa6980 d2093284a2e0b751a5ab fb6c02af5218c1bb194c ff2f8e61ced821c83379')

// The NNL conferences are North/South pairs, not fixed state catchments.
region('NGA.south','0abfb95829aa58a865c7 0feb10bcbfb93648bfa6 12237ccf4d05a874e7f5 1795586cc8f9e40702a3 20601e070fb343694e86 3e9754747c16b9a1ef1d 8f5a43ca9b6c08ebe264 a7a4e4c06498260b6e96 ab614f448e4ee6d891bb c0d1463ed791d46bf924 debddea5eea6fa11c2f4')
region('NGA.north','30a9467784fd9d7aca2c 33c202ace3dd1735c176 3b1b7751fbe4d0bbf67c 4f34b6d9cd9eaecf475e 5adb9cdd4213b86de277 5cfacc3e565d6793d9be 65b5425becb138d9fca4 73571f239d9c302ddf07 e680cfa0980a8eaa299a')

export function settleCafPools(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  for(const target of ['GHA.1','EGY.2','NGA.1']){
    const egypt=target==='EGY.2',nigeria=target==='NGA.1',prefix=egypt?'EGY.3.':nigeria?'NGA.2.':'GHA.2.'
    const codes=(egypt?['1a','1b','2a','2b','3a','3b']:nigeria?['a','b','c','d']:['1a','1b','2','3']).map(g=>prefix+g)
    const upper=leagues.get(target)
    if(!upper?.complete||!upper.table||!codes.every(c=>leagues.get(c)?.complete&&cal.input.settings[c]==='database-only'))continue
    const groups=codes.map(c=>leagues.get(c)!)
    const source=(id:string)=>groups.find(g=>Object.hasOwn(g.clubs,id))
    const upperReg=cal.regulation(target,upper.season)
    const eligible=(id:string)=>{
      const g=source(id)
      if(!g)return false
      const reg=cal.regulation(g.competition,g.season)
      return !upperReg?.excluded?.includes(id)&&!upperReg?.forceDown?.includes(id)&&
        (!upperReg?.promotionLicensed||upperReg.promotionLicensed.includes(id))&&
        (!reg?.promotionLicensed||reg.promotionLicensed.includes(id))&&
        !reserveTeam(g.clubs[id],cal.input.options)&&promotable(cal,g,id,target,fields)
    }
    // Only sporting finalists can receive a berth. Never replace an
    // ineligible group winner with an unsupported arbitrary nomination.
    const race=(ids:string[],label:string)=>poolOrder(cal,groups[0],ids,rating,prefix,prefix+label)
    const ranks=groups.map(g=>g.table!.map(r=>r.club))
    let finalists:string[]
    if(egypt&&year>=2026){
      // Published 2026/27 reform: Upper Egypt top two from each subgroup,
      // separate top two from Cairo, Canal and Bahri. The two previous Bahri
      // subgroups are retained as geographical pools, combined for selection.
      const upperEgypt=race([...ranks[0].slice(0,2),...ranks[1].slice(0,2)],'upper-final')
      const bahri=race([...ranks[4],...ranks[5]],'bahri').slice(0,2)
      const national=race([...ranks[2].slice(0,2),...ranks[3].slice(0,2),...bahri],'other-final')
      finalists=[upperEgypt[0],...national.slice(0,2)]
    }else if(egypt){
      finalists=[0,2,4].map(i=>race([ranks[i][0],ranks[i+1][0]],'pair-'+i)[0])
    }else if(nigeria)finalists=ranks.map(ids=>ids[0])
    else finalists=[race([ranks[0][0],ranks[1][0]],'zone-one-final')[0],ranks[2][0],ranks[3][0]]
    // In the absence of individual future licensing decisions, a sporting
    // pool outcome remains provisional. Explicit exclusions are enforced.
    // Withhold the exchange if any required berth has no lawful winner.
    if(!finalists.every(id=>id&&eligible(id))){
      warning(upper,'Regional feeder exchange withheld: a sporting qualifier is ineligible or unlicensed.');continue
    }
    const current=fields.get(target)!
    const forced=upperReg?.forceDown??[]
    // Egypt's 2026/27 four-down reform is a one-year contraction. Later
    // seasons project three balanced places rather than perpetual shrinkage.
    const count=egypt?(year===2025?2:year===2026?4:3):nigeria?4:3
    const downOrder=[...upper.table.map(r=>r.club).filter(id=>current.includes(id)&&forced.includes(id)),
      ...upper.table.slice().reverse().map(r=>r.club).filter(id=>current.includes(id)&&!forced.includes(id))]
    const down=downOrder.slice(0,count)
    const assigned=new Map<string,number>()
    const destination=(id:string)=>{
      const override=cal.input.options.regions?.[id]
      if(override&&codes.includes(override))return override
      // Consult saved original packs, not a possibly changed current group.
      const original=cal.input.packs.find(p=>codes.includes(p.competition)&&Object.hasOwn(p.clubs,id))?.competition
      if(nigeria){
        const regional=original?codes.indexOf(original)<2?'NGA.south':'NGA.north':home[id]
        const allowed=regional==='NGA.south'?codes.slice(0,2):regional==='NGA.north'?codes.slice(2):[]
        const size=(c:string)=>fields.get(c)!.filter(id=>!finalists.includes(id)).length+(assigned.get(c)??0)
        const choice=allowed.sort((a,b)=>size(a)-size(b)||a.localeCompare(b))[0]
        if(choice)assigned.set(choice,(assigned.get(choice)??0)+1)
        return choice
      }
      return original??home[id]
    }
    const destinations=down.map(destination)
    if(down.length!==count||forced.filter(id=>current.includes(id)).length>count||destinations.some(c=>!c||!codes.includes(c))){
      warning(upper,'Regional feeder exchange withheld: relegation location or administrative disposition unresolved.');continue
    }
    const next=groups.map((g,i)=>fields.get(g.competition)!.filter(id=>!finalists.includes(id)).concat(down.filter((_,j)=>destinations[j]===codes[i])))
    if(next.some(ids=>ids.length<4)){
      warning(upper,'Regional feeder exchange withheld: insufficient remaining regional pool without deeper registrations.');continue
    }
    fields.set(target,current.filter(id=>!down.includes(id)).concat(finalists))
    groups.forEach((g,i)=>{
      fields.set(g.competition,next[i])
      for(const id of finalists.filter(id=>source(id)===g))g.movements.push({club:id,kind:'promotion',target})
      warning(g,'Seeded feeder-only qualification projection; no match results, championship, fixed group sizes or individual licences inferred.')
    })
    down.forEach((id,i)=>upper.movements.push({club:id,kind:'relegation',target:destinations[i]!}))
    warning(upper,'Projected regional feeder exchange; deeper registrations and future licences unavailable.')
  }
}

// FTF Article 35: the four regional champions replace the bottom two
// of each professional group. Professional groups themselves are mixed;
// distribute admissions two per group, without inventing a permanent split.
region('TUN.3.1','3566f80a478a28fb681c af3a6ca51e5c4d01f046 b72ad57c18495b1c1e77 d5cc6812710272e9b3db 8137661247f5d3ff84bd e8c3d0647b88d19b93cb 0b1a16a2f3f38e41bc7d 3b16bf7599d8cffcea7e 500532becce9d0aaf3f8 8b6ed7a5f1c6d389918a a19a4e1d2ae12edbefa8 a508d0c6bc83e420b209 f78a368da0753aad440f')
region('TUN.3.2','f7da8d2926a42a0b9c38 79fc7efa54102ed43303 c8bf5e6df8884d00164b a8eeca957e82bdef3e38 99d205678202d4a67579 cdec301faac1224cf8ee')
region('TUN.3.3','01d261213820f988ff45 16b5e4e590289c39f3a4 4154847100aec1af1de2 43cbe4a8162f49c77d20 5e4c06a2d3b58ffdd8b9 813c512bf7f22d8243ac 8aeba7a49b3ca631d7da c725b8c0c22f13974fd9 3444433b813c6f986c9d 7a16ddb81677172f5f80 d23ad25074405806e89c d28f91d529ff8784a94e 1ce587a4cc2e5b051641 383716ec26954a48bad1 65c439a98146761c839c 84cf9586c9b545b36701')
region('TUN.3.4','bd7a377b633d4433355c 6470c411c285d265fdac 8bdc840e8202283d3970 ba92bf468db53218ea93 caadf2b19fddc931f230 3cd3bc4ad807f1177017 bfd73aa4f58f25952f55 d708d56adb9c31626bc9 f954ace5aed1d0ba1337')
export function settleTunisiaPools(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>){
  const codes=['TUN.3.1','TUN.3.2','TUN.3.3','TUN.3.4'],upperCodes=['TUN.2.a','TUN.2.b']
  if(![...codes,...upperCodes].every(c=>leagues.get(c)?.complete))return
  const groups=codes.map(c=>leagues.get(c)!),uppers=upperCodes.map(c=>leagues.get(c)!)
  const champs=groups.map(g=>g.table?.[0]?.club)
  if(champs.some(id=>!id))return
  const up=champs as string[]
  const choices=uppers.map((e,i)=>{
    const current=fields.get(e.competition)!
    const forced=cal.regulation(e.competition,e.season)?.forceDown??[]
    const order=e.table!.slice().reverse().map(r=>r.club).filter(id=>current.includes(id)).sort((a,b)=>Number(forced.includes(b))-Number(forced.includes(a)))
    return {e,current,forced,down:order.slice(0,2),up:up.slice(i*2,i*2+2)}
  })
  const destination=(id:string)=>cal.input.options.regions?.[id]??cal.input.packs.find(p=>codes.includes(p.competition)&&Object.hasOwn(p.clubs,id))?.competition??home[id]
  if(choices.some(({e,forced,down,up})=>down.length!==2||forced.length>2||down.some(id=>!codes.includes(destination(id)))||up.some(id=>{
    const g=groups.find(g=>Object.hasOwn(g.clubs,id))!
    return !promotable(cal,g,id,e.competition,fields)||reserveTeam(g.clubs[id],cal.input.options)||cal.regulation(e.competition,e.season)?.excluded?.includes(id)
  }))){
    for(const g of groups)warning(g,'Regional exchange withheld: unresolved destination or licence.')
    return
  }
  const next=groups.map(g=>fields.get(g.competition)!.filter(id=>!up.includes(id)).concat(choices.flatMap(c=>c.down).filter(id=>destination(id)===g.competition)))
  if(next.some(ids=>ids.length<4))return
  choices.forEach(({e,current,down,up})=>{
    fields.set(e.competition,current.filter(id=>!down.includes(id)).concat(up))
    for(const id of down)e.movements.push({club:id,kind:'relegation',target:destination(id)})
    for(const id of up)groups.find(g=>Object.hasOwn(g.clubs,id))!.movements.push({club:id,kind:'promotion',target:e.competition})
    warning(e,'Projected allocation of regional champions into mixed professional groups; individual future licences provisional.')
  })
  groups.forEach((g,i)=>fields.set(g.competition,next[i]))
}
