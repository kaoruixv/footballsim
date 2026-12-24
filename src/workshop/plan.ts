import {fixtureDate,roundLoads} from './calendar'
import {day} from '../engine/workshop/calendar'
import {check,shuffle} from '../engine/workshop/match'
import {assertShape,decode,distinct,knockout,limits,type Template,type Stage,type Path} from './schema'

export type Team = {id:string; name:string; association:string; elo:number}
export type Pool = Record<string,Team>
export type Step = {stage:Stage; size:number; sizes:number[]; start:string; end:string; matches:number; maximum:number; draw?:string[][]}
export const opening=(n:number)=>2**Math.ceil(Math.log2(n)-1)
export const pools=(s:Stage,n:number)=>s.kind==='groups'?s.groups:s.kind==='playoff'?Math.ceil(n/2):knockout(s)?opening(n):1
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function draw(t:Template,s:Stage,ids:string[],teams:Pool){
  const entries=new Map(t.teams.map((e,i)=>[e.id,{...e,i}]))
  const priorities=new Map(s.positions?.map((id,i)=>[id,i]))
  const position=(id:string)=>priorities.get(id)??limits.teams+entries.get(id)!.i
  const barred=new Set((s.avoid??[]).flatMap(([a,b])=>[a+'/'+b,b+'/'+a]))
  const region=(id:string)=>entries.get(id)!.region.trim().toLowerCase()||teams[id].association.toLowerCase()
  const pot=(id:string)=>entries.get(id)!.pot
  const count=pools(s,ids.length)
  const groups=range(count).map(()=>[] as string[])
  const capacity=groups.map((_,i)=>Math.floor(ids.length/count)+Number(i<ids.length%count))
  const order=s.draw==='qualified'?ids.slice():shuffle(ids,t.seed,s.id+'/draw')
  if(s.draw==='seeded')order.sort((a,b)=>teams[b].elo-teams[a].elo)
  if(s.draw==='manual'||s.draw==='ranked')order.sort((a,b)=>position(a)-position(b))
  if(s.draw==='regional')order.sort((a,b)=>region(a)<region(b)?-1:region(a)>region(b)?1:0)
  if(s.draw==='pots'){
    order.sort((a,b)=>pot(a)-pot(b))
    for(const p of new Set(order.map(pot)))check(order.filter(id=>pot(id)===p).length<=count,
      s.name+': pot '+p+' has more teams than available groups or ties ('+count+').')
  }
  if(s.separate)for(const r of new Set(ids.map(region)))check(ids.filter(id=>region(id)===r).length<=count,
    s.name+': too many teams from '+r+' for '+count+' groups or ties.')
  const slots=range(ids.length).map(i=>i%count)
  if(s.draw==='regional'||(s.draw==='manual'&&knockout(s)))slots.sort((a,b)=>a-b)
  // In a seeded bracket the first seeds receive the byes. Keep the best
  // remaining seeds apart and reverse the unseeded half.
  if(knockout(s)&&(s.draw==='seeded'||s.draw==='ranked'||s.draw==='qualified')){
    const pairs=ids.length-count
    slots.splice(0,slots.length,...range(count-pairs).map(i=>i+pairs),...range(pairs),...range(pairs).reverse())
  }
  let budget=40000
  function place(i:number):boolean {
    if(i===order.length)return true
    check(--budget>0,s.name+': draw search limit reached. Relax a restriction or use manual order.')
    const id=order[i]
    for(let j=0;j<(s.draw==='manual'?1:count);j++){
      const k=(slots[i]+j)%count,group=groups[k]
      if(group.length>=capacity[k] || group.some(b=>barred.has(id+'/'+b)||s.separate&&region(id)===region(b)||s.draw==='pots'&&pot(id)===pot(b)))continue
      group.push(id)
      if(place(i+1))return true
      group.pop()
    }
    return false
  }
  check(place(0),s.name+': impossible draw. Change protected pairs, pots, regions or manual order.')
  return groups
}

// Slots name a unique place in a source's cross-group ranking. Using the
// same ordering for every outgoing edge makes overlaps detectable before play.
export function slots(p:Path,sizes:number[]){
  if(p.group!==undefined){
    check(sizes.length>1&&p.group<=sizes.length,'Choose an existing source group.')
    check(p.through>=p.rank && p.through<=sizes[p.group-1],'Rank range exceeds group '+p.group+'.')
    const count=p.through-p.rank+1
    check(p.skip<count&&p.take+p.skip<=count,'Too few qualifiers in group '+p.group+'.')
    return range(p.take||count-p.skip).map(i=>(p.rank+p.skip+i)+'/g'+p.group)
  }
  const all:string[]=[]
  check(p.through>=p.rank && p.through<=Math.max(...sizes),'Rank range is outside the source standings.')
  for(let rank=p.rank;rank<=p.through;rank++){
    sizes.filter(n=>n>=rank).forEach((_,i)=>all.push(rank+'/'+i))
  }
  check(p.skip<all.length && p.take+p.skip<=all.length,'Too few qualifiers for this wildcard selection ('+all.length+' available).')
  return all.slice(p.skip,p.take?p.skip+p.take:undefined)
}
export function anniversary(start:string,years:number){
  const date=String(Number(start.slice(0,4))+years)+start.slice(4)
  return day(date)===date?date:date.slice(0,8)+'28'
}
export function plan(t:Template,teams:Pool):Step[] {
  assertShape(t)
  check(new TextEncoder().encode(JSON.stringify(t)).length<=limits.bytes,'Reduce the template to 64 KiB before exporting.')
  const pending=new Map(t.stages.map(s=>[s.id,s]))
  const done=new Map<string,Step>(),used=new Set<string>()
  const out:Step[]=[]
  for(const e of t.teams){
    check(Object.hasOwn(teams,e.id)&&Number.isFinite(teams[e.id].elo),'Team '+e.id+' is unavailable. Open its source timeline or replace it.')
    check(pending.has(e.entry),'Choose a valid entry stage for '+teams[e.id].name+'.')
  }
  for(const s of t.stages)for(const p of s.paths)check(pending.has(p.from),s.name+': missing source stage.')
  const sorted:Stage[]=[]
  while(pending.size){
    const next=[...pending.values()].find(s=>s.paths.every(p=>!pending.has(p.from)))
    check(next,'Circular qualification dependency. Remove a path back to an earlier stage.')
    sorted.push(next)
    pending.delete(next.id)
  }
  const booked=new Map<string,string>()
  const ready=new Map<string,string>()
  const rankSources=new Map<string,boolean>()
  let earliest=t.start,total=0
  for(const s of sorted){
    const direct=t.teams.filter(e=>e.entry===s.id).map(e=>e.id)
    let n=direct.length,after=t.start
    for(const p of s.paths){
      const source=done.get(p.from)!
      if(ready.get(p.from)!>after)after=ready.get(p.from)!
      const selected=slots(p,source.sizes)
      for(const place of selected){
        const rankKey=p.from+'/'+place.split('/')[0]
        const specific=p.group!==undefined
        check(!rankSources.has(rankKey)||rankSources.get(rankKey)===specific,
          source.stage.name+': a group-specific place could also qualify by cross-group rank. Use one method per rank.')
        rankSources.set(rankKey,specific)
        const id=p.from+'/'+place
        check(!used.has(id),source.stage.name+': the same finishing place qualifies twice. Adjust ranks or skip.')
        used.add(id)
      }
      n+=selected.length
    }
    const require=(ok:boolean,msg:string)=>check(ok,s.name+': '+msg)
    require(n>=2&&n<=limits.teams,'needs 2–128 teams, currently '+n+'.')
    const ko=knockout(s),count=pools(s,n)
    if(s.kind==='groups')require(n>=count*2,'each group needs at least two teams.')
    if(s.kind==='phase')require(s.games<n && n*s.games%2===0 && s.legs===1 && s.draw==='random',
      'games must be below the field size. An odd field needs an even number of games. Use one leg and a random draw.')
    require(!s.avoid?.length||count>1,'protected pairs require multiple groups or opening ties.')
    require(!s.third||s.kind==='cup'&&n>=4,'third place needs a knockout with at least four teams.')
    require(!s.replay||ko&&s.legs===1,'replays need single-leg ties.')
    require(!s.awayGoals||ko&&s.legs===2,'away goals need two legs.')
    require(count>1||(!s.separate&&s.draw!=='pots'),'use multiple groups or opening ties for protected draws.')
    require(s.carry==='reset'||s.kind==='league'&&!direct.length&&s.paths.length===1&&done.get(s.paths[0].from)!.stage.kind==='league',
      'carry points from one round robin into another, without direct entrants.')
    if(s.paths.length && (s.separate||s.draw==='pots')){
      const possible=new Set<string>(direct)
      const visited=new Set<string>()
      function collect(id:string){
        if(visited.has(id))return
        visited.add(id)
        for(const e of t.teams)if(e.entry===id)possible.add(e.id)
        done.get(id)!.stage.paths.forEach(p=>collect(p.from))
      }
      s.paths.forEach(p=>collect(p.from))
      const capacity=(label:(e:Template['teams'][number])=>string|number)=>{
        const counts=new Map<string|number,number>()
        for(const e of t.teams)if(possible.has(e.id)){
          const k=label(e)
          counts.set(k,Math.min(count,(counts.get(k)??0)+1))
        }
        return [...counts.values()].reduce((a,b)=>a+b,0)
      }
      if(s.separate)require(capacity(e=>(e.region.trim()||teams[e.id].association).toLowerCase())>=n,'not enough regions among possible qualifiers.')
      if(s.draw==='pots')require(capacity(e=>e.pot)>=n,'not enough pots among possible qualifiers.')
    }
    const sizes=ko?[n]:range(count).map(i=>Math.floor(n/count)+Number(i<n%count))
    const matches=ko?((s.kind==='cup'?n-1:Math.floor(n/2))+Number(s.third))*s.legs:s.kind==='phase'?n*s.games/2:
      sizes.reduce((v,k)=>v+k*(k-1)/2*s.legs,0)
    const maximum=matches*(s.replay?2:1)
    total+=maximum
    require(total<=limits.fixtures,'reduce the schedule to at most '+limits.fixtures+' fixtures including possible replays.')
    const loads=roundLoads(s,sizes)
    const start=s.offset<0?earliest:day(t.start,s.offset)
    require(start>=after,'schedule conflict. Start on or after '+after+' to allow qualification, or use automatic dates.')
    const venueCount=t.venues.length
    const needed=venueCount?Math.ceil(Math.max(...loads)/venueCount):1
    require(needed<=t.interval,'venue conflict. Add grounds or allow at least '+needed+' days per round.')
    if(venueCount)loads.forEach((load,round)=>{
      for(let slot=0;slot<load;slot++){
        const date=fixtureDate(start,round,t.interval,slot,venueCount)
        const venue=t.venues[slot%venueCount]
        const key=date+'/'+venue
        require(!booked.has(key),'venue conflict at '+venue+' on '+date+' with '+booked.get(key)+'.')
        booked.set(key,s.name)
      }
    })
    const end=fixtureDate(start,loads.length-1,t.interval,loads.at(-1)!-1,venueCount)
    const next=day(start,loads.length*t.interval)
    ready.set(s.id,next)
    if(next>earliest)earliest=next
    const step={stage:s,size:n,sizes,start,end,matches,maximum,draw:!s.paths.length?draw(t,s,direct,teams):undefined}
    out.push(step)
    done.set(s.id,step)
  }
  if(t.frequency)check(earliest<=anniversary(t.start,t.frequency),'Schedule overlaps the next edition. Increase frequency in years or reduce the match interval.')
  const moving=new Map<string,number>()
  for(const swap of t.swaps){
    check(t.frequency && swap.upper!==swap.lower,'Promotion requires recurring editions and two different divisions.')
    for(const id of [swap.upper,swap.lower]){
      const step=done.get(id)
      check(step?.stage.kind==='league'&&!step.stage.paths.length,'Division movement needs two directly entered round robins.')
      const n=(moving.get(id)??0)+swap.count
      check(n<step.size,'Too many teams moving in '+step.stage.name+'.')
      moving.set(id,n)
    }
  }
  distinct(t.swaps.map(m=>m.upper),'upper division link')
  distinct(t.swaps.map(m=>m.lower),'lower division link')
  for(const m of t.swaps){
    let next:typeof m|undefined=m
    for(let i=0;next;i++){
      check(i<t.swaps.length,'Circular promotion links.')
      next=t.swaps.find(x=>x.upper===next!.lower)
    }
  }
  return out
}
export function importTemplate(raw:string,teams:Pool){
  const t=decode(raw)
  plan(t,teams)
  return t
}
