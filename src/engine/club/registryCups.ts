import {dfbCup,stateCup,stateEntries} from './germanStates160'
import {finnishCup} from './finnish160'
import {juniorCup, juniorArchive} from './irishJunior160'
import {australiaCup} from './australia160'
import {vaseArchive,vaseCup} from './faVase160'
import {intermediateCup} from './irishIntermediate160'
import {estoniaSmallCup} from './estoniaSmallCup'
import {type Calendar,season,warning,editionKey,day} from './calendar'
import {europeanLeagueCups,europeanLeagueCup} from './europeanLeagueCups'
import {europeanShields,europeanShield} from './europeanShields'
import {cyprusLowerCup} from './cyprusLowerCup'
import {vietnamCup,vietnamSupercup} from './vietnamCups'
import {fijiChampionSeries} from './fijiShield'
import {venezuelaShield} from './venezuelaShield'
import {worldShield} from './worldShields'
import {malaysiaCup,malaysiaShield} from './malaysiaCup'
import {chinaCup} from './chinaCup'
import {westAsiaEntries,westAsiaCup} from './westAsia160'
import {southeastCup,southeastEntries} from './southeast160'
import {italianSerieCCup} from './italianSerieCCup'
import {welshSecondTier,welshEntries} from './welshSecondTier'
import {singaporeCup} from './singapore160'
import {africa160} from './africa160'
import {brazilCup} from './brazilCup'
import {emiratesCup} from './emiratesCup'
import {federationCup} from './spanishFederation160'
import {amateurFinals} from './amateurFinals160'
import {qatarCup,qatarTopFour} from './qatarCup'
import {nationalLeagueCup} from './nationalLeagueCup'
import {faTrophy} from './faTrophy'
import {roundRobin,standings} from './formats'
import {shuffle} from './match'
import {startCupHistory} from './europeanCupHistory'
import {cupDefinition} from './cups'
import {registryCompetitions,registryOpening,type RegistryField} from './registryRules'
import type {Edition,Pack,Pairing,Ranking} from './types'

type Editions=Map<string,Edition>
const ranked=(e?:Edition)=>e?.complete?e.table?.map(r=>r.club)??[]:[]
const members=(e?:Edition)=>Object.keys(e?.clubs??{})
const defer=(e:Edition,why:string)=>{e.deferred=true;warning(e,why);return e}
const valid=(cal:Calendar,ids:string[],size=ids.length)=>ids.length===size&&new Set(ids).size===size&&ids.every(id=>!!cal.clubs[id]&&!cal.clubs[id].placeholder)
const keyed=(cal:Calendar,e:Edition,ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
const pairs=(ids:string[]):Pairing[]=>Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
function round(cal:Calendar,e:Edition,ids:string[],stage:string,date:string,neutral=false,direct=false){
  return cal.round(e,stage,pairs(keyed(cal,e,ids,stage)),date,1,neutral,direct)
}
function recordRound(cal:Calendar,e:Edition,stage:string,field:Pairing[],dates:string[],exact:boolean,neutral=false,direct=false):string[]|undefined{
  const games=field.map((pair,i)=>cal.game(e,{...pair,stage,tie:stage+'.'+(i+1),leg:1,date:dates[i],neutral,deciding:true,directKicks:direct,publishedPairing:true,...(exact?{publishedDate:true as const}:{})},undefined,exact))
  if(games.every(f=>f.winner))return games.map(f=>f.winner!)
}
function finish(e:Edition,winner?:string){if(winner){e.champion=winner;e.complete=true}return e}
function fieldInput(cal:Calendar,e:Edition):RegistryField|undefined{
  const value=cal.regulation(e.competition,e.season)?.registryField
  if(!value?.source?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(value.knownBy)||value.knownBy>cal.input.start)return undefined
  const known=new Date(value.knownBy+'T00:00:00Z')
  if(!Number.isFinite(+known)||known.toISOString().slice(0,10)!==value.knownBy)return undefined
  if(!valid(cal,value.groups.flat()))return undefined
  return value
}
export function finalOpponent(cup:Edition|undefined){
  if(!cup?.complete||!cup.champion)return
  const final=cup.fixtures.filter(f=>f.stage==='final'&&f.score).at(-1)
  if(!final)return
  return final.home===cup.champion?final.away:final.away===cup.champion?final.home:undefined
}
export function supercupField(league:string[],cup:string|undefined,double:'runner-up'|'cup-finalist'|'defer',finalist?:string){
  if(!league[0]||!cup)return []
  if(league[0]!==cup)return [league[0],cup]
  const other=double==='runner-up'?league[1]:double==='cup-finalist'?finalist:undefined
  return other&&other!==cup?[cup,other]:[]
}

function supercup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions){
  const opening=registryOpening(e.competition,cal.input.start,e.season)
  if(opening?.matches?.length===1){
    const match=opening.matches[0]
    if(!match.date||!valid(cal,[match.home,match.away],2))return defer(e,'Published supercup identities missing from the stable club registry.')
    const result=recordRound(cal,e,'final',[{home:match.home,away:match.away}],[match.date],true,false,true)
    return finish(e,result?.[0])
  }
  // Do not replay an elapsed opening event using a later-known score.
  const first=Number(cal.input.start.slice(0,4))
  if(year<first||year===first&&(e.season.length===4||cal.input.start==='2026-07-01'))return defer(e,'Opening edition has no cutoff-safe complete pairing; no historical trophy generated.')
  const host=e.competition.split('.')[0], league=ranked(prior.get(host+'.1')), cup=prior.get(host+'.Cup')
  const italy=host==='ITA', ireland=host==='IRL', france=host==='FRA'
  const ids=supercupField(league,cup?.complete?cup.champion:undefined,italy?'cup-finalist':france?'defer':'runner-up',finalOpponent(cup))
  if(!valid(cal,ids,2))return defer(e,'Requires settled previous league and national cup; unresolved double-winner replacement is not inferred.')
  warning(e,italy?'2026/27 single-match rule continued only as a future projection; no October announcement imported into the opening snapshot.':
    'Future match day projected; prior league/cup outcomes determine entrants. Exceptional federation decisions require a dated ruling.')
  const date=ireland?year+'-01-31':italy?year+'-12-22':france?year+'-08-16':year+'-08-02'
  const home=france?keyed(cal,e,ids,'host'):ids
  return finish(e,cal.round(e,'final',[{home:home[0],away:home[1]}],date,1,false,!italy)?.[0])
}

function northernIreland(cal:Calendar,e:Edition,year:number,current:Editions,entries:Set<string>){
  const opening=registryOpening(e.competition,cal.input.start,e.season)
  let field:string[]|undefined
  if(opening?.matches){
    const ms=opening.matches
    if(!valid(cal,ms.flatMap(m=>[m.home,m.away]),4))return defer(e,'Published semifinal identities unavailable.')
    warning(e,'December 2025 published semifinals. Earlier rounds not reconstructed.')
    field=recordRound(cal,e,'SF',ms.map(({home,away})=>({home,away})),ms.map(m=>m.date!),true)
  }else{
    if(year<2026)return defer(e,'Opening BetMcLean Cup history unavailable.')
    const ids=[...members(current.get('NIR.1')),...members(current.get('NIR.2'))]
    const openingByes=['26f646b9131a1685fbc4','842b1526b3cf1e9cbd6c','b92ee2db6c7005c02c18','e113a3040f8a13d5592a']
    const byes=year===2026&&cal.input.start==='2026-07-01'?openingByes:ids.filter(id=>entries.has(id))
    if(!valid(cal,ids,28)||!valid(cal,byes,4)||byes.some(id=>!ids.includes(id)))return defer(e,'2026/27 format requires 28 distinct clubs and four declared European byes.')
    for(const id of ids)cal.add(e,id)
    warning(e,'28-club 2026/27 format; four European byes. Later draws and dates projected.')
    field=round(cal,e,ids.filter(id=>!byes.includes(id)),'R1',year+'-10-06')
    if(!field)return e
    field=round(cal,e,[...field,...byes],'R16',year+'-11-03')
    if(!field)return e
    field=round(cal,e,field,'QF',year+'-12-15')
    if(!field)return e
    field=round(cal,e,field,'SF',(year+1)+'-01-26')
  }
  if(!field)return e
  return finish(e,round(cal,e,field,'final',(year+1)+'-03-15',true)?.[0])
}

function portugal(cal:Calendar,e:Edition,year:number){
  const opening=registryOpening(e.competition,cal.input.start,e.season)
  if(!opening?.matches){
    // Expansion to all pro clubs is announced for 2027/28. Do not roll the
    // eight-team format forward as if the new regulations were available.
    return defer(e,'Season-specific Liga Portugal field/format beyond the sourced edition is not yet available.')
  }
  const ms=opening.matches
  if(!valid(cal,ms.flatMap(m=>[m.home,m.away]),year===2025?4:8))return defer(e,'Published league cup entrants missing.')
  for(const id of ms.flatMap(m=>[m.home,m.away]))cal.add(e,id)
  let field:string[]|undefined
  if(year===2025){
    warning(e,'Published Final Four semifinals; earlier rounds not reconstructed.')
    field=recordRound(cal,e,'SF',ms.map(({home,away})=>({home,away})),ms.map(m=>m.date!),true,true,true)
  }else{
    warning(e,'Published quarterfinal matchups; individual match days and later pairings projected.')
    field=recordRound(cal,e,'QF',ms.map(({home,away})=>({home,away})),ms.map((_,i)=>year+'-10-'+(27+i%3)),false,false,true)
    if(!field)return e
    // QF path is Porto/Benfica and Sporting/Braga. Do not use December
    // real-world semifinal results; only the two winners of each path.
    field=cal.round(e,'SF',[{home:field[0],away:field[2]},{home:field[1],away:field[3]}],(year+1)+'-01-05',1,true,true)
  }
  if(!field)return e
  return finish(e,round(cal,e,field,'final',(year+1)+(year===2025?'-01-10':'-01-09'),true,true)?.[0])
}
const finRanking:Ranking={order:['headPoints','headGd','headGoals','gd','gf']}
function finland(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions){
  const opening=registryOpening(e.competition,cal.input.start,e.season)
  if(!opening&&year<=2026)return defer(e,'2026 Liigacup already elapsed at the July cutoff. No historical score generated.')
  const old=registryOpening(e.competition,'2026-01-01')?.groups??[]
  const field=members(current.get('FIN.1'))
  const declared=fieldInput(cal,e)?.groups
  let groups=opening?.groups??declared??old
  if(cal.input.options.registryPolicy==='registry-v2'&&!opening&&!declared&&old.length===2){
    // Retain the published regional pools for known clubs. Entrants that
    // have no drawn region occupy the vacancies in a provisional seeded draw.
    const newcomers=keyed(cal,e,field.filter(id=>!old.flat().includes(id)),'promoted')
    groups=old.map(pool=>{
      const retained=pool.filter(id=>field.includes(id))
      return [...retained,...newcomers.splice(0,6-retained.length)]
    })
    if(groups.flat().some(id=>!old.flat().includes(id)))
      warning(e,'Newly eligible clubs assigned to vacant group places by a provisional draw.')
  }
  if(groups.length!==2||groups.some(g=>g.length!==6)||!valid(cal,groups.flat(),12)||groups.flat().some(id=>!field.includes(id)))
    return defer(e,'Requires two six-club groups drawn from the current twelve-club Finnish top flight.')
  e.splits=groups;e.phaseTables={}
  for(const id of groups.flat())cal.add(e,id)
  const tables=groups.map((g,i)=>{
    const stage='group-'+(i+1)
    let games
    if(opening?.matches){
      games=opening.matches.filter(m=>m.stage===stage).map(m=>cal.game(e,{home:m.home,away:m.away,date:m.date!,stage,publishedPairing:true,publishedDate:true},undefined,true))
    }else{
      const previous=ranked(prior.get('FIN.1'))
      if(!previous.length){warning(e,'Previous ranks missing; home allocation projected.')}
      // Cyclic tournament orientation (3/2 home matches) with the top three
      // in each group occupying the 3-home slots.
      const order=g.slice().sort((a,b)=>(previous.indexOf(a)<0?999:previous.indexOf(a))-(previous.indexOf(b)<0?999:previous.indexOf(b))||a.localeCompare(b))
      const high=new Set(order.slice(0,3))
      const host=(a:string,b:string)=>{const tier=high.has(a)?order.slice(0,3):order.slice(3)
        if(high.has(a)===high.has(b))return (tier.indexOf(b)-tier.indexOf(a)+3)%3===1?a:b
        const hi=high.has(a)?a:b,lo=hi===a?b:a
        return order.indexOf(hi)===(order.indexOf(lo)-3)?lo:hi}
      games=roundRobin(g,1).flatMap((r,j)=>r.map(({home,away})=>{const h=host(home,away);return cal.game(e,{home:h,away:h===home?away:home,date:day(year+'-01-16',j*7),stage,round:j+1})}))
    }
    const rows=standings(g,games,{},finRanking,cal.input.seed,editionKey(e)+stage)
    e.phaseTables![stage]=rows
    return rows
  })
  e.table=tables.flat()
  if(opening)warning(e,'Preliminary dates published 16 December 2025; no later amendments or results imported.')
  else warning(e,'Projected geographical groups and calendar; ranking continued from the 2026 regulations.')
  if(e.fixtures.some(f=>!f.score))return e
  const semis=cal.round(e,'SF',[{home:tables[0][0].club,away:tables[1][1].club},{home:tables[1][0].club,away:tables[0][1].club}],year+'-03-07')
  if(!semis)return e
  return finish(e,round(cal,e,semis,'final',year+'-03-21')?.[0])
}

function trophy(cal:Calendar,e:Edition,year:number,current:Editions){
  const opening=registryOpening(e.competition,cal.input.start,e.season)
  const groups=opening?.groups??fieldInput(cal,e)?.groups
  const academyIDs=new Set(opening?.academies?.map(a=>a.id)??Object.keys(cal.input.options.reserveParents??{}).filter(id=>/\bU21\b/i.test(cal.clubs[id]?.name??'')))
  const senior=new Set([...members(current.get('ENG.3')),...members(current.get('ENG.4'))])
  if(!groups||groups.length!==16||groups.some(g=>g.length!==4||g.filter(id=>academyIDs.has(id)).length!==1||g.filter(id=>senior.has(id)).length!==3)||!valid(cal,groups.flat(),64)||senior.size!==48)
    return defer(e,'Requires 48 current League One/Two clubs and 16 distinct invited academy IDs, in 16 declared regional groups. Earlier or future invitation fields unresolved.')
  for(const id of groups.flat())cal.add(e,id)
  e.splits=groups;e.phaseTables={}
  warning(e,'Regional groups from 25 June 2026 draw or explicit dated field. Match dates and unannounced senior home draws projected. Academy strength is a team-level estimate, not a real roster.')
  const rules:Ranking={order:['gd','gf','won','headPoints','headGd','headGoals'],shootoutBonus:true}
  const tables=groups.map((g,i)=>{
    const stage='group-'+(i+1)
    const [a,b,c]=g.filter(id=>!academyIDs.has(id)),u=g.find(id=>academyIDs.has(id))!
    const rounds=[[{home:a,away:b},{home:c,away:u}],[{home:b,away:c},{home:a,away:u}],[{home:c,away:a},{home:b,away:u}]]
    const games=rounds.flatMap((r,j)=>r.map(p=>cal.game(e,{...p,date:year+'-'+['09-22','10-06','11-10'][j],stage,round:j+1,deciding:true,directKicks:true,})))
    const rows=standings(g,games,{},rules,cal.input.seed,editionKey(e)+stage)
    e.phaseTables![stage]=rows
    return rows
  })
  e.table=tables.flat()
  if(e.fixtures.some(f=>!f.score))return e
  let united:string[]=[]
  for(let region=0;region<2;region++){
    const t=tables.slice(region*8,region*8+8)
    const runners=keyed(cal,e,t.map(x=>x[1].club),'runners'+region)
    // Deterministic constrained rotation: no group rematch in R32.
    const order=Array.from({length:8},(_,i)=>i).find(shift=>t.every((g,j)=>g[1].club!==runners[(j+shift)%8]))
    // If no cyclic rotation works, use recursive matching rather than
    // violate the no-rematch constraint.
    function assign(i:number,pool:string[]):string[]|undefined{
      if(i===8)return []
      for(const id of pool)if(id!==t[i][1].club){const rest=assign(i+1,pool.filter(x=>x!==id));if(rest)return [id,...rest]}
    }
    const away=order===undefined?assign(0,runners)!:t.map((_,j)=>runners[(j+order)%8])
    const wins=cal.round(e,'R32-'+region,t.map((g,j)=>({home:g[0].club,away:away[j]})),year+'-12-08',1,false,true)
    if(!wins)return e
    const last=round(cal,e,wins,'R16-'+region,(year+1)+'-01-12',false,true)
    if(!last)return e
    united.push(...last)
  }
  const q=round(cal,e,united,'QF',(year+1)+'-02-16',false,true);if(!q)return e
  const s=round(cal,e,q,'SF',(year+1)+'-03-09',false,true);if(!s)return e
  return finish(e,round(cal,e,s,'final',(year+1)+'-04-11',true)?.[0])
}

export function registryCup(cal:Calendar,p:Pack,year:number,current:Editions,prior:Editions,entries:Set<string>){
  const row=registryCompetitions[p.competition],label=row.calendar==='summer'?String(year):season(year)
  if(Object.hasOwn(europeanShields,p.competition))return europeanShield(cal,p,year,current,prior,entries)
  if(p.competition==='NIR.JuniorCup'){
    if(year===2026&&cal.input.start==='2026-07-01'){
      juniorArchive(cal,cal.open(p.competition,p.title,'2025-26',[]))
    }
    const e=cal.open(p.competition,p.title,label,[])
    return juniorCup(cal,e,year,current,fieldInput(cal,e))
  }
  if(Object.hasOwn(stateEntries,p.competition)){
    if(year===2026&&cal.input.start==='2026-07-01'){
      stateCup(cal,cal.open(p.competition,p.title,'2025-26',[]),2025)
    }
    return stateCup(cal,cal.open(p.competition,p.title,label,[]),year)
  }
  if(p.competition==='FIN.RegionsCup'||p.competition==='FIN.RootsCup'){
    const e=cal.open(p.competition,p.title,label,[])
    return finnishCup(cal,e,year,current,fieldInput(cal,e))
  }
  if(p.competition==='AUS.Cup'){
    const e=cal.open(p.competition,p.title,label,[])
    return australiaCup(cal,e,year,fieldInput(cal,e))
  }
  if(p.competition==='ENG.FAVase'){
    if(year===2026&&cal.input.start==='2026-07-01'){
      vaseArchive(cal,cal.open(p.competition,p.title,'2025-26',[]))
    }
    const e=cal.open(p.competition,p.title,label,[])
    return vaseCup(cal,e,year,current,fieldInput(cal,e))
  }
  if(p.competition==='NIR.IntermediateCup'||p.competition==='MLT.NationalCup'||p.competition==='HUN.AmateurCup'){
    const build=p.competition==='NIR.IntermediateCup'?intermediateCup:amateurFinals
    if(year===2026&&cal.input.start==='2026-07-01'){
      const archive=cal.open(p.competition,p.title,'2025-26',[])
      build(cal,archive,2025,current)
    }
    const e=cal.open(p.competition,p.title,label,[])
    return build(cal,e,year,current,fieldInput(cal,e))
  }
  const e=cal.open(p.competition,p.title,label,[])
  if(p.competition==='EST.SmallCup')return estoniaSmallCup(cal,e,year,current,fieldInput(cal,e))
  if(p.competition==='ESP.FederacionCup')return federationCup(cal,e,year,fieldInput(cal,e))
  if(p.competition==='QAT.QatarCup')return qatarTopFour(cal,e,year,current)
  if(['BRA.Supercup','MEX.Supercup','KOR.Supercup','CHN.Supercup'].includes(p.competition))return worldShield(cal,e,year,prior)
  if(Object.hasOwn(europeanLeagueCups,p.competition))return europeanLeagueCup(cal,e,year,current,prior,fieldInput(cal,e))
  if(p.competition==='CYP.LowerCup')return cyprusLowerCup(cal,e,year,current,fieldInput(cal,e))
  if(p.competition==='VIE.Cup')return vietnamCup(cal,e,year,current,fieldInput(cal,e))
  if(p.competition==='VIE.Supercup')return vietnamSupercup(cal,e,year,current,prior)
  if(p.competition==='FIJ.Supercup')return fijiChampionSeries(cal,e,year,current)
  if(p.competition==='VEN.SuperCup')return venezuelaShield(cal,e,year,current,prior)
  if(p.competition==='MAS.Supercup')return malaysiaShield(cal,e,year,current)
  if(p.competition==='MAS.Cup')return malaysiaCup(cal,e,year,current,fieldInput(cal,e))
  if(p.competition==='CHN.Cup')return chinaCup(cal,e,year,current,fieldInput(cal,e))
  if(Object.hasOwn(westAsiaEntries,p.competition))return westAsiaCup(cal,e,year,current,prior,fieldInput(cal,e))
  if(Object.hasOwn(southeastEntries,p.competition))return southeastCup(cal,e,year,current,prior,fieldInput(cal,e))
  if(Object.hasOwn(welshEntries,p.competition))return welshSecondTier(cal,e,year,current,prior,fieldInput(cal,e))
  if(p.competition==='SGP.Supercup')return singaporeCup(cal,e,year,current,prior)
  if(p.competition==='TUN.Supercup')return africa160(cal,e,year,current,prior,fieldInput(cal,e))
  if(p.competition==='BRA.Cup')return brazilCup(cal,e,year,current,prior,fieldInput(cal,e))
  if(p.competition==='UAE.Cup')return emiratesCup(cal,e,year,current,prior)
  if(p.competition==='QAT.Cup')return qatarCup(cal,e,year,current,prior)
  if(p.competition==='ITA.SerieCCup')return italianSerieCCup(cal,e,year,current,prior,fieldInput(cal,e))
  if(p.competition==='ENG.NationalLeagueCup')return nationalLeagueCup(cal,e,year,current)
  if(p.competition==='ENG.FATrophy')return faTrophy(cal,e,year,current)
  if(p.competition==='NIR.LeagueCup')return northernIreland(cal,e,year,current,entries)
  if(p.competition==='POR.LeagueCup')return portugal(cal,e,year)
  if(p.competition==='FIN.LeagueCup')return finland(cal,e,year,current,prior)
  if(p.competition==='ENG.EFLTrophy')return trophy(cal,e,year,current)
  // Only newly built July packs record the May council decision. Older
  // snapshots lack this marker and retain their original admission policy.
  if(p.competition==='ITA.Supercup'&&year===2026&&cal.input.start==='2026-07-01'&&p.rules?.singleFinal2026===true){
    const home='bfbd1dde8e9b89dbe4e9',away='83ec789fa7d1fea23a3b'
    if(!valid(cal,[home,away],2))return defer(e,'Missing Italian double winner or Coppa Italia finalist.')
    warning(e,'Inter and Lazio qualified for a single final. December window and neutral venue projected. Previous two-team extra-time rules applied.')
    const match=cal.game(e,{home,away,stage:'final',date:'2026-12-20',tie:'final.1',leg:1,neutral:true,deciding:true,publishedPairing:true})
    return finish(e,match.winner)
  }
  return supercup(cal,e,year,current,prior)
}

// The 2026 transition already has a published R16 at the January cutoff.
// This is a native championship edition, not a UEFA qualification decider.
export function registryNorwayOpening(cal:Calendar,p:Pack,year:number):Edition|undefined{
  const opening=registryOpening('NOR.Cup',cal.input.start,season(year))
  if(cal.input.options.registryPolicy===undefined||!opening?.matches||p.opening||p.ties?.length||p.results.length)return
  const ms=opening.matches
  if(!valid(cal,ms.flatMap(m=>[m.home,m.away]),16))return
  const e=cal.open(p.competition,p.title,season(year),ms.flatMap(m=>[m.home,m.away]))
  warning(e,'NFF September 2025 R16 draw; match days within the 7–8 March window and later knockout draws projected. Earlier rounds not reconstructed.')
  let field=recordRound(cal,e,'R16',ms.map(({home,away})=>({home,away})),ms.map(()=>year+1+'-03-07'),false)
  if(!field)return e
  for(const [stage,date] of [['QF','03-18'],['SF','04-22'],['final','05-09']]){
    field=round(cal,e,field,stage,(year+1)+'-'+date,stage==='final')
    if(!field)return e
  }
  return finish(e,field[0])
}

// Explicit national-cup entrant packets: do not backfill a district/county
// outcome with a club selected on strength. Only complete declared fields.
export function registryNationalCup(cal:Calendar,p:Pack,year:number,current:Editions=new Map()):Edition|undefined{
  if(p.competition==='GER.Cup'&&cal.input.start==='2026-07-01'&&year===2026&&p.rules?.dfbJuneDraw===true){
    return dfbCup(cal,cal.open(p.competition,p.title,season(year),[]),current)
  }
  if(cal.input.options.registryPolicy===undefined||!['GER.Cup','CRO.Cup'].includes(p.competition))return
  if(p.season===season(year)&&(p.results.length||p.opening||p.ties?.length))return
  if(p.competition==='GER.Cup'){
    const rule=cupDefinition(p.competition,cal.input.start)
    const historical=rule&&startCupHistory(cal,p,year,rule)
    if(historical)return historical
  }
  const raw=cal.regulation(p.competition,season(year))?.registryField
  if(!raw)return
  const e=cal.open(p.competition,p.title,season(year),[])
  const packet=fieldInput(cal,e), german=p.competition==='GER.Cup'
  if(!packet||packet.groups.length!==2||packet.groups[0].length!==(german?32:16)||packet.groups[1].length!==32||packet.groups.flat().some(id=>cal.clubs[id].association!==p.competition.split('.')[0]||cal.input.options.reserveParents?.[id]))
    return defer(e,'Incomplete official entrant packet: requires both pots/seeds and district or county qualifiers.')
  if(year===2025||cal.input.start>year+'-08-01')return defer(e,'No synthetic draw for a partly elapsed historical edition.')
  const [seeds,qualifiers]=packet.groups
  for(const id of [...seeds,...qualifiers])cal.add(e,id)
  warning(e,'Dated official entrant packet; future round pairings and dates projected.')
  let field:string[]|undefined
  if(german){
    const a=keyed(cal,e,seeds,'professional-pot'),b=keyed(cal,e,qualifiers,'second-pot')
    field=cal.round(e,'R64',a.map((id,i)=>({home:b[i],away:id})),year+'-08-21')
  }else{
    const wins=round(cal,e,qualifiers,'preliminary',year+'-08-20');if(!wins)return e
    field=cal.round(e,'R32',keyed(cal,e,seeds,'seeds').map((id,i)=>({home:wins[i],away:id})),year+'-09-15')
    if(!field)return e
  }
  if(!field)return e
  const rounds=german?['R32','R16','QF','SF','final']:['R16','QF','SF','final']
  for(const stage of rounds){
    const date=stage==='R32'?year+'-10-27':stage==='R16'?year+'-12-01':stage==='QF'?(year+1)+'-02-03':stage==='SF'?(year+1)+'-04-14':(year+1)+'-05-22'
    field=round(cal,e,field,stage,date,stage==='final')
    if(!field)return e
  }
  return finish(e,field[0])
}
