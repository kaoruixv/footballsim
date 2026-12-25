import type {Command,Inputs,State,Fixture} from './types'
import type {Coaching,ClubPlan} from './players'
import {applyLoad,dateDay,validPlan,workload,type Form} from '../management'
import {check,playMatch} from './match'

function validateTeam(team:ClubPlan){
  check(validPlan(team.plan)&&Array.isArray(team.roster)&&team.roster.every(p=>
    typeof p.id==='string'&&p.id.length&&typeof p.name==='string'&&p.name.length&&
    ['GK','DF','MF','FW'].includes(p.position)&&Number.isFinite(p.rating)&&p.rating>0&&p.rating<=100),'Invalid club squad')
}

export function configure(state:State,cmd:Extract<Command,{type:'manage'}>):State {
  check(state.editions.some(e=>Object.hasOwn(e.clubs,cmd.club)),'Unknown club')
  const old=state.options.coaching
  const teams={...old?.teams}
  if(cmd.selection){
    validateTeam(cmd.selection)
    if(state.options.realRosters!==undefined)check(JSON.stringify(cmd.selection.roster)===JSON.stringify(state.options.realRosters[cmd.club]),'Use the dated real roster for this club')
    const roster=teams[cmd.club]?.roster??cmd.selection.roster
    teams[cmd.club]=structuredClone({roster,plan:cmd.selection.plan})
  }else if(teams[cmd.club])teams[cmd.club]={...teams[cmd.club],inactive:true}
  return {...state,options:{...state.options,coaching:{enabled:cmd.enabled,teams,log:old?.log??{},...(old?.formationLog?{formationLog:old.formationLog}:{})}}}
}

type Args=Parameters<typeof playMatch>
type Entry={args:Args;plans:Coaching['log'][string]}
type Build=(input:Inputs,play:typeof playMatch)=>State

// Only recorded, countable fixtures played in this save serve suspensions.
// No-report results have an empty workload: existing one-match bans expire,
// but there are no invented appearances, card totals or changes to fitness.
function serviceable(f:Fixture,start:Inputs['start']){
  return f.counts&&f.date>=start&&f.source!=='historical'
}
function loadFixture(form:Form,key:string,day:number,id:string,f:Fixture,banService:boolean){
  if(f.players)applyLoad(form,workload(key,day,id,f.players,true))
  else if(banService)applyLoad(form,{key,day,players:[]})
}

// C3 builds competitions in dependency order rather than fixture-date order.
// Discover the affected fixtures, replay their player loads in play order,
// then feed their scores back through the unchanged competition builder.
// A changed draw may expose another round, so stop only at stable inputs.
export function managedProjection(input:Inputs,previous:State|undefined,build:Build,strictReplay=true) {
  const coach=input.options.coaching!
  check(typeof coach.enabled==='boolean'&&coach.log&&coach.teams&&!Array.isArray(coach.log)&&!Array.isArray(coach.teams),'Invalid management settings')
  const old=coach.log
  const banService=input.options.suspensionPolicy==='played-fixture-v1'
  const oldFormation=coach.formationLog??{}
  // Historic competition engine versions keep their pinned lineup policy.
  // Current C4.5.5 saves adopt automatic formations only for new reports.
  const modernFormation=(input.options.domesticVersion??0)>=7
  check(!Array.isArray(oldFormation)&&typeof oldFormation==='object'&&
    Object.entries(oldFormation).every(([key,value])=>Object.hasOwn(old,key)&&value===1),'Invalid formation replay log')
  const alreadyPlayed=new Set<string>()
  if(previous)for(const e of previous.editions)if(input.settings[e.competition]==='detailed')for(const f of e.fixtures)
    if(f.score)alreadyPlayed.add(e.competition+'/'+e.season+'/'+f.id)
  for(const [id,team] of Object.entries(coach.teams)){
    validateTeam(team)
    if(input.options.realRosters!==undefined)check(JSON.stringify(team.roster)===JSON.stringify(input.options.realRosters[id]),'Invalid pinned real roster')
  }
  const cached=new Map<string,Fixture>()
  let signature=''
  for(let pass=0;pass<128;pass++){
    const pending=new Map<string,Entry>()
    const next=build(input,(...args)=>{
      const [f,, ,key,,detailed]=args
      if(banService&&!serviceable(f,input.start))return playMatch(...args)
      let plans=old[key]
      if(!plans&&previous&&detailed&&coach.enabled&&!alreadyPlayed.has(key)&&f.date>=input.start){
        plans={}
        for(const id of [f.home,f.away]){
          const team=coach.teams[id]
          if(team&&!team.inactive)plans[id]=team.plan
        }
      }
      if(!plans||!Object.keys(plans).some(id=>id===f.home||id===f.away))return playMatch(...args)
      pending.set(key,{args,plans})
      const hit=cached.get(key)
      if(hit&&hit.home===f.home&&hit.away===f.away&&hit.date===f.date)return hit
      // Only provisional. A fixed return score may require a different first leg.
      return playMatch(f,args[1],args[2],key,args[4],detailed,args[6])
    })
    const keys=[...Object.keys(old).filter(k=>pending.has(k)),...[...pending.keys()].filter(k=>!old[k]).sort((a,b)=>{
      const x=pending.get(a)!.args[0].date,y=pending.get(b)!.args[0].date
      return x<y?-1:x>y?1:a<b?-1:1
    })]
    const log=Object.fromEntries(keys.map(k=>[k,pending.get(k)!.plans]))
    const current=JSON.stringify(keys.map(k=>{
      const {args}=pending.get(k)!
      return [k,args[0],args[6]?.score]
    }))
    if(current===signature||(!keys.length&&!cached.size)){
      if(!previous&&strictReplay)check(keys.length===Object.keys(old).length,'Invalid squad replay key')
      const formationLog:NonNullable<Coaching['formationLog']>=Object.fromEntries(keys
        .filter(key=>oldFormation[key]===1||modernFormation&&!Object.hasOwn(old,key)).map(key=>[key,1]))
      // Do not add a field to pre-upgrade snapshots on validation alone.
      const {formationLog:_,...rest}=coach
      return {...next,options:{...input.options,coaching:{...rest,log,...Object.keys(formationLog).length?{formationLog}:{}}}}
    }
    signature=current
    cached.clear()
    const forms:Record<string,Form>=Object.create(null)
    const days:Record<string,number>=Object.create(null)
    for(const key of keys){
      const {args,plans}=pending.get(key)!
      const [f,clubs,seed,,options,detailed,first,fixed]=args
      const teams:Record<string,ClubPlan>={}
      for(const id of [f.home,f.away])if(plans[id]){
        check(coach.teams[id]&&validPlan(plans[id]),'Invalid recorded team plan')
        teams[id]={plan:plans[id],roster:coach.teams[id].roster}
      }
      const day=dateDay(f.date)
      const result=playMatch(f,clubs,seed,key,options,detailed,first,fixed,{teams,forms,day,days,
        legacyFormation:oldFormation[key]!==1&&(!modernFormation||Object.hasOwn(old,key))})
      cached.set(key,result)
      for(const id of [f.home,f.away]){
        days[id]=Math.max(day,days[id]??0)
        if(result.players||banService&&result.score)loadFixture(forms[id]??=Object.create(null),key,days[id],id,result,banService)
      }
    }
  }
  throw new Error('Club player replay did not converge')
}

export function clubHistory(state:State,id:string){
  const form:Form=Object.create(null)
  const fixtures=new Map<string,Fixture>()
  const banService=state.options.suspensionPolicy==='played-fixture-v1'
  for(const e of state.editions)for(const f of e.fixtures)
    if((f.players||banService&&f.score&&serviceable(f,state.start))&&(f.home===id||f.away===id))fixtures.set(e.competition+'/'+e.season+'/'+f.id,f)
  const reports=[]
  let day=0
  for(const key of Object.keys(state.options.coaching?.log??{})){
    const f=fixtures.get(key)
    if(f&&(banService?f.score&&serviceable(f,state.start):f.players)){
      day=Math.max(day,dateDay(f.date))
      loadFixture(form,key,day,id,f,banService)
      if(f.players)reports.push(f.players)
    }
  }
  if(state.options.realRosters!==undefined){
    const all=[...fixtures.values()].filter(f=>f.players).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))
    return {reports:all.map(f=>f.players!),form,day:Math.max(day,dateDay(state.date))}
  }
  return {reports,form,day:Math.max(day,dateDay(state.date))}
}
