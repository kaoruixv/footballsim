import {warning,type Calendar} from './calendar'
import {poolOrder,type RatingAt} from './pools'
import {promotable} from './eligibility'
import {reserveMinimumTier,reserveTeam} from './reserveRules'
import {shuffle} from './match'
import {allocate,areasByCode} from './geography'
import {standings} from './formats'
import type {Edition} from './types'
import {italianArea,italianCommittee,italianDirectory,italianFeederCodes,italianFeederRegion,italianPreferredGroup} from './italyFeederData161'
const upperCodes=Array.from({length:9},(_,i)=>'ITA.4.'+'abcdefghi'[i])
// Actual 2025/26–2026/27 Serie D corridors, with adjacent committee flexibility.
const corridors=['pi li lo','lo ve er','ve fr tr','lo er to','to um la er','ma ab um mo la er','la sa ca mo','ca pu ba mo','si cl ca'].map(s=>s.split(' '))
const adjacent:Record<string,string[]>={pi:['li','lo'],li:['pi','lo','er','to'],lo:['pi','li','er','ve','tr'],tr:['lo','ve'],ve:['lo','tr','fr','er'],fr:['ve'],er:['li','lo','ve','to','ma'],to:['li','er','ma','um','la'],ma:['er','to','um','ab'],um:['to','ma','la'],la:['to','um','ab','mo','ca'],ab:['ma','la','mo'],mo:['ab','la','ca','pu'],ca:['la','mo','pu','ba','cl'],pu:['mo','ca','ba'],ba:['ca','pu','cl'],cl:['ca','ba'],sa:[],si:[]}
const distance=(a:string,b:string)=>Math.round(100*Math.hypot(areasByCode[a][1]-areasByCode[b][1],.75*(areasByCode[a][2]-areasByCode[b][2])))
function region(cal:Calendar,id:string){
  const known=italianFeederRegion(id),pin=cal.input.options.regions?.[id]
  if(pin&&italianFeederCodes.includes(pin)&&italianCommittee(pin)!==known)return
  return known
}
function assign(cal:Calendar,ids:string[],fields:Map<string,string[]>){
  const prior=new Map(upperCodes.flatMap((c,i)=>(fields.get(c)??[]).map(id=>[id,i] as const)))
  return allocate(ids,upperCodes.map(()=>18),(id,i)=>{
    const r=italianArea(id),here=corridors[i],pin=cal.input.options.regions?.[id]
    if(!region(cal,id)||!r||pin&&upperCodes.includes(pin)&&pin!==upperCodes[i])return Infinity
    const exact=here.includes(r)
    if(!exact&&(!adjacent[r]?.some(a=>here.includes(a))))return Infinity
    const mean=here.reduce((total,n)=>total+distance(r,n),0)/here.length
    return Math.round(mean)+(exact?0:180)+(prior.has(id)&&prior.get(id)!==i?40:0)
  },()=>false,18)
}
function legalCandidate(cal:Calendar,e:Edition,id:string,fields:Map<string,string[]>){
  return !!cal.clubs[id]&&!cal.clubs[id].placeholder&&!reserveTeam(cal.clubs[id],cal.input.options)&&
    region(cal,id)===italianCommittee(e.competition)&&upperCodes.some(code=>promotable(cal,e,id,code,fields))
}
// Regional Cup qualifiers use a separate seeded stream from the league pool.
const cupRegions=['liguria lombardia piemonte-valle-d-aosta','friuli-venezia-giulia trentino-alto-adige veneto','emilia-romagna toscana','marche umbria','lazio sardegna','abruzzo molise','basilicata campania puglia','calabria sicilia'].map(s=>s.split(' '))
function cup(cal:Calendar,e:Edition,lower:Edition[],ranked:string[][],year:number,rating?:RatingAt){
  const q=cupRegions.map(regions=>regions.map(committee=>{
    const indices=lower.map((g,i)=>italianCommittee(g.competition)===committee?i:-1).filter(i=>i>=0)
    return poolOrder(cal,lower[indices[0]],indices.flatMap(i=>ranked[i]),rating,'ITA.5.'+committee,'ITA.5/Cup/'+committee)[0]
  }))
  if(q.flat().some(id=>!id))return
  const next=year+1,homeFirst=new Map<string,boolean>()
  const tie=(a:string,b:string,stage:string,n:number,date:string,back:string,initial=false)=>{
    const ref=stage+'.'+n
    const order=!initial&&homeFirst.has(a)&&homeFirst.has(b)&&homeFirst.get(a)!==homeFirst.get(b)?
      (homeFirst.get(a)?[b,a]:[a,b]):shuffle([a,b],cal.input.seed,e.season+'/'+ref)
    homeFirst.set(order[0],true);homeFirst.set(order[1],false)
    return cal.tie(e,stage,order[0],order[1],next+date,2,false,ref,next+back,true)?.winner
  }
  const winners=q.map((ids,i)=>{
    if(ids.length===2)return tie(ids[0],ids[1],'eccellenza-cup-first',i,'-02-10','-02-24',true)
    const [a,b,c]=shuffle(ids,cal.input.seed,e.season+'/ITA.5/Cup/triangle/'+i)
    const game=(home:string,away:string,j:number,date:string)=>cal.game(e,{home,away,stage:'eccellenza-cup-triangle',date:next+date,round:j+1})
    const first=game(a,b,0,'-02-10')
    if(!first.score)return
    const homeWins=first.score.hg>first.score.ag
    const second=homeWins?game(b,c,1,'-02-17'):game(c,a,1,'-02-17')
    const third=homeWins?game(c,a,2,'-02-24'):game(b,c,2,'-02-24')
    if(!second.score||!third.score)return
    const winner=standings(ids,[first,second,third].map(g=>({...g,counts:true})),{}, {order:['gd','gf']},cal.input.seed,e.season+'/ITA.5/Cup/triangle-order/'+i)[0].club
    homeFirst.set(winner,winner===a||winner===c&&!homeWins)
    return winner
  })
  if(winners.some(id=>!id))return
  const quarters=[0,1,2,3].map(i=>tie(winners[2*i]!,winners[2*i+1]!,'eccellenza-cup-quarter',i,'-03-03','-03-10'))
  if(quarters.some(id=>!id))return
  const semis=[0,1].map(i=>tie(quarters[2*i]!,quarters[2*i+1]!,'eccellenza-cup-semi',i,'-03-24','-04-07'))
  if(semis.some(id=>!id))return
  return cal.tie(e,'eccellenza-cup-final',semis[0]!,semis[1]!,next+'-05-05',1,true)
}
// LND December 2026 5+5+4 macro-area draw; avoid same-committee pairings.
const macros=['piemonte-valle-d-aosta lombardia liguria veneto friuli-venezia-giulia trentino-alto-adige','emilia-romagna toscana marche umbria lazio sardegna abruzzo','molise campania basilicata puglia calabria sicilia'].map(s=>s.split(' '))
function runners(cal:Calendar,e:Edition,lower:Edition[],ranked:string[][],cupPlace:string|undefined,year:number){
  const pairs=macros.flatMap((regions,j)=>{
    const candidates=lower.flatMap((g,i)=>regions.includes(italianCommittee(g.competition))?[{id:ranked[i].slice(1).find(id=>id!==cupPlace)!,committee:italianCommittee(g.competition)}]:[])
    for(let attempt=0;attempt<100;attempt++){
      const draw=shuffle(candidates,cal.input.seed,e.season+'/ITA.5/runner/'+j+'/'+attempt)
      const result=Array.from({length:draw.length/2},(_,i)=>[draw[i*2],draw[i*2+1]])
      if(result.every(([a,b])=>a.id&&b.id&&a.committee!==b.committee))return result.map(([a,b])=>[a.id,b.id])
    }
    return []
  })
  if(pairs.length!==14)return
  const next=year+1
  const winners=pairs.map(([a,b],i)=>cal.tie(e,'eccellenza-runner-first',a,b,next+'-05-23',2,false,'eccellenza-runner-first.'+i,next+'-05-30')?.winner)
  if(winners.some(id=>!id))return
  const brackets=[[3,1],[2,4],[0,7],[9,6],[5,8],[13,11],[10,12]]
  const admitted=brackets.map(([a,b],i)=>cal.tie(e,'eccellenza-runner-final',winners[a]!,winners[b]!,next+'-06-06',2,false,'eccellenza-runner-final.'+i,next+'-06-13')?.winner)
  if(admitted.some(id=>!id))return
  return admitted as string[]
}

export function settleItalyFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  if(year<2026||!italianFeederCodes.every(code=>cal.input.packs.some(p=>p.competition===code)))return
  const pools=italianFeederCodes.map(c=>leagues.get(c)),upper=upperCodes.map(c=>leagues.get(c))
  if(pools.some(e=>!e?.complete||e.deferred||cal.input.settings[e.competition]!=='database-only')||
    upper.some(e=>!e?.complete||!e.table||e.deferred||cal.input.settings[e.competition]==='database-only'||
      e.table.length!==18||e.table.some(r=>r.played!==34)))return
  const lower=pools as Edition[],higher=upper as Edition[],e=higher[0]
  const hold=(why:string)=>{for(const g of higher)warning(g,'Italian feeder exchange held: '+why)}
  if([...lower,...higher].some(g=>cal.regulation(g.competition,g.season)?.forceDown?.length))return hold('administrative relegation requires a confirmed allocation.')
  const occupied=new Set([...fields].filter(([code])=>/^ITA\.[1-4](?:\.|$)/.test(code)).flatMap(([,ids])=>ids))
  const ranked=lower.map(g=>poolOrder(cal,g,(fields.get(g.competition)??[]).filter(id=>!occupied.has(id)&&legalCandidate(cal,g,id,fields)),rating))
  if(ranked.some(ids=>ids.length<3))return hold('a territorial group has fewer than three eligible candidates.')
  const champions=ranked.map(ids=>ids[0])
  const final=cup(cal,e,lower,ranked,year,rating)
  if(!final)return
  const cupCandidate=champions.includes(final.winner)?final.loser:final.winner
  const cupPlace=champions.includes(cupCandidate)?undefined:cupCandidate
  const runnerWinners=runners(cal,e,lower,ranked,cupPlace,year)
  if(!runnerWinners)return
  const up=[...champions,...runnerWinners,...(cupPlace?[cupPlace]:[])]
  const down:{club:string,e:Edition}[]=[]
  for(const g of higher){
    down.push(...g.table!.slice(-2).map(row=>({club:row.club,e:g})))
    for(const [a,b] of [[12,15],[13,14]]){
      const [high,low]=[g.table![a],g.table![b]]
      const loser=high.points-low.points>=8?low.club:cal.tie(g,'playout',high.club,low.club,(year+1)+'-05-16',1,false,'eccellenza-retention.'+a,undefined,false,high.club)?.loser
      if(!loser)return
      down.push({club:loser,e:g})
    }
  }
  if(!cupPlace)return hold('both cup finalists are league champions; no authorised third-party Cup admission.')
  if(new Set(up).size!==36||new Set(down.map(d=>d.club)).size!==36)return hold('sporting admissions do not reconcile.')
  const current=upperCodes.flatMap(code=>fields.get(code)!)
  const forced=higher.flatMap(g=>[...(g.pendingReserveAdmissions??[]),...fields.get(g.competition)!.filter(id=>(reserveMinimumTier(cal,id,fields)??0)>4)])
  if(forced.some(id=>!down.some(d=>d.club===id)||(reserveMinimumTier(cal,id,fields)??0)>5))return hold('an additional compulsory affiliate departure needs a confirmed vacancy rule.')
  if(down.some(d=>!region(cal,d.club)||!current.includes(d.club)&&!forced.includes(d.club)))return hold('exact relegation committee or sporting membership unavailable.')
  const leaving=new Set(down.map(d=>d.club))
  const field=[...current.filter(id=>!leaving.has(id)),...up]
  if(field.length!==162||new Set(field).size!==162)return hold('projected Serie D vacancies do not reconcile to 162 clubs.')
  const assignment=assign(cal,field,fields)
  if(!assignment)return hold('no geographically eligible balanced nine-group draw.')
  const source=(id:string)=>lower.find(g=>fields.get(g.competition)!.includes(id))
  if(up.some(id=>!source(id)||!promotable(cal,source(id)!,id,upperCodes[assignment.get(id)!],fields)))return hold('admission is ineligible for its destination.')
  // A known prior group is preserved; annual redraw inside a committee with
  // several groups is projected by local size, never across committees.
  const membership=new Map(lower.map(g=>[g.competition,fields.get(g.competition)!.filter(id=>!up.includes(id))]))
  const returns=new Map<string,string>()
  for(const {club} of down){
    const pin=cal.input.options.regions?.[club]
    const previous=[...cal.editions].reverse().find(g=>italianFeederCodes.includes(g.competition)&&g.movements.some(m=>m.club===club&&m.kind==='promotion'))?.competition
    const prior=previous??italianPreferredGroup(cal.input.start,club)
    const candidates=italianFeederCodes.filter(c=>italianCommittee(c)===region(cal,club))
    const target=pin&&candidates.includes(pin)?pin:prior&&candidates.includes(prior)?prior:
      candidates.sort((a,b)=>membership.get(a)!.length-membership.get(b)!.length||a.localeCompare(b))[0]
    if(!target)return hold('no exact regional committee return.')
    membership.get(target)!.push(club);returns.set(club,target)
  }
  for(const other of leagues.values())for(const m of other.movements)if(m.kind==='relegation'&&upperCodes.includes(m.target)){
    if(assignment.has(m.club))m.target=upperCodes[assignment.get(m.club)!]
    else if(returns.has(m.club))m.target=returns.get(m.club)!
  }
  for(const [i,g] of higher.entries()){
    fields.set(g.competition,field.filter(id=>assignment.get(id)===i))
    g.feederDecision={from:'ITA.5',relegated:down.filter(d=>d.e===g).map(d=>d.club),admitted:up.filter(id=>assignment.get(id)===i)}
    for(const id of g.feederDecision.relegated)if(![...leagues.values()].some(other=>other.movements.some(m=>m.club===id&&m.kind==='relegation'&&m.target===returns.get(id))))g.movements.push({club:id,kind:'relegation',target:returns.get(id)!})
    g.pendingReserveAdmissions=g.pendingReserveAdmissions?.filter(id=>!leaving.has(id))
    warning(g,'Projected Eccellenza ranks, independent Cup and nine-group Serie D geographic draw; 2026/27 rules carried forward pending later final regulations.')
  }
  const all=new Set([...fields].filter(([code])=>/^ITA\.[1-5](?:\.|$)/.test(code)).flatMap(([,ids])=>ids))
  for(const g of lower){
    const next=membership.get(g.competition)!
    for(const id of up.filter(id=>fields.get(g.competition)!.includes(id)))g.movements.push({club:id,kind:'promotion',target:upperCodes[assignment.get(id)!]})
    for(const c of italianDirectory[cal.input.start][g.competition]){
      if(next.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options)).length>=3)break
      if(!all.has(c.id)&&!next.includes(c.id)&&cal.clubs[c.id]){next.push(c.id);all.add(c.id)}
    }
    fields.set(g.competition,next)
    if(next.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options)).length<3)warning(g,'Regional candidate directory depleted; next edition awaits eligible regional replacements.')
  }
}
