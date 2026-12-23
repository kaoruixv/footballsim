import { standings } from './formats'
import { day, editionKey, warning, type Calendar } from './calendar'
import { shuffle } from './match'
import type { Edition, LeagueRule, Row } from './types'

// Run a shared playoff only when every required table is present. Store the
// ties on one edition, but attach each movement to the club's own division.
export function regionalPlayoffs(cal:Calendar, feeders:Edition[], rules:Record<string,LeagueRule>,
  eligible:(e:Edition,id:string)=>boolean) {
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
  const start=day(groups.flatMap(g=>g.fixtures.map(f=>f.date)).sort().at(-1)!,4)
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
  if (mode==='runners') {
    const first=cal.tie(e,'regional-challenge',rows[0][1].club,rows[1][1].club,start,1,true)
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
    // Serie C. No Coppa Italia Serie C draw exists in these packs.
    // Nominate the strongest fourth, then slide that group's entrants up.
    warning(e,'Serie C cup berth estimated from the best fourth-placed finisher.')
    const cup=rows.map(g=>g[3]).sort(rank)[0]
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
