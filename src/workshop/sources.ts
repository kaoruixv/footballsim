import {getAllTournamentMatches} from '../engine/simulator'
import type {TimelineState} from '../types'
import {formFrom} from '../engine/management'
import type {Context} from './simulate'
import type {Template} from './schema'
import type {Pool} from './plan'

export function catalog(world:TimelineState){
  const teams:Pool={}
  const managed=new Set<string>()
  const national=world.settings.management
  for(const n of Object.values(world.nations))if(n.active){
    const id='n:'+n.id
    teams[id]={id,name:n.name,association:n.confederation,elo:n.elo}
    if(national?.enabled&&Object.hasOwn(national.teams,n.id))managed.add(id)
  }
  return {teams,managed}
}
export function snapshot(t:Template,world:TimelineState):Context {
  const {teams,managed}=catalog(world)
  const context:Context={lineupPolicy:2,teams:{},plans:{},forms:{}}
  for(const {id} of t.teams){
    context.teams[id]=teams[id]

    const key=id.slice(2)
    if(id.startsWith('n:')){
      const n=world.nations[key]
      context.national??={}
      context.national[id]={id:n.id,confederation:n.confederation,elo:n.elo,constituentIds:n.constituentIds,namePool:n.namePool}
      if(managed.has(id))context.plans[id]={plan:world.settings.management!.teams[key],roster:[]}
      context.forms[id]=formFrom(n.workloads)
    }
  }
  return structuredClone(context)
}

// Only known, dated fixtures in live source competitions can be compared.
// A clash is advisory because workshop commands never advance those calendars.
export function sourceDates(world:TimelineState){
  const dates=new Set<string>()
  function add(date:string|undefined,prefix:string,home:string|null,away:string|null){
    if(!date)return
    for(const id of [home,away])if(id)dates.add(date+'/'+prefix+id)
  }
  for(const t of [world.activeTournament,...world.ongoingTournaments??[]]){
    if(t)for(const f of getAllTournamentMatches(t))if(!f.played)add(f.fixtureDate,'n:',f.homeId,f.awayId)
  }
  return dates
}
