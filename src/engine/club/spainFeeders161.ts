import {warning,type Calendar} from './calendar'
import {poolOrder,type RatingAt} from './pools'
import {promotable} from './eligibility'
import {reserveMinimumTier,reserveOwner,reserveTeam} from './reserveRules'
import {shuffle} from './match'
import {allocate} from './geography'
import type {Edition} from './types'
import {spanishFeederCodes,spanishFeederRegion,spanishDirectory,spanishOpeningRegions} from './spainFeederData161'
const upperCodes=Array.from({length:5},(_,i)=>'ESP.4.'+(i+1))

// Adjacent mainland football territories, not arbitrary substitutions for
// an absent home region. The national T4 divisions are annual geographical
// draws with moving borders; T5 group identity, by contrast, never changes.
// Islands remain in the opening allocation's actual T4 corridor.
const adjacent:Record<number,number[]>={
  1:[2,8],2:[1,3,8],3:[2,4,8],4:[3,8,15,16],5:[6,17],
  6:[5,13,17,18],7:[8,18],8:[1,2,3,4,7,14,15,16,17,18],
  9:[10,13,18],10:[9,14,18],11:[],12:[],13:[6,9,18],
  14:[8,10,18],15:[4,8,16,17],16:[4,8,15,17],17:[5,6,8,15,16,18],18:[6,7,8,9,10,13,14,17]
}
const points:Record<number,[number,number]>={
  1:[42.8,-8.0],2:[43.3,-5.8],3:[43.3,-4.0],4:[43.0,-2.6],5:[41.7,1.7],6:[39.6,-.5],7:[40.4,-3.7],8:[41.7,-4.7],
  9:[37.2,-3.8],10:[37.4,-5.5],11:[39.6,2.9],12:[28.3,-15.5],13:[38.0,-1.3],14:[39.0,-6.1],15:[42.7,-1.6],
  16:[42.4,-2.5],17:[41.5,-.9],18:[39.4,-3.2]
}
const distance=(a:number,b:number)=>Math.round(100*Math.hypot(points[a][0]-points[b][0],.8*(points[a][1]-points[b][1])))
function region(cal:Calendar,id:string){
  const explicit=cal.input.options.regions?.[id]
  const known=spanishFeederRegion(id)
  if(explicit&&spanishFeederCodes.includes(explicit)){
    const declared=Number(explicit.split('.').at(-1))
    return known===undefined||declared===known?declared:undefined
  }
  return known
}
function cmp(a:{row:NonNullable<Edition['table']>[number],e:Edition},b:typeof a){
  return b.row.points/b.row.played-a.row.points/a.row.played||b.row.gd-a.row.gd||b.row.gf-a.row.gf||
    (a.e.discipline?.[a.row.club]??0)-(b.e.discipline?.[b.row.club]??0)||a.row.club.localeCompare(b.row.club)
}
function assign(cal:Calendar,ids:string[],fields:Map<string,string[]>){
  const prior=new Map(upperCodes.flatMap((c,i)=>(fields.get(c)??[]).map(id=>[id,i] as const)))
  const layout=spanishOpeningRegions[cal.input.start]
  return allocate(ids,upperCodes.map(()=>18),(id,i)=>{
    const r=region(cal,id)
    if(!r)return Infinity
    const home=layout[i]
    const exact=home.includes(r)
    if(!exact&&([11,12].includes(r)||!home.some(n=>adjacent[r].includes(n))))return Infinity
    // Keep existing groups where practicable; use the original field's
    // geographic concentration to decide among actual adjacent corridors.
    const mean=home.reduce((total,n)=>total+distance(r,n),0)/home.length
    return Math.round(mean)+(exact?0:100)+(prior.has(id)&&prior.get(id)!==i?30:0)
  },()=>false,18)
}
function legalCandidate(cal:Calendar,e:Edition,id:string,fields:Map<string,string[]>){
  if(!cal.clubs[id]||cal.clubs[id].placeholder||region(cal,id)!==Number(e.competition.split('.').at(-1)))return false
  // Affiliate clearance must use the actual parent/chain's projected level.
  if(reserveTeam(cal.clubs[id],cal.input.options)&&!reserveOwner(cal,id))return false
  return upperCodes.some(code=>promotable(cal,e,id,code,fields))
}

// Actual RFEF boundary: 25 automatic drops, 2 two-leg retention losers;
// Tercera 18 regional winners + 18 group playoff winners in 9 national ties.
export function settleSpainFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  if(year<2026||!spanishFeederCodes.every(code=>cal.input.packs.some(p=>p.competition===code)))return
  const pools=spanishFeederCodes.map(c=>leagues.get(c)),upper=upperCodes.map(c=>leagues.get(c))
  if(pools.some(e=>!e?.complete||e.deferred||cal.input.settings[e.competition]!=='database-only')||
    upper.some(e=>!e?.table||e.deferred||cal.input.settings[e.competition]==='database-only'||
      e.table.length!==18||e.table.some(r=>r.played!==34)))return
  const lower=pools as Edition[],higher=upper as Edition[],e=higher[0]
  const hold=(why:string)=>{for(const g of higher)warning(g,'Spanish feeder exchange held: '+why)}
  if([...lower,...higher].some(g=>cal.regulation(g.competition,g.season)?.forceDown?.length))return hold('administrative relegation needs a confirmed allocation.')
  // No upper-pyramid participant may be accidentally selected from a directory.
  const occupied=new Set([...fields].filter(([code])=>/^ESP\.[1-4](?:\.|$)/.test(code)).flatMap(([,ids])=>ids))
  const ranked=lower.map(g=>poolOrder(cal,g,fields.get(g.competition)!.filter(id=>!occupied.has(id)&&legalCandidate(cal,g,id,fields)),rating).slice(0,5))
  if(ranked.some(ids=>ids.length!==5))return hold('a territorial group has fewer than five eligible candidates.')
  const next=year+1
  const first=next+'-05-16',second=next+'-05-30',final=next+'-06-13'
  // Attach boundary playoff fixtures to the first playable T4 edition, as
  // elsewhere in the national shared-boundary engine. T5 pools remain fixture-free.
  const retention=shuffle(higher.map(g=>({row:g.table![12],e:g})).sort(cmp).slice(1).map(v=>v.row.club),cal.input.seed,e.season+'/ESP.4/retention')
  const survive=[0,1].map(i=>cal.tie(e,'tercera-retention',retention[2*i],retention[2*i+1],first,2,false,'tercera-retention.'+i))
  const regional=ranked.map((ids,i)=>{
    const semi=[cal.tie(e,'tercera-regional-SF',ids[4],ids[1],first,2,false,'tercera-regional-SF.'+i+'.0',undefined,false,ids[1]),
      cal.tie(e,'tercera-regional-SF',ids[3],ids[2],first,2,false,'tercera-regional-SF.'+i+'.1',undefined,false,ids[2])]
    if(semi.some(r=>!r))return
    const [a,b]=semi.map(r=>r!.winner).sort((a,b)=>ids.indexOf(a)-ids.indexOf(b))
    return cal.tie(e,'tercera-regional-final',b,a,second,2,false,'tercera-regional-final.'+i,undefined,false,a)?.winner
  })
  if(regional.some(id=>!id)||survive.some(r=>!r))return
  const draw=shuffle(regional as string[],cal.input.seed,e.season+'/ESP.5/national-draw')
  const national=Array.from({length:9},(_,i)=>cal.tie(e,'tercera-national-final',draw[2*i],draw[2*i+1],final,2,false,'tercera-national-final.'+i))
  if(national.some(t=>!t)||higher.some(g=>!g.complete))return
  const up=[...ranked.map(g=>g[0]),...national.map(t=>t!.winner)]
  const originalDown=[...higher.flatMap(g=>g.table!.slice(-5).map(row=>({club:row.club,e:g,rank:row.rank}))),
    ...survive.map(t=>{const club=t!.loser,g=higher.find(g=>g.table!.some(r=>r.club===club))!;return {club,e:g,rank:13}})]
  const current=upperCodes.flatMap(code=>fields.get(code)!)
  // RFEF competition regulations articles 15 and 20: a forced affiliate
  // exit creates an administrative vacancy; give the best relegated
  // eligible same-group club priority (or national retention loser first
  // when the vacancy stems from a higher division).
  const forced=higher.flatMap(g=>[
    ...(g.pendingReserveAdmissions??[]).map(club=>({club,e:g})),
    ...fields.get(g.competition)!.filter(club=>(reserveMinimumTier(cal,club,fields)??0)>4).map(club=>({club,e:g}))
  ]).filter((x,i,a)=>a.findIndex(y=>y.club===x.club)===i)
  const down=originalDown.slice()
  for(const x of forced){
    if((reserveMinimumTier(cal,x.club,fields)??0)>5)return hold('an affiliate must descend below the available feeder territory.')
    if(down.some(d=>d.club===x.club))continue
    const source=x.e.table!.some(r=>r.club===x.club)
    const eligible=down.filter(d=>!forced.some(q=>q.club===d.club)&&current.includes(d.club)&&
      (reserveMinimumTier(cal,d.club,fields)??0)<=4)
    const priority=eligible.sort((a,b)=>Number(source&&b.e===x.e)-Number(source&&a.e===x.e)||
      a.rank-b.rank||cmp({row:a.e.table!.find(r=>r.club===a.club)!,e:a.e},{row:b.e.table!.find(r=>r.club===b.club)!,e:b.e}))
    if(!priority.length)return hold('no eligible replacement for a compulsory affiliate departure.')
    down.splice(down.indexOf(priority[0]),1,{club:x.club,e:x.e,rank:99})
  }
  if(down.some(d=>!region(cal,d.club)||!current.includes(d.club)&&!forced.some(x=>x.club===d.club)))return hold('exact relegation territory or retained sporting membership unavailable.')
  const leaving=new Set(down.map(d=>d.club))
  const field=[...current.filter(id=>!leaving.has(id)),...up]
  if(field.length!==90||new Set(field).size!==90)return hold('projected T4 vacancies do not reconcile to ninety clubs.')
  const assignment=assign(cal,field,fields)
  if(!assignment)return hold('no geographically eligible balanced five-group draw.')
  // Verify actual destination eligibility and regional pool existence before mutation.
  if(up.some(id=>{const src=lower.find(g=>fields.get(g.competition)!.includes(id))!;return !src||!promotable(cal,src,id,upperCodes[assignment.get(id)!],fields)}))return hold('admission is ineligible for its destination.')
  for(const [i,g] of higher.entries()){
    const next=field.filter(id=>assignment.get(id)===i)
    fields.set(g.competition,next)
    g.feederDecision={from:'ESP.5',relegated:down.filter(d=>d.e===g).map(d=>d.club),admitted:up.filter(id=>assignment.get(id)===i)}
    // Existing upper-tier movement targets must reflect the actual redraw.
    for(const other of leagues.values())for(const m of other.movements)if(m.target===g.competition&&m.kind==='relegation'){
      if(assignment.has(m.club))m.target=upperCodes[assignment.get(m.club)!]
    }
    for(const id of g.feederDecision.relegated){
      const target=spanishFeederCodes[region(cal,id)!-1]
      const prior=[...leagues.values()].flatMap(v=>v.movements).find(m=>m.kind==='relegation'&&m.club===id&&upperCodes.includes(m.target))
      if(prior)prior.target=target
      else g.movements.push({club:id,kind:'relegation',target})
    }
    g.pendingReserveAdmissions=g.pendingReserveAdmissions?.filter(id=>!leaving.has(id))
    warning(g,'Projected RFEF territorial pool ranking, playoff and geographical T4 redraw; future registration and vacancy decisions remain provisional.')
  }
  const all=new Set([...fields].filter(([code])=>/^ESP\.[1-5](?:\.|$)/.test(code)).flatMap(([,ids])=>ids))
  for(const [i,g] of lower.entries()){
    const promoted=up.filter(id=>fields.get(g.competition)!.includes(id))
    const next=fields.get(g.competition)!.filter(id=>!promoted.includes(id))
    next.push(...down.filter(d=>region(cal,d.club)===i+1).map(d=>d.club))
    for(const id of promoted)g.movements.push({club:id,kind:'promotion',target:upperCodes[assignment.get(id)!]})
    // Retain all unpromoted and all relegated clubs; replenish only regional
    // shortages, without claiming a historical title or new federation order.
    for(const c of spanishDirectory[cal.input.start][g.competition]){
      if(next.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options)).length>=5)break
      if(!all.has(c.id)&&!next.includes(c.id)&&cal.clubs[c.id]){next.push(c.id);all.add(c.id)}
    }
    fields.set(g.competition,next)
    if(next.length<5)warning(g,'Regional candidate directory depleted; next edition awaits eligible regional replacements.')
  }
}
