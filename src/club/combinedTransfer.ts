import type {ClubView} from './calendarView'
import type {Timeline} from './saves'
import type {State} from '../engine/club'

// The warm combined worker and its caller both retain the same committed
// revision. Omit only origin fields and editions that retained their exact
// reference in the worker. A cold read still sends a complete view.
export type ReusedClubView={id:string;revision:number;packs?:true;enginePacks?:true;options?:true;rosters?:true;reserve?:true;editions?:number[]}
export function combinedTransfer(next:Timeline,base?:Timeline) {
  const {national:_,snapshot,...summary}=next
  const simulation=snapshot.simulation!,state=simulation.state
  const prior=base?.snapshot.simulation?.state
  let reuse:ReusedClubView|undefined
  let packs=snapshot.packs,enginePacks=state.packs,options=state.options
  let editions=state.editions
  if(base&&prior&&base.id===next.id&&base.revision+1===next.revision){
    reuse={id:base.id,revision:base.revision}
    if(base.snapshot.packs===packs){reuse.packs=true;packs=[]}
    if(prior.packs===enginePacks){reuse.enginePacks=true;enginePacks=[]}
    if(prior.options===options){reuse.options=true;options={}}
    else{
      if(options.realRosters&&options.realRosters===prior.options.realRosters){
        reuse.rosters=true;options={...options,realRosters:undefined}
      }
      if(options.reserve&&options.reserve===prior.options.reserve){
        reuse.reserve=true;options={...options,reserve:undefined}
      }
    }
    const kept:number[]=[]
    editions=editions.filter((e,i)=>{
      if(e!==prior.editions[i])return true
      kept.push(i);return false
    })
    if(kept.length)reuse.editions=kept
  }
  const view={...summary,snapshot:{...snapshot,packs,simulation:{...simulation,state:{...state,packs:enginePacks,options,editions:[]}}}}
  return {view,editions,reuse}
}

// Assemble a complete snapshot before publishing it. Reuse always refers to
// the exact previous committed revision; a mismatched reply triggers a read,
// never a second mutation. No partial edition is ever exposed or persisted.
export function restoreCombinedTransfer(result:ClubView,editions:State['editions'],editionCount:number,reuse?:ReusedClubView,base?:ClubView) {
  const simulation=result.snapshot.simulation
  if(!simulation||!Number.isSafeInteger(editionCount)||editionCount<0)throw new Error('Invalid combined simulation reply.')
  const state=simulation.state
  if(reuse){
    const prior=base?.snapshot.simulation?.state
    if(!base||!prior||base.id!==reuse.id||base.revision!==reuse.revision||result.id!==base.id||result.revision!==base.revision+1)
      throw new Error('Invalid combined simulation base.')
    if(reuse.packs){if(result.snapshot.packs.length)throw new Error('Unexpected shared origin.');result.snapshot.packs=base.snapshot.packs}
    if(reuse.enginePacks){if(state.packs.length)throw new Error('Unexpected shared engine origin.');state.packs=prior.packs}
    if(reuse.options){if(Object.keys(state.options).length||reuse.rosters||reuse.reserve)throw new Error('Unexpected shared options.');state.options=prior.options}
    else{
      if(reuse.rosters){if(state.options.realRosters!==undefined||!prior.options.realRosters)throw new Error('Unexpected shared roster.');state.options.realRosters=prior.options.realRosters}
      if(reuse.reserve){if(state.options.reserve!==undefined||!prior.options.reserve)throw new Error('Unexpected shared reserve.');state.options.reserve=prior.options.reserve}
    }
    const kept=new Set(reuse.editions??[])
    if(kept.size!==(reuse.editions?.length??0)||[...kept].some(i=>!Number.isSafeInteger(i)||i<0||i>=editionCount||!prior.editions[i])||
      editions.length+kept.size!==editionCount)throw new Error('Invalid shared edition count.')
    let i=0
    state.editions=Array.from({length:editionCount},(_,index)=>kept.has(index)?prior.editions[index]:editions[i++])
  }else{
    if(editions.length!==editionCount)throw new Error('Invalid combined edition count.')
    state.editions=editions
  }
  return result
}
