import {warning,editionKey,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// The FA draw of 8 December, resolved against the seven December ties.
// These are cup admissions, never league memberships. See research/cups160/vase.md.
const teams=[
  {id:'221625462fd9f4da7a04',name:'Droylsden'},
  {id:'37ee866e25ae0626b702',name:'Sherwood Colliery'},
  {id:'9963f8470d38cecc3488',name:'South Liverpool'},
  {id:'e82de9c7f798eb3090f2',name:'Winsford United'},
  {id:'112935582e6c649f68ec',name:'Chadderton'},
  {id:'2fa5f589bce85ccc84ab',name:'North Shields'},
  {id:'2fb18b4b5e5c2b15ec0d',name:'West Didsbury & Chorlton'},
  {id:'ec140726a9bc7454cd66',name:'Nelson'},
  {id:'41c1f0a240821f0c64c5',name:'Coventry United'},
  {id:'f4999164a3a257707137',name:'GNG Oadby Town'},
  {id:'7d34329b65f3cee0c350',name:'Bilston Town'},
  {id:'15eda270b62218048e66',name:'Gresley Rovers'},
  {id:'63713bdfbd166f9145a7',name:'Heather St Johns'},
  {id:'2e572845c849f393d007',name:'Gornal Athletic'},
  {id:'33764483fe08fa430c62',name:'Windsor & Eton'},
  {id:'d40d2d750dbbefc66ae1',name:'Fisher'},
  {id:'76e0e27e244da9fa716b',name:'Reading City'},
  {id:'b1e6b52450d7a0b11ece',name:'Lymore Gardens'},
  {id:'fbb1ac5e0ccfc807ab7e',name:'Benfleet'},
  {id:'2c4b8dd7f52c3d12efaa',name:'Punjab United'},
  {id:'04a74af9c423b8216d1e',name:'Cockfosters'},
  {id:'fa900d7aa96e784dc85e',name:'Crawley Down Gatwick'},
  {id:'017049e5f2310129295c',name:'Great Yarmouth Town'},
  {id:'2ce9edacad2902a0f156',name:'Haywards Heath Town'},
  {id:'e92d42136d357305b508',name:'Harpenden Town'},
  {id:'9deae523f0acfb48403f',name:'Whitstable Town'},
  {id:'6bee17ec1d092b00ea44',name:'Hallen'},
  {id:'7b5ad7d2e2bfda1d9d9d',name:'Hythe & Dibden'},
  {id:'9c1ac46548ad52faa81b',name:'Barnstaple Town'},
  {id:'8c16ead0c3ee8ea7886b',name:'AFC Stoneham'},
  {id:'7761023472fdd27bf819',name:'Downton'},
  {id:'42c9101170b96b8e6ee2',name:'Slimbridge'},
]
const promotedStoneham='f5c7256a2f7c5236fa38'
const promotedPunjab='5a9d32c0c9a4945c9109'
const field=teams.map(t=>t.id)

export function vaseGuests(start:Start):Record<string,Club>{
  const subset=start==='2026-01-01'?teams:[teams[20],teams[26]]
  // Unrated guest prior: floor of the January Step 4 simulation field.
  return Object.fromEntries(subset.map(c=>[c.id,{...c,association:'ENG',elo:null,estimate:958}]))
}

export function vaseDates(start:Start,selected:boolean){
  if(!selected||start!=='2026-01-01')return []
  return Array.from({length:16},(_,i)=>({home:field[2*i],away:field[2*i+1],date:'2026-01-17'}))
}

export function vaseArchive(cal:Calendar,e:Edition){
  const [stoneham,cockfosters,hallen,punjab]=[promotedStoneham,field[20],field[26],promotedPunjab]
  const ids=[stoneham,cockfosters,hallen,punjab]
  if(ids.some(id=>cal.clubs[id]?.association!=='ENG'||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'The four FA Vase semifinal identities are required.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  const semi=(index:number,home:string,away:string,hg:number,ag:number,rh:number,ra:number)=>{
    const tie='SF.'+index,stage='SF'
    const plan={tie,stage,publishedPairing:true as const,publishedDate:true as const,source:'historical' as const}
    const leg=cal.game(e,{...plan,home,away,leg:1,date:'2026-03-28',score:{hg,ag}},undefined,true)
    const winner=hg+ra>ag+rh?home:away
    return cal.game(e,{...plan,home:away,away:home,leg:2,firstLeg:leg.id,deciding:true,directKicks:true,
      date:'2026-04-04',score:{hg:rh,ag:ra},winner},leg,true).winner!
  }
  const home=semi(1,hallen,stoneham,0,3,3,1)
  const away=semi(2,cockfosters,punjab,1,1,0,2)
  cal.game(e,{home,away,stage:'final',leg:1,tie:'final.1',neutral:true,date:'2026-05-17',deciding:true,
    directKicks:true,score:{hg:0,ag:0,kicks:[4,2]},winner:home,source:'historical',publishedDate:true,publishedPairing:true},undefined,true)
  e.complete=true
  e.champion=home
  warning(e,'2025/26 FA Vase from the semifinals. Wembley final after 90 minutes and penalties. Winner receives no automatic promotion.')
  return e
}

export function vaseCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2025&&cal.input.start==='2026-01-01'
  const pairs=first?vaseDates(cal.input.start,true):packet?.groups.map(([home,away])=>({home,away}))??[]
  const clubs=pairs.flatMap(t=>[t.home,t.away])
  const excluded=new Set<string>()
  if(!first){
    for(const [code,league] of current){
      if(/^ENG\.[1-8](?:\.|$)/.test(code))for(const id of Object.keys(league.clubs))excluded.add(id)
    }
  }
  if(pairs.length!==16||(!first&&packet?.groups.some(g=>g.length!==2))||new Set(clubs).size!==32||
    clubs.some(id=>cal.clubs[id]?.association!=='ENG'||cal.clubs[id].placeholder||excluded.has(id)||
      cal.input.options.reserveParents?.[id])){
    e.deferred=true
    warning(e,'Awaiting 16 published fourth-round ties for admitted senior Step 5–6 teams. No automatic reuse of prior entries.')
    return e
  }
  for(const id of clubs)cal.add(e,id)
  warning(e,'FA Vase from round four. Draws after the opening field and calendar windows are projected. Ties go directly to penalties, including a level semifinal aggregate. No approved extra-time agreement assumed for the final.')
  const next=year+1
  const fixtures=pairs.map(({home,away},i)=>cal.game(e,{home,away,stage:'R32',date:next+'-01-17',leg:1,tie:'R32.'+(i+1),
    deciding:true,directKicks:true,publishedPairing:true,...(first?{publishedDate:true as const}:{})},undefined,first))
  if(fixtures.some(f=>!f.winner))return e
  let alive:string[]|undefined=fixtures.map(f=>f.winner!)
  for(const [stage,on] of [['R16','02-07'],['QF','02-28'],['SF','03-28'],['final','05-17']]){
    if(!alive)return e
    const seeds=shuffle(alive.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const pairings=Array.from({length:seeds.length/2},(_,i)=>({home:seeds[2*i],away:seeds[2*i+1]}))
    const both=stage==='SF'
    alive=cal.round(e,stage,pairings,next+'-'+on,both?2:1,stage==='final',true,both?next+'-04-04':undefined)
  }
  if(alive){e.champion=alive[0];e.complete=true}
  return e
}
