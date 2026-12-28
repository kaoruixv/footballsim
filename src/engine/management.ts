import {canonicalPlayerId,catalogueIssuedFor,createRosterRegistry,FIRST_GENERATED_YEAR} from './nationalRoster'
export {FIRST_GENERATED_YEAR,fixtureYear} from './nationalRoster'
import type {ActivePlayer, Appearance, CardEvent, GoalEvent, MatchIncident, PlayerPosition} from '../types'

import {assignRoles,position} from './roleAssignment'
export {position}

export const shapes = {
  '4-4-2': ['GK','LB CB CB RB','LM CM CM RM','ST ST'],
  '4-3-3': ['GK','LB CB CB RB','CM DM CM','LW ST RW'],
  '4-2-3-1': ['GK','LB CB CB RB','DM DM','LM AM RM','ST'],
  '3-5-2': ['GK','CB CB CB','LM CM DM CM RM','ST ST'],
  '5-3-2': ['GK','LB CB CB CB RB','CM CM CM','ST ST'],
  '3-4-3': ['GK','CB CB CB','LM CM CM RM','LW ST RW'],
  '2-4-2-2': ['GK','CB CB','LM CM CM RM','AM AM','ST ST'],
  '2-3-5': ['GK','CB CB','LM CM RM','LW ST ST ST RW'],
  '3-2-2-3': ['GK','LB CB RB','DM DM','AM AM','LW ST RW'],
  '4-1-1-3-1': ['GK','LB CB CB RB','DM','CM','LW AM RW','ST'],
  '4-1-3-2': ['GK','LB CB CB RB','DM','LM AM RM','ST ST'],
  '4-1-4-1': ['GK','LB CB CB RB','DM','LM CM CM RM','ST'],
  '4-2-4': ['GK','LB CB CB RB','CM CM','LW ST ST RW']
}
export type Formation = keyof typeof shapes
const formationRoles=Object.fromEntries(Object.entries(shapes).map(([name,rows])=>
  [name,rows.flatMap(row=>row.split(' '))]))
export const roles = (formation:Formation) => formationRoles[formation].slice()


// Pitch coordinates: 5 columns, 7 rows, attacking upwards. Each entry
// belongs to a stable XI slot, not a player ID; slot zero is always GK.
export const gridColumns=5,gridRows=7,keeperCell=32
export const presetGrids:Record<Formation,readonly number[]>={
  '4-4-2':[32,25,26,28,29,15,16,18,19,1,3],
  '4-3-3':[32,25,26,28,29,16,17,18,0,2,4],
  '4-2-3-1':[32,25,26,28,29,21,23,10,12,14,2],
  '3-5-2':[32,26,27,28,15,16,17,18,19,1,3],
  '5-3-2':[32,25,26,27,28,29,16,17,18,1,3],
  '3-4-3':[32,26,27,28,15,16,18,19,0,2,4],
  '2-4-2-2':[32,26,28,15,16,18,19,11,13,1,3],
  '2-3-5':[32,26,28,15,17,19,0,1,2,3,4],
  '3-2-2-3':[32,25,27,29,21,23,11,13,0,2,4],
  '4-1-1-3-1':[32,25,26,28,29,22,17,0,12,4,2],
  '4-1-3-2':[32,25,26,28,29,22,15,12,19,1,3],
  '4-1-4-1':[32,25,26,28,29,22,15,16,18,19,2],
  '4-2-4':[32,25,26,28,29,16,18,0,1,3,4]
}
// Role-aware timelines place the holding midfielder on the DM row.
// Keep the old geometry for replay of grids saved before Alpha.7.
export const roleGrids:Record<Formation,readonly number[]>={...presetGrids,
  '4-3-3':[32,25,26,28,29,16,22,18,0,2,4],
  '3-5-2':[32,26,27,28,15,16,22,18,19,1,3]
}
export function validGrid(grid:unknown):grid is number[]{
  return Array.isArray(grid)&&grid.length===11&&grid[0]===keeperCell&&
    [...grid].every((c,i)=>Number.isInteger(c)&&(i===0||c>=0&&c<30))&&new Set(grid).size===11
}
export function gridRole(cell:number):string{
  if(cell===keeperCell)return 'GK'
  const row=Math.floor(cell/5),col=cell%5
  if(row===5)return col===0?'LB':col===4?'RB':'CB'
  if(row===4)return col===0?'LWB':col===4?'RWB':'DM'
  if(row===3)return col===0?'LM':col===4?'RM':'CM'
  if(row===2)return col===0?'LM':col===4?'RM':'AM'
  return col===0?'LW':col===4?'RW':row===1?'CF':'ST'
}
export function moveGrid(grid:readonly number[],slot:number,cell:number):number[]{
  const next=[...grid]
  if(!validGrid(next)||!Number.isInteger(slot)||slot<1||slot>10||!Number.isInteger(cell)||cell<0||cell>=30)return next
  const occupied=next.indexOf(cell)
  if(occupied>=0)next[occupied]=next[slot]
  next[slot]=cell
  return next
}
export function formationName(sheet:{formation:Formation;grid?:number[]}){
  if(!sheet.grid)return sheet.formation
  const lines=Array.from({length:6},(_,i)=>sheet.grid!.filter(c=>Math.floor(c/5)===5-i).length)
  return 'Custom · '+lines.filter(Boolean).join('-')
}
// Measure a custom layout relative to its starting preset. Merely entering
// custom mode without moving a slot has no gameplay effect. Old sheets get zero.
export function gridFeatures(grid:number[]|undefined,formation:Formation='4-4-2',roleGrid=false){
  if(!grid)return {width:0,depth:0,cover:0,central:0}
  function measure(cells:readonly number[]){
    const out=cells.slice(1),cols=out.map(c=>c%5)
    const back=out.filter(c=>c>=20)
    return {width:(Math.max(...cols)-Math.min(...cols))/4,
      depth:out.reduce((n,c)=>n+(5-Math.floor(c/5))/5,0)/10,
      cover:new Set(back.map(c=>c%5)).size/5,
      central:out.filter(c=>c>=10&&c<25&&c%5>0&&c%5<4).length/10}
  }
  const a=measure(grid),b=measure((roleGrid?roleGrids:presetGrids)[formation])
  return {width:a.width-b.width,depth:a.depth-b.depth,cover:a.cover-b.cover,central:a.central-b.central}
}

// Era priors are broad modeled tendencies, not claims about a specific
// historical team's formation. User-selected shapes remain unrestricted.
export function eraFormations(year:number):readonly Formation[] {
  if(year<1925)return ['2-3-5']
  if(year<1935)return ['2-3-5','3-2-2-3']
  if(year<1955)return ['3-2-2-3','2-3-5']
  if(year<1970)return ['4-2-4','4-3-3','3-2-2-3','4-4-2']
  if(year<1990)return ['4-4-2','4-3-3','3-5-2','5-3-2','4-2-4']
  if(year<2005)return ['4-4-2','3-5-2','4-3-3','5-3-2','4-2-3-1']
  return ['4-3-3','4-2-3-1','4-4-2','3-5-2','3-4-3','5-3-2']
}

export const fallbackShapes:readonly Formation[]=['4-1-1-3-1','4-1-3-2','4-1-4-1']

const positionCounts=Object.fromEntries(Object.keys(shapes).map(f=>{
  const counts={GK:0,DF:0,MF:0,FW:0}
  for(const role of roles(f as Formation))counts[position(role)]++
  return [f,counts]
})) as Record<Formation,Record<PlayerPosition,number>>

export function supportsFormation(roster:readonly ActivePlayer[],formation:Formation){
  if(roster.some(p=>p.recordedRoles))return !!assignRoles(roster,roles(formation))
  const counts=positionCounts[formation]
  return (Object.keys(counts) as PlayerPosition[]).every(pos=>
    roster.filter(p=>p.position===pos).length>=counts[pos])
}

// Evaluate actual eligible positional depth, rather than generating cover first.
// Score the best natural players in each unit; fill any shortage with a penalized
// out-of-position estimate. A stable team preference breaks close decisions.
export function automaticFormation<T extends ActivePlayer>(team:string,year:number,roster:readonly T[],
  ability:(p:T)=>number=p=>p.rating,naturalOnly=true,extended=false):Formation {
  const candidates=eraFormations(year)
  if(naturalOnly&&roster.some(p=>p.recordedRoles)){
    let best:Formation|undefined,score=-Infinity
    const costs=new Map<string,number[]>()
    candidates.forEach((formation,i)=>{
      const match=assignRoles(roster,formationRoles[formation],ability,[],costs)
      if(!match)return
      const total=match.score+Math.max(0,8-i*2)+variation(team+'/shape/'+formation)*12
      if(total>score){score=total;best=formation}
    })
    if(best)return best
    // Keep the standard era presets ahead of the verified recovery shapes.
    if(extended&&year>=2005)for(const shape of fallbackShapes)if(supportsFormation(roster,shape))return shape
    throw new Error('No supported formation for recorded positions')
  }
  const groups={DF:[] as number[],MF:[] as number[],FW:[] as number[]}
  for(const p of roster)if(p.position!=='GK')groups[p.position].push(ability(p)-(p.isReal?0:4))
  const units=['DF','MF','FW'] as const
  for(const pos of units)groups[pos].sort((a,b)=>b-a)
  const strengths=units.flatMap(pos=>groups[pos])
  const fallback=(strengths.length?strengths.reduce((a,b)=>a+b,0)/strengths.length:65)-18
  let best=candidates[0],bestScore=-Infinity,bestMissing=Infinity
  candidates.forEach((formation,i)=>{
    const counts=positionCounts[formation]
    let score=0,missing=0
    const surplus:number[]=[]
    for(const pos of units){
      const natural=groups[pos].slice(0,counts[pos])
      score+=natural.reduce((a,b)=>a+b,0)
      missing+=counts[pos]-natural.length
      surplus.push(...groups[pos].slice(counts[pos]))
    }
    surplus.sort((a,b)=>b-a)
    for(let j=0;j<missing;j++)score+=surplus[j]===undefined?fallback:surplus[j]-18
    // Up to 12 aggregate points of stable variation without consuming RNG.
    score+=Math.max(0,8-i*2)+variation(team+'/shape/'+formation)*12
    // No rating or era bonus can displace a fully staffed shape.
    const shortage=naturalOnly?missing:0
    if(shortage<bestMissing||(shortage===bestMissing&&score>bestScore)){
      bestMissing=shortage;bestScore=score;best=formation
    }
  })
  return best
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
  grid?:number[]
  starters?:string[]
  bench?:string[]
  omitted?:string[]
  captain?:string
  penaltyTaker?:string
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
    (p.grid===undefined||validGrid(p.grid))&&ids(p.starters,11)&&ids(p.bench,9)&&ids(p.omitted,200)&&(!p.captain||typeof p.captain==='string')&&(p.penaltyTaker===undefined||typeof p.penaltyTaker==='string'&&p.penaltyTaker.length>0)&&tactics(p.tactics)&&tactics(p.late)&&
    (p.switchAt===undefined||minute(p.switchAt))&&(!p.substitution||minute(p.substitution.minute)&&
      typeof p.substitution.out==='string'&&typeof p.substitution.in==='string')
}

export type Condition = {day:number;fitness:number;sharpness:number;until:number;ban:number;yellows:number}
export type Form = Record<string,Condition>
export type Workload = {
  key:string; day:number
  confidence?:import('./matchDynamics').ResultConfidence; confidenceDay?:number; duration?:number;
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
export function applyLoad(form:Form,load:Workload,national=false) {
  for(const c of Object.values(form)) if(c.ban)c.ban--
  for(const [raw,cost,minutes,injury,red,yellow] of load.players){
    const id=national?canonicalPlayerId(raw):raw
    const c=recover(form[id],load.day)
    const yellows=c.yellows+yellow
    form[id]={...c,fitness:Math.max(20,c.fitness-cost),sharpness:Math.min(100,c.sharpness+minutes/10),
      until:injury?load.day+injury:c.until,ban:red||Number(yellows>=5),yellows:yellows%5}
  }
}
export function formFrom(log:Workload[]=[]){
  const form:Form=Object.create(null)
  for(const record of log)if(!record.confidence||record.players.length)applyLoad(form,record,true)
  return form
}

// Stable variation for inferred attributes. Never consume the match stream in a preview.
export function variation(id:string) {
  let n=2166136261
  for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)
  return (n>>>0)/4294967296
}
export function hasStartingXI(players:readonly ActivePlayer[]){
  if(players.length<11)return false
  const depth={GK:0,DF:0,MF:0,FW:0}
  for(const p of players)depth[p.position]++
  return depth.GK>0&&Object.values(positionCounts).some(n=>depth.DF>=n.DF&&depth.MF>=n.MF&&depth.FW>=n.FW)
}
const selectionRegistry=createRosterRegistry()

export type Selection = ReturnType<typeof selectTeam>
export type Sheet = {formation:Formation;grid?:number[];roleGrid?:true;penaltyTaker?:string;captain:string;tactics?:Tactics;switchAt?:number;late?:Tactics}
export type Candidate = ActivePlayer & {condition:Condition;reason:string}
export function selectTeam(team:string,roster:readonly ActivePlayer[],plan:TeamPlan={},day=0,form:Form={},bans?:Set<string>,
  year=2026,legacyFormation=false,allowGenerated=true,naturalOnly=!legacyFormation,extended=false){
  const trusted=roster.filter(p=>issuedFor(p,team,year))
  const selected=arrangeTeam(team,trusted,plan,day,form,bans,year,legacyFormation,allowGenerated&&year>=FIRST_GENERATED_YEAR,naturalOnly,extended,true)
  if(year<FIRST_GENERATED_YEAR&&!selected.penaltyTaker)delete selected.sheet.penaltyTaker
  selectionRegistry.registerRoster(team,year,selected.squad)
  return selected
}
export function issuedFor(p:ActivePlayer,team:string,year:number){
  const id=team.startsWith('n:')?team.slice(2):team
  return catalogueIssuedFor(p,id,year)||selectionRegistry.issuedFor(p,team,year)
}

export function arrangeTeam(team:string,roster:readonly ActivePlayer[],plan:TeamPlan={},day=0,form:Form={},bans?:Set<string>,
  year=2026,legacyFormation=false,allowGenerated=false,naturalOnly=!legacyFormation,extended=false,national=false){
  const adjusted=(p:Candidate)=>p.rating-(100-p.condition.fitness)*.32+(p.condition.sharpness-85)*.07
  const pool:Candidate[]=[], names=new Set<string>(), ids=new Set<string>()
  function add(p:ActivePlayer){
    if(ids.has(p.id)||names.has(p.name))return
    const key=national?canonicalPlayerId(p.id):p.id
    const condition=recover(Object.hasOwn(form,key)?form[key]:Object.hasOwn(form,p.id)?form[p.id]:undefined,day)
    const reason=condition.ban||bans?.has(team+'::'+p.name)||bans?.has(p.originNationId+'::'+p.name)?'Suspended':
      condition.until>day?'Injured · '+(condition.until-day)+'d':plan.omitted?.includes(p.id)?'Rested':''
    pool.push({...p,condition,reason})
    names.add(p.name);ids.add(p.id)
  }
  for(const p of roster)add(p)
  // Old manual-XI saves without a formation used fixed 4-4-2 slot indices.
  let formation=plan.formation??(legacyFormation||plan.starters?.length?'4-4-2':
    automaticFormation(team,year,pool.filter(p=>!p.reason),adjusted,naturalOnly,extended))
  let grid=validGrid(plan.grid)?[...plan.grid]:undefined
  let slots=grid?grid.map(gridRole):roles(formation)
  const mean=pool.length?pool.reduce((s,p)=>s+p.rating,0)/pool.length:68
  // Add cover only where an eligible position group is short.
  if(national&&year<FIRST_GENERATED_YEAR&&allowGenerated)throw Error('Early national cover request')
  if(allowGenerated)for(const [pos,n] of [['GK',2],['DF',6],['MF',6],['FW',4]] as const){
    const target=legacyFormation?n:Math.max(n,slots.filter(role=>position(role)===pos).length+1)
    let need=target-pool.filter(p=>!p.reason&&p.position===pos).length
    for(let i=1;need>0;i++){
      const id=team+'/cover/'+pos+i
      const count=pool.length
      add({id,name:'Reserve '+pos+' '+i,position:pos,rating:Math.max(45,Math.round(mean-6+variation(id)*5)),isReal:false,source:'generated'})
      if(pool.length>count&&!pool.at(-1)!.reason)need--
    }
  }
  const available=pool.filter(p=>!p.reason)
  const incomplete=()=>({pool,starters:[] as Candidate[],bench:[] as Candidate[],squad:[],slots,
    sheet:{formation,captain:''} as Sheet,reference:{GK:0,DF:0,MF:0,FW:0},substitution:undefined,penaltyTaker:undefined})
  if(national&&!allowGenerated){
    naturalOnly=true
    const fits=slots.every(role=>available.filter(p=>p.position===position(role)).length>=
      slots.filter(s=>position(s)===position(role)).length)
    if(!fits){
      const fallback=[...eraFormations(year),...Object.keys(shapes) as Formation[]].find(f=>supportsFormation(available,f))
      if(!fallback)return incomplete()
      formation=fallback
      grid=undefined
      slots=roles(formation)
    }
  }
  if(!allowGenerated&&(!available.some(p=>p.position==='GK')||available.filter(p=>p.position!=='GK').length<10))
    return incomplete()
  const t=plan.tactics??{}
  const strength=(p:Candidate)=>adjusted(p)+
    (variation(p.id+'/pace')-.5)*((t.tempo??0)+(t.pressing??0)+(t.counter??0))*2+
    (variation(p.id+'/pass')-.5)*(t.possession??0)*4
  const value=(p:Candidate,role:string)=>strength(p)+(p.position===position(role)?0:-12)
  const detailed=naturalOnly&&available.some(p=>p.recordedRoles)
  const matched=detailed?assignRoles(available,slots,strength,plan.starters):undefined
  if(detailed&&!matched)throw new Error('No eligible XI for recorded positions')
  const starters:Candidate[]=matched?.starters??[],used=new Set(starters.map(p=>p.id))
  const allowed=(p:Candidate,role:string)=>naturalOnly?p.position===position(role):(role==='GK')===(p.position==='GK')
  // Reserve every valid manual pick before filling holes left by bans or retirements.
  if(!matched)slots.forEach((role,i)=>{
    const p=available.find(p=>p.id===plan.starters?.[i])
    if(p&&!used.has(p.id)&&allowed(p,role)){starters[i]=p;used.add(p.id)}
  })
  if(!legacyFormation)slots.forEach((role,i)=>{
    if(starters[i])return
    const list=available.filter(p=>!used.has(p.id)&&p.position===position(role))
    if(list.length){const p=list.reduce((a,b)=>value(a,role)>=value(b,role)?a:b);starters[i]=p;used.add(p.id)}
  })
  slots.forEach((role,i)=>{
    if(starters[i])return
    const list=available.filter(p=>!used.has(p.id)&&allowed(p,role))
    if(!list.length)return
    const p=list.reduce((a,b)=>value(a,role)>=value(b,role)?a:b)
    starters[i]=p;used.add(p.id)
  })
  if(used.size!==11)return incomplete()
  const rest=available.filter(p=>!used.has(p.id)).sort((a,b)=>adjusted(b)-adjusted(a))
  const bench:Candidate[]=[]
  const take=(p?:Candidate)=>{if(p&&!used.has(p.id)&&bench.length<9){bench.push(p);used.add(p.id)}}
  for(const id of plan.bench??[])take(rest.find(p=>p.id===id))
  for(const pos of ['GK','DF','MF','FW'])if(!bench.some(p=>p.position===pos))take(rest.find(p=>p.position===pos))
  rest.forEach(take)
  const captain=starters.find(p=>p.id===plan.captain)??starters.reduce((a,b)=>a.rating>=b.rating?a:b)
  // IndexedDB preserves undefined own properties. Keep pre-0.9 team sheets
  // identical when the manager did not designate a penalty taker.
  const sheet:Sheet={formation,...grid?{grid,...naturalOnly&&!allowGenerated?{roleGrid:true as const}:{}}:{},captain:captain.id,...(plan.penaltyTaker?{penaltyTaker:plan.penaltyTaker}:{}),tactics:plan.tactics,switchAt:plan.switchAt,late:plan.late}
  const squad=[...starters,...bench].map((p,i)=>({...p,rating:adjusted(p),
    position:i<11?position(slots[i]):p.position,natural:p.position}))
  // Compare to this same roster's fresh regulars by unit, independent of team Elo.
  const reference={} as Record<PlayerPosition,number>
  for(const pos of ['GK','DF','MF','FW'] as const){
    const group=pool.filter(p=>p.position===pos).sort((a,b)=>b.rating-a.rating).slice(0,{GK:1,DF:4,MF:4,FW:2}[pos])
    reference[pos]=group.length?group.reduce((s,p)=>s+p.rating,0)/group.length:mean
  }
  return {pool,starters,bench,squad,slots,sheet,reference,substitution:plan.substitution&&starters.some(p=>p.id===plan.substitution!.out)&&bench.some(p=>p.id===plan.substitution!.in)?plan.substitution:undefined,
    penaltyTaker:squad.find(p=>p.id===plan.penaltyTaker)?.id}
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
  return Math.round(share(sheets[0])-share(sheets[1])+4*(gridFeatures(sheets[0]?.grid,sheets[0]?.formation,sheets[0]?.roleGrid).central-gridFeatures(sheets[1]?.grid,sheets[1]?.formation,sheets[1]?.roleGrid).central))
}
export type PlayerReport = {
  lineups:Record<string,Appearance[]>;sheets?:Record<string,Sheet>;formations?:Record<string,Formation>;goals?:GoalEvent[];cards?:CardEvent[]
  incidents?:MatchIncident[];award?:string;duration:number
}
export function workload(key:string,day:number,id:string,r:PlayerReport,club=false):Workload {
  const sheet=r.sheets![id]
  const earlyIntensity=intensity(sheet,1),lateIntensity=intensity(sheet,90)
  return {key,day,players:r.lineups[id].map(a=>{
    const end=a.off??r.duration,minutes=end-a.on
    const early=Math.max(0,Math.min(end,sheet.switchAt??end)-a.on)
    const effort=early*earlyIntensity+(minutes-early)*lateIntensity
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
