import type {ActivePlayer,PlayerPosition} from '../../types'
import type {Evidence,Squad} from '../../club/contract'
import {assignRoles,fitsRole} from '../roleAssignment'
import {roleGrids,gridRole,validGrid,eraFormations,fallbackShapes,supportsFormation,variation,recover,type Form,type TeamPlan} from '../management'

export type RealRosters=Record<string,ActivePlayer[]>

// Do not infer a goalkeeper or field position from a player's name or list order.
export function recordedPosition(raw:string|null|undefined):PlayerPosition|undefined {
  const value=raw?.split(',')[0].trim().toLowerCase()??''
  if(/^(gk|goalkeeper|goal keeper|vārtsargs|vārtsargi)$/.test(value)) return 'GK'
  if(/^(df|def|cb|lb|rb|lwb|rwb)$|defen[cd]|\bback\b|aizsargi/.test(value))return 'DF'
  if(/^(mf|mid|cm|dm|am|lm|rm|cdm|cam)$|midfield|pussargi/.test(value))return 'MF'
  if(/^(fw|fwd|st|cf|lw|rw)$|forward|striker|winger|attack|uzbrucēji/.test(value))return 'FW'
}
// Normalize only explicit equivalents. A generic defender has no verified side.
const labels=new Map(Object.entries({
  'centre-back':'CB','center defender':'CB','center right defender':'CB','center left defender':'CB',
  'left-back':'LB','right-back':'RB','left back':'LB','right back':'RB',
  'central midfield':'CM','center midfielder':'CM','defensive midfield':'DM',
  'attacking midfield':'AM','attacking midfielder':'AM','left midfield':'LM','right midfield':'RM',
  'left midfielder':'LM','right midfielder':'RM','left winger':'LW','right winger':'RW',
  'centre-forward':'ST','goalkeeper':'GK','cdm':'DM','cam':'AM'
}))
export function recordedRoles(raw:string){
  const result:string[]=[]
  for(const part of raw.split(',')){
    const token=part.trim().toLowerCase()
    const role=labels.get(token)??(/^(gk|lb|cb|rb|cm|dm|am|lm|rm|lw|rw|st|lwb|rwb|cf)$/.test(token)?token.toUpperCase():undefined)
    if(!role){if(!result.length)return;continue}
    if(result.length&&(role==='GK')!==(result[0]==='GK'))continue
    if(!result.includes(role))result.push(role)
  }
  return result.length?result:undefined
}
function player(id:string,name:string,position:PlayerPosition,raw:string):ActivePlayer {
  const roles=recordedRoles(raw)
  return {id,name:name.trim(),position,...roles?{recordedRoles:roles}:{},rating:Math.round(63+variation(id)*19),isReal:true,source:'reconstructed'}
}
const unique=(rows:ActivePlayer[])=>{
  const ids=new Set<string>(),names=new Set<string>()
  return rows.filter(p=>{
    const key=p.name.normalize('NFKC').toLowerCase()
    if(!p.name||ids.has(p.id)||names.has(key))return false
    ids.add(p.id);names.add(key);return true
  })
}
function eligiblePlayers(roster:readonly ActivePlayer[],plan:TeamPlan,day:number,form:Form){
  return unique(roster.filter(p=>p.isReal&&!plan.omitted?.includes(p.id)&&
    !recover(form[p.id],day).ban&&recover(form[p.id],day).until<=day))
}
export function enoughRealPlayers(roster:readonly ActivePlayer[],plan:TeamPlan={},day=0,form:Form={},year=2026,naturalOnly=true,extended=false){
  const eligible=eligiblePlayers(roster,plan,day,form)
  if(naturalOnly){
    if(plan.grid)return validGrid(plan.grid)&&!!assignRoles(eligible,plan.grid.map(gridRole))
    const fixed=plan.formation??(plan.starters?.length?'4-4-2':undefined)
    if(fixed)return supportsFormation(eligible,fixed)
    return eraFormations(year).some(f=>supportsFormation(eligible,f))||
      (extended&&year>=2005&&eligible.some(p=>p.recordedRoles)&&fallbackShapes.some(f=>supportsFormation(eligible,f)))
  }
  return eligible.some(p=>p.position==='GK')&&eligible.filter(p=>p.position!=='GK').length>=10
}
// Keep every feasible preset cell, then augment the matching with nearby
// empty cells. Reassignments can free a versatile player for a scarce role.
// The regular selector ranks the XI once the layout is known.
export function resolveRealPlan(roster:readonly ActivePlayer[],plan:TeamPlan={},day=0,form:Form={},year=2026,naturalOnly=true,adaptive=false,extended=false):TeamPlan|undefined{
  if(enoughRealPlayers(roster,plan,day,form,year,naturalOnly,extended))return adaptive&&plan.grid&&!plan.formation?{...plan,formation:'4-4-2'}:plan
  if(!adaptive||plan.grid||plan.formation||plan.starters?.length)return
  const pool=eligiblePlayers(roster,plan,day,form)
  if(pool.length<11||!pool.some(p=>p.position==='GK'))return
  const distance=(a:number,b:number)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5))
  let best:TeamPlan|undefined,cost=Infinity
  for(const formation of eraFormations(year)){
    const grid=[...roleGrids[formation]]
    const owner=new Map<string,number>()
    function fit(cell:number,seen=new Set<string>()):boolean{
      for(const p of pool){
        if(seen.has(p.id)||!fitsRole(p,gridRole(cell)))continue
        seen.add(p.id)
        const prior=owner.get(p.id)
        if(prior===undefined||fit(prior,seen)){
          owner.set(p.id,cell)
          return true
        }
      }
      return false
    }
    const missing=grid.filter(cell=>!fit(cell))
    let score=100*missing.length
    if(score>=cost)continue
    for(const cell of missing){
      const free=Array.from({length:30},(_,i)=>i).filter(i=>!grid.includes(i))
      free.sort((a,b)=>distance(cell,a)-distance(cell,b))
      const next=free.find(i=>fit(i))
      if(next===undefined)return // All remaining cells fail to augment the matching.
      score+=distance(cell,next)
      grid[grid.indexOf(cell)]=next
    }
    if(score<cost){best={...plan,formation,grid};cost=score}
  }
  return best
}

export function realRoster(squad?:Squad,evidence?:Evidence):ActivePlayer[]{
  const sources=new Map<string,Map<string,{p:ActivePlayer;date:string}>>()
  for(const r of evidence?.evidence??[]){
    const id=r.sourcePlayerId??r.providerId
    const pos=recordedPosition(r.position)
    if(!id||!pos||!r.player.trim()||r.lastSeen>=evidence!.asOf||r.laterMove||
       (r.affiliationStatus&&!['historical_observation','named_on_match_sheet','corroborated_dated_club'].includes(r.affiliationStatus)))continue
    // Match-scoped labels without durable source IDs are not player identities.
    if(r.source==='Transfermarkt'&&!/^\d+$/.test(id))continue
    const key=r.source==='Transfermarkt'?'tm/'+id:'observed/'+r.source+'/'+id
    const rows=sources.get(r.source)??new Map()
    const previous=rows.get(key)
    if(!previous||r.lastSeen>previous.date)rows.set(key,{p:player(key,r.player,pos,r.position!),date:r.lastSeen})
    sources.set(r.source,rows)
  }
  const options=[...sources].sort(([a],[b])=>a.localeCompare(b)).map(([,rows])=>unique([...rows.values()].map(r=>r.p)))
  const fc=squad?.gameDatabase
  if(fc&&fc.date<squad!.start)options.push(unique(fc.players.flatMap(p=>{
    const pos=recordedPosition(p.positions)
    return pos&&/^\d+$/.test(p.id)?[player('fc/'+p.id,p.player,pos,p.positions)]:[]
  })))
  // Do not merge different providers by names or invent positions. Prefer a
  // complete, positional squad and then the widest available single source.
  return options.sort((a,b)=>Number(enoughRealPlayers(b))-Number(enoughRealPlayers(a))||b.length-a.length)[0]??[]
}

// The index builder supplies dated starter evidence only after the original
// single-provider selection. History can never add a player or change a unit.
export type StartEvidence={id:string;date:string;game:string;club?:string;label:string}
export function recoverRoles(roster:ActivePlayer[],start:string,history:readonly StartEvidence[]){
  const used:StartEvidence[]=[]
  if(enoughRealPlayers(roster,{},0,{},2026,true,true))return {roster,used}
  const players=roster.map(p=>({...p}))
  const byId=new Map(players.map(p=>[p.id,p]))
  // Add the most recent evidence first. Stop as soon as a complete XI exists.
  for(const row of [...history].sort((a,b)=>b.date.localeCompare(a.date)||b.game.localeCompare(a.game))){
    if(row.date>=start||!/^tm\/\d+$/.test(row.id))continue
    const player=byId.get(row.id)
    const role=recordedRoles(row.label)?.[0]
    if(!player?.isReal||!player.recordedRoles||player.position==='GK'||!role||role==='GK'||player.recordedRoles.includes(role))continue
    player.recordedRoles=[...player.recordedRoles,role]
    used.push(row)
    if(enoughRealPlayers(players,{},0,{},2026,true,true))return {roster:players,used}
  }
  return {roster,used:[]}
}
