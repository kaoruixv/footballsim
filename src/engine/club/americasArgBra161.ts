import {projectedOpening161,projectOpeningPairs,projectMissingRounds} from './americasOpening161'
import {day, editionKey, warning, type Calendar} from './calendar'
import {standings, roundRobin} from './formats'
import {shuffle} from './match'
import {rememberTable} from './phases'
import {south} from './southData'
import fixture from '../../../research/americas161/arg-bra/arg2-fixtures.json'
import type {Edition, LeagueRule, Pack, Pairing, Row} from './types'
import type {schedule} from './domestic'

type Plan=typeof schedule
const idsOf=(rows:Row[])=>rows.map(row=>row.club)
const withRank=(rows:Row[])=>rows.map((row,i)=>({...row,rank:i+1}))
const dateFor=(year:number,md:string)=>year+'-'+md
const complete=(e:Edition)=>e.fixtures.every(game=>!!game.score)
function orderWith(rows:Row[],first:string[],last:string[]=[]):Row[] {
  const lookup=new Map(rows.map(row=>[row.club,row]))
  return withRank([...first,...idsOf(rows).filter(id=>!first.includes(id)&&!last.includes(id)),...last].map(id=>lookup.get(id)!))
}
function groupsForArgentina(cal:Calendar,e:Edition,ids:string[],year:number){
  if(year===2026&&ids.every(id=>south['ARG.2'].clubs[id])) {
    return ['A','B'].map(group=>ids.filter(id=>south['ARG.2'].clubs[id].group===group))
  }
  const draw=shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+':zones')
  return [draw.slice(0,Math.ceil(ids.length/2)),draw.slice(Math.ceil(ids.length/2))]
}

// AFA Boletín 6823: double round robin within each zone, one home and
// one away interzonal match, top-eight route and neutral first-promotion final.
// The 2026 draw was published 23 Dec 2025; no opening results are inferred.
export function argentinaSecond161(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,_plan:Plan,p?:Pack){
  const key=editionKey(e), date=(md:string)=>dateFor(year,md)
  const groups=cal.datedTemplate(e,ids)?.groups??groupsForArgentina(cal,e,ids,year)
  if(groups.some(g=>g.length!==18)){
    e.deferred=true
    warning(e,'Primera Nacional field is not two complete 18-club zones. Further admissions unavailable.')
    return e
  }
  const published=year===2026&&ids.every(id=>fixture.ids.includes(id))
  let rounds:Pairing[][]
  if(published) {
    rounds=fixture.rounds.map(row=>row.map(([home,away])=>({home:fixture.ids[home],away:fixture.ids[away]})))
  } else {
    const a=roundRobin(groups[0],2),b=roundRobin(groups[1],2)
    rounds=a.map((games,i)=>[...games,...b[i]])
    const cross=groups[0].map((home,i)=>({home,away:groups[1][i]}))
    rounds.splice(6,0,cross)
    rounds.splice(24,0,cross.map(({home,away})=>({home:away,away:home})))
  }
  const historical=new Map((p?.results??[]).filter(g=>g.counts).map(g=>[g.home+'/'+g.away,g]))
  // Nominal weekend dates from AFA, allowing the common calendar to
  // resolve individual fixture congestion; the published pairing order survives.
  const dates2026=[...Array.from({length:18},(_,i)=>day(date('02-14'),7*i)),
    ...Array.from({length:18},(_,i)=>day(date('06-27'),7*i))]
  const dates=year===2026?dates2026:Array.from({length:36},(_,i)=>day(date('02-08'),7*i))
  let unknownOpening=false
  const missingPairs:Pairing[]=[]
  if(!cal.applyDatedStage(e,'league',ids))rounds.forEach((round,i)=>{
    const at=dates[i]
    for(const pair of round){
      const result=historical.get(pair.home+'/'+pair.away)
      if(result){cal.game(e,{...result,stage:'league',round:i+1,counts:true},undefined,true);continue}
      if(at<cal.origin){unknownOpening=true;missingPairs.push(pair);continue}
      cal.game(e,{...pair,date:at,stage:'league',round:i+1,...(published?{publishedPairing:true}:{})})
    }
  })
  const projected=projectedOpening161(p)?projectOpeningPairs(cal,e,'league',missingPairs):[]
  const regular=[...projected,...e.fixtures]
  const rows=standings(ids,regular,{},rule,cal.input.seed,key)
  let tables=groups.map((group,i)=>{
    const rowsInZone=withRank(rows.filter(row=>group.includes(row.club)))
    rememberTable(e,i?'Zone B':'Zone A',rowsInZone)
    return rowsInZone
  })
  e.table=rows
  if((unknownOpening&&!projectedOpening161(p))||e.fixtures.some(g=>g.historicalUnknown)){
    e.deferred=true
    // Do not show an incomplete current table as a real classification.
    delete e.table;delete e.phaseTables
    warning(e,'Opening scores missing. Only remaining known pairings are projected; rankings, title and promotions/relegations withheld.')
    return e
  }
  if(!complete(e))return e
  const datesPlay=[date('10-31'),date('11-07'),date('11-21'),date('12-05')]
  if(cal.datedTemplate(e,ids)?.stages.league){
    const last=e.fixtures.filter(f=>f.stage==='league').reduce((v,f)=>f.date>v?f.date:v,'')
    const shift=Math.max(0,Math.round((Date.parse(day(last,3))-Date.parse(datesPlay[0]))/86400000))
    for(let i=0;i<datesPlay.length;i++)datesPlay[i]=day(datesPlay[i],shift)
  }
  // Direct relegation is determined within zones. If the safety boundary
  // is level on points, AFA Art. 111 requires a deciding match.
  for(const [i,table] of tables.entries()){
    if(table[15].points!==table[16].points)continue
    const tied=idsOf(table.filter(row=>row.points===table[15].points))
    const safe=table.filter(row=>row.points>table[15].points).length
    if(tied.length===2){
      const result=cal.tie(e,'relegation-decider-'+i,tied[0],tied[1],datesPlay[0],1,true)
      if(!result)return e
      table.splice(safe,2,...[result.winner,result.loser].map(id=>table.find(row=>row.club===id)!))
    }else {
      // AFA Reglamento General art. 111.2: neutral single round robin.
      const stage='relegation-decider-'+i
      const games=roundRobin(tied,1).flatMap((round,j)=>round.map(pair=>cal.game(e,{...pair,stage,round:j+1,neutral:true,date:day(datesPlay[0],j*4)})))
      if(games.some(g=>!g.score))return e
      const order=idsOf(standings(tied,games,{}, {...rule,order:['gd','gf','headPoints','headGd','headGoals']},cal.input.seed,key+':decider:'+i,[],regular.filter(g=>g.stage==='league')))
      table.splice(safe,tied.length,...order.map(id=>table.find(row=>row.club===id)!))
    }
    tables[i]=withRank(table)
    rememberTable(e,i?'Zone B':'Zone A',tables[i])
  }
  const rank=new Map(tables.flatMap(t=>t.map(row=>[row.club,row] as const)))
  const compare=(a:string,b:string)=>{
    const x=rank.get(a)!,y=rank.get(b)!
    return x.rank-y.rank||y.points-x.points||y.gd-x.gd||y.gf-x.gf||idsOf(rows).indexOf(a)-idsOf(rows).indexOf(b)
  }
  const [a,b]=tables.map(idsOf)
  const final=cal.tie(e,'first-promotion-final',a[0],b[0],datesPlay[0],1,true)
  if(!final)return e
  const paired=[[a[1],b[7]],[b[1],a[7]],[a[2],b[6]],[b[2],a[6]],[a[3],b[5]],[b[3],a[5]],[a[4],b[4]]]
  const winners=paired.map((pair,i)=>{
    const [high,low]=pair.slice().sort(compare)
    return cal.tie(e,'reducido-R14',high,low,datesPlay[0],1,false,'reducido-R14.'+i,undefined,false,high,true)?.winner
  })
  if(winners.some(id=>!id))return e
  let field=[final.loser,...winners as string[]]
  for(const [i,stage] of ['reducido-QF','reducido-SF','reducido-final'].entries()){
    field.sort(compare)
    const results=field.slice(0,field.length/2).map((high,n)=>{
      const low=field[field.length-1-n],last=i===2
      return cal.tie(e,stage,low,high,datesPlay[i+1],2,false,stage+'.'+n,day(datesPlay[i+1],7),last,last?undefined:high,!last)?.winner
    })
    if(results.some(id=>!id))return e
    field=results as string[]
  }
  e.champion=final.winner;e.promoted=[final.winner,field[0]]
  // The two promotion outcomes, not a synthetic merged regular table, feed
  // top-flight movement. Keep both official zone tables accessible separately.
  const down=tables.flatMap(t=>idsOf(t.slice(-2)))
  e.table=orderWith(rows,e.promoted,down)
  e.feederDecision={from:'ARG.3',relegated:down,admitted:[]}
  warning(e,'Primera B/Federal A affiliation determines relegation destinations. Separate candidate pools represent the two admission routes; incomplete or ineligible replacements are withheld.')
  e.complete=true
  return e
}

// CBF 2026/27: one round robin, eight into seeded groups {1,4,5,8}
// and {2,3,6,7}; both top-two qualify, group winners meet over two legs.
export function brazilThird161(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,plan:Plan,p?:Pack){
  const key=editionKey(e),date=(md:string)=>dateFor(year,md)
  const target=year===2026?20:year===2027?24:28
  if(ids.length!==target)warning(e,'Série C planned field size '+target+'; playing only '+ids.length+' available clubs because the previous admissions were not settled.')
  if(ids.length<8||ids.length%2){
    e.deferred=true;warning(e,'Série C eligible field incomplete. Competition withheld.');return e
  }
  const regional=year>=2028&&ids.length===28
  const missing=!!p&&cal.origin>date('04-05')&&!p.results.some(g=>g.counts)
  const draw=shuffle(ids.slice().sort(),cal.input.seed,key+':first')
  const groups=regional?[draw.slice(0,14),draw.slice(14)]:[draw]
  if(regional)warning(e,'2028 CBF two-group expansion implemented; group allocation and subsequent top-eight draw are projections pending detailed regulations.')
  const regularEnd=year>=2027?'09-05':'08-30'
  const regularStages=groups.map((_,i)=>regional?'first-'+(i?'B':'A'):'league')
  const recorded=cal.recordedLeagues.get(key)
  if(!regional&&recorded)for(const result of recorded.values())cal.game(e,{...result,stage:'league',counts:true},undefined,true)
  groups.forEach((group,i)=>plan(cal,e,group,regional?2:1,regularStages[i],date('04-05'),date(regularEnd),undefined,missing))
  const firstRanking:LeagueRule={...rule,order:['won','gd','gf']}
  const secondRanking:LeagueRule={...rule,order:['won','gd','gf','discipline'],twoClubOrder:['won','gd','gf','headGd']}
  const projected=missing&&projectedOpening161(p)?groups.flatMap((group,i)=>projectMissingRounds(cal,e,group,regional?2:1,regularStages[i])):[]
  const initial=groups.map((group,i)=>standings(group,[...projected,...e.fixtures].filter(f=>f.stage===regularStages[i]),{},firstRanking,cal.input.seed,key+':'+i))
  e.table=withRank(initial.flat())
  initial.forEach((rows,i)=>rememberTable(e,regularStages[i],rows))
  if((missing&&!projectedOpening161(p))||e.fixtures.some(g=>g.historicalUnknown)){
    e.deferred=true
    delete e.table;delete e.phaseTables
    warning(e,'Opening Série C scores absent. Projected future regular fixtures only; the 2026 table, title and exchanges are withheld.')
    return e
  }
  if(!complete(e))return e
  // Promotion group positions reset; aggregate ranking must not let a first
  // phase leader qualify if it finished outside its promotion group's top two.
  const qualifiers=regional?Array.from({length:4},(_,i)=>[initial[0][i].club,initial[1][i].club]).flat():idsOf(initial[0].slice(0,8))
  const promotionGroups=[[0,3,4,7],[1,2,5,6]].map(seed=>seed.map(i=>qualifiers[i]))
  const finals=promotionGroups.map((group,i)=>{
    const stage='promotion-group-'+(i?'C':'B')
    plan(cal,e,group,2,stage,date('09-06'),date('10-11'))
    const rows=standings(group,e.fixtures.filter(g=>g.stage===stage),{},secondRanking,cal.input.seed,key+stage)
    rememberTable(e,stage,rows)
    return idsOf(rows)
  })
  if(!complete(e))return e
  // The return-leg host is the better aggregate campaign across both
  // phases (points, wins, then goal difference etc.).
  const rank=standings(ids,[...projected,...e.fixtures],{},firstRanking,cal.input.seed,key+':campaign')
  const champions=[finals[0][0],finals[1][0]].sort((a,b)=>idsOf(rank).indexOf(b)-idsOf(rank).indexOf(a))
  const final=cal.tie(e,'championship-final',champions[0],champions[1],date('10-18'),2,false,undefined,date('10-25'),true)
  if(!final)return e
  e.champion=final.winner
  const seconds=[finals[0][1],finals[1][1]].sort((a,b)=>idsOf(rank).indexOf(a)-idsOf(rank).indexOf(b))
  e.promoted=[final.winner,final.loser,...seconds]
  const otherQualified=idsOf(rank).filter(id=>qualifiers.includes(id)&&!e.promoted!.includes(id))
  const relegated=regional?initial.flatMap(rows=>idsOf(rows.slice(-3))):idsOf(initial[0].slice(-(year>=2028?6:2)))
  e.table=orderWith(initial.flat(),[...e.promoted,...otherQualified],relegated)
  warning(e,'CBF rankings use wins, goal difference and goals scored. Direct-match aggregate resolves two-team second-phase ties; disciplinary tiebreakers are not separately modeled.')
  e.feederDecision={from:'BRA.4',relegated,admitted:[]}
  e.complete=true
  return e
}
