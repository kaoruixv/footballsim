import type {CombinedAction} from './combinedSaves'
import type {Timeline} from './saves'

// Unmanaged advances reconstruct editions from the packs and event log.
// Legacy background simulations need only the real-only flag. In v5 even
// a background fixture can use a loaded XI and serve player suspensions.
// Keep those immutable rosters on the caller side of both structured clones.
export function projectionJob(timeline:Timeline,action:CombinedAction){
  const sim=timeline.snapshot.simulation
  const background=Object.values(timeline.settings).every(level=>level!=='detailed')
  const advance=action.type==='advance'&&sim&&!sim.state.options.coaching
  const rosters=background&&timeline.scoringPolicy!=='club-goals-v5'?(action.type==='beginCombined'?action.realRosters:advance?sim.state.options.realRosters:undefined):undefined
  if(advance){
    const options=rosters?{...sim.state.options,realRosters:{}}:sim.state.options
    const state={...sim.state,options,editions:[]}
    timeline={...timeline,snapshot:{...timeline.snapshot,simulation:{...sim,state}}}
  }
  if(rosters&&action.type==='beginCombined')action={...action,realRosters:{}}
  return {timeline,action,restore(result:Timeline){
    if(rosters){
      const simulation=result.snapshot.simulation
      if(!simulation)throw new Error('Missing club simulation')
      simulation.state.options.realRosters=rosters
    }
    return result
  }}
}
