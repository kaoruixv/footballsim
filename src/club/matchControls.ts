import type {Command,Edition,Fixture,Score} from './contract'
import type {State} from '../engine/club'

// Both fixtures and profiles dispatch the same commands against the current
// edition. The parent workspace supplies no dispatcher for read-only views.
export function matchControls(e:Edition,f:Fixture,state?:State,act?:(command:Command)=>void,playable=!!state){
  const blocked=!!f.firstLeg&&!e.fixtures.find(first=>first.id===f.firstLeg)?.score
  const competition=e.competition,match=f.id
  if(!act||!f.counts||f.historicalUnknown)return {blocked}
  return {
    blocked,
    edit:!blocked&&(!!f.score||playable)?(score:Score)=>act({type:'edit',competition,match,score}):undefined,
    regenerate:state&&f.score&&f.source!=='historical'&&f.date&&f.date>=(state.options.historicalCutoff??state.start)?
      (score?:Score)=>act({type:'regenerate',competition,season:e.season,match,score}):undefined,
    play:playable&&!f.score&&f.date?()=>act({type:'simulate',competition,match}):undefined
  }
}
