import {day,editionKey,warning,type Calendar} from './calendar'
import {promotable} from './eligibility'
import {roundRobin,standings} from './formats'
import {reserveMinimumTier} from './reserveRules'
import {portugalDistrict,portugalDistrictCodes} from './portugalDistrict161'
import type {Edition,Ranking} from './types'

const lowerCodes=['POR.4.a','POR.4.b','POR.4.c','POR.4.d']
const upperCodes=['POR.3.a','POR.3.b']
const ranking:Ranking={order:['headPoints','headGd','gd','gf','won']}
const rows=(e:Edition)=>e.table!.map(r=>r.club)

// FPF Campeonato de Portugal: four regular series, then two geographic
// four-team promotion series. The two winners meet for the national title;
// first and second in both pools go up. Liga 3 relegation is settled by its
// separate retention table, NOT the regular-series table.
export function portugalFourthExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,_sizes:Map<string,number>,year:number){
  // Older saves lack these packs. Incomplete/deferred opening tables cannot
  // create a fictional historical promotion pool.
  if(!lowerCodes.every(code=>cal.input.packs.some(p=>p.competition===code)))return
  const lower=lowerCodes.map(code=>leagues.get(code)),upper=upperCodes.map(code=>leagues.get(code))
  if(lower.every(g=>g?.table?.length===16)&&portugalDistrictCodes.every(code=>cal.input.packs.some(p=>p.competition===code))){
    for(const g of lower)if(g)warning(g,'2027/28 regular schedule projected for 16-team series; promotion and relegation format unverified, no new exchange inferred.')
    return
  }
  if(lower.some(g=>!g||!g.complete||g.deferred||g.table?.length!==14||cal.input.settings[g.competition]==='database-only'))return
  const groups=lower as Edition[]
  const start=day(groups.flatMap(g=>g.fixtures.filter(f=>f.stage==='league').map(f=>f.date)).sort().at(-1)!,7)
  const owners=new Map(groups.flatMap(g=>rows(g).map(id=>[id,g] as const)))
  const markPending=()=>{for(const g of groups)g.complete=false}
  for(const g of groups){
    g.promoted=[]
    g.regularSeasonWinner=g.champion
    delete g.champion
  }

  const pairs=[groups.slice(0,2),groups.slice(2,4)]
  const poolGames=pairs.map(([host,other])=>{
    const field=[...rows(host).slice(0,2),...rows(other).slice(0,2)]
    const games=roundRobin(field,2).flatMap((round,i)=>round.map(pair=>cal.game(host,{
      ...pair,stage:'final-pool',round:i+1,date:day(start,i*7)
    })))
    host.finalPool=standings(field,games,{},ranking,cal.input.seed,editionKey(host)+'/promotion')
    warning(other,'The geographic promotion series appears in '+host.competition+'.')
    if(games.every(f=>f.score))host.poolWinner=host.finalPool[0].club
    return games
  })
  // 2026/27 reform: places 13–14 go directly down, and 11th/12th
  // meet across adjacent series in four reciprocal two-leg ties.
  const district=groups.map(g=>rows(g).slice(year===2025?-5:-2))
  let survivalComplete=true
  if(year>=2026){
    for(let i=0;i<groups.length;i++){
      const host=groups[i],opponent=groups[i^1]
      const tie=cal.tie(host,'district-survival',rows(opponent)[11],rows(host)[10],start,2,false,'district-survival',day(start,7))
      if(!tie)survivalComplete=false
      else district[groups.indexOf(owners.get(tie.loser)!)].push(tie.loser)
    }
  }
  if(survivalComplete)for(const [i,g] of groups.entries()){
    g.feederDecision={from:'POR.5',relegated:district[i],admitted:[]}
    warning(g,'District promotion requires verified eligible admissions; sporting relegation recorded without exchange.')
    if(year>=2026)warning(g,'The 2027/28 increase to 64 teams requires twenty verified district admissions. The 56-team field is retained provisionally until they are available.')
  }
  if(poolGames.flat().some(f=>!f.score)||!survivalComplete){markPending();return}
  const [north,south]=pairs.map(p=>p[0].poolWinner!)
  const final=cal.tie(groups[0],'regional-final',north,south,
    day(poolGames.flat().map(f=>f.date).sort().at(-1)!,7),1,true)
  if(!final){markPending();return}
  groups[0].champion=final.winner
  if(upper.some(g=>!g||!g.complete||g.deferred||g.phaseTables?.retention?.length!==6||
    cal.input.settings[g.competition]==='database-only')){
    warning(groups[0],'Liga 3 retention tables unavailable; fourth-tier promotion exchange pending.')
    // Do not allow the fourth tier to roll over before the reciprocal
    // retention boundary has been resolved.
    markPending();return
  }

  const high=upper as Edition[]
  const geo=portugalDistrictCodes.every(code=>cal.input.packs.some(p=>p.competition===code))
  for(const [i,pair] of pairs.entries()){
    const destination=high[i],pool=pair[0].finalPool!
    const eligible=pool.slice(0,2).map(r=>r.club)
    const target=destination.competition
    const down=destination.phaseTables!.retention.slice(-2).map(r=>r.club)
    // An affiliate must also leave if its parent is now in the same tier.
    // When such a club was not in the sporting bottom two, replace the
    // better-placed of those two; excess required exits need an admin ruling.
    const forced=fields.get(target)!.filter(id=>(reserveMinimumTier(cal,id,fields)??0)>3)
    if(forced.length>2){warning(destination,'Excess compulsory reserve exits require a verified ruling. Regional exchange withheld.');continue}
    for(const id of forced)if(!down.includes(id)){
      const replace=down.findIndex(other=>!forced.includes(other))
      if(replace>=0)down[replace]=id
    }
    if(geo&&down.some(id=>!portugalDistrict(id))){warning(destination,'Relegation district unavailable. No guessed series placement.');continue}
    if(eligible.some(id=>!promotable(cal,owners.get(id)!,id,target,fields))||
      down.some(id=>!fields.get(target)!.includes(id))){
      warning(pair[0],'The two eligible promotion places and two available Liga 3 relegations could not be matched. No invented pass-down.')
      continue
    }
    // Keep the verified north/south pathways. Within each geographic pair,
    // prefer the club's known previous or declared series where possible,
    // then fill the two vacancies. Actual federation redraw is not known.
    const vacancies=eligible.map(id=>owners.get(id)!)
    for(const id of eligible){
      const owner=owners.get(id)!
      fields.set(owner.competition,fields.get(owner.competition)!.filter(c=>c!==id))
      fields.get(target)!.push(id)
      owner.promoted!.push(id)
      owner.movements.push({club:id,kind:'promotion',target})
    }
    const preferred=(id:string)=>cal.input.options.regions?.[id]??cal.input.packs.find(p=>lowerCodes.includes(p.competition)&&p.clubs[id])?.competition
    const districtOrder=['viana','braga','vila-real','braganca','porto','aveiro','viseu','guarda','coimbra','castelo-branco','leiria','santarem','portalegre','lisboa','evora','setubal','beja','algarve']
    const distance=(id:string,g:Edition)=>{
      const district=portugalDistrict(id)
      if(district==='madeira'||district==='acores')return Number(!g.table!.some(r=>portugalDistrict(r.club)===district))*100
      const pos=districtOrder.indexOf(district),members=g.table!.map(r=>districtOrder.indexOf(portugalDistrict(r.club))).filter(p=>p>=0)
      return pos<0||!members.length?Infinity:Math.min(...members.map(p=>Math.abs(p-pos)))
    }
    down.sort((a,b)=>Number(!!preferred(b))-Number(!!preferred(a)))
    for(const id of down){
      let found=vacancies.findIndex(g=>g.competition===preferred(id))
      if(found<0&&geo)found=vacancies.map((g,j)=>({j,c:distance(id,g)})).sort((a,b)=>a.c-b.c||a.j-b.j)[0].j
      const [dest]=vacancies.splice(Math.max(0,found),1)
      fields.set(target,fields.get(target)!.filter(c=>c!==id))
      fields.get(dest.competition)!.push(id)
      destination.movements.push({club:id,kind:'relegation',target:dest.competition})
      if(found<0||geo&&!preferred(id))warning(destination,'Regional series assignment projected from geographic district preferences within the available pathway.')
    }
  }
}
