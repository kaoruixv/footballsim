import {day,warning,type Calendar} from './calendar'
import {league} from './domestic'
import {roundRobin,standings,unique} from './formats'
import members from './gammaMembers.json'
import {shuffle} from './match'
import {rememberTable} from './phases'
import {poolOrder,type RatingAt} from './pools'
import {reserveOwner,reserveTeam} from './reserveRules'
import type {Edition,Ranking} from './types'

const from='GRE.3'
const ranking:Ranking={order:['headPoints','headGd','gd','gf','won','awayGoals','awayWins']}

// Reconcile the ten published groups with the simulated January exchange.
// Reuse pack IDs for the seven clubs listed under Greek names by EPO.
function regroup(cal:Calendar,fields:Map<string,string[]>,down:string[]){
  const occupied=new Set([...fields.values()].flat())
  const registered=new Map([...(cal.feeders[from]??[]),...(cal.feeders['GRE.3.next']??[])].flat().map(id=>[cal.clubs[id].name,id]))
  const aliases:Record<string,string>=members.aliases
  for(const p of cal.input.packs)if(p.competition.startsWith('GRE.2'))
    for(const club of Object.values(p.clubs))registered.set(club.name,club.id)
  const groups=members.july.map(group=>group.map(n=>registered.get(aliases[n]??n))
    .filter((id):id is string=>!!id&&!occupied.has(id)))
  const used=new Set(groups.flat())
  const candidates=[...down,...(cal.feeders[from]??[]).flat()].filter(id=>!occupied.has(id)&&!used.has(id)&&
    !reserveTeam(cal.clubs[id],cal.input.options))
  for(const [i,g] of groups.entries())while(g.length<members.july[i].length&&candidates.length)g.push(candidates.shift()!)
  unique(groups.flat(),from)
  groups.forEach((group,i)=>group.forEach(id=>cal.feederOrigin.set(id,i)))
  cal.feeders[from]=groups
}

// No pre-anchor scores in C0.18. Sample the regional places without
// publishing a fictitious table or awards for the missing phases.
function openingDraw(cal:Calendar,e:Edition,pools:string[][],rating?:RatingAt){
  const order=pools.map((g,i)=>poolOrder(cal,e,g,rating,from,from+'.'+i))
  if(order.some(g=>g.length<2))return []
  return [0,3].map(i=>{
    const series=order.slice(i,i+3)
    const runner=poolOrder(cal,e,series.map(g=>g[1]),rating,from,from+'.runner'+i)[0]
    return [...series.map(g=>g[0]),runner]
  })
}

export function gammaExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  const opening=year===2025
  const first=leagues.get('GRE.2')??leagues.get('GRE.2.a')
  const second=leagues.get('GRE.2.b')
  if(!first||opening&&!second||!opening&&second)return
  const hosts=opening?[first,second!]:[first]
  if(hosts.some(e=>cal.input.settings[e.competition]==='database-only'||e.deferred))return
  const pools=cal.feeders[from]??[1,2,3,4,5,6].map(i=>Object.keys(leagues.get(from+'.'+i)?.clubs??{}))
  const rules=cal.regulation(from,first.season)
  const barred=new Set(hosts.flatMap(e=>{
    const rule=cal.regulation(e.competition,e.season)
    return [...rule?.excluded??[],...rule?.forceDown??[]]
  }))
  const eligible=(id:string)=>!barred.has(id)&&!cal.clubs[id].placeholder&&!reserveTeam(cal.clubs[id],cal.input.options)&&
    !rules?.excluded?.includes(id)&&!rules?.forceDown?.includes(id)
  const explicitJan=opening&&[1,2,3,4,5,6].every(i=>leagues.has(from+'.'+i))
  if(!opening&&pools.length!==10)return
  const regions=opening?(explicitJan?[1,2,3,4,5,6].map(i=>leagues.get(from+'.'+i)!):[]):pools.map((ids,i)=>league(cal,from+'.'+(i+1),'Gamma Ethniki '+(i+1),ids,year,{
    ...ranking,calendar:'winter',size:ids.length,legs:2,opens:'09-13',splitOn:'03-01',closes:'04-02',
    split:{sizes:[6,ids.length-6],legs:1,carry:'full'}
  }))
  const explicitJanDeferred=explicitJan&&regions.some(e=>e.deferred)
  if(!explicitJanDeferred&&regions.some(e=>!e.complete))return
  const explicitJanGroups=():string[][]=>{
    const picked=regions.map(e=>e.table!.filter(r=>eligible(r.club)))
    if(picked.some(rows=>rows.length<2))return []
    return [0,3].map(offset=>{
      const half=picked.slice(offset,offset+3)
      const bestRunner=half.map(rows=>rows[1]).sort((a,b)=>(b.points/Math.max(1,b.played))-(a.points/Math.max(1,a.played))||b.gd-a.gd||b.gf-a.gf)[0]
      return [...half.map(rows=>rows[0].club),bestRunner.club]
    })
  }
  const qualifiers=opening?[]:regions.map(e=>e.table!.slice(0,6).find(r=>eligible(r.club))?.club)
  const groups=opening?(explicitJan?(explicitJanDeferred?openingDraw(cal,first,regions.map(e=>Object.keys(e.clubs).filter(eligible)),rating):explicitJanGroups()):openingDraw(cal,first,pools.map(g=>g.filter(eligible)),rating)):
    qualifiers.every((id):id is string=>!!id)?[qualifiers.slice(0,5),qualifiers.slice(5)]:[]
  if(groups.length!==2){
    for(const e of hosts)warning(e,'Incomplete Gamma Ethniki playoff field. No automatic replacement.')
    return
  }
  const seed=cal.input.seed
  const last=regions.flatMap(e=>e.fixtures.map(f=>f.date)).sort().at(-1)
  const start=last?day(last,7):'2026-04-26'
  const places=groups.map((ids,i)=>{
    const host=hosts[i]??first
    const stage='gamma-promotion-'+(i+1)
    const key=stage+'/'+first.season
    const games=roundRobin(shuffle(ids,seed,key),2).flatMap((pairs,j)=>pairs.map(pair=>cal.game(host,{
      ...pair,stage,round:j+1,date:day(start,opening?Math.floor(j*3.5):5*j)
    })))
    const table=standings(ids,games,{},ranking,seed,key)
    rememberTable(host,stage,table)
    if(games.some(f=>!f.score))host.complete=false
    if(opening&&(!explicitJan||explicitJanDeferred))warning(host,'Gamma Ethniki regional places projected from dated membership. Only the promotion groups are simulated.')
    return table.slice(0,2).map(r=>r.club)
  })
  if(!leagues.get('GRE.1')?.complete||hosts.some(e=>!e.complete))return
  const entries=unique(places.flat(),from)
  const drops:string[]=[]
  for(const [i,e] of hosts.entries()){
    const ids=fields.get(e.competition)!
    const already=e.movements.filter(m=>m.target===from&&m.kind==='relegation').map(m=>m.club)
    const forcedDown=cal.regulation(e.competition,e.season)?.forceDown??[]
    const forced=ids.filter(id=>forcedDown.includes(id)||
      hosts.some(other=>fields.get(other.competition)!.includes(reserveOwner(cal,id)??'')))
    const bottom=e.table!.map(r=>r.club).reverse().filter(id=>ids.includes(id)&&!forced.includes(id))
    const outgoing=[...forced,...bottom].slice(0,4-already.length)
    const admitted=opening?places[i]:entries
    e.feederDecision={from,relegated:[...already,...outgoing],admitted}
    for(const club of outgoing)e.movements.push({club,kind:'relegation',target:from})
    drops.push(...already,...outgoing)
    fields.set(e.competition,[...ids.filter(id=>!outgoing.includes(id)),...admitted])
  }
  if(opening){
    fields.set(first.competition,unique(hosts.flatMap(e=>fields.get(e.competition)!),first.competition))
    fields.set(second!.competition,[])
    if(explicitJan)for(let i=1;i<=6;i++)fields.set(from+'.'+i,[])
    for(const m of leagues.get('GRE.1')!.movements)if(m.target===second!.competition)m.target=first.competition
    if(!cal.feeders[from])cal.feeders[from]=pools.map(g=>[...g])
    regroup(cal,fields,drops)
    return
  }
  // No EPS roster below this feeder. Keep the remaining regional clubs.
  // Use the vacated berth unless the incoming club has a known origin.
  const remaining=drops.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options))
  for(const id of entries){
    const g=pools.find(group=>group.includes(id))!
    const i=remaining.findIndex(club=>cal.feederOrigin.get(club)===pools.indexOf(g))
    const incoming=remaining.splice(i<0?0:i,1)
    g.splice(g.indexOf(id),1,...incoming)
    for(const club of incoming)cal.feederOrigin.set(club,pools.indexOf(g))
  }
  // A departing B side has no sporting place in this senior feeder.
  // Redistribute a senior club if that would leave fewer than ten.
  for(const group of pools)while(group.length<10){
    const largest=pools.reduce((a,b)=>b.length>a.length?b:a)
    if(largest.length<=10)break
    const club=largest.pop()!
    group.push(club)
    cal.feederOrigin.set(club,pools.indexOf(group))
  }
  warning(first,'Gamma Ethniki regional assignments and licences projected. No EPS exchanges.')
}
