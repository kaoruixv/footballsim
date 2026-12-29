import {egyptLeagueCup,egyptLeagueCupCode} from './egyptLeagueCup'
import {algeriaCup,algeriaCupCode} from './algeriaCup'
import {ghanaCup,ghanaCupCode} from './ghanaCup'
import {cafOpeningShield,cafOpeningShieldEntries,cafOpeningShieldCup} from './cafOpeningShields'
import {egyptCupCode,egyptCup} from './egyptCup'
import {cafShield,cafShieldEntries,cafShieldCup} from './cafSuperCups'
import {russianCup,russianCupCode,russianProfessionalRegions} from './russianCup'
import {seniorEntrant} from './reserveRules'
import {federationPolicy} from './federations'
import { type Calendar, season, editionKey, warning } from './calendar'
import { roundRobin, standings, unique } from './formats'
import { shuffle } from './match'
import type { CupRule, Edition, Pack, Row, Start } from './types'

type Template = { title:string; sources:string[]; names:string[]; date:string }
export const russianShield='RUS.Supercup'
const shields:Record<string,Template>={
  [russianShield]:{
    title:'Russian Super Cup',sources:['RUS.1','RUS.Cup'],
    names:['Zenit St. Petersburg','FC Spartak Moskva'],date:'07-18'
  },
  'ENG.Shield':{ title:'FA Community Shield',sources:['ENG.1','ENG.FA'],names:['Arsenal','Manchester City'],date:'08-16' },
  'GER.Supercup':{ title:'Franz Beckenbauer Supercup',sources:['GER.1','GER.Cup'],names:['Bayern München','Borussia Dortmund'],date:'08-22' },
  'ESP.Supercup':{ title:'Supercopa de España',sources:['ESP.1','ESP.Cup'],names:['FC Barcelona','Real Madrid','Real Sociedad','Atlético Madrid'],date:'01-06' }
}
const scottish='SCO.LeagueCup'
// 1.5.0-only catalogue entry; not part of the legacy cup inventory.
export const cafSupercup='RSA.MTN8'
export const cafLeagueCup='RSA.LeagueCup'
export function cafCupEntries(start:Start) {
  return [...cafShieldEntries(start),...cafOpeningShieldEntries(start),...[[cafLeagueCup,'Carling Knockout'],[cafSupercup,'MTN8'],...(start==='2026-01-01'?[[egyptCupCode,'Egypt Cup'],[ghanaCupCode,'MTN FA Cup'],[algeriaCupCode,'Coupe d’Algérie'],[egyptLeagueCupCode,'Egypt Capital Cup']]:[])].map(([competition,title])=>({competition,title,season:season(start==='2026-01-01'?2025:2026),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))]
}
// May 23, 2026 final table: the top eight are the seeds for the
// 2026/27 League Cup, not the cup's actual draw (unpublished on 1 July).
const rsaSeeds=['Orlando Pirates','Mamelodi Sundowns','Kaizer Chiefs','AmaZulu','Sekhukhune United','Golden Arrows','Polokwane City','Durban City']
function carlingCup(cal:Calendar,p:Pack,year:number,current:Map<string,Edition>,previous:Map<string,Edition>) {
  const e=cal.open(p.competition,p.title,season(year),[])
  const field=Object.keys(current.get('RSA.1')?.clubs??{})
  const prior=previous.get('RSA.1')
  const seeds=year===2026&&cal.input.start==='2026-07-01' ? rsaSeeds.map(name=>field.find(id=>cal.clubs[id].name===name)) :
    prior?.complete&&!prior.deferred?prior.table?.slice(0,8).map(r=>r.club):undefined
  if(year===2025&&field.length===16){
    // Complete pre-anchor 2025 Carling Knockout archive.
    // https://globalsportsarchive.com/en/soccer/competition/carling-black-label-knockout-2025/77573
    type Archive=[string,string,string,string,number,number,[number,number]?,[number,number]?]
    const games:Archive[]=[
      ['R16','10-03','Durban City','Polokwane City',4,1,[1,1]],
      ['R16','10-04','Orbit College FC','TS Galaxy',0,1,[0,0]],
      ['R16','10-04','Orlando Pirates','Siwelele FC',1,0],
      ['R16','10-04','Golden Arrows','Sekhukhune United',3,1],
      ['R16','10-04','Mamelodi Sundowns','Marumo Gallants',0,0,[0,0],[6,7]],
      ['R16','10-05','Richards Bay FC','Chippa United',4,1],
      ['R16','10-05','Stellenbosch FC','Kaizer Chiefs',0,0,[0,0],[5,4]],
      ['R16','10-05','AmaZulu','Magesi FC',2,3],
      ['QF','10-25','Richards Bay FC','Durban City',3,1,[1,1]],
      ['QF','10-26','Golden Arrows','TS Galaxy',2,1,[1,1]],
      ['QF','10-28','Orlando Pirates','Magesi FC',2,1],
      ['QF','10-29','Marumo Gallants','Stellenbosch FC',4,0],
      ['SF','11-08','Richards Bay FC','Orlando Pirates',0,1],
      ['SF','11-09','Golden Arrows','Marumo Gallants',2,2,[2,2],[2,4]],
      ['final','12-06','Orlando Pirates','Marumo Gallants',1,0,[0,0]]
    ]
    const id=(name:string)=>field.find(c=>cal.clubs[c].name===name)
    if(games.every(([, ,h,a])=>id(h)&&id(a))){
      for(const [i,[stage,date,h,a,hg,ag,regulation,kicks]] of games.entries()){
        const home=id(h)!,away=id(a)!,margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
        cal.game(e,{home,away,date:'2025-'+date,stage,tie:stage+'.'+i,leg:1,deciding:true,neutral:stage==='final',
          source:'historical',score:{hg,ag,...(regulation?{regulation}:{}),...(kicks?{kicks}:{})},winner:margin>0?home:away},undefined,true)
      }
      e.champion=e.fixtures.at(-1)?.winner;e.complete=!!e.champion
      return e
    }
  }
  if(year===2025||field.length!==16||seeds?.length!==8||seeds.some(id=>!id||!field.includes(id))) {
    e.deferred=true
    warning(e,'Complete opening league and eight verified prior seeds required; no draw or title inferred.')
    return e
  }
  const key=editionKey(e), high=shuffle(seeds as string[],cal.input.seed,key+'/seeded'), low=shuffle(field.filter(id=>!seeds.includes(id)),cal.input.seed,key+'/unseeded')
  const pairs=high.map((id,i)=>shuffle([id,low[i]],cal.input.seed,key+'/home/'+i)).map(([home,away])=>({home,away}))
  warning(e,'Projected dates and seeded first-round draw; all rounds single-leg. League Cup does not provide a CAF qualification berth.')
  let winners=cal.round(e,'R16',pairs,year+'-10-04')
  for(const [stage,date] of [['QF','10-25'],['SF','11-08'],['final','12-06']] as const){
    if(!winners)return e
    const draw=shuffle(winners,cal.input.seed,key+'/'+stage)
    winners=cal.round(e,stage,draw.flatMap((home,i)=>i%2===0?[{home,away:draw[i+1]}]:[]),year+'-'+date,1,stage==='final')
  }
  e.champion=winners?.[0];e.complete=!!e.champion
  return e
}

// 2025 results: https://globalsportsarchive.com/en/soccer/competition/mtn-8-2025/76959
// Regulations: https://images.supersport.com/content/MTN8-Rules-2023-2024_Season.pdf
// 2025 continued away-goal rule confirmed before the January anchor.
function mtn8(cal:Calendar,p:Pack,year:number,current:Editions,previous:Editions){
  const e=cal.open(p.competition,p.title,season(year),[])
  const field=Object.keys(current.get('RSA.1')?.clubs??{})
  const id=(name:string)=>field.find(c=>cal.clubs[c].name===name)!
  if(year===2025){
    // Eight known participants; nine recorded games, no invented scores.
    const names=['Orlando Pirates','Polokwane City','Sekhukhune United','TS Galaxy','Stellenbosch FC','AmaZulu','Mamelodi Sundowns','Richards Bay FC']
    if(names.some(n=>!id(n))){e.deferred=true;warning(e,'Opening MTN8 participants unavailable.');return e}
    type Hist=[string,number,number,string,string,number,number,number[]?,number[]?]
    const games:Hist[]=[
      ['QF',1,1,names[0],names[1],2,0],['QF',2,1,names[2],names[3],3,2],
      ['QF',3,1,names[4],names[5],3,2,[2,2]],['QF',4,1,names[6],names[7],4,0],
      ['SF',1,1,names[0],names[6],1,1],['SF',2,1,names[4],names[2],2,0],
      ['SF',1,2,names[6],names[0],1,1,undefined,[1,4]],['SF',2,2,names[2],names[4],1,1],
      ['final',1,1,names[0],names[4],3,0,[0,0]]
    ]
    const dates=['08-02','08-02','08-03','08-03','08-16','08-16','08-23','08-23','09-13']
    games.forEach(([stage,num,leg,home,away,hg,ag,reg,kicks],i)=>{
      const tie=stage+'.'+num,first=leg===2?e.fixtures.find(f=>f.tie===tie&&f.leg===1):undefined
      const deciding=stage!=='SF'||leg===2
      const margin=hg-ag+(first?.score?first.score.ag-first.score.hg:0)|| (first?.score?first.score.ag-ag:0)|| (kicks?kicks[0]-kicks[1]:0)
      cal.game(e,{home:id(home),away:id(away),date:'2025-'+dates[i],stage,tie,leg,firstLeg:first?.id,deciding,
        ...(leg===2?{directKicks:true,awayGoalsRule:true}:{}),neutral:stage==='final',source:'historical',
        score:{hg,ag,...(reg?{regulation:reg as [number,number]}:{}),...(kicks?{kicks:kicks as [number,number]}:{})},
        winner:deciding?(margin>0?id(home):id(away)):undefined},first,true)
    })
    e.champion=e.fixtures.at(-1)?.winner;e.complete=!!e.champion
    return e
  }
  const prior=previous.get('RSA.1')
  const seeds=year===2026&&cal.input.start==='2026-07-01'?rsaSeeds.map(id):prior?.complete&&!prior.deferred?prior.table?.slice(0,8).map(r=>r.club):undefined
  if(seeds?.length!==8||seeds.some(c=>!c||!field.includes(c))){
    e.deferred=true;warning(e,'Eight previous league finishers required; no substitute entrants inferred.');return e
  }
  const qf=cal.round(e,'QF',seeds.slice(0,4).map((home,i)=>({home,away:seeds[7-i]})),year+'-08-08')
  warning(e,'Projected calendar and semifinal draw. Semifinals use away goals, then penalty kicks without extra time. No CAF berth.')
  if(!qf)return e
  const draw=shuffle(qf,cal.input.seed,editionKey(e)+'/SF')
  const sf=cal.round(e,'SF',[{home:draw[0],away:draw[1]},{home:draw[2],away:draw[3]}],year+'-08-29',2,false,true,year+'-09-05',true)
  if(!sf)return e
  e.champion=cal.tie(e,'final',sf[0],sf[1],year+'-09-19',1,true)?.winner
  e.complete=!!e.champion
  return e
}

export function specialEntries(start:Start,expanded=false) {
  return [...Object.entries(shields).filter(([id])=>expanded||id!==russianShield).map(([competition,t])=>({competition,title:t.title})),
    {competition:scottish,title:'Premier Sports Cup'}, {competition:russianCupCode,title:'Russian Cup'}].map(t=>({...t,season:season(start==='2026-01-01'?2025:2026),
      status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))
}
export function specialRule(code:string,start?:Start):CupRule|undefined {
  if(code===egyptLeagueCupCode&&start!=='2026-07-01')return {generated:true,from:['EGY.1'],calendar:'winter',special:true,rounds:[]}
  if(code===algeriaCupCode&&start!=='2026-07-01')return {generated:true,from:['ALG.1','ALG.2.ce','ALG.2.cw','ALG.3.ce','ALG.3.cw','ALG.3.e','ALG.3.se','ALG.3.sw-a','ALG.3.sw-b','ALG.3.w'],calendar:'winter',special:true,rounds:[]}
  if(code===ghanaCupCode&&start!=='2026-07-01')return {generated:true,from:['GHA.1','GHA.2.1a','GHA.2.1b','GHA.2.2','GHA.2.3'],calendar:'winter',special:true,rounds:[]}
  if(code===egyptCupCode&&start!=='2026-07-01')return {generated:true,from:['EGY.1','EGY.2','EGY.3.1b','EGY.3.2a','EGY.3.2b','EGY.3.3a'],calendar:'winter',special:true,rounds:[]}
  if(cafOpeningShield(code,start))return {generated:true,from:[code.split('.')[0]+'.1'],calendar:'winter',special:true,rounds:[]}
  if(cafShield(code))return {generated:true,from:[code.split('.')[0]+'.1'],calendar:'winter',special:true,rounds:[]}
  if(code===cafLeagueCup||code===cafSupercup)return {generated:true,from:['RSA.1'],calendar:'winter',special:true,rounds:[]}
  if(code===russianCupCode)return {generated:true,from:['RUS.1','RUS.2',...russianProfessionalRegions],calendar:'winter',special:true,rounds:[]}
  const from=shields[code]?.sources ?? (code===scottish?['SCO.1','SCO.2','SCO.3','SCO.4','SCO.5.highland',
    ...(start==='2026-01-01'?['SCO.5.lowland']:['SCO.5.lowland-east','SCO.5.lowland-west'])]:undefined)
  if (from) return {generated:true,from,calendar:'winter',special:true,rounds:[]}
}

type Editions=Map<string,Edition>
const table=(e?:Edition)=>e?.table?.map(r=>r.club)??[]
function named(cal:Calendar,ids:string[],names:string[]) {
  return names.flatMap(name=>ids.find(id=>cal.clubs[id].name.includes(name))??[])
}
export function spanishSeeds(cal:Calendar,year:number,current:Editions,previous:Editions) {
  const league=table(previous.get('ESP.1')), cup=previous.get('ESP.Cup')
  if (year===2026 && cal.input.start==='2026-07-01')
    return named(cal,table(current.get('ESP.1')),shields['ESP.Supercup'].names)
  const final=cup?.fixtures.find(f=>f.stage==='final')
  const finalists=final && cup?.champion ? [cup.champion,final.home===cup.champion?final.away:final.home] : []
  return [...league.filter(id=>!finalists.includes(id)).slice(0,4-finalists.length),...finalists]
}

export function specialCup(cal:Calendar,p:Pack,year:number,current:Editions,previous:Editions,entries:Set<string>) {
  const code=p.competition
  if(code===egyptLeagueCupCode)return egyptLeagueCup(cal,p,year)
  if(code===algeriaCupCode)return algeriaCup(cal,p,year)
  if(code===ghanaCupCode)return ghanaCup(cal,p,year)
  if(code===egyptCupCode)return egyptCup(cal,p,year)
  if(code===russianCupCode)return russianCup(cal,p,year,current,previous)
  if(cafOpeningShield(code,cal.input.start))return cafOpeningShieldCup(cal,p,year)
  if(cafShield(code))return cafShieldCup(cal,p,year,previous)
  if(code===cafSupercup)return mtn8(cal,p,year,current,previous)
  if(code===cafLeagueCup)return carlingCup(cal,p,year,current,previous)
  const e=cal.open(code,p.title,season(year),[])
  if(p.opening&&p.scheduled&&p.season===e.season){
    const spain=code==='ESP.Supercup'
    const winners=cal.round(e,spain?'SF':'final',p.scheduled,p.scheduled[0].date,1,code!=='GER.Supercup',!spain)
    if(!winners)return e
    e.champion=spain?cal.tie(e,'final',winners[0],winners[1],'2026-01-11',1,true)?.winner:winners[0]
    e.complete=!!e.champion
    return e
  }
  if(year===2025&&code===russianShield){
    warning(e,'The 2025 Super Cup was decided before this start. Use the simulated league and Russian Cup for the next field.')
    e.deferred=true
    return e
  }
  if (year===2025) {
    e.deferred=true
    warning(e,'Opening cup not reconstructed. Simulation begins next season.')
    return e
  }
  const july=year===2026 && cal.input.start==='2026-07-01'
  if (code===scottish) return leagueCup(cal,e,year,current,previous,entries,july)
  const t=shields[code], [league,cup]=t.sources
  const spain=code==='ESP.Supercup', germany=code==='GER.Supercup'
  const prior=table(previous.get(league)), winner=previous.get(cup)?.champion
  const ids=spain ? spanishSeeds(cal,year,current,previous) :
    july?named(cal,table(current.get(league)),t.names):[prior[0],winner && winner!==prior[0]?winner:prior[1]]
  if(code===russianShield&&!july&&(!winner||!previous.get(league)?.complete)){
    e.deferred=true
    warning(e,'Awaiting the league champion and cup winner for the Russian Super Cup.')
    return e
  }
  if (!july && !winner) warning(e,'Missing previous cup result. League places used provisionally.')
  if (ids.length!==t.names.length || ids.some(id=>!id)) {
    e.deferred=true
    warning(e,'Missing previous entrants. No trophy awarded.')
    return e
  }
  unique(ids)
  let final=ids
  if (spain) {
    const wins=cal.round(e,'SF',[{home:ids[0],away:ids[3]},{home:ids[1],away:ids[2]}],year+1+'-'+t.date,1,true)
    if (!wins) return e
    final=wins
  }
  const result=cal.tie(e,'final',final[germany?1:0],final[germany?0:1],spain?year+1+'-01-10':year+'-'+t.date,
    1,!germany,undefined,undefined,!spain)
  e.champion=result?.winner
  e.complete=!!result
  return e
}

const julyGroups=[
  "Aberdeen|Queen's Park|Queen of the South|Kelty Hearts|Brora",
  'Dundee United|Arbroath|Montrose|Spartans|Stirling Albion',
  'Saint Mirren|Dunfermline|Cove Rangers|East Kilbride|Dumbarton',
  'Dundee FC|Airdrieonians|Ross County|Clyde|Annan Athletic',
  'Livingston|Partick|Stenhousemuir|Forfar|Brechin City',
  'St Johnstone|Greenock|Inverness|East Fife|Linlithgow',
  'Falkirk|Ayr United|Alloa|Stranraer|Edinburgh City',
  'Kilmarnock|Raith|Peterhead|Hamilton|Elgin City'
]
function leagueCup(cal:Calendar,e:Edition,year:number,current:Editions,previous:Editions,entries:Set<string>,july:boolean) {
  const seed=cal.input.seed, key=editionKey(e)
  const sources=[...current.keys()].filter(c=>/^SCO\.[1-5]/.test(c)).sort()
  const spfl=sources.filter(c=>!c.startsWith('SCO.5')).flatMap(c=>table(current.get(c)))
  const pyramid=sources.filter(c=>c.startsWith('SCO.5')).flatMap(c=>table(previous.get(c)).length?
    table(previous.get(c)):table(current.get(c)).sort())
  // A sixth entrant must not change the five byes as the new table evolves.
  const prior=sources.flatMap(c=>table(previous.get(c)))
  const known=spfl.filter(id=>entries.has(id)).sort((a,b)=>prior.indexOf(a)-prior.indexOf(b) || (a<b?-1:1))
  const byes=july ? named(cal,spfl,['Celtic','Heart of Midlothian','Rangers FC','Motherwell','Hibernian']) :
    [...new Set([...known,...table(previous.get('SCO.1')).filter(id=>spfl.includes(id))])].slice(0,5)
  if (!july) warning(e,'Projected group pots and pyramid invitations. Five European byes modelled.')
  const invited=pyramid.filter(id=>(!federationPolicy(cal.input.options.domesticPolicy)||!spfl.includes(id))&&
    (cal.input.options.reservePolicy!=='reserves-v2'||seniorEntrant(cal.clubs[id],cal.input.options)))
  const invitees=[...spfl.filter(id=>!byes.includes(id)),...invited.slice(0,3)]
  if (byes.length!==5 || invitees.length!==40) {
    e.deferred=true
    warning(e,'Linked SPFL and pyramid entrants required.')
    return e
  }
  const draw=(ids:string[],stage:string)=>shuffle(ids,seed,key+stage)
  invitees.sort((a,b)=>prior.indexOf(a)-prior.indexOf(b))
  const pots=Array.from({length:5},(_,i)=>draw(invitees.slice(i*8,i*8+8),'pot'+i))
  const groups=july?julyGroups.map(s=>named(cal,[...spfl,...sources.flatMap(c=>table(current.get(c)).sort())],s.split('|'))):
    Array.from({length:8},(_,i)=>pots.map(p=>p[i]))
  if (groups.some(g=>g.length!==5)) { e.deferred=true; return e }
  for (const id of unique([...groups.flat(),...byes])) cal.add(e,id)
  e.splits=groups
  const dates=['07-11','07-15','07-18','07-22','07-25']
  const tables=groups.map((g,i)=>{
    const stage='group-'+(i+1)
    const bonus:Record<string,number>={}
    const games=roundRobin(g,1).flatMap((round,j)=>round.map(pair=>{
      const f=cal.game(e,{...pair,date:year+'-'+dates[j],stage,round:j+1,deciding:true,directKicks:true})
      if (f.score?.kicks && f.winner) bonus[f.winner]=(bonus[f.winner]??0)+1
      return f
    }))
    return standings(g,games,bonus,{order:['gd','gf','awayGoals','won','awayWins','headPoints','headGd']},seed,key+stage)
  })
  e.table=tables.flat()
  if (e.fixtures.some(f=>!f.score)) return e
  const sort=(a:Row,b:Row)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||b.awayGoals-a.awayGoals||b.won-a.won||b.awayWins-a.awayWins
  const places=(n:number)=>shuffle(tables.map(t=>t[n]),seed,key+n).sort(sort).map(r=>r.club)
  const winners=places(0)
  let field=[...draw([...byes,...winners.slice(0,3)],'seeded'),...draw([...winners.slice(3),...places(1).slice(0,3)],'unseeded')]
  for (const [stage,d] of [['R16','08-15'],['QF','09-12'],['SF','10-31'],['final','12-13']]) {
    const games=field.slice(0,field.length/2).map((a,i)=>{
      const b=field[field.length-1-i]
      const [home,away]=draw([a,b],stage+i)
      return {home,away}
    })
    const wins=cal.round(e,stage,games,year+'-'+d,1,field.length<=4)
    if (!wins) return e
    field=draw(wins,stage)
  }
  e.complete=true
  e.champion=field[0]
  return e
}
