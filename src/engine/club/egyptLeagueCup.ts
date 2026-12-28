import {day,season,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {roundRobin,standings} from './formats'
import type {Pack,Row} from './types'
import opening from './egyptLeagueCup-2025.json'

export const egyptLeagueCupCode='EGY.LeagueCup'
type Match=[group:number,date:string,home:string,away:string,hg:number,ag:number]
const archive=opening.matches as unknown as Match[]
export function egyptLeagueCup(cal:Calendar,p:Pack,year:number){
  const e=cal.open(p.competition,p.title,season(year),[])
  const groups=opening.groups
  if(year!==2025||cal.input.start!=='2026-01-01'||groups.flat().some(id=>cal.clubs[id]?.association!=='EGY')){
    e.deferred=true;warning(e,'The 2026/27 invitation field and format are not verified at the anchor.');return e
  }
  e.splits=groups.map(g=>g.slice())
  const key=e.competition+'/'+e.season,seed=cal.input.seed
  warning(e,'July 2025 draw and December scores restored. Remaining group dates and balanced home assignments, venues, exact tiebreak hierarchy and knockout draw are projected. No CAF berth.')
  const tables=groups.map((g,i)=>{
    const stage='group-'+(i+1),matches=archive.filter(m=>m[0]===i)
    const games=matches.map(([,date,home,away,hg,ag])=>cal.game(e,{home,away,date,stage,source:'historical',score:{hg,ag}},undefined,true))
    const played=new Set(matches.map(m=>[m[2],m[3]].sort().join('/')))
    const remaining=roundRobin(g,1).flatMap((round,j)=>round.filter(pair=>!played.has([pair.home,pair.away].sort().join('/'))).map(pair=>({...pair,j})))
    // Preserve the known home assignments and complete three homes per club.
    const homes=Object.fromEntries(g.map(id=>[id,matches.filter(m=>m[2]===id).length]))
    const assign=(i:number):boolean=>{
      if(i===remaining.length)return g.every(id=>homes[id]===3)
      const pair=remaining[i]
      for(let attempt=0;attempt<2;attempt++){
        if(homes[pair.home]<3){
          homes[pair.home]++
          if(assign(i+1))return true
          homes[pair.home]--
        }
        ;[pair.home,pair.away]=[pair.away,pair.home]
      }
      return false
    }
    if(!assign(0))throw new Error('Unbalanced Egyptian Capital Cup group')
    for(const {home,away,j} of remaining)games.push(cal.game(e,{home,away,date:day('2026-01-01',j*3),stage}))
    return standings(g,games,{}, {order:['gd','gf','headPoints','headGd']},seed,key+stage)
  })
  e.table=tables.flat()
  if(e.fixtures.some(f=>!f.score))return e
  const best=(a:Row,b:Row)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf
  const thirds=shuffle(tables.map(t=>t[2]),seed,key+'/thirds').sort(best).slice(0,2)
  const ids=[...tables.flatMap(t=>t.slice(0,2)),...thirds].map(r=>r.club)
  const pairs=(field:string[],stage:string)=>shuffle(field,seed,key+'/'+stage).flatMap((home,i,a)=>i%2===0?[{home,away:a[i+1]}]:[])
  const qf=cal.round(e,'QF',pairs(ids,'QF'),'2026-03-15',2,false,true,'2026-03-22',true)
  if(!qf)return e
  const sf=cal.round(e,'SF',pairs(qf,'SF'),'2026-05-09',2,false,true,'2026-05-16',true)
  if(!sf)return e
  const losers=qf.filter(id=>!sf.includes(id))
  cal.tie(e,'third-place',losers[0],losers[1],'2026-06-06',1,true,undefined,undefined,true)
  e.champion=cal.tie(e,'final',sf[0],sf[1],'2026-06-06',1,true)?.winner
  e.complete=!!e.champion&&e.fixtures.every(f=>!!f.score)
  return e
}
