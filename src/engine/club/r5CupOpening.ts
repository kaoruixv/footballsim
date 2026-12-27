import {editionKey,season,warning,type Calendar} from './calendar'
import {standings} from './formats'
import {shuffle} from './match'
import {reserveTeam,seniorEntrant} from './reserveRules'
import {regionalPairs} from './cupDraw'
import {croQuarter,ukrQuarter,sweGroups,turGroups,rouGroups,januaryNames,cupIdentity,croSeeds,croCounty,ukrRegional,ukrLower,ukrAmateur,type CupGame} from './r5CupData'
import type {Edition,Pack,Ranking,Pairing} from './types'

const pairs=(ids:string[]):Pairing[]=>ids.filter((_,i)=>i%2===0).map((home,i)=>({home,away:ids[i*2+1]}))
const uniq=(ids:string[])=>[...new Set(ids)]
function lookup(cal:Calendar,host:string){
  const map=new Map(Object.values(cal.clubs).filter(c=>c.association===host&&!c.placeholder&&!reserveTeam(c,cal.input.options)).map(c=>[cupIdentity(c.name),c.id]))
  return (name:string)=>map.get(cupIdentity(name))
}
export function r5OpeningCup(cal:Calendar,e:Edition,year:number):Edition|undefined {
  const host=e.competition.split('.')[0]
  if(cal.input.options.qualificationPolicy!=='annex-v3'||cal.input.start!=='2026-01-01'||year!==2025||!januaryNames[host])return
  const id=lookup(cal,host)
  if(januaryNames[host].some(name=>!id(name))){
    e.deferred=true
    warning(e,'R5 opening field missing a sourced identity: '+januaryNames[host].filter(name=>!id(name)).join(', '))
    return e
  }
  warning(e,'Published opening stage recovered; earlier cup rounds not imported. Unknown later fixture dates and draws projected.')
  const ranking:Ranking=host==='TUR'?{order:['gd','gf','awayGoals','won','awayWins','discipline','coefficient']}:{order:['gd','gf','headPoints','headGd','headGoals','discipline']}
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice(),cal.input.seed,editionKey(e)+'/'+stage)
  const kicks=host==='UKR'
  function cupRound(stage:string,field:string[],date:string,neutral=false){
    return cal.round(e,stage,pairs(draw(field,stage)),date,1,neutral,kicks)
  }
  function finish(field:string[],date:string){
    e.champion=cupRound('final',field,date,true)?.[0]
    e.complete=!!e.champion
    return e
  }
  function semifinal(field:string[],date:string,final:string){
    const winners=cupRound('SF',field,date)
    return winners?finish(winners,final):e
  }
  function quarter(field:Pairing[],date:string,sf:string,final:string){
    const winners=cal.round(e,'QF',field,date,1,false,kicks)
    return winners?semifinal(winners,sf,final):e
  }
  function group(field:CupGame[],g:number,roundSize:number){
    const stage='group-'+(g+1)
    const clubs=uniq(field.flatMap(f=>[id(f[0])!,id(f[1])!]))
    const games=field.map(([home,away,date,hg,ag],i)=>{
      const historical=hg!==undefined&&ag!==undefined
      return cal.game(e,{home:id(home)!,away:id(away)!,date,stage,round:Math.floor(i/roundSize)+1,
        publishedPairing:true,...(historical?{source:'historical' as const,score:{hg,ag}}:{})},undefined,historical)
    })
    e.splits??=[]
    e.splits.push(clubs)
    return standings(clubs,games,{},ranking,cal.input.seed,editionKey(e)+'/'+stage)
  }
  if(host==='CRO'||host==='UKR'){
    const games=(host==='CRO'?croQuarter:ukrQuarter).map(([home,away,date],i)=>cal.game(e,{
      home:id(home)!,away:id(away)!,date,stage:'QF',tie:'QF.'+(i+1),leg:1,deciding:true,directKicks:kicks,publishedPairing:true
    }))
    if(games.some(f=>!f.winner))return e
    return semifinal(games.map(f=>f.winner!),host==='CRO'?'2026-04-08':'2026-04-21',host==='CRO'?'2026-05-13':'2026-05-20')
  }
  if(host==='SWE'){
    const tables=sweGroups.map((g,i)=>{
      const stage='group-'+(i+1),clubs=g.map(n=>id(n)!)
      const fixtures=[[0,2,1,3],[3,0,1,2],[2,3,0,1]].flatMap((r,j)=>pairs(r.map(k=>clubs[k])).map(pair=>
        cal.game(e,{...pair,stage,round:j+1,date:['2026-02-21','2026-02-28','2026-03-07'][j]})))
      e.splits??=[];e.splits.push(clubs)
      return standings(clubs,fixtures,{},ranking,cal.input.seed,editionKey(e)+'/'+stage)
    })
    e.table=tables.flat()
    if(e.fixtures.some(f=>!f.score))return e
    const winners=tables.map(g=>g[0]).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||a.club.localeCompare(b.club)).map(r=>r.club)
    const visitors=draw(winners.slice(4),'QF')
    return quarter(winners.slice(0,4).map((home,i)=>({home,away:visitors[i]})),'2026-03-14','2026-03-21','2026-05-14')
  }
  const tables=(host==='TUR'?turGroups:rouGroups).map((g,i)=>group(g,i,host==='TUR'?4:3))
  e.table=tables.flat()
  if(e.fixtures.some(f=>!f.score))return e
  if(host==='ROU'){
    const field=[0,2,3,1].map(i=>({home:tables[i][0].club,away:tables[i^1][1].club}))
    const winners=cal.round(e,'QF',field,'2026-03-04')
    if(!winners)return e
    const finalists=cal.round(e,'SF',pairs(winners),'2026-04-22')
    return finalists?finish(finalists,'2026-05-13'):e
  }
  const compare=(a:typeof tables[number][number],b:typeof a)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||b.awayGoals-a.awayGoals||b.won-a.won||b.awayWins-a.awayWins||a.club.localeCompare(b.club)
  const second=tables.map(g=>g[1]).sort(compare),third=tables.map(g=>g[2]).sort(compare)
  const seeds=[...tables.map(g=>g[0].club),second[0].club]
  const others=draw([...second.slice(1),...third.slice(0,2)].map(r=>r.club),'QF')
  // TFF Art. 5: seeds host, and any group-stage rematch is prohibited.
  const playedTogether=(home:string,away:string)=>e.fixtures.some(f=>f.stage.startsWith('group-')&&
    (f.home===home&&f.away===away||f.home===away&&f.away===home))
  function match(i:number,available:string[]):Pairing[]|undefined{
    if(i===seeds.length)return []
    for(const away of available){
      if(playedTogether(seeds[i],away))continue
      const rest=match(i+1,available.filter(c=>c!==away))
      if(rest)return [{home:seeds[i],away},...rest]
    }
  }
  const field=match(0,others)
  if(!field){warning(e,'No legal TFF quarter-final draw; nomination pending.');return e}
  warning(e,'TFF group-stage score tie-breaks applied; historical card totals and full seeding tiebreak not imported.')
  return quarter(field,'2026-04-21','2026-05-12','2026-05-23')
}

// Unknown 2026/27 regional admissions: a prospective simulation from the
// last dated real club pool, not a claim that those clubs qualified historically.
// Explicit season-specific declarations always take precedence.
export function r5ProjectedCupField(cal:Calendar,e:Edition,year:number,first:string[],second:string[],europe:ReadonlySet<string>){
  if(cal.input.options.qualificationPolicy!=='annex-v3'||year!==2026)return
  const host=e.competition.split('.')[0],id=lookup(cal,host)
  const from=(names:string[])=>names.flatMap(n=>id(n)??[])
  if(host==='CRO'){
    const seeds=uniq([...first,...from(croSeeds),...second]).slice(0,16)
    const county=uniq([...from(croCounty),...second,...from(croSeeds)]).filter(c=>!seeds.includes(c)).slice(0,32)
    if(seeds.length!==16||county.length!==32)return
    warning(e,'Projected 2026/27 cup field: prior cup-coefficient and county entrants plus current membership; official county qualification not known at start.')
    return [...seeds,...county]
  }
  if(host==='UKR'){
    const regional=from(ukrRegional)
    const direct=uniq([...first,...second,...from(ukrLower),...from(ukrAmateur)]).filter(c=>!regional.includes(c))
    const byes=first.filter(c=>europe.has(c))
    // 2025/26 format as known before the 1 July cutoff. The later 69-team
    // declaration is not imported into the opening snapshot.
    if(regional.length!==16||byes.length!==4||direct.length<52)return
    warning(e,'Projected 2026/27 68-team field using 2025/26 UAF entry format and candidate pool; later 69-team declaration not known at start.')
    return [...regional,...direct.filter(c=>!byes.includes(c)).slice(0,48),...byes]
  }
}


// This integration retains the engine's definedCup and R3 registry builders.
// Invoke the recovered opening/entrant logic only for the opt-in annex and
// never replace a sourced pack or season-specific official registry packet.
export function r5RecoveredCup(cal:Calendar,p:Pack,year:number,first:string[],second:string[],europe:ReadonlySet<string>):Edition|undefined{
  const host=p.competition.split('.')[0]
  if(cal.input.options.qualificationPolicy!=='annex-v3'||p.competition!==host+'.Cup'||!januaryNames[host])return
  const label=season(year)
  if(p.season===label&&(p.results.length||p.opening||p.ties?.length))return
  const regulation=cal.regulation(p.competition,label)
  if(regulation?.registryField)return // R3 official packet takes priority.
  if(year===2025&&cal.input.start==='2026-01-01'){
    const e=cal.open(p.competition,p.title,label,[])
    return r5OpeningCup(cal,e,year)!
  }
  if(!['CRO','UKR'].includes(host)||year<2026)return
  const e=cal.open(p.competition,p.title,label,[])
  const declared=regulation?.feederEntrants
  const projected=declared?undefined:r5ProjectedCupField(cal,e,year,first,second,europe)
  const field=declared??projected??[]
  const expected=host==='CRO'?48:projected?68:69
  if(field.length!==expected||new Set(field).size!==expected||field.some(id=>!cal.clubs[id]||cal.clubs[id].placeholder||
    cal.clubs[id].association!==host||!seniorEntrant(cal.clubs[id],cal.input.options)||regulation?.excluded?.includes(id))){
    e.deferred=true
    warning(e,host==='CRO'?'HNS requires 16 ranked seeds and 32 declared county qualifiers.':'Conflicting UAF total. Requires explicit 69-club declaration including four European byes.')
    return e
  }
  for(const id of field)cal.add(e,id)
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice(),cal.input.seed,editionKey(e)+'/'+stage)
  const round=(ids:string[],stage:string,date:string,direct=false)=>cal.round(e,stage,pairs(draw(ids,stage)),date,1,stage==='final',direct)
  let pool:string[]|undefined
  if(host==='CRO'){
    if(!projected)warning(e,'Declared 48-club field; later match dates and pairings projected.')
    const seeds=field.slice(0,16)
    const wins=cal.round(e,'preliminary',regionalPairs(cal,draw(field.slice(16),'preliminary'),false),year+'-08-20')
    if(!wins)return e
    pool=cal.round(e,'R32',draw(seeds,'seeds').map((id,i)=>({home:wins[i],away:id})),year+'-09-15')
  }else{
    if(!projected)warning(e,'Provisional 69-team interpretation. Later dates and host assignments projected.')
    const regional=projected?16:18
    const a=cal.round(e,'qualifying',regionalPairs(cal,draw(field.slice(0,regional),'regions'),false),year+'-08-10',1,false,true)
    if(!a)return e
    const b=round([...a,...field.slice(regional,-4)],'R64',year+'-08-22',true)
    if(!b)return e
    pool=round([...b,...field.slice(-4)],'R32',year+'-09-09',true)
  }
  if(!pool)return e
  const direct=host==='UKR'
  const dates=direct?['10-28','03-03','04-21','05-20']:['12-01','02-03','04-14','05-22']
  for(const [i,stage] of ['R16','QF','SF','final'].entries()){
    pool=round(pool,stage,(i===0?year:year+1)+'-'+dates[i],direct)
    if(!pool)return e
  }
  e.champion=pool[0]
  e.complete=!!e.champion
  return e
}
