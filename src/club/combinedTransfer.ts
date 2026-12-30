import type {ClubView} from './calendarView'
import type {Timeline} from './saves'
import type {State} from '../engine/club'

// A full deterministic replay can recreate an identical edition. Compare its
// complete own-property contents before retaining it; never infer equality from a score,
// competition ID or unchanged fixture count. This is a transport optimization,
// not an alternative to replay/qualification/rating settlement.
// Strict structural equality is stronger than JSON equality (including own
// undefined fields). Avoid allocating two huge strings for each detailed league.
function identical(a:unknown,b:unknown):boolean {
  if(Object.is(a,b))return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  if(Array.isArray(a)&&Array.isArray(b)){if(a.length!==b.length)return false}
  else if(![Object.prototype,null].includes(Object.getPrototypeOf(a))||![Object.prototype,null].includes(Object.getPrototypeOf(b)))return false
  const left=a as Record<string,unknown>,right=b as Record<string,unknown>
  const keys=Object.keys(left),other=Object.keys(right)
  return keys.length===other.length&&keys.every((key,i)=>key===other[i]&&identical(left[key],right[key]))
}
export function shareMatchEditions(base:Timeline,next:Timeline):Timeline {
  const prior=base.snapshot.simulation?.state,simulation=next.snapshot.simulation
  if(!prior||!simulation)return next
  const state=simulation.state
  // The regular-fixture path already shares every untouched edition.
  if(prior.ratingHistory===state.ratingHistory&&prior.options===state.options&&
    prior.edits===state.edits&&prior.regenerations===state.regenerations&&prior.settings===state.settings)return next
  let shared=false
  const editions=state.editions.map((e,i)=>{
    const old=prior.editions[i]
    if(old===e||!old||old.competition!==e.competition||old.season!==e.season||
      old.fixtures.length!==e.fixtures.length)return e
    if(!identical(old,e))return e
    shared=true
    return old
  })
  return shared?{...next,snapshot:{...next.snapshot,simulation:{...simulation,state:{...state,editions}}}}:next
}

// Only the preceding committed revision can supply shared data. A cold read
// still sends a complete view.
export type ReusedClubView={
  id:string;revision:number;packs?:true;enginePacks?:true;options?:true;rosters?:true;reserve?:true
  ratingHistory?:true;editions?:number[];fixtureChanges?:[edition:number,indices:number[]][]
}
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
    if(state.ratingHistory&&state.ratingHistory===prior.ratingHistory)reuse.ratingHistory=true
    const kept:number[]=[]
    editions=[]
    for(const [i,e] of state.editions.entries()){
      const old=prior.editions[i]
      if(e===old){kept.push(i);continue}
      // A regular matchday generally changes only a few fixtures. Retain the
      // complete updated edition metadata and send the changed rows in order.
      if(old&&old.competition===e.competition&&old.season===e.season&&old.fixtures.length===e.fixtures.length){
        const changed:number[]=[]
        e.fixtures.forEach((f,j)=>{if(f!==old.fixtures[j])changed.push(j)})
        if(changed.length<e.fixtures.length){
          (reuse.fixtureChanges??=[]).push([i,changed])
          editions.push({...e,fixtures:changed.map(j=>e.fixtures[j])})
          continue
        }
      }
      editions.push(e)
    }
    if(kept.length)reuse.editions=kept
  }
  const output:State={...state,packs:enginePacks,options,editions:[]}
  if(reuse?.ratingHistory)output.ratingHistory=undefined
  const view={...summary,snapshot:{...snapshot,packs,simulation:{...simulation,state:output}}}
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
    if(reuse.ratingHistory){
      if(state.ratingHistory!==undefined||!prior.ratingHistory)throw new Error('Invalid shared rating history.')
      state.ratingHistory=prior.ratingHistory
    }
    const kept=new Set(reuse.editions??[])
    if(kept.size!==(reuse.editions?.length??0)||[...kept].some(i=>!Number.isSafeInteger(i)||i<0||i>=editionCount||!prior.editions[i])||
      editions.length+kept.size!==editionCount)throw new Error('Invalid shared edition count.')
    let i=0
    state.editions=Array.from({length:editionCount},(_,index)=>kept.has(index)?prior.editions[index]:editions[i++])
    let last=-1
    for(const [index,indices] of reuse.fixtureChanges??[]){
      const old=prior.editions[index],e=state.editions[index]
      if(!Number.isSafeInteger(index)||index<=last||kept.has(index)||!old||!e||e.competition!==old.competition||
        e.season!==old.season||!Array.isArray(indices)||indices.length!==e.fixtures.length||indices.length>=old.fixtures.length)
        throw new Error('Invalid shared fixture count.')
      const fixtures=old.fixtures.slice()
      for(const [j,k] of indices.entries()){
        if(!Number.isSafeInteger(k)||k<0||k>=fixtures.length||(j>0&&k<=indices[j-1]))throw new Error('Invalid shared fixture index.')
        fixtures[k]=e.fixtures[j]
      }
      state.editions[index]={...e,fixtures}
      last=index
    }
  }else{
    if(editions.length!==editionCount)throw new Error('Invalid combined edition count.')
    state.editions=editions
  }
  return result
}
