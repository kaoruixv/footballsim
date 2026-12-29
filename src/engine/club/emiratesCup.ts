import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Edition,Pairing} from './types'

type Editions=Map<string,Edition>

export const emiratesOpening={
  start:'2026-01-01',season:'2025-26',knownBy:'2025-10-29',
  sources:['https://sharjah24.ae/en/Articles/2025/10/29/a8'],
  matches:[
    {home:'62c3bd29a2db34449f12',away:'a981726173595cc0bba5',date:'2026-01-31',stage:'QF'}, // Dibba v Al Ain FC
    {home:'c56b9fabe3f660d477c5',away:'781c394c9b3d36f77969',date:'2026-02-01',stage:'QF'}, // Shabab Al Ahli v Khor Fakkan
    {home:'18259ad48f556b1ff69b',away:'ea14e612a3be179a5ed5',date:'2026-02-01',stage:'QF'}, // Al Wahda FC v Dubai United
    {home:'e40ca6c32efdf1170792',away:'9b935e9d66a05e3ade02',date:'2026-02-02',stage:'QF'}, // Bani Yas v Al-Jazeera
  ]
}

// UAEFA President's Cup regulations, articles 12 (draw) and 22 (tied matches).
export function emiratesCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions):Edition {
  const opening=year===2025
  const pro=Object.keys(current.get('UAE.1')?.clubs??{})
  const first=Object.keys(current.get('UAE.2')?.clubs??{})
  const members=new Set([...pro,...first])
  const field=opening?emiratesOpening.matches.flatMap(m=>[m.home,m.away]):[...members]
  // The January league packs defer elapsed 2025/26 rounds. The next
  // simulated league fields are available, even without historical ranks.
  const settled=opening||['UAE.1','UAE.2'].every(code=>{
    const league=prior.get(code)
    return league?.complete||league?.deferred
  })
  if(cal.input.start!==emiratesOpening.start||!settled||pro.length!==14||first.length!==15||members.size!==29||
     new Set(field).size!==(opening?8:29)||field.some(id=>!members.has(id)||cal.clubs[id]?.association!=='UAE'||
       cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Requires the declared quarterfinalists or settled membership of both UAE divisions, with fourteen professional and fifteen first-division clubs.')
    return e
  }
  for(const id of field)cal.add(e,id)
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  function round(ids:string[],stage:string,date:string,neutral=false,direct=false){
    const teams=draw(ids,stage)
    const pairs:Pairing[]=Array.from({length:teams.length/2},(_,i)=>({home:teams[2*i],away:teams[2*i+1]}))
    return cal.round(e,stage,pairs,date,1,neutral,direct)
  }
  let quarterWinners:string[]|undefined
  if(opening){
    warning(e,'Published neutral quarterfinals as of 29 October 2025. Earlier results omitted. Semifinal draw and remaining dates projected.')
    const fixtures=emiratesOpening.matches.map((pair,i)=>cal.game(e,{
      ...pair,tie:'QF.'+(i+1),leg:1,neutral:true,deciding:true,publishedPairing:true,publishedDate:true
    },undefined,true))
    if(fixtures.some(f=>!f.winner))return e
    quarterWinners=fixtures.map(f=>f.winner!)
  }else{
    warning(e,'Provisional continuation of the 2025/26 format. Current second-tier field draws one bye. All ties and dates projected.')
    const [bye,...preliminary]=draw(first,'bye')
    const lastEight=round(preliminary,'preliminary-R16',year+'-08-23',false,true)
    if(!lastEight)return e
    const lastFour=round([bye,...lastEight],'preliminary-QF',year+'-09-06',false,true)
    if(!lastFour)return e
    const qualifiers=round(lastFour,'preliminary-SF',year+'-09-20',false,true)
    if(!qualifiers)return e
    const lastSixteen=round([...pro,...qualifiers],'R16',year+'-10-26')
    if(!lastSixteen)return e
    quarterWinners=round(lastSixteen,'QF',(year+1)+'-02-01',true)
  }
  if(!quarterWinners)return e
  const finalists=round(quarterWinners,'SF',(year+1)+'-03-22',true)
  if(!finalists)return e
  const final=cal.round(e,'final',[{home:finalists[0],away:finalists[1]}],(year+1)+'-05-10',1,true,true)
  if(final){e.complete=true;e.champion=final[0]}
  return e
}
