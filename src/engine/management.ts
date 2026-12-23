import type {ActivePlayer, Appearance, CardEvent, GoalEvent, MatchIncident, PlayerPosition} from '../types'

export const shapes = {
  '4-4-2': ['GK','LB CB CB RB','LM CM CM RM','ST ST'],
  '4-3-3': ['GK','LB CB CB RB','CM DM CM','LW ST RW'],
  '4-2-3-1': ['GK','LB CB CB RB','DM DM','LM AM RM','ST'],
  '3-5-2': ['GK','CB CB CB','LM CM DM CM RM','ST ST'],
  '5-3-2': ['GK','LB CB CB CB RB','CM CM CM','ST ST']
}
export type Formation = keyof typeof shapes
export const roles = (formation:Formation) => shapes[formation].flatMap(row=>row.split(' '))
export function position(role:string):PlayerPosition {
  return role==='GK'?'GK':/B$/.test(role)?'DF':/M$/.test(role)?'MF':'FW'
}

export const choices = {
  mentality:['Defensive','Balanced','Attacking'],
  pressing:['Stand off','Standard','High press'],
  line:['Deep','Standard','High'],
  width:['Narrow','Balanced','Wide'],
  tempo:['Patient','Standard','Fast'],
  possession:['Direct','Mixed','Short passes'],
  counter:['Hold shape','Selective','Break quickly']
}
export type Tactics = Partial<Record<keyof typeof choices,number>>
export type TeamPlan = {
  formation?:Formation
  starters?:string[]
  bench?:string[]
  omitted?:string[]
  captain?:string
  tactics?:Tactics
  switchAt?:number
  late?:Tactics
  substitution?:{minute:number;out:string;in:string}
}
export type Management = {enabled:boolean; teams:Record<string,TeamPlan>}
export function validPlan(p:TeamPlan) {
  const tactics=(t?:Tactics)=>t===undefined || !!t && typeof t==='object' && !Array.isArray(t) &&
    Object.entries(t).every(([k,v])=>Object.hasOwn(choices,k)&&[-1,0,1].includes(v))
  const ids=(list:string[]|undefined,n:number)=>list===undefined || Array.isArray(list)&&list.length<=n&&list.every(x=>typeof x==='string')
  const minute=(n:number)=>Number.isInteger(n)&&n>=1&&n<=89
  return !!p && typeof p==='object' && !Array.isArray(p) && (p.formation===undefined||Object.hasOwn(shapes,p.formation)) &&
    ids(p.starters,11)&&ids(p.bench,9)&&ids(p.omitted,200)&&(!p.captain||typeof p.captain==='string')&&tactics(p.tactics)&&tactics(p.late)&&
    (p.switchAt===undefined||minute(p.switchAt))&&(!p.substitution||minute(p.substitution.minute)&&
      typeof p.substitution.out==='string'&&typeof p.substitution.in==='string')
}

export type Condition = {day:number;fitness:number;sharpness:number;until:number;ban:number;yellows:number}
export type Form = Record<string,Condition>
export type Workload = {
  key:string; day:number
  players:[id:string, cost:number, minutes:number, injury:number, red:number, yellow:number][]
}
export const dateDay=(date:string)=>Math.floor(Date.parse(date)/86400000)
export function matchDay(year:number,date?:string,previous?:number) {
  const day=date?dateDay(date):NaN
  const start=dateDay(year+'-01-01')
  return Number.isFinite(day)?Math.max(previous??day,day):Math.max(start,(previous??(start-4))+4)
}
export function recover(c:Condition|undefined,day:number):Condition {
  if(!c)return {fitness:100,sharpness:85,until:Number.MIN_SAFE_INTEGER,day,ban:0,yellows:0}
  const rest=Math.max(0,day-c.day)
  return {...c,day,fitness:Math.min(100,c.fitness+rest*6),
    sharpness:Math.max(65,c.sharpness-Math.max(0,rest-6)*.65)}
}
export function applyLoad(form:Form,load:Workload) {
  for(const c of Object.values(form)) if(c.ban)c.ban--
  for(const [id,cost,minutes,injury,red,yellow] of load.players){
    const c=recover(form[id],load.day)
    const yellows=c.yellows+yellow
    form[id]={...c,fitness:Math.max(20,c.fitness-cost),sharpness:Math.min(100,c.sharpness+minutes/10),
      until:injury?load.day+injury:c.until,ban:red||Number(yellows>=5),yellows:yellows%5}
  }
}
export function formFrom(log:Workload[]=[]){
  const form:Form=Object.create(null)
  for(const record of log)applyLoad(form,record)
  return form
}

// Stable variation for inferred attributes. Never consume the match stream in a preview.
export function variation(id:string) {
  let n=2166136261
  for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)
  return (n>>>0)/4294967296
}
export type Selection = ReturnType<typeof selectTeam>
export type Sheet = {formation:Formation;captain:string;tactics?:Tactics;switchAt?:number;late?:Tactics}
export type Candidate = ActivePlayer & {condition:Condition;reason:string}
export function selectTeam(team:string,roster:readonly ActivePlayer[],plan:TeamPlan={},day=0,form:Form={},bans?:Set<string>){
  const formation=plan.formation??'4-4-2'
  const slots=roles(formation)
  const pool:Candidate[]=[], names=new Set<string>(), ids=new Set<string>()
  function add(p:ActivePlayer){
    if(ids.has(p.id)||names.has(p.name))return
    const condition=recover(Object.hasOwn(form,p.id)?form[p.id]:undefined,day)
    const reason=condition.ban||bans?.has(team+'::'+p.name)||bans?.has(p.originNationId+'::'+p.name)?'Suspended':
      condition.until>day?'Injured · '+(condition.until-day)+'d':plan.omitted?.includes(p.id)?'Rested':''
    pool.push({...p,condition,reason})
    names.add(p.name);ids.add(p.id)
  }
  for(const p of roster)add(p)
  const mean=roster.length?roster.reduce((s,p)=>s+p.rating,0)/roster.length:68
  // Add cover only where an eligible position group is short.
  for(const [pos,n] of [['GK',2],['DF',6],['MF',6],['FW',4]] as const){
    let need=n-pool.filter(p=>!p.reason&&p.position===pos).length
    for(let i=1;need>0;i++){
      const id=team+'/cover/'+pos+i
      const count=pool.length
      add({id,name:'Reserve '+pos+' '+i,position:pos,rating:Math.max(45,Math.round(mean-6+variation(id)*5)),isReal:false,source:'generated'})
      if(pool.length>count&&!pool.at(-1)!.reason)need--
    }
  }
  const available=pool.filter(p=>!p.reason)
  const t=plan.tactics??{}
  const adjusted=(p:Candidate)=>p.rating-(100-p.condition.fitness)*.32+(p.condition.sharpness-85)*.07
  const value=(p:Candidate,role:string)=>adjusted(p)+(p.position===position(role)?0:-12)+
    (variation(p.id+'/pace')-.5)*((t.tempo??0)+(t.pressing??0)+(t.counter??0))*2+
    (variation(p.id+'/pass')-.5)*(t.possession??0)*4
  const starters:Candidate[]=[],used=new Set<string>()
  const allowed=(p:Candidate,role:string)=>(role==='GK')===(p.position==='GK')
  // Reserve every valid manual pick before filling holes left by bans or retirements.
  slots.forEach((role,i)=>{
    const p=available.find(p=>p.id===plan.starters?.[i])
    if(p&&!used.has(p.id)&&allowed(p,role)){starters[i]=p;used.add(p.id)}
  })
  slots.forEach((role,i)=>{
    if(starters[i])return
    const list=available.filter(p=>!used.has(p.id)&&allowed(p,role))
    const p=list.reduce((a,b)=>value(a,role)>=value(b,role)?a:b)
    starters[i]=p;used.add(p.id)
  })
  const rest=available.filter(p=>!used.has(p.id)).sort((a,b)=>adjusted(b)-adjusted(a))
  const bench:Candidate[]=[]
  const take=(p?:Candidate)=>{if(p&&!used.has(p.id)&&bench.length<9){bench.push(p);used.add(p.id)}}
  for(const id of plan.bench??[])take(rest.find(p=>p.id===id))
  for(const pos of ['GK','DF','MF','FW'])if(!bench.some(p=>p.position===pos))take(rest.find(p=>p.position===pos))
  rest.forEach(take)
  const captain=starters.find(p=>p.id===plan.captain)??starters.reduce((a,b)=>a.rating>=b.rating?a:b)
  const sheet:Sheet={formation,captain:captain.id,tactics:plan.tactics,switchAt:plan.switchAt,late:plan.late}
  const squad=[...starters,...bench].map((p,i)=>({...p,rating:adjusted(p),
    position:i<11?position(slots[i]):p.position,natural:p.position}))
  // Compare to this same roster's fresh regulars by unit, independent of team Elo.
  const reference={} as Record<PlayerPosition,number>
  for(const pos of ['GK','DF','MF','FW'] as const){
    const group=pool.filter(p=>p.position===pos).sort((a,b)=>b.rating-a.rating).slice(0,{GK:1,DF:4,MF:4,FW:2}[pos])
    reference[pos]=group.reduce((s,p)=>s+p.rating,0)/group.length
  }
  return {pool,starters,bench,squad,slots,sheet,reference,substitution:plan.substitution}
}

export function tacticsAt(sheet:Sheet|undefined,minute:number) {
  const change=sheet?.switchAt&&minute>=sheet.switchAt
  const {mentality=0,pressing=0,line=0,width=0,tempo=0,possession=0,counter=0}=
    {...sheet?.tactics,...change?sheet?.late:{}}
  return {mentality,pressing,line,width,tempo,possession,counter}
}
export function intensity(sheet:Sheet,minute:number){
  const t=tacticsAt(sheet,minute)
  return 1+.17*t.pressing+.11*t.tempo+.04*t.line
}
export function possessionShift(sheets:(Sheet|undefined)[]){
  const share=(s?:Sheet)=>{
    const at=(m:number)=>{const t=tacticsAt(s,m);return 5*t.possession+2*t.pressing-3*t.counter-t.tempo}
    const early=(s?.switchAt??91)-1
    return (early*at(1)+(90-early)*at(90))/90
  }
  return Math.round(share(sheets[0])-share(sheets[1]))
}
export type PlayerReport = {
  lineups:Record<string,Appearance[]>;sheets?:Record<string,Sheet>;goals?:GoalEvent[];cards?:CardEvent[]
  incidents?:MatchIncident[];award?:string;duration:number
}
export function workload(key:string,day:number,id:string,r:PlayerReport,club=false):Workload {
  const sheet=r.sheets![id]
  return {key,day,players:r.lineups[id].map(a=>{
    const end=a.off??r.duration,minutes=end-a.on
    const early=Math.max(0,Math.min(end,sheet.switchAt??end)-a.on)
    const effort=early*intensity(sheet,1)+(minutes-early)*intensity(sheet,90)
    const injury=r.incidents?.find(e=>e.kind==='injury'&&e.teamId===id&&e.playerId===a.playerId)
    const cards=club?r.cards?.filter(c=>c.teamId===id&&c.playerId===a.playerId):undefined
    const red=cards?.find(c=>c.type==='RED')
    return [a.playerId!,Math.round(effort*(a.keeperFrom===a.on ? .16 : .34)),minutes,
      injury?.forcedExit?5+Math.floor(variation(key+a.playerId)*24):injury?2:0,
      red?1:0,red?.secondYellow?0:cards?.filter(c=>c.type==='YELLOW').length??0]
  })}
}

export function playerTotals(id:string,reports:PlayerReport[]){
  const rows=new Map<string,{name:string;apps:number;starts:number;minutes:number;goals:number;assists:number;yellow:number;red:number;injuries:number;clean:number;awards:number}>()
  for(const r of reports)for(const a of r.lineups[id]??[]){
    const key=a.playerId??a.name
    const row=rows.get(key)??{name:a.name,apps:0,starts:0,minutes:0,goals:0,assists:0,yellow:0,red:0,injuries:0,clean:0,awards:0}
    const minutes=(a.off??r.duration)-a.on
    row.apps++;row.starts+=Number(!a.on);row.minutes+=minutes
    for(const g of r.goals??[])if(g.teamId===id&&!g.isOwnGoal){
      row.goals+=Number((g.scorerId??g.scorerName)===key)
      row.assists+=Number((g.assistId??g.assistName)===key)
    }
    for(const c of r.cards??[])if(c.teamId===id&&(c.playerId??c.playerName)===key){
      row.yellow+=Number(c.type==='YELLOW'||!!c.secondYellow);row.red+=Number(c.type==='RED')
    }
    row.injuries+=Number(r.incidents?.some(e=>e.teamId===id&&e.kind==='injury'&&(e.playerId??e.player)===key)??false)
    row.clean+=Number(minutes>=60&&!!r.goals&&!r.goals.some(g=>g.teamId!==id&&g.minute>=a.on&&g.minute<(a.off??Infinity)))
    row.awards+=Number(r.award===key)
    rows.set(key,row)
  }
  return [...rows.values()].sort((a,b)=>b.minutes-a.minutes)
}
