import {projectedOpening161,projectOpeningPairs,projectMissingRounds} from './americasOpening161'
import {warning,type Calendar} from './calendar'
import {standings} from './formats'
import {shuffle,randomFor} from './match'
import {rememberTable} from './phases'
import {south} from './southData'
import type {Edition,LeagueRule,Row} from './types'
import type {schedule} from './domestic'

export const americasChlUryPerCodes=['CHI.2','URU.2','PER.2'] as const
export const americasChlUryPerRules:Record<string,LeagueRule>={
  'CHI.2':{calendar:'summer',size:16,legs:2,opens:'02-20',closes:'12-10',order:['gd','won','gf','awayGoals','discipline'],provisional:true},
  'URU.2':{calendar:'summer',size:14,legs:2,opens:'03-07',closes:'12-10',provisional:true},
  'PER.2':{calendar:'summer',size:17,legs:2,opens:'04-04',closes:'12-10',provisional:true},
}
const clubs=(rows:Row[])=>rows.map(r=>r.club)
const isReserve=(name:string)=>/ II$/.test(name)
// 2025 annual points and matches, not promotion playoff results. Used only
// for clubs still in the second division when the projected 2026 season ends.
const uruguay2025:Record<string,[number,number]>={
  ee3082f094a044ff2497:[57,32],bb1809c6b5a2f48e9a81:[54,32],
  cdcc327c128a200e50c7:[51,32],d81dcd78e69ff5b4ac63:[50,32],
  a4f2c87772d648eaeffa:[44,32],'76364b93edcc48f0576e':[43,32],
  '90ab130aec06ad5918a0':[31,32],'3fee1d8f8d14bd0f4641':[26,32],
  b13ef1c49defc40cf63c:[26,32],
  '7150d88e335e730095e1':[28,31],fffb1cf22e6d470507f2:[26,31]
}
function uruguayRelegationOrder(cal:Calendar,e:Edition,year:number){
  const prior=cal.editions.find(old=>old.competition===e.competition&&old.season===String(year-1))
  if(year>2026&&(!prior?.table||prior.deferred||!prior.complete)){
    warning(e,'Previous season average unavailable; lower-tier movement withheld.')
    return []
  }
  const averages=e.table!.map(r=>{
    const row=prior?.table?.find(v=>v.club===r.club)
    const [points,played]=year===2026?uruguay2025[r.club]??[0,0]:row?[row.points,row.played]:[0,0]
    return {id:r.club,rank:r.rank,average:(r.points+points)/(r.played+played)}
  }).sort((a,b)=>b.average-a.average||a.rank-b.rank)
  return averages.map(r=>r.id)
}
const rankRows=(rows:Row[])=>rows.map((r,i)=>({...r,rank:i+1}))

// Keep reviewed opening regional placements. Subsequent reallocation is a
// projected, deterministic split, not a claim of a published federation draw.
function groups(cal:Calendar,e:Edition,ids:string[],year:number,labels:[string,string],sizes:[number,number]){
  const initial=south[e.competition].clubs
  const shuffled=shuffle(ids.slice().sort(),cal.input.seed,e.competition+'/'+year+'/groups')
  const g=labels.map((name,i)=>shuffled.filter(id=>initial[id]?.group===name).slice(0,sizes[i]))
  for(const id of shuffled.filter(id=>!g.flat().includes(id))){
    const k=g.findIndex((field,i)=>field.length<sizes[i])
    g[k].push(id)
  }
  return g
}
export function americasChlUryPerLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,plan:typeof schedule){
  const date=(md:string)=>year+'-'+md
  const key=e.competition+'/'+year
  const july=year===2026&&cal.input.start==='2026-07-01'
  const projection=july&&projectedOpening161(cal.input.packs.find(p=>p.competition===e.competition))
  const projected:ReturnType<typeof projectMissingRounds>=[]
  const allDone=()=>e.fixtures.every(f=>!!f.score)
  const table=(field:string[],stages:string[],adjustments:Record<string,number>={},suffix='')=>
    standings(field,[...projected,...e.fixtures].filter(f=>stages.includes(f.stage)),adjustments,rule,cal.input.seed,key+suffix)
  const phase=(field:string[],stage:string,legs:number,from:string,to:string,adjustments:Record<string,number>={})=>{
    plan(cal,e,field,legs,stage,date(from),date(to),undefined,july)
    if(projection)projected.push(...projectMissingRounds(cal,e,field,legs,stage))
    const rows=table(field,[stage],adjustments,stage)
    if(!july||projection)rememberTable(e,stage,rows)
    return rows
  }
  const defer=()=>{
    e.deferred=true
    e.complete=false
    warning(e,'Opening results unavailable. Projected future fixtures only; classification, playoffs, awards and movement withheld.')
    return e
  }
  const seeded=(rows:string[],a:string,b:string)=>rows.indexOf(a)>rows.indexOf(b)?[a,b] as const:[b,a] as const
  const finish=(champion:string,up:string[],runner?:string)=>{
    e.champion=champion
    e.promoted=up
    e.south={...e.south,runner}
    e.complete=true
    return e
  }

  if(e.competition==='CHI.2'){
    // ANFP articles 83–85: regular champion + seven-club promotion playoff.
    const rows=phase(ids,'league',2,'02-20','10-24')
    if(july&&!projection)return defer()
    e.table=rows
    if(!allDone())return e
    const ordered=clubs(rows)
    if(rows[0].points===rows[1].points){
      const tie=cal.tie(e,'title-tiebreak',ordered[0],ordered[1],date('10-30'),1,true,undefined,undefined,true)
      if(!tie)return e
      ordered.splice(0,2,tie.winner,tie.loser)
      e.table=rankRows(ordered.map(id=>rows.find(r=>r.club===id)!))
    }
    e.regularSeasonWinner=ordered[0]
    if(rows.at(-1)!.points===rows.at(-2)!.points){
      const tie=cal.tie(e,'relegation-tiebreak',ordered.at(-2)!,ordered.at(-1)!,date('10-30'),1,true,undefined,undefined,true)
      if(!tie)return e
      ordered.splice(-2,2,tie.winner,tie.loser)
      e.table=rankRows(ordered.map(id=>rows.find(r=>r.club===id)!))
    }
    e.south={order:ordered.slice()}
    const q=cal.round(e,'promotion-QF',[[7,2],[6,3],[5,4]].map(([a,b])=>({home:ordered[a],away:ordered[b]})),date('11-04'),2,false,true)
    if(!q)return e
    q.sort((a,b)=>ordered.indexOf(a)-ordered.indexOf(b))
    const s=cal.round(e,'promotion-SF',[{home:q[2],away:ordered[1]},{home:q[1],away:q[0]}],date('11-18'),2,false,true)
    if(!s)return e
    const [home,away]=seeded(ordered,s[0],s[1])
    const final=cal.tie(e,'promotion-final',home,away,date('12-02'),2)
    if(!final)return e
    return finish(ordered[0],[ordered[0],final.winner],final.winner)
  }

  if(e.competition==='URU.2'){
    // AUF 2026: two single-round groups, then a 26-round full league.
    // Competencia winner gets a playoff place if outside the annual top six.
    const g=groups(cal,e,ids,year,['A','B'],[7,7])
    const a=phase(g[0],'Competencia A',1,'03-07','04-18')
    const b=phase(g[1],'Competencia B',1,'03-07','04-18')
    if(july&&!projection){phase(ids,'Regular season',2,'05-02','11-07');return defer()}
    const compStages=['Competencia A','Competencia B']
    e.table=table(ids,compStages)
    if(!allDone())return e
    // The early cup final is also before the July anchor. Project its winner
    // without adding an archival fixture, and retain the actual playoff rule.
    const early=projection?(()=>{
      const [game]=projectOpeningPairs(cal,e,'Competencia final',[{home:a[0].club,away:b[0].club}],true)
      const {hg,ag}=game.score
      return {winner:hg>ag?game.home:ag>hg?game.away:randomFor(cal.input.seed,key+'/projected-competencia-tie')()<.5?game.home:game.away}
    })():cal.tie(e,'Competencia final',a[0].club,b[0].club,date('04-25'),1,true)
    if(!early)return e
    e.south={intermediate:early.winner}
    phase(ids,'Regular season',2,'05-02','11-07')
    e.table=table(ids,[...compStages,'Regular season'])
    if(!allDone())return e
    const order=clubs(e.table)
    e.regularSeasonWinner=order[0]
    e.south={...e.south,order:uruguayRelegationOrder(cal,e,year)}
    const playoff=order.slice(2,6)
    if(!order.slice(0,6).includes(early.winner))playoff[3]=early.winner
    playoff.sort((a,b)=>order.indexOf(a)-order.indexOf(b))
    const s=cal.round(e,'promotion-SF',[{home:playoff[3],away:playoff[0]},{home:playoff[2],away:playoff[1]}],date('11-11'),2)
    if(!s)return e
    const [home,away]=seeded(order,s[0],s[1])
    const final=cal.tie(e,'promotion-final',home,away,date('11-25'),2)
    if(!final)return e
    return finish(order[0],[...order.slice(0,2),final.winner],order[1])
  }

  // FPF articles 6–10: two regional groups, three championship groups of four,
  // four playoff entrants, repechage and separate second promotion match.
  // The staged field excludes San Marcos (withdrew April 2026); no phantom
  // team or unprovided administrative score is inserted into the opening.
  const split=groups(cal,e,ids,year,['1','2'],[Math.floor(ids.length/2),Math.ceil(ids.length/2)])
  const regionalStages=['Regional 1','Regional 2']
  const opening=split.map((field,i)=>phase(field,regionalStages[i],2,'04-04','09-12'))
  warning(e,'Projected active field excludes withdrawn San Marcos. Regional allocation and any future administrative decisions are provisional; no historical walkovers are inferred.')
  if(july&&!projection)return defer()
  e.table=table(ids,regionalStages)
  if(!allDone())return e
  const [a,b]=opening.map(clubs)
  const championship=[[a[0],b[2],a[3],b[5]],[b[0],a[2],b[3],a[5]],[a[1],b[1],a[4],b[4]]]
  const openingOrder=clubs(e.table)
  const betterSecond=openingOrder.indexOf(a[1])<openingOrder.indexOf(b[1])?a[1]:b[1]
  const bonuses:Record<string,number>={[a[0]]:2,[b[0]]:2,[a[1]]:1,[b[1]]:1,[a[2]]:1,[b[2]]:1,[betterSecond]:2}
  const finalStages=['Championship A','Championship B','Championship C']
  const groupTables=championship.map((field,i)=>phase(field,finalStages[i],2,'09-19','10-24',
    Object.fromEntries(field.filter(id=>bonuses[id]).map(id=>[id,bonuses[id]]))))
  const downGroups=[[a[6],b[7],a[8]],[b[6],a[7],b[8]]].map(field=>field.filter((id):id is string=>!!id))
  const downStages=['Relegation A','Relegation B']
  const downTables=downGroups.map((field,i)=>phase(field,downStages[i],2,'09-19','10-24',
    field.length===3?{[field[2]]:-1}:{}))
  // Article 6.3: the two phase tables supply the cumulative table.
  const cumulativeAdjustments={...bonuses,...Object.fromEntries(downGroups.filter(field=>field.length===3).map(field=>[field[2],-1]))}
  e.table=table(ids,[...regionalStages,...finalStages,...downStages],cumulativeAdjustments)
  if(!allDone())return e
  const aggregate=clubs(e.table)
  const runner=groupTables.map(rows=>rows[1]).sort((x,y)=>y.points-x.points||y.gd-x.gd||y.gf-x.gf||aggregate.indexOf(x.club)-aggregate.indexOf(y.club))[0].club
  const playoff=[...groupTables.map(rows=>rows[0].club),runner].sort((x,y)=>aggregate.indexOf(x)-aggregate.indexOf(y))
  const semis=cal.round(e,'promotion-SF',[{home:playoff[3],away:playoff[0]},{home:playoff[2],away:playoff[1]}],date('11-01'),2,false,true)
  if(!semis)return e
  const losers=playoff.filter(id=>!semis.includes(id))
  const [fh,fa]=seeded(aggregate,semis[0],semis[1])
  const [rh,ra]=seeded(aggregate,losers[0],losers[1])
  const final=cal.tie(e,'title-final',fh,fa,date('11-15'),2,false,undefined,undefined,true)
  const repechage=cal.tie(e,'promotion-repechage',rh,ra,date('11-15'),2,false,undefined,undefined,true)
  if(!final||!repechage)return e
  const second=cal.tie(e,'promotion-final',final.loser,repechage.winner,date('11-29'),1,false,undefined,undefined,true)
  if(!second)return e
  const sport=[final.winner,second.winner]
  // Article 9.2: a participating Liga1 club's reserve cannot ascend;
  // article 9.3 reallocates its place to third in the accumulated table.
  const eligible=(id:string)=>!isReserve(cal.clubs[id].name)
  const up=sport.filter(eligible)
  if(up.length<sport.length&&eligible(aggregate[2])&&!up.includes(aggregate[2]))up.push(aggregate[2])
  // Track active relegation group losers separately. In the 17-club
  // opening only the intact three-club group provides a sporting loser;
  // the withdrawn club already occupies the other relegation place.
  const dropped=downTables.filter(rows=>rows.length===3).map(rows=>rows.at(-1)!.club)
  const accumulated=e.table
  rememberTable(e,'General accumulated',accumulated)
  // Art. 8.2: playoff outcomes override positions 1–4; the remaining
  // championship clubs follow accumulated order, then survival groups
  // by group position with accumulated order breaking cross-group ranks.
  const podium=[final.winner,second.winner,second.loser,repechage.loser]
  const championshipIds=championship.flat()
  const survivors=downTables.flat().sort((x,y)=>x.rank-y.rank||aggregate.indexOf(x.club)-aggregate.indexOf(y.club)).map(r=>r.club)
  const classified=[...podium,...aggregate.filter(id=>championshipIds.includes(id)&&!podium.includes(id)),...survivors]
  e.table=rankRows(classified.map(id=>accumulated.find(r=>r.club===id)!))
  e.south={order:[...classified.filter(id=>!dropped.includes(id)),...dropped]}
  return finish(final.winner,up,second.winner)
}
