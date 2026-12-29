import {auditedPolicy,revisedFederations} from './federations'
import {federationDraw} from './federationDraw'
import { standings } from './formats'
import { day, editionKey, warning, type Calendar } from './calendar'
import { shuffle } from './match'
import type { Edition, LeagueRule, Row } from './types'

// Run a shared playoff only when every required table is present. Store the
// ties on one edition, but attach each movement to the club's own division.
export function regionalPlayoffs(cal:Calendar, feeders:Edition[], rules:Record<string,LeagueRule>,
  eligible:(e:Edition,id:string)=>boolean,upper:Edition,bottom:string[]) {
  const groups=feeders.filter(e=>rules[e.competition].promotion?.combined)
  if (!groups.length) return true
  const e=groups[0], route=rules[e.competition].promotion!
  const mode=route.combined
  const expected=Object.values(rules).filter(r=>r.promotion?.combined===mode && r.promotion?.to===route.to)
  if (groups.length!==expected.length) {
    for (const g of groups) warning(g,'Shared promotion playoff omitted because a regional table is missing.')
    return true
  }
  const rows=groups.map(g=>g.table!.filter(r=>eligible(g,r.club)))
  const parentTables=cal.input.options.eligibilityPolicy==='final-parent-v1'&&route.to==='GER.3'
    ?cal.editions.filter(g=>g.season===e.season&&['GER.1','GER.2'].includes(g.competition)):[]
  const start=day([...groups,...parentTables].flatMap(g=>g.fixtures.map(f=>f.date)).sort().at(-1)!,4)
  const date=(offset:number)=>day(start,offset)
  const rank=(a:Row,b:Row)=>a.rank-b.rank || b.points-a.points || b.gd-a.gd || b.gf-a.gf
  const draw=(items:Row[],stage:string)=>shuffle(items,cal.input.seed,editionKey(e)+stage)
  const promote=(winner:string)=>groups.find(g=>g.table!.some(r=>r.club===winner))!.promoted!.push(winner)
  function tie(stage:string,a:Row,b:Row,offset:number,rule:'extra'|'seed'|'open'|'single') {
    const legs=rule==='single'?1:2
    const [home,away]=legs===1?[a,b]:[b,a]
    const result=cal.tie(e,stage,home.club,away.club,date(offset),legs,false,stage+'-'+a.club,date(offset+6),
      false,rule==='open'?undefined:a.club,rule==='single'||rule==='seed')
    return result && (result.winner===a.club?a:b)
  }
  if(mode&&!['runners','regionalTie','cross','bestEight','national','groupFinal','afcGroupRunners','afcSaudi'].includes(mode))
    return federationDraw(cal,mode,groups,upper,bottom,eligible,start)
  if(mode==='regionalTie'&&rows.some(g=>!g.length)){
    warning(e,'Shared tie requires an eligible club in each region.')
    return true
  }
  if(mode==='afcGroupRunners'||mode==='afcSaudi'){
    if(rows.length!==2||rows.some(r=>r.length<2)){warning(e,'Both complete groups and eligible top two required.');return true}
    const seeded=(a:Row,b:Row)=>[a,b].sort(rank)
    const hostTie=(stage:string,a:Row,b:Row,offset:number,legs:number)=>{
      const [high,low]=seeded(a,b)
      return cal.tie(e,stage,legs===2?low.club:high.club,legs===2?high.club:low.club,date(offset),legs,false,stage,date(offset+6))
    }
    if(mode==='afcSaudi'&&Number(e.season.slice(0,4))>=2026){
      // SAFF's four-team reform: exact future dates and leg counts are projected.
      const semis=rows.map((r,i)=>cal.tie(e,'afc-regional-SF',r[0].club,rows[1-i][1].club,date(0),1,false,'afc-regional-SF.'+i))
      if(semis.some(s=>!s))return false
      const a=semis[0]!,b=semis[1]!
      const all=rows.flat()
      const third=hostTie('afc-regional-third',all.find(r=>r.club===a.loser)!,all.find(r=>r.club===b.loser)!,7,2)
      const final=hostTie('afc-regional-final',all.find(r=>r.club===a.winner)!,all.find(r=>r.club===b.winner)!,7,1)
      if(!third||!final)return false
      for(const g of groups)g.promoted=[]
      for(const id of [a.winner,b.winner,third.winner])promote(id)
      e.poolWinner=final.winner
    }else{
      const third=hostTie('afc-regional-promotion',rows[0][1],rows[1][1],0,mode==='afcSaudi'?2:1)
      const final=hostTie('afc-regional-final',rows[0][0],rows[1][0],7,1)
      if(!third||!final)return false
      promote(third.winner)
      e.poolWinner=final.winner
    }
  } else if (mode==='groupFinal') {
    if(rows.length!==2||rows.some(r=>r.length<3)){warning(e,'Shared final needs two complete groups.');return true}
    // Tunisia: the 2nd-placed side hosts the 3rd from the opposite group.
    const neutral=!!route.neutralGroupFinal
    const finalists=rows.map((r,i)=>cal.tie(e,'regional-SF',r[1].club,rows[1-i][2].club,start,1,neutral,'regional-SF.'+i,undefined,neutral)?.winner)
    if(!finalists[0]||!finalists[1])return false
    const final=cal.tie(e,'regional-final',finalists[0],finalists[1],date(7),1,true,undefined,undefined,neutral)
    if(!final)return false
    for(const g of groups)g.promoted=[g.table!.filter(r=>eligible(g,r.club))[0].club]
    promote(final.winner)
  } else if (mode==='runners') {
    if(rows.some(r=>r.length<2)){
      warning(e,'Regional runner-up unavailable. No survival challenge.')
      return true
    }
    const two=auditedPolicy(cal.input.options.domesticPolicy)
    const first=cal.tie(e,'regional-challenge',rows[0][1].club,rows[1][1].club,start,two?2:1,!two)
    if (!first) return false
    groups.find(g=>g.table!.some(r=>r.club===first.winner))!.challenger=first.winner
  } else if (mode==='regionalTie') {
    const winner=tie('regional-final',rows[0][0],rows[1][0],0,'open')
    if (!winner) return false
    promote(winner.club)
  } else if (mode==='cross'||mode==='bestEight') {
    const pool=rows.flatMap(g=>g.filter(r=>r.rank<=6)).sort((a,b)=>b.points/gamesPlayed(b)-a.points/gamesPlayed(a)||b.gd-a.gd||b.gf-a.gf)
    const [a,b]=rows
    const paths=mode==='cross'?[[a[1],b[2],a[3],b[4]],[b[1],a[2],b[3],a[4]]]:
      [[pool[0],pool[3],pool[4],pool[7]],[pool[1],pool[2],pool[5],pool[6]]]
    const finals=paths.map(field=>{
      const win1=tie('regional-SF',field[0],field[3],0,mode==='cross'?'extra':'open')
      const win2=tie('regional-SF',field[1],field[2],0,mode==='cross'?'extra':'open')
      if (!win1 || !win2) return
      const [high,low]=[win1,win2].sort(mode==='cross'?rank:(x,y)=>pool.indexOf(x)-pool.indexOf(y))
      return tie('regional-final',high,low,12,mode==='cross'?'extra':'open')
    })
    if (!finals.every(w=>!!w)) return false
    for (const winner of finals) promote(winner!.club)
  } else if (mode==='national') {
    // Lega Pro playoff regulations, article 1. A finalist already
    // promoted, in the top three or in the survival field cannot use the berth.
    const trophy=cal.editions.find(c=>c.competition==='ITA.SerieCCup'&&c.season===e.season)
    const fallback=rows.map(g=>g[3]).sort(rank)[0]
    let cup=fallback
    if(trophy&&!trophy.deferred){
      if(!trophy.complete||!trophy.champion)return false
      const final=trophy.fixtures.find(f=>f.stage==='final'&&f.winner===trophy.champion)
      if(!final)return false
      const other=final.home===trophy.champion?final.away:final.home
      const group=groups.find(g=>g.clubs[trophy.champion!])
      const fourth=group?rows[groups.indexOf(group)][3]:undefined
      const eligibleCup=(id:string)=>rows.flat().find(r=>r.club===id&&r.rank>3&&
        !groups.some(g=>g.movements.some(m=>m.club===id&&m.kind==='relegation')))
      const berth=eligibleCup(trophy.champion)??eligibleCup(other)??fourth
      if(!berth)return false
      cup=berth
      warning(e,'Serie C national playoff berth settled by the cup final and league eligibility.')
    }else{
      warning(e,'Serie C cup berth estimated from the best fourth-placed finisher.')
    }
    function round(high:Row[],low:Row[],stage:string,offset:number,policy:'single'|'seed'|'open') {
      const results=high.map((a,i)=>tie(stage,a,low[i],offset,policy))
      if (results.every(r=>!!r)) return results as Row[]
    }
    const local=rows.map(g=>{
      const field=g.filter(r=>r!==cup).slice(3,10)
      const first=round(field.slice(1,4),field.slice(4).reverse(),'group-R1',0,'single')
      if (!first) return
      const second=[field[0],...first.sort(rank)]
      return round(second.slice(0,2),second.slice(2).reverse(),'group-R2',4,'single')
    })
    if (!local.every(g=>!!g)) return false
    const qualifiers=(local as Row[][]).flat().sort(rank)
    const first=round([...rows.map(g=>g[2]),cup,qualifiers[0]],draw(qualifiers.slice(1),'N1'),'national-R1',8,'seed')
    if (!first) return false
    first.sort(rank)
    const second=round([...rows.map(g=>g[1]),first[0]],draw(first.slice(1),'N2'),'national-R2',18,'seed')
    if (!second) return false
    const field=draw(second,'SF')
    const final=round(field.slice(0,2),field.slice(2),'national-SF',28,'open')
    if (!final) return false
    const winner=tie('national-final',final[0],final[1],38,'open')
    if (!winner) return false
    promote(winner.club)
  }
  return true
}
function gamesPlayed(row:Row) { return Math.max(1,row.played) }

// A final pool keeps only mutual results and plays two new cross-zone
// rounds at each venue. Keep original zone tables and fixture IDs intact.
export function interzone(cal:Calendar,leagues:Map<string,Edition>,rules:Record<string,LeagueRule>) {
  for (const [code,e] of leagues) {
    const rule=rules[code], link=rule.interzone
    if (!link || !e.complete) continue
    const other=leagues.get(link)
    if (!other?.complete) {
      warning(e,'Other zone unavailable. Only the zone table is resolved.')
      continue
    }
    if (code>link) continue
    if(code==='KAZ.3.ne'){
      const date=day([e,other].flatMap(g=>g.fixtures.map(f=>f.date)).sort().at(-1)!,5)
      const reverse=revisedFederations(cal.input.options.domesticPolicy)&&other.table![0].points>e.table![0].points
      const [home,away]=reverse?[other,e]:[e,other]
      const final=cal.tie(e,'national-final',home.champion!,away.champion!,date,1,true)
      e.complete=other.complete=!!final
      e.poolWinner=final?.winner
      warning(other,'The championship final appears in '+code+'.')
      continue
    }
    const [a,b]=[e,other].map(g=>g.table!.slice(0,2).map(r=>r.club))
    const field=[...a,...b]
    const carried=[...e.fixtures,...other.fixtures].filter(f=>field.includes(f.home)&&field.includes(f.away))
    const start=day(carried.concat(e.fixtures,other.fixtures).map(f=>f.date).sort().at(-1)!,5)
    const fixtures=Array.from({length:4},(_,i)=>a.map((id,j)=>{
      const rival=b[(i+j)%2]
      return cal.game(e,{home:i<2?id:rival,away:i<2?rival:id,stage:'final-pool',round:i+1,date:day(start,7*i)})
    })).flat()
    e.finalPool=standings(field,[...carried,...fixtures],{},rule,cal.input.seed,editionKey(e)+'/final')
    e.complete=other.complete=fixtures.every(f=>!!f.score)
    if (e.complete) e.poolWinner=e.finalPool[0].club
    warning(other,'The joint final table and cross-zone games appear in '+code+'.')
  }
}

// FA NLS regulations, Steps 2–4. Play the shared boundary only when the
// entire feeder pool is present. Assign explicit destinations before using
// opening groups and, finally, the remaining vacancies in stable order.
export function englishPyramid(cal:Calendar, leagues:Map<string,Edition>, fields:Map<string,string[]>) {
  const groups=(tier:number)=>[...leagues.values()].filter(e=>cal.input.settings[e.competition]!=='database-only'&&e.competition.startsWith('ENG.'+tier+'.'))
  for(const tier of [7,8]) {
    const lower=groups(tier), upper=groups(tier-1)
    if(!lower.length) continue
    if(lower.length!==2**(tier-5) || upper.length*2!==lower.length ||
      [...lower,...upper].some(e=>!e.complete)) {
      for(const e of lower) warning(e,'Regional exchange requires every completed group on both sides.')
      continue
    }
    const moves:{club:string;source:Edition;kind:'promotion'|'relegation'}[]=[]
    let pending=false
    for(const e of lower) {
      const policy=cal.regulation(e.competition,e.season)
      const eligible=e.table!.slice(0,7).map(r=>r.club).filter(id=>
        !policy?.excluded?.includes(id) && !policy?.forceDown?.includes(id) && !cal.input.options.reserveParents?.[id])
      const [champion,...seeds]=eligible.slice(0,5)
      if(seeds.length<2) { warning(e,'Insufficient licensed playoff entrants.'); pending=true; continue }
      const start=day(e.fixtures.map(f=>f.date).sort().at(-1)!,4)
      const byes=4-seeds.length
      const ties=seeds.slice(byes)
      const winners=cal.round(e,'promotion-SF',ties.slice(0,ties.length/2).map((home,i)=>({home,away:ties[ties.length-1-i]})),start)
      const finalists=winners && [...seeds.slice(0,byes),...winners].sort((a,b)=>seeds.indexOf(a)-seeds.indexOf(b))
      const winner=finalists && cal.tie(e,'promotion-final',finalists[0],finalists[1],day(start,7))?.winner
      if(!winner) { pending=true; e.complete=false; continue }
      e.promoted=[champion,winner]
      for(const club of e.promoted) { moves.push({club,source:e,kind:'promotion'}) }
    }
    if(pending) continue
    for(const e of upper) {
      const forced=cal.regulation(e.competition,e.season)?.forceDown??[]
      const bottom=e.table!.slice().reverse().sort((a,b)=>Number(forced.includes(b.club))-Number(forced.includes(a.club)))
      for(const {club} of bottom.slice(0,4)) { moves.push({club,source:e,kind:'relegation'}) }
    }
    allocateRegions(cal,fields,upper,lower,moves,/^ENG\.[678]\./)
  }
}

export function allocateRegions(cal:Calendar,fields:Map<string,string[]>,upper:Edition[],lower:Edition[],
  moves:{club:string;source:Edition;kind:'promotion'|'relegation'}[],originalGroup:RegExp,slots=moves.map(m=>m.source)){
    const region=(club:string)=>cal.input.options.regions?.[club]
    const original=new Map<string,string>()
    for(const p of cal.input.packs) if(originalGroup.test(p.competition))
      for(const id of Object.keys(p.clubs)) original.set(id,p.competition)
    const priority=(club:string)=>region(club)?2:original.has(club)?1:0
    moves.sort((a,b)=>priority(b.club)-priority(a.club))
    for(const {source,club,kind} of moves) {
      const destinations=kind==='promotion'?upper:lower
      let i=slots.findIndex(g=>destinations.includes(g)&&g.competition===(region(club)??original.get(club)))
      if(i<0) {
        i=slots.findIndex(g=>destinations.includes(g))
        warning(source,'Regional destination estimated from available vacancies.')
      }
      const target=slots.splice(i,1)[0].competition
      fields.set(source.competition,fields.get(source.competition)!.filter(id=>id!==club))
      fields.get(target)!.push(club)
      source.movements.push({club,kind,target})
    }
}

// LFF 3. līga §3.3. Zone tables remain independent. The central edition
// owns the shared ties and records the winner separately from its champion.
export function latvianFinals(cal:Calendar,leagues:Map<string,Edition>) {
  const zones=['central','east','north','west'].flatMap(z=>leagues.get('LVA.4.'+z)??[])
  if(!zones.length) return
  if(zones.length!==4) {
    for(const e of zones) warning(e,'The national finals require all four regional tables.')
    return
  }
  if(zones.some(e=>!e.complete)) return
  const e=zones[0], key=editionKey(e)
  const draw=(ids:string[],stage:string)=>shuffle(ids,cal.input.seed,key+'/'+stage)
  const order=draw(zones.map(g=>g.competition),'zones').map(code=>leagues.get(code)!)
  const shift=1+cal.input.seed%3
  const quarters=order.map((g,i)=>({
    home:order[(i+shift)%4].table![1].club,away:g.table![0].club
  }))
  const d=(md:string)=>e.season+'-'+md
  const winners=cal.round(e,'national-QF',quarters,d('10-01'),2)
  if(!winners) { e.complete=false; return }
  const losers=quarters.flatMap(p=>[p.home,p.away]).filter(id=>!winners.includes(id))
  function semi(ids:string[],stage:string) {
    const field=draw(ids,stage)
    return cal.round(e,stage,[{home:field[0],away:field[1]},{home:field[2],away:field[3]}],d('10-15'),2)
  }
  const top=semi(winners,'national-SF'), lower=semi(losers,'placement-SF')
  if(!top||!lower) { e.complete=false; return }
  const third=winners.filter(id=>!top.includes(id))
  const final=cal.tie(e,'national-final',top[0],top[1],d('11-07'),1,true)
  const bronze=cal.tie(e,'national-third',third[0],third[1],d('11-07'),1,true)
  const fifth=cal.tie(e,'national-fifth',lower[0],lower[1],d('11-01'))
  e.complete=!!(final && bronze && fifth)
  e.poolWinner=final?.winner
  for(const zone of zones) warning(zone,'National finals in LVA.4.central. Zone schedules estimated. Promotion needs rotation and licence decisions.')
}
