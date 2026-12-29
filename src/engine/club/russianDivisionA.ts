import {exchangeWithRegions} from './russianRegions'
import {russianOpeningOrder} from './domesticExpansion'
import {editionKey,season,warning,type Calendar} from './calendar'
import {schedule} from './domestic'
import {standings,unique} from './formats'
import {rememberTable} from './phases'
import {promotable} from './eligibility'
import {russianPyramidSenior} from './russianCup'
import type {Edition,LeagueRule,Pack} from './types'

export const russianA=['RUS.3.gold','RUS.3.silver'] as const
// Sporting phase exchange, not licensing or admission to a different tier.
export function russianPhaseExchange(gold:string[],silver:string[]){
  unique([...gold,...silver],'Russian Division A')
  if(gold.length!==10||silver.length<8)return
  return {gold:[...gold.slice(0,6),...silver.slice(0,4)],silver:[...silver.slice(4),...gold.slice(6)]}
}
export function russianDivisionA(cal:Calendar,packs:Pack[],fields:Map<string,string[]>,rules:Record<string,LeagueRule>,year:number){
  const restart=year===2025&&cal.input.start==='2026-01-01'
  const editions=russianA.map(code=>{
    const p=packs.find(p=>p.competition===code)!
    const ids=fields.get(code)!
    const e=cal.open(code,p.title,season(year),ids)
    e.field=ids.slice()
    warning(e,restart?'Spring sporting projection subject to January licences. The 2025 autumn ranking is fixed and only spring games are simulated.':
      'Projected Division A. Sporting exchanges assume licences. Silver admissions depend on completed linked regional groups.')
    return e
  })
  const phase=(e:Edition,ids:string[],name:'autumn'|'spring',from:string,to:string)=>{
    const rule=rules[e.competition]
    for(const id of ids)if(!e.clubs[id])cal.add(e,id)
    schedule(cal,e,ids,2,name,from,to)
    const fixtures=e.fixtures.filter(f=>f.stage===name)
    e.table=standings(ids,fixtures,{},rule,cal.input.seed,editionKey(e)+'/'+name)
    rememberTable(e,name,e.table)
    return fixtures.every(f=>!!f.score)
  }
  const autumnDone=restart?[]:editions.map((e,i)=>phase(e,e.field!,'autumn',year+(i?'-07-18':'-07-19'),year+'-11-22'))
  if(!autumnDone.every(Boolean))return editions
  const swap=restart?{gold:editions[0].field!,silver:editions[1].field!}:russianPhaseExchange(...editions.map(e=>e.table!.map(r=>r.club)) as [string[],string[]])
  if(!swap)return editions
  const groups=[swap.gold,swap.silver]
  if(!restart&&exchangeWithRegions(cal,editions[1],groups[1],fields,year)===false)return editions
  for(const [i,e] of editions.entries()){
    const target=editions[1-i].competition
    for(const id of e.field!.filter(id=>!groups[i].includes(id)&&!e.movements.some(m=>m.club===id)))e.movements.push({club:id,kind:i?'promotion':'relegation',target})
  }
  const springDone=editions.map((e,i)=>phase(e,groups[i],'spring',(year+1)+'-02-28',(year+1)+'-06-05'))
  if(springDone.every(Boolean)){
    for(const e of editions)e.complete=true
    editions[0].champion=editions[0].table![0].club
  }
  return editions
}

// The next autumn restarts with a further four-for-four exchange. Keep
// the seasonal exchange separate from the November regional handoff.
// RFU 2025/26 arts. 3.12–3.18: top two and a conditional third
// place from the two phase rankings. A license failure can remove places;
// future main-team licenses are assumed unless explicitly excluded.
export function russianFirstLeagueCandidates(autumn:string[],spring:string[],eligible:(id:string)=>boolean){
  const direct=spring.slice(0,2).filter(eligible)
  const third=spring[2]
  const autumnEligible=autumn.slice(0,3).filter(id=>spring.slice(2,6).includes(id)&&eligible(id))
  const candidates=[...new Set([...(eligible(third)?[third]:[]),...autumnEligible])]
  if(direct.length<2)return {direct:[...direct,...candidates.slice(0,3-direct.length)],tie:[]}
  if(eligible(third)){
    const challenger=autumnEligible[0]
    if(!challenger||challenger===third)return {direct:[...direct,third],tie:[]}
    return {direct,tie:[challenger,third]}
  }
  if(autumnEligible.length<2)return {direct:[...direct,...autumnEligible],tie:[]}
  return {direct,tie:autumnEligible.slice(0,2)}
}
export function nextRussianAutumn(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  const [gold,silver]=russianA.map(code=>leagues.get(code))
  if(!gold?.complete||!silver?.complete||!gold.phaseTables?.spring||!silver.phaseTables?.spring)return
  const swap=russianPhaseExchange(gold.table!.map(r=>r.club),silver.table!.map(r=>r.club))
  if(!swap)return
  const first=leagues.get('RUS.2'), firstIds=fields.get('RUS.2')
  if(first?.complete&&firstIds&&cal.input.settings['RUS.2']!=='database-only'){
    // Explicitly known reserve owners: admit only when the parent is
    // confirmed in the top division rather than the destination.
    const owners:Record<string,string>={'a61661036785c6a1f7a4':'8588537a95842e76b54a','5bc326b8afd0480c4496':'6b2d78d61899b45f632c','9f6b7f769c3ed36c90aa':'69f279875aa326562e88'}
    const eligible=(id:string)=>{
      if(!promotable(cal,gold,id,'RUS.2',fields))return false
      if(russianPyramidSenior(cal.clubs[id],cal.input.options))return true
      const owner=owners[id]
      return !!owner&&!!fields.get('RUS.1')?.includes(owner)
    }
    const route=russianFirstLeagueCandidates((gold.phaseTables.autumn?.map(r=>r.club)??russianOpeningOrder(gold.competition)),gold.table!.map(r=>r.club),eligible)
    const up=route.direct
    if(route.tie.length===2){
      for(const id of route.tie)if(!gold.clubs[id])cal.add(gold,id)
      const game=cal.tie(gold,'first-league-promotion',route.tie[0],route.tie[1],(year+1)+'-06-19',2,false,undefined,(year+1)+'-06-23')
      if(!game){gold.complete=false;return}
      up.push(game.winner)
    }
    const down=first.table!.slice(-up.length).map(r=>r.club)
    if(up.length&&up.every(id=>swap.gold.includes(id))&&down.length===up.length&&down.every(id=>firstIds.includes(id))){
      swap.gold=[...swap.gold.filter(id=>!up.includes(id)),...down]
      fields.set('RUS.2',[...firstIds.filter(id=>!down.includes(id)),...up])
      for(const club of up)gold.movements.push({club,kind:'promotion',target:'RUS.2'})
      for(const club of down)first.movements.push({club,kind:'relegation',target:'RUS.3.gold'})
      warning(gold,'First League exchange projected under prior RFU regulations; eligible main-team licenses assumed.')
    }
  }
  for(const [i,e] of [gold,silver].entries()){
    const ids=i?swap.silver:swap.gold
    fields.set(e.competition,ids)
    for(const r of e.table!.filter(r=>!ids.includes(r.club)&&!(i===0&&e.movements.some(m=>m.club===r.club&&m.target==='RUS.2'))))e.movements.push({club:r.club,kind:i?'promotion':'relegation',target:russianA[1-i]})
  }
}
