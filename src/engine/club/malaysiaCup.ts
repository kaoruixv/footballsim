import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Club,Edition} from './types'
import type {RegistryField} from './registryRules'

// LS01 simultaneously awarded the 2025/26 shield. The January league
// pack starts with the return slate. Keep exactly one record of the opener.
export function malaysiaShield(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>){
  const league=current.get('MAS.1')
  const [home,,away]=seeded
  if(year!==2025||cal.input.start!=='2026-01-01'||!league?.clubs[home]||!league.clubs[away]){
    e.deferred=true
    warning(e,'Requires the officially designated shared league opener and its tie procedure. Do not schedule a second meeting for the shield.')
    return e
  }
  const date='2025-08-08'
  const existing=league.fixtures.find(f=>f.home===home&&f.away===away&&f.date===date)
  if(existing&&(existing.source!=='historical'||existing.score?.hg!==3||existing.score.ag!==0)){
    e.deferred=true
    warning(e,'The historical opening score requires reconciliation with Liga Super LS01.')
    return e
  }
  if(existing){
    cal.add(e,home)
    cal.add(e,away)
    warning(e,'Title settled by Liga Super LS01. See the league record for the shared match.')
  }else{
    cal.game(e,{home,away,stage:'final',date,leg:1,tie:'LS01',deciding:true,
      score:{hg:3,ag:0},source:'historical',winner:home,publishedDate:true,publishedPairing:true},undefined,true)
    warning(e,'MFL league opener LS01 also settled this title. The archive contains the only record of this match. The full opening table remains unresolved.')
  }
  e.complete=true
  e.champion=home
  return e
}

// MFL announced both pots on December 31. The January 2 draw is outside the opening.
const seeded=[
  '536d77c19985f4c629e3', // Johor Darul Ta’zim FC
  'e531798af20824f52363', // Kuching City
  'e68c9bbce17a34500409', // Selangor FC
  '71ffea5487c192945a9e', // Kuala Lumpur City
  '10cd5f55f53eba7dc9aa', // Terengganu
  '84458adf3948007012aa', // Negeri Sembilan
  '54fb3c903a7882585adf', // DPMM
  '4b099f835a9dd9b526c8', // Sabah
]
const unseeded=[
  'cf47d114933a784b57ad', // Immigration
  'd139f38da6a68aa60e51', // Kelantan The Real Warriors
  'f8ee1f534acafbbf77d1', // Penang
  'd6093f518713156a0dd8', // Melaka
  '2e59bc966104dc23bca6', // PDRM F.C.
  'ab8b87a603fd067fc224', // Perak FA
  '97d2aa375f649424b80d', // UM-Damansara United
  'df1f3c0895201d3233ba', // Kelantan Red Warrior
]
export function malaysiaEntrants():Record<string,Club>{
  const clubs:Club[]=[
    {id:'ab8b87a603fd067fc224',name:'Perak FA',association:'MAS',elo:null,estimate:1244},
    {id:'97d2aa375f649424b80d',name:'UM-Damansara United',association:'MAS',elo:null,estimate:1244},
    {id:'df1f3c0895201d3233ba',name:'Kelantan Red Warrior',association:'MAS',elo:null,estimate:1244},
  ]
  return Object.fromEntries(clubs.map(c=>[c.id,c]))
}

export function malaysiaCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2025
  const pots=first?[seeded,unseeded]:packet?.groups??[]
  const league=Object.keys(current.get('MAS.1')?.clubs??{})
  const candidates=malaysiaEntrants()
  const ids=pots.flat()
  // DPMM is eligible through the MFL, while retaining Brunei affiliation.
  if(pots.length!==2||pots.some(group=>group.length!==8)||new Set(ids).size!==16||
    league.length!==13||!league.every(id=>ids.includes(id))||!pots[0].every(id=>league.includes(id))||
    ids.some(id=>!cal.clubs[id]||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options)||
      (!league.includes(id)&&!Object.hasOwn(candidates,id)))){
    e.deferred=true
    warning(e,'Requires two dated eight-team pots, with all thirteen current league clubs and three approved A1 entries.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  warning(e,first?'MFL December 31 seeds and qualifiers. Provisional bracket, home order and dates. Three A1 participants have estimated strengths.':
    'Dated first-pass seeds and qualifiers. Provisional format, bracket and calendar.')
  const draw=(i:number)=>shuffle(pots[i].slice().sort(),cal.input.seed,editionKey(e)+'/pot'+i)
  const opponents=draw(0)
  const ties=draw(1).map((home,i)=>({home,away:opponents[i]}))
  const date=(day:string)=>(year+1)+'-'+day
  let field=cal.round(e,'R16',ties,date('01-17'),2,false,false,date('01-24'))
  if(!field)return e
  for(const [stage,on,back] of [['QF','02-07','02-14'],['SF','04-04','04-18'],['final','05-16','']]){
    const pairs=[]
    for(let i=0;i<field.length;i+=2)pairs.push({home:field[i],away:field[i+1]})
    field=cal.round(e,stage,pairs,date(on),back?2:1,!back,false,back?date(back):undefined)
    if(!field)return e
  }
  e.complete=true
  e.champion=field[0]
  return e
}
