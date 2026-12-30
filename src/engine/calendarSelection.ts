import type {TimelineState} from '../types'

// Dated and combined saves share the original stable order within each
// published-date priority group. Removing an edition for display must not
// change that order on the next play day, including after a save/reload.
export function parkSelection(state:TimelineState):TimelineState {
  if(!state.activeTournament)return state
  const {activeTournament:active,calendarSlot,...rest}=state
  const ongoing=(state.ongoingTournaments??[]).filter(t=>t.id!==active.id)
  const index=calendarSlot?.id===active.id?calendarSlot.index:ongoing.length
  ongoing.splice(index,0,active)
  return {...rest,activeTournament:null,ongoingTournaments:ongoing}
}

export function selectEdition(state:TimelineState,id:string,keepOrder:boolean):TimelineState {
  const parked=parkSelection(state)
  const list=parked.ongoingTournaments??[]
  const index=list.findIndex(t=>t.id===id)
  if(index<0)return state
  return {...parked,activeTournament:list[index],ongoingTournaments:list.filter(t=>t.id!==id),
    ...(keepOrder?{calendarSlot:{id,index}}:{})}
}
