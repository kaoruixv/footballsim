import {day,warning,type Calendar} from './calendar'
import {roundRobin,standings,emptyRow} from './formats'
import {shuffle} from './match'
import {rememberTable} from './phases'
import type {Edition,LeagueRule,Pairing,Row} from './types'
import type {schedule} from './domestic'
import mexicoCarry from '../../../research/americas161/mex-col-ecu/mexico-carry.json'
import colombiaCarry from '../../../research/americas161/mex-col-ecu/colombia-carry.json'
import ecuadorOpening from '../../../research/americas161/mex-col-ecu/ecuador-opening-results.json'

const tierTwo=new Set(['MEX.2','COL.2','ECU.2'])
export const americasMexColEcu161=(code:string)=>tierTwo.has(code)
export function americasMexColEcuLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,plan:typeof schedule){
  const key=e.competition+e.season,seed=cal.input.seed
  const date=(md:string,y=year)=>y+'-'+md
  const games=(stage:string)=>e.fixtures.filter(f=>f.stage===stage)
  // Knockout legs are excluded from league points by default. Colombian
  // reclasificación expressly includes semester finals, but not ascenso ties.
  const counted=(stages:string[])=>e.fixtures.filter(f=>stages.includes(f.stage)).map(f=>({...f,counts:true}))
  const done=(stage:string)=>games(stage).every(f=>f.score)
  const ranking:LeagueRule={...rule,order:e.competition==='COL.2'?['gd','gf','awayGoals']:e.competition==='ECU.2'?['gd','gf','headPoints']:rule.order}
  const rank=(members:string[],stages:string[],base:Row[]=[])=>standings(members,counted(stages),{},ranking,seed,key+stages.join('/'),base)
  const yearJuly=year===2026&&cal.input.start==='2026-07-01'
  const draw=shuffle(ids.slice().sort(),seed,key)
  const first=roundRobin(draw,1)
  const reverse=(a:Pairing[][])=>a.map(r=>r.map(p=>({home:p.away,away:p.home})))
  if(e.competition==='MEX.2'){
    e.periodChampions={}
    let carried:Row[]=[]
    for(const opening of [true,false]){
      const stage=opening?'opening':'closing',y=opening?year:year+1
      if(opening&&year===2025&&cal.input.start==='2026-01-01'){
        carried=mexicoCarry.table.map(row=>({...emptyRow(row.club),...row}))
        rememberTable(e,stage,carried);e.table=carried
        e.periodChampions.opening=mexicoCarry.champion
        warning(e,'Published Apertura 2025 standings and champion carried; individual opening results unavailable.')
        continue
      }
      const end=date(opening?'11-01':'04-19',y)
      plan(cal,e,ids,1,stage,date(opening?'07-17':'01-09',y),end,undefined,false,opening?first:reverse(first))
      const table=rank(ids,[stage])
      rememberTable(e,stage,table)
      e.table=opening?table:rank(ids,[stage],carried)
      if(!done(stage))return e
      const pos=new Map(table.map(r=>[r.club,r.rank]))
      let qualifiers=table.slice(0,8).map(r=>r.club)
      for(const [round,offset,back] of [['QF',6,9],['SF',13,16],['final',20,23]] as const){
        qualifiers.sort((a,b)=>pos.get(a)!-pos.get(b)!)
        const results=qualifiers.slice(0,qualifiers.length/2).map((high,i)=>cal.tie(e,stage+'-'+round,qualifiers[qualifiers.length-1-i],high,day(end,offset),2,false,stage+'-'+round+'.'+(i+1),day(end,back),false,round==='final'?undefined:high,round!=='final'))
        if(results.some(r=>!r))return e
        qualifiers=results.map(r=>r!.winner)
      }
      e.periodChampions[stage]=qualifiers[0]
      if(opening)carried=table
    }
    e.champion=e.periodChampions.closing;e.promoted=[];e.complete=true
    return e
  }
  if(e.competition==='ECU.2'){
    const stage='league'
    if(yearJuly){
      e.warnings=e.warnings.filter(message=>message!=='Retrospective membership only. No verified results.')
      for(const {date:matchDate,home,away,hg,ag,round} of ecuadorOpening){
        cal.game(e,{id:'ecu-b-2026-'+round+'-'+home+'-'+away,home,away,date:matchDate,round,stage,counts:true,source:'historical',score:{hg,ag}},undefined,true)
      }
      warning(e,'All 84 first 14 regular matchday scores and local dates sourced; remaining matchdays simulated.')
    }
    plan(cal,e,ids,2,stage,date(yearJuly?'07-01':'03-14'),date('08-15'))
    const regular=rank(ids,[stage])
    rememberTable(e,stage,regular);e.table=regular
    if(!done(stage))return e
    const groups=[regular.slice(0,6),regular.slice(6)]
    e.splits=groups.map(g=>g.map(r=>r.club))
    const stages=['Ascenso','Descenso']
    const tables=groups.map((g,i)=>{
      const members=g.map(r=>r.club)
      plan(cal,e,members,2,stages[i],date('08-22'),date('10-31'))
      const table=rank(members,[stages[i]],g)
      rememberTable(e,stages[i],table)
      return table
    })
    e.table=tables.flat().map((r,i)=>({...r,rank:i+1}))
    if(!stages.every(done))return e
    e.champion=tables[0][0].club
    // Verified affiliate/promotion holds in the existing runtime. San Antonio
    // is the Universidad Católica affiliate; the known Vinotinto ownership
    // issue is retained as a conditional licensing hold, not a guaranteed licence.
    const holds=new Set(['732ec9d3ac3ce292f9e1','cad8de1b3758edbd1076','83e15db9d6f8728dccdd'])
    e.promoted=tables[0].filter(r=>!holds.has(r.club)).slice(0,2).map(r=>r.club)
    e.complete=true
    if(e.promoted.length!==2)warning(e,'Insufficient eligible sporting candidates; linked movement withheld.')
    return e
  }
  // DIMAYOR 2026 Art. 6, 8, 10-17, 19-25. Two 15-round halves,
  // seeded group heads, quadrangular winners and two-legged finals.
  e.periodChampions={}
  const annualStages:string[]=[]
  const carry=yearJuly?colombiaCarry.table.map(row=>({...emptyRow(row.club),...row})):[]
  const annual=()=>rank(ids,annualStages,carry)
  for(const opening of [true,false]){
    const stage=opening?'Apertura':'Finalización'
    if(opening&&yearJuly){
      e.periodChampions.opening=colombiaCarry.champion
      rememberTable(e,stage,colombiaCarry.regular.map(row=>({...emptyRow(row.club),...row})))
      for(const [i,g] of colombiaCarry.groups.entries())rememberTable(e,stage+(i?' B':' A'),g.map(row=>({...emptyRow(row.club),...row})))
      e.table=carry
      warning(e,'Published first-semester regular and group standings plus final totals carried. Opening fixture detail and away statistics unavailable.')
      continue
    }
    const end=date(opening?'04-26':'10-18')
    plan(cal,e,ids,1,stage,date(opening?'01-24':'07-18'),end,undefined,false,opening?first:reverse(first))
    annualStages.push(stage)
    const table=rank(ids,[stage]);rememberTable(e,stage,table)
    e.table=annual()
    if(!done(stage))return e
    const rest=shuffle(table.slice(2,8).map(r=>r.club),seed,key+stage+'quadrangular')
    const groups=[[table[0].club,...rest.slice(0,3)],[table[1].club,...rest.slice(3)]]
    const finals=groups.map((group,i)=>{
      const label=stage+(i?' B':' A')
      // The top seed must be the home team on the last group matchday.
      const rr=roundRobin(group,2)
      const finalGame=rr.at(-1)?.find(p=>p.away===group[0])
      if(finalGame){const earlier=rr.find(r=>r.some(p=>p.home===group[0]&&p.away===finalGame.home))!;const opposite=earlier.find(p=>p.home===group[0]&&p.away===finalGame.home)!;[opposite.home,opposite.away]=[opposite.away,opposite.home];[finalGame.home,finalGame.away]=[finalGame.away,finalGame.home]}
      plan(cal,e,group,2,label,day(end,7),day(end,35),undefined,false,rr)
      annualStages.push(label)
      const rows=rank(group,[label])
      const firstSeed=rows.find(r=>r.club===group[0])!
      if(firstSeed.points===rows[0].points){rows.splice(rows.indexOf(firstSeed),1);rows.unshift(firstSeed);rows.forEach((r,j)=>r.rank=j+1)}
      rememberTable(e,label,rows)
      return rows[0].club
    })
    e.table=annual()
    if(!groups.every((_,i)=>done(stage+(i?' B':' A'))))return e
    const semester=rank(ids,[stage,stage+' A',stage+' B'])
    const pos=new Map(semester.map(r=>[r.club,r.rank]));finals.sort((a,b)=>pos.get(a)!-pos.get(b)!)
    const label=stage+' final'
    const final=cal.tie(e,label,finals[1],finals[0],day(end,39),2,false,label,day(end,43),true)
    annualStages.push(label);e.table=annual()
    if(!final)return e
    e.periodChampions[opening?'opening':'closing']=final.winner
  }
  e.champion=e.periodChampions.closing
  const order=e.table!.map(r=>r.club),a=e.periodChampions.opening!,b=e.periodChampions.closing!
  // Opening away-goal data unavailable. Never decide a promotion slot on a
  // partial tie-break; at most four top annual positions can affect one.
  if(yearJuly&&e.table!.slice(0,4).some((r,i)=>{const next=e.table![i+1];return next&&r.points===next.points&&r.gd===next.gd&&r.gf===next.gf})){
    e.deferred=true;e.promoted=[]
    warning(e,'Annual promotion withheld: missing opening away-goal statistics could decide a tied access position.')
    return e
  }
  const ordered=(pair:string[])=>pair.sort((x,y)=>order.indexOf(x)-order.indexOf(y))
  const tie=(stage:string,pair:string[],md:string)=>{const [high,low]=ordered(pair);return cal.tie(e,stage,low,high,date(md),2,false,stage,day(date(md),3),true)}
  let firstUp:string,challenge:string[]
  if(a===b){firstUp=a;challenge=order.filter(id=>id!==a).slice(0,2)}
  else{
    const both=[a,b].filter(id=>order.slice(0,2).includes(id))
    if(both.length===2){e.promoted=both;e.complete=true;return e}
    if(both.length===1){firstUp=both[0];challenge=[[a,b].find(id=>id!==firstUp)!,order.find(id=>id!==a&&id!==b)!]}
    else{
      const final=tie('Gran Final',[a,b],'12-05')
      if(!final)return e
      firstUp=final.winner;challenge=[final.loser,order.find(id=>id!==a&&id!==b)!]
    }
  }
  const winner=tie('Repechaje',challenge,'12-12')
  if(!winner)return e
  e.promoted=[firstUp,winner.winner];e.complete=true
  return e
}
