import type {Tournament} from '../types'
import type {LeagueRule,Options,Ranking} from '../engine/club/types'
import type {Timeline} from '../club/saves'
import {copyVersions,criteria,path,sharedTemplate,stage,type ClubCopy} from './schema'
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

// Only inspect the selected edition. No rule objects, timeline IDs or
// participant data from the engine are attached to the copy notice.
type CopyOptions=Options & {
  regulations?:Record<string,{league?:Partial<LeagueRule>;ranking?:Ranking}>
}
export async function clubFormat(pack:ReturnType<typeof catalog>['packs'][number],timeline:Timeline){
  const {code,ids,title,season}=pack
  const {start,date,snapshot:{simulation}}=timeline
  const {engine,rulesFamily,catalogueFor}=await import('../club/bridge')
  const family=rulesFamily(simulation)
  const omitted:ClubCopy['omitted']=['calendar']
  const version=simulation?.version??engine.version
  if(!Object.hasOwn(copyVersions,version))throw new Error('This rules version is not supported for copying.')
  const info:ClubCopy={code,season,version:version as ClubCopy['version'],omitted}
  function omit(reason:ClubCopy['omitted'][number]){
    if(!omitted.includes(reason))omitted.push(reason)
  }
  const name=title.slice(0,70)+' · Copy'
  if(code.startsWith('UEFA.')&&ids.length===36){
    const t=build('phase',ids,date,name)
    t.clubCopy=info
    omit('access')
    t.stages[0].games=code==='UEFA.co'?6:8
    const round=t.stages[2]
    round.kind='playoff'
    round.name='Round of 16'
    round.legs=2
    t.stages.push({...stage('s4','playoff','Quarterfinals',[path('s3',1,8)]),legs:2},
      {...stage('s5','playoff','Semifinals',[path('s4',1,4)]),legs:2},
      {...stage('s6','cup','Final',[path('s5',1,2)]),neutral:true})
    return sharedTemplate(t)
  }
  const t=build(pack.league?'league':'cup',ids,date,name)
  t.clubCopy=info
  if(!pack.league){
    omit('cup')
    return sharedTemplate(t)
  }
  const {pilotRules}=await import('../engine/club')
  const year=Number(season.slice(0,4))
  const c45=family==='C4.5'
  const modern=c45||family==='C4'
  const options:CopyOptions|undefined=simulation?.state.options
  const override=c45?options?.regulations?.[code+'/'+season]:undefined
  const domestic=family==='C2'?undefined:catalogueFor(start,year,modern,c45)[code]
  const base=options?.leagues?.[code]??domestic??pilotRules(year,modern)[code]
  if(!base){
    omit('records')
    return sharedTemplate(t)
  }
  const rules={...base,...override?.league,...options?.rankings?.[code],...override?.ranking}
  if(c45 && code==='GIB.1' && ids.length===11)omit('gibraltar')
  if(rules.promotion||rules.relegationTie||rules.playout)omit('movement')
  if(rules.interzone||c45&&code.startsWith('LVA.4.'))omit('regional')
  if(rules.championship)omit('title')
  if(rules.points)t.points=[...rules.points]
  t.order=[]
  for(const key of rules.order??['gd','gf']){
    if(Object.hasOwn(criteria,key))t.order.push(key as keyof typeof criteria)
    else if(String(key)==='headWins')omit('headWins')
    else if(key==='discipline')omit('discipline')
    else omit('rankings')
  }
  if(rules.twoClubOrder||rules.headGames)omit('rankings')
  if(rules.legs===1)t.stages[0].legs=1
  if((rules.legs??2)>t.stages[0].legs)omit('meetings')
  const split=rules.split
  if(split?.regularRank||split&&'chanceLiga' in split)omit('rankings')
  if(split&&!split.positions&&split.sizes.reduce((a,b)=>a+b)===ids.length){
    let first=1
    for(const [i,n] of split.sizes.entries()){
      const legs=Array.isArray(split.legs)?split.legs[i]:split.legs
      const carry=Array.isArray(split.carry)?split.carry[i]:split.carry
      const knockout=split.knockout===i
      if(legs||knockout){
        const s=stage('s'+(i+2),knockout?'cup':'league',i?'Pool '+(i+1):'Championship',[path('s1',first,first+n-1)])
        s.legs=knockout||legs===2?2:1
        if(legs>2)omit('meetings')
        if(!knockout && carry!=='reset')omit('totals')
        if(carry==='meetings-half'||carry==='half'||carry==='floor')omit('carry')
        s.carry=knockout||carry==='reset'?'reset':carry==='full'?'full':'half'
        s.trophy=i===0
        t.stages.push(s)
      }
      first+=n
    }
  }else if(split)omit('split')
  return sharedTemplate(t)
}
