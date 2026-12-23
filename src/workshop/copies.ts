import type {Tournament} from '../types'
import type {Timeline} from '../club/saves'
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

export async function clubFormat(pack:ReturnType<typeof catalog>['packs'][number],source:Pick<Timeline,'start'|'snapshot'>,date:string){
  const {code,ids,title,season}=pack
  const {defaultDomesticVersion,leagueRulesFor,versionFor}=await import('../engine/club')
  const state=source.snapshot.simulation?.state
  const options=state?.options??{domesticVersion:defaultDomesticVersion}
  const name=title.trim().slice(0,70)+' · Copy'
  const omissions=['official calendar restrictions']
  const copiedFrom={name:title.trim().slice(0,120),version:state?.version??versionFor(options),omissions}
  if(code.startsWith('UEFA.')&&ids.length===36){
    const t=build('phase',ids,date,name)
    t.copiedFrom=copiedFrom
    omissions.push('official seeding and draw restrictions','qualification and transfers between competitions')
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
  t.copiedFrom=copiedFrom
  if(!pack.league){
    omissions.push('official entry rounds, draw rules and bracket exceptions')
    return t
  }
  const rules=leagueRulesFor(source.start,Number(season.slice(0,4)),options)[code]
  if(!rules){
    omissions.push('source league rules. This draft uses a standard round robin')
    return t
  }
  const c45=(options.domesticVersion??0)>=3
  const ranking={...rules,...options.rankings?.[code],...(c45?options.regulations?.[code+'/'+season]?.ranking:undefined)}
  if(ranking.points)t.points=[...ranking.points]
  if(ranking.order){
    t.order=ranking.order.filter((key):key is keyof typeof criteria=>Object.hasOwn(criteria,key))
    const unsupported=ranking.order.filter(key=>!Object.hasOwn(criteria,key))
    if(unsupported.length)omissions.push('ranking criteria ('+unsupported.map(key=>key==='headWins'?'head-to-head wins':key).join(', ')+')')
  }
  if(ranking.twoClubOrder||ranking.priorHeadOnly||ranking.headGames)omissions.push('special head-to-head ranking conditions')
  if(rules.championship||rules.relegationTie||rules.interzone||rules.playout)omissions.push('additional championship, placement or relegation stages')
  if(rules.promotion)omissions.push('promotion, relegation and linked divisions')
  if(code==='GIB.1'&&c45&&ids.length===11)omissions.push('European qualification playoffs','Rock Cup dependencies')
  if(rules.legs===1)t.stages[0].legs=1
  if(rules.legs&&rules.legs>2)omissions.push('additional regular season meetings')
  const split=rules.split
  if(split&&!split.positions&&split.sizes.reduce((a,b)=>a+b)===ids.length){
    let first=1
    for(const [i,n] of split.sizes.entries()){
      const legs=Array.isArray(split.legs)?split.legs[i]:split.legs
      const carry=Array.isArray(split.carry)?split.carry[i]:split.carry
      const knockout=split.knockout===i
      if(legs||knockout){
        const s=stage('s'+(i+2),knockout?'cup':'league',i===0?'Championship':split.sizes.length===2?'Lower pool':'Pool '+(i+1),[path('s1',first,first+n-1)])
        s.legs=legs===2?2:1
        s.carry=knockout||carry==='reset'?'reset':carry==='full'?'full':'half'
        s.trophy=i===0
        t.stages.push(s)
      }
      first+=n
    }
    if(t.stages.length>1){
      t.stages[0].name='Regular season'
      t.stages[0].trophy=false
    }
    const carries=Array.isArray(split.carry)?split.carry:[split.carry]
    if(carries.some(carry=>carry==='half'||carry==='meetings-half'))omissions.push('official split point adjustments and rounding')
    if(split.chanceLiga||split.regularRank||split.knockout!==undefined)omissions.push('special split scheduling, seeding or ranking rules')
  }else if(split){
    omissions.push('the source split could not be copied for these participants')
  }
  return t
}
