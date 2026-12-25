import type {ActivePlayer,GoalEvent} from '../../types'
import {onPitch,buildLineup,addExtra} from '../lineups'
import {selectTeam,position,variation,type Form,type TeamPlan,type PlayerReport} from '../management'
import {scoringExposure} from '../scoringExposure'
import type {Fixture} from './types'

export type SquadPlan={plan:TeamPlan;roster:ActivePlayer[]}
export type Preparation={teams:Record<string,SquadPlan>;day:number;legacy:boolean;forms:Record<string,Form>}
export function preparePlayers(f:Fixture,input:Preparation,base:number[],random:()=>number) {
  const ids=[f.home,f.away]
  const plans:ReturnType<typeof buildLineup>[]=[]
  for(const id of ids){
    const side=input.teams[id]
    // Unversioned Workshop archives used fixed 4-4-2 and unrestricted outfield changes.
    const selected=selectTeam(id,side?.roster??[],side?.plan,input.day,input.forms[id],undefined,
      Number(f.date.slice(0,4)),input.legacy)
    if(!selected.starters.length)return undefined
    plans.push(buildLineup(id,Number(f.date.slice(0,4)),undefined,Number(random()<.015),[],random,selected,!input.legacy))
  }
  const exposure=scoringExposure(plans,base,random)
  function extra(){
    plans.forEach((p,i)=>addExtra(p,ids[i],2026,undefined,random))
    return exposure.extra
  }
  function finish(times:{minute:number;club:string}[],duration:number):PlayerReport {
    const goals:GoalEvent[]=times.map(({minute,club})=>{
      const players=onPitch(plans[ids.indexOf(club)],minute).filter(p=>p.position!=='GK')
      function choose(pass:boolean,exclude?:ActivePlayer){
        const pool=players.filter(p=>p!==exclude)
        const weights=pool.map(p=>Math.max(1,p.rating-40)**1.6*
          (p.position==='FW'?pass?2:6:p.position==='MF'?pass?5:2:1))
        let target=random()*weights.reduce((a,b)=>a+b)
        return pool.find((_,i)=>(target-=weights[i])<=0)??pool[0]
      }
      const scorer=choose(false),assist=random()<.75?choose(true,scorer):undefined
      return {minute,teamId:club,scorerId:scorer.id,scorerName:scorer.name,isReal:scorer.isReal,
        assistId:assist?.id,assistName:assist?.name}
    })
    const lineups=Object.fromEntries(plans.map((p,i)=>[ids[i],p.appearances]))
    const sheets=Object.fromEntries(plans.map((p,i)=>[ids[i],p.selection!.sheet]))
    const cards=plans.flatMap(p=>p.cards).sort((a,b)=>a.minute-b.minute)
    const incidents=plans.flatMap(p=>p.incidents).sort((a,b)=>a.minute-b.minute)
    const candidates=plans.flatMap((p,i)=>p.appearances.map(a=>{
      const id=a.playerId!
      const clean=!goals.some(g=>g.teamId!==ids[i]&&g.minute>=a.on&&g.minute<(a.off??Infinity))
      const points=goals.reduce((s,g)=>s+(g.scorerId===id?2:g.assistId===id?1:0),0)
        +Number(clean&&['GK','DF'].includes(position(a.role!)))*1.2*((a.off??duration)-a.on)/duration
        -cards.filter(c=>c.playerId===id).length+variation(id)*.4
      return {id,points}
    }))
    const award=candidates.sort((a,b)=>b.points-a.points)[0].id
    return {duration,lineups,sheets,cards,incidents,goals,award}
  }
  return {exposure,extra,finish,sheets:plans.map(p=>p.selection!.sheet)}
}
