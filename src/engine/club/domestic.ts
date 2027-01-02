import {projectedOpening161,projectMissingRounds} from './americasOpening161'
import {splitResults} from './leagueResults'
import {earlyMembershipOpening} from './calendarOrigin'
import {japanLeagueCup} from './japanLeagueCup'
import {koreaCup} from './koreaCup'
import {northAmericanLeague} from './northAmerican'
import {mlsLeague} from './mls'
import {southTop} from './southData'
import {southLeague} from './southLeague'
import {americasChlUryPerCodes,americasChlUryPerLeague,americasChlUryPerRules} from './americasChlUryPer161'
import {americasMexColEcu161,americasMexColEcuLeague} from './americasMexColEcu161'
import {argentinaSecond161,brazilThird161} from './americasArgBra161'
import {expansionNote,mexicoOpening,isFeederOnly} from './domesticExpansion'
import {r5RecoveredCup} from './r5CupOpening'
import {startCupHistory,cupEntrants,englishOpening} from './europeanCupHistory'
import maltaOpening from "./qualification-malta-opening.json"
import {playoffPolicy,revisedFederations} from './federations'
import { regionalPairs,italianRound } from './cupDraw'
import {reyField} from './spanishFederation160'
import { spanishSeeds } from './specialCups'
import { international } from './windows'
import {reserveTeam,seniorEntrant} from './reserveRules'
import { senior } from './eligibility'
import {rememberTable} from './phases'
import { finishOrder, promotion } from './progression'
import { Calendar, day, editionKey, season, validDate, warning } from './calendar'
import { resolveSlot, roundRobin, leaguePhase, standings, emptyRow, unique, type Outcome } from './formats'
import { check, shuffle } from './match'
import type { CupRule, Draw, Edition, LeagueRule, Pack, Pairing } from './types'

export { exchange } from './progression'

export function pilotRules(year: number,c4=true): Record<string, LeagueRule> {
  const rules:Record<string,LeagueRule>={
    'ENG.1': { calendar: 'winter', size: 20, order: ['gd', 'gf', 'headPoints', 'headAwayGoals'] },
    'ENG.2': { calendar: 'winter', size: 24, promotion: { to: 'ENG.1', automatic: 2, playoff: year >= 2026 ? 6 : 4 } },
    'ENG.3': { calendar: 'winter', size: 24, promotion: { to: 'ENG.2', automatic: 2, playoff: 4 } },
    'ENG.4': { calendar: 'winter', size: 24, promotion: { to: 'ENG.3', automatic: 3, playoff: 4 } },
    'ENG.5': { calendar: 'winter', size: 24, promotion: { to: 'ENG.4', automatic: 1, playoff: 6, semiLegs: 1 } },
    'SWE.1': { calendar: 'summer', size: 16 },
    'SWE.2': { calendar: 'summer', size: 16, promotion: { to: 'SWE.1', automatic: 2, challenge: true } }
  }
  if (c4) {
    for (const tier of [2,3,4]) rules['ENG.'+tier].order=['gd','gf','headPoints','headGd','headGoals','won','awayGoals','discipline']
    Object.assign(rules['ENG.1'],year===2025?{closes:'05-24'}:{opens:'08-21',closes:'05-30'})
  }
  return rules
}

export function schedule(cal: Calendar, e: Edition, ids: string[], legs: number, stage: string, start: string, end: string, pause?: LeagueRule['winterBreak'], futureOnly=false, template?:Pairing[][], projectedAfter?:number, openingGap?:{cutoff:string;target:number}) {
  if(cal.applyDatedStage(e,stage,ids))return
  const historical = new Map<string, number>()
  for (const g of e.fixtures.filter(f => f.counts && f.stage === stage)) {
    const k = JSON.stringify([g.home, g.away])
    historical.set(k, (historical.get(k) ?? 0) + 1)
  }
  const rounds = template??roundRobin(shuffle(ids.slice().sort(), cal.input.seed, editionKey(e) + stage), legs)
  // With an odd number of meetings the extra home fixture may already
  // have been played at the other venue (notably FIN.2 and FRO.1).
  if (legs % 2 && historical.size) {
    for (const round of rounds.slice(-rounds.length / legs)) for (const g of round) {
      if ((historical.get(JSON.stringify([g.away, g.home])) ?? 0) > Math.floor(legs / 2))
        [g.home, g.away] = [g.away, g.home]
    }
  }
  let remaining = !historical.size ? rounds : rounds.map(r => r.filter(({ home, away }) => {
    const k = JSON.stringify([home, away])
    if (!historical.get(k)) return true
    historical.set(k, historical.get(k)! - 1)
    return false
  })).filter(r => r.length)
  // A recorded venue reversal (e.g. GIB.1 in 2025-26) uses one
  // remaining meeting. Preserve the actual hosts, dates and results.
  if (cal.modern && [...historical.values()].some(Boolean)) {
    remaining = remaining.map(round => round.filter(({home,away}) => {
      const reverse = JSON.stringify([away,home])
      const count = historical.get(reverse) ?? 0
      if (!count) return true
      historical.set(reverse,count-1)
      warning(e,'Historical home assignments differ from the balanced fixture list.')
      return false
    })).filter(round=>round.length)
  }
  check(![...historical.values()].some(Boolean), 'Historical pairing outside format '+editionKey(e))
  // An incomplete season leaves holes in many matchdays. Pack compatible
  // games together without scheduling any club twice in one round.
  const packed: { busy: Set<string>; games: Pairing[] }[] = []
  // Every complete even-sized round fills all clubs. First-fit packing
  // cannot move a game into an earlier round in that case.
  const intact=futureOnly||(!historical.size&&ids.length%2===0)
  if(!intact)for (const g of remaining.flat()) {
    let slot = packed.find(s => !s.busy.has(g.home) && !s.busy.has(g.away))
    if (!slot) { slot = { busy: new Set(), games: [] }; packed.push(slot) }
    slot.busy.add(g.home); slot.busy.add(g.away); slot.games.push(g)
  }
  // With no opening results, keep the full round order and its byes before
  // selecting the part of the template that falls after the anchor.
  const slots=intact?remaining:packed.map(slot=>slot.games)
  function window(from: string, to: string, offset: number, count: number) {
    if(!count)return
    // A verified regular season can run past the template's split date.
    // Preserve late games and fit only the residual unplayed pairings.
    if((cal.input.options.resultPolicy==='europe-v3'||cal.input.options.resultPolicy==='europe-v4'||cal.input.options.resultPolicy==='europe-v5'||cal.input.options.resultPolicy==='europe-open-v5'||cal.input.options.resultPolicy==='europe-v6'||cal.input.options.resultPolicy==='europe-v7'||cal.input.options.resultPolicy==='europe-v8'||cal.input.options.resultPolicy==='europe-open-v8')&&stage==='league'&&cal.recordedLeagues.has(editionKey(e))&&to<day(from,count-1)){
      to=day(from,3*count)
    }
    const span = (Date.parse(to) - Date.parse(from)) / 86400000
    check(span >= count - 1, 'Insufficient matchdays '+editionKey(e)+' '+stage)
    const internationalPause=cal.modern&&/^[A-Z]{3}\.1$/.test(e.competition)
    let available:string[]|undefined
    if(internationalPause||cal.input.options.fixturePolicy){
      available=[]
      const saturdays:string[]=[], midweekAndSaturdays:string[]=[]
      // Each offset is a UTC day, including days excluded for internationals.
      const firstWeekday=new Date(from).getUTCDay()
      for(let i=0;i<=span;i++){
        const d=day(from,i)
        if(internationalPause&&international(d,cal.c45))continue
        available.push(d)
        if(!cal.input.options.fixturePolicy)continue
        const weekday=(firstWeekday+i)%7
        if(weekday===6)saturdays.push(d)
        if(weekday===3||weekday===6)midweekAndSaturdays.push(d)
      }
      if(saturdays.length>=count)available=saturdays
      else if(midweekAndSaturdays.length>=count)available=midweekAndSaturdays
    }
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1,count-1)
      const date = available?.[Math.floor((available.length-1)*t)] ?? day(from,Math.floor(span*i/Math.max(1,count-1)))
      if(futureOnly&&date<cal.input.start)continue
      for (const g of slots[offset + i]) cal.game(e, { ...g, date, stage, round: (projectedAfter??0) + offset + i + 1, ...(projectedAfter||openingGap?{projectedMatchday:true as const}:{}) })
    }
  }
  if(openingGap&&start<openingGap.cutoff&&openingGap.cutoff<=end){
    // Reserve the verified future schedule first. Distribute only the missing
    // earlier pairing quota into the pre-opening window, rather than spreading
    // it across months already covered by real fixtures.
    let past=0, n=0
    while(n<slots.length&&past<openingGap.target)past+=slots[n++].length
    window(start,day(openingGap.cutoff,-1),0,n)
    window(openingGap.cutoff,end,n,slots.length-n)
  }else if (pause && !historical.size && pause.after < slots.length) {
    if(cal.c45) cal.pause(e,start.slice(0,5)+pause.last,end.slice(0,5)+pause.resume)
    window(start, start.slice(0, 5) + pause.last, 0, pause.after)
    window(end.slice(0, 5) + pause.resume, end, pause.after, slots.length - pause.after)
  } else window(start, end, 0, slots.length)
}

// FSS 2026/27 art. 24. Numbers refer to regular-season positions.
// The twelve-team third cycle uses regular-season seeds in the ring.
function serbianDraw(size:number){
  if(size===12)return roundRobin(Array.from({length:12},(_,i)=>String(i)),1)
    .map(round=>round.map(g=>[Number(g.home),Number(g.away)]))
  const offset=size===6?1:7
  const rounds=size===6?[
    [6,4,5,3,1,2],[2,6,3,1,4,5],[6,5,1,4,2,3],[3,6,4,2,5,1],[1,6,2,5,3,4]
  ]:size===8?[
    [7,12,8,11,9,14,10,13],[14,7,11,10,12,8,13,9],[7,11,10,14,8,13,9,12],
    [10,7,8,9,12,13,14,11],[7,8,9,10,11,12,13,14],[13,7,9,11,14,8,10,12],[7,9,11,13,8,10,12,14]
  ]:[
    [7,16,8,15,9,14,10,13,11,12],[16,12,13,11,14,10,15,9,7,8],[8,16,9,7,10,15,11,14,12,13],
    [16,13,14,12,15,11,7,10,8,9],[9,16,10,8,11,7,12,15,13,14],[16,14,15,13,7,12,8,11,9,10],
    [10,16,11,9,12,8,13,7,14,15],[16,15,7,14,8,13,9,12,10,11],[11,16,12,10,13,9,14,8,15,7]
  ]
  return rounds.map(row=>Array.from({length:size/2},(_,j)=>[row[j*2]-offset,row[j*2+1]-offset]))
}

// League Two: 22 intra-zone games followed by eight games against
// previously unseen opponents. Carry all first-phase results, not only
// meetings against opponents in the eventual classification group.
function chinaRegionalLeague(cal:Calendar,e:Edition,ids:string[],rule:LeagueRule,opening:string,closed:string,missing:boolean) {
  const zones=rule.regionalGroups!
  check(zones.length===2&&zones.every(g=>g.length===12)&&
    new Set(zones.flat()).size===24&&ids.every(id=>zones.some(g=>g.includes(id))), 'Invalid China League Two regions')
  const regularEnd=opening.slice(0,4)+'-09-06'
  const regularTables=zones.map((zone,i)=>{
    const stage=i?'south':'north'
    schedule(cal,e,zone,2,stage,opening,regularEnd,undefined,missing)
    return standings(zone,e.fixtures.filter(f=>f.stage===stage),{},rule,cal.input.seed,editionKey(e)+'/'+stage)
  })
  if(missing){
    e.deferred=true
    warning(e,'Opening scores unavailable: future regional fixtures only; classification and movement deferred.')
    return e
  }
  const [north,south]=regularTables
  for(const [i,rows] of regularTables.entries())rememberTable(e,i?'south':'north',rows)
  e.table=regularTables.flat().map((r,i)=>({...r,rank:i+1}))
  if(e.fixtures.some(f=>!f.score))return e
  // Each retention group receives alternating positions from opposite zones.
  const groups=[
    [north.slice(0,4),south.slice(0,4)],
    [north.filter((_,i)=>i>=4&&i%2===1),south.filter((_,i)=>i>=4&&i%2===0)],
    [north.filter((_,i)=>i>=4&&i%2===0),south.filter((_,i)=>i>=4&&i%2===1)]
  ]
  const after=day(e.fixtures.reduce((last,f)=>f.date>last?f.date:last,regularEnd),4)
  const stages=['championship','retention-a','retention-b']
  e.splits=groups.map(g=>g.flat().map(r=>r.club))
  const tables=groups.map(([a,b],i)=>{
    const stage=stages[i],members=[...a,...b].map(r=>r.club)
    const template=Array.from({length:8},(_,round)=>a.map((row,j)=>{
      const rival=b[(j+round)%4].club
      return round<4?{home:row.club,away:rival}:{home:rival,away:row.club}
    }))
    schedule(cal,e,members,2,stage,after,closed,undefined,false,template)
    const prior=e.fixtures.filter(f=>(f.stage==='north'||f.stage==='south')&&members.includes(f.home)&&members.includes(f.away))
    const rows=standings(members,e.fixtures.filter(f=>f.stage===stage),{},rule,cal.input.seed,editionKey(e)+'/'+stage,[...a,...b],prior)
    rememberTable(e,stage,rows)
    return rows
  })
  // The title group always outranks the two retention groups. The combined
  // retention display is ordered by rank within each group, not a shared table.
  e.table=[...tables[0],...tables[1].flatMap((r,i)=>[r,tables[2][i]])].map((r,i)=>({...r,rank:i+1}))
  e.complete=e.fixtures.every(f=>!!f.score)
  if(e.complete)e.champion=tables[0][0].club
  return e
}

// Article 7: third-pass venues follow the rank after the first 18 matches.
function indonesiaTriple(cal:Calendar,e:Edition,ids:string[],rule:LeagueRule,opening:string,closed:string,missing:boolean){
  const cutoff=day(opening,Math.floor((Date.parse(closed)-Date.parse(opening))/86400000*2/3))
  schedule(cal,e,ids,2,'league',opening,cutoff,undefined,missing)
  if(missing){e.deferred=true;warning(e,'Opening results unavailable; rank-dependent third pass and movement withheld.');return e}
  const key=editionKey(e)
  e.table=standings(ids,e.fixtures,{},rule,cal.input.seed,key)
  if(e.fixtures.some(f=>!f.score))return e
  rememberTable(e,'league',e.table)
  const rank=e.table.map(r=>r.club)
  const hosts=[[2,4,6,7,9],[3,5,7,8,10],[1,4,7,9,10],[2,5,6,8,9],[1,3,6,8,10],[2,3,8,10],[4,5,6,9],[1,3,7,9],[2,5,6,10],[1,4,7,8]]
  const round=roundRobin(rank,1).map(games=>games.map(({home,away})=>hosts[rank.indexOf(home)].includes(rank.indexOf(away)+1)?{home,away}:{home:away,away:home}))
  const after=day(e.fixtures.reduce((d,f)=>f.date>d?f.date:d,cutoff),4)
  schedule(cal,e,ids,1,'third-pass',after,closed,undefined,false,round)
  e.table=standings(ids,e.fixtures,{},rule,cal.input.seed,key)
  rememberTable(e,'third-pass',e.table)
  if(e.fixtures.some(f=>!f.score))return e
  e.champion=e.table[0].club
  e.complete=true
  return e
}

export function league(cal: Calendar, code: string, title: string, ids: string[], year: number, rule: LeagueRule, p?: Pack) {
  const summer = rule.calendar === 'summer', finish = summer ? year : year + 1
  const label = summer ? String(year) : season(year)
  const e = cal.open(code, title, label, ids, p)
  const opening = year + '-' + (rule.opens ?? (summer ? '04-01' : '08-03'))
  const closed = finish + '-' + (rule.closes ?? (summer ? '11-05' : '05-01'))
  const expansion=expansionNote(code,cal.input.start)
  if(expansion&&(code!=='NIR.3'||cal.input.packs.some(pack=>pack.competition===code)))warning(e,expansion)
  if (rule.provisional) warning(e, 'Partial rules. Membership is retained where linked divisions, licence decisions or format changes are unavailable.')
  const wrongSize = rule.size && ids.length !== rule.size && !(rule.excludeAnnulled && !p)
  if(['uslc','usl1','nextpro'].includes(rule.championship??'')&&!wrongSize)return northAmericanLeague(cal,e,ids,year,rule,p)
  if(rule.championship==='mls'&&!wrongSize)return mlsLeague(cal,e,ids,year,rule,p)
  if(!wrongSize&&code==='ARG.2')return argentinaSecond161(cal,e,ids,year,rule,schedule,p)
  if(!wrongSize&&code==='BRA.3')return brazilThird161(cal,e,ids,year,rule,schedule,p)
  if(!wrongSize&&americasChlUryPerCodes.some(c=>c===code))return americasChlUryPerLeague(cal,e,ids,year,{...rule,...americasChlUryPerRules[code]},schedule)
  if(!wrongSize&&americasMexColEcu161(code))return americasMexColEcuLeague(cal,e,ids,year,rule,schedule)
  if(southTop(code)&&!wrongSize)return southLeague(cal,e,ids,year,rule,schedule)
  if(rule.championship==='mexican'&&!wrongSize)return mexicanLeague(cal,e,ids,year,rule)
  const recoverMalta=cal.input.options.qualificationPolicy==='annex-v3'&&cal.input.start===maltaOpening.cutoff&&code==='MLT.1'&&label===maltaOpening.season&&!!p&&!p.results.length
  if(recoverMalta){
    // Keep the actual phase identity and known results. No 2026 scores imported.
    for(const f of maltaOpening.recorded)cal.game(e,{...f,source:'historical'},undefined,true)
    for(const f of maltaOpening.schedule)cal.game(e,{...f,source:'scheduled',publishedPairing:true,publishedDate:true},undefined,true)
    warning(e,'2025 opening phase results and January matchdays 15–16 restored from sourced records.')
  }
  const earlyProjection=!!p&&!p.results.length&&
    (cal.input.options.resultPolicy==='europe-v4'||cal.input.options.resultPolicy==='europe-open-v4'||cal.input.options.resultPolicy==='europe-v8'||cal.input.options.resultPolicy==='europe-open-v8')&&
    earlyMembershipOpening(code,label,ids.length,cal.origin,rule)
  if(earlyProjection)warning(e,'Projected 2025/26 schedule using January membership. No historical scores inferred.')
  const recoveredBrazil=code==='BRA.1'&&label==='2026'&&cal.input.start==='2026-07-01'&&(cal.input.options.resultPolicy==='europe-v7'||cal.input.options.resultPolicy==='europe-v8')&&
    [...(cal.recordedLeagues.get(editionKey(e))?.values()??[])].filter(g=>g.date<'2026-07-01'&&g.source==='historical').length===177
  const missing = p && !earlyProjection && cal.input.start > opening && !p.results.some(r => r.counts)&&!recoverMalta&&!recoveredBrazil
  if(rule.championship==='chinaRegional'&&wrongSize&&cal.input.options.afcDomesticPolicy){
    e.deferred=true
    warning(e,'Regional field has unresolved administrative vacancies; fixtures and classification withheld.')
    return e
  }
  if(rule.championship==='indonesiaTriple'&&!wrongSize)return indonesiaTriple(cal,e,ids,rule,opening,closed,!!missing)
  if(rule.championship==='chinaRegional'&&!wrongSize)return chinaRegionalLeague(cal,e,ids,rule,opening,closed,!!missing)
  const regularStart=missing||earlyProjection?opening:opening<cal.input.start?cal.input.start:opening
  const regularEndDate=rule.splitOn?finish+'-'+rule.splitOn:rule.split?
    day(closed,-Math.floor((Date.parse(closed)-Date.parse(regularStart))/259200000)):closed
  // Série B's opening projection is enabled only with playable Série C,
  // so their verified sporting boundary can settle reciprocally.
  const projectedBrazilB=code==='BRA.2'&&missing&&projectedOpening161(p)
  const supplemental=(cal.input.options.schedulePolicy==='published-2027-v2'||cal.input.options.schedulePolicy==='published-2027-v3')&&cal.hasSupplemental(e)
  if (missing && !wrongSize && rule.provisional&&!projectedBrazilB&&!supplemental) {
    e.deferred = true
    if(cal.input.options.fixturePolicy){
      if(rule.championship==='periods'){
        warning(e,'Opening period standings unknown. Only the closing period is simulated.')
        return periodLeague(cal,e,ids,rule,opening,closed,{},true)
      }
      // Project only future regular matchdays. Missing points cannot seed
      // split groups, determine league winners or trigger promotion.
      schedule(cal,e,ids,rule.legs??2,'league',opening,regularEndDate,rule.winterBreak,true)
      warning(e,'Projected regular-season fixtures. Opening standings unknown. Ranking and awards deferred.')
    }else warning(e, 'No opening scores. Next season starts with this membership. No results or awards inferred.')
    return e
  }
  if (wrongSize || missing&&!projectedBrazilB&&!supplemental) {
    warning(e, 'Incomplete membership or missing mid-season results. Table and progression unavailable.')
    return e
  }
  if (rule.excludeAnnulled && p?.results.some(r => !r.counts)) {
    const active = new Set(p.results.filter(r => r.counts).flatMap(r => [r.home, r.away]))
    const voided = new Set(p.results.filter(r => !r.counts).flatMap(r => [r.home, r.away]))
    ids = ids.filter(id => !voided.has(id) || active.has(id))
    warning(e, 'Clubs with only annulled matches are excluded from future fixtures and standings.')
  }
  // Known unplayed fixtures consume the same directed pairing quota as
  // recorded results. Only the residual schedule is generated.
  const recorded=p&&cal.recordedLeagues.get(editionKey(e))
  const pending=new Map(recorded)
  if(cal.c45 && p?.scheduled?.length) {
    const dates=new Set<string>()
    for(const g of p.scheduled) {
      for(const id of [g.home,g.away]) {
        check(!dates.has(g.date+'/'+id),'Duplicate scheduled league booking')
        dates.add(g.date+'/'+id)
      }
      const key=g.home+'/'+g.away
      const slot=pending.has(key+'/'+g.round)?key+'/'+g.round:key
      const result=pending.get(slot)
      pending.delete(slot)
      cal.game(e,{...g,...result,stage:'league'},undefined,true)
    }
  }
  for(const result of pending.values()){
    cal.game(e,{...result,stage:'league',counts:true},undefined,true)
  }
  if(p?.opening?.postponed&&!pending.has(p.opening.postponed.home+'/'+p.opening.postponed.away)){
    // Only the pairing was known. Use the existing simulation scheduler
    // for the new slot. Never import the later rearrangement or result.
    cal.game(e,{...p.opening.postponed,stage:'league',date:day(cal.input.start,14),publishedPairing:true})
    warning(e,'Postponed fixture. Replacement date projected in simulation.')
  }
  const adjustments: Record<string, number> = {}
  for (const d of p?.deductions ?? []) {
    validDate(d.knownBy)
    check(d.knownBy <= cal.input.start && Number.isInteger(d.delta) && !!e.clubs[d.club], 'Invalid deduction')
    if(d.knownBy>cal.input.date)continue
    adjustments[d.club] = (adjustments[d.club] ?? 0) + d.delta
  }
  if (cal.input.date>=cal.input.start&&!p?.deductions?.length) for (const [id, r] of Object.entries(p?.standings ?? {})) if (ids.includes(id)) adjustments[id] = r.adjustment
  if(p?.opening)warning(e,'Published league fixtures. Round dates are provisional until individual dates are confirmed.')
  else if(supplemental&&e.fixtures.some(f=>f.publishedPairing&&!f.score))warning(e,'Verified published fixtures retained; unconfirmed kickoff dates are provisional.')
  else if(cal.input.options.schedulePolicy==='published-2027-v1'&&e.fixtures.some(f=>f.publishedPairing&&f.publishedDate&&!f.score))warning(e,'Verified published fixtures retained. Uncovered league dates are projected.')
  else warning(e, 'Generated league dates. Ties still level after the configured criteria use seeded lots.')
  // With no published template, schedule the remaining pairings after the
  // imported standings. Never project a second game over a recorded score.
  const cutoffOpt=cal.input.options.historicalCutoff
  let floor=earlyProjection?cal.origin:recorded&&!p?.scheduled?.length
    ?cutoffOpt??cal.input.start
    :cal.input.start
  if(cal.input.options.gapFillPolicy&&recorded&&!p?.scheduled?.length&&cutoffOpt&&cutoffOpt>cal.input.start){
    const lastRecorded=e.fixtures.filter(f=>f.counts&&f.stage==='league'&&f.source==='historical').reduce((max,f)=>f.date>max?f.date:max,'')
    if(lastRecorded&&day(lastRecorded,7)<cutoffOpt){
      const nextSlot=day(lastRecorded,4)
      floor=nextSlot<cal.input.start?cal.input.start:nextSlot<cutoffOpt?nextSlot:cutoffOpt
    }
  }
  const verifiedRun=cal.input.options.schedulePolicy&&!p?.scheduled?.length?cal.verifiedLeagueRun(e,ids):undefined
  // A late isolated result is not evidence that every earlier round has
  // been played. Estimate the covered portion of the regular season from
  // its fixture quota, not the date of its last surviving record. Spread
  // uncovered pairings over the corresponding earlier window. Keep a
  // complete published run and sufficiently dense results authoritative.
  if(cal.input.options.gapFillPolicy==='deterministic-v2'&&!verifiedRun&&recorded&&!p?.scheduled?.length&&cutoffOpt&&cutoffOpt>cal.origin){
    const first=opening>cal.origin?opening:cal.origin
    const span=(Date.parse(regularEndDate)-Date.parse(opening))/86400000
    const quota=(rule.legs??2)*ids.length*(ids.length-1)/2
    const past=e.fixtures.filter(f=>f.counts&&f.stage==='league'&&f.date<cutoffOpt).length
    if(span>0&&quota>0&&first<cutoffOpt){
      const elapsed=Math.min(1,Math.max(0,(Date.parse(cutoffOpt)-Date.parse(opening))/86400000/span))
      // A two-round tolerance avoids inventing extra matches for ordinary
      // postponements, uneven matchweeks or small template-date deviations.
      if(quota*elapsed-past>=2*Math.floor(ids.length/2)){
        const equivalent=day(opening,Math.floor(span*past/quota))
        const earliest=equivalent>first?equivalent:first
        if(earliest<floor)floor=earliest
      }
    }
  }
  if(verifiedRun&&day(verifiedRun.through,1)>floor)floor=day(verifiedRun.through,1)
  const start = opening < floor ? floor : opening
  if (rule.championship === 'periods') {
    return periodLeague(cal, e, ids, rule, opening, closed, adjustments)
  }
  const split = rule.split
  const cutoff = regularEndDate
  // A partial supplement is not evidence of earlier results or complete standings.
  const regularQuota=ids.length*(ids.length-1)*(rule.legs??2)/2
  const known=e.fixtures.filter(f=>f.stage==='league'&&f.counts).length
  const holdHistory=supplemental&&cal.input.options.gapFillPolicy!=='deterministic-v2'&&!p?.scheduled?.length&&known<regularQuota&&!verifiedRun
  if(holdHistory){
    e.deferred=true
    warning(e,'Verified fixtures retained; incomplete fixture/result coverage prevents complete standings and movement.')
  }else {
    const fillOpening=supplemental&&cal.input.options.gapFillPolicy==='deterministic-v2'&&!p?.scheduled?.length&&!verifiedRun&&cutoffOpt&&start<cutoffOpt&&cutoffOpt<=cutoff
    // Use the actual season span and known score count to estimate missing
    // pre-opening games. Published future fixtures already consume their quota.
    const elapsed=fillOpening?Math.min(1,Math.max(0,(Date.parse(cutoffOpt)-Date.parse(opening))/Math.max(1,Date.parse(cutoff)-Date.parse(opening)))):0
    const past=e.fixtures.filter(f=>f.stage==='league'&&f.counts&&f.date<(cutoffOpt??'')).length
    const openingGap=fillOpening?{cutoff:cutoffOpt,target:Math.max(0,Math.round(regularQuota*elapsed)-past)}:undefined
    schedule(cal, e, ids, rule.legs ?? 2, 'league', projectedBrazilB?opening:start, cutoff, rule.winterBreak,!!projectedBrazilB,undefined,verifiedRun?.round,openingGap)
  }
  const ranking = { ...rule, ...cal.input.options.rankings?.[code], ...cal.regulation(code,label)?.ranking }
  const unresolved=rule.championship==='greekTie'?[] as string[][]:undefined
  const projected=projectedBrazilB?projectMissingRounds(cal,e,ids,rule.legs??2,'league'):[]
  e.table = standings(ids, [...projected,...e.fixtures], adjustments, ranking, cal.input.seed, editionKey(e),[],[],unresolved)
  if(projectedBrazilB)rememberTable(e,'league',e.table)
  if (holdHistory||e.fixtures.some(f => !f.score)) return e
  if (split) {
    check(split.sizes.every(n => Number.isInteger(n) && n >= 2) && split.sizes.reduce((a, b) => a + b, 0) === ids.length, 'Bad split')
    if (split.positions) check(split.positions.length===split.sizes.length &&
      split.positions.every((g,i)=>g.length===split.sizes[i] && g.every(r=>Number.isInteger(r)&&r>=1&&r<=ids.length)) &&
      new Set(split.positions.flat()).size===ids.length,'Invalid split positions')
    if(cal.input.options.domesticPolicy?.startsWith('selective-'))rememberTable(e,'league',e.table)
    const splitAfter=p?.opening||cal.input.options.fixturePolicy?e.fixtures.reduce((last,f)=>f.date>last?f.date:last,cutoff):cutoff
    const splitArchive=splitResults(code,label,cal.input.options.resultPolicy)
    const publishedSplit=cal.cutoff&&splitArchive.length&&e.fixtures.every(f=>f.source==='historical')?splitArchive:[]
    let offset = 0
    e.splits = []
    e.table = split.sizes.flatMap((size, i) => {
      const group = split.positions?.[i]?.map(rank=>e.table![rank-1]) ?? e.table!.slice(offset, offset + size)
      offset += size
      const members = group.map(r => r.club), stage = 'split-' + (i + 1)
      e.splits!.push(members)
      const legs = Array.isArray(split.legs) ? split.legs[i] : split.legs
      const policy = Array.isArray(split.carry) ? split.carry[i] : split.carry
      check(Number.isInteger(legs) && legs >= 0 && !!policy, 'Invalid split group')
      const splitStart=day(splitAfter,split.chanceLiga?6:4)
      if (split.knockout === i) {
        check(size === 4, 'Expected four clubs in placement bracket')
        const winners = cal.round(e, stage + '-SF', [0, 1].map(j => ({ home: members[3-j], away: members[j] })), splitStart, 2)
        if(split.chanceLiga&&playoffPolicy(cal.input.options.domesticPolicy))
          rememberTable(e,stage+'-SF',group)
        if (!winners) return group
        if(split.chanceLiga) winners.sort((a,b)=>members.indexOf(a)-members.indexOf(b))
        const result = cal.tie(e, stage + '-final', winners[1], winners[0], day(splitStart,14), 2)
        if (!result) return group
        return [result.winner, result.loser, ...members.filter(id => !winners.includes(id))]
          .map((id, j) => ({ ...group.find(r => r.club === id)!, rank: offset - size + j + 1 }))
      }
      const rankingHere = { ...ranking }
      // A split repeats regular-season pairings. Only restore a complete
      // schedule matching the actual group after the first phase is final.
      const cutoffDate=cal.cutoff
      const phase=publishedSplit.filter(([,a,b])=>members.includes(String(a))&&members.includes(String(b)))
      if(cutoffDate&&legs&&phase.length===legs*size*(size-1)/2){
        for(const [date,home,away,hg,ag] of phase){
          check(typeof date==='string'&&typeof home==='string'&&typeof away==='string'&&typeof hg==='number'&&typeof ag==='number','Invalid split score')
          const past=date<cutoffDate
          cal.game(e,{stage,date,home,away,publishedDate:true,publishedPairing:true,
            ...(past?{source:'historical' as const,score:{hg,ag}}:{})},undefined,true)
        }
      } else if(split.chanceLiga) {
        check(size===6 && legs===1,'Invalid Czech split')
        // Both groups use the same relative seeding. First three host
        // three matches. Head-to-heads use the regular season alone.
        const draw=['243561','453612','561423','516234','132546']
        draw.forEach((pairs,i)=>{
          for(let j=0;j<6;j+=2) cal.game(e,{stage,round:i+1,date:day(splitStart,7*i),
            home:members[Number(pairs[j])-1],away:members[Number(pairs[j+1])-1]})
        })
        rankingHere.order=['coefficient','headPoints','headGd','headGoals','gd','gf','discipline']
        rankingHere.coefficient=Object.fromEntries(group.map(r=>[r.club,r.points]))
        rankingHere.priorHeadOnly=true
      } else if(code.startsWith('GRE.3.')&&cal.input.options.domesticPolicy==='selective-v9'&&size>=4&&size<=6){
        // EPO appendix B. Draw numbers refer to the regular-season ranks.
        const keys=size===6?[3,4,1,5,0,2]:[0,1,2,3,4]
        const rounds=size===6?['415362','152436','123456','234561','315264']:
          size===5?['1234','2345','3152','1524','4153']:['3124','1243','2314']
        rounds.forEach((row,j)=>{
          for(let k=0;k<row.length;k+=2)cal.game(e,{stage,round:j+1,date:day(splitStart,7*j),
            home:members[keys[Number(row[k])-1]],away:members[keys[Number(row[k+1])-1]]})
        })
      } else if(code.startsWith('SRB.')&&year>=2026&&playoffPolicy(cal.input.options.domesticPolicy)){
        const draw=serbianDraw(size)
        draw.forEach((pairs,j)=>pairs.forEach(([a,b])=>cal.game(e,{
          stage,round:j+1,date:day(splitStart,4*j),home:members[a],away:members[b]
        })))
      } else if(code==='BUL.1'&&legs===1&&playoffPolicy(cal.input.options.domesticPolicy)){
        // BFU art. 2. The upper half of the relegation group hosts one
        // additional round. Orient the matching at distance size / 2 by seed.
        roundRobin(members,1).forEach((pairs,j)=>{
          for(const pair of pairs){
            const a=members.indexOf(pair.home),b=members.indexOf(pair.away)
            const distance=(b-a+size)%size
            const reverse=distance>size/2||distance===size/2&&a>b
            cal.game(e,{stage,round:j+1,date:day(splitStart,4*j),
              home:reverse?pair.away:pair.home,away:reverse?pair.home:pair.away})
          }
        })
      } else if (legs) schedule(cal,e,members,legs,stage,splitStart,closed)
      if (split.regularRank) {
        rankingHere.order=['coefficient']
        delete rankingHere.twoClubOrder
        rankingHere.coefficient=Object.fromEntries(group.map(r=>[r.club,-r.rank]))
      }
      if (cal.modern && policy!=='full')
        warning(e,'Split points include the carry adjustment. Played and goal totals include the regular season.')
      const prior = policy === 'reset' ? [] : e.fixtures.filter(g =>
        g.stage === 'league' && members.includes(g.home) && members.includes(g.away))
      const carry = policy === 'reset' ? [] : group.map(r => ({ ...r }))
      if ((policy === 'meetings-half'||policy==='meetings-floor')) {
        const mutual = standings(members, prior, {}, ranking, cal.input.seed, editionKey(e))
        for (const row of carry) row.points = mutual.find(r => r.club === row.club)!.points
      }
      if (policy === 'half' || policy === 'floor' || (policy === 'meetings-half'||policy==='meetings-floor')) {
        rankingHere.order = ['rounding', ...(rankingHere.order ?? ['gd', 'gf'] as const)]
        rankingHere.rounding = {}
        for (const row of carry) {
          const half = row.points / 2
          row.points = policy === 'floor'||policy==='meetings-floor' ? Math.floor(half) : Math.ceil(half)
          if (cal.modern) row.adjustment=row.points-3*row.won-row.drawn
          rankingHere.rounding[row.club] = half - row.points
        }
      }
      return standings(members, e.fixtures.filter(g => g.stage === stage), {}, rankingHere, cal.input.seed, editionKey(e), carry, prior)
        .map(row => ({ ...row, rank: offset - size + row.rank }))
    })
    if (e.fixtures.some(f => !f.score)) return e
  }
  const regularEnd=p?.opening||cal.input.options.fixturePolicy?e.fixtures.reduce((last,f)=>f.date>last?f.date:last,closed):closed
  const before=cal.input.options.domesticPolicy?.startsWith('selective-')?e.table.map(r=>({...r})):undefined
  const finished=finishOrder(cal,e,rule,day(regularEnd,4),unresolved)
  if(before&&(rule.championship==='placement'||before.some((r,i)=>r.club!==e.table![i].club)))
    rememberTable(e,e.splits?'split':'league',before)
  if(!finished)return e
  if(rule.championship!=='seededFour'&&rule.championship!=='neutralSix')e.champion = e.table[0].club
  if(revisedFederations(cal.input.options.domesticPolicy)&&code.startsWith('SCO.5.'))
    e.champion=e.table.find(r=>!reserveTeam(e.clubs[r.club],cal.input.options))?.club
  e.complete = promotion(cal, e, rule, day(regularEnd, 4))
  return e
}

// Two independent single-round seasons, each with a top/bottom split.
// Preserve both tables and use only league games in the aggregate records.
// Liga MX has two distinct trophies. The regular classifications alone
// form the annual table; Liguilla matches never add league points.
function mexicanLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule){
  const key=editionKey(e), next=year+1
  const ranking={...rule,...cal.input.options.rankings?.[e.competition]}
  const rounds=roundRobin(shuffle(ids.slice().sort(),cal.input.seed,key+'mexican'),1)
  const restored=year===2025?mexicoOpening(cal.input.start):undefined
  let carried:import('./types').Row[]=[]
  e.periodChampions={}
  for(const stage of ['opening','closing'] as const){
    const isOpening=stage==='opening'
    if(isOpening&&restored){
      carried=restored.table.map(r=>({...emptyRow(r.club!),...r}))
      rememberTable(e,stage,carried)
      e.periodChampions.opening=restored.champion
      e.table=carried
      warning(e,'Apertura 2025 final standings and champion are historical; match-level and away statistics unavailable.')
      continue
    }
    const y=isOpening?year:next
    const start=y+(isOpening?'-07-17':'-01-09'),end=y+(isOpening?'-11-08':'-04-26')
    const template=isOpening?rounds:rounds.map(r=>r.map(g=>({home:g.away,away:g.home})))
    schedule(cal,e,ids,1,stage,start,end,undefined,false,template)
    const fixtures=e.fixtures.filter(f=>f.stage===stage)
    const table=standings(ids,fixtures,{},ranking,cal.input.seed,key+stage)
    rememberTable(e,stage,table)
    e.table=isOpening?table:standings(ids,fixtures,{},ranking,cal.input.seed,key,carried)
    if(fixtures.some(f=>!f.score))return e
    const playoffEnd=cal.datedTemplate(e,ids)?.stages[stage]?fixtures.reduce((last,f)=>f.date>last?f.date:last,end):end
    const rank=new Map(table.map(r=>[r.club,r.rank]))
    let entrants=table.slice(0,8).map(r=>r.club)
    for(const [round,offset,returnOffset] of [['QF',6,13],['SF',17,20],['final',25,28]] as const){
      entrants.sort((a,b)=>rank.get(a)!-rank.get(b)!)
      const results=entrants.slice(0,entrants.length/2).map((high,i)=>{
        const low=entrants[entrants.length-1-i]
        return cal.tie(e,stage+'-'+round,low,high,day(playoffEnd,offset),2,false,
          stage+'-'+round+'.'+(i+1),day(playoffEnd,returnOffset),false,round==='final'?undefined:high,round!=='final')
      })
      if(results.some(r=>!r))return e
      entrants=results.map(r=>r!.winner)
    }
    e.periodChampions[stage]=entrants[0]
    if(isOpening)carried=table
  }
  e.champion=e.periodChampions.closing
  e.complete=true
  return e
}

function periodLeague(cal: Calendar, e: Edition, ids: string[], rule: LeagueRule,
  opening: string, closed: string, adjustments: Record<string, number>, closingOnly=false) {
  const year = Number(opening.slice(0, 4))
  const key = editionKey(e)
  const ranking = { ...rule, ...cal.input.options.rankings?.[e.competition] }
  e.periods = []
  const restored=cal.input.options.qualificationPolicy==='annex-v3'&&cal.input.start===maltaOpening.cutoff&&e.competition==='MLT.1'&&e.season===maltaOpening.season&&e.fixtures.some(f=>f.stage==='opening'&&f.source==='historical')
  for (const [stage, start, stop, end] of [
    ['opening', opening, year + '-11-01', restored?(year+1)+'-01-11':year + '-12-22'],
    ['closing', (year+1) + (restored?'-01-16':'-01-05'), (year+1) + '-03-17', closed]
  ]) {
    if(closingOnly&&stage==='opening')continue
    schedule(cal, e, ids, 1, stage, start, stop)
    const games = e.fixtures.filter(f => f.stage === stage)
    const table = standings(ids, games, stage === 'opening' ? adjustments : {}, ranking, cal.input.seed, key + stage)
    e.table = table
    if (games.some(g => !g.score)) return e
    if(cal.input.options.domesticPolicy?.startsWith('selective-'))rememberTable(e,stage,table)
    e.table = [0, 6].flatMap(offset => {
      const group = table.slice(offset, offset + 6), members = group.map(r => r.club)
      const name = stage + (offset ? '-bottom' : '-top')
      schedule(cal, e, members, 1, name, day(stop, 5), end)
      return standings(members, e.fixtures.filter(g => g.stage === name), {}, ranking, cal.input.seed, key + name, group, games)
        .map(r => ({ ...r, rank: offset + r.rank }))
    })
    if (e.fixtures.some(g => !g.score)) return e
    e.periods.push(e.table)
  }
  if(closingOnly)return e
  const total = standings(ids, e.fixtures, adjustments, ranking, cal.input.seed, key)
  const [first, second] = e.periods.map(rows => rows.map(r => r.club))
  const [a, b] = first, [c, d] = second
  const top = new Set([a, b, c, d])
  const ordered = total.map(r => r.club)
  const bottom = first.slice(-2), other = second.slice(-2)
  const relegated = bottom.filter(id => other.includes(id))
  const candidates = [...new Set([...bottom, ...other])].filter(id => !top.has(id) && !relegated.includes(id))
  const date = day(closed, 5)
  const malta = cal.c455 && e.competition === 'MLT.1'
  // MFA 7(I)D(c). Only the two unsplit rounds count for unassigned places.
  // Keep all 32 league matches in the displayed statistical records.
  const regular = malta ? standings(ids, e.fixtures.filter(f => f.stage === 'opening' || f.stage === 'closing'),
    adjustments, ranking, cal.input.seed, key).map(row => row.club) : ordered
  const survivors: string[] = []
  if (malta && relegated.length === 1) {
    // D(b)(ii). The repeat finisher is always 12th, even with a bye.
    if (candidates.length === 2) {
      const result = cal.tie(e, 'relegation-2', candidates[0], candidates[1], date, 1, true)
      if (!result) return e
      survivors.push(result.winner)
      relegated.unshift(result.loser)
    } else if (candidates.length === 1) {
      relegated.unshift(candidates[0])
    } else {
      // Both opponents are protected. D(b)(ii) names no replacement.
      // Project the last unassigned club under D(c) pending a ruling.
      warning(e, 'Too few eligible relegation candidates. Both opponents protected. Using pre-split order pending Malta FA ruling.')
      relegated.unshift(regular.filter(id => !top.has(id) && !relegated.includes(id)).at(-1)!)
    }
  } else if (malta && !relegated.length && candidates.length < 4) {
    // D(b)(iii). Protection in a four-club field replaces both playoffs.
    const eligible = regular.filter(id => candidates.includes(id))
    if (eligible.length < 2) {
      warning(e, 'Too few eligible relegation candidates. Using pre-split order pending Malta FA ruling.')
      eligible.unshift(...regular.filter(id => !top.has(id) && !eligible.includes(id)).slice(eligible.length - 2))
    }
    relegated.push(...eligible.slice(-2))
  } else {
    // The bye and fallback logic here is for legacy draws. In C4.5.5
    // Malta reaches this branch with zero or four unprotected candidates.
    const places = 2 - relegated.length
    if (candidates.length < places) {
      warning(e, 'Too few eligible relegation candidates. Remaining places use aggregate order.')
      for (const id of ordered.slice().reverse()) {
        if (candidates.length === places) break
        if (!top.has(id) && !relegated.includes(id) && !candidates.includes(id)) candidates.push(id)
      }
    }
    while (candidates.length < 2 * (2 - relegated.length)) relegated.push(candidates.shift()!)
    while (candidates.length) {
      const result = cal.tie(e, 'relegation-' + (relegated.length+1), candidates.shift()!, candidates.pop()!, date, 1, true)
      if (!result) return e
      if (malta) survivors.push(result.winner)
      relegated.push(result.loser)
    }
    if (malta) {
      // Within each pair include split games only for two Bottom 6 regulars.
      for (const pair of [survivors, relegated]) {
        const order = pair.every(id => first.indexOf(id) >= 6 && second.indexOf(id) >= 6) ? ordered : regular
        pair.sort((x,y) => order.indexOf(x) - order.indexOf(y))
      }
    }
  }
  let leaders: string[]
  if (a === c) leaders = [a, ...ordered.filter(id => id === b || id === d)]
  else {
    let finalists = [a, c]
    if (top.size === 4) {
      const winners = cal.round(e, 'title-SF', [{ home:a, away:d }, { home:c, away:b }], date, 1, true)
      if (!winners) return e
      finalists = winners
    } else if (top.size === 3 && b !== d) {
      const bye = a === d ? a : c
      const [h, v] = [...top].filter(id => id !== bye)
      const semi = cal.tie(e, 'title-SF', h, v, date, 1, true)
      if (!semi) return e
      finalists = [bye, semi.winner]
    }
    const final = cal.tie(e, 'title-final', finalists[0], finalists[1], day(date, 7), 1, true)
    if (!final) return e
    leaders = [final.winner, final.loser, ...ordered.filter(id => top.has(id) && !finalists.includes(id))]
  }
  const middle = regular.filter(id => !leaders.includes(id) && !relegated.includes(id) && !survivors.includes(id))
  e.table = unique([...leaders, ...middle, ...survivors, ...relegated]).map((club, i) => ({ ...total.find(r => r.club === club)!, rank: i+1 }))
  e.complete = true
  e.champion = leaders[0]
  return e
}

export function pairs(ids: string[]): Pairing[] {
  check(ids.length % 2 === 0, 'Odd draw')
  return ids.slice(0, ids.length / 2).map((home, i) => ({ home, away: ids[ids.length - 1 - i] }))
}

export function cup(cal: Calendar, code: string, title: string, year: number, leagues: Map<string, Edition>, p?: Pack, european = new Set<string>()) {
  const modern=cal.modern
  const fa = code === 'ENG.FA', winter = year + 1
  const division = (tier: number) => leagues.get('ENG.' + tier)?.table?.map(r => r.club).sort() ?? []
  const eligible = [1, 2, 3, 4, ...(fa ? [5] : [])].flatMap(division)
  const nonLeague=(tier:number)=>[...leagues.entries()].filter(([id])=>id.startsWith('ENG.'+tier+'.'))
    .flatMap(([,g])=>g.table?.map(r=>r.club)??[]).sort()
  const qualifying=modern && fa && !p?.ties?.length && division(5).length===24 && nonLeague(6).length===48
  if (qualifying) eligible.push(...nonLeague(6),...nonLeague(7),...nonLeague(8))
  const known=englishOpening(cal,code,season(year))
  const e = cal.open(code, title, season(year), known ? [...known.lower,...known.upper] : p?.ties?.length ? Object.keys(p.clubs) : eligible, p)
  const draw = (ids: string[], stage: string) => shuffle(unique(ids).slice().sort(), cal.input.seed, editionKey(e) + stage)
  const section=(ids:string[])=>cal.c45 && (!fa || cal.input.options.cupRegions || cal.input.options.regions)
    ?regionalPairs(cal,ids,!fa):pairs(ids)
  if(cal.c45 && !fa && !Array.isArray(p?.ties?.[0]))
    warning(e,'Generated early League Cup sections use approximate north and south assignments.')
  const cutoff=cal.cutoff
  let pool: string[] = []
  if(known?.fa){
    const first=cal.round(e,'R1',pairs(known.lower),known.first)
    if(!first)return e
    const second=cal.round(e,'R2',pairs(draw(first,'R2')),known.second??year+'-12-05')
    if(!second)return e
    pool=[...known.upper,...second]
  } else if(known&&cutoff){
    let entrants=known.lower
    if(known.first==='PRE'){
      const winners=cal.round(e,'PRE',pairs(entrants),year+'-07-29',1,false,true)
      if(!winners)return e
      entrants=[...known.others,...winners]
    }
    const first=cal.round(e,'R1',section(entrants),year+'-08-12',1,false,true)
    if(!first)return e
    pool=[...first,...known.upper]
  } else if (p?.ties?.length && Array.isArray(p.ties[0])) {
    check(p.ties.length === (fa ? 32 : 2), 'Incomplete opening cup draw')
    const stage = p.round ?? (fa ? 'R3' : 'SF')
    const games = (p.ties as string[][]).map(([home, away]) => ({ home, away }))
    const winners = cal.round(e, stage, games, winter + (fa ? '-01-10' : '-01-13'), p.legs ?? (fa ? 1 : 2))
    if (!winners) return e
    pool = winners
  } else if (p?.ties?.length) {
    const ties = p.ties as Draw[], outcomes = new Map<string, Outcome>()
    check(ties.length === 37 && new Set(ties.map(t => t.id)).size === 37, 'Incomplete League Cup draw')
    for (const stage of ['PRE', 'R1']) {
      const games = ties.filter(t => t.round === stage).sort((a, b) => a.id < b.id ? -1 : 1)
      const used: string[] = []
      for (const t of games) {
        const h = resolveSlot(t.first, outcomes), a = resolveSlot(t.second, outcomes)
        used.push(h, a)
        const result = cal.tie(e, stage, h, a, year + (stage === 'PRE' ? '-08-01' : modern?'-08-08':'-08-11'), 1, false, t.id, undefined, true)
        if (result) outcomes.set(t.id, result)
      }
      unique(used, stage)
      if (!games.every(g => outcomes.has(g.id))) return e
      if (stage === 'R1') pool = games.map(g => outcomes.get(g.id)!.winner)
    }
    if (!division(1).length) { warning(e, 'Missing Premier League entrants.'); return e }
    pool.push(...division(1))
  } else {
    if (eligible.length < 2) { warning(e, 'No cup field available.'); return e }
    warning(e, 'Generated domestic cup field from available divisions only.')
    pool = eligible
    if (!fa && pool.length === 92) {
      let early = draw(pool.slice(20), 'R1')
      const exempt=division(1).filter(id=>european.has(id)).length
      // R3 must comprise 32 clubs, including all European byes.
      const target=modern && exempt ? 44-exempt : 36
      if (target<36) {
        const number=2*(72-target*2)
        const low=division(4)
        const previous=cal.editions.find(g=>g.competition==='ENG.4'&&g.season===season(year-1))
        const ranked=previous?.table?.map(r=>r.club)??[]
        const prelim=low.sort((a,b)=>(ranked.includes(b)?ranked.indexOf(b):99)-(ranked.includes(a)?ranked.indexOf(a):99)).slice(0,number)
        const results=cal.round(e,'PRE',pairs(draw(prelim,'PRE')),year+'-08-01',1,false,true)
        if (!results) return e
        early=draw([...early.filter(id=>!prelim.includes(id)),...results],'R1')
      }
      const n=2*(early.length-target)
      const winners = cal.round(e, 'R1', section(early.slice(0,n)), year + '-08-12', 1, false, true)
      if (!winners) return e
      pool = [...winners, ...early.slice(n), ...division(1)]
    }
    if (qualifying) {
      // Replays end with fourth qualifying. Trim a partial pyramid by
      // drawing only the ties needed to supply 32 non-league qualifiers.
      let field=nonLeague(8)
      const rounds:[string,string,number][]=[
        ['preliminary','08-22',cal.c45?136:104],['Q1','09-05',112],['Q2','09-19',80],['Q3','10-03',40],['Q4','10-17',32]
      ]
      for (const [stage,md,target] of rounds) {
        if (stage==='Q1') field.push(...nonLeague(7))
        if (stage==='Q2') field.push(...nonLeague(6))
        if (stage==='Q4') field.push(...division(5))
        const count=Math.max(0,field.length-target)
        if (!count) continue
        const entrants=draw(field,stage)
        const date=year+'-'+md
        const winners=section(entrants.slice(0,count*2)).map(pair=>{
          const match=cal.game(e,{...pair,date,stage})
          if (!match.score) return
          if (match.score.hg===match.score.ag)
            return cal.tie(e,stage+'-replay',pair.away,pair.home,day(cal.c45?match.date:date,4))?.winner
          match.winner=match.score.hg>match.score.ag?pair.home:pair.away
          return match.winner
        })
        if (winners.some(id=>!id)) return e
        field=[...entrants.slice(2*count),...winners as string[]]
      }
      pool=[...[1,2,3,4].flatMap(division),...field]
    }
    if (fa && pool.length > 64) {
      // Only selected divisions enter. Reduce to the December/January
      // bracket size before inserting clubs with third-round byes.
      const late = [...division(1), ...division(2)]
      const target = 64 - late.length
      pool = pool.slice(late.length)
      if (pool.length > 2 * target) {
        const entrants = draw(pool, 'R1')
        const n = 2 * (pool.length - 2 * target)
        const winners = cal.round(e, 'R1', pairs(entrants.slice(0, n)), year + (modern?'-11-07':'-11-01'))
        if (!winners) return e
        pool = [...entrants.slice(n), ...winners]
      }
      const entrants = draw(pool, 'R2')
      const n = 2 * (pool.length - target)
      const winners = cal.round(e, 'R2', pairs(entrants.slice(0, n)), year + (modern?'-12-05':'-12-01'))
      if (!winners) return e
      pool = [...entrants.slice(n), ...winners, ...late]
    }
  }
  const dates = fa && modern && year>=2026 ? ['01-09','02-13','03-06','04-03','04-24','05-22'] : fa ? ['01-10', '02-08', '03-05', '04-04', '04-25', '05-23'] : ['08-12', '08-26', '09-23', '10-28', '12-16', '01-13', '03-21']
  while (pool.length > 1) {
    const depth = Math.ceil(Math.log2(pool.length))
    const stage = depth === 1 ? 'final' : depth === 2 ? 'SF' : depth === 3 ? 'QF' : 'last-' + 2 ** depth
    const d = dates[dates.length - depth]
    check(d, 'Cup too large')
    const n = 2 * (pool.length - 2 ** (depth - 1))
    // Give byes to this season's European entrants first.
    const byes = !fa && depth === 6 ? division(1).filter(id => pool.includes(id) && european.has(id)).slice(0, pool.length - n) : []
    const entrants = [...draw(pool.filter(id => !byes.includes(id)), stage), ...byes]
    if (modern && !fa && depth===6 && byes.length<pool.length-n) {
      // Fill remaining byes with first-round survivors before new entrants.
      entrants.sort((a,b)=>Number(byes.includes(a))-Number(byes.includes(b)) ||
        Number(division(1).includes(b))-Number(division(1).includes(a)))
    }
    // EFL 2026/27 semifinal return week follows both January UEFA
    // matchdays. A seven-day interval would consume the first of them.
    const actual=cutoff&&cupEntrants(code,e.season,stage,cutoff,pool,cal.input.options.resultPolicy)
    if(actual)entrants.splice(0,entrants.length,...actual)
    const returnDate=cal.c452 && !fa && depth===2 && year>=2026
      ? winter+'-02-03' : undefined
    const winners = cal.round(e, stage, (!fa && depth===6 ? section : pairs)(entrants.slice(0, n)), (fa || depth <= 2 ? winter : year) + '-' + d,
      !fa && depth === 2 ? 2 : 1, depth === 1 || fa && depth === 2, !fa && depth > 2, returnDate)
    if (!winners) return e
    pool = [...entrants.slice(n), ...winners]
  }
  check(pool.length === 1, 'Empty cup')
  e.champion = pool[0]; e.complete = true
  return e
}

// A reusable knockout definition for other associations. The first draw
// trims to a power of two. Later rounds always use the surviving field.
function koreanLowerChampionship(cal:Calendar,p:Pack,year:number,leagues:Map<string,Edition>,rule:CupRule) {
  const sources=['KOR.3','KOR.4'].map(code=>leagues.get(code))
  const ids=sources.flatMap(e=>e?(e.table?.map(r=>r.club)??Object.keys(e.clubs)):[])
  const e=cal.open(p.competition,p.title,String(year),ids)
  // The 2026 quarter-finals preceded the July anchor; do not seed a
  // new bracket or infer survivors from league form.
  if(year===2026||sources.some(g=>!g||g.deferred)||ids.length<17||ids.length>32){
    e.deferred=true
    warning(e,'Opening bracket or complete K3/K4 field unavailable. No earlier results or trophy inferred.')
    return e
  }
  warning(e,'KFA five-round championship, all K3/K4 participants including reserve entrants. Future draws, byes and dates projected; no AFC nomination.')
  let field=ids.slice().sort()
  for(const [i,round] of rule.rounds.entries()){
    const order=shuffle(field,cal.input.seed,editionKey(e)+'/round/'+i)
    const count=2*(field.length-2**(4-i))
    const playing=order.slice(0,count),byes=order.slice(count)
    const matches=Array.from({length:count/2},(_,j)=>({home:playing[2*j],away:playing[2*j+1]}))
    const winners=cal.round(e,i===4?'final':i===3?'SF':i===2?'QF':i===1?'R16':'R1',matches,year+'-'+round.on,1,false)
    if(!winners)return e
    field=[...byes,...winners]
  }
  e.complete=true
  e.champion=field[0]
  return e
}

// 2026/27 ADIB Cup: all 14 top-flight clubs play six distinct opponents,
// exactly three home and three away, then rank-seeded single-leg knockouts.
function emiratesLeagueCup(cal:Calendar,p:Pack,year:number,leagues:Map<string,Edition>,rule:CupRule){
  const league=leagues.get('UAE.1')
  const ids=league?.table?.map(r=>r.club)??Object.keys(league?.clubs??{})
  const e=cal.open(p.competition,p.title,season(year),ids)
  if(year<2026||ids.length!==14){
    e.deferred=true
    warning(e,'Earlier knockout edition or complete top-flight membership unavailable; no earlier bracket inferred.')
    return e
  }
  warning(e,'2026/27 six-match league phase and seeded knockouts; future draws and dates projected. No AFC nomination.')
  const pairs=leaguePhase(ids,6,cal.input.seed,editionKey(e)+'/draw')
  const dates=['09-19','10-10','10-31','11-14','12-05','01-16']
  for(const [i,round] of pairs.entries())for(const g of round)
    cal.game(e,{...g,stage:'league',round:i+1,date:(i===5?year+1:year)+'-'+dates[i]})
  e.table=standings(ids,e.fixtures,{}, {order:['gd','gf','won','discipline']},cal.input.seed,editionKey(e))
  if(e.fixtures.some(f=>!f.score))return e
  const ranked=e.table.slice(0,8).map(r=>r.club)
  const q=cal.round(e,'QF',ranked.slice(0,4).map((home,i)=>({home,away:ranked[7-i]})),(year+1)+'-'+rule.rounds[0].on,1,false,true)
  if(!q)return e
  const semifinal=[[q[0],q[3]],[q[1],q[2]]].map(pair=>{
    const [home,away]=pair.sort((a,b)=>ranked.indexOf(a)-ranked.indexOf(b))
    return {home,away}
  })
  const sf=cal.round(e,'SF',semifinal,(year+1)+'-'+rule.rounds[1].on,1,false,true)
  if(!sf)return e
  const final=cal.tie(e,'final',sf[0],sf[1],(year+1)+'-'+rule.rounds[2].on,1,true,undefined,undefined,true)
  if(final){e.champion=final.winner;e.complete=true}
  return e
}


// SAFF 2025 amendment: two pots, lower pot hosts R32, open draws thereafter.
// Seeded published draws are frozen only when known by the chosen anchor.
function saudiKingCup(cal:Calendar,p:Pack,year:number,previous:Map<string,Edition>,rule:CupRule){
  const jan=year===2025&&cal.input.start==='2026-01-01'
  const jul=year===2026&&cal.input.start==='2026-07-01'
  const opening=jan||jul
  const published=jan?[
    ['c768be99c6d82490b50e','e0f984e160ad82a55dae'],
    ['103d5fc31e74d267e4e7','1832fc1ad9c53356df9c']
  ]:jul?[
    ['c932c0e10cc0c7cc62f7','e0f984e160ad82a55dae'],['594012dd1363c6452bb4','7de9979dfbd6b9f5f51e'],
    ['c3a35e292cbfda90e046','c768be99c6d82490b50e'],['e901e4fe76b820a02b54','1832fc1ad9c53356df9c'],
    ['ddbea21769659f8c0bf5','abad655774b6d824d812'],['949baeb6a8384c6bda1e','a34fc5923008ef8b9062'],
    ['a7c94e2bcf4b2cf0f19a','37a05838c5ffa0be6509'],['937f5e8ff99017036962','49b17cdb594da588cd6c'],
    ['8d0aaca9c9664d65a22f','889bacbd91030c7c191b'],['6fe08034b29f23235642','fb3cf23714ab7f99ccba'],
    ['a356dbeede8d0cc3b1ac','103d5fc31e74d267e4e7'],['57e2aea3f6eab1dd4065','69f900d432b4e92bc1fa'],
    ['466ea7dee5aef10f88d6','794c342ca7e25361b8bb'],['4ef26944abb7ece13e71','5cc16f087f2e9b566f92'],
    ['fa13deeb0e1c92c47b0a','3cd2b03ab3f2eaf8016c'],['d823c735ce90021d12d3','bd7cd699a440407f47bf']
  ]:[]
  const prior=['KSA.1','KSA.2'].map(c=>previous.get(c))
  const [a,b]=prior.map(e=>e?.complete?e.table?.map(r=>r.club)??[]:[])
  const pots=[a.slice(0,15).concat(b.slice(0,1)),a.slice(15).concat(b.slice(1,14))]
  const ids=opening?published.flat():pots.flat()
  const e=cal.open(p.competition,p.title,season(year),ids.filter(id=>!!cal.clubs[id]))
  if(ids.length!==(jan?4:32)||new Set(ids).size!==ids.length||ids.some(id=>!cal.clubs[id])){
    e.deferred=true;warning(e,'Complete prior league rankings or published entrants unavailable; cup field held.');return e
  }
  warning(e,jan?'Published November 2025 semifinal draw; earlier rounds omitted. Exact future dates projected.':'SAFF two-pot first round; open draws thereafter. Future entrants, dates and draws projected where not published.')
  let field=ids
  for(let i=jan?3:0;i<5;i++){
    const stage=['R32','R16','QF','SF','final'][i],date=(i>=3?year+1:year)+'-'+rule.rounds[i].on
    const fixed=opening&&i===(jan?3:0)
    const order=shuffle(field,cal.input.seed,editionKey(e)+'/'+stage)
    const pairings=fixed?published.map(([home,away])=>({home,away})):i===0?
      shuffle(pots[1],cal.input.seed,editionKey(e)+'/lower').map((home,j)=>({home,away:shuffle(pots[0],cal.input.seed,editionKey(e)+'/upper')[j]})):
      Array.from({length:order.length/2},(_,j)=>({home:order[j*2],away:order[j*2+1]}))
    const winners=fixed?pairings.map((pair,j)=>cal.game(e,{...pair,stage,date,tie:stage+'.'+(j+1),leg:1,deciding:true,publishedPairing:true}).winner):
      cal.round(e,stage,pairings,date,1,i===4)
    if(!winners||winners.some(id=>!id))return e
    field=winners as string[]
  }
  e.champion=field[0];e.complete=true
  return e
}

// SAFF Super Cup regulations arts. 2–3: league and cup top two,
// league ranks 3/4 replace duplicates; neutral direct-penalty knockout.
function saudiSupercup(cal:Calendar,p:Pack,year:number,previous:Map<string,Edition>){
  const published=year===2026&&cal.input.start==='2026-07-01'
  const league=previous.get('KSA.1'),cup=previous.get('KSA.Cup')
  const ranked=published?['7de9979dfbd6b9f5f51e','e0f984e160ad82a55dae','c768be99c6d82490b50e']:
    league?.complete?league.table?.map(r=>r.club)??[]:[]
  const final=cup?.complete?cup.fixtures.find(f=>f.stage==='final'&&f.winner):undefined
  const cupTop=published?['e0f984e160ad82a55dae','103d5fc31e74d267e4e7']:
    final?[final.winner!,final.winner===final.home?final.away:final.home]:[]
  const direct=[...ranked.slice(0,2),...cupTop]
  const ids=[...new Set([...direct,...ranked])].slice(0,4)
  const e=cal.open(p.competition,p.title,season(year),ids.filter(id=>!!cal.clubs[id]))
  if(year<2026||cupTop.length!==2||ranked.length<2||ids.length!==4||ids.some(id=>!cal.clubs[id])){
    e.deferred=true;warning(e,'Past edition or complete previous league/cup results unavailable; no super cup entrants inferred.');return e
  }
  warning(e,'SAFF league and cup top two, league pass-down for duplicates. Neutral semifinals and final, direct penalties. Future dates, draws and withdrawals projected.')
  const order=new Set(direct).size===4?[direct[0],direct[3],direct[2],direct[1]]:
    shuffle(ids,cal.input.seed,editionKey(e)+'/draw')
  const sf=cal.round(e,'SF',[{home:order[0],away:order[1]},{home:order[2],away:order[3]}],year+'-08-12',1,true,true)
  if(!sf)return e
  const result=cal.tie(e,'final',sf[0],sf[1],year+'-08-16',1,true,undefined,undefined,true)
  if(result){e.champion=result.winner;e.complete=true}
  return e
}

export function definedCup(cal: Calendar, p: Pack, year: number, leagues: Map<string, Edition>, rule: CupRule,
  previous = new Map<string, Edition>(), european?:ReadonlySet<string>) {
  if(p.competition==='JPN.LeagueCup')return japanLeagueCup(cal,p,year,leagues,previous)
  if(p.competition==='KOR.Cup')return koreaCup(cal,p,year,leagues,european??new Set())
  if(p.competition==='KSA.Supercup')return saudiSupercup(cal,p,year,previous)
  if(p.competition==='KSA.Cup')return saudiKingCup(cal,p,year,previous,rule)
  if(p.competition==='UAE.LeagueCup')return emiratesLeagueCup(cal,p,year,leagues,rule)
  if(p.competition==='KOR.K34Championship')return koreanLowerChampionship(cal,p,year,leagues,rule)
  const first = year === Number(p.season.slice(0, 4))
  const summer = rule.calendar === 'summer'
  const host = p.competition.split('.')[0]
  const policy=cal.input.options.domesticPolicy
  const midSeason=first && (summer ? cal.input.start.endsWith('07-01') : cal.input.start.endsWith('01-01'))
  const published=first&&p.opening?p.scheduled:undefined
  const opening=policy && midSeason && rule.generated && !published
  // No pre-start bracket is implied. When a winter cup overlaps a missing
  // summer season or a deferred league, use only same-anchor membership.
  const membership=new Map<string,string[]>()
  // Regional feeder shortlists are not registered national-cup entrants.
  const candidateOnly=(code:string)=>/^(?:ESP|FRA|NED|POR|ITA)\.5\.|^BEL\.4\.|^AUT\.4\.pool\./.test(code)&&isFeederOnly(code)
  if(opening)for(const pack of cal.input.packs)if(pack.tier && (rule.from?.includes(pack.competition) ?? (pack.competition.startsWith(host+'.')&&!candidateOnly(pack.competition))))
    membership.set(pack.competition,Object.keys(pack.clubs).sort())
  const eligible = (code: string, source: Map<string, Edition>) =>
    (source.get(code)?.table?.map(r => r.club) ?? (source===leagues?membership.get(code):undefined))?.filter(id => !rule.generated ||
      (cal.input.options.reservePolicy==='reserves-v2'?seniorEntrant(cal.clubs[id],cal.input.options):
        cal.input.options.reservePolicy?!reserveTeam(cal.clubs[id],cal.input.options):senior(cal.clubs[id],cal.modern,cal.c453)) &&
      !(cal.modern && cal.input.options.reserveParents?.[id]) &&
      cal.clubs[id].association === host) ?? []
  const history=rule.generated?startCupHistory(cal,p,year,rule):undefined
  if(history)return history
  const recovered=rule.generated&&!published?r5RecoveredCup(cal,p,year,eligible(host+'.1',leagues),eligible(host+'.2',leagues),european??new Set()):undefined
  if(recovered)return recovered
  const from = rule.generated && !rule.from ? [...new Set([...leagues.keys(),...membership.keys()])].filter(c => c.startsWith(host + '.') && /^\d/.test(c.split('.')[1])&&!candidateOnly(c)) : rule.from
  let ids = from?.flatMap(code => eligible(code, leagues)) ?? Object.keys(p.clubs)
  const excluded=cal.regulation(p.competition,summer?String(year):season(year))?.excluded
  if (rule.previousTop && from) {
    // Coppa Italia §2(c). Lega Pro can nominate extra Serie C clubs to
    // complete the 44 when Serie A/B places are unavailable. Only count
    // vacancies in loaded divisions, preserving partial and custom fields.
    const replenish=cal.c454 && p.competition==='ITA.Cup' && rule.generated &&
      rule.draw==='bracket' && rule.previousTop.join(',')==='20,20,4'
    let vacancies=0
    ids = rule.previousTop.flatMap((quota, i) => {
      const limit=quota+(i===2?vacancies:0)
      const codes = from.filter(code => Number(code.split('.')[1]) === i + 1)
      const groups = codes.map(code => {
        const pool=eligible(code,leagues).filter(id=>!replenish || !excluded?.includes(id))
        const current=shuffle(pool.sort(),cal.input.seed,code+year+'/entrants')
        if (rule.draw!=='bracket') return previous.get(code)?.complete?eligible(code,previous):current
        // Coppa Italia admits this season's A and B plus four C clubs.
        // Prior placings determine seeding, not membership.
        const ranking=from.flatMap(c=>previous.get(c)?.complete?eligible(c,previous):[])
        const holder=previous.get(p.competition)?.champion
        const rank=(id:string)=>id===holder?-1:ranking.includes(id)?ranking.indexOf(id):Infinity
        return current.sort((a,b)=>rank(a)-rank(b))
      })
      // Interleave parallel group finishers before applying a tier quota.
      const selected=Array.from({ length: limit }, (_, rank) => groups.flatMap(g => g.slice(rank, rank + 1))).flat().slice(0, limit)
      if(replenish && i<2 && codes.length===1 && leagues.get(codes[0])?.table?.length===quota)
        vacancies+=quota-selected.length
      return selected
    })
  }
  if(cal.c45) ids=ids.filter(id=>!excluded?.includes(id) && cal.clubs[id].name!=='Deportivo Fabril' &&
    !(policy && host==='SMR' && cal.clubs[id].name==='San Marino Academy U-22'))
  const federacion=p.competition==='ESP.Cup'&&rule.generated&&!published?leagues.get('ESP.FederacionCup'):undefined
  if(federacion){
    const national=reyField(federacion,ids)
    if(!national){
      const pending=cal.open(p.competition,p.title,season(year),[])
      pending.deferred=true
      warning(pending,'Copa del Rey is awaiting four verified Copa Federación quarterfinal places. Vacancies require an RFEF decision.')
      return pending
    }
    ids=national
  }
  if(published)ids=published.flatMap(g=>[g.home,g.away])
  const e = cal.open(p.competition, p.title, summer ? String(year) : season(year), ids)
  if(federacion)warning(e,'Four Copa Federación quarterfinal winners enter the first draw. Other available senior entrants and draws are provisional.')
  if(published)warning(e,'Published opening draw. Earlier rounds not imported. Later draws depend on simulated results.')
  else if (rule.generated) {
    warning(e, 'Partial cup. Generated draw, byes and dates from available senior divisions. Regional and preliminary qualifying omitted.')
    if (!policy && midSeason) {
      e.deferred = true
      warning(e, 'Opening draw unavailable. The first simulated cup starts next season.')
      return e
    }
  }
  if(policy && host==='LIE' && ids.length===1){
    warning(e,'Only one eligible Liechtenstein club in the database. Cup place assigned by bye, no match simulated.')
    e.complete=true
    e.champion=ids[0]
    return e
  }
  if ((!rule.generated && from?.some(code => !leagues.get(code)?.table)) || ids.length < 2) {
    warning(e, 'Incomplete entrant list. Knockout bracket unavailable.')
    return e
  }
  // FAČR MOL Cup. European entrants and the previous placement winner
  // join the last 32. A smaller loaded field already starts at that stage.
  const mol=playoffPolicy(policy)&&p.competition==='CZE.Cup'&&rule.generated&&
    !opening&&!rule.late&&!rule.byesToLast16&&ids.length>32
  const entry=mol?32:rule.late?.round??16
  let late=rule.byesToLast16 && ids.length>16 ? ids.slice(0,rule.byesToLast16) : []
  const tiers=new Map<string,number>()
  for (const code of from??[]) for (const id of eligible(code,leagues)) tiers.set(id,Number(code.split('.')[1]))
  if (rule.late && ids.length>entry) {
    const entitled=rule.late.source==='super'?spanishSeeds(cal,year,leagues,previous):eligible(host+'.1',leagues)
    late=entitled.filter(id=>ids.includes(id))
  }
  if(mol){
    const prior=previous.get('CZE.1')
    const seventh=prior?.complete?prior.table?.[6]?.club:undefined
    late=ids.filter(id=>id===seventh||european?.has(id))
  }
  const entryDepth=Math.log2(entry)
  const depth=late.length ? entryDepth+Math.ceil(Math.log2((ids.length-late.length)/(entry-late.length))) : Math.ceil(Math.log2(ids.length))
  const rounds = rule.generated ? rule.rounds.slice(-depth) : rule.rounds
  check(rounds.length === depth, 'Provide a round definition for each knockout stage ' + p.competition + ' ' + ids.length)
  if(opening)warning(e,'Simulated cup from the start date using available clubs. No historical draw reconstructed.')
  const fixed=cal.c45 && rule.draw==='bracket' && ids.length===44
  const slots=new Map(ids.map((id,i)=>[id,i]))
  let field = ids.filter(id=>!late.includes(id))
  let earliest = year + (summer ? '-01-01' : '-07-01')
  for (const [index, round] of rounds.entries()) {
    const date = published && index===0 ? published[0].date : federacion&&year>=2026&&index===0 ? year+'-10-28' : opening ? day(cal.input.start,14+index*18) : (!summer && round.on < '07-01' ? year + 1 : year) + '-' + round.on
    validDate(date)
    check(cal.modern || date >= earliest, 'Cup rounds overlap')
    if (first && date < cal.input.start) {
      warning(e, 'Earlier cup results unavailable. Progression withheld.')
      return e
    }
    const remaining = depth - index
    if (remaining===entryDepth) field.push(...late)
    const target=remaining>entryDepth && late.length ? (entry-late.length)*2**(remaining-entryDepth-1) : 2**(remaining-1)
    const n = 2 * (field.length - target)
    const stage = field.length === 2 ? 'final' : 'round-' + (index + 1)
    if(published&&index===0){
      const winners=cal.round(e,stage,published,published[0].date,round.legs,round.neutral,round.directKicks)
      if(!winners)return e
      field=winners
      continue
    }
    if(published&&p.competition==='BEL.Cup'&&index===1){
      // The December draw fixed the semifinal bracket and home order.
      // Only windows (3–5 and 10–12 February) are used for these slots.
      const games=[{home:field[0],away:field[1]},{home:field[2],away:field[3]}]
      const winners=cal.round(e,stage,games,'2026-02-03',round.legs,round.neutral,round.directKicks)
      if(!winners)return e
      field=winners
      continue
    }
    if(fixed) {
      const {byes,games}=italianRound(ids,field,slots,n)
      const winners=cal.round(e,stage,games,date,round.legs,round.neutral,round.directKicks)
      if(!winners) return e
      games.forEach(({home,away},i)=>slots.set(winners[i],Math.min(slots.get(home)!,slots.get(away)!)))
      field=[...byes,...winners]
      continue
    }
    const draw = index === 0 && rule.byesToLast16 && late.length ? field.slice(-n) : field
    const entrants = shuffle(draw.slice().sort(), cal.input.seed, editionKey(e) + '/' + index)
    if (draw !== field) entrants.push(...field.slice(0, -n))
    const tier=(id:string)=>tiers.get(id)??3
    // Other Czech first-tier clubs enter the second round.
    if(mol&&remaining>6)entrants.sort((a,b)=>Number(tier(a)===1)-Number(tier(b)===1))
    const classOf=(id:string)=>rule.draw==='pots' ? Number(index===0?ids.indexOf(id)>=32:tier(id)>2) :
      rule.draw==='bracket' ? ids.indexOf(id) : tier(id)-(late.includes(id)?1:0)
    // First two German rounds separate the two pots until one empties.
    // In Spain the Supercopa entrants face the lowest available tier.
    if (rule.draw && (rule.draw!=='pots'||index<2) && (rule.draw!=='tier'||remaining>=5))
      entrants.sort((a,b)=>classOf(b)-classOf(a))
    const matches=cal.c45 && cal.input.options.cupRegions && !rule.draw && remaining>=6 ?
      regionalPairs(cal,entrants.slice(0,n),false) : pairs(entrants.slice(0,n))
    for (const g of matches) {
      if ((rule.minHostGap && tier(g.away)-tier(g.home)>=rule.minHostGap) ||
          (rule.draw==='bracket' && round.legs===1 && ids.indexOf(g.home)>ids.indexOf(g.away)) ||
          (rule.draw==='pots' && index>0 && tier(g.away)>2 && tier(g.home)<=2) ||
          (rule.draw==='tier' && tier(g.away)>tier(g.home))) [g.home,g.away]=[g.away,g.home]
    }
    const winners = cal.round(e, stage, matches, date, round.legs, round.neutral, round.directKicks)
    if (!winners) return e
    earliest = day(e.fixtures.reduce((max, f) => max > f.date ? max : f.date, date), 1)
    field = [...entrants.slice(n), ...winners]
  }
  e.complete = true
  e.champion = field[0]
  return e
}
