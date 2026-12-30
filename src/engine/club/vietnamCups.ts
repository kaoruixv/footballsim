import {warning,type Calendar} from './calendar'
import {seniorEntrant} from './reserveRules'
import type {Edition} from './types'
import type {RegistryField} from './registryRules'

type Editions=Map<string,Edition>

// VPF tie 18, dated October 15. The change to January 24 was announced
// after the winter opening. The later results do not set these participants.
export const vietnamOpening={
  start:'2026-01-01',season:'2025-26',knownBy:'2025-11-25',
  sources:['https://vpf.vn/wp-content/uploads/2025/10/2025-10-15-TB-302-Thong-bao-vv-ban-hanh-Lich-thi-dau-vong-1-8-Giai-Cup-QG-2025-26.pdf#page=2',
    'https://cadn.com.vn/shb-da-nang-doi-dau-voi-t-nam-dinh-o-tu-ket-cup-quoc-gia-post323025.html'],
  matches:[{home:'6f9a3bbed4ca3e9daab0',away:'316201701ed076c6925f',date:'2026-01-28',stage:'R16'}]
}
const quarterfinals=[
  {home:'e58346e0620bf8df8b01',away:'354bcb16ec5ad9cbb65b'}, // Cong An Ho Chi Minh City v Truong Tuoi Dong Nai
  {home:'48f724234fdf48014d7d',away:'842b66b46533ff5b0a06'}, // SHB Da Nang v Nam Dinh FC
  {home:'a661b4bf76a66c8c0bf6',away:'a608cdec39c90cf2a807'}, // The Cong-Viettel v Bac Ninh
]
const ninhBinh='d029ddf6cb49ddc467db'
const policeHanoi='7294748504f66ab17f75'
const policeHcmc='e58346e0620bf8df8b01'

function pending(e:Edition,message:string){
  e.deferred=true
  warning(e,message)
  return e
}

// 2025/26 articles 24–26: single ties, direct penalties, shared bronze.
// The AFF nomination is a separate licensed process, outside AFC access.
export function vietnamCup(cal:Calendar,e:Edition,year:number,current:Editions,declared?:RegistryField){
  const first=year===2025
  const [delayed]=vietnamOpening.matches
  const groups=declared?.groups??[]
  const field=first?[...quarterfinals.flatMap(p=>[p.home,p.away]),ninhBinh,delayed.home,delayed.away]:groups.flat()
  const top=current.get('VIE.1'),second=current.get('VIE.2')
  const active=new Set([...Object.keys(top?.clubs??{}),...Object.keys(second?.clubs??{})])
  if(field.length!==(first?9:16)||new Set(field).size!==field.length||
    !first&&(groups.length!==8||groups.some(pair=>pair.length!==2))||
    field.some(id=>!active.has(id)||cal.clubs[id]?.association!=='VIE'||cal.clubs[id].placeholder||
      !seniorEntrant(cal.clubs[id],cal.input.options))){
    return pending(e,'Requires confirmed senior survivors and a dated knockout bracket. Youth and reserve teams cannot replace qualifiers.')
  }
  for(const id of field)cal.add(e,id)
  const next=year+1
  warning(e,first?'VPF October calendar and November survivors. Completed rounds omitted. Later dates and unresolved venues projected.':
    'Provisional single-match knockout and calendar from the supplied last-16 draw.')
  let quarters
  if(first){
    const game=cal.game(e,{...delayed,tie:'R16.8',leg:1,deciding:true,directKicks:true,publishedPairing:true,publishedDate:true},undefined,true)
    if(!game.winner)return e
    quarters=[...quarterfinals,{home:ninhBinh,away:game.winner}]
  }else{
    const sixteen=groups.map(([home,away])=>({home,away}))
    const advancing=cal.round(e,'R16',sixteen,year+'-11-22',1,false,true)
    if(!advancing)return e
    quarters=[0,2,4,6].map(i=>({home:advancing[i],away:advancing[i+1]}))
  }
  const games=quarters.map((pair,i)=>cal.game(e,{...pair,stage:'QF',date:next+'-03-22',
    tie:'QF.'+(i+1),leg:1,deciding:true,directKicks:true,...(first?{publishedPairing:true as const}:{})}))
  if(!games.every(g=>g.winner))return e
  const winners=games.map(g=>g.winner!)
  const semis=[{home:winners[0],away:winners[1]},{home:winners[2],away:winners[3]}]
  const finalists=cal.round(e,'SF',semis,next+'-06-11',1,false,true)
  if(!finalists)return e
  const winner=cal.round(e,'final',[{home:finalists[0],away:finalists[1]}],next+'-06-22',1,false,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}

export function vietnamSupercup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions){
  if(year===2025){
    const home='842b66b46533ff5b0a06',away=policeHanoi
    if(!current.get('VIE.1')?.clubs[home]||!current.get('VIE.1')?.clubs[away])
      return pending(e,'Both archived Vietnamese titleholders must be present.')
    const match=cal.game(e,{home,away,stage:'final',leg:1,tie:'final.1',date:'2025-08-09',
      score:{hg:2,ag:3},source:'historical',winner:away,deciding:true,publishedPairing:true,publishedDate:true
    },undefined,true)
    if(match.winner){e.champion=match.winner;e.complete=true}
    return e
  }
  const july=year===2026&&cal.input.start==='2026-07-01'
  const league=prior.get('VIE.1'),cup=prior.get('VIE.Cup')
  const home=july?policeHanoi:league?.complete?league.champion:undefined
  const away=july?policeHcmc:cup?.complete?cup.champion:undefined
  if(!home||!away||home===away||[home,away].some(id=>!cal.clubs[id]||cal.clubs[id].association!=='VIE'||
    cal.clubs[id].placeholder||july&&!current.get('VIE.1')?.clubs[id]))
    return pending(e,'Requires distinct settled league and cup champions. A domestic double needs a federation decision.')
  warning(e,'Domestic titleholders. Provisional date and venue using the single-match Super Cup format, penalties after 90 minutes.')
  const winner=cal.round(e,'final',[{home,away}],year+'-08-15',1,true,true)?.[0]
  if(winner){e.champion=winner;e.complete=true}
  return e
}
