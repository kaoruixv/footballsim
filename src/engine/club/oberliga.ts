import {day,warning,type Calendar} from './calendar'
import {germanPool,germanRegion,splitOberliga} from './geography'
import {regionalliga} from './federations'
import {roundRobin,standings} from './formats'
import {shuffle} from './match'
import {rememberTable} from './phases'
import {poolOrder,type RatingAt} from './pools'
import {reserveOwner,reserveTeam} from './reserveRules'
import type {Edition} from './types'

// Pool indices follow the two dated lists in R3-OBERLIGA.md.
const zones=[[0,1,2,3],[4,5,6],[7,8,9],[10,11],[12,13]]
const from='GER.5'
export function oberliga(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  const pools=cal.feeders[from]
  const compass=year>=2028
  const codes=regionalliga.slice(0,compass?4:5)
  const groups=codes.map(code=>leagues.get(code)!)
  if(!pools||year===2027||compass&&fields.get(regionalliga[4])?.length!==0||
    groups.some(e=>!e?.complete||!e.table||cal.input.settings[e.competition]==='database-only'||
      cal.regulation(e.competition,e.season)?.feederEntrants))return false
  const german=[...leagues.values()].filter(e=>e.competition.startsWith('GER.'))
  if(german.some(e=>!e.complete))return true
  const options=cal.input.options
  const season=groups[0].season
  const blocked=cal.regulation(from,season)
  const occupied=new Set([...fields.values()].flat())
  const reserve=(id:string)=>reserveTeam(cal.clubs[id],options)
  // C0.18 and R3 may name the same II side differently. Preserve the
  // pack ID even after it descends and is recycled into the feeder pool.
  const represented=new Set(options.reservePolicy?cal.input.packs.filter(p=>p.tier&&p.competition.startsWith('GER.'))
    .flatMap(p=>Object.keys(p.clubs).filter(reserve).map(id=>reserveOwner(cal,id))).filter(Boolean):[])
  const professional=new Set(['GER.1','GER.2'].flatMap(c=>fields.get(c)??[]))
  const order=pools.map((pool,i)=>poolOrder(cal,groups[0],pool,rating,from,from+'.'+i)
    .filter(id=>!occupied.has(id)&&!cal.clubs[id].placeholder&&!blocked?.excluded?.includes(id)&&
      !blocked?.forceDown?.includes(id)&&(!reserve(id)||professional.has(reserveOwner(cal,id)??'')&&
        !(id.startsWith('r3-')&&represented.has(reserveOwner(cal,id))))))
  if(order.some(g=>g.length<2)){
    for(const e of groups)warning(e,'Insufficient eligible Oberliga clubs. Exchange deferred.')
    return true
  }
  const last=german.flatMap(e=>e.fixtures.map(f=>f.date)).sort().at(-1)
  const date=day(last||year+1+'-05-28',4)
  const seed=cal.input.seed
  function series(e:Edition,stage:string,ids:string[],places:number){
    const games=roundRobin(shuffle(ids,seed,stage+season),1).flatMap((pairs,i)=>
      pairs.map(pair=>cal.game(e,{...pair,stage,round:i+1,date:day(date,i*4)})))
    const rows=standings(ids,games,{}, {},seed,stage+season)
    rememberTable(e,stage,rows)
    if(games.some(f=>!f.score))e.complete=false
    return rows.slice(0,places).map(r=>r.club)
  }
  const entrants=[
    [order[0][0],...series(groups[0],'oberliga-nord',[order[0][1],order[1][0],order[2][0],order[3][0]],2)],
    [order[4][0],order[4][1],order[5][0],order[6][0]],
    [order[7][0],order[8][0],order[9][0],...series(groups[2],'oberliga-sudwest',[order[7][1],order[8][1],order[9][1]],1)],
    [order[10][0],order[11][0]],
    [order[12][0],order[13][0]]
  ]
  // Before the reform the relegated third-division clubs determine the
  // number of local vacancies. Resolve this before selecting survival ties.
  const fixed=options.geographyPolicy&&!compass
  const current=codes.map(code=>fields.get(code)!.slice())
  const drops=leagues.get('GER.3')?.movements.filter(m=>m.kind==='relegation'&&codes.includes(m.target))??[]
  if(fixed)for(const m of drops){
    const dest=germanRegion(cal,m.club)
    if(!dest||dest===m.target)continue
    const source=current[codes.indexOf(m.target)]
    if(!source.includes(m.club))continue
    source.splice(source.indexOf(m.club),1)
    current[codes.indexOf(dest)].push(m.club)
  }
  const capacities=groups.map((e,i)=>compass?20:e.table!.length)
  const bottom=groups.map((e,i)=>e.table!.map(r=>r.club).reverse().filter(id=>current[i].includes(id)))
  if(compass){
    // The two associations nominate representatives. Project the nominations
    // independently, then draw home rights for the actual two-leg tie.
    const candidates=[10,12].map(i=>poolOrder(cal,groups[3],[order[i][1],order[i+1][1]],rating,from,from+'.nomination'+i)[0])
    const stage='oberliga-nordost-bayern'
    const [home,away]=shuffle(candidates,seed,stage+season)
    const result=cal.tie(groups[3],stage,home,away,date,2)
    if(result)entrants[candidates.indexOf(result.winner)+3].push(result.winner)
    else groups[3].complete=false
  }else{
    const automatic=Math.max(0,current[4].length+2-capacities[4])
    const survivors=bottom[4].slice(automatic,automatic+2)
    for(const [i,id] of survivors.entries()){
      const challenger=order[12+i][1]
      const result=cal.tie(groups[4],'oberliga-bayern-'+(i+1),challenger,id,date,2)
      if(!result)groups[4].complete=false
      else if(result.winner===challenger){
        entrants[4].push(challenger)
        bottom[4].splice(bottom[4].indexOf(id),1)
        bottom[4].unshift(id)
      }
    }
  }
  if(groups.some(e=>!e.complete))return true
  const down=groups.map((_,i)=>bottom[i].slice(0,Math.max(0,current[i].length+(compass?4:entrants[i].length)-capacities[i])))
  const retained=current.map((ids,i)=>ids.filter(id=>!down[i].includes(id)))
  const arrivals=groups.map(()=>[] as string[])
  const candidates=entrants.flatMap((ids,zone)=>ids.map(id=>({id,zone})))
  candidates.sort((a,b)=>Number(reserve(b.id))-Number(reserve(a.id)))
  for(const {id,zone} of candidates){
    const preferred=options.regions?.[id]??regionalliga[zone]
    const dest=codes.map((_,i)=>i).filter(i=>(compass||zone===i)&&retained[i].length+arrivals[i].length<capacities[i]&&
      (!compass||!reserve(id)||[...retained[i],...arrivals[i]].filter(reserve).length<7))
      .sort((a,b)=>Number(codes[b]===preferred)-Number(codes[a]===preferred)||arrivals[a].length-arrivals[b].length)[0]
    if(dest===undefined){
      for(const e of groups)warning(e,'No eligible regional allocation. Oberliga exchange deferred.')
      return true
    }
    arrivals[dest].push(id)
  }
  for(const [i,e] of groups.entries()){
    const admitted=arrivals[i]
    if(fixed)for(const m of drops)if(retained[i].includes(m.club))m.target=e.competition
    e.feederDecision={from,relegated:down[i],admitted}
    for(const club of down[i])e.movements.push({club,kind:'relegation',target:from})
    fields.set(e.competition,[...retained[i],...admitted])
    warning(e,'Weighted Oberliga pools. Licences, regional allocation and playoff nominations projected.')
  }
  for(const {id} of candidates){
    const pool=pools.find(g=>g.includes(id))!
    if(!options.geographyPolicy)cal.feederOrigin.set(id,pools.indexOf(pool))
    else if(!cal.feederOrigin.has(id))cal.feederOrigin.set(id,germanPool(cal,id)??pools.indexOf(pool))
    pool.splice(pool.indexOf(id),1)
  }
  return true
}

// Include administrative drops and the one-off 2027/28 transition casualties.
// Keep known origins. Balance unknown assignments within the previous region.
export function recycleOberliga(cal:Calendar,leagues:Map<string,Edition>){
  const pools=cal.feeders[from]
  if(!pools)return
  for(const e of leagues.values())for(const m of e.movements){
    if(m.target!==from||m.kind!=='relegation'||pools.some(g=>g.includes(m.club)))continue
    const zone=regionalliga.indexOf(cal.input.options.regions?.[m.club]??e.competition)
    const origin=cal.input.options.geographyPolicy?germanPool(cal,m.club):cal.feederOrigin.get(m.club)
    const choices=(origin===undefined?zones[zone]??zones.flat():[origin]).map(i=>pools[i])
    choices.sort((a,b)=>a.length-b.length)[0].push(m.club)
  }
  if(cal.input.options.geographyPolicy&&leagues.get('GER.3')?.complete&&
    regionalliga.slice(0,4).every(code=>leagues.get(code)?.complete))splitOberliga(cal,pools)
}
