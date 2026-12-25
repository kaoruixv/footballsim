import {reserveRulesEnabled,reserveTeam,reserveTierAllowed} from '../engine/club/reserveRules'
import {rolling, type SeasonScores} from '../engine/club/coefficients'
import {startingHistory} from '../engine/club/uefaHistory'
import {allocation, associationOrder} from '../engine/club/pathways'
import {leagueRulesFor, defaultDomesticVersion, type State} from '../engine/club'
import {qualifiedClubs} from '../engine/club/domesticSeason'
import {standings} from '../engine/club/formats'
import {allocations} from '../engine/club/access'
import type {Edition, Pack, Club} from './contract'

export const seasonYear=(season:string)=>Number(season.slice(0,4))
export const seasonLabel=(season:string)=>season.replace('-', '/')
export const competitionLabel=(code:string)=>code==='UEFA.cl' || code.startsWith('cl.')?'UCL':code==='UEFA.el'||code.startsWith('el.')?'UEL':code==='UEFA.co'||code.startsWith('co.')?'UECL':code

export function coefficientView(packs:Pack[],state?:State) {
  const start=state?.start??packs[0]?.start
  const history:SeasonScores[]=[...(state?state.options.coefficientHistory??[]:start?startingHistory(start):[]),
    ...state?.editions.flatMap(e=>e.coefficients??[])??[]]
  const displayHistory=history.length?history:start?startingHistory(start):[]
  const end=displayHistory.length?Math.max(...displayHistory.map(s=>s.year)):undefined
  const clubs:Record<string,Club>={}
  for(const p of packs)Object.assign(clubs,p.clubs)
  for(const e of state?.editions??[])Object.assign(clubs,e.clubs)
  const scores=end===undefined?{scores:{},associations:{}}:rolling(displayHistory,end,clubs)
  return {history,displayHistory,end,archiveOnly:!history.length&&!!displayHistory.length,...scores}
}
export function accessView(history:SeasonScores[],entryYear:number,state?:State) {
  const modern=!state||!!state.options.uefaPolicy||!!state.options.domesticPolicy||(state.options.domesticVersion??0)>=2
  const fullFrom=!state||state.options.uefaPolicy||state.start==='2026-07-01'?0:2026
  const order=associationOrder(history,entryYear,fullFrom)
  const referenceComplete=new Set(history.filter(s=>s.year>=fullFrom&&s.year<=entryYear-2&&s.year>entryYear-7).map(s=>s.year)).size===5
  const totals=rolling(history,entryYear-2,{}).associations
  return [...order,'LIE'].map((host,i)=>{
    const plan=modern?allocation(i+1):allocations[host]
    const slots=host==='LIE'?['co.Q2M']:plan?('slots' in plan?[...plan.slots,plan.cup,...plan.league]:[...plan.champions,plan.cup,...plan.league]):[]
    return {host,rank:host==='LIE'?undefined:i+1,coefficient:totals[host],slots,modern,referenceComplete}
  })
}

// Date-based reconstruction, not the order in which users press Simulate.
// In special period/knockout formats only the regular phase and authoritative
// current position are shown; a generic aggregate would misstate split ranks.
export function positionSnapshots(e:Edition,pack?:Pack,state?:State,onlyPrevious=false) {
  if(!e.table?.length||!pack||pack.tier===null)return []
  const year=seasonYear(e.season)
  const rule=state?leagueRulesFor(state.start,year,state.options)[e.competition]:undefined
  const ids=e.table.map(r=>r.club)
  const eligible=new Set(ids)
  const split=rule?.split
  const supportsSplit=!!split&&!!e.splits&&split.knockout===undefined
  const matches=e.fixtures.filter(f=>f.score&&f.counts&&!f.historicalUnknown&&f.date&&eligible.has(f.home)&&eligible.has(f.away))
  const regular=matches.filter(f=>!f.stage||f.stage==='league')
  const splitGames=supportsSplit?matches.filter(f=>/^split-\d+$/.test(f.stage??'')):[]
  const tracked=[...regular,...splitGames]
  const dates=[...new Set(tracked.map(f=>f.date!))].sort()
  const original=pack.season===e.season
  const adjustments:Record<string,number>={}
  if(original)for(const [id,r] of Object.entries(pack.standings??{}))if(eligible.has(id))adjustments[id]=r.adjustment
  if(original&&pack.deductions?.length){
    for(const id of Object.keys(adjustments))delete adjustments[id]
    for(const d of pack.deductions)if(eligible.has(d.club))adjustments[d.club]=(adjustments[d.club]??0)+d.delta
  }
  const ranking={...rule,...state?.options.rankings?.[e.competition],...state?.options.regulations?.[e.competition+'/'+e.season]?.ranking}
  const latest=matches.map(f=>f.date!).sort().at(-1)
  const snapshots:{date:string;positions:Record<string,number>}[]=[]
  if(onlyPrevious&&latest!==dates.at(-1))return []
  for(const date of onlyPrevious?dates.slice(-2,-1):dates){
    if(date===latest)continue
    const known=original&&pack.deductions?.length?Object.fromEntries(Object.keys(adjustments).map(id=>[id,pack.deductions!.filter(d=>d.club===id&&d.knownBy<=date).reduce((n,d)=>n+d.delta,0)])):adjustments
    const key=e.competition+'/'+e.season
    const before=regular.filter(f=>f.date!<=date)
    let rows=standings(ids,before,known,ranking,state?.seed??0,key)
    // Use actual split membership and the engine's carry rules. Never combine
    // different groups into an ordinary round-robin table.
    if(supportsSplit&&splitGames.some(f=>f.date!<=date)){
      let offset=0
      rows=e.splits!.flatMap((members,i)=>{
        const group=rows.filter(r=>members.includes(r.club))
        const policy=Array.isArray(split!.carry)?split!.carry[i]:split!.carry
        const local={...ranking}
        const prior=policy==='reset'?[]:before.filter(g=>members.includes(g.home)&&members.includes(g.away))
        const carry=policy==='reset'?[]:group.map(r=>({...r}))
        if(split!.chanceLiga){
          local.order=['coefficient','headPoints','headGd','headGoals','gd','gf','discipline']
          local.coefficient=Object.fromEntries(group.map(r=>[r.club,r.points]))
          local.priorHeadOnly=true
        }
        if(split!.regularRank){
          local.order=['coefficient'];local.coefficient=Object.fromEntries(group.map(r=>[r.club,-r.rank]))
        }
        if(policy==='meetings-half'){
          const mutual=standings(members,prior,{},ranking,state?.seed??0,key)
          for(const r of carry)r.points=mutual.find(x=>x.club===r.club)!.points
        }
        if(policy==='half'||policy==='floor'||policy==='meetings-half'){
          local.order=['rounding',...(local.order??['gd','gf'])]
          local.rounding={}
          for(const r of carry){
            const half=r.points/2
            r.points=policy==='floor'?Math.floor(half):Math.ceil(half)
            local.rounding[r.club]=half-r.points
          }
        }
        const result=standings(members,splitGames.filter(f=>f.stage==='split-'+(i+1)&&f.date!<=date),{},local,state?.seed??0,key,carry,prior)
          .map(r=>({...r,rank:r.rank+offset}))
        offset+=members.length
        return result
      })
    }
    snapshots.push({date,positions:Object.fromEntries(rows.map(r=>[r.club,r.rank]))})
  }
  if(!onlyPrevious&&latest)snapshots.push({date:latest,positions:Object.fromEntries(e.table.map((r,i)=>[r.club,i+1]))})
  return snapshots
}

export type TableMark={label:string;title:string;kind:'ucl'|'uel'|'uecl'|'up'|'down'|'champion';provisional?:boolean}
const europeanMark=(entry:string,provisional=false):TableMark=>{
  const label=competitionLabel(entry)
  return {label,title:(provisional?'Provisional league route: ':'Qualified: ')+label,kind:label==='UCL'?'ucl':label==='UEL'?'uel':'uecl',provisional}
}
export function tableMarks(e:Edition,pack:Pack|undefined,packs:Pack[],history:SeasonScores[],state?:State) {
  const marks=new Map<string,TableMark[]>()
  const put=(id:string,m:TableMark)=>{
    const list=marks.get(id)??[]
    if(!list.some(x=>x.kind===m.kind)){list.push(m);marks.set(id,list)}
  }
  const year=seasonYear(e.season)
  const finalAccess=!!state?.editions.some(x=>x.competition.startsWith('UEFA.')&&seasonYear(x.season)===year+1&&x.entries)
  if(e.champion)put(e.champion,{label:'C',title:'Champion',kind:'champion'})
  for(const m of e.movements){
    if(m.kind==='qualification'){
      // Actual entry lists supersede domestic nominations, including cup and EPS adjustments.
      if(!finalAccess||pack?.tier!==1)put(m.club,europeanMark(m.target,!!state?.options.domesticPolicy&&!state.editions.some(x=>x.competition===m.target&&seasonYear(x.season)===year+1&&x.entries)))
    }else put(m.club,{label:m.kind==='promotion'?'P':'R',title:m.kind==='promotion'?'Promoted':'Relegated',kind:m.kind==='promotion'?'up':'down'})
  }
  if(!pack||pack.tier===null||!e.table?.length)return marks
  if(state&&(finalAccess||e.complete&&state.options.domesticPolicy)&&pack.tier===1){
    for(const q of qualifiedClubs(state,year+1))if(e.clubs[q.club])
      put(q.club,{...europeanMark(q.competition,q.stage==='domestic'),title:q.stage==='domestic'?'Domestic nomination, pending final UEFA access':'Confirmed UEFA entry'})
  }
  const hasEuropean=[...marks.values()].some(list=>list.some(m=>m.kind==='ucl'||m.kind==='uel'||m.kind==='uecl'))
  // A completed league may still be waiting for cups, UEFA access or the
  // lower division. Do not erase its provisional zones while those settle.
  if(pack.tier===1&&!hasEuropean&&!finalAccess){
    const host=e.competition.split('.')[0]
    const access=accessView(history,year+1,state).find(a=>a.host===host)
    if(access&&host!=='LIE'){
      // Cup slot is not a league slot. League routes may shift after cup,
      // titleholder and performance-spot settlements.
      const plan=access.modern?allocation(access.rank!):allocations[host]
      if(plan){
        const slots='slots' in plan?plan.slots:plan.champions
        const eligible=e.table.filter(r=>e.clubs[r.club]?.association===host&&(!state||!reserveRulesEnabled(state.options)||!reserveTeam(e.clubs[r.club],state.options))&&!state?.options.reserveParents?.[r.club]&&!state?.options.regulations?.['UEFA/'+(year+1)+'-'+String(year+2).slice(-2)]?.excluded?.includes(r.club))
        ;[...slots,...plan.league].forEach((slot,i)=>{if(eligible[i])put(eligible[i].club,europeanMark(slot,true))})
      }
    }
  }
  // For ordinary loaded promotion boundaries, show the provisional zones.
  // Complex regional/administrative exchanges are marked only on settlement.
  if(!e.movements.some(m=>m.kind==='relegation')||!e.movements.some(m=>m.kind==='promotion')){
    const rules=leagueRulesFor(state?.start??pack.start,year,state?.options??{domesticVersion:defaultDomesticVersion})
    const available=state?packs.map(p=>p.competition):Object.keys(rules)
    const feeders=available.filter(code=>rules[code]?.promotion?.to===e.competition)
    const simple=(r:typeof rules[string]['promotion'])=>r&&!r.combined&&!r.challenge&&!r.challenges&&!r.includeIncumbent&&!r.expansion&&!r.periods
    const route=rules[e.competition]?.promotion
    if(!e.movements.some(m=>m.kind==='promotion')&&simple(route)&&available.includes(route!.to)){
      e.table.filter(r=>!state||!reserveRulesEnabled(state.options)||reserveTierAllowed(e.clubs[r.club],route!.to,state.options)).slice(0,route!.automatic).forEach(r=>put(r.club,{label:'P',title:'Provisional automatic promotion position',kind:'up',provisional:true}))
    }
    if(!e.movements.some(m=>m.kind==='relegation')&&feeders.length===1&&simple(rules[feeders[0]]?.promotion)){
      const r=rules[feeders[0]].promotion!
      const count=r.automatic+Number(!!r.playoff)
      if(count>0)e.table.slice(-count).forEach(row=>put(row.club,{label:'R',title:'Provisional relegation position',kind:'down',provisional:true}))
    }
  }
  return marks
}
