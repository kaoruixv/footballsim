import type {TimelineState} from '../types'
import type {Timeline} from '../club/saves'
import {getSquadForNation} from '../engine/squads'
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
    return {title:p.title,code:p.competition,league:!!p.tier,ids}
  })
  return {teams,managed,packs}
}
export function snapshot(t:Template,world:TimelineState,club?:Timeline):Context {
  const {teams,managed}=catalog(world,club)
  const state=club?.snapshot.simulation?.state
  const context:Context={teams:{},plans:{},forms:{}}
  for(const {id} of t.teams){
    context.teams[id]=teams[id]
    if(!managed.has(id))continue
    const key=id.slice(2)
    if(id.startsWith('n:')){
      const n=world.nations[key]
      context.plans[id]={plan:world.settings.management!.teams[key],
        roster:getSquadForNation(n,world.currentYear,undefined,world.playerRatingOffsets??{})}
      context.forms[id]=formFrom(n.workloads)
    }else if(state){
      context.plans[id]=state.options.coaching!.teams[key]
      context.forms[id]=clubHistory(state,key).form
    }
  }
  return structuredClone(context)
}
