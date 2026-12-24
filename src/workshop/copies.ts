import type {Tournament} from '../types'
import {build} from './presets'
import type {Pool} from './plan'

// Only copy shapes the workshop can represent. Never reuse an edition,
// historic score, live fixture or a mutable rule object from the source.
export function archivedFinals(x:Tournament,pool:Pool){
  const ids=x.participantIds.map(id=>'n:'+id)
  if(ids.length<2||ids.length>128||ids.some(id=>!pool[id])||x.firstStageGroups?.length)return
  const groups=x.groups
  const league=groups.length===1&&!x.knockoutMatches.length&&groups[0].nationIds.length===ids.length
  const straight=!groups.length&&x.knockoutMatches.length>0
  const standard=groups.length>1&&groups.every(g=>g.nationIds.length===4)&&groups.length*4===ids.length
    &&(!x.finalsFormat||x.finalsFormat==='STANDARD_GROUPS')
  if(!league&&!straight&&!standard)return
  const t=build(league?'league':straight?'cup':'groups',ids,x.year+'-06-01',x.name.slice(0,70)+' · Copy')
  t.neutral=true
  t.hosts=(x.hostIds??[x.hostId]).map(id=>'n:'+id).filter(id=>ids.includes(id))
  if(league)t.stages[0].legs=groups[0].matches.length===ids.length*(ids.length-1)?2:1
  else{
    const cup=t.stages.at(-1)!
    cup.third=x.knockoutMatches.some(m=>m.stage==='THIRD')
    cup.legs=x.knockoutMatches.some(m=>m.leg===2)?2:1
  }
  return t
}
