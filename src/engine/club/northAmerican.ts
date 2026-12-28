import {Calendar,day,warning} from './calendar'
import {roundRobin,standings} from './formats'
import {rememberTable} from './phases'
import {northAmericanGroups} from './domesticExpansion'
import {check,strength} from './match'
import type {Edition,LeagueRule,Pairing,Pack} from './types'

// Each East club plays 24 or 25 conference games; West plays 24.
// A 12x13 cyclic cross-conference graph gives West six, East five/six.
export function uslChampionshipSchedule(east:string[],west:string[]):Pairing[]{
  const games=[...roundRobin(east,2).flat(),...roundRobin(west,2).flat()]
  const cross=west.flatMap((id,j)=>Array.from({length:6},(_,k)=>{
    const other=east[(j+k)%13]
    return k<3?{home:id,away:other}:{home:other,away:id}
  }))
  const home=east.filter(id=>cross.filter(g=>g.away===id).length===3&&cross.filter(g=>g.home===id).length===2)
  const away=east.filter(id=>cross.filter(g=>g.home===id).length===3&&cross.filter(g=>g.away===id).length===2)
  check(home.length===3&&away.length===3,'USL uneven conference allocation')
  games.push(...home.map((id,i)=>({home:id,away:away[i]})))
  games.push(...west.map((id,i)=>({home:id,away:west[(i+1)%12]})),...cross)
  return games
}
function nextProSchedule(east:string[],west:string[]):Pairing[]{
  // East: remove a full matching (both legs); West: add a directed
  // cycle within each division so each club hosts and visits once more.
  return [...roundRobin(east,2).filter((_,i)=>i!==0&&i!==15).flat(),
    ...roundRobin(west,2).flat(),
    ...[west.slice(0,7),west.slice(7)].flatMap(g=>g.map((id,i)=>({home:id,away:g[(i+1)%7]})))]
}
// Pack edges into conflict-free matchdays without changing the quotas.
function matchdays(games:Pairing[]){
  const rounds:{games:Pairing[];used:Set<string>}[]=[]
  for(const g of games){
    let r=rounds.find(r=>!r.used.has(g.home)&&!r.used.has(g.away))
    if(!r){r={games:[],used:new Set()};rounds.push(r)}
    r.games.push(g);r.used.add(g.home);r.used.add(g.away)
  }
  return rounds.map(r=>r.games)
}
export function northAmericanLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,p?:Pack){
  const source=northAmericanGroups(cal.input.start,e.competition)
  const next=rule.championship==='nextpro',one=rule.championship==='usl1'
  const groups=next?{East:[...source.NE,...source.SE],West:[...source.FR,...source.PC]}:source
  const members=Object.values(groups)
  check(members.flat().length===ids.length&&members.flat().every(id=>ids.includes(id)),'North American field mismatch')
  const schedule=one?roundRobin(ids,2):matchdays(next?nextProSchedule(members[0],members[1]):uslChampionshipSchedule(members[0],members[1]))
  const start=year+'-'+rule.opens,end=year+'-'+rule.closes
  const deferred=!!p&&cal.input.start>start&&!p.results.length
  for(const [i,round] of schedule.entries()){
    const date=day(start,Math.round(i*(Date.parse(end)-Date.parse(start))/86400000/(schedule.length-1)))
    if(date<cal.input.start)continue
    for(const g of round)cal.game(e,{...g,date,stage:'league',round:i+1,...(next?{deciding:true,directKicks:true}:{})})
  }
  if(deferred){e.deferred=true;warning(e,'Opening results unavailable; remaining dates/pairings projected, no standings or title inferred.');return e}
  const regular=e.fixtures.filter(f=>f.stage==='league')
  e.table=standings(ids,regular,{},rule,cal.input.seed,e.season+e.competition)
  const conference=Object.entries(groups).map(([name,group])=>{
    const table=e.table!.filter(r=>group.includes(r.club)).map((r,i)=>({...r,rank:i+1}))
    if(!one)rememberTable(e,name,table)
    return table
  })
  if(next)for(const [name,group] of Object.entries(source))rememberTable(e,name,e.table.filter(r=>group.includes(r.club)).map((r,i)=>({...r,rank:i+1})))
  if(regular.some(f=>!f.score))return e
  e.regularSeasonWinner=e.table[0].club
  const limit=[end,...regular.map(f=>f.date)].sort().at(-1)!
  const rank=new Map(e.table.map(r=>[r.club,r.rank]))
  function tie(a:string,b:string,stage:string,ref:string,offset:number){
    const [h,l]=rank.get(a)!<rank.get(b)!?[a,b]:[b,a]
    return cal.tie(e,stage,h,l,day(limit,offset),1,false,ref)?.winner
  }
  const finals:string[]=[]
  for(const [c,rows] of conference.entries()){
    let entrants=rows.slice(0,8).map(r=>r.club)
    if(next){
      // Division winners take the first two seeds, then next five plus play-in.
      const champions=Object.entries(source).filter(([_,g])=>g.some(id=>rows.some(r=>r.club===id))).map(([name])=>e.phaseTables![name][0].club)
        .sort((a,b)=>rank.get(a)!-rank.get(b)!)
      const remainder=rows.map(r=>r.club).filter(id=>!champions.includes(id))
      const wild=tie(remainder[5],remainder[6],'play-in','play-in-'+c,19)
      if(!wild)continue
      entrants=[...champions,...remainder.slice(0,5),wild]
    }
    const seedOrder=new Map(entrants.map((id,i)=>[id,i]))
    function choose(high:string,available:string[]){
      // The actual choice is not knowable: deterministic weakest-rated opponent.
      return available.slice().sort((a,b)=>strength(e.clubs[a])-strength(e.clubs[b])||a.localeCompare(b))[0]
    }
    let field:string[]=[entrants[0],entrants[7],entrants[3],entrants[4],entrants[1],entrants[6],entrants[2],entrants[5]]
    if(next){
      const pool=entrants.slice(4)
      field=entrants.slice(0,4).flatMap(high=>{const low=choose(high,pool);pool.splice(pool.indexOf(low),1);return [high,low]})
    }
    for(const [i,stage] of ['QF','SF','conference-final'].entries()){
      if(next&&i===1){const order=field.slice().sort((a,b)=>seedOrder.get(a)!-seedOrder.get(b)!)
        const low=choose(order[0],order.slice(2));field=[order[0],low,...order.filter(id=>id!==order[0]&&id!==low)]}
      const round=one&&i===2?'final':stage
      const results=field.filter((_,j)=>j%2===0).map((a,j)=>{
        const b=field[2*j+1]
        if(next){const [home,away]=seedOrder.get(a)!<seedOrder.get(b)!?[a,b]:[b,a]
          return cal.tie(e,stage,home,away,day(limit,26+7*i),1,false,stage+'.'+c+'.'+j)?.winner}
        return tie(a,b,round,round+'.'+c+'.'+j,7+7*i)
      })
      if(results.some(r=>!r))break
      field=results as string[]
    }
    if(field.length===1)finals.push(field[0])
  }
  if(one&&finals.length===1)e.champion=finals[0]
  else if(finals.length===2)e.champion=tie(finals[0],finals[1],'final','final',next?47:28)
  e.complete=!!e.champion
  if(next)warning(e,'Pick-your-opponent choices projected using weakest-rated available lower seed.')
  return e
}
