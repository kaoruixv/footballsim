import type {CombinedAction} from './combinedSaves'
import type {Timeline} from './saves'

// An unmanaged advance never replaces the origin or engine options.
// Only strip these fields on the return trip, after the full simulation.
export function projectionReply(result:Timeline,action:CombinedAction):Timeline {
  const {snapshot}=result,sim=snapshot.simulation
  if(action.type!=='advance'||!sim||sim.state.options.coaching)return result
  const state={...sim.state,packs:[],options:sim.state.options.compactReports?{compactReports:true as const}:{}}
  return {...result,snapshot:{...snapshot,packs:[],simulation:{...sim,state}}}
}

// Unmanaged advances reconstruct editions from the packs and event log.
// Legacy background simulations need only the real-only flag. In v5 even
// a background fixture can use a loaded XI and serve player suspensions.
// Keep those immutable rosters on the caller side of both structured clones.
export function projectionJob(timeline:Timeline,action:CombinedAction){
  const {packs,simulation:sim}=timeline.snapshot
  const background=Object.values(timeline.settings).every(level=>level!=='detailed')
  const advance=action.type==='advance'&&sim&&!sim.state.options.coaching
  const rosters=background&&timeline.scoringPolicy!=='club-goals-v5'&&timeline.scoringPolicy!=='club-goals-v6'?(action.type==='beginCombined'?action.realRosters:advance?sim.state.options.realRosters:undefined):undefined
  if(advance){
    const options=rosters?{...sim.state.options,realRosters:{}}:sim.state.options
    const state={...sim.state,options,editions:[]}
    timeline={...timeline,snapshot:{...timeline.snapshot,simulation:{...sim,state}}}
  }
  if(rosters&&action.type==='beginCombined')action={...action,realRosters:{}}
  return {timeline,action,restore(result:Timeline){
    if(advance){
      const state=result.snapshot.simulation?.state
      if(!state)throw new Error('Missing club simulation')
      if(!state.packs.length){
        result.snapshot.packs=packs
        state.packs=sim.state.packs
        state.options={...sim.state.options,...state.options}
        return result
      }
    }
    if(rosters){
      const simulation=result.snapshot.simulation
      if(!simulation)throw new Error('Missing club simulation')
      simulation.state.options.realRosters=rosters
    }
    return result
  }}
}
