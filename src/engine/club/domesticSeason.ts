import {membershipPolicy} from './federations'
import {Calendar,season} from './calendar'
import {domesticOrder,domesticAwards} from './pathways'
import type {Edition,State} from './types'

export type Qualification={
  association:string
  club:string
  entry:string
  competition:string
  source?:string
  stage:'domestic'|'access'
}

// A source year groups the calendar-year season with the winter season
// beginning that year. Both feed the following summer's access list.
function editions(state:State,year:number){
  return state.editions.filter(e=>!e.competition.startsWith('UEFA.') &&
    (e.season===String(year)||e.season===season(year)))
}

export function finalStandings(state:State,competition:string,year:number){
  const league=editions(state,year).find(e=>e.competition===competition)
  return league?.complete&&(state.packs.some(p=>p.competition===competition&&p.tier!==null)||
    membershipPolicy(state.options.domesticPolicy)&&competition==='NIR.3'||state.options.domesticPolicy==='selective-v9'&&competition.startsWith('GRE.3.'))?league.table:undefined
}

export function cupWinners(state:State,year:number):Record<string,string>{
  const cups=new Set(state.packs.filter(p=>p.tier===null).map(p=>p.competition))
  if(state.options.qualificationPolicy==='annex-v3')cups.add('NIR.LeagueCup')
  return Object.fromEntries(editions(state,year).filter(e=>e.complete&&e.champion&&cups.has(e.competition))
    .map(e=>[e.competition,e.champion!]))
}

// Before rollover these are domestic nominations. Once the UEFA editions
// exist use their actual entries, including titleholders and performance spots.
// Never count transfers between qualifying rounds as new domestic awards.
export function qualifiedClubs(state:State,entryYear:number):Qualification[]{
  const access=state.editions.filter(e=>e.competition.startsWith('UEFA.')&&e.season===season(entryYear)&&e.entries)
  const prior=editions(state,entryYear-1)
  if(access.length){
    const sources=new Map<string,string>()
    for(const e of state.editions)if(e.season===season(entryYear-1)||e.season===String(entryYear-1))
      for(const m of e.movements)if(m.kind==='qualification')sources.set(m.club,e.competition)
    return access.flatMap(e=>Object.entries(e.entries!).flatMap(([entry,ids])=>ids.map(club=>({
      club,entry,association:e.clubs[club].association,competition:e.competition,
      source:sources.get(club),stage:'access' as const
    }))))
  }
  if(!prior.length)return []
  const history=[...state.options.coefficientHistory??[],...state.editions.flatMap(e=>e.coefficients??[])]
  const order=domesticOrder(state.start,state.options,history,entryYear)
  const {awards}=domesticAwards(new Calendar(state),new Map(prior.map(e=>[e.competition,e])),order,entryYear,true)
  return awards.map(({host,id,slot,source})=>({
    association:host,club:id,entry:slot,competition:'UEFA.'+slot.split('.')[0],
    source:source?.competition,stage:'domestic'
  }))
}

export function domesticSeason(state:State,year:number){
  const field=editions(state,year)
  const leagues=new Set(state.packs.filter(p=>p.tier!==null).map(p=>p.competition))
  if(membershipPolicy(state.options.domesticPolicy))leagues.add('NIR.3')
  if(state.options.domesticPolicy==='selective-v9')for(const e of field)if(e.competition.startsWith('GRE.3.'))leagues.add(e.competition)
  const pending=field.filter(e=>!e.complete&&!e.deferred)
  const deferred=field.filter(e=>e.deferred)
  const codes=(list:Edition[])=>list.map(e=>e.competition)
  return {year,complete:!!field.length&&!pending.length&&!deferred.length,
    pending:codes(pending),deferred:codes(deferred),
    standings:Object.fromEntries(field.filter(e=>leagues.has(e.competition)&&e.complete&&e.table).map(e=>[e.competition,e.table!])),
    movements:field.flatMap(e=>e.movements.filter(m=>m.kind!=='qualification').map(m=>({...m,source:e.competition}))),
    winners:cupWinners(state,year),qualified:qualifiedClubs(state,year+1)}
}
