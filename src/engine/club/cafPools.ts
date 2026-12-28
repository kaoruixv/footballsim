import {shuffle} from './match'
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

// Algerian regional catchments, based on the senior club home city. The
// two national Ligue 2 groups may be rebalanced separately; these are
// projected tier-three destinations, never reported as a later official draw.
region('ALG.3.ce','6dae2beb9f37c40c2883 51f52ff4dd627b3cb7fa 67632709a74353dcfa27 791327646f6e2c88e209 104e2f62868799f078e4 72735e9216c3ecc80e7f 5c63a94ba8e4bf3e50ce 8f6af130bf6b7079e5f4 c3ff3259505d7d233609 3881d0b6969d545ce1ed d65903f391acf85914aa 87dcda25749d48e8745c')
region('ALG.3.e','a71a48c068710bbade8c 9c2a12e12a9e1fbe0e57 beb16bf4310e863be9c8 cf08e213f14edc8ccd16 7941bb7ddb833227989f a3d1a8b9f2f48f64a249 079a793bf452a4e19571 d4c72db16553edfa2409')
region('ALG.3.se','0e1e22ef939a0d759287 b0e5a48f96f1291ac767 e06d22e02761df8ca954')
region('ALG.3.cw','2a73cba8c1be8e775aff ddb2bfc6440d2370e411 24a87f63fb8ae270bd83 a425a1ed63510cd21556 704a059f4929db8ec8e7 75143f6fffc6b013ee2c c33bd2d66db7fd427d81 9dd71bd80d8d8452c191 37c1ffe97e608dda8542 102a77c38d0885b176de 75c768742588b167871c eb03d22c124a2576a47b')
region('ALG.3.w','1ed4f48fa205d23cd904 2d1fff3b59c41dcaf786 f014dc277873bbcb78c9 4f8727528fb5c88dfd51 1e5a3193309e8ca257a3 dace86f0acb8d5a404a4 2f215737f36b429da5bd 4831f5d78fe86e87f902 92ddad07c7d9d040a68c')
region('ALG.3.sw-a','2424803f80fcfff39a22')
region('ALG.3.sw-b','a7c01190d37f339470e8 ed03cb7b883cc7edb6e0 cf9d25c0e0b76cd05c14')

export function settleAlgeriaPools(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,rating?:RatingAt){
  const codes=['ce','e','se','cw','w','sw-a','sw-b'].map(g=>'ALG.3.'+g),upperCodes=['ALG.2.ce','ALG.2.cw']
  if(![...codes,...upperCodes].every(c=>leagues.get(c)?.complete&&!leagues.get(c)?.deferred))return
  const groups=codes.map(c=>leagues.get(c)!),uppers=upperCodes.map(c=>leagues.get(c)!)
  if(groups.some(g=>cal.input.settings[g.competition]!=='database-only'||!g.table?.length)||uppers.some(e=>!e.table||cal.input.settings[e.competition]==='database-only'))return
  const sw=poolOrder(cal,groups[5],groups.slice(5).map(g=>g.table![0].club),rating,'ALG.3.sw','ALG.3.sw-final')[0]
  const champions=[...groups.slice(0,5).map(g=>g.table![0].club),sw]
  const source=(id:string)=>groups.find(g=>Object.hasOwn(g.clubs,id))!
  const destination=(id:string)=>cal.input.options.regions?.[id]??cal.input.packs.find(p=>codes.includes(p.competition)&&Object.hasOwn(p.clubs,id))?.competition??home[id]
  const choices=uppers.map((e,i)=>{
    const current=fields.get(e.competition)!,reg=cal.regulation(e.competition,e.season)
    const forced=reg?.forceDown??[]
    const down=e.table!.slice().reverse().map(r=>r.club).filter(id=>current.includes(id)).sort((a,b)=>Number(forced.includes(b))-Number(forced.includes(a))).slice(0,3)
    return {e,current,reg,down,up:champions.slice(i*3,i*3+3)}
  })
  if(choices.some(({e,reg,down,up})=>down.length!==3||(reg?.forceDown?.length??0)>3||down.some(id=>!codes.includes(destination(id)))||up.some(id=>!id||!source(id)||!promotable(cal,source(id),id,e.competition,fields)||reserveTeam(source(id).clubs[id],cal.input.options)||reg?.excluded?.includes(id)))){
    for(const e of uppers)warning(e,'Inter-Régions exchange withheld: licence, geography or sporting qualifier unresolved.')
    return
  }
  const down=choices.flatMap(c=>c.down)
  const next=groups.map(g=>fields.get(g.competition)!.filter(id=>!champions.includes(id)).concat(down.filter(id=>destination(id)===g.competition)))
  if(next.some(ids=>ids.length<4)){for(const e of uppers)warning(e,'Inter-Régions exchange held: deeper replacement pool unavailable.');return}
  choices.forEach(({e,current,down,up})=>{
    fields.set(e.competition,current.filter(id=>!down.includes(id)).concat(up))
    down.forEach(id=>e.movements.push({club:id,kind:'relegation',target:destination(id)}))
    up.forEach(id=>source(id).movements.push({club:id,kind:'promotion',target:e.competition}))
    warning(e,'Projected six-place Inter-Régions exchange; five champions and South-West subgroup playoff winner, individual future licences and geographic assignments provisional.')
  })
  groups.forEach((g,i)=>fields.set(g.competition,next[i]))
}

// TFF Championship article 7: two direct places, upper 13/14 survival
// tie and lower 3/4 qualifier; the upper loser meets the lower winner.
// The lower-only contest is a seeded pool outcome, not invented fixtures.
export function settleTanzaniaPool(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  const upper=leagues.get('TAN.1'),lower=leagues.get('TAN.2')
  if(!upper?.complete||!upper.table||upper.table.length!==16||!lower?.complete||!lower.table||lower.table.length<4||cal.input.settings['TAN.2']!=='database-only')return
  const ranks=lower.table.map(r=>r.club),table=upper.table.map(r=>r.club)
  const challenger=poolOrder(cal,lower,ranks.slice(2,4),rating,'TAN.2','TAN.2-playoff')[0]
  const eligible=(id:string)=>promotable(cal,lower,id,'TAN.1',fields)&&!reserveTeam(lower.clubs[id],cal.input.options)&&!cal.regulation('TAN.1',upper.season)?.excluded?.includes(id)
  if(![...ranks.slice(0,2),challenger].every(eligible)||cal.regulation('TAN.1',upper.season)?.forceDown?.length){
    warning(upper,'Championship exchange withheld: administrative decision or eligible sporting qualifier unresolved.');return
  }
  const nextYear=year+1
  const first=cal.tie(upper,'survival',table[13],table[12],nextYear+'-06-01',2,false,'TAN-survival',nextYear+'-06-08',true,undefined,false,true)
  if(!first){upper.complete=false;return}
  const final=cal.tie(upper,'survival-final',challenger,first.loser,nextYear+'-06-15',2,false,'TAN-survival-final',nextYear+'-06-22',true,undefined,false,true)
  if(!final){upper.complete=false;return}
  const up=ranks.slice(0,2),down=table.slice(14)
  if(final.winner===challenger){up.push(challenger);down.push(first.loser)}
  fields.set('TAN.1',fields.get('TAN.1')!.filter(id=>!down.includes(id)).concat(up))
  fields.set('TAN.2',fields.get('TAN.2')!.filter(id=>!up.includes(id)).concat(down))
  up.forEach(club=>lower.movements.push({club,kind:'promotion',target:'TAN.1'}))
  down.forEach(club=>upper.movements.push({club,kind:'relegation',target:'TAN.2'}))
  warning(upper,'Projected Championship exchange; lower qualifier seeded, two-leg survival matches and future licences provisional.')
}

// Current home regions are a projected future allocation, not a licence
// or official stream draw. Returning feeder clubs retain their own origin.
region('RSA.3.ec-coast','792f52add65700830b8e e9ef57e872644ca4398a')
region('RSA.3.fs','8c52b90c2fb5f1c82854 f562e818bce528185306')
region('RSA.3.gp','1303a839f6a970e35235 fe60adc02ccb223ba32f 80a8b1be3aa4d740f1c9 90a9baa43008756c96a2 e6be7245bedc7ae4ef7a')
region('RSA.3.kzn-a','585ade69b77e011c6b40 80c3e24cdbb059445772 92e3a20df12ec3bc1d43 9edaf38543c16567fe78 f0c64606a1b63058d198')
region('RSA.3.kzn-b','949e5301f3a5080e27a1')
region('RSA.3.lp-a','9043b1806de5e8800cfd a08c5eca90ef64a442d9')
region('RSA.3.lp-b','da556819d46db48fcaa2 96d38d7490e794bf8c7e aa2ded3a051a6d8ec5a3 d50172907ec4d093c20a')
region('RSA.3.mp-a','98d81591a408b8e4248e af1dac03cb2eb815d6c3')
region('RSA.3.mp-b','029c57484619693a6c9e 1e03908a0d3958cba2e7 37b5b121b90a7412aa32')
region('RSA.3.nc-a','4b376b3484f8f6fd9248 8a299ddcd39da6fabab5')
region('RSA.3.nw-a','dfec75ac01bd712b0fec 2eb43b4a48dfc6760e1c')
region('RSA.3.wc-a','a238c0101e99ea86d600')
region('RSA.3.wc-b','2851109080074228b907')

// Nine provincial champions, three national groups of three, then
// three group winners and best runner-up compete for two finalist berths.
// Since tier 3 is feeder-only, every stage is a seeded pool projection,
// never a synthetic match score or separately playable competition.
export function settleSouthAfricaPools(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,rating?:RatingAt){
  const regions=[['ec-coast','ec-inland'],['fs'],['gp'],['kzn-a','kzn-b'],['lp-a','lp-b'],['mp-a','mp-b'],['nc-a','nc-b'],['nw-a','nw-b'],['wc-a','wc-b']]
    .map(groups=>groups.map(g=>'RSA.3.'+g))
  const codes=regions.flat(),upper=leagues.get('RSA.2')
  if(!upper?.complete||upper.deferred||!upper.table||!codes.every(c=>leagues.get(c)?.complete&&!leagues.get(c)?.deferred&&cal.input.settings[c]==='database-only'))return
  const groups=codes.map(c=>leagues.get(c)!)
  const source=(id:string)=>groups.find(g=>Object.hasOwn(g.clubs,id))
  const race=(ids:string[],label:string)=>poolOrder(cal,groups[0],ids,rating,'RSA.3','RSA.3/'+label)
  const eligible=(id:string)=>!!source(id)&&!reserveTeam(source(id)!.clubs[id],cal.input.options)&&
    promotable(cal,source(id)!,id,'RSA.2',fields)&&!cal.regulation('RSA.2',upper.season)?.excluded?.includes(id)
  const champions=regions.map(reg=>race(reg.map(c=>leagues.get(c)!.table![0].club),'province/'+reg[0])[0])
  if(!champions.every(eligible)){warning(upper,'ABC Motsepe exchange withheld: provincial qualifier ineligible or unlicensed.');return}
  const draw=shuffle(champions,cal.input.seed,'RSA.3/'+upper.season+'/national-draw')
  const ranked=[0,3,6].map(i=>race(draw.slice(i,i+3),'national-group/'+i))
  const semifinalists=[...ranked.map(g=>g[0]),race(ranked.map(g=>g[1]),'best-runner-up')[0]]
  const semifinalDraw=shuffle(semifinalists,cal.input.seed,'RSA.3/'+upper.season+'/semifinal-draw')
  const up=[race(semifinalDraw.slice(0,2),'semifinal-1')[0],race(semifinalDraw.slice(2),'semifinal-2')[0]]
  const current=fields.get('RSA.2')!,reg=cal.regulation('RSA.2',upper.season)
  const forced=reg?.forceDown??[]
  const down=upper.table.slice().reverse().map(r=>r.club).filter(id=>current.includes(id)).sort((a,b)=>Number(forced.includes(b))-Number(forced.includes(a))).slice(0,2)
  const destination=(id:string)=>cal.input.options.regions?.[id]??cal.input.packs.find(p=>codes.includes(p.competition)&&Object.hasOwn(p.clubs,id))?.competition??home[id]
  if(down.length!==2||forced.length>2||down.some(id=>!codes.includes(destination(id)))||!up.every(eligible)){
    warning(upper,'ABC Motsepe exchange withheld: licence, administrative decision or relegation location unresolved.');return
  }
  const next=groups.map(g=>fields.get(g.competition)!.filter(id=>!up.includes(id)).concat(down.filter(id=>destination(id)===g.competition)))
  if(next.some(ids=>ids.length<4)){warning(upper,'ABC Motsepe exchange withheld: deeper registration unavailable.');return}
  fields.set('RSA.2',current.filter(id=>!down.includes(id)).concat(up))
  groups.forEach((g,i)=>fields.set(g.competition,next[i]))
  up.forEach(club=>source(club)!.movements.push({club,kind:'promotion',target:'RSA.2'}))
  down.forEach(club=>upper.movements.push({club,kind:'relegation',target:destination(club)}))
  warning(upper,'Projected ABC Motsepe national playoff: nine provincial champions, three group winners and best runner-up, two semifinal winners promoted. Feeder results seeded; provincial allocations and licences provisional.')
}
