import {sportingRelegation} from './relegationZones'
import { protectedMovementClub } from '../engine/club/movement161'
import {playableAmericas161} from '../engine/club/americas161Codes'
import {southTop} from '../engine/club/southData'
import {southRelegationCandidates} from '../engine/club/southLeague'
import {playoffOutcomes} from './playoffOutcomes'
import {continental,cups,type Cup} from '../engine/club/global/catalogue'
import {annexPlan,annexRows,localSelectorApproved,contestedDomesticRoute,minimumLeagueCompetition} from '../engine/club/qualification'
import {reserveRulesEnabled,reserveTeam,reserveTierAllowed} from '../engine/club/reserveRules'
import {rolling, seasonScores, type SeasonScores} from '../engine/club/coefficients'
import {startingHistory,januaryOpening} from '../engine/club/uefaHistory'
import {allocation, associationOrder, domesticOrder, eligibleForEurope} from '../engine/club/pathways'
import {leagueRulesFor, defaultDomesticVersion, type State} from '../engine/club'
import {egyptFields,koreaFields} from '../engine/club/domesticExpansion'
import {qualifiedClubs} from '../engine/club/domesticSeason'
import {standings} from '../engine/club/formats'
import {Calendar,season} from '../engine/club/calendar'
import {transitionQuotas} from '../engine/club/regionalliga'
import {auditedPolicy,regionalPolicy,regionalliga} from '../engine/club/federations'
import {promotionPlaces} from '../engine/club/pools'
import {promotable} from '../engine/club/eligibility'
import {allocations,hasEuropeanPlayoff} from '../engine/club/access'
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
  const clockYear=state?Number(state.date.slice(0,4))-(state.date.slice(5,7)<'07'?1:0):(start==='2026-01-01'?2025:2026)
  const currentYear=Math.max(clockYear,...state?.editions.filter(e=>e.competition.startsWith('UEFA.')&&e.entries).map(e=>seasonYear(e.season))??[])
  const annual=new Map(displayHistory.map(s=>[s.year,s]))
  const currentEditions=state?.editions.filter(e=>e.competition.startsWith('UEFA.')&&seasonYear(e.season)===currentYear&&e.entries)??[]
  const current=annual.get(currentYear)??(currentEditions.length?seasonScores(currentYear,currentEditions,state?.start==='2026-01-01'&&currentYear===2025?januaryOpening:undefined,true,state?.options.qualificationPolicy?{securedBonuses:true}:undefined):undefined)
  const earned:Record<string,number>={}
  for(const s of annual.values())if(end!==undefined&&s.year<=end&&s.year>end-5)for(const [id,n] of Object.entries(s.clubs))earned[id]=(earned[id]??0)+n
  return {history,displayHistory,end,currentYear,annual,current,earned,archiveOnly:!history.length&&!!displayHistory.length,...scores}
}
export function accessView(history:SeasonScores[],entryYear:number,state?:State) {
  const modern=!state||!!state.options.uefaPolicy||!!state.options.domesticPolicy||(state.options.domesticVersion??0)>=2
  const fullFrom=!state||state.options.uefaPolicy||state.start==='2026-07-01'?0:2026
  const order=state?domesticOrder(state.start,state.options,history,entryYear):associationOrder(history,entryYear,fullFrom)
  const referenceComplete=new Set(history.filter(s=>s.year>=fullFrom&&s.year<=entryYear-2&&s.year>entryYear-7).map(s=>s.year)).size===5
  const totals=rolling(history,entryYear-2,{}).associations
  const revised=!!state?.options.qualificationPolicy
  return (revised?order:[...order,'LIE']).map((host,i)=>{
    const plan=revised?annexPlan(host,order,entryYear,state!.options):modern?allocation(i+1):allocations[host]
    const slots=!revised&&host==='LIE'?['co.Q2M']:plan?('slots' in plan?[...plan.slots,plan.cup,...plan.league]:[...plan.champions,plan.cup,...plan.league]):[]
    const historic=revised&&(entryYear===2025||entryYear===2026)?annexRows(entryYear).find(r=>r.host===host):undefined
    return {host,rank:!revised&&host==='LIE'?undefined:i+1,coefficient:historic?Number(historic.coefficient):totals[host],slots,modern,referenceComplete:!!historic||referenceComplete}
  })
}

// Date-based reconstruction, not the order in which users press Simulate.
// Unsupported knockout phases must never replace a regular-season point.
export type HistoryPoint={
  date:string;positions:Record<string,number>;points:Record<string,number>
  played:Record<string,number>;games:Edition['fixtures']
}
export function positionSnapshots(e:Edition,pack?:Pack,state?:State,onlyPrevious=false) {
  if(!e.table?.length||!pack||pack.tier===null)return []
  const year=seasonYear(e.season)
  const rule=state?leagueRulesFor(state.start,year,state.options)[e.competition]:undefined
  const ids=e.table.map(r=>r.club)
  const eligible=new Set(ids)
  const split=rule?.split
  const supportsSplit=!!split&&!!e.splits
  const matches=e.fixtures.filter(f=>f.score&&f.counts&&!f.historicalUnknown&&f.date&&eligible.has(f.home)&&eligible.has(f.away))
  const regular=matches.filter(f=>!f.stage||f.stage==='league')
  const splitGames=supportsSplit?matches.filter(f=>/^split-\d+$/.test(f.stage??'')):[]
  const periods=e.periods?matches.filter(f=>/^(opening|closing)(-top|-bottom)?$/.test(f.stage??'')):[]
  const tracked=[...regular,...splitGames,...periods]
  const dates=[...new Set(tracked.map(f=>f.date!))].sort()
  if(!dates.length)return []
  const original=pack.season===e.season
  const adjustments:Record<string,number>={}
  if(original)for(const [id,r] of Object.entries(pack.standings??{}))if(eligible.has(id))adjustments[id]=r.adjustment
  if(original&&pack.deductions?.length){
    for(const id of Object.keys(adjustments))delete adjustments[id]
    for(const d of pack.deductions)if(eligible.has(d.club))adjustments[d.club]=(adjustments[d.club]??0)+d.delta
  }
  const ranking={...rule,...state?.options.rankings?.[e.competition],...state?.options.regulations?.[e.competition+'/'+e.season]?.ranking}
  const lastMatch=dates.at(-1)!
  // Source totals alone cannot establish a dated sequence. Do not infer
  // missing matches from the difference between the two.
  if(!e.splits&&!e.periods&&e.table.some(r=>r.played>regular.filter(f=>f.home===r.club||f.away===r.club).length))return []
  if(!onlyPrevious&&original)for(const d of pack.deductions??[]){
    if(d.knownBy>dates[0]&&d.knownBy<=(state?.date??lastMatch)&&!dates.includes(d.knownBy))dates.push(d.knownBy)
  }
  dates.sort()
  const snapshots:HistoryPoint[]=[]
  function add(date:string,rows:NonNullable<Edition['table']>){
    const positions=Object.fromEntries(rows.map((r,i)=>[r.club,i+1]))
    const points:Record<string,number>={},played:Record<string,number>={}
    if(!onlyPrevious)for(const r of rows){points[r.club]=r.points;played[r.club]=r.played}
    snapshots.push({date,positions,points,played,games:onlyPrevious?[]:tracked.filter(f=>f.date===date)})
  }
  const saved=state?.editions?.find(g=>g.competition===e.competition&&g.season===e.season)?.phaseTables
  const final=saved?.[e.splits?'split':'league']??e.table
  const useFinal=!e.periods&&(!e.splits||supportsSplit&&split.knockout===undefined&&splitGames.length>0)
    &&(!e.fixtures.some(f=>f.stage&&['playout','relegation','promotion-decider','title'].includes(f.stage))||!!saved?.[e.splits?'split':'league'])
  for(const date of onlyPrevious?dates.slice(-2,-1):dates){
    if(date===dates.at(-1)&&useFinal&&
      (!pack.deductions?.some(d=>original&&d.knownBy>date))){add(date,final);continue}
    const known=original&&pack.deductions?.length?Object.fromEntries(Object.keys(adjustments).map(id=>[id,pack.deductions!.filter(d=>d.club===id&&d.knownBy<=date).reduce((n,d)=>n+d.delta,0)])):adjustments
    const key=e.competition+'/'+e.season
    const before=regular.filter(f=>f.date!<=date)
    let rows=standings(ids,before,known,ranking,state?.seed??0,key)
    if(periods.length){
      const stage=periods.some(f=>f.stage==='closing'&&f.date!<=date)?'closing':'opening'
      const games=periods.filter(f=>f.stage===stage&&f.date!<=date)
      if(!games.length)continue
      rows=standings(ids,games,stage==='opening'?known:{},ranking,state?.seed??0,key+stage)
      if(periods.some(f=>f.stage!.startsWith(stage+'-')&&f.date!<=date)){
        const cut=rows.length/2
        rows=['top','bottom'].flatMap((side,i)=>{
          const group=rows.slice(i*cut,(i+1)*cut),name=stage+'-'+side
          return standings(group.map(r=>r.club),periods.filter(f=>f.stage===name&&f.date!<=date),{},ranking,state?.seed??0,key+name,group,games)
        })
      }
    }
    // Use actual split membership and the engine's carry rules. Never combine
    // different groups into an ordinary round-robin table.
    if(supportsSplit&&splitGames.some(f=>f.date!<=date)){
      let offset=0
      rows=e.splits!.flatMap((members,i)=>{
        const group=rows.filter(r=>members.includes(r.club))
        if(i===split!.knockout){offset+=members.length;return group}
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
          local.order=['coefficient'];delete local.twoClubOrder;local.coefficient=Object.fromEntries(group.map(r=>[r.club,-r.rank]))
        }
        if((policy==='meetings-half'||policy==='meetings-floor')){
          const mutual=standings(members,prior,{},ranking,state?.seed??0,key)
          for(const r of carry)r.points=mutual.find(x=>x.club===r.club)!.points
        }
        if(policy==='half'||policy==='floor'||(policy==='meetings-half'||policy==='meetings-floor')){
          local.order=['rounding',...(local.order??['gd','gf'])]
          local.rounding={}
          for(const r of carry){
            const half=r.points/2
            r.points=policy==='floor'||policy==='meetings-floor'?Math.floor(half):Math.ceil(half)
            local.rounding[r.club]=half-r.points
          }
        }
        const result=standings(members,splitGames.filter(f=>f.stage==='split-'+(i+1)&&f.date!<=date),{},local,state?.seed??0,key,carry,prior)
          .map(r=>({...r,rank:r.rank+offset}))
        offset+=members.length
        return result
      })
    }
    add(date,rows)
  }
  return snapshots
}

// Only break an isolated two-way tie on completed head-to-head criteria.
// Treat changing GD and multi-team mini-tables as undecided. At full time the
// engine's own ordering includes head-to-head, discipline and seeded lots.
type Bounds={best:number;worst:number}
function bounds(rows:NonNullable<Edition['table']>,games:Edition['fixtures'],total:number,win:number,offset?:number,ranking?:Parameters<typeof standings>[3]){
  const result=new Map<string,Bounds>()
  const left=new Map<string,number>(),counts=new Map<string,number>()
  for(const f of games){
    if(f.historicalUnknown||!f.counts)return result
    for(const id of [f.home,f.away]){
      counts.set(id,(counts.get(id)??0)+1)
      if(!f.score)left.set(id,(left.get(id)??0)+1)
    }
  }
  if(rows.some(r=>counts.get(r.club)!==total||offset===undefined&&r.played+(left.get(r.club)??0)!==total)||counts.size!==rows.length)return result
  const start=offset??0
  const max=(r:typeof rows[number])=>r.points+win*(left.get(r.club)??0)
  const order=ranking?.twoClubOrder??ranking?.order
  const criteria=order?.slice(0,ranking?.order?.length??2)??[]
  const firstVariable=criteria.findIndex(c=>!c?.startsWith('head'))
  const locked=criteria.slice(0,firstVariable<0?criteria.length:firstVariable).filter(c=>c!==null)
  const ahead=(a:string,b:string,points:number)=>{
    if(!locked.length||ranking?.priorHeadOnly||rows.some(o=>o.club!==a&&o.club!==b&&o.points<=points&&max(o)>=points))return false
    const meetings=games.filter(f=>f.home===a&&f.away===b||f.home===b&&f.away===a)
    if(!meetings.length||meetings.some(f=>!f.score))return false
    const unresolved:string[][]=[]
    const neutral=standings([a,b],meetings,{}, {...ranking,order:[]})
    const table=standings([a,b],meetings,Object.fromEntries(neutral.map(r=>[r.club,-r.points])),{
      ...ranking,order:locked,twoClubOrder:undefined
    },0,'',[],[],unresolved)
    return !unresolved.length&&table[0].club===a
  }
  rows.forEach((r,i)=>result.set(r.club,left.size?{
    best:start+1+rows.filter(o=>o.club!==r.club&&(o.points>max(r)||o.points===max(r)&&ahead(o.club,r.club,o.points))).length,
    worst:start+1+rows.filter(o=>o.club!==r.club&&(max(o)>r.points||max(o)===r.points&&!ahead(r.club,o.club,r.points))).length
  }:{best:start+i+1,worst:start+i+1}))
  return result
}

export function clinchedRanks(e:Edition,pack:Pack,state?:State){
  const ranks=new Map<string,Bounds>()
  if(!state||!e.table?.length||e.periods||pack.season===e.season&&pack.deductions?.some(d=>d.knownBy>state.date))return ranks
  if(e.fixtures.some(f=>['title','relegation','playout','retention-final'].includes(f.stage??'')&&!f.score))return ranks
  const european=e.competition.startsWith('UEFA.')
  const rule=leagueRulesFor(state.start,seasonYear(e.season),state.options)[e.competition]
  if(!european&&(!rule||rule.provisional||rule.interzone||rule.championship||rule.playout||rule.relegationTie||
      rule.size&&rule.size!==e.table.length))return ranks
  const ranking={...rule,...state.options.rankings?.[e.competition],...state.options.regulations?.[e.competition+'/'+e.season]?.ranking}
  const points=ranking.points??[3,1,0]
  if(points[2]!==0||points[1]<0||points[0]<=0||points[0]<points[1]+Number(!!ranking.shootoutBonus))return ranks
  const split=rule?.split
  if(split){
    if(!e.splits)return ranks
    let offset=0
    for(const [i,ids] of e.splits.entries()){
      const legs=Array.isArray(split.legs)?split.legs[i]:split.legs
      const rows=e.table.filter(r=>ids.includes(r.club))
      if(i!==split.knockout&&legs&&rows.length===ids.length){
        const matches=e.fixtures.filter(f=>f.stage==='split-'+(i+1))
        for(const [id,r] of bounds(rows,matches,(ids.length-1)*legs,points[0],offset))ranks.set(id,r)
      }
      offset+=ids.length
    }
    return ranks
  }
  if(e.splits||european&&e.table.length!==36)return ranks
  const games=e.fixtures.filter(f=>!f.stage||f.stage==='league')
  const total=european?(e.competition==='UEFA.co'?6:8):(e.table.length-1)*(rule.legs??2)
  return bounds(e.table,games,total,points[0],undefined,european?undefined:ranking)
}

const abbreviations:Record<Cup,string>={
  'AFC.elite':'ACLE','AFC.two':'ACL2','AFC.challenge':'ACGL','CAF.cl':'CAFCL','CAF.cc':'CAFCC',
  'CCAF.cc':'CCC','CCAF.central':'CAC','CCAF.caribbean':'CCup','CONM.lib':'LIB','CONM.sud':'SUD',
  'CONM.rec':'REC','OFC.cl':'OCL','OFC.pro':'OFCP'
}
const continentalMark=(code:Cup):TableMark=>({kind:'continental',label:abbreviations[code],title:'Qualified · '+cups[code][0]})

export type TableMark={label:string;title:string;kind:'continental'|'ucl'|'uel'|'uecl'|'up'|'down'|'champion'|'promotion'|'survival'|'direct'|'playoff'|'comparison';provisional?:boolean}
const europeanMark=(entry:string,provisional=false):TableMark=>{
  const label=competitionLabel(entry)
  return {label,title:(provisional?'Provisional league route: ':'Qualified: ')+label,kind:label==='UCL'?'ucl':label==='UEL'?'uel':'uecl',provisional}
}
export function tableMarks(e:Edition,pack:Pack|undefined,packs:Pack[],history:SeasonScores[],state?:State) {
  const marks=new Map<string,TableMark[]>()
  const put=(id:string,m:TableMark)=>{
    const list=marks.get(id)??[]
    const existing=list.findIndex(x=>x.kind===m.kind&&(m.kind!=='continental'||x.label===m.label))
    if(existing<0){list.push(m);marks.set(id,list)}
    else if(list[existing].provisional&&!m.provisional)list[existing]=m
  }
  const year=seasonYear(e.season)
  const finalAccess=!!state?.editions.some(x=>x.competition.startsWith('UEFA.')&&seasonYear(x.season)===year+1&&x.entries)
  if(e.competition.startsWith('USA.')&&pack?.tier){
    if(e.champion)put(e.champion,{label:e.supportersShield===e.champion||e.regularSeasonWinner===e.champion?'C / RS':'C',title:e.supportersShield===e.champion?'MLS Cup and Supporters’ Shield':e.regularSeasonWinner===e.champion?'Champion and regular-season winner':'Playoff champion',kind:'champion'})
    const regular=e.supportersShield??e.regularSeasonWinner
    if(regular&&regular!==e.champion)put(regular,{label:e.supportersShield?'SS':'RS',title:e.supportersShield?'Supporters’ Shield':'Regular-season winner',kind:'champion'})
    return marks
  }
  if(e.periodChampions&&pack?.tier){
    for(const id of new Set(Object.values(e.periodChampions)))if(id){
      const opening=e.periodChampions.opening===id,closing=e.periodChampions.closing===id
      put(id,{label:opening&&closing?'A/C':opening?'A':'C',title:opening&&closing?'Apertura and Clausura champion':opening?'Apertura champion':'Clausura champion',kind:'champion'})
    }
  }else if(e.champion&&pack)put(e.champion,{label:'C',title:e.competition.startsWith('LVA.3.')?'Zone winner':'Champion',kind:'champion'})
  for(const m of e.movements){
    if(m.kind==='qualification'){
      // Actual entry lists supersede domestic nominations, including cup and EPS adjustments.
      if(continental(m.target))put(m.club,continentalMark(m.target))
      else if(!finalAccess&&m.target.startsWith('UEFA.'))put(m.club,europeanMark(m.target,true))
    }else put(m.club,{label:m.kind==='promotion'?'P':'R',title:m.kind==='promotion'?'Promoted':'Relegated',kind:m.kind==='promotion'?'up':'down'})
  }
  if(!pack||!e.table?.length)return marks
  const native=state?.editions.find(g=>g.competition===e.competition&&g.season===e.season)
  if(e.deferred||native?.deferred||state?.settings?.[e.competition]==='database-only')return new Map<string,TableMark[]>()
  // These formats determine admission by distinct phase/playoff outcomes.
  // Do not mark a merged-table rank as an automatic sporting promotion.
  if(playableAmericas161.has(e.competition)){
    for(const id of native?.promoted??[])if(!marks.get(id)?.some(m=>m.kind==='up'))
      put(id,{label:'P?',title:'Sporting qualifier · admission pending',kind:'up',provisional:true})
    return marks
  }
  const clinched=clinchedRanks(e,pack,state)
  if(e.competition.startsWith('UEFA.')){
    for(const [i,row] of e.table.slice(0,24).entries()){
      const rank=clinched.get(row.club)
      if(i<8)put(row.club,{kind:'direct',label:'R16',title:'Round of 16',provisional:!rank||rank.worst>8})
      else put(row.club,{kind:'playoff',label:'PO',title:'Knockout playoff',provisional:!rank||rank.best<=8||rank.worst>24})
    }
    return marks
  }
  if(e.competition==='RUS.Cup'){
    for(const group of e.splits??[]){
      const rows=e.table.filter(r=>group.includes(r.club));
      const games=e.fixtures.filter(f=>f.stage?.startsWith('group-')&&group.includes(f.home));
      const settled=games.length===12&&games.every(f=>f.score);
      rows.forEach(({club},i)=>put(club,{kind:i<2?'direct':i===2?'playoff':'direct',label:i<2?'RPL':i===2?'REG':'OUT',title:i<2?'RPL path playoff':i===2?'Regions path playoff':'Eliminated',provisional:!settled}));
    }
    return marks;
  }
  if(e.competition==='SCO.LeagueCup'){
    const drawn=new Set(e.fixtures.filter(f=>f.stage==='R16').flatMap(f=>[f.home,f.away]))
    for(const group of e.splits??[]){
      const rows=e.table.filter(r=>group.includes(r.club))
      const settled=e.fixtures.filter(f=>f.stage?.startsWith('group-')&&group.includes(f.home))
      rows.forEach(({club},i)=>{
        if(drawn.has(club)||i===0)put(club,{kind:'direct',label:'R16',title:'Round of 16',provisional:!drawn.has(club)&&!(settled.length===10&&settled.every(f=>f.score))})
        else if(i===1&&!drawn.size)put(club,{kind:'comparison',label:'2nd',title:'Best runners-up comparison',provisional:true})
      })
    }
    return marks
  }
  if(pack.tier===null)return marks
  const playoff=new Set(e.fixtures.filter(f=>f.stage?.startsWith('europe-')||f.stage==='play-in').flatMap(f=>[f.home,f.away]))

  if(!e.champion&&!e.periodChampions&&!continental(e.competition))for(const [id,r] of clinched)if(r.worst===1)put(id,{label:'C',title:'Champion · mathematically secured',kind:'champion'})
  // Only issued entries count. A projected pool, a nomination or a place in
  // a future pack does not establish admission. Annual AFC/CAF feeder leagues
  // feed the following July start, just as winter leagues do.
  if(state&&e.complete&&pack.tier===1)for(const next of state.editions){
    const code=next.competition
    if(!continental(code)||next.deferred||!next.globalQualification?.length)continue
    const finish=seasonYear(next.season)+Number(next.season.length>4)
    const plan=packs.find(p=>p.competition===code)?.continental?.access?.find(a=>a.year===finish&&a.competition===code)
    const links=Object.values(plan?.domestic??{}).filter(l=>l.competition===e.competition)
    if(links.length?!links.some(l=>l.season===e.season):seasonYear(next.season)!==year+1)continue
    for(const q of next.globalQualification){
      if(!e.clubs[q.club]||!next.clubs[q.club]||q.knownBy>state.date||plan?.excluded?.includes(q.club)||
        plan?.licensed&&!plan.licensed.includes(q.club))continue
      put(q.club,continentalMark(code))
    }
  }
  if(state&&finalAccess){
    for(const q of qualifiedClubs(state,year+1))if(e.clubs[q.club])
      put(q.club,europeanMark(q.competition))
  }
  // A completed league may still be waiting for cups, UEFA access or the
  // lower division. Do not erase its provisional zones while those settle.
  if(pack.tier===1&&!finalAccess){
    const host=e.competition.split('.')[0]
    const access=accessView(history,year+1,state).find(a=>a.host===host)
    if(access&&host!=='LIE'){
      // Cup slot is not a league slot. League routes may shift after cup,
      // titleholder and performance-spot settlements.
      const plan=state?.options.qualificationPolicy?annexPlan(host,domesticOrder(state.start,state.options,history,year+1),year+1,state.options):access.modern?allocation(access.rank!):allocations[host]
      if(plan){
        const slots='slots' in plan?plan.slots:plan.champions
        const options=state?.options??{}
        const barred=new Set(options.regulations?.['UEFA/'+season(year+1)]?.excluded)
        const eligible=e.table.filter(({club})=>eligibleForEurope(e.clubs[club],club,host,options,barred,(options.domesticVersion??0)>=5))
        const routes=[...slots,...plan.league]
        const contested=host==='ENG'&&(!!options.qualificationPolicy||packs.some(p=>p.competition==='ENG.EFL'))||(hasEuropeanPlayoff(host,year)&&!(options.qualificationPolicy==='annex-v3'&&host==='GIB'&&year<2026))||(options.qualificationPolicy==='annex-v2'||options.qualificationPolicy==='annex-v3')&&contestedDomesticRoute(host,year,eligible.map(r=>r.club),undefined,undefined,options.qualificationPolicy==='annex-v3')
        if(contested&&routes.at(-1)?.startsWith('co.'))routes.pop()
        routes.forEach((slot,i)=>{
          const row=eligible[i]
          if(!row||playoff.has(row.club))return
          const rank=clinched.get(row.club)
          const settledAllocation=access.referenceComplete||!!state&&(!state.packs.some(p=>p.competition.startsWith('UEFA.'))||year-1<seasonYear(state.start))
          const decision=options.regulations?.[e.competition+'/'+e.season]?.qualificationNomination
          const verifiedLocal=localSelectorApproved(host,year+1,options)||!!decision?.source?.trim()
          // Only the top competition cannot be upgraded by a cup, EPS,
          // titleholder award or redistribution. Other destinations await entry.
          const guarantee=rank?(options.qualificationPolicy
            ?access.referenceComplete&&verifiedLocal&&'slots' in plan?minimumLeagueCompetition(plan,rank.worst,contested):undefined
            :settledAllocation?routes[rank.worst-1]:undefined):undefined
          const guaranteed=!!guarantee&&competitionLabel(guarantee)==='UCL'&&competitionLabel(slot)==='UCL'
          put(row.club,europeanMark(slot,!guaranteed))
        })
      }
    }
  }
  const rules=leagueRulesFor(state?.start??pack.start,year,state?.options??{domesticVersion:defaultDomesticVersion})
  // Partial/deferred opening fields can delay a one-time contraction or
  // expansion. Display the rule for the edition actually being played.
  if(state?.options.domesticPolicy==='selective-v9'){
    const size=(code:string)=>state.editions.find(g=>g.competition===code&&g.season===e.season)?.table?.length??0
    if(!state.options.leagues?.['EGY.1']&&!state.options.leagues?.['EGY.2'])egyptFields(rules,size('EGY.1'),size('EGY.2'))
    if(!state.options.leagues?.['KOR.1']&&!state.options.leagues?.['KOR.2'])koreaFields(rules,size('KOR.1'),size('KOR.2'))
  }
  const available=state?packs.map(p=>p.competition):Object.keys(rules)
  const route=rules[e.competition]?.promotion
  const regulation=state?.options.regulations?.[e.competition+'/'+e.season]
  const reserve=(id:string)=>!!state&&(!!state.options.reserveParents?.[id]||
    reserveRulesEnabled(state.options)&&reserveTeam(e.clubs[id],state.options))
  const settled=(kind:'promotion'|'relegation')=>e.movements.some(m=>m.kind===kind)
  const divisions=state?.editions.filter(g=>g.season===e.season)??[]
  const outcomes=playoffOutcomes(e,divisions,rules,state)
  if(route&&available.includes(route.to)&&!settled('promotion')){
    // Apply the same parent, sibling and licensing checks as the exchange.
    // Current locations can still change, so never prove a dependent route.
    const uncertain=e.table.some(r=>reserve(r.club)&&reserveTierAllowed(e.clubs[r.club],route.to,state?.options,e.season))
    const calendar=uncertain&&native&&state?new Calendar(state):undefined
    const fields=new Map(divisions.filter(g=>g.table).map(g=>[g.competition,g.table!.map(r=>r.club)]))
    const eligible=e.table.filter(({club})=>!regulation?.excluded?.includes(club)&&!regulation?.forceDown?.includes(club)&&
      (!state||!reserve(club)||!!calendar&&!!native&&promotable(calendar,native,club,route.to,fields)))
    const n=route.automatic
    const places=route.survivalPool?2:route.includeIncumbent?3:route.ladder??route.playoff??route.challenges??Number(!!route.challenge)
    eligible.forEach(({club},i)=>{
      const rank=clinched.get(club)
      const safe=!uncertain&&!route.combined&&!!rank
      if(outcomes.has(club))return
      if(native?.promoted?.includes(club)||i<n){
        const confirmed=!!native?.promoted?.includes(club)||safe&&rank.worst<=n
        const expansionPlace=(route.expansion??0)>0&&i>=Math.max(0,n-route.expansion!)
        put(club,{label:'P',title:expansionPlace?'Projected promotion · one-time league expansion':'Automatic promotion',kind:'up',provisional:!confirmed})
      }else if(route.combined==='champions'){
        if(club===(e.champion??e.table![0].club))put(club,{label:'P',title:'Champion promotion · subject to eligibility',kind:'up',provisional:true})
      }else if(route.combined){
        // Show rank-based comparisons only. Dutch period winners and champion-only
        // routes depend on the actual draw or champion, not a fixed rank cutoff.
        const end={runners:2,regionalTie:1,bestEight:6,cross:5,national:11,
          scotland:1,poland:2,swiss:3,hungary:1,latvia:2,portugal:4,
          dutch:0,moldova:2,estonia:2,champions:0,bulgaria:0,groupFinal:3,afcGroupRunners:2,afcSaudi:2,ukraine:2}[route.combined]
        // Serie C seeds enter later rounds. A bye is still a live place.
        const seeded=route.combined==='national'&&outcomes.size>0&&i<10
        if(seeded||i<end&&!outcomes.size)put(club,{label:'Pl',title:seeded?'Promotion playoff':'Regional playoff comparison',kind:'promotion',provisional:!seeded})
      }else if(i<n+places&&!route.periods&&(!native?.complete||route.challenge||route.challenges||route.includeIncumbent)){
        const drawn=Array.from(outcomes.values()).some(status=>status==='promotion')
        const confirmed=drawn||safe&&!route.automaticGap&&eligible.length===e.table!.length&&rank.best>n&&rank.worst<=n+places
        put(club,{label:'Pl',title:'Promotion playoff',kind:'promotion',provisional:!confirmed})
      }
    })
  }
  if(/^GRE\.3\.\d+$/.test(e.competition)&&state&&regionalPolicy(state.options.domesticPolicy)){
    const upper=divisions.filter(g=>g.competition==='GRE.2'||g.competition.startsWith('GRE.2.'))
    const admissions=upper.flatMap(g=>g.feederDecision?.admitted??[])
    const playoffField=upper.flatMap(g=>Object.entries(g.phaseTables??{}).filter(([stage])=>stage.startsWith('gamma-promotion-')).flatMap(([,rows])=>rows.map(r=>r.club)))
    for(const [i,{club}] of e.table.entries()){
      if(admissions.includes(club))put(club,{label:'P',title:'Promoted',kind:'up'})
      else if(!admissions.length&&(playoffField.includes(club)||!playoffField.length&&i<2))
        put(club,{label:'Pl',title:i===1&&!playoffField.length?'Best runners-up comparison':'Promotion playoff',kind:'promotion',provisional:!playoffField.includes(club)})
    }
  }
  // Project fixed exchanges from the entire pyramid, even in a standings preview.
  // A shared draw contributes its winners once, not once per regional group.
  const regionalFeeders=Object.keys(rules).filter(code=>rules[code].promotion?.to===e.competition)
  const feederDeferred=divisions.some(g=>regionalFeeders.includes(g.competition)&&g.deferred)
  const downTitle=feederDeferred?'Projected relegation zone (lower-tier standings unavailable)':'Direct relegation'
  let down=0,playouts=0
  // The sporting zone is still defined when historical lower-tier scores are
  // unavailable. Do not treat that provisional zone as a settled exchange.
  const routes=regionalFeeders.map(code=>rules[code].promotion!)
  const shared=routes.filter(r=>r.combined)
  // Count the shared draw once, using the same winner/challenger quotas as
  // regionalPlayoffs and federationDraw. Do not infer dynamic admission pools.
  if(shared.length||routes.length>1){
    const mode=shared[0]?.combined
    const count=shared.length
    const extra: [number,number]|undefined=!mode?[0,0]:
      mode==='champions'?[count,0]:
      mode==='regionalTie'&&count===2||mode==='groupFinal'&&count===2||mode==='afcGroupRunners'&&count===2?[1,0]:
      mode==='afcSaudi'&&count===2?[3-routes.reduce((n,r)=>n+r.automatic,0),0]:
      (mode==='cross'||mode==='bestEight')&&count===2||mode==='swiss'&&count===3||mode==='hungary'&&count===4||mode==='latvia'&&count===2?[2,0]:
      mode==='national'&&count===3?[1,0]:
      mode==='bulgaria'&&count===4?[1,1]:
      (mode==='runners'||mode==='estonia')&&count===2||mode==='scotland'&&(count===2||count===3)?[0,1]:
      mode==='poland'&&count===4?[0,2]:
      mode==='portugal'&&count===2?[2,1]:undefined
    if(extra&&shared.every(r=>r.combined===mode)){
      down=extra[0]+routes.reduce((n,r)=>n+promotionPlaces(r)-(r.expansion??0),0)
      playouts=extra[1]+routes.reduce((n,r)=>n+(r.challenges??Number(!!(r.challenge||r.includeIncumbent))),0)
    }
  }
  const playout=rules[e.competition]?.playout
  if(playout&&e.table.length>playout.bottom){
    const cut=e.table.length-playout.bottom
    const noTie=native?.complete&&!e.fixtures.some(f=>f.stage==='playout')&&e.table[cut-1].points-e.table[cut].points>playout.gap
    down=playout.bottom-Number(!noTie);playouts=noTie?0:2
  }
  // Sporting zones can exist even when the deeper playable field or licence
  // decisions are unavailable. These are provisional, never invented exchanges.
  if(e.competition==='CRO.3'){down=2;playouts=1}
  if(/^GRE\.2(?:\.[ab])?$/.test(e.competition)&&regionalPolicy(state?.options.domesticPolicy)){down=4;playouts=0}
  if(/^ESP\.3\./.test(e.competition)){down=5;playouts=0}
  if(/^ITA\.3\./.test(e.competition)){down=1;playouts=4}
  if(/^ALB\.3\./.test(e.competition)){down=1;playouts=1}
  if(/^ENG\.[67]\./.test(e.competition)){down=4;playouts=0}
  if(e.competition==='UKR.2'&&regionalFeeders.length===2&&regionalFeeders.every(code=>rules[code].promotion?.combined==='ukraine')){down=2;playouts=2}
  if(e.competition==='TUR.3.red'||e.competition==='TUR.3.white'){
    down=year===2025?(e.competition.endsWith('.red')?2:4):3
  }
  // Oberliga admissions before the transition assume a balanced regional
  // exchange. Actual incoming clubs can move the cutoff (see oberliga.ts).
  if(regionalliga.includes(e.competition)&&!regulation?.feederEntrants&&
    (!state||(year===2027?auditedPolicy:regionalPolicy)(state.options.domesticPolicy))){
    if(year<2027){
      down=[3,4,4,2,2][regionalliga.indexOf(e.competition)]
      if(e.competition==='GER.4.bayern')playouts=2
    }else if(year===2027){
      // A playoff win can save one additional club. Project only automatic exits.
      const promoted=native?.promoted?.length??route?.automatic??0
      down=e.table.length-transitionQuotas[regionalliga.indexOf(e.competition)]-promoted
    }else if(e.table.length===20)down=4
  }
  // Serie D's 18-club format has two direct relegations and two
  // one-leg play-outs involving ranks 13–16. Eight points waive a tie.
  const serieD=e.competition.startsWith('ITA.4.')&&e.table.length===18&&(!state||state.options.domesticPolicy==='selective-v9')
  if(serieD){down=2;playouts=4}
  const configuredSporting=sportingRelegation(e.competition,year,e.table.length,regulation?.feederExpansion===true)
  const sporting=configuredSporting&&!regionalFeeders.some(code=>!rules[code].promotion?.combined)&&!playout?configuredSporting:undefined
  // Sporting rules are independent of missing playable feeders.
  if(sporting){down=sporting.direct;playouts=sporting.playoff??0}
  const conditional=sporting?.conditional??0
  if(down+playouts+conditional>0&&down>=0&&down+playouts+conditional<e.table.length&&!settled('relegation')&&!native?.feederDecision){
    const ties=e.fixtures.filter(f=>f.stage?.startsWith('oberliga-bayern-'))
    const participants=new Set(ties.flatMap(f=>[f.home,f.away]))
    const cut=ties.length?e.table.reduce((last,r,i)=>participants.has(r.club)?i+1:last,0)||e.table.length:e.table.length-down
    e.table.forEach(({club},i)=>{
      if(outcomes.has(club)||marks.get(club)?.some(m=>m.kind==='up'))return
      if(serieD&&native?.complete&&i>=12&&i<=15){
        const hi=Math.min(i,27-i),lo=Math.max(i,27-i)
        if(e.table![hi].points-e.table![lo].points>=8){
          if(i===lo)put(club,{label:'R',title:'Sporting relegation: eight-point play-out waiver',kind:'down',provisional:true})
          return
        }
      }
      if(!ties.length&&i>=cut-playouts&&i<cut)
        put(club,{label:'Pl',title:e.competition==='CRO.3'?'Relegation playoff · regional eligibility pending':'Relegation playoff',kind:'survival',provisional:!ties.length})
      else if(!ties.length&&i>=cut-playouts-conditional&&i<cut-playouts)
        put(club,{label:'R?',title:sporting?.title??'Conditional relegation · dependent on regional or licence decisions',kind:'survival',provisional:true})
      else if(i>=cut)put(club,{label:'R',title:e.competition==='CRO.3'
        ?i===cut?'Projected relegation · conditional reprieve possible':'Projected direct relegation · regional admissions unavailable'
        :downTitle,kind:'down',provisional:true})
    })
  }
  if(regionalFeeders.length===1&&!shared.length&&!native?.feederDecision&&!playout){
    const feeder=regionalFeeders[0],r=rules[feeder].promotion!
    if(r.koreanExpansion&&!divisions.some(g=>g.competition===feeder&&g.deferred)){
      const military=e.table.find(row=>e.clubs[row.club]?.name==='Gimcheon Sangmu')?.club
      const bottom=e.table.at(-1)?.club
      if(military&&!settled('relegation')){
        put(military,{label:'R',title:'Mandatory relegation after the residency agreement',kind:'down'})
        if(bottom&&bottom!==military)put(bottom,{label:'RP',title:'Conditional relegation playoff',kind:'survival',provisional:true})
      }
    }else if(!r.combined){
      const count=promotionPlaces(r)-(r.expansion??0)
      const challenges=r.challenges??Number(!!(r.challenge||r.includeIncumbent))
      const lower=divisions.find(g=>g.competition===feeder)
      const safe=available.includes(feeder)&&!lower?.deferred&&!state?.options.regulations?.[feeder+'/'+e.season]?.excluded?.length&&!rules[feeder].provisional&&!regulation?.forceDown?.length&&!e.table.some(row=>reserve(row.club))
      const eligibleDown=e.table.filter(({club})=>!protectedMovementClub(state?.options,e.competition,year,club))
      const cut=eligibleDown.length-count
      eligibleDown.forEach(({club},i)=>{
        if(outcomes.has(club)||marks.get(club)?.some(m=>m.kind==='down'))return
        const rank=clinched.get(club)
        if(!settled('relegation')&&i>=cut)
          put(club,{label:'R',title:downTitle,kind:'down',provisional:!(safe&&rank&&rank.best>cut)})
        else if(!settled('relegation')&&i>=cut-challenges&&i<cut)
          put(club,{label:'Pl',title:'Relegation playoff',kind:'survival',provisional:!(safe&&rank&&rank.best>cut-challenges&&rank.worst<=cut)})
      })
    }
  }
  if(e.competition==='BEL.2'&&year===2025&&!settled('relegation')&&!native?.feederDecision){
    const senior=e.table.filter(r=>!reserveTeam(e.clubs[r.club],state?.options??{}))
    for(const row of senior.slice(-2))if(!outcomes.has(row.club))
      put(row.club,{label:'R',title:'Projected senior-team relegation · U23 quota',kind:'down',provisional:true})
  }
  if(e.competition==='NED.2'&&!settled('relegation')&&!native?.feederDecision){
    const last=e.table.filter(r=>reserveTeam(e.clubs[r.club],state?.options??{})).at(-1)
    const rank=last?e.table.indexOf(last)+1:0
    if(last&&rank>=11&&!outcomes.has(last.club))put(last.club,{label:'R?',title:rank>=19?'Conditional reserve relegation · eligible challenger required':'Conditional reserve survival playoff',kind:'survival',provisional:true})
  }
  if(e.competition==='NED.3'&&!settled('relegation')&&!native?.feederDecision){
    const senior=e.table.filter(r=>!reserveTeam(e.clubs[r.club],state?.options??{}))
    for(const [i,row] of senior.slice(-3).entries())if(!outcomes.has(row.club))
      put(row.club,{label:i===2?'R':'Pl',title:i===2?'Direct senior-team relegation':'Senior-team relegation playoff',kind:i===2?'down':'survival',provisional:true})
  }
  if(/^NED\.4\.[ab]$/.test(e.competition)&&!settled('relegation')&&!native?.feederDecision){
    const senior=e.table.filter(r=>!reserveTeam(e.clubs[r.club],state?.options??{}))
    for(const [i,row] of senior.slice(-4).entries())if(!outcomes.has(row.club))
      put(row.club,{label:i>=2?'R':'Pl',title:i>=2?'Projected relegation':'Relegation playoff',kind:i>=2?'down':'survival',provisional:true})
  }
  if(/^POR\.3\.[ab]$/.test(e.competition)&&!settled('relegation')&&!native?.feederDecision){
    const retention=native?.phaseTables?.retention
    for(const row of (retention??e.table).slice(-2))if(!outcomes.has(row.club))
      put(row.club,{label:'R',title:retention?'Projected retention-group relegation':'Projected relegation · retention phase pending',kind:'down',provisional:true})
  }
  if(e.competition==='CHN.3'&&!settled('relegation')&&!native?.feederDecision){
    const phases=native?.phaseTables
    for(const stage of ['retention-a','retention-b'])for(const row of phases?.[stage]?.slice(-2)??[])
      if(!outcomes.has(row.club))put(row.club,{label:'R',title:'Projected relegation · retention group',kind:'down',provisional:true})
  }
  if(e.competition==='ROU.2'&&auditedPolicy(state?.options.domesticPolicy)&&!settled('relegation')&&!native?.feederDecision){
    const groups=e.splits??rules[e.competition]?.split?.positions?.map(positions=>positions.map(rank=>e.table![rank-1]?.club).filter(Boolean))
    for(const group of groups?.slice(1)??[]){
      const rows=e.table.filter(r=>group.includes(r.club))
      for(const [i,row] of rows.slice(-3).entries())if(!outcomes.has(row.club))
        put(row.club,{label:i?'R':'Pl',title:i?'Projected relegation':'Relegation playoff',kind:i?'down':'survival',provisional:true})
    }
  }
  if(!settled('relegation')&&native?.feederDecision){
    for(const club of native.feederDecision.relegated)if(!outcomes.has(club))
      put(club,{label:'R',title:'Projected relegation · feeder admission pending',kind:'down',provisional:true})
    const club=native.feederDecision.playoffClub
    if(club&&!outcomes.has(club))put(club,{label:'Pl',title:'Relegation playoff',kind:'survival',provisional:true})
  }
  // South American feeder pools use aggregate and historical average-point
  // rules rather than generic promotion numbers. Keep projected status
  // provisional until the engine records the actual exchange.
  if(southTop(e.competition)&&!settled('relegation')&&e.table.some(r=>r.played>0)){
    const down=southRelegationCandidates(e.competition,e.table.map(r=>r.club),[{...e,phaseTables:native?.phaseTables},...state?.editions.filter(d=>d.season!==e.season)??[]],year)
    for(const id of down)if(!outcomes.has(id))put(id,{label:'R',title:'Projected relegation (aggregate or average-points rule)',kind:'down',provisional:true})
    if(e.competition==='BOL.1'){const id=e.table.at(-2)?.club;if(id&&!outcomes.has(id))put(id,{label:'Pl',title:'Relegation playoff',kind:'survival',provisional:true})}
  }
  // Recorded exchanges override sporting results (e.g. withdrawals).
  // Never reorder or mutate the saved table when a tie finishes.
  for(const [club,status] of outcomes){
    if(marks.get(club)?.some(m=>m.kind==='up'||m.kind==='down'))continue
    if(native?.promoted?.includes(club)||status==='up')put(club,{kind:'up',label:'P',title:'Promoted'})
    else if(status==='down')put(club,{kind:'down',label:'R',title:'Relegated'})
    else if(status!=='neutral')put(club,{kind:status,label:'Pl',title:status==='promotion'?'Promotion playoff':'Relegation playoff'})
  }
  return marks
}
