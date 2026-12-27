import annex from './uefa-access-annex.json'
import regulationReview from './qualification-local-rules.json'
import reviewV3 from './qualification-local-rules-v3.json'
import opening2025 from './qualification-opening-2025.json'
import type {Calendar} from './calendar'
import {rolling,type SeasonScores} from './coefficients'
import type {Options} from './types'

export type AccessPlan = {slots:string[];cup:string;league:string[]}
export type Nomination = {id:string;slot:string;route:'league'|'cup'|'league-cup'|'playoff';rank:number}
export type CupOutcome = {winner:string} | {passDown:true} | {pending:true}
export type SportingInput = {
  host:string;plan:AccessPlan;ranked:readonly string[];eligible:(id:string)=>boolean
  cup:CupOutcome;lastRoute?:CupOutcome;lastRouteKind?:'league-cup'|'playoff'
  cupOnly?:boolean
}
export type SportingResult = {awards:Nomination[];unresolved:string[]}

/** Original 2024–27 UEFA rank bands. Association rank is never compressed
 * when an association is suspended or has no domestic championship. */
export function annexAllocation(rank:number):AccessPlan {
  if(!Number.isInteger(rank)||rank<1||rank>55)throw new Error('Invalid UEFA access rank '+rank)
  const slots=[rank<=10?'cl.direct':rank<=14?'cl.PC':rank<=22?'cl.Q2C':'cl.Q1']
  if(rank<=15)slots.push(rank<=6?'cl.direct':rank<=9?'cl.Q3L':'cl.Q2L')
  if(rank<=6)slots.push(rank<=5?'cl.direct':'cl.Q3L')
  if(rank<=5)slots.push(rank<=4?'cl.direct':'cl.Q3L')
  const cup=rank<=7?'el.direct':rank<=12?'el.P':rank<=15?'el.Q3M':rank<=33?'el.Q1':rank<=38?'co.Q2M':'co.Q1'
  const league=rank<=5?['el.direct','co.PM']:rank<=12?['el.Q2','co.Q2M']:
    rank<=29?['co.Q2M','co.Q2M']:rank<=33?['co.Q2M','co.Q1']:rank<=50?['co.Q1','co.Q1']:['co.Q1']
  return {slots,cup,league}
}
export const annexRows=(year:2025|2026)=>annex.editions[String(year) as '2025'|'2026'].rows
export const localEvidence=(host:string)=>(annex.localEvidence as Record<string,string>)[host]??'unresolved'
/** A dated sporting selector is not a certification of a club's admission.
 * The review policy assumes ordinary continuation in simulated future seasons
 * unless the source has an explicit end (e.g. Serbian reform). Legacy saves
 * retain the original evidence gate. */
export const localRegulationReview=regulationReview.rows
export const localRegulationReviewV3=reviewV3.rows
export function openingDomesticResult(cal:Calendar,host:string,entryYear:number){
  if(cal.input.options.qualificationPolicy!=='annex-v3'||cal.input.start!==opening2025.cutoff||entryYear!==2026)return undefined
  const row=(opening2025.associations as Record<string,{ranked:string[];cupWinner?:string;transitionCupWinner?:string;source:string}>)[host]
  if(!row||row.ranked.some(id=>cal.clubs[id]?.association!==host))return undefined
  return row
}
export function localSelectorApproved(host:string,entryYear:number,options:Options){
  if(localEvidence(host)==='explicit')return true
  if(options.qualificationPolicy==='annex-v3'){
    const additional=localRegulationReviewV3.find(r=>r.host===host)
    if(additional&&entryYear>=additional.fromEntryYear)return true
  }else if(options.qualificationPolicy!=='annex-v2')return false
  const row=localRegulationReview.find(r=>r.host===host)
  return !!row&&(row.grade==='rule'||row.grade==='official-explanation')&&
    row.fromEntryYear!==null&&entryYear>=row.fromEntryYear&&(!row.throughEntryYear||entryYear<=row.throughEntryYear)
}

/** Conservative dependency gate; a no-playoff ruling is an explicit R3
 * lastRoute passDown, never inferred from missing matches. */
export function contestedDomesticRoute(host:string,sourceYear:number,ranked:readonly string[],cupWinner?:string,quota?:number,seasonAware=false){
  if(host==='SVK')return !cupWinner||ranked.slice(0,3).includes(cupWinner)
  if(host==='GIB'&&seasonAware&&sourceYear<2026)return false
  if(host==='GIB')return quota!==3||!cupWinner||ranked.slice(0,2).includes(cupWinner)
  return ['AUT','DEN','NED','BUL','ROU','WAL','NIR'].includes(host)||
    host==='BEL'&&sourceYear===2025||host==='SRB'&&sourceYear>=2027
}

export function annexOrder(history:SeasonScores[],year:number) {
  if(year===2025||year===2026)return annexRows(year).map(r=>r.host)
  const order=annexRows(2026).map(r=>r.host)
  const end=year-2
  const seasons=[...new Map(history.map(s=>[s.year,s])).values()].filter(s=>s.year<=end&&s.year>end-5).sort((a,b)=>b.year-a.year)
  if(seasons.length!==5)return order
  const totals=rolling(seasons,end,{}).associations
  return order.sort((a,b)=>{
    for(const points of [totals,...seasons.map(s=>s.associations)]) {
      const diff=(points[b]??0)-(points[a]??0)
      if(diff)return diff
    }
    return 0
  })
}
export function qualifiedAssociation(host:string,year:number,options:Options) {
  return host!=='RUS'||(!!options.russiaAccess&&year>=2027)
}
export function annexPlan(host:string,order:string[],year:number,options:Options):AccessPlan|undefined {
  if(!qualifiedAssociation(host,year,options))return undefined
  if(host==='LIE')return {slots:[],cup:'co.Q1',league:[]}
  const rank=order.indexOf(host)+1
  return rank>0?annexAllocation(rank):undefined
}

/** R3 provides final league merit and explicit outcomes (or a pending token).
 * A missing cup winner is not a pass-down decision. An eligible lower-tier
 * winner does not have to occur in the league ranking. The returned slot
 * never promises UEFA admission or a later rebalanced entry round. */
export function resolveSporting(input:SportingInput):SportingResult {
  const {plan,ranked,eligible}=input
  const awards:Nomination[]=[],unresolved:string[]=[]
  const taken=new Set<string>()
  const order=[...new Set(ranked)].filter(eligible)
  const award=(slot:string,id:string|undefined,route:Nomination['route'])=>{
    if(!id||taken.has(id)||!eligible(id))return false
    taken.add(id);awards.push({id,slot,route,rank:order.indexOf(id)});return true
  }
  const next=(slot:string)=>{if(!award(slot,order.find(id=>!taken.has(id)),'league'))unresolved.push(slot)}
  const cup=(slot:string,result:CupOutcome,route:Nomination['route'])=>{
    if('pending' in result){unresolved.push(slot);return}
    if('winner' in result){
      if(!eligible(result.winner)){unresolved.push(slot);return}
      if(award(slot,result.winner,route))return
    }
    if(input.cupOnly){unresolved.push(slot);return}
    next(slot)
  }
  if(!input.cupOnly)for(const slot of plan.slots)next(slot)
  cup(plan.cup,input.cup,'cup')
  // Unknown cup allocation can change all subsequent league representatives.
  if(unresolved.length)return {awards,unresolved:[...unresolved,...plan.league]}
  if(!input.cupOnly)for(const [i,slot] of plan.league.entries()){
    if(i===plan.league.length-1&&input.lastRoute)cup(slot,input.lastRoute,input.lastRouteKind??'playoff')
    else next(slot)
  }
  return {awards,unresolved}
}

export function minimumLeagueCompetition(plan:AccessPlan,worstRank:number,contestedLast:boolean) {
  const slots=[...plan.slots,...plan.league]
  if(contestedLast&&slots.at(-1)?.startsWith('co.'))slots.pop()
  return Number.isInteger(worstRank)&&worstRank>0?slots[worstRank-1]:undefined
}

export type GlobalAward = {id:string;host:string;slot:string;rank:number;cup?:boolean;route?:string}
export type HolderCode='UEFA.cl'|'UEFA.el'|'UEFA.co'

/** Titleholder slots are global, not domestic cup pass-downs. The caller
 * supplies the settled prior champion and the fixed sporting coefficient
 * ranking (ordinal is acceptable). Unavailable candidates block access. */
export function assignTitleholder<T extends GlobalAward>(awards:T[],holder:T,code:HolderCode,scores:Record<string,number>) {
  const europa=code==='UEFA.co',direct=europa?'el.direct':'cl.direct'
  const existing=awards.find(a=>a.id===holder.id)
  if(existing&&(existing.slot===direct||europa&&existing.slot.startsWith('cl.'))){
    const candidates=awards.filter(a=>{
      if(a.slot===direct||!a.slot.startsWith(direct.slice(0,3)))return false
      if(code==='UEFA.cl')return ['cl.PC','cl.Q2C','cl.Q1'].includes(a.slot)&&a.rank===0
      if(europa&&a.cup)return true
      return !awards.some(b=>b.host===a.host&&b.rank<a.rank&&b.slot.startsWith(direct.slice(0,3))&&b.slot!==direct)
    }).sort((a,b)=>(scores[b.id]??0)-(scores[a.id]??0))
    if(!candidates.length)return false
    candidates[0].slot=direct
  }else{
    if(existing)awards.splice(awards.indexOf(existing),1)
    awards.push({...holder,slot:direct})
  }
  return true
}

const priority=['cl.direct','cl.Q3L','cl.PC','cl.Q2L','cl.Q2C','cl.Q1','el.direct','el.P','el.Q3M','el.Q2','el.Q1','co.PM','co.Q2M','co.Q1']
/** Resolve an EPS by replaying the affected league-origin chain only.
 * A protected cup/playoff winner remains in its own entitlement unless
 * it is the actual EPS recipient. No extra duplicate lower-tier award. */
export function assignPerformanceSpot<T extends GlobalAward>(awards:T[],host:string,ranked:readonly string[],newAward:(id:string,slot:string,rank:number)=>T) {
  const winner=ranked.find(id=>!awards.some(a=>a.id===id&&a.slot==='cl.direct'))
  if(!winner)return false
  const previous=awards.find(a=>a.id===winner)
  // A titleholder vacancy is global, never a domestic EPS cascade.
  if(previous?.route==='titleholder')return false
  const affected=previous?awards.filter(a=>a.host===host&&a.slot!=='cl.direct'&&(a===previous||
    (!a.cup&&(!a.route||a.route==='league')&&priority.indexOf(a.slot)>=priority.indexOf(previous.slot)))):[]
  affected.sort((a,b)=>priority.indexOf(a.slot)-priority.indexOf(b.slot)||a.rank-b.rank)
  const unaffected=new Set(awards.filter(a=>!affected.includes(a)).map(a=>a.id))
  const options=ranked.filter(id=>id!==winner&&!unaffected.has(id))
  if(options.length<affected.length)return false
  for(const [i,a] of affected.entries())Object.assign(a,newAward(options[i],a.slot,ranked.indexOf(options[i])))
  awards.push(newAward(winner,'cl.direct',ranked.indexOf(winner)))
  return true
}
