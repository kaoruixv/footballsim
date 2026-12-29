import {editionKey, warning, type Calendar} from './calendar'
import {shuffle} from './match'
import {roundRobin,standings} from './formats'
import {seniorEntrant} from './reserveRules'
import type {Edition, Pairing} from './types'
import type {RegistryField} from './registryRules'

type Editions=Map<string,Edition>

export const westAsiaEntries={
  'SGP.Cup':{title:'Singapore Cup',calendar:'winter' as const,from:['SGP.1'],category:'national' as const},
  'JOR.Cup':{title:'Jordan FA Cup',calendar:'winter' as const,from:['JOR.1'],category:'national' as const}
}

// 21–22 December 2025, JFA and Petra. Only two quarterfinals remain.
// Orientation is a bracket slot. Host confirmations were still outstanding.
const jordanSemifinal={home:'e32b4f386fa00946f57c',away:'db995a62d7551a988a91'} // Al-Faysali v Al-Ramtha
const jordanQuarterfinals=[
  {home:'9bcb19119618956c40d8',away:'33462a6f14f527b4174f'}, // Al Hussein v Al-Jazeera
  {home:'96385986813e304f39f2',away:'0a418515480018008e4c'}, // Al-Salt v Al Wehdat
]

// FAS, 22 December 2025, Jalan Besar Stadium. The league's two seeded
// sides have already won their two-legged semifinals before the anchor.
export const singaporeOpening={
  start:'2026-01-01',season:'2025-26',knownBy:'2025-12-22',
  sources:['https://sgcup.spl.sg/news/2025-26-singapore-cup-final-tickets-sales-commence-on-23-dec'],
  matches:[{home:'053e26479a09a4aadfa6',away:'3c4b6d36935fcfda00fc',date:'2026-01-10',stage:'final'}]
}
const youngLions='8d25f4e5cc6bd9397af7'

function singapore(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField){
  const league=current.get('SGP.1')
  const field=Object.keys(league?.clubs??{}).filter(id=>id!==youngLions)
  const previous=prior.get('SGP.1')
  const [pairing]=singaporeOpening.matches
  const opening=year===2025
  const entrants=opening?[pairing.home,pairing.away]:declared?.groups.flat()??field
  if(cal.input.start!==singaporeOpening.start||entrants.length!==(opening?2:7)||new Set(entrants).size!==entrants.length||
    entrants.some(id=>!field.includes(id)||cal.clubs[id]?.association!=='SGP'||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))||
    !opening&&(field.length!==7||declared&&declared.groups.length!==1||!previous?.complete||!previous.table)){
    e.deferred=true
    warning(e,'Requires the announced finalists or seven senior participants with settled prior league rankings.')
    return e
  }
  for(const id of entrants)cal.add(e,id)
  if(opening){
    warning(e,'FAS final published 22 December 2025 at Jalan Besar Stadium. Earlier stages are complete and omitted.')
    const match=cal.game(e,{...pairing,tie:'final.1',leg:1,neutral:true,deciding:true,publishedPairing:true,publishedDate:true},undefined,true)
    if(match.winner){e.complete=true;e.champion=match.winner}
    return e
  }
  warning(e,'Provisional 2025/26 format and calendar, including the Young Lions exemption. League ranks determine byes. Group venues and the semifinal draw are projected.')
  const seeds=previous!.table!.map(row=>row.club).filter(id=>entrants.includes(id)).slice(0,2)
  if(seeds.length!==2){
    e.deferred=true
    warning(e,'Requires two eligible returning league seeds.')
    return e
  }
  const draw=shuffle(entrants.filter(id=>!seeds.includes(id)).sort(),cal.input.seed,editionKey(e)+'/group')
  const games=roundRobin(draw,1).flatMap((ties,i)=>ties.map(tie=>cal.game(e,{
    ...tie,stage:'group',round:i+1,date:year+'-'+['11-01','11-08','11-15','11-22','11-29'][i]
  })))
  const discipline=cal.regulation(e.competition,e.season)?.ranking?.discipline
  e.table=standings(draw,games,{},{
    order:['gd','gf','won','headPoints','headGd','headGoals','discipline'],discipline
  },cal.input.seed,editionKey(e))
  if(games.some(f=>!f.score))return e
  const winners=shuffle(e.table.slice(0,2).map(row=>row.club),cal.input.seed,editionKey(e)+'/SF')
  const pairs=seeds.map((home,i)=>({home,away:winners[i]}))
  const finalists=cal.round(e,'SF',pairs,year+'-12-13',2,false,false,year+'-12-20')
  if(!finalists)return e
  const result=cal.round(e,'final',[{home:finalists[0],away:finalists[1]}],(year+1)+'-01-10',1,true)
  if(result){e.champion=result[0];e.complete=true}
  return e
}

export function westAsiaCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField):Edition {
  if(e.competition==='SGP.Cup')return singapore(cal,e,year,current,prior,declared)
  const opening=year===2025
  const top=new Set(Object.keys(current.get('JOR.1')?.clubs??{}))
  const groups=declared?.groups??[]
  const clubs=opening?[jordanSemifinal,...jordanQuarterfinals].flatMap(tie=>[tie.home,tie.away]):groups.flat()
  const previous=prior.get('JOR.1')
  const admissible=opening?top.size===10&&clubs.every(id=>top.has(id)):
    (previous?.complete||previous?.deferred)&&groups.length===1&&groups[0].length===16&&
    top.size===10&&[...top].every(id=>clubs.includes(id))
  if(cal.input.start!=='2026-01-01'||!admissible||new Set(clubs).size!==clubs.length||
    clubs.some(id=>cal.clubs[id]?.association!=='JOR'||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))) {
    e.deferred=true
    warning(e,'Requires the six December survivors or a dated last-16 field of ten current professional clubs and six verified lower-tier qualifiers.')
    return e
  }
  for(const id of clubs)cal.add(e,id)
  const draw=(ids:string[],key:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+key)
  const pairs=(ids:string[]):Pairing[]=>Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
  const next=year+1
  let finalists:string[]|undefined
  if(opening){
    warning(e,'Al-Faisaly and Al-Ramtha advanced in December. Only the two remaining quarterfinals are simulated. Pairings follow the bracket. Dates projected and home advantage withheld without confirmed slots.')
    const published=(stage:string,pair:Pairing,i:number,date:string)=>cal.game(e,{
      ...pair,stage,tie:stage+'.'+(i+1),leg:1,date,neutral:true,deciding:true,directKicks:true,publishedPairing:true
    })
    const quarterfinals=jordanQuarterfinals.map((pair,i)=>published('QF',pair,i,'2026-02-11'))
    const fixed=published('SF',jordanSemifinal,0,'2026-05-10')
    if(!quarterfinals.every(f=>f.winner))return e
    const other=cal.game(e,{
      home:quarterfinals[0].winner!,away:quarterfinals[1].winner!,stage:'SF',tie:'SF.2',leg:1,
      neutral:true,deciding:true,directKicks:true,date:'2026-05-10'
    })
    if(!fixed.winner||!other.winner)return e
    finalists=[fixed.winner,other.winner]
  }else{
    warning(e,'Dated last-16 membership. Provisional continuation of the October and December windows with projected draw, venues and dates.')
    const eight=cal.round(e,'R16',pairs(draw(clubs,'R16')),year+'-10-18',1,false,true)
    if(!eight)return e
    const four=cal.round(e,'QF',pairs(eight),year+'-12-15',1,false,true)
    if(!four)return e
    const early=four.some(id=>!top.has(id))
    finalists=cal.round(e,'SF',pairs(four),early?year+'-12-22':next+'-05-10',1,false,true)
  }
  if(!finalists)return e
  const final=cal.round(e,'final',pairs(draw(finalists,'final-host')),next+'-05-24')
  if(final){e.complete=true;e.champion=final[0]}
  return e
}
