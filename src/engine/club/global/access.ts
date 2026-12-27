import {check,randomFor,strength} from '../match'
import type {Club} from '../types'
import type {Confederation} from './qualification'

/**
 * Future qualification contract. An access plan cites an edition's official
 * rules (or an explicitly pinned scenario) and supplies complete eligible
 * pools for every required route. A pool can describe a league, cup,
 * regional tournament or already decided qualifying round; it does not
 * describe scheduled matches. The importer MUST NOT populate missing pools
 * with famous clubs, incomplete rosters, or inferred league/cup membership.
 */
export type EligiblePool={
  id:string;kind:'league'|'cup'|'regional'|'licensed'|'continental';association?:string;
  members:string[];expected:number;source:string;complete:true;
  // If sourced or decided by an upstream played competition, preserve order.
  settledOrder?:string[]
}
export type AccessSlot={
  stage:string;group?:string;pool:string;rank:number;source:string;
  // Rule-defined pass-down only; false means the slot remains unresolved.
  passDown:boolean
}
export type FutureAccessPlan={
  confederation:Confederation;year:number;ruleSource:string;
  policy:'verified'|'explicit-frozen-scenario';expected:number;
  pools:EligiblePool[];slots:AccessSlot[]
}
export function futureAccess(plan:FutureAccessPlan,clubs:Record<string,Club>,affiliation:Record<string,Confederation>,seed:number,eligible:(id:string)=>boolean=()=>true){
  check(plan.ruleSource&&['verified','explicit-frozen-scenario'].includes(plan.policy)&&plan.expected===plan.slots.length,'Incomplete future access rule')
  check(new Set(plan.pools.map(p=>p.id)).size===plan.pools.length,'Duplicate qualifying pool')
  const orders=new Map<string,string[]>()
  for(const pool of plan.pools){
    check(pool.complete===true&&pool.source&&pool.expected===pool.members.length&&pool.members.length>0&&
      new Set(pool.members).size===pool.members.length&&pool.members.every(id=>clubs[id]&&
        (!pool.association||clubs[id].association===pool.association)&&
        (affiliation[id]===plan.confederation||plan.confederation==='OFC'&&pool.kind==='licensed'&&clubs[id].association==='AUS')),'Incomplete/ineligible sporting pool '+pool.id)
    // A licensed roster is not a domestic cup. Preserve all licensed
    // participants; no random reshuffle can imply a new licence.
    if(pool.settledOrder)check(pool.settledOrder.length===pool.members.length&&
      new Set(pool.settledOrder).size===pool.members.length&&pool.settledOrder.every(id=>pool.members.includes(id)),'Invalid settled sporting order')
    const order=pool.settledOrder??pool.members.map(id=>{
      const u=Math.max(1e-9,randomFor(seed,`global-v1/access/${plan.confederation}/${plan.year}/${pool.id}/${id}`)())
      return {id,value:strength(clubs[id])/220-Math.log(-Math.log(u))}
    }).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id)).map(x=>x.id)
    orders.set(pool.id,order)
  }
  const used=new Set<string>(),entries:{club:string;stage:string;group?:string;source:string}[]=[]
  const pending:AccessSlot[]=[]
  for(const slot of plan.slots){
    const order=orders.get(slot.pool)
    check(slot.source&&order&&Number.isSafeInteger(slot.rank)&&slot.rank>0,'Invalid sporting slot')
    const id=slot.passDown?order.slice(slot.rank-1).find(id=>eligible(id)&&!used.has(id)):order[slot.rank-1]
    if(!id||!eligible(id)||used.has(id)){pending.push(slot);continue}
    used.add(id)
    entries.push({club:id,stage:slot.stage,group:slot.group,source:slot.source+';'+plan.pools.find(p=>p.id===slot.pool)!.source+';'+plan.ruleSource})
  }
  return {entries,pending,complete:pending.length===0&&entries.length===plan.expected,
    summaries:Object.fromEntries(orders),policy:plan.policy}
}
