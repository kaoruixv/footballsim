import {Calendar,day,warning} from './calendar'
import {standings} from './formats'
import {rememberTable} from './phases'
import {check,shuffle,strength} from './match'
import type {CupField,CupGame} from './northAmericanCupData'
import type {Edition,Pack,Pairing} from './types'

const usBye='86850295451cfbc809bb'
const caHolder='e5f910c13b23049bb342'

export function northAmericanCup(cal:Calendar,p:Pack,year:number,previous?:Edition){
  const field=p.rules?.northAmericanCup as CupField
  const e=cal.open(p.competition,p.title,String(year),Object.keys(p.clubs))
  const first=year===2026
  const ids=Object.keys(e.clubs)
  warning(e,'Cup-only entrants use stable database IDs; no additional leagues are simulated.')
  warning(e,first?'2026 retrospective field; unpublished later draws and dates are projected.':'Future field and format projected from 2026; new qualifying entrants and dates are not confirmed.')
  const date=(d:string)=>year+d.slice(4)
  const ordered=(list:string[],stage:string)=>shuffle(list.slice().sort(),cal.input.seed,e.competition+'/'+year+'/'+stage)
  const pairs=(list:string[]):Pairing[]=>list.filter((_,i)=>i%2===0).map((home,i)=>({home,away:list[i*2+1]}))
  const later=(d:string)=>[d,...e.fixtures.map(f=>day(f.date,2))].sort().at(-1)!
  const round=(stage:string,list:Pairing[],on:string,legs=1,returnOn?:string,direct=false)=>cal.round(e,stage,list,later(year+'-'+on),legs,false,direct,returnOn?year+'-'+returnOn:undefined)
  function opening(g:CupGame,stage=g.stage,group=false){
    if(first&&g.hg!==undefined){
      const score={hg:g.hg,ag:g.ag!,...(g.kicks?{kicks:g.kicks}:{})}
      const diff=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
      check(diff!==0,'Missing cup shootout result')
      return cal.game(e,{home:g.home,away:g.away,id:g.id,stage,date:g.date,score,source:'historical',counts:true,
        winner:diff>0?g.home:g.away,deciding:true,...(group?{directKicks:true}:{leg:1,tie:g.id})},undefined,true)
    }
    // Opening schedule belongs to the verified field; fixed dates are reserved
    // before league scheduling. Future calendars remain congestion-aware.
    return cal.game(e,{home:g.home,away:g.away,stage,date:date(g.date),deciding:true,
      ...(group?{directKicks:true}:{leg:1,tie:g.id})},undefined,first)
  }
  function wins(games:CupGame[],stage:string){
    const matches=games.map(g=>opening(g,stage))
    return matches.every(f=>f.winner)?matches.map(f=>f.winner!):undefined
  }
  function complete(winners:string[]|undefined){if(winners?.length===1){e.champion=winners[0];e.complete=true}return e}
  if(p.competition==='USA.Cup'){
    const initial=field.games.filter(g=>g.stage==='R1')
    const late=ids.filter(id=>id!==usBye&&!initial.some(g=>g.home===id||g.away===id))
    check(late.length===16&&initial.length===31,'Invalid Open Cup field')
    // Tormenta withdrawal is a bye, not a scored 1–0 match.
    let pool=wins(initial,'R1')
    if(!pool)return e
    pool.push(usBye)
    for(const [stage,on] of [['R2','03-31'],['R32','04-14'],['R16','04-28'],['QF','05-19'],['SF','09-15'],['final','10-21']]){
      const records=first?field.games.filter(g=>g.stage===stage&&g.hg!==undefined):[]
      if(records.length){
        const entrants=stage==='R32'?[...pool,...late]:pool
        check(records.length*2===entrants.length&&records.every(g=>entrants.includes(g.home)&&entrants.includes(g.away)),'Historical Open Cup bracket mismatch')
        pool=wins(records,stage)
      }else{
        let draw:Pairing[]
        if(stage==='R32'){
          const mls=ordered(late,stage+'/MLS'),other=ordered(pool,stage+'/other')
          draw=mls.map((id,i)=>i<8?{home:id,away:other[i]}:{home:other[i],away:id})
        }else draw=pairs(ordered(pool,stage))
        pool=round(stage,draw,on)
      }
      if(!pool)return e
    }
    return complete(pool)
  }
  if(p.competition==='CAN.Cup'){
    const holder=first?caHolder:previous?.champion
    if(!holder||!ids.includes(holder)){e.deferred=true;warning(e,'Previous Canadian champion unavailable; bye cannot be assigned.');return e}
    const initial=field.games.filter(g=>g.stage==='preliminary')
    const rank=(a:string,b:string)=>strength(e.clubs[b])-strength(e.clubs[a])||a.localeCompare(b)
    const contenders=ids.filter(id=>id!==holder).sort(rank)
    let pool=first?wins(initial,'preliminary'):round('preliminary',contenders.slice(0,7).map((home,i)=>({home,away:contenders[13-i]})),'05-05')
    if(!pool)return e
    const qf=first?[{home:holder,away:pool[4]},{home:pool[6],away:pool[1]},{home:pool[5],away:pool[3]},{home:pool[2],away:pool[0]}]:pairs(ordered([...pool,holder],'QF'))
    pool=round('QF',qf,'07-08',2,'08-11')
    if(!pool)return e
    pool=round('SF',pairs(pool),'08-26',2,'09-09')
    if(!pool)return e
    return complete(round('final',pairs(ordered(pool,'final')),'10-21'))
  }
  // Seven USL regional groups, four matches each. A regulation draw has
  // a shootout bonus, not an extra-time goal; goals stay regulation-only.
  for(const group of [...new Set(field.clubs.map(c=>c.group))]){
    const members=field.clubs.filter(c=>c.group===group).map(c=>c.id)
    const games=field.games.filter(g=>members.includes(g.home)&&members.includes(g.away)).map(g=>opening(g,'group-'+group,true))
    rememberTable(e,'Group '+group,standings(members,games,{}, {shootoutBonus:true,order:['headPoints','won','gf','gd']},cal.input.seed,e.season+e.competition+group))
  }
  if(e.fixtures.some(f=>!f.score))return e
  const tables=Object.values(e.phaseTables!)
  // Across groups there are no head-to-head games. With equal goals for,
  // goal difference is equivalent to fewest goals conceded. Discipline
  // is unavailable for the opening archive; use a repeatable draw.
  const draws=ordered(tables.flatMap(t=>t.map(r=>r.club)),'group-tiebreak')
  const compare=(a:typeof tables[number][number],b:typeof tables[number][number])=>b.points-a.points||b.gf-a.gf||b.won-a.won||b.gd-a.gd||draws.indexOf(a.club)-draws.indexOf(b.club)
  const wildcard=tables.map(t=>t[1]).sort(compare)[0]
  let pool=[...tables.map(t=>t[0]),wildcard].sort(compare).map(r=>r.club)
  const rank=new Map(pool.map((id,i)=>[id,i]))
  for(const [stage,on] of [['QF','08-12'],['SF','09-09'],['final','10-03']]){
    const ordered=pool.slice().sort((a,b)=>rank.get(a)!-rank.get(b)!)
    const draw=ordered.slice(0,ordered.length/2).map((home,i)=>({home,away:ordered[ordered.length-1-i]}))
    const winners=round(stage,draw,on,1,undefined,true)
    if(!winners)return e
    pool=winners
  }
  return complete(pool)
}
