import { protectedMovementClub, reviewedSemifinalSeeds } from './movement161'
import {settleSouth} from './southLeague'
import argentinaFeeder from './americasArgentinaFeeder161.json'
import {regionalPolicy,feederPolicy,auditedPolicy,playoffPolicy,revisedFederations,federationPolicy} from './federations'
import { Calendar, day, warning } from './calendar'
import { check,randomFor,strength,shuffle } from './match'
import {rememberTable} from './phases'
import {poolPlaces} from './pools'
import { roundRobin, standings, unique } from './formats'
import type { Edition, LeagueRule, Promotion } from './types'

import { estonianBoundary, estonianExchange } from './estonia'
import { parent, promotable, senior } from './eligibility'
import {dutchReserveExchange} from './dutchReserves'
import {reserveMinimumTier,reserveLevel,reserveRulesEnabled,reserveTeam,reserveTierAllowed,tierNumber} from './reserveRules'
import {limitSecondTeams,reserveExits,holdConflictingAdmissions} from './reserveExchange'
import {multiExchange} from './multiExchange'
import {portugalFourthExchange} from './portugalFourth'
import {belgiumExchange} from './belgium161'
import {czechJulyRedraw} from './czechJuly'
import { regionalPlayoffs,englishPyramid } from './regional'
import {afcExchange} from './afcDomestic'

// FSGC art. on the national championship. The regular-season winner
// keeps the title. Seed advantage ends before the two placement finals.
function sanMarino(cal:Calendar,e:Edition,date:string){
  const rows=e.table!,ids=rows.map(r=>r.club)
  const order=(a:string,b:string)=>ids.indexOf(a)-ids.indexOf(b)
  function ties(stage:string,pairs:string[][],offset:number,legs:number){
    const results=pairs.map(([a,b],i)=>cal.tie(e,stage,a,b,day(date,offset),legs,true,
      stage+'.'+i,day(date,offset+4),false,order(a,b)<0?a:b,true))
    if(results.every(r=>!!r))return results as {winner:string;loser:string}[]
  }
  const first=ties('placement-preliminary',[[ids[7],ids[10]],[ids[8],ids[9]]],0,1)
  if(!first)return false
  const [high,low]=first.map(r=>r.winner).sort(order)
  const q=ties('placement-QF',[[ids[1],low],[ids[4],ids[5]],[ids[3],ids[6]],[ids[2],high]],5,2)
  if(!q)return false
  const semis=ties('placement-SF',[[q[0].winner,q[1].winner],[q[2].winner,q[3].winner]],13,2)
  if(!semis)return false
  const [a,b]=semis
  const fourth=cal.tie(e,'placement-fourth',a.loser,b.loser,day(date,21),1,true)
  const final=cal.tie(e,'placement-final',a.winner,b.winner,day(date,21),1,true)
  if(!fourth||!final)return false
  const placed=[final.winner,final.loser,fourth.winner,fourth.loser]
  const ranking=[ids[0],...placed,...ids.slice(1).filter(id=>!placed.includes(id))]
  e.table=ranking.map((id,i)=>({...rows.find(r=>r.club===id)!,rank:i+1}))
  e.continentalWinner=final.winner
  return true
}

export function finishOrder(cal: Calendar, e: Edition, rule: LeagueRule, date: string, unresolved?:string[][]) {
  const rows = e.table!
  if(e.competition==='ROU.2'&&auditedPolicy(cal.input.options.domesticPolicy)&&e.splits?.length===3){
    // FRF: sixth in each playout group contests the last survival spot.
    const [a,b]=e.splits.slice(1).map(group=>rows.filter(r=>group.includes(r.club))[5].club)
    const result=cal.tie(e,'retention-final',a,b,date,2)
    if(!result)return false
    if(feederPolicy(cal.input.options.domesticPolicy)){
      const bottom=e.splits.slice(1).flatMap(group=>rows.filter(r=>group.includes(r.club)).slice(-2).map(r=>r.club))
      e.feederDecision={from:'ROU.3',relegated:[...bottom,result.loser],admitted:[]}
    }else warning(e,'Liga 3 replacements unavailable. Survival result recorded without a field exchange.')
  }
  if(rule.championship==='placement')return sanMarino(cal,e,date)
  if(rule.championship==='greekTie'){
    // KAP art. 20. Resolve the title first, then the last eligible promotion place.
    const leaders=unresolved?.find(group=>group.includes(rows[0].club))
    if(leaders?.length===2){
      const result=cal.tie(e,'title',leaders[0],leaders[1],date,1,true)
      if(!result)return false
      if(result.winner!==rows[0].club)[rows[0],rows[1]]=[rows[1],rows[0]]
    }else if(leaders){
      const games=roundRobin(leaders,1).flatMap((pairs,i)=>pairs.map(pair=>cal.game(e,{
        ...pair,stage:'title-pool',neutral:true,round:i+1,date:day(date,3*i)
      })))
      const ranked=standings(leaders,games,{},rule,cal.input.seed,e.competition+e.season)
      rememberTable(e,'title-pool',ranked)
      if(games.some(f=>!f.score))return false
      rows.splice(0,leaders.length,...ranked.map(r=>rows.find(row=>row.club===r.club)!))
    }
    if(rule.promotion?.automatic===2&&regionalPolicy(cal.input.options.domesticPolicy)){
      const eligible=rows.filter(r=>promotable(cal,e,r.club,'GRE.1')).map(r=>r.club)
      const tied=unresolved?.find(g=>g!==leaders&&g.includes(eligible[1])&&g.includes(eligible[2]))
      if(tied){
        const ids=eligible.filter(id=>tied.includes(id))
        let ranked:string[]
        if(ids.length===2){
          const result=cal.tie(e,'promotion-decider',ids[0],ids[1],date,1,true)
          if(!result)return false
          ranked=[result.winner,result.loser]
        }else{
          const games=roundRobin(ids,1).flatMap((pairs,i)=>pairs.map(pair=>cal.game(e,{
            ...pair,stage:'promotion-decider',neutral:true,round:i+1,date:day(date,3*i)
          })))
          const table=standings(ids,games,{},rule,cal.input.seed,e.competition+e.season)
          rememberTable(e,'promotion-decider',table)
          if(games.some(g=>!g.score))return false
          ranked=table.map(r=>r.club)
        }
        const positions=ids.map(id=>rows.findIndex(r=>r.club===id))
        const ordered=ranked.map(id=>rows.find(r=>r.club===id)!)
        positions.forEach((pos,i)=>rows[pos]=ordered[i])
      }
    }
  }
  if(rule.championship==='titlePool') {
    // LFF II B §§9.8–9.9. These matches determine places without
    // changing the original points, goal totals or promotion cut.
    const leaders=rows.filter(r=>r.points===rows[0].points)
    let ranked=leaders
    let decider=date
    if(leaders.length>2) {
      const ids=leaders.map(r=>r.club)
      const rounds=roundRobin(ids,1)
      const games=rounds.flatMap((pairs,i)=>pairs.map(pair=>cal.game(e,{
        ...pair,stage:'title-pool',round:i+1,date:day(date,i*3)
      })))
      if(games.some(g=>!g.score)) return false
      ranked=standings(ids,games,{},rule,cal.input.seed,e.competition+e.season)
      if(cal.input.options.domesticPolicy?.startsWith('selective-'))rememberTable(e,'title-pool',ranked)
      decider=day(date,rounds.length*3)
    }
    for(let i=0;i<ranked.length;) {
      const count=ranked.filter(r=>r.points===ranked[i].points).length
      if(count===2) {
        const result=cal.tie(e,'title',ranked[i].club,ranked[i+1].club,decider,1,true)
        if(!result) return false
        if(result.winner!==ranked[i].club) [ranked[i],ranked[i+1]]=[ranked[i+1],ranked[i]]
      } else if(count>2) warning(e,'Unresolved multi-way title pool tie. Regular ranking criteria applied.')
      i+=count
    }
    rows.splice(0,leaders.length,...ranked.map(r=>leaders.find(l=>l.club===r.club)!))
  }
  if(rule.championship==='neutralSix'){
    // Jamaican national playoff: third versus sixth and fourth versus fifth.
    // The two regular-season leaders enter the semifinals.
    const quarters=cal.round(e,'title-QF',[{home:rows[2].club,away:rows[5].club},{home:rows[3].club,away:rows[4].club}],date,2,true)
    if(!quarters)return false
    const pairs=[{home:rows[0].club,away:quarters[1]},{home:rows[1].club,away:quarters[0]}]
    const semis=cal.round(e,'title-SF',pairs,day(date,10),2,true)
    if(!semis)return false
    const losers=pairs.flatMap(p=>[p.home,p.away]).filter(id=>!semis.includes(id))
    const third=cal.tie(e,'title-third',losers[0],losers[1],day(date,20),1,true)
    const final=cal.tie(e,'title-final',semis[0],semis[1],day(date,20),1,true)
    if(!third||!final)return false
    e.champion=final.winner
  }
  if(rule.championship==='seededFour'){
    // CPL Shield belongs to the regular table; the playoff champion is
    // separate. The lower seed hosts the first leg and the higher seed the final.
    const winners=cal.round(e,'title-SF',[0,1].map(i=>({home:rows[3-i].club,away:rows[i].club})),date,2)
    if(!winners)return false
    const [home,away]=winners.slice().sort((a,b)=>rows.findIndex(r=>r.club===a)-rows.findIndex(r=>r.club===b))
    const final=cal.tie(e,'title-final',home,away,day(date,14),1)
    if(!final)return false
    e.champion=final.winner
  }
  if (rule.championship === 'four') {
    const winners = cal.round(e, 'title-SF', [0, 1].map(i => ({ home: rows[i].club, away: rows[3-i].club })), date, 1, true)
    if (!winners) return false
    const final = cal.tie(e, 'title-final', winners[0], winners[1], day(date, 7), 1, true)
    if (!final) return false
    const four = rows.slice(0, 4)
    const order = [final.winner, final.loser, ...four.map(r => r.club).filter(c => !winners.includes(c))]
    rows.splice(0, 4, ...order.map(id => four.find(r => r.club === id)!))
  }
  if (rule.playout) {
    const cut=rows.length-rule.playout.bottom
    const high=rows[cut-1], low=rows[cut]
    if (high.points-low.points<=rule.playout.gap) {
      const prefer=high.points===low.points?undefined:high.club
      const result=cal.tie(e,'playout',low.club,high.club,date,2,false,undefined,undefined,false,prefer,!!prefer)
      if (!result) return false
      if (result.winner===low.club) [rows[cut-1],rows[cut]]=[low,high]
    }
  }
  // Premier League single-game decider for otherwise inseparable pairs
  // at the title or relegation cut. Larger ties require a separate ruling.
  if(cal.c45 && e.competition==='ENG.1') for(const cut of [1,rows.length-3]) {
    const a=rows[cut-1], b=rows[cut]
    const same=rows.filter(r=>r.points===a.points && r.gd===a.gd && r.gf===a.gf)
    if(same.length!==2 || !same.includes(b)) continue
    const ids=[a.club,b.club]
    const mutual=standings(ids,e.fixtures.filter(g=>g.stage==='league' && ids.includes(g.home)&&ids.includes(g.away)))
    if(mutual[0].points!==mutual[1].points || mutual[0].awayGoals!==mutual[1].awayGoals) continue
    const result=cal.tie(e,cut===1?'title':'relegation',a.club,b.club,date,1,true)
    if(!result) return false
    if(result.winner===b.club) [rows[cut-1],rows[cut]]=[b,a]
  }
  const cuts = []
  if (rule.championship === 'tie') cuts.push(1)
  if (rule.relegationTie) cuts.push(rows.length - rule.relegationTie)
  for (const cut of cuts) {
    const a = rows[cut - 1], b = rows[cut]
    const kazakh=e.competition==='KAZ.2'&&revisedFederations(cal.input.options.domesticPolicy)
    if (a.points !== b.points || kazakh&&rows[2]?.points===a.points) continue
    const result = cal.tie(e, cut === 1 ? 'title' : 'relegation', cut === 1 ? a.club : b.club, cut === 1 ? b.club : a.club, date, cut === 1 ? 1 : 2,
      kazakh, undefined, undefined, !kazakh)
    if (!result) return false
    if (result.winner === b.club) [rows[cut - 1], rows[cut]] = [b, a]
  }
  rows.forEach((r, i) => { r.rank = i + 1 })
  return true
}

function bracket(cal: Calendar, e: Edition, route: Promotion, ids: string[], date: string) {
  const { playoff, semiLegs = 2, finalLegs = 1, higherSeed } = route
  check(playoff === 4 || playoff === 5 || playoff === 6, 'Invalid playoff format')
  check(ids.length >= playoff, 'Insufficient playoff entrants')
  const field = ids.slice(0, playoff)
  function seeded(stage: string, a: string, b: string, offset: number, legs: number, neutral = false) {
    const [high, low] = ids.indexOf(a) < ids.indexOf(b) ? [a, b] : [b, a]
    const level=route.equalFinalExtraTime && stage==='promotion-final' &&
      e.table!.find(r=>r.club===high)!.points===e.table!.find(r=>r.club===low)!.points
    const direct = higherSeed === 'aggregate' && (legs === 2 || route.rankDraw90) && !level
    return cal.tie(e, stage, legs === 1 ? high : low, legs === 1 ? low : high, day(date, offset), legs,
      neutral, stage + '.' + high, undefined, false, higherSeed && !level ? high : undefined, direct)?.winner
  }
  if (playoff === 5) {
    const winners = [1, 2].map(i => seeded('eliminator', field[i], field[5-i], 0, 1))
    if (!winners[0] || !winners[1]) return
    const finalist = seeded('promotion-SF', winners[0], winners[1], 6, 2)
    if (finalist) return seeded('promotion-final', field[0], finalist, 18, 1, true)
    return
  }
  // Keep C2's round references, neutral final and date for the
  // original four/six-team path. Only rank-decided ties need a preference.
  if (playoff === 6) {
    const winners = route.eliminatorLegs===2 ?
      [2,3].map(i=>seeded('eliminator',field[i],field[7-i],0,2)) : higherSeed ?
      [2, 3].map(i => seeded('eliminator', field[i], field[7-i], 0, 1)) :
      cal.round(e, 'eliminator', [{ home: field[2], away: field[5] }, { home: field[3], away: field[4] }], date)
    if (!winners?.[0] || !winners[1]) return
    // EFL 2026/27: third plays the lowest remaining seed, fourth the highest.
    field.splice(2, 4, ...reviewedSemifinalSeeds(cal.input.options,e.competition,Number(e.season.slice(0,4)),ids,[winners[0],winners[1]]))
  }
  const pairs = [0, 1].map(i => semiLegs === 2 ? { home: field[3-i], away: field[i] } : { home: field[i], away: field[3-i] })
  const finalists = route.eliminatorLegs===2 ?
    [0,1].map(i=>seeded('promotion-SF',field[i],field[3-i],11,2)) : higherSeed ? [0, 1].map(i => seeded('promotion-SF', field[i], field[3-i], 6, semiLegs)) :
    cal.round(e, 'promotion-SF', pairs, day(date, 6), semiLegs)
  if (!finalists?.[0] || !finalists[1]) return
  if (!higherSeed && finalLegs === 1 && !route.homeFinal)
    return cal.tie(e, 'promotion-final', finalists[0], finalists[1], day(date, 21), 1, true)?.winner
  return seeded('promotion-final', finalists[0], finalists[1], route.eliminatorLegs===2?22:18, finalLegs, finalLegs === 1 && !route.homeFinal)
}

// In a challenge the bracket winner still has to beat a higher-tier club.
// A ladder gives the best league finisher the last bye (France, Norway,
// Scottish Championship). No interdivision tie runs without its opponent.
// A reserve which could legally move up needs the final parent location,
// not the order in which the user happened to simulate competitions.
function pendingReserveEligibility(cal:Calendar,e:Edition,to:string) {
  return reserveRulesEnabled(cal.input.options)&&e.competition!=='LTU.4'&&
    e.table!.some(r=>reserveTeam(e.clubs[r.club],cal.input.options)&&reserveTierAllowed(e.clubs[r.club],to,cal.input.options,e.season))
}
export function promotion(cal: Calendar, e: Edition, rule: LeagueRule, date: string, fields?:Map<string,string[]>) {
  const route = rule.promotion
  if (!route) return true
  // The 2026 Korean playoff format depends on the completed K1 table.
  if(route.koreanExpansion){e.promoted=[];return true}
  if(!fields && cal.c453 && ['GEO.3','GEO.4','POL.3'].includes(e.competition)) {
    // Re-evaluate against the settled upper divisions, including any
    // promotion or relegation of the parent. No playoff before then.
    return true
  }
  if(cal.c452 && estonianBoundary(e.competition,route)) {
    // Eligibility depends on the result of the higher division's playoff.
    e.promoted=[]
    return true
  }
  if(!fields&&pendingReserveEligibility(cal,e,route.to)){e.promoted=[];return true}
  const { automatic: n, playoff, ladder, ladderLegs = 1 } = route
  if(cal.c45 && e.competition==='LTU.4' && route.to==='LTU.3') {
    const admitted=new Set<string>()
    const upper=cal.editions.find(g=>g.competition===route.to && g.season===e.season)
    const policy=cal.regulation(e.competition,e.season)
    for(const {club,rank} of e.table!.slice(0,6)) {
      if(admitted.size===n) break
      if(policy?.excluded?.includes(club)||policy?.forceDown?.includes(club)) continue
      const owner=parent(cal,club)
      if(!senior(e.clubs[club],true) || owner) {
        if(rank>3 || !upper || owner && (upper.clubs[owner] || admitted.has(owner))) continue
        if(cal.input.options.reservePolicy&&!promotable(cal,e,club,route.to,fields))continue
        if(!owner) warning(e,'Reserve promotion assumes no unrecorded affiliate in division A.')
      }
      admitted.add(club)
    }
    e.promoted=[...admitted]
    if(admitted.size<n) warning(e,'No further eligible replacement in the top six. Vacancy retained above.')
    return true
  }
  const ids = e.table!.map(r => r.club).filter(c => (!rule.provisional && !cal.c45) || promotable(cal,e,c,route.to,fields))
  if(federationPolicy(cal.input.options.domesticPolicy)){
    if(route.combined){e.promoted=[];return true}
    if(auditedPolicy(cal.input.options.domesticPolicy)&&e.competition==='NIR.2'){
      // NIFL §8. An unlicensed champion frees no automatic place.
      e.promoted=ids.includes(e.table![0].club)?[e.table![0].club]:[]
      return true
    }
    if(e.competition==='FRO.3'){
      e.promoted=ids.slice(0,1)
      const second=e.table!.find(r=>r.club===ids[1])
      if(second&&second.rank<=3)e.promoted.push(second.club)
      else if(second&&second.rank<=8)e.challenger=second.club
      return true
    }
    if(e.competition.startsWith('ALB.3.')||e.competition==='ALB.2'&&route.expansion){
      e.promoted=ids.slice(0,n)
      if(ids.length<n+4){warning(e,'Insufficient eligible playoff entrants.');return true}
      const field=ids.slice(n,n+4)
      const preference=e.competition.startsWith('ALB.3.')
      const finalists=[0,1].map(i=>cal.tie(e,'promotion-SF',field[i],field[3-i],date,1,false,
        'promotion-SF.'+i,undefined,false,preference?field[i]:undefined,preference)?.winner)
      if(!finalists[0]||!finalists[1])return false
      const final=cal.tie(e,'promotion-final',finalists[0],finalists[1],day(date,6),1,true)
      if(!final)return false
      if(e.competition==='ALB.2'){
        e.promoted.push(final.winner)
        e.challenger=final.loser
      }else e.challenger=final.winner
      return true
    }
    if(ids.length<n&&!route.playoff&&!route.ladder){
      e.promoted=ids
      warning(e,'No further eligible entrants. Unfilled places remain with incumbents.')
      return true
    }
  }
  check(Number.isInteger(n) && n >= 0 && n <= ids.length, 'Invalid promotion places')
  e.promoted = ids.slice(0, n)
  if ((rule.provisional && !cal.input.settings[route.to]) || route.includeIncumbent) return true
  if (!ladder && !playoff) return true
  const field = ids.slice(n, n + (ladder ?? playoff!))
  if (route.periods && playoff) {
    const selected=new Set<string>()
    let offset=0
    for (const count of route.periods) {
      const games=e.fixtures.filter(f=>f.stage==='league' && (f.round??0)>offset && (f.round??0)<=offset+count)
      const table=standings(e.table!.map(r=>r.club),games,{},rule,cal.input.seed,e.competition+offset)
      const qualifier=table.find(r=>ids.slice(n).includes(r.club) && !selected.has(r.club))
      if (qualifier) selected.add(qualifier.club)
      offset+=count
    }
    for (const id of ids.slice(n)) if (selected.size<playoff) selected.add(id)
    field.splice(0,field.length,...ids.filter(id=>selected.has(id)))
  }
  check(field.length === (ladder ?? playoff), 'Insufficient playoff entrants')
  if(route.parallelPlayoff){
    check(playoff===4 && !ladder && !route.challenge,'Invalid parallel promotion playoff')
    const winners=[0,1].map(i=>cal.tie(e,'promotion-playoff',field[3-i],field[i],date,2,false,
      'promotion-playoff.'+i,undefined,false,field[i],true)?.winner)
    if(!winners[0]||!winners[1])return false
    e.promoted.push(...winners as string[])
    return true
  }
  const points = (id: string) => e.table!.find(r => r.club === id)!.points
  let winner: string | undefined
  if (route.automaticGap && points(field[0]) - points(field[1]) > route.automaticGap) winner = field[0]
  else if (ladder) {
    winner = field.pop()!
    for (let i = 1; field.length; i++) {
      const next = field.pop()!
      const result = cal.tie(e, 'ladder-' + i, ladderLegs === 1 ? next : winner, ladderLegs === 1 ? winner : next,
        day(date, (i-1) * (ladderLegs === 2 ? 11 : 6)), ladderLegs, route.ladderNeutral, undefined, undefined, false,
        route.higherSeed ? next : undefined, route.higherSeed==='aggregate')
      if (!result) return false
      winner = result.winner
    }
  } else winner = bracket(cal, e, route, field, date)
  if (!winner) return false
  if (route.challenge) e.challenger = winner
  else e.promoted.push(winner)
  return true
}

// Argentina's two third-tier routes are distinct affiliation systems, not
// geography-based groups. Each supplies two admissions; the four relegated
// Nacional clubs return to their actual AFA affiliation system.
function settleArgentinaPools(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>){
  const upper=leagues.get('ARG.2')
  const codes=['ARG.3.metro','ARG.3.federal']
  const pools=codes.map(code=>leagues.get(code))
  if(cal.input.settings['ARG.2']==='database-only'||!upper?.complete||!upper.feederDecision||
    pools.some(p=>!p?.complete||cal.input.settings[p.competition]!=='database-only'))return
  const affiliation=argentinaFeeder.affiliation as Record<string,string>
  const down=upper.feederDecision.relegated
  if(down.length!==4||down.some(id=>!codes.includes(affiliation[id])||!fields.get('ARG.2')?.includes(id))){
    warning(upper,'Unconfirmed affiliation or relegation candidate; both linked feeder exchanges withheld.')
    return
  }
  const admissions=pools.map(pool=>pool!.table!.map(r=>r.club).filter(id=>
    affiliation[id]===pool!.competition&&promotable(cal,pool!,id,'ARG.2',fields)).slice(0,2))
  if(admissions.some(up=>up.length!==2)){
    warning(upper,'Insufficient eligible candidates in an affiliation pool; both feeder exchanges withheld.')
    return
  }
  const all=admissions.flat()
  fields.set('ARG.2',[...fields.get('ARG.2')!.filter(id=>!down.includes(id)),...all])
  for(const [i,code] of codes.entries()){
    const pool=pools[i]!,departing=down.filter(id=>affiliation[id]===code)
    pool.promoted=admissions[i]
    fields.set(code,[...fields.get(code)!.filter(id=>!admissions[i].includes(id)),...departing])
    for(const club of departing)upper.movements.push({club,kind:'relegation',target:code})
    for(const club of admissions[i])pool.movements.push({club,kind:'promotion',target:'ARG.2'})
  }
  upper.feederDecision.admitted=all
}

// Reserve distinct ranks for each regional feeder. Only selected, complete
// divisions participate. Read the original tables, then update all fields.
export function exchange(cal: Calendar, leagues: Map<string, Edition>, rules: Record<string, LeagueRule>, year: number) {
  const fields = new Map([...leagues].map(([code, e]) => [code, e.table?.map(r => r.club) ?? []]))
  settleSouth(cal,leagues,fields,year)
  settleArgentinaPools(cal,leagues,fields)
  const boundaries = new Map<string, Edition[]>()
  for (const [code, e] of leagues) {
    const route = rules[code].promotion
    if (!route || !e.complete || code.startsWith('ARG.3.')) continue
    // Brazil's two lower pools form a linked sporting boundary even when
    // Série B is not played. Wait for the active top flight to settle;
    // a pool's transient seeded order is available from the opening day.
    const brazilPool=code==='BRA.3'&&route.to==='BRA.2'&&leagues.get('BRA.1')?.complete
    if(cal.input.settings[route.to]==='database-only'&&!brazilPool)continue
    check(route.to !== code, 'Cannot promote into the same division')
    const upper = leagues.get(route.to)
    if (!upper) { warning(e, 'Destination division unavailable. No exchange.'); continue }
    if (!upper.complete && !(rules[code].provisional && upper.champion)) continue
    if (!boundaries.has(route.to)) boundaries.set(route.to, [])
    boundaries.get(route.to)!.push(e)
  }
  if(cal.c45) for(const [code,e] of leagues) if(e.complete && !boundaries.has(code) &&
    !(cal.feeders['GRE.3']&&code.startsWith('GRE.2'))&&cal.regulation(code,e.season)?.forceDown?.length) warning(e,'No loaded feeder for an administrative relegation.')
  const sizes=new Map([...fields].map(([code,ids])=>[code,ids.length]))
  const modern=cal.modern
  const ordered=[...boundaries]
  if(cal.c45) ordered.sort(([a],[b])=>Number(a.split('.')[1])-Number(b.split('.')[1]))
  for (const [target, feeders] of ordered) {
    const upper = leagues.get(target)!
    const revised=federationPolicy(cal.input.options.domesticPolicy)
    if(revised&&feeders.some(g=>rules[g.competition].promotion?.combined)){
      const expected=Object.keys(rules).filter(code=>rules[code].promotion?.to===target)
      if(expected.length!==feeders.length)continue
      feeders.sort((a,b)=>a.competition.localeCompare(b.competition))
    }
    const feeder=feeders[0]
    // A reserve's parent can still be relegated from the upper divisions.
    // Do not play the regional promotion route before those tables close.
    if(cal.input.options.eligibilityPolicy==='final-parent-v1'&&target==='GER.3'&&
      ['GER.1','GER.2'].some(code=>leagues.has(code)&&!leagues.get(code)!.complete)){
      for(const g of feeders)g.complete=false
      continue
    }
    if(target==='URU.2'&&upper.south?.order?.length===0){
      warning(upper,'Relegation average requires an unavailable prior classification; linked feeder movement withheld.')
      continue
    }
    const pool=cal.input.settings[feeder.competition]==='database-only'
    if(rules[feeder.competition].promotion?.koreanExpansion){
      // K League's one-time 12 → 14 expansion. Gimcheon goes down even
      // if it tops the table. If it is not last, the K2 playoff runner-up
      // challenges the actual K1 bottom club. Only completed ties move IDs.
      const ranked=feeder.table!.map(r=>r.club).filter(id=>promotable(cal,feeder,id,target,fields))
      const military=upper.table!.find(r=>upper.clubs[r.club].name==='Gimcheon Sangmu')?.club
      const last=upper.table!.at(-1)!.club
      if(!military||ranked.length<6){warning(feeder,'Expansion withheld: required professional entrants unavailable.');continue}
      const date=day([...upper.fixtures,...feeder.fixtures].reduce((d,f)=>f.date>d?f.date:d,year+'-11-28'),4)
      let winner=ranked[2],runner=ranked[3]
      if(!pool){
        const semi=[0,1].map(i=>cal.tie(feeder,'promotion-SF',ranked[i+2],ranked[5-i],date,1,false,'promotion-SF.'+i,undefined,false,ranked[i+2],true))
        if(!semi.every(Boolean)){feeder.complete=false;continue}
        const [high,low]=semi.map(x=>x!.winner).sort((a,b)=>ranked.indexOf(a)-ranked.indexOf(b))
        const final=military===last?cal.tie(feeder,'promotion-final',low,high,day(date,4),2,false,undefined,day(date,8)):
          cal.tie(feeder,'promotion-final',high,low,day(date,4),1,false,undefined,undefined,false,high,true)
        if(!final){feeder.complete=false;continue}
        winner=final.winner;runner=final.loser
      }
      const up=[ranked[0],ranked[1],winner],down=[military]
      if(military!==last){
        const outcome=pool? (randomFor(cal.input.seed,feeder.competition+'/'+feeder.season+'/korean-survival/'+runner)()<1/(1+10**((strength(cal.clubs[last])-strength(cal.clubs[runner]))/400))?runner:last):
          cal.tie(feeder,'survival',runner,last,day(date,8),2,false,undefined,day(date,11))?.winner
        if(!outcome){feeder.complete=false;continue}
        if(outcome===runner){up.push(runner);down.push(last)}
      }
      feeder.promoted=up
      for(const [source,dest,moving,kind] of [[feeder.competition,target,up,'promotion'],[target,feeder.competition,down,'relegation']] as const){
        fields.set(source,fields.get(source)!.filter(id=>!moving.includes(id)))
        fields.get(dest)!.push(...moving)
        for(const club of moving)leagues.get(source)!.movements.push({club,kind,target:dest})
      }
      sizes.set(target,sizes.get(target)!+2);sizes.set(feeder.competition,sizes.get(feeder.competition)!-2)
      continue
    }
    const challengers=new Map<Edition,string[]>()
    if(pool)for(const g of feeders){
      const route=rules[g.competition].promotion!
      check(!route.combined&&!estonianBoundary(g.competition,route),'Shared draws require background leagues')
      challengers.set(g,poolPlaces(cal,g,route,fields))
    }
    if(cal.c45 && feeders.length===1 && estonianBoundary(feeder.competition,rules[feeder.competition].promotion!)) {
      // Keep every successful C4.5.1 projection. At the previously
      // impossible draw there is no recorded playoff to invalidate.
      if(cal.c452 ||
        !feeder.table!.some(r=>!feeder.promoted!.includes(r.club) && promotable(cal,feeder,r.club,target))) {
        estonianExchange(cal,feeder,upper,fields)
        continue
      }
    }
    const pendingReserve=pool?[]:feeders.filter(g=>pendingReserveEligibility(cal,g,target))
    if(pendingReserve.length) {
      const parentUnsettled=pendingReserve.some(g=>g.table!.some(r=>{
        if(!reserveTeam(g.clubs[r.club],cal.input.options))return false
        const owner=parent(cal,r.club)
        if(!owner)return false
        const level=reserveLevel(g.clubs[r.club],cal.input.options)
        return [...fields].some(([code,ids])=>{
          if(!code.startsWith(g.competition.slice(0,4))||tierNumber(code)>tierNumber(target))return false
          if(!ids.some(id=>id===owner||(reserveLevel(cal.clubs[id],cal.input.options)<level&&parent(cal,id)===owner)))return false
          const ownerLeague=leagues.get(code)
          if(ownerLeague&&!ownerLeague.complete&&!ownerLeague.deferred)return true
          const upper=rules[code]?.promotion?.to
          return !!upper&&!!leagues.get(upper)&&!leagues.get(upper)!.complete&&!leagues.get(upper)!.deferred
        })
      }))
      if(parentUnsettled){for(const g of feeders)g.complete=false;continue}
      let pending=false
      for(const g of pendingReserve) {
        const rule=rules[g.competition]
        const close=(rule.calendar==='summer'?year:year+1)+'-'+(rule.closes??(rule.calendar==='summer'?'11-05':'05-01'))
        if(!promotion(cal,g,rule,day(close,4),fields)){g.complete=false;pending=true}
      }
      if(pending)continue
    }
    if(!pool && cal.c453 && feeders.length===1 && ['GEO.3','GEO.4','POL.3'].includes(feeder.competition) && !pendingReserve.includes(feeder)) {
      const rule=rules[feeder.competition]
      const close=(rule.calendar==='summer'?year:year+1)+'-'+(rule.closes??(rule.calendar==='summer'?'11-05':'05-01'))
      if(!upper.complete || !promotion(cal,feeder,rule,day(close,4),fields)) {
        feeder.complete=false
        continue
      }
    }
    const bottom = (['CHI.2','URU.2','PER.2'].includes(target)&&upper.south?.order
      ?upper.south.order.slice():upper.table!.map(r => r.club)).reverse()
      .filter(id=>!revised||fields.get(target)!.includes(id))
      .filter(id=>!(regionalPolicy(cal.input.options.domesticPolicy)&&target==='ARM.1'&&cal.clubs[id].name==='BKMA'))
      .filter(id=>!protectedMovementClub(cal.input.options,target,year,id))
    if (modern) {
      const allowed=(g:Edition,id:string)=>promotable(cal,g,id,target,reserveRulesEnabled(cal.input.options)?fields:undefined)
      for (const g of feeders) if (rules[g.competition].promotion!.combined) {
        const n=rules[g.competition].promotion!.automatic
        g.promoted=g.table!.filter(r=>allowed(g,r.club)).slice(0,n).map(r=>r.club)
      }
      if (!regionalPlayoffs(cal,feeders,rules,allowed,upper,bottom)) {
        for (const g of feeders) if (rules[g.competition].promotion!.combined) g.complete=false
        continue
      }
      // A senior side coming down cannot share its new tier with a reserve.
      // Force the reserve into one of the relegation places, saving the
      // highest placed club that would otherwise have gone down.
      if (cal.c45 || feeders.some(g=>rules[g.competition].promotion!.combined)) {
        const incoming=fields.get(target)!
        const forced=new Set(bottom.filter(id=>{
          const owner=parent(cal,id)
          if(!owner)return false
          if(reserveRulesEnabled(cal.input.options)) {
            const min=reserveMinimumTier(cal,id,fields)
            if(min!==undefined&&tierNumber(target)<min)return true
          }
          return incoming.includes(owner)
        }))
        if(cal.c45) {
          for(const id of cal.regulation(target,upper.season)?.forceDown??[]) {
            check(bottom.includes(id),'Unknown administrative relegation')
            forced.add(id)
          }
          if(forced.size>feeders.reduce((n,g)=>n+g.promoted!.length-(rules[g.competition].promotion!.expansion??0),0))
            warning(upper,'Forced relegations exceed available feeder vacancies.')
          if(target==='GER.3' && forced.size && !reserveRulesEnabled(cal.input.options)) warning(upper,'German reserve demotion stops at the lowest loaded tier. Oberliga unavailable.')
        }
        if(target==='LTU.2'&&auditedPolicy(cal.input.options.domesticPolicy)){
          // LFF I 10.7–8: two sporting relegations and 14th in the tie.
          // A further direct entrant needs a vacancy (e.g. a forced demotion).
          const extra=bottom.slice(2).find(id=>forced.has(id))
          const third=feeder.table!.find(r=>!feeder.promoted!.includes(r.club)&&allowed(feeder,r.club))
          if(extra&&third){
            feeder.promoted!.push(third.club)
            if(pool)challengers.set(feeder,challengers.get(feeder)!.filter(id=>id!==third.club))
          }
          else if(!pool)warning(feeder,'Two direct openings. Third admission depends on a vacancy.')
        }
        if(target==='UKR.2'&&feeders.some(g=>rules[g.competition].promotion?.combined==='ukraine')&&[...forced].some(id=>!bottom.slice(0,2).includes(id))){
          for(const g of feeders)delete g.challenger
          warning(upper,'Administrative demotion changes First League survival vacancies; playoff admission ruling required.')
        }
        bottom.sort((a,b)=>Number(forced.has(b))-Number(forced.has(a)))
        if(cal.input.options.reservePolicy)limitSecondTeams(cal,upper,feeders,bottom,fields)
      }
    }
    if(revised&&target==='ALB.2'&&year<=2026)feeders.sort((a,b)=>b.competition.localeCompare(a.competition))
    // If an earlier compulsory demotion left the First League short,
    // restore the field from the corresponding conference's next winner.
    const refill=new Set<Edition>()
    if(target==='KAZ.2'&&revisedFederations(cal.input.options.domesticPolicy)){
      for(const g of feeders){
        const code=g.competition
        if(!g.promoted?.length||sizes.get(target)!>=rules[target].size!||sizes.get(code)!<=rules[code].size!)continue
        refill.add(g)
        sizes.set(target,sizes.get(target)!+1)
        sizes.set(code,sizes.get(code)!-1)
      }
    }
    const vacancies=(e:Edition)=>e.promoted!.length-(rules[e.competition].promotion!.expansion??0)-Number(refill.has(e))
    let automatic = 0, contested = feeders.reduce((n,e)=>n+vacancies(e),0)
    if (modern && feeders.length>1) {
      const slots=feeders.flatMap(g=>Array<string>(vacancies(g)).fill(g.competition))
      const unassigned=bottom.slice(0,slots.length)
      const preferences=new Map<string,string>()
      for (const p of cal.input.packs) if (slots.includes(p.competition))
        for (const id of Object.keys(p.clubs)) preferences.set(id,p.competition)
      // I.League's projected regional draw: retain known groups and prefer
      // western/eastern home locations for top-flight relegated entrants.
      // The organiser may rebalance the two equal fields each year.
      const indonesiaWest=new Set(['Bhayangkara Presisi','Dewa United FC','Persib Bandung','Persija','Persita','PSIM','Semen Padang','Persis','Garudayaksa','Adhyaksa Banten'])
      const indonesiaEast=new Set(['Arema','Bali United','Borneo Samarinda','Madura United','Malut United','PSBS','PSM','Persebaya','Persijap','Persik','PSS'])
      const preferred=(id:string)=>{
        const own=cal.input.options.regions?.[id]??preferences.get(id)
        if(own||target!=='IDN.1')return own
        const name=cal.clubs[id].name
        return indonesiaWest.has(name)?'IDN.2.1':indonesiaEast.has(name)?'IDN.2.2':undefined
      }
      const allocated=slots.map(code=>{
        const i=unassigned.findIndex(id=>preferred(id)===code)
        return i<0?undefined:unassigned.splice(i,1)[0]
      })
      if(target==='IDN.1'&&allocated.some(id=>!id))warning(upper,'Projected regional draw rebalances available Championship group vacancies; future organiser allocation unconfirmed.')
      bottom.splice(0,slots.length,...allocated.map(id=>id??unassigned.shift()!))
    }
    for (const e of feeders) {
      const code = e.competition, rule = rules[code], route = rule.promotion!
      const up = e.promoted!.slice(), down = bottom.slice(automatic, automatic + vacancies(e))
      // C2 recorded automatic relegations in table order, then appended
      // any survival playoff loser. Replay must reproduce that exact sequence.
      if (cal.input.options.domesticVersion === undefined) down.reverse()
      automatic += vacancies(e)
      const candidates = e.table!.map(r => r.club).filter(id => !up.includes(id) && ((!rule.provisional && !cal.c45) || promotable(cal,e,id,target,fields)))
      const count = route.combined==='ukraine' ? Number(!!e.challenger) : route.challenges ?? Number(!!(route.challenge || route.includeIncumbent || e.challenger))
      const czech=rules[target].split?.chanceLiga && count===2
      const outcomes:{winner:string;loser:string}[]=[]
      let pending = false
      for (let i = 0; i < count; i++) {
        const lithuania=code==='LTU.3'&&auditedPolicy(cal.input.options.domesticPolicy)
        const incumbent = bottom[contested++]
        const challenger = e.challenger ?? candidates[lithuania&&year===2026?3-up.length:i]
        if(auditedPolicy(cal.input.options.domesticPolicy)&&code==='NIR.2'&&
          !e.table!.slice(1,6).some(r=>r.club===challenger)){
          warning(e,'No licensed challenger in places 2–6. Incumbent retained.')
          continue
        }
        if(pool){
          const entrant=challengers.get(e)![i]
          if(!entrant||!incumbent)continue
          const gap=strength(cal.clubs[incumbent])-strength(cal.clubs[entrant])
          if(randomFor(cal.input.seed,code+'/'+e.season+'/challenge/'+entrant)()<1/(1+10**(gap/400))){
            up.push(entrant)
            down.push(incumbent)
          }
          continue
        }
        if(revised&&!challenger){warning(e,'No eligible survival challenger.');continue}
        check(incumbent && challenger, 'Missing survival entrant')
        const summer = rule.calendar === 'summer'
        const last = (division: Edition) => division.fixtures.reduce((d, f) =>
          d > f.date || (division === upper && !['league', 'title', 'relegation'].includes(f.stage) && !f.stage.startsWith('split-')) ? d : f.date, '')
        const date = rule.provisional || route.ladder || route.playoff ? day([last(e),last(upper),...(revised&&route.combined?feeders.map(last):[])].sort().at(-1)!, 5)
          : summer ? year + '-11-13' : (year + 1) + '-05-13'
        let winner: string | undefined
        if(czech) {
          const [a,b]=i?[challenger,incumbent]:[incumbent,challenger]
          const result=cal.tie(e,'survival-'+(i+1),a,b,(year+1)+'-06-03',2,false,undefined,(year+1)+'-06-06')
          if(result) outcomes.push(result)
          else pending=true
          continue
        }
        if(route.survivalPool){
          const field=[incumbent,...candidates.slice(0,2)]
          if(field.length!==3){warning(e,'Survival pool requires three eligible clubs.');continue}
          const rounds=roundRobin(field,2)
          const games=rounds.flatMap((pairs,j)=>pairs.map(pair=>cal.game(e,{
            ...pair,stage:'survival-pool',round:j+1,date:day(date,j*4)
          })))
          e.finalPool=standings(field,games,{},rule,cal.input.seed,e.competition+'/'+e.season+'/survival')
          if(games.every(g=>g.score)){winner=e.finalPool[0].club;e.poolWinner=winner}
        }else if (route.includeIncumbent) winner = bracket(cal, e, route, [incumbent, ...candidates.slice(0, 3)], date)
        else {
          const legs = route.challengeLegs ?? (route.combined==='runners'?1:2)
          // ABFF draws first hosting rights annually. Only the 2026
          // draw and dates are known. Keep delayed games in sequence.
          const belarus=code==='BLR.2'&&feederPolicy(cal.input.options.domesticPolicy)
          const drawn=belarus&&year===2026
          const [a,b]=drawn?[incumbent,challenger]:
            belarus||route.combined==='bulgaria'?shuffle([incumbent,challenger],cal.input.seed,code+e.season+'/survival'):
            route.incumbentFirst?[incumbent,challenger]:[challenger,incumbent]
          const neutral=legs===1&&!(code==='BUL.2'&&playoffPolicy(cal.input.options.domesticPolicy))
          winner = cal.tie(e, count === 1 ? 'survival' : 'survival-' + (i+1), a, b,
            drawn&&date<'2026-12-02'?'2026-12-02':date, legs, neutral,undefined,
            drawn&&date<='2026-12-02'?'2026-12-05':undefined,route.challengeKicks)?.winner
        }
        if (!winner) pending = true
        else if (winner !== incumbent) { up.push(winner); down.push(incumbent) }
      }
      if (pending) { e.complete = false; continue }
      if(czech&&!pool) {
        const withdrawn=cal.regulation(target,upper.season)?.withdrawnWinners??[]
        const high=[bottom[2],bottom[1]]
        const keep=czechPlaces(high,candidates,outcomes,withdrawn)
        up.push(...candidates.slice(0,2).filter(id=>keep.includes(id)))
        down.push(...high.filter(id=>!keep.includes(id)))
      }
      if (route.expansion) {
        sizes.set(target,sizes.get(target)!+route.expansion)
        sizes.set(code,sizes.get(code)!-route.expansion)
      }
      let destination=code
      if(route.combined==='scotland'&&feeders.length===3&&down.length){
        const declared=cal.input.options.regions?.[down[0]]
        if(declared&&feeders.some(g=>g.competition===declared)){
          destination=declared
          sizes.set(code,sizes.get(code)!-1)
          sizes.set(destination,sizes.get(destination)!+1)
        }else warning(upper,'Club 42 declaration unavailable. Relegation uses the vacated regional place.')
      }
      if(upper.feederDecision?.from===code&&['BRA.4','CHI.3','URU.3','ECU.3','PER.3'].includes(code))
        upper.feederDecision={from:code,relegated:down.slice(),admitted:up.slice()}
      for (const [source, dest, clubs, kind] of [[code, target, up, 'promotion'], [target, destination, down, 'relegation']] as const) {
        const moving = new Set(clubs)
        fields.set(source, fields.get(source)!.filter(id => !moving.has(id)))
        fields.get(dest)!.push(...clubs)
        for (const club of clubs) leagues.get(source)!.movements.push({ club, kind, target: dest })
      }
    }
  }
  if(federationPolicy(cal.input.options.domesticPolicy))multiExchange(cal,leagues,fields,sizes)
  if(cal.input.options.domesticPolicy==='selective-v9'){
    portugalFourthExchange(cal,leagues,fields,sizes,year)
    belgiumExchange(cal,leagues,fields,sizes)
  }
  if(revisedFederations(cal.input.options.domesticPolicy)){
    // Apply only the net contraction at an unmodelled boundary. Where
    // KOS.3 is loaded the regular exchange already sends four down, two up.
    for(const [code,destination,limit] of [['KOS.2','KOS.3',16],['KOS.3','KOS.4',year===2026?18:16],['BUL.2','BUL.3',16],['SRB.2','SRB.3',year===2026?16:14]] as const){
      if(code==='SRB.2'&&(!playoffPolicy(cal.input.options.domesticPolicy)||leagues.has('SRB.3.srpska-liga-beograd')))continue
      if(code==='BUL.2'&&(!playoffPolicy(cal.input.options.domesticPolicy)||leagues.has('BUL.3.ne')))continue
      const e=leagues.get(code)
      if(!e?.complete||year<2026||year>2027||sizes.get(code)!<=limit)continue
      // A database pool is open on day one. Its weighted order cannot
      // settle a relegation before the parent league has finished.
      if(code==='KOS.3'&&leagues.has('KOS.2')&&!leagues.get('KOS.2')!.complete)continue
      if(code==='KOS.2'&&leagues.has('KOS.3')&&cal.input.settings[code]!=='database-only')continue
      const count=sizes.get(code)!-limit
      const out=e.table!.slice(-count).map(r=>r.club)
      for(const club of out)e.movements.push({club,kind:'relegation',target:destination})
      fields.set(code,fields.get(code)!.filter(id=>!out.includes(id)))
      sizes.set(code,limit)
      warning(e,'Only net relegations applied. The lower division has no recorded replacements.')
    }
  }
  if(cal.c45) englishPyramid(cal,leagues,fields)
  if(reserveRulesEnabled(cal.input.options)) {
    dutchReserveExchange(cal,leagues,fields,sizes)
    if(revisedFederations(cal.input.options.domesticPolicy)){
      // A parent dropping out of the top flight displaces its second
      // team even if the ordinary exchange had too few vacant places.
      for(const code of ['GRE.2','KAZ.2','GRE.2.a']){
        if(code==='GRE.2.a'&&(!regionalPolicy(cal.input.options.domesticPolicy)||year<2026))continue
        const e=leagues.get(code)
        if(!e?.complete||!leagues.get(code.slice(0,4)+'1')?.complete)continue
        if(code==='KAZ.2'&&['KAZ.3.ne','KAZ.3.sw'].some(z=>leagues.has(z)&&!leagues.get(z)!.complete))continue
        const ids=fields.get(code)!
        for(const club of ids.filter(id=>reserveTeam(cal.clubs[id],cal.input.options)&&(reserveMinimumTier(cal,id,fields)??0)>2)){
          const zones=['KAZ.3.ne','KAZ.3.sw'].filter(z=>fields.has(z))
          const preferred=cal.input.options.regions?.[club]??cal.input.packs.find(p=>zones.includes(p.competition)&&p.clubs[club])?.competition
          const target=code.startsWith('GRE.2')?'GRE.3':zones.find(z=>z===preferred)??
            zones.sort((a,b)=>fields.get(a)!.length-fields.get(b)!.length)[0]??'KAZ.3'
          e.movements.push({club,kind:'relegation',target})
          ids.splice(ids.indexOf(club),1)
          sizes.set(code,sizes.get(code)!-1)
          if(fields.has(target)){
            fields.get(target)!.push(club)
            sizes.set(target,sizes.get(target)!+1)
          }
          if(!code.startsWith('GRE.2')||!cal.feeders['GRE.3'])warning(e,'Mandatory reserve demotion. No verified replacement for the vacancy.')
        }
      }
    }
    // Oberliga is not in C0.18. Record the mandated real destination
    // and leave a vacancy rather than placing the reserve illegally in
    // Regionalliga or inventing a replacement club from an unknown tier.
    for(const [code,ids] of fields)if((code==='GER.3'||code.startsWith('GER.4.'))&&leagues.get(code)?.complete) {
      const illegal=ids.filter(id=>{
        const owner=parent(cal,id)
        if(!owner)return false
        const location=[...fields].find(([league,members])=>league.startsWith('GER.')&&members.includes(owner)&&leagues.get(league)?.complete)
        return !!location&&(reserveMinimumTier(cal,id,fields)??0)>tierNumber(code)
      })
      if(!illegal.length)continue
      for(const id of illegal){
        const prior=[...leagues.values()].flatMap(e=>e.movements).find(m=>m.club===id&&m.kind==='relegation'&&m.target===code)
        if(prior)prior.target='GER.5'
        else leagues.get(code)!.movements.push({club:id,kind:'relegation',target:'GER.5'})
      }
      fields.set(code,ids.filter(id=>!illegal.includes(id)))
      sizes.set(code,sizes.get(code)!-illegal.length)
      warning(leagues.get(code)!,cal.feeders['GER.5']?'Reserve relegated to Oberliga.':'Reserve relegated to Oberliga; its unmodelled replacement leaves a league vacancy.')
    }
  }
  if(cal.input.options.reservePolicy)reserveExits(cal,leagues,fields,sizes)
  if(cal.input.options.reservePolicy==='reserves-v2')holdConflictingAdmissions(cal,leagues,fields,sizes)
  if(reserveRulesEnabled(cal.input.options))for(const [code,ids] of fields)if(leagues.get(code)?.complete){
    for(const id of ids)if(reserveTeam(cal.clubs[id],cal.input.options)){
      const min=reserveMinimumTier(cal,id,fields)
      if(min!==undefined&&tierNumber(code)<min&&!(cal.feeders['GRE.3']&&code.startsWith('GRE.2')))
        warning(leagues.get(code)!,'Reserve hierarchy requires a further relegation; verified replacement or lower division unavailable.')
    }
  }
  afcExchange(cal,leagues,fields,sizes)
  czechJulyRedraw(cal,leagues,fields,sizes)
  unique([...fields.values()].flat(), 'domestic pyramid')
  for (const [code, e] of leagues) if (e.table) check(fields.get(code)!.length === sizes.get(code), 'Unbalanced exchange')
  return fields
}

// A declined or unlicensed winner's place passes to the best-ranked loser
// of either tie, in the league's express priority order.
export function czechPlaces(incumbents:string[],challengers:string[],ties:{winner:string;loser:string}[],withdrawn:string[]) {
  const priority=[incumbents[0],challengers[0],challengers[1],incumbents[1]]
  const keep=ties.map(t=>t.winner).filter(id=>!withdrawn.includes(id))
  const losers=priority.filter(id=>ties.some(t=>t.loser===id))
  return [...keep,...losers].slice(0,2)
}
