import type {ActivePlayer,GoalEvent} from '../../types'
import {onPitch,buildLineup,addExtra} from '../lineups'
import {selectTeam,position,variation,type Form,type TeamPlan,type PlayerReport} from '../management'
import {scoringExposure} from '../scoringExposure'
import type {Fixture} from './types'

export type ClubPlan={inactive?:boolean;plan:TeamPlan;roster:ActivePlayer[]}
export type Coaching={
  enabled:boolean
  teams:Record<string,ClubPlan>
  // The initial roster stays embedded even when the user relinquishes a team.
  log:Record<string,Record<string,TeamPlan>>
}
export type Preparation={teams:Record<string,ClubPlan>;day:number;days?:Record<string,number>;forms:Record<string,Form>}
export function referencePlayers(club:string,data?:{gameDatabase?:{players:{id:string;player:string;positions:string}[]};
  seniorRegistrations?:{players:{player:string}[]}}):ActivePlayer[]{
  const game=data?.gameDatabase?.players
  // The two sources can overlap without common IDs. Prefer the positional source.
  const list=game?.length?game:data?.seniorRegistrations?.players??[]
  return list.map((p,i)=>{
    const role='positions' in p?String(p.positions).split(',')[0].trim():['GK','CB','CM','ST','RB','CM','LW','LB','DM','CB','RW'][i%11]
    const id='id' in p?'fc/'+p.id:club+'/senior/'+p.player
    const observed='rating' in p&&typeof p.rating==='number'&&p.rating>0&&p.rating<=100?p.rating:undefined
    return {id,name:p.player,position:position(role),rating:observed??Math.round(63+variation(id)*19),
      isReal:true,source:'reconstructed'}
  })
}

// Only one scoped provider can supply fallback identities. Never join lists by name.
export function observedPlayers(data:import('../../club/contract').Evidence):ActivePlayer[] {
  const seen=new Set<string>()
  const players:ActivePlayer[]=[]
  for(const row of data.evidence){
    if(row.source!=='Transfermarkt'||row.laterMove!==false||!row.providerId||
       !/^\d+$/.test(row.providerId)||seen.has(row.providerId)||row.lastSeen>=data.asOf)continue
    seen.add(row.providerId)
    const id='tm/'+row.providerId
    const role=row.position??''
    const pos=/keeper/i.test(role)?'GK':/back|defen[cd]er/i.test(role)?'DF':
      /midfield/i.test(role)?'MF':/wing|forward|striker|attack/i.test(role)?'FW':
      position(['GK','CB','CM','ST','RB','CM','LW','LB','DM','CB','RW'][players.length%11])
    players.push({id,name:row.player,position:pos,rating:Math.round(63+variation(id)*19),
      isReal:true,source:'reconstructed'})
  }
  return players
}

export function clubPlayers(f:Fixture,input:Preparation,base:number[],random:()=>number) {
  const ids=[f.home,f.away]
  const plans=ids.map(id=>{
    const side=input.teams[id]
    const selected=selectTeam(id,side?.roster??[],side?.plan,Math.max(input.day,input.days?.[id]??0),input.forms[id])
    return buildLineup(id,2026,undefined,Number(random()<.015),[],random,selected)
  })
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
