import {getAllTournamentMatches} from '../engine/simulator'
import type {TimelineState} from '../types'
import type {Timeline} from '../club/saves'

import {formFrom} from '../engine/management'
import {clubHistory} from '../engine/club/coaching'
import type {Context} from './simulate'
import type {Template} from './schema'
import type {Pool} from './plan'

export function catalog(world:TimelineState,club?:Timeline){
  const teams:Pool={}
  const managed=new Set<string>()
  const national=world.settings.management
  for(const n of Object.values(world.nations))if(n.active){
    const id='n:'+n.id
    teams[id]={id,name:n.name,association:n.confederation,elo:n.elo}
    if(national?.enabled&&Object.hasOwn(national.teams,n.id))managed.add(id)
  }
  const state=club?.snapshot.simulation?.state
  const coaching=state?.options.coaching
  const packs=(club?.snapshot.packs??[]).map(p=>{
    const current=state?.editions.slice().reverse().find(e=>e.competition===p.competition)
    const ids:string[]=[]
    for(const c of Object.values(current?.clubs??p.clubs)){
      if(c.placeholder)continue
      const id='c:'+c.id
      const elo=c.elo??c.estimate??p.estimates?.[c.id]??state?.options.estimates?.[c.id]??1450
      teams[id]={id,name:c.name,association:c.association,elo}
      ids.push(id)
      if(coaching?.enabled&&coaching.teams[c.id]&&!coaching.teams[c.id].inactive)managed.add(id)
    }
    return {title:p.title,code:p.competition,season:current?.season??p.season,league:!!p.tier,ids}
  })
  return {teams,managed,packs}
}
export function snapshot(t:Template,world:TimelineState,club?:Timeline):Context {
  const {teams,managed}=catalog(world,club)
  const state=club?.snapshot.simulation?.state
  const context:Context=club?{teams:{},plans:{},forms:{}}:{lineupPolicy:2,teams:{},plans:{},forms:{}}
  for(const {id} of t.teams){
    context.teams[id]=teams[id]
    if(!managed.has(id)&&!id.startsWith('n:'))continue
    const key=id.slice(2)
    if(id.startsWith('n:')){
      const n=world.nations[key]
      context.national??={}
      context.national[id]={id:n.id,confederation:n.confederation,elo:n.elo,constituentIds:n.constituentIds,namePool:n.namePool}
      if(managed.has(id))context.plans[id]={plan:world.settings.management!.teams[key],roster:[]}
      context.forms[id]=formFrom(n.workloads)
    }else if(state){
      context.plans[id]=state.options.coaching!.teams[key]
      context.forms[id]=clubHistory(state,key).form
    }
  }
  return structuredClone(context)
}

// Only known, dated fixtures in live source competitions can be compared.
// A clash is advisory because workshop commands never advance those calendars.
export function sourceDates(world:TimelineState,club?:Timeline){
  const dates=new Set<string>()
  function add(date:string|undefined,prefix:string,home:string|null,away:string|null){
    if(!date)return
    for(const id of [home,away])if(id)dates.add(date+'/'+prefix+id)
  }
  for(const t of [world.activeTournament,...world.ongoingTournaments??[]]){
    if(t)for(const f of getAllTournamentMatches(t))if(!f.played)add(f.fixtureDate,'n:',f.homeId,f.awayId)
  }
  const state=club?.snapshot.simulation?.state
  if(state){
    for(const edition of state.editions)if(!edition.complete){
      for(const f of edition.fixtures)if(!f.score)add(f.date,'c:',f.home,f.away)
    }
  }else if(club){
    for(const p of club.snapshot.packs)for(const f of p.scheduled??[])add(f.date,'c:',f.home,f.away)
  }
  return dates
}
