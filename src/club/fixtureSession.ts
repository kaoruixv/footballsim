import type {Timeline} from './saves'
import type {State} from '../engine/club'
import type {ClubView} from './calendarView'

// ClubApp serializes jobs. Only a completed reply can supply the next base,
// and only while the UI still holds that exact snapshot (including on forks).
export class FixtureSession {
  private idle?:{worker:Worker;snapshot:Timeline['snapshot'];id:string}
  private timer?:number

  take(t?:Timeline){
    const idle=this.idle
    clearTimeout(this.timer)
    this.idle=undefined
    if(idle&&t&&idle.id===t.id&&idle.snapshot===t.snapshot)return idle.worker
    idle?.worker.terminate()
  }

  keep(worker:Worker,t:Timeline){
    worker.onmessage=null
    worker.onerror=worker.onmessageerror=()=>this.take()
    this.idle={worker,snapshot:t.snapshot,id:t.id}
    this.timer=window.setTimeout(()=>this.take(),60000)
  }
}

export const sessionAction=({type}:{type:string})=>
  type==='simulate'||type==='simulateRound'||type==='advance'||type==='advanceSeason'

type Update=Pick<State,'played'|'kickoffWindows'|'ratingAsOf'>&{
  id:string; revision:number; saved:number; index:number; competition:string; season:string
  table:State['editions'][number]['table']; fixtures:State['editions'][number]['fixtures']
}

// The regular-league path shares every untouched edition and immutable input.
// Send only changed fixtures and their table. Full projections (including phase transitions) still stream
// their normal complete reply.
export function fixtureUpdate(base:Timeline,next:Timeline):Update|undefined {
  const before=base.snapshot.simulation!.state
  const state=next.snapshot.simulation!.state
  if(base.date!==next.date||base.national!==next.national||before.ratingHistory!==state.ratingHistory||before.options!==state.options||
    before.editions.length!==state.editions.length||before.settings!==state.settings)return
  const index=state.editions.findIndex((e,i)=>e!==before.editions[i])
  if(index<0||state.editions.some((e,i)=>i!==index&&e!==before.editions[i]))return
  const {id,revision,saved}=next
  const {played,kickoffWindows,ratingAsOf}=state
  const {competition,season,table,fixtures}=state.editions[index]
  const prior=before.editions[index].fixtures
  if(prior.length!==fixtures.length||fixtures.some((f,i)=>f.id!==prior[i].id))return
  return {id,revision,saved,played,kickoffWindows,ratingAsOf,index,competition,season,table,
    fixtures:fixtures.filter((f,i)=>f!==prior[i])}
}

export function applyFixtureUpdate(base:ClubView,update:Update):ClubView {
  const {id,revision,saved,played,kickoffWindows,ratingAsOf,index,competition,season,table}=update
  const simulation=base.snapshot.simulation!
  const editions=simulation.state.editions.slice()
  const edition=editions[index]
  if(id!==base.id||revision!==base.revision+Number(!!base.combinedStart)||
    edition?.competition!==competition||edition.season!==season)
    throw new Error('Unexpected club fixture reply.')
  const changed=new Map(update.fixtures.map(f=>[f.id,f]))
  const fixtures=edition.fixtures.map(f=>changed.get(f.id)??f)
  editions[index]={...edition,fixtures,table}
  const state={...simulation.state,played,kickoffWindows,...ratingAsOf?{ratingAsOf}:{},editions}
  return {...base,revision,saved,snapshot:{...base.snapshot,simulation:{...simulation,state}}}
}
