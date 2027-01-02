import pairs from '../../../research/domestic150/south-pairs.json'
import opening from '../../../research/domestic150/south-opening.json'
import {day,warning,type Calendar} from './calendar'
import {roundRobin,standings,emptyRow} from './formats'
import {shuffle} from './match'
import {rememberTable} from './phases'
import {promotable} from './eligibility'
import {leagueResults} from './leagueResults'
import {south,southTop} from './southData'
import type {Edition,LeagueRule,Pairing,Row} from './types'
import type {schedule} from './domestic'

type Host=keyof typeof opening.champions|'CHI'|'BOL'|'ECU'
const clubs=(rows:Row[])=>rows.map(r=>r.club)
const distinct=(ids:(string|undefined)[])=>[...new Set(ids.filter((v):v is string=>!!v))]
const reverse=(rounds:Pairing[][])=>rounds.map(r=>r.map(({home,away})=>({home:away,away:home})))

// The two published interzonal matchdays are perfect matchings. Align the
// group byes with the first matching, preserving all 30 actual pairings.
function argentina(groups:string[][],crossings?:Pairing[][]){
  if(crossings){
    const lookup=new Map(crossings[0].flatMap(({home,away})=>[[home,away],[away,home]] as const))
    groups=[groups[0],groups[0].map(id=>lookup.get(id)!)]
  }
  const [a,b]=groups.map(g=>roundRobin(g,1))
  const byes=(group:string[],round:Pairing[])=>group.find(id=>!round.some(p=>p.home===id||p.away===id))!
  const cross=a.map((r,i)=>({home:byes(groups[0],r),away:byes(groups[1],b[i])}))
  return [...a.map((r,i)=>[...r,...b[i],cross[i]]),crossings?.[1]??cross.map((p,i)=>({home:p.away,away:cross[(i+1)%15].home}))]
}

function published(host:Host){
  if(!(host in pairs))return []
  const rows=opening.carry[host as keyof typeof pairs]
  return pairs[host as keyof typeof pairs].map(([i,j,hg,ag])=>({
    home:String(rows[i][0]),away:String(rows[j][0]),score:{hg,ag},counts:true
  }))
}
function carry(host:Host):Row[]{
  const data=(opening.carry as Record<string,(string|number)[][]>)[host]??[]
  const games=published(host)
  return data.map(([id,...v],i)=>{
    const away=games.filter(g=>g.away===id)
    const awayGoals=away.reduce((s,g)=>s+g.score.ag,0),awayWins=away.filter(g=>g.score.ag>g.score.hg).length
    const [played,won,drawn,lost,gf,ga,points]=v as number[]
    return {...emptyRow(String(id)),awayGoals,awayWins,rank:i+1,played,won,drawn,lost,gf,ga,gd:gf-ga,points,adjustment:points-won*3-drawn}
  })
}

export function southLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,plan:typeof schedule){
  const host=e.competition.split('.')[0] as Host
  const july=year===2026&&cal.input.start==='2026-07-01'
  const prior=july?carry(host):[]
  const seed=cal.input.seed,key=e.competition+year
  const date=(md:string)=>year+'-'+md
  const done=()=>e.fixtures.every(f=>f.score)
  const state:NonNullable<Edition['south']>=e.south={}
  const periods:NonNullable<Edition['periodChampions']>={}
  const regular=new Set(['Apertura','Clausura','Finalización','Intermedio A','Intermedio B','league'])
  const extra:Parameters<typeof standings>[1]=[]
  const publishedArg=host==='ARG'&&year===2027&&!!cal.datedTemplate(e,ids)?.stages.Apertura&&!!cal.datedTemplate(e,ids)?.stages.Clausura
  if(publishedArg){
    cal.applyDatedStage(e,'Apertura',ids)
    cal.applyDatedStage(e,'Clausura',ids)
  }
  if(prior.length){
    warning(e,'Apertura carried from published tables. Individual opening fixtures unavailable.')
    if(host==='COL')for(const pair of opening.playoffs){
      const [home,away]=pair.slice(0,2) as string[]
      for(const j of [2,4])extra.push({home,away,counts:true,score:{hg:Number(pair[j]),ag:Number(pair[j+1])}})
    }
  }
  function annual(){
    const games=e.fixtures.filter(f=>regular.has(f.stage))
    const rows=standings(ids,games,{},rule,seed,key,prior)
    if(host==='COL'){
      rememberTable(e,'Regular season',rows)
      e.table=standings(ids,[...extra,...e.fixtures],{},rule,seed,key,prior)
    }else e.table=rows
    return clubs(e.table)
  }
  function play(group:string[],stage:string,legs:number,from:string,to:string,template?:Pairing[][],base:Row[]=[]){
    const actual=host==='ARG'&&year===2026&&stage==='Clausura'&&july&&(cal.input.options.resultPolicy==='europe-v7'||cal.input.options.resultPolicy==='europe-v8')
      ?leagueResults(e.competition,String(year),cal.input.options.resultPolicy):[]
    if(actual.length===240){
      for(const [d,h,a,hg,ag,round] of actual){
        const day=String(d),home=String(h),away=String(a)
        if(!group.includes(home)||!group.includes(away))throw new Error('Historical Clausura field mismatch')
        const score=day<(cal.input.options.historicalCutoff??cal.input.start)?{hg:Number(hg),ag:Number(ag)}:undefined
        cal.game(e,{date:day,home,away,stage,round:Number(round),counts:true,
          ...(score?{source:'historical' as const,score}:{source:'scheduled' as const,publishedPairing:true,publishedDate:true})},undefined,true)
      }
    }else if(!cal.applyDatedStage(e,stage,group))plan(cal,e,group,legs,stage,date(from),date(to),undefined,false,template)
    const rows=standings(group,e.fixtures.filter(f=>f.stage===stage),{},rule,seed,key+stage,base)
    rememberTable(e,stage,rows)
    annual()
    return clubs(rows)
  }
  function award(winner:string,runner?:string){
    e.champion=winner
    state.runner=runner??annual().find(id=>id!==winner)
    e.complete=true
    return e
  }
  if(['CHI','BOL','ECU'].includes(host)){
    const order=play(ids,'league',2,july?'07-01':host==='BOL'?'04-04':'02-01',host==='ECU'?'10-04':'12-05')
    if(!done())return e
    if(host!=='ECU')return award(order[0])
    const first=e.table!
    const final=[order.slice(0,6),order.slice(6,10),order.slice(10)].map((g,i)=>
      play(g,['Championship','Sudamericana','Relegation'][i],2,'10-10','12-18',undefined,first))
    e.table=Object.values(e.phaseTables!).slice(1).flat().map((r,i)=>({...r,rank:i+1}))
    if(!done())return e
    state.middle=final[1][0]
    return award(final[0][0],final[0][1])
  }
  e.periodChampions=periods
  const draw=shuffle(ids.slice().sort(),seed,key)
  const groups=host!=='ARG'||publishedArg?[]:year===2026?['A','B'].map(g=>draw.filter(id=>south[e.competition].clubs[id].group===g)):[draw.slice(0,15),draw.slice(15)]
  const legs=host==='PAR'?2:1
  const known=year===2026?published(host).map(({home,away})=>({home,away})):[]
  const crossings=known.length?[known.slice(-30,-15),known.slice(-15)]:undefined
  const rounds=publishedArg?[]:host==='ARG'?argentina(groups,crossings):roundRobin(draw,legs)
  if(known.length){
    const homes=new Set(known.map(p=>p.home+'/'+p.away))
    for(const r of rounds)for(const p of r)if(!homes.has(p.home+'/'+p.away))[p.home,p.away]=[p.away,p.home]
  }
  let runner:string|undefined
  for(const closing of [false,true]){
    const stage=closing?(host==='COL'?'Finalización':'Clausura'):'Apertura'
    const end=host==='COL'||host==='ARG'||host==='VEN'
    const order=!closing&&prior.length?clubs(prior):play(ids,stage,legs,closing?'07-18':'01-24',
      closing?(end?'10-20':host==='PAR'?'12-04':'11-21'):(end?'04-27':'05-24'),closing?reverse(rounds):rounds)
    if(!closing&&prior.length)rememberTable(e,stage,prior)
    annual()
    const zones=groups.map((g,i)=>{
      const rows=e.phaseTables![stage].filter(r=>g.includes(r.club)).map((r,j)=>({...r,rank:j+1}))
      rememberTable(e,stage+(i?' B':' A'),rows)
      return clubs(rows)
    })
    if(e.fixtures.some(f=>f.stage===stage&&!f.score))return e
    let winner=order[0]
    runner=order[1]
    if(!closing&&prior.length)winner=opening.champions[host as keyof typeof opening.champions]
    else if(host==='ARG'||host==='COL'&&!closing||host==='VEN'&&year>=2027){
      const two=host!=='ARG'
      let bracket=publishedArg?order.slice(0,16):two?order.slice(0,8):zones[0].slice(0,8).flatMap((id,i)=>[id,zones[1][i]])
      const seeds=bracket.slice()
      const nominal=date(closing?'11-01':'05-03')
      const lastPublished=publishedArg?e.fixtures.filter(f=>f.stage===stage).reduce((last,f)=>f.date>last?f.date:last,''):''
      const first=lastPublished&&day(lastPublished,4)>nominal?day(lastPublished,4):nominal
      for(let n=0;bracket.length>1;n++){
        const size=bracket.length, pairs=bracket.slice(0,size/2).map((a,i)=>{
          const b=bracket[size-1-i]
          return (seeds.indexOf(a)<seeds.indexOf(b))!==two?{home:a,away:b}:{home:b,away:a}
        })
        const next=cal.round(e,stage+' R'+size,pairs,day(first,n*(two?12:8)),two?2:1,!two&&size===2)
        annual()
        if(!next)return e
        if(size===2)runner=bracket.find(id=>id!==next[0])
        bracket=next
      }
      winner=bracket[0]
    }else if(host==='VEN'||host==='COL'){
      const finalists=[[0,3,4,7],[1,2,5,6]].map((ix,i)=>{
        const label=stage+' '+(i?'B':'A')
        play(ix.map(j=>order[j]),label,2,closing?'10-25':'05-02',closing?'11-29':'06-06')
        const table=e.phaseTables![label]
        if(host==='COL'){
          const seed=table.findIndex(r=>r.club===order[i])
          if(seed>0&&table[seed].points===table[0].points){
            table.unshift(...table.splice(seed,1))
            table.forEach((r,j)=>r.rank=j+1)
          }
        }
        return table[0].club
      }).sort((a,b)=>order.indexOf(a)-order.indexOf(b))
      if(!done())return e
      if(host==='COL')finalists.reverse()
      const final=cal.tie(e,stage+' final',finalists[0],finalists[1],date(closing?'12-05':'06-13'),host==='COL'?2:1)
      annual()
      if(!final)return e
      winner=final.winner;runner=final.loser
    }
    if(host==='VEN'||host==='ARG'){
      const openingRunner=host==='VEN'?'Academia Puerto Cabello':'River Plate'
      const second=!closing&&prior.length?ids.find(id=>cal.clubs[id].name===openingRunner):runner
      if(second)(state.periodRunners??=[]).push(second)
    }
    periods[closing?'closing':'opening']=winner
    if(!closing&&host==='URU'){
      const halves=[true,false].map(a=>order.filter((_,i)=>[0,3].includes(i%4)===a))
      for(const f of e.fixtures)if(f.source==='historical')f.stage=halves[0].includes(f.home)?'Intermedio A':'Intermedio B'
      const finalists=halves.map((g,i)=>play(g,i?'Intermedio B':'Intermedio A',1,july?'07-01':'05-30','07-10')[0])
      if(!done())return e
      const final=cal.tie(e,'Intermedio final',finalists[0],finalists[1],date('07-14'),1,true)
      if(!final)return e
      state.intermediate=final.winner
    }
  }
  const order=annual(),a=periods.opening!,b=periods.closing!
  if(host==='ARG')return award(order[0])
  if(host==='PAR'||host==='COL')return award(b,runner)
  if(a===b)return award(a)
  let finalists=[a,b]
  if(host==='URU'){
    const semi=cal.tie(e,'Championship SF',a,b,date('11-28'),1,true)
    if(!semi)return e
    state.alternate=semi.loser
    if(semi.winner===order[0])return award(semi.winner,semi.loser)
    finalists=[semi.winner,order[0]]
  }
  if(host==='PER'){
    const winners=finalists.filter(id=>order.indexOf(id)<8)
    const bye=winners.filter(id=>order.indexOf(id)<2)
    const field=distinct([...order.slice(0,2),...winners]).filter(id=>!bye.includes(id))
    finalists=bye.slice()
    if(field.length===1)finalists.push(field[0])
    if(field.length===3)finalists.push(field.shift()!)
    if(field.length>=2){
      const pairs=field.slice(0,Math.floor(field.length/2)).map((home,i)=>({home:field[field.length-1-i],away:home}))
      const won=cal.round(e,'Championship SF',pairs,date('11-26'),2)
      if(!won)return e
      finalists.push(...won)
    }
    state.order=distinct([...finalists,...order.filter(id=>winners.includes(id)||order.indexOf(id)<2),...order])
  }
  finalists.sort((a,b)=>order.indexOf(b)-order.indexOf(a))
  const final=cal.tie(e,'Championship final',finalists[0],finalists[1],date('12-10'),2)
  return final?award(final.winner,final.loser):e
}

export function eligible(cal:Calendar,id:string){
  return !/( "B"| II)$|^(Independiente Juniors|Vinotinto Ecuador)$/.test(cal.clubs[id].name)
}

// Shared sporting projection: use exactly the same aggregate/average order as rollover.
export function southRelegationCandidates(code:string,top:string[],editions:{competition:string;season:string;table?:Pick<Row,'club'|'points'|'played'>[];phaseTables?:Record<string,Pick<Row,'club'|'points'|'played'>[]>}[],year:number){
  const host=code.split('.')[0]
  const count=host==='URU'?3:['VEN','BOL'].includes(host)?1:2
  let down=top.slice(-count)
  if(host in opening.prev){
    const previous=(opening.prev as Record<string,Record<string,number[]>>)[host]
    const average=(id:string)=>{
      let pts=0,played=0
      for(let y=year;y>=year-(host==='URU'?1:2);y--){
        if(y<2026){
          const n=previous[id]?.[host==='URU'?0:y-2024]
          if(!n)break
          pts+=n;played+=host==='URU'?37:host==='PAR'?44:host==='ARG'?(y===2024?41:32):(y===2024?38:40)
        }else{
          const season=editions.find(v=>v.competition===code&&v.season===String(y))
          const r=(season?.phaseTables?.['Regular season']??season?.table)?.find(r=>r.club===id)
          if(!r)break
          pts+=r.points;played+=r.played
        }
      }
      return pts/played
    }
    const order=top.slice().sort((a,b)=>average(b)-average(a))
    down=host==='ARG'?distinct([order.at(-1),...top.slice().reverse()]).slice(0,2):order.slice(-count)
  }
  return down
}

export function settleSouth(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  for(const [code,e] of leagues){
    if(!southTop(code)||!e.complete||!e.table)continue
    const host=code.split('.')[0],lower=host+'.2',pool=leagues.get(lower)
    if(!pool?.complete)continue
    const top=fields.get(code)!,bottom=fields.get(lower)!,eligibleIds=bottom.filter(id=>eligible(cal,id))
    let down=southRelegationCandidates(code,top,cal.editions,year)
    if(host==='BOL'){
      const result=cal.tie(e,'Promotion playoff',eligibleIds[1],top.at(-2)!,year+'-12-13',2)
      if(!result){e.complete=false;continue}
      if(result.winner===eligibleIds[1])down.push(result.loser)
    }
    // Existing pool-only saves retain their seeded membership order. A played
    // division must supply the actual sporting qualifiers, not its raw ranking.
    const active=cal.input.settings[lower]!=='database-only'
    const up=active?(pool.promoted??[]).filter(id=>eligibleIds.includes(id)&&promotable(cal,pool,id,code,fields)):eligibleIds.slice(0,down.length)
    if(active&&up.length!==down.length){
      warning(pool,'Sporting/eligible admission count does not match the verified relegation boundary; exchange withheld.')
      continue
    }
    for(const club of down)e.movements.push({club,kind:'relegation',target:lower})
    for(const club of up)pool.movements.push({club,kind:'promotion',target:code})
    fields.set(code,[...top.filter(id=>!down.includes(id)),...up])
    fields.set(lower,[...bottom.filter(id=>!up.includes(id)),...down])
  }
}
