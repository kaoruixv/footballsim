import type {Tournament} from '../types'
import type {Start} from '../engine/club/types'
import {criteria,path,stage} from './schema'
import {build} from './presets'
import type {catalog} from './sources'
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

export async function clubFormat(pack:ReturnType<typeof catalog>['packs'][number],start:Start,date:string){
  const {code,ids,title}=pack
  const name=title.slice(0,70)+' · Copy'
  if(code.startsWith('UEFA.')&&ids.length===36){
    const t=build('phase',ids,date,name)
    t.stages[0].games=code==='UEFA.co'?6:8
    const round=t.stages[2]
    round.kind='playoff'
    round.name='Round of 16'
    round.legs=2
    t.stages.push({...stage('s4','playoff','Quarterfinals',[path('s3',1,8)]),legs:2},
      {...stage('s5','playoff','Semifinals',[path('s4',1,4)]),legs:2},
      {...stage('s6','cup','Final',[path('s5',1,2)]),neutral:true})
    return t
  }
  const t=build(pack.league?'league':'cup',ids,date,name)
  if(!pack.league)return t
  const {domesticRules,pilotRules}=await import('../engine/club')
  const year=start==='2026-01-01'?2025:2026
  const rules=pilotRules(year)[code]??domesticRules(start,year)[code]
  if(!rules)return t
  if(rules.points)t.points=[...rules.points]
  if(rules.order)t.order=rules.order.filter((key):key is keyof typeof criteria=>Object.hasOwn(criteria,key))
  if(rules.legs===1)t.stages[0].legs=1
  const split=rules.split
  if(split&&!split.positions&&split.sizes.reduce((a,b)=>a+b)===ids.length){
    let first=1
    for(const [i,n] of split.sizes.entries()){
      const legs=Array.isArray(split.legs)?split.legs[i]:split.legs
      const carry=Array.isArray(split.carry)?split.carry[i]:split.carry
      const knockout=split.knockout===i
      if(legs||knockout){
        const s=stage('s'+(i+2),knockout?'cup':'league',i?'Pool '+(i+1):'Championship',[path('s1',first,first+n-1)])
        s.legs=legs===2?2:1
        s.carry=knockout||carry==='reset'?'reset':carry==='full'?'full':'half'
        s.trophy=i===0
        t.stages.push(s)
      }
      first+=n
    }
  }
  return t
}
