import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Edition,Pack,Score,Start} from './types'
import type {RegistryField} from './registryRules'

type Editions=Map<string,Edition>
const divisions=['WAL.2.cymru-north','WAL.2.cymru-south']

export const welshEntries={
  'WAL.SecondTierCup':{title:'Welsh Blood Service League Cup',calendar:'winter' as const,from:divisions,category:'league-cup' as const}
}

// FAW 31 August recap. Actual hosts supersede the July draw. Two eight-tie sections.
const firstRound:[string,string,string,Score][]=[
  ['15dc7ac34fc5af8afeae','167360e7690f8006d6ac','2025-08-29',{hg:1,ag:1,kicks:[4,3]}], // Ruthin Town v Gresford Athletic
  ['0118851132b2157e5064','706d0c257411f358546b','2025-08-29',{hg:3,ag:1}], // Airbus UK Broughton v Mold Alexandra
  ['8efc4e9ec88eb29b3177','5f180a0aa173eedaafbb','2025-08-30',{hg:2,ag:0}], // Caersws v Brickfield Rangers
  ['742db527d20d02314b51','d347137ab8495d96aa65','2025-08-30',{hg:5,ag:0}], // Guilsfield v Flint Mountain
  ['477718ce724ebc67acec','a198c8f382500a85967a','2025-08-30',{hg:1,ag:2}], // Holyhead Hotspur v Buckley Town
  ['12cdd4d9a2c339f2b3dd','518025c033af70d24b4e','2025-08-30',{hg:1,ag:1,kicks:[5,6]}], // Llandudno v Newtown
  ['7f6e34909852bc02ba7d','183dad2c49b9a4efcc6f','2025-08-30',{hg:0,ag:2}], // Penrhyncoch v Holywell Town
  ['26cac0829677650d08e9','ba9afb5d478963e23c42','2025-08-30',{hg:1,ag:1,kicks:[5,4]}], // Y Rhyl 1879 v Denbigh Town
  ['e86847cbebb773856fd4','c5ceedcb4eddedbda1e8','2025-08-29',{hg:2,ag:3}], // Caerau Ely v Treowen Stars
  ['75b1ba1b96556c4bdec3','772d5b263d55fa7e5261','2025-08-29',{hg:0,ag:0,kicks:[4,3]}], // Pontypridd United v Cambrian United
  ['8e8fef26cb16c9a144cc','9fa22dc2c200a3201dff','2025-08-29',{hg:0,ag:1}], // Trethomas Bluebirds v Llantwit Major
  ['60c178668ab303eaff7b','240304680532b9362dde','2025-08-30',{hg:1,ag:2}], // Cardiff Draconians v Newport City
  ['3133511c0ea4bee21327','01c466f3380316dd3a36','2025-08-30',{hg:0,ag:0,kicks:[3,4]}], // Cwmbran Celtic v Carmarthen Town
  ['42294d60ef76b4641a1e','68e91aadc3865c1effe1','2025-08-30',{hg:0,ag:1}], // Trefelin v Ammanford
  ['a5170980dfbf6b4ad49d','f218865a23c8a0be9f7d','2025-08-30',{hg:0,ag:1}], // Ynyshir Albions v Afan Lido
  ['e43f89330217acfbd008','e174887e71fa629e0bfa','2025-08-30',{hg:0,ag:1}], // Aberystwyth Town v Baglan Dragons
]

// FAW 5 September draw, by index of the settled tie above.
const secondRound=[[0,4],[5,2],[1,6],[7,3],[10,9],[12,11],[13,8],[14,15]]

export function welshDates(start:Start,packs:Pack[]){
  // By the cutoff only the opening round has exact dated records. The
  // second round has a published weekend and pairings, no dated assignment.
  if(!packs.some(p=>p.competition==='WAL.SecondTierCup'))return []
  return firstRound.filter(([, ,date])=>date>=start).map(([home,away,date])=>({home,away,date}))
}

export function welshSecondTier(cal:Calendar,e:Edition,year:number,current:Editions,_prior:Editions,declared?:RegistryField):Edition {
  const hold=(reason:string)=>{e.deferred=true;warning(e,reason);return e}
  if(year===2026)return hold('No dated Welsh second-tier admission field for 2026/27.')
  const opening=year===2025&&cal.input.start==='2026-01-01'
  if(!opening&&year<2027)return hold('Opening edition unavailable for this snapshot.')
  const sections=divisions.map(code=>Object.keys(current.get(code)?.clubs??{}).sort())
  const ids=sections.flat()
  const valid=divisions.every(code=>current.get(code)?.season===e.season)&&sections.every(section=>section.length===16)&&new Set(ids).size===32&&
    ids.every(id=>cal.clubs[id]?.association==='WAL'&&!cal.clubs[id].placeholder&&seniorEntrant(cal.clubs[id],cal.input.options))
  const groups=opening?[0,8].map(i=>firstRound.slice(i,i+8).flatMap(([h,a])=>[h,a])):declared?.groups
  if(!valid||!groups||groups.length!==2||groups.some((g,i)=>g.length!==16||new Set(g).size!==16||g.some(id=>!sections[i].includes(id))))
    return hold('Requires an active dated field matching all sixteen eligible clubs in each Cymru North and South division.')
  for(const id of ids)cal.add(e,id)
  const draw=(field:string[],label:string)=>{
    const shuffled=shuffle(field.slice().sort(),cal.input.seed,editionKey(e)+'/'+label)
    return Array.from({length:field.length/2},(_,i)=>({home:shuffled[2*i],away:shuffled[2*i+1]}))
  }
  const date=(day:string)=>(year+1)+'-'+day
  let sixteen:string[]|undefined
  if(opening){
    warning(e,'FAW opening results and second-round draw. Kickoff dates projected in the published windows. Direct penalties provisionally continued through the final.')
    sixteen=firstRound.map(([home,away,date,score],i)=>{
      const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
      return cal.game(e,{home,away,date,stage:'R32',tie:'R32.'+(i+1),leg:1,deciding:true,directKicks:true,
        source:'historical',score,winner:margin>0?home:away},undefined,true).winner!
    })
  }else{
    warning(e,'Provisional return under the supplied admission list. Projected round dates, venues and 2025/26 format.')
    sixteen=cal.round(e,'R32',sections.flatMap((field,i)=>draw(field,'R32/'+i)),year+'-08-29',1,false,true)
  }
  if(!sixteen)return e

  const quarterfinalists:string[]=[]
  for(let i=0;i<2;i++){
    const field=sixteen.slice(8*i,8*i+8)
    const pairs=opening?secondRound.slice(i*4,i*4+4).map(([h,a])=>({home:sixteen[h],away:sixteen[a]})):draw(field,'R16/'+i)
    for(const [j,pair] of pairs.entries()){
      const game=cal.game(e,{...pair,stage:'R16',tie:'R16.'+(4*i+j+1),leg:1,date:date('01-17'),deciding:true,directKicks:true,
        ...(opening?{publishedPairing:true as const}:{})})
      if(game.winner)quarterfinalists.push(game.winner)
    }
  }
  if(quarterfinalists.length!==8)return e
  const quarters=[0,4].flatMap(i=>draw(quarterfinalists.slice(i,i+4),'QF/'+i))
  const lastFour=cal.round(e,'QF',quarters,date('02-07'),1,false,true)
  if(!lastFour)return e
  const finalists=cal.round(e,'SF',draw(lastFour,'SF'),date('04-06'),1,false,true)
  if(!finalists)return e
  const champion=cal.round(e,'final',draw(finalists,'final'),date('04-25'),1,true,true)?.[0]
  if(champion){e.champion=champion;e.complete=true}
  return e
}
