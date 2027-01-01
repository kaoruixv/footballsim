import {leagueUpdate,type LeagueProgress} from '../engine/club/leagueUpdate'
import type {Timeline} from './saves'
import type {State} from '../engine/club'
import type {ClubView} from './calendarView'

// ClubApp serializes jobs. Only a completed reply can supply the next base,
// and only while both inputs match. A level change can keep the old snapshot.
export class FixtureSession {
  private idle?:{worker:Worker;snapshot?:Timeline['snapshot'];settings?:Timeline['settings'];id?:string;revision?:number}
  private timer?:number

  take(t?:Timeline){
    const idle=this.idle
    clearTimeout(this.timer)
    this.idle=undefined
    if(idle&&t&&idle.id===t.id&&idle.revision===t.revision&&idle.snapshot===t.snapshot&&idle.settings===t.settings)return idle.worker
    idle?.worker.terminate()
  }

  // Only the standalone projection worker accepts forget. Drop both
  // references to the save, retaining the loaded module until idle expiry.
  releaseClub(){
    if(!this.idle)return
    const {worker}=this.idle
    this.idle={worker}
    try{worker.postMessage({forget:true})}catch{this.take()}
  }

  forRead(){
    if(this.idle?.snapshot){this.take();return}
    clearTimeout(this.timer)
    const worker=this.idle?.worker
    this.idle=undefined
    return worker
  }

  keep(worker:Worker,t:Timeline){
    worker.onmessage=null
    worker.onerror=worker.onmessageerror=()=>this.take()
    this.idle={worker,snapshot:t.snapshot,settings:t.settings,id:t.id,revision:t.revision}
    this.timer=window.setTimeout(()=>this.take(),60000)
  }
}

export const matchAction=({type}:{type:string})=>type==='simulate'||type==='edit'||type==='regenerate'
export const sessionAction=(action:{type:string})=>
  matchAction(action)||action.type==='simulateRound'||action.type==='advance'||action.type==='advanceSeason'

type Change={
  index:number; competition:string; season:string
  table:State['editions'][number]['table']; fixtures:State['editions'][number]['fixtures']
}
type Update=LeagueProgress&{id:string; revision:number; saved:number; changes:Change[]}

// Unchanged inputs and ledger identify incremental play. Calendar days can
// touch multiple leagues. Shared calendar changes also need a national view.
export function fixtureUpdate(base:Timeline,next:Timeline):Update|undefined {
  const before=base.snapshot.simulation!.state
  const state=next.snapshot.simulation!.state
  if(base.national!==next.national||base.combinedStart&&base.date!==next.date||
    before.ratingHistory!==state.ratingHistory||before.options!==state.options||
    before.edits!==state.edits||before.regenerations!==state.regenerations||
    before.editions.length!==state.editions.length||before.settings!==state.settings)return
  const changes:Change[]=[]
  for(const [index,e] of state.editions.entries()){
    const prior=before.editions[index]
    if(e===prior)continue
    const {competition,season,table,fixtures}=e
    if(competition!==prior.competition||season!==prior.season||prior.fixtures.length!==fixtures.length||
      fixtures.some((f,i)=>f.id!==prior.fixtures[i].id))return
    changes.push({index,competition,season,table,fixtures:fixtures.filter((f,i)=>f!==prior.fixtures[i])})
  }
  if(!changes.length)return
  const {id,revision,saved,date}=next
  const {played,kickoffWindows,ratingAsOf}=state
  return {id,revision,saved,date,played,kickoffWindows,ratingAsOf,changes}
}

export function applyFixtureUpdate(base:ClubView,update:Update,committed=false):ClubView {
  const {id,revision,saved,date,changes}=update
  const simulation=base.snapshot.simulation!
  const editions=simulation.state.editions.slice()
  if(id!==base.id||revision!==base.revision+Number(committed||!!base.combinedStart)||
    base.combinedStart&&date!==base.date||date<base.date||!changes.length)
    throw new Error('Unexpected club fixture reply.')
  for(const change of changes){
    const {index,competition,season,table}=change
    const edition=editions[index]
    if(edition?.competition!==competition||edition.season!==season||edition!==simulation.state.editions[index])
      throw new Error('Unexpected club fixture reply.')
    const changed=new Map(change.fixtures.map(f=>[f.id,f]))
    const fixtures=edition.fixtures.map(f=>changed.get(f.id)??f)
    editions[index]={...edition,fixtures,table}
  }
  const state=leagueUpdate(simulation.state,editions,update)
  return {...base,revision,saved,date,snapshot:{...base.snapshot,simulation:{...simulation,state}}}
}
