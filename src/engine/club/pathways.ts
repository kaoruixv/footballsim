import {annexOrder,annexPlan,resolveSporting,localSelectorApproved,openingDomesticResult,contestedDomesticRoute,assignTitleholder,assignPerformanceSpot,type CupOutcome} from './qualification'
import {regionalPolicy,playoffPolicy} from './federations'
import { season, type Calendar } from './calendar'
import { clubRanks, rolling, type SeasonScores } from './coefficients'
import {startingHistory} from './uefaHistory'
import { type Access } from './access'
import { check, strength } from './match'
import { senior } from './eligibility'
import {reserveRulesEnabled,reserveTeam,seniorEntrant} from './reserveRules'
import type { Club, Edition, Options, Start } from './types'

// Effective 2026/27 association order with suspended Russia removed.
// Liechtenstein retains its single cup route outside the league bands.
export const baseline = ('ENG ITA ESP GER FRA NED POR BEL CZE TUR NOR GRE AUT SCO POL DEN SUI ISR CYP SWE CRO SRB UKR HUN ROU '+
  'SVK SVN BUL AZE IRL MDA ISL BIH ARM LVA KOS FIN KAZ FRO MLT NIR LTU EST ALB MNE LUX WAL GEO MKD BLR AND GIB SMR').split(' ')
type Award = { id:string; host:string; slot:string; rank:number; source?:Edition; cup?:boolean; route?:'league'|'cup'|'league-cup'|'playoff'|'titleholder'|'eps' }
export function allocation(rank:number) {
  const slots = [rank<=10?'cl.direct':rank<=14?'cl.PC':rank<=23?'cl.Q2C':'cl.Q1']
  if (rank<=15) slots.push(rank<=6?'cl.direct':rank<=9?'cl.Q3L':'cl.Q2L')
  if (rank<=6) slots.push(rank<=5?'cl.direct':'cl.Q3L')
  if (rank<=5) slots.push(rank<=4?'cl.direct':'cl.Q3L')
  const cup=rank<=7?'el.direct':rank<=12?'el.P':rank<=15?'el.Q3M':rank===16?'el.Q2':
    rank<=32?'el.Q1':rank<=42?'co.Q2M':'co.Q1'
  const league=[rank<=5?'el.direct':rank<=12?'el.Q2':rank<=32?'co.Q2M':'co.Q1']
  if (rank<=48) league.push(rank<=5?'co.PM':rank<=28?'co.Q2M':'co.Q1')
  return {slots,cup,league}
}

export function associationOrder(history:SeasonScores[], year:number, fullFrom=2026, reinstateRussia=false) {
  // Access uses the list closed two seasons before entry. Avoid treating
  // the January partial edition as a complete reference year.
  const end=year-2
  const complete=[...new Map(history.map(s=>[s.year,s])).values()]
    .filter(s=>s.year>=fullFrom && s.year>end-5 && s.year<=end).sort((a,b)=>a.year-b.year)
  const eligible=reinstateRussia&&year>=2027?[...baseline,'RUS']:baseline.slice()
  if (complete.length<5) return eligible
  const totals=rolling(complete,end,{}).associations
  return eligible.sort((a,b)=>{
    for (const list of [totals,...complete.slice().reverse().map(s=>s.associations)]) {
      const diff=(list[b]??0)-(list[a]??0)
      if (diff) return diff
    }
    return 0
  })
}

// Standalone leagues still know the dated access list. Never use the
// July coefficient archive for a January season or overwrite live scores.
const openingOrders=new Map<Start,SeasonScores[]>()
export function domesticOrder(start:Start,options:Options,history:SeasonScores[],year:number){
  let scores=history
  if(playoffPolicy(options.domesticPolicy)&&!history.length){
    scores=openingOrders.get(start)??startingHistory(start)
    openingOrders.set(start,scores)
  }
  if(options.qualificationPolicy)return annexOrder(scores,year)
  return associationOrder(scores,year,options.uefaPolicy||start==='2026-07-01'?0:2026,!!options.russiaAccess)
}

export function rebalance(awards:Award[], scores:Record<string,number>, order:string[]) {
  const count=(slot:string)=>awards.filter(a=>a.slot===slot).length
  function lift(from:string,to:string,n:number) {
    const pool=awards.filter(a=>a.slot===from)
    const cupPath=!from.startsWith('cl.')
    const ranked=(a:Award,b:Award)=>order.indexOf(a.host)-order.indexOf(b.host)
    pool.sort((a,b)=>(cupPath?Number(!!b.cup)-Number(!!a.cup):0) ||
      (from==='el.Q1'||from.startsWith('co.')?ranked(a,b):0) ||
      (scores[b.id]??0)-(scores[a.id]??0) || ranked(a,b))
    check(n>=0 && n<=pool.length && Number.isInteger(n),'Cannot rebalance '+from+' to '+to+' by '+n)
    for (const place of pool.slice(0,n)) place.slot=to
  }
  // Work backwards from seven CL, twelve EL play-off winners. Moving
  // one club forward also removes it from the previous round's draw.
  function fill(early:string,late:string,target:number) {
    const delta=2*(target-count(late))-count(early)
    if(delta<0&&order.includes('RUS')){
      // An expanded field may require an extra qualifying match rather
      // than promoting a club. Demote the lowest access-ranked berth,
      // protecting direct and titleholder places. The next round size
      // remains fixed and the earlier round must have even membership.
      const pool=awards.filter(a=>a.slot===late).sort((a,b)=>order.indexOf(b.host)-order.indexOf(a.host)||(scores[a.id]??0)-(scores[b.id]??0));
      check(Number.isInteger(delta)&&-delta<=pool.length,'Cannot extend qualifying '+early);
      for(const award of pool.slice(0,-delta))award.slot=early;
    }else lift(early,late,delta)
  }
  lift('cl.Q2C','cl.PC',4-count('cl.PC'))
  fill('cl.Q1','cl.Q2C',24)
  fill('cl.Q2L','cl.Q3L',8)
  lift('el.P','el.direct',13-count('el.direct'))
  lift('el.Q3M','el.P',5-count('el.P'))
  lift('el.Q2','el.Q3M',2*(3-count('el.Q3M')))
  const main=7
  const second=2*(2*main-count('el.Q3M')-count('cl.Q2L')/2)
  fill('el.Q1','el.Q2',second)
  lift('co.Q2M','co.PM',5-count('co.PM'))
  const third=52
  fill('co.Q1','co.Q2M',2*(third-second/2)-count('el.Q1')/2)
}

export function eligibleForEurope(club:Club|undefined,id:string,host:string,options:Options,barred:Set<string>,expanded:boolean){
  return !barred.has(id) && club?.association===host &&
    (options.reservePolicy==='reserves-v2'?seniorEntrant(club,options):
      reserveRulesEnabled(options)?!reserveTeam(club,options):senior(club,true,expanded)) && !options.reserveParents?.[id] &&
    !(expanded && host==='SMR' && club.name==='San Marino Academy U-22')
}

export function domesticEligibility(cal:Calendar,year:number){
  const barred=new Set(cal.c45?cal.regulation('UEFA',season(year))?.excluded:[])
  return (id:string,host:string)=>eligibleForEurope(cal.clubs[id],id,host,cal.input.options,barred,cal.c453)
}

// Shared by the domestic season query and the existing UEFA entry
// boundary. A preview waits for live competitions and never creates clubs.
export function domesticAwards(cal:Calendar,prior:Map<string,Edition>,order:string[],year:number,preview=false,planning=false){
  const {clubs}=cal
  const awards:Award[]=[]
  const teams=new Map<string,string[]>()
  const unresolved:string[]=[]
  const eligible=domesticEligibility(cal,year)
  const pool=new Set([...(cal.input.options.reserve??[]).map(c=>c.id),
    ...cal.input.packs.filter(p=>p.competition.startsWith('UEFA.')||/^[A-Z]{3}\.1$/.test(p.competition)||p.competition==='SUI.2').flatMap(p=>Object.keys(p.clubs))])
  function ranked(host:string) {
    const league=prior.get(host+'.1')
    const table=league?.complete?league.table:undefined
    const ids=table ? table.map(r=>r.club).filter(id=>eligible(id,host)) :
      [...pool].filter(id=>eligible(id,host)).sort((a,b)=>strength(clubs[b])-strength(clubs[a])||(a<b?-1:1))
    teams.set(host,ids)
    return ids
  }
  function next(host:string) {
    const ids=teams.get(host)!
    const id=ids.find(id=>!awards.some(a=>a.id===id))
    if (id) return id
    check(!preview && !cal.input.options.domesticPolicy,'No eligible domestic entrant for '+host)
    const vacant='c4-reserve-'+host+'-'+ids.length
    clubs[vacant]={id:vacant,name:host+' unconfirmed '+(ids.length+1),association:host,elo:null,estimate:1450,placeholder:true}
    ids.push(vacant)
    return vacant
  }
  const pending=(e?:Edition)=>e&&!e.complete&&!e.deferred
  if(cal.input.options.qualificationPolicy){
    const v3=cal.input.options.qualificationPolicy==='annex-v3'
    const review=v3||cal.input.options.qualificationPolicy==='annex-v2'
    for(const host of order){
      const plan=annexPlan(host,order,year,cal.input.options)
      if(!plan)continue
      const league=prior.get(host+'.1')
      const cup=prior.get(host==='ENG'?'ENG.FA':host+'.Cup')
      const opening=openingDomesticResult(cal,host,year)
      if(host!=='LIE'&&(!league?.complete||!league.table)&&!opening){
        if(!preview)unresolved.push(host+': league outcome')
        continue
      }
      const supplied=cal.regulation(host==='LIE'?'LIE.Cup':host+'.1',host==='LIE'?cup?.season??season(year-1):league?.season??season(year-1))?.qualificationNomination
      const approved=typeof supplied?.source==='string'&&supplied.source.trim()?supplied:undefined
      if((!cup?.complete||!cup.champion)&&!opening?.cupWinner&&!approved?.cup&&!preview){unresolved.push(host+': national cup outcome');continue}
      // R3 may provide an explicit approved domestic nomination decision.
      // Do not certify a missing federation policy from a table alone.
      if(!localSelectorApproved(host,year,cal.input.options)&&!approved){unresolved.push(host+': local nomination regulation');continue}
      if(host==='NOR'&&year===2026&&!approved?.cup&&!(v3&&cup?.complete&&cup.qualificationCup)){unresolved.push(host+': transition cup allocation');continue}
      const nirCup=prior.get('NIR.LeagueCup')
      const nirWinner=host==='NIR'&&review?(nirCup?.complete?nirCup.champion:!nirCup?cal.regulation(host+'.1',league!.season)?.leagueCupWinner:undefined):undefined
      if(host==='NIR'&&!approved?.lastRoute&&!(review?nirWinner:cal.regulation(host+'.1',league!.season)?.leagueCupWinner)){
        unresolved.push(host+': league cup/playoff allocation');continue
      }
      const ids=host==='LIE'?[]:(league?.complete&&league.table?league.table.map(r=>r.club):opening!.ranked).filter(id=>eligible(id,host))
      teams.set(host,ids)
      const cupOutcome:CupOutcome=approved?.cup??(v3&&cup?.qualificationCup?cup.qualificationCup:cup?.complete&&cup.champion?{winner:cup.champion}:opening?.cupWinner?{winner:opening.cupWinner}:{pending:true})
      const efl=prior.get('ENG.EFL')
      const lastRoute:CupOutcome|undefined=approved?.lastRoute??(host==='ENG'?(efl?.complete&&efl.champion?{winner:efl.champion}:{pending:true}):
        league?.continentalWinner?{winner:league.continentalWinner}:
        review&&!planning&&plan.league.at(-1)?.startsWith('co.')&&contestedDomesticRoute(host,year-1,ids,'winner' in cupOutcome?cupOutcome.winner:undefined,plan.slots.length+1+plan.league.length,v3)?{pending:true}:undefined)
      const result=resolveSporting({host,plan,ranked:ids,eligible:id=>eligible(id,host),cup:cupOutcome,lastRoute,
        lastRouteKind:host==='ENG'?'league-cup':'playoff',cupOnly:host==='LIE'})
      for(const a of result.awards){
        awards.push({id:a.id,host,slot:a.slot,rank:a.rank<0?100:a.rank,route:a.route,cup:a.route==='cup',
          source:a.route==='cup'?cup:a.route==='league-cup'?efl:league})
      }
      if(!preview)unresolved.push(...result.unresolved.map(slot=>host+': '+slot))
    }
    return {awards,teams,eligible,next,unresolved}
  }
  for (const [i,host] of [...order,'LIE'].entries()) {
    const plan=allocation(i+1), league=prior.get(host+'.1')
    const cup=prior.get(host==='ENG'?'ENG.FA':host+'.Cup')
    if(preview && (host==='LIE'?!cup?.complete:!league?.complete||pending(cup)||host==='ENG'&&pending(prior.get('ENG.EFL'))))continue
    const ids=ranked(host)
    function award(slot:string, source?:Edition, winner?:string, cup=false) {
      const valid=winner && (!cal.input.options.uefaPolicy || source?.complete) && eligible(winner,host) && !awards.some(a=>a.id===winner)
      if(preview&&!valid&&ids.every(id=>awards.some(a=>a.id===id)))return
      const id=valid?winner!:next(host)
      const rank=ids.indexOf(id)
      awards.push({id,host,slot,cup,rank:rank<0?100:rank,source:valid?source:league?.complete?league:undefined})
    }
    if (host==='LIE') { award('co.Q2M',cup,cup?.champion,true); continue }
    for (const slot of plan.slots) award(slot)
    award(plan.cup,cup,cup?.champion,true)
    for (const [j,slot] of plan.league.entries()) {
      const source=host==='ENG'?prior.get('ENG.EFL'):league
      const winner=host==='ENG'?source?.champion:league?.continentalWinner
      award(slot,source,j===plan.league.length-1 && slot.startsWith('co.')?winner:undefined)
    }
  }

  return {awards,teams,eligible,next,unresolved}
}

export function pathways(cal: Calendar, prior:Map<string,Edition>, history:SeasonScores[], year:number) {
  const { clubs }=cal
  const linked=cal.input.options.uefaPolicy
  const includeArchive=linked || (cal.c45 && cal.input.start==='2026-07-01')
  const annex=!!cal.input.options.qualificationPolicy
  const order=annex?annexOrder(history,year):associationOrder(history,year,includeArchive?0:2026,!!cal.input.options.russiaAccess)
  const scores=cal.c45?clubRanks(history,year-1,clubs,prior):rolling(history,year-1,clubs).scores
  const previous=linked?history.find(s=>s.year===year-1):history.at(-1)
  if(annex&&year>2026&&new Set(history.filter(s=>s.year>=year-6&&s.year<=year-2).map(s=>s.year)).size!==5)return {routes:{},scores,eps:[],unresolved:['Five-season UEFA access reference is incomplete']}
  if(annex&&!previous)return {routes:{},scores,eps:[],unresolved:['Previous UEFA season is unresolved']}
  check(!linked || previous,'Previous UEFA season is unresolved')
  const last=previous?.associations??{}
  const eligibleOrder=annex?order.filter(host=>host!=='LIE'&&!!annexPlan(host,order,year,cal.input.options)):order
  const eps=history.length===0 ? (!linked&&cal.input.options.domesticPolicy?order.slice(0,2):[]) : eligibleOrder.slice().sort((a,b)=>(last[b]??0)-(last[a]??0)).slice(0,2)
  const {awards,teams,eligible,next,unresolved}=domesticAwards(cal,prior,order,year)
  if(annex&&unresolved.length)return {routes:{},scores,eps,unresolved}
  if(annex){
    for(const code of ['UEFA.cl','UEFA.el','UEFA.co'] as const){
      const source=prior.get(code),id=source?.champion
      if(!source?.complete||!id||!clubs[id]||!eligible(id,clubs[id].association)){
        unresolved.push(code+': titleholder');continue
      }
      const host=clubs[id].association,rank=teams.get(host)?.indexOf(id)??-1
      if(!assignTitleholder(awards,{id,host,rank:rank<0?100:rank,slot:'',source,route:'titleholder'},code,scores))
        unresolved.push(code+': titleholder vacancy')
    }
    if(unresolved.length)return {routes:{},scores,eps,unresolved}
    try{rebalance(awards,scores,order.filter(host=>!!annexPlan(host,order,year,cal.input.options)))}catch(error){
      return {routes:{},scores,eps,unresolved:[error instanceof Error?error.message:'Access rebalancing requires review']}
    }
    for(const host of eps){
      const ranked=teams.get(host),league=prior.get(host+'.1')
      if(!ranked||!assignPerformanceSpot<Award>(awards,host,ranked,(id,slot,rank)=>({
        id,host,slot,rank,source:league,route:slot==='cl.direct'?'eps':'league',cup:false
      })))unresolved.push(host+': performance spot')
    }
    if(unresolved.length)return {routes:{},scores,eps,unresolved}
  }else{
  for (const code of ['UEFA.cl','UEFA.el','UEFA.co']) {
    const source=prior.get(code), id=source?.champion
    const europa=code==='UEFA.co', direct=europa?'el.direct':'cl.direct'
    const existing=awards.find(a=>a.id===id)
    // A Conference holder outside domestic awards can still take the
    // performance spot. Release its EL berth before rebalancing draws.
    const performance=regionalPolicy(cal.input.options.domesticPolicy)&&europa&&id&&!existing&&
      eps.includes(clubs[id].association)&&teams.get(clubs[id].association)?.find(club=>
        !awards.some(a=>a.id===club&&a.slot==='cl.direct'))===id
    const vacancy=performance||existing&&(existing.slot===direct||europa&&existing.slot.startsWith('cl.'))
    if (vacancy || cal.c45 && (!id || !eligible(id,clubs[id].association))) {
      const pool=awards.filter(a=>{
        if (a.slot===direct || !a.slot.startsWith(direct.slice(0,3))) return false
        if (code==='UEFA.cl') return a.rank===0
        if (europa && a.cup) return true
        return !awards.some(b=>b.host===a.host && b.rank<a.rank && b.slot.startsWith(direct.slice(0,3)) && b.slot!==direct)
      })
      pool.sort((a,b)=>(scores[b.id]??0)-(scores[a.id]??0))
      pool[0].slot=direct
    } else if (id) {
      if (existing) awards.splice(awards.indexOf(existing),1)
      awards.push({id,host:clubs[id].association,slot:direct,source,rank:existing?.rank??100})
    }
  }
  if (history.length || cal.input.options.domesticPolicy) rebalance(awards,scores,order)
  for (const host of eps) {
    const league=prior.get(host+'.1')
    const ids=teams.get(host)!
    const winner=ids.find(id=>!awards.some(a=>a.id===id && a.slot==='cl.direct')) ?? next(host)
    const displaced=awards.filter(a=>a.host===host && (!cal.c45 || a.id===winner ||
      (!a.source?.competition.startsWith('UEFA.') && a.source?.competition!=='ENG.EFL')) && a.slot!=='cl.direct' && a.rank>=ids.indexOf(winner) && a.rank<100)
      .sort((a,b)=>a.rank-b.rank)
    if (displaced[0]?.id===winner) {
      const extra=next(host)
      for (const [i,a] of displaced.entries()) {
        if (i && a.cup && (!cal.c45 || a.source!==league)) continue
        const following=displaced.slice(i+1).find(b=>!b.cup || cal.c45 && b.source===league)
        a.id=following?.id??extra
        a.source=league?.complete?league:undefined
      }
    }
    awards.push({host,id:winner,rank:ids.indexOf(winner),slot:'cl.direct',source:league?.complete?league:undefined})
  }
  }
  const routes:Access={}
  for (const slot of ['cl.Q1','cl.Q2C','cl.Q2L','cl.Q3L','cl.PC','cl.direct','el.Q1','el.Q2',
    'el.Q3M','el.P','el.direct','co.Q1','co.Q2M','co.PM']) routes[slot]=[]
  check(new Set(awards.map(a=>a.id)).size===awards.length,'Duplicate European award')
  for (const {slot,id,source} of awards) {
    ;(routes[slot]??=[]).push(id)
    source?.movements.push({club:id,kind:'qualification',entry:slot,target:'UEFA.'+slot.split('.')[0]})
  }
  return {routes,scores,eps,unresolved}
}
