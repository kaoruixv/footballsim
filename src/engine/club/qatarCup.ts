import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Edition} from './types'

type Editions=Map<string,Edition>

// 2024/25 final order before the promotion of Al Sailiya and relegation of Al Khor.
const stars=[
  '8eceed5d5f97da590ffd', // Al Sadd SC
  '75f9cf729cfeecac5e8c', // Al Duhail SC
  '1dff508c6c61e934a641', // Al Gharafa SC
  'b15fc738af9a7c035798', // Al Ahli SC
  '42dd7f6aef80446f4d70', // Al-Rayyan
  '4460905135757eaddedf', // Al Shamal SC
  '9331c7736ecf88806eb2', // Shahaniya
  'd1034b8e49e5bc039f65', // Al-Wakra
  '8ca140df81d8037e3a85', // Al-Arabi
  '49f6d0b10ef597e5efd5', // Qatar SC
  'a317513b329c66963054', // Umm Salal
  'f2e482584d80eacd935e', // Khor
]
const second=[
  '929a99ab14fde0157954', // Al-Siliya
  'c856f49c40e6d7faa316', // Markheya
  '4ebed3ae593eb8a487a3', // Al-Khritiyat
  '142b50ae7dfed3feb14d', // Al-Waab
  '889cfb17f90192da7c72', // Lusail City
  'a2246aadd3a021657b1c', // Al-Bidda
  'edbeca516bd292b8ab13', // Mseimeer
  'bb6a153d6f8e45c857b9', // Maitheer
]
const preliminary=(ids:string[])=>ids.slice(0,4).map((home,i)=>({home,away:ids[7-i]}))
export const qatarOpening={
  start:'2026-01-01',season:'2025-26',knownBy:'2025-12-22',
  sources:['https://www.qfa.qa/en/news/fixtures-set-for-amir-cup-preliminary-knockout-stage'],
  matches:preliminary(second).map(pair=>({...pair,date:'2026-01-10',stage:'preliminary'}))
}

// The Qatar Cup (top four) is independent of the Amir Cup and of the
// 20-club QSL Cup. Only the July opening can use April's final table.
const aprilOrder=[
  '8eceed5d5f97da590ffd', // Al Sadd SC
  '4460905135757eaddedf', // Al Shamal SC
  '42dd7f6aef80446f4d70', // Al-Rayyan
  '1dff508c6c61e934a641', // Al Gharafa SC
]
export function qatarTopFour(cal:Calendar,e:Edition,year:number,current:Editions){
  const opening=year===2026&&cal.input.start==='2026-07-01'
  const table=current.get('QAT.1')
  const ids=opening?aprilOrder:table?.complete?table.table?.slice(0,4).map(row=>row.club)??[]:[]
  if(ids.length!==4||new Set(ids).size!==4||ids.some(id=>!table?.clubs[id]||cal.clubs[id]?.association!=='QAT'||
    cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Requires the four highest clubs in the settled Stars League table.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  warning(e,opening?'QSL April postponement. Final 2025/26 table and 1–4, 2–3 seeding. Rescheduled dates, venues and 2025 extra-time procedure provisional.':
    'Provisional continuation from the settled domestic table. Projected dates and venues, extra time then penalties under the last verified edition.')
  const projected=year+1
  const semis=cal.round(e,'SF',[{home:ids[0],away:ids[3]},{home:ids[1],away:ids[2]}],
    opening?'2026-08-25':projected+'-05-26',1,true)
  if(!semis)return e
  const winner=cal.round(e,'final',[{home:semis[0],away:semis[1]}],opening?'2026-08-29':projected+'-06-02',1,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}

function previousTable(prior:Editions,code:string){
  const league=prior.get(code)
  return league?.complete?league.table?.map(row=>row.club)??[]:[]
}

export function qatarCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions):Edition {
  const opening=year===2025
  const top=opening?stars:previousTable(prior,'QAT.1')
  const lower=opening?second:previousTable(prior,'QAT.2')
  const field=[...top,...lower]
  const firstDivision=Object.keys(current.get('QAT.1')?.clubs??{})
  const other=Object.keys(current.get('QAT.2')?.clubs??{})
  const active=new Set([...firstDivision,...other])
  if(cal.input.start!==qatarOpening.start||top.length!==12||lower.length!==8||
     firstDivision.length!==12||other.length!==8||active.size!==20||new Set(field).size!==20||
     field.some(id=>!active.has(id)||cal.clubs[id]?.association!=='QAT'||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Amir Cup requires both Qatari divisions and the complete previous 12 + 8 rankings.')
    return e
  }
  for(const id of field)cal.add(e,id)
  warning(e,opening?'Only the preliminary ties and their date are published at the cutoff. The seeded draw and later dates are projected.':
    'Provisional Amir Cup calendar and format. The previous league tables determine the qualifying ties and draw pots.')
  const date=(day:string)=>(year+1)+'-'+day
  // The competition-wide direct-kicks rule follows the preliminary exception.
  const qualifiers=opening?qatarOpening.matches.flatMap((pair,i)=>cal.game(e,{
    ...pair,tie:'preliminary.'+(i+1),leg:1,neutral:true,deciding:true,publishedPairing:true,publishedDate:true
  },undefined,true).winner??[]):cal.round(e,'preliminary',preliminary(lower),date('01-10'),1,true)
  if(!qualifiers||qualifiers.length!==4)return e

  const draw=(ids:string[],pot:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/R16/'+pot)
  const seeds=draw(top.slice(0,8),'seeded')
  const opponents=draw([...top.slice(8),...qualifiers],'unseeded')
  const ties=seeds.map((home,i)=>({home,away:opponents[i]}))
  let winners=cal.round(e,'R16',ties,date('02-14'),1,true,true)
  for(const [stage,on] of [['QF','03-14'],['SF','04-18'],['final','05-16']]){
    if(!winners)return e
    const field=winners
    const pairs=Array.from({length:field.length/2},(_,i)=>({home:field[2*i],away:field[2*i+1]}))
    winners=cal.round(e,stage,pairs,date(on),1,true,true)
  }
  if(winners){e.complete=true;e.champion=winners[0]}
  return e
}
