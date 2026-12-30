import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Club,Edition,Pack,Pairing,Start} from './types'
import type {RegistryField} from './registryRules'

type Editions=Map<string,Edition>

export const southeastEntries={
  'THA.Cup':{title:'Chang FA Cup',calendar:'winter' as const,from:['THA.1','THA.2'],category:'national' as const},
  'THA.LeagueCup':{title:'Muang Thai Cup',calendar:'winter' as const,from:['THA.1','THA.2'],category:'league-cup' as const},
  'HKG.Cup':{title:'Hong Kong FA Cup',calendar:'winter' as const,from:['HKG.1'],category:'national' as const},
  'HKG.LeagueCup':{title:'Hong Kong League Cup',calendar:'winter' as const,from:['HKG.1'],category:'league-cup' as const},
  'HKG.SeniorShield':{title:'Hong Kong Senior Shield',calendar:'winter' as const,from:['HKG.1'],category:'specialist' as const}
}

// Verified January T3 participants, with the existing January V9 model
// estimates. They are cup-only database clubs, never an additional division.
const thirdDivision:Club[]=[
  {id:'f071a2ae0692ada88123',name:'Prime Bangkok',association:'THA',elo:null,estimate:1130},
  {id:'869f92404ff4ba5587a6',name:'Uttaradit',association:'THA',elo:null,estimate:1130},
]
const thapLuang:Club={id:'f0b892784a64087e7921',name:'Thap Luang United',association:'THA',elo:null,estimate:1130}

export function thaiCupEntrants(leagueCup=false):Record<string,Club>{
  if(leagueCup)return {[thapLuang.id]:{...thapLuang}}
  return Object.fromEntries(thirdDivision.map(c=>[c.id,{...c}]))
}

// Thai League December 25 draw and HKFA September 29 semifinal field.
const thaiLast16=[
  {home:'72a029211e9a53abbf5c',away:'1c23a6f6d0d48e3d005a'}, // Bangkok United v Kanchanaburi Power
  {home:'d17370d9f2fb38106111',away:'1b68a6219874f7c69b24'}, // Buriram United v Pattani
  {home:'4c80a03920738c3c7ed1',away:'5a7fa0cd1f5b08b4ab54'}, // Sisaket United v Ratchaburi FC
  {home:'ebaf66cfe2f80adfc573',away:'733dbd9bf004ab080f84'}, // Lamphun Warriors v Sukhothai
  {home:'1d7ec3cbed38e2f951c5',away:'30131a7936131641d734'}, // Khon Kaen United v Nakhon Pathom United
  {home:'b03ed70c725a124d6ed8',away:'f071a2ae0692ada88123'}, // Chiangrai United v Prime Bangkok
  {home:'ddbb66743e4528d76932',away:'869f92404ff4ba5587a6'}, // Ayutthaya United v Uttaradit
  {home:'ad816a83854eb76e68f2',away:'a42a91f6d1b49a0f3ecb'}, // PT Prachuap v BG Pathum United
]
const hongKongSemis=[
  {home:'b2e2e7cdd18fc15991c7',away:'a9fc116eace823a52706'}, // North District v Tai Po FC
  {home:'cc355022df7c80e3adc1',away:'4f6f16d3d1d732427451'}, // Eastern v Rangers
]
// December 27–28 winners. No January 8 draw at the January opening.
const leagueCupSurvivors=[
  'd17370d9f2fb38106111', // Buriram United
  'f0b892784a64087e7921', // Thap Luang United
  'a211a0beeaa1c451e2de', // Chonburi
  'ddbb66743e4528d76932', // Ayutthaya United
  '436dc5d436c69cb8f738', // Muangthong United
  '1d7ec3cbed38e2f951c5', // Khon Kaen United
  'd8c71b689f14b2c962e9', // Uthai Thani
  'cdaba14678ec5c657363', // Nakhon Ratchasima
  'a42a91f6d1b49a0f3ecb', // BG Pathum United
  'ebaf66cfe2f80adfc573', // Lamphun Warriors
  'ad816a83854eb76e68f2', // PT Prachuap
  '733dbd9bf004ab080f84', // Sukhothai
  '72a029211e9a53abbf5c', // Bangkok United
  '62cdcdda589c304252e7', // Mahasarakham SBT
  'd2205df92825ec63f800', // Port FC
  '1b68a6219874f7c69b24', // Pattani
]
const thaiDate='2026-01-14'
export function southeastDates(start:Start,packs:Pack[]){
  if(start!=='2026-01-01'||!packs.some(p=>p.competition==='THA.Cup'))return []
  return thaiLast16.map(tie=>({...tie,date:thaiDate}))
}

function defer(e:Edition,message:string){
  e.deferred=true
  warning(e,message)
  return e
}
function eligible(cal:Calendar,ids:string[],host:string,count:number){
  return ids.length===count&&new Set(ids).size===count&&ids.every(id=>{
    const club=cal.clubs[id]
    return club?.association===host&&!club.placeholder&&seniorEntrant(club,cal.input.options)
  })
}
function draw(cal:Calendar,e:Edition,ids:string[],key:string){
  return shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+key)
}
function pairs(ids:string[]):Pairing[]{
  return Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
}
function published(cal:Calendar,e:Edition,field:Pairing[],stage:string,dates:string[],exact:boolean){
  const games=field.map((pair,i)=>cal.game(e,{
    ...pair,stage,date:dates[i],tie:stage+'.'+(i+1),leg:1,deciding:true,publishedPairing:true,
    ...(exact?{publishedDate:true as const}:{neutral:true})
  },undefined,exact))
  if(games.every(f=>f.winner))return games.map(f=>f.winner!)
}
function final(cal:Calendar,e:Edition,ids:string[],date:string){
  const result=cal.round(e,'final',pairs(ids),date,1,true)
  if(result){e.complete=true;e.champion=result[0]}
  return e
}

function thailand(cal:Calendar,e:Edition,year:number,current:Editions,declared?:RegistryField){
  const opening=year===2025
  const leagueCup=e.competition==='THA.LeagueCup'
  const projected=declared?.groups??[]
  const next=year+1
  if(leagueCup){
    const tier=(id:string)=>current.get('THA.1')?.clubs[id]?1:current.get('THA.2')?.clubs[id]?2:id===thapLuang.id?3:0
    const entrants=opening?leagueCupSurvivors:projected.flat()
    if(!eligible(cal,entrants,'THA',16)||entrants.some(id=>!tier(id))||!opening&&projected.length!==1)
      return defer(e,'Requires a dated field of sixteen verified League Cup survivors.')
    for(const id of entrants)cal.add(e,id)
    warning(e,opening?'December winners only. Round-of-16 draw and later fixtures projected. Thap Luang is a cup-only entrant with estimated strength.':
      'Provisional single-leg format. Participants from a dated register. Dates and draws projected.')
    let field=entrants
    for(const [stage,on] of [['R16','01-21'],['QF','02-18'],['SF','04-08'],['final','05-24']]){
      const ties=pairs(draw(cal,e,field,stage)).map(({home,away})=>tier(home)<tier(away)?{home:away,away:home}:{home,away})
      const winners=cal.round(e,stage,ties,next+'-'+on,1,field.length<=4)
      if(!winners)return e
      field=winners
    }
    e.complete=true
    e.champion=field[0]
    return e
  }
  const field=opening?thaiLast16:projected.map(([home,away])=>({home,away}))
  const ids=field.flatMap(tie=>[tie.home,tie.away])
  const active=new Set(['THA.1','THA.2'].flatMap(code=>Object.keys(current.get(code)?.clubs??{})))
  if(!eligible(cal,ids,'THA',16)||(!opening&&projected.some(pair=>pair.length!==2))||
    ids.some(id=>!active.has(id)&&!thirdDivision.some(c=>c.id===id)))
    return defer(e,'Requires eight dated last-16 ties, including verified lower-tier qualifiers.')
  for(const id of ids)cal.add(e,id)
  warning(e,opening?'Thai League draw dated 25 December 2025. Only the last 16 are fixed. Earlier rounds omitted. Later draws, dates and neutral venue assignments projected. Two cup-only tier-three entrants use estimated strengths.':
    'Dated last-16 ties. Provisional continuation of the single-leg format. Later draws and all dates projected.')
  const eight=opening?published(cal,e,field,'R16',field.map(()=>thaiDate),true):cal.round(e,'R16',field,next+'-01-14')
  if(!eight)return e
  const four=cal.round(e,'QF',pairs(draw(cal,e,eight,'QF')),next+'-02-25')
  if(!four)return e
  const finalists=cal.round(e,'SF',pairs(draw(cal,e,four,'SF')),next+'-04-22',1,true)
  return finalists?final(cal,e,finalists,next+'-05-24'):e
}

// Only two last-eight ties are evidenced before the January cutoff.
const hongKongQuarters=[
  {home:'6924c1fe7072496477a7',away:'4f6f16d3d1d732427451'},
  {home:'b2e2e7cdd18fc15991c7',away:'618dfb1208b13473a3fa'},
]
const unresolved=['cc355022df7c80e3adc1','f5e9c48915c62d60896e','a9fc116eace823a52706','106d0e0f68eba26775dd']

// HKFA Articles 5 and 9–10. All ten entrants, no reserve substitutions.
const leagueCupClubs=[
  'a9fc116eace823a52706', // Tai Po FC
  'cc355022df7c80e3adc1', // Eastern
  '6ff80b730316f9f22f45', // Southern
  'f5e9c48915c62d60896e', // Eastern District
  '106d0e0f68eba26775dd', // Kitchee
  '4f6f16d3d1d732427451', // Rangers
  '38ed3190c507ed42931d', // Kowloon City
  '618dfb1208b13473a3fa', // HKFC
  'b2e2e7cdd18fc15991c7', // North District
  '6924c1fe7072496477a7', // Lee Man
]
function hongKongLeagueCup(cal:Calendar,e:Edition,year:number,current:Editions){
  const first=year===2025
  const field=Object.keys(current.get('HKG.1')?.clubs??{})
  if(!eligible(cal,field,'HKG',10)||first&&leagueCupClubs.some(id=>!field.includes(id)))
    return defer(e,'Requires the ten admitted Premier League clubs. Invitation or membership change needs a verified field.')
  for(const id of field)cal.add(e,id)
  let four:string[]
  if(first){
    const games=[
      ['2025-09-06',0,1,3,1],['2025-10-04',2,3,1,4],
      ['2025-10-11',4,5,3,0],['2025-10-12',6,3,2,1],
      ['2025-11-15',7,0,0,3],['2025-11-16',8,9,1,2]
    ] as const
    const winners=games.map(([date,a,b,hg,ag],i)=>{
      const home=leagueCupClubs[a],away=leagueCupClubs[b],stage=i<2?'R1':'QF'
      return cal.game(e,{home,away,stage,date,tie:stage+'.'+(i<2?i+1:i-1),leg:1,deciding:true,
        source:'historical',publishedDate:true,publishedPairing:true,winner:hg>ag?home:away,
        score:{hg,ag,...(i===5?{regulation:[1,1] as [number,number]}:{})}},undefined,true).winner!
    })
    four=winners.slice(2)
    warning(e,'Six HKFA results through November. Semifinal paths fixed by the opening draw. Match days and venues projected.')
  }else{
    warning(e,'Provisional single knockout for current Premier League members. Six projected byes. New invitations and field sizes require confirmation.')
    const entrants=draw(cal,e,field,'R1')
    const winners=cal.round(e,'R1',pairs(entrants.slice(0,4)),year+'-09-06',1,true)
    if(!winners)return e
    const quarters=cal.round(e,'QF',pairs(draw(cal,e,[...winners,...entrants.slice(4)],'QF')),year+'-11-12',1,true)
    if(!quarters)return e
    four=quarters
  }
  const ties=first?[{home:four[3],away:four[2]},{home:four[0],away:four[1]}]:pairs(draw(cal,e,four,'SF'))
  const next=year+1
  const finalists=first?published(cal,e,ties,'SF',[next+'-03-11',next+'-03-18'],false):
    cal.round(e,'SF',ties,next+'-03-11',1,true)
  return finalists?final(cal,e,finalists,next+'-04-08'):e
}

function hongKongKnockout(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions){
  const league=Object.keys(current.get('HKG.1')?.clubs??{})
  const opening=year===2025
  const fa=e.competition==='HKG.Cup'
  const fixed=fa?hongKongQuarters:hongKongSemis
  const survivors=fixed.flatMap(tie=>[tie.home,tie.away])
  if(fa)survivors.push(...unresolved)
  const ids=opening?survivors:league
  if(league.length!==10||!eligible(cal,ids,'HKG',opening?survivors.length:10)||ids.some(id=>!league.includes(id)))
    return defer(e,'Requires verified survivors and a complete ten-club Hong Kong Premier League field.')
  for(const id of ids)cal.add(e,id)
  let finalists:string[]|undefined
  const next=year+1
  const semiDate=next+(fa?'-05-02':'-02-07')
  if(opening&&fa){
    warning(e,'Two confirmed December quarterfinal pairings. Remaining draw, dates and venues projected. Earlier rounds omitted.')
    const known=published(cal,e,fixed,'QF',['2026-03-08','2026-03-08'],false)
    const projected=cal.round(e,'QF draw',pairs(draw(cal,e,unresolved,'QF')),next+'-03-07',1,true)
    if(!known||!projected)return e
    finalists=cal.round(e,'SF',pairs(draw(cal,e,[...known,...projected],'SF')),semiDate,1,true)
  }else if(opening){
    warning(e,'September semifinal pairings. Individual assignments within 7–8 February, venues and 19 February final projected. Earlier rounds omitted.')
    finalists=published(cal,e,hongKongSemis,'SF',['2026-02-07','2026-02-08'],false)
  }else{
    const previous=prior.get(e.competition)
    const seeds=previous?.complete?previous.fixtures.filter(f=>f.stage==='SF').flatMap(f=>[f.home,f.away]):[]
    if(!eligible(cal,seeds,'HKG',4)||seeds.some(id=>!league.includes(id)))
      return defer(e,'Requires four distinct returning semifinalists. No replacement seeding inferred.')
    warning(e,'Projected draw and dates. Previous semifinalists seeded separately under the provisional 2025/26 format.')
    const seeded=draw(cal,e,seeds,'seeds')
    const others=draw(cal,e,league.filter(id=>!seeds.includes(id)),'unseeded')
    const preliminary=cal.round(e,'R1',pairs(others.slice(0,4)),year+(fa?'-12-20':'-09-06'),1,true)
    if(!preliminary)return e
    // HKFA bracket S1/E and S3/AB on the left, S2/F and S4/CD on the right.
    const eight=seeded.map((home,i)=>({home,away:i<2?others[4+i]:preliminary[i-2]}))
    const four=cal.round(e,'QF',eight,fa?next+'-03-07':year+'-09-27',1,true)
    if(!four)return e
    finalists=cal.round(e,'SF',[{home:four[0],away:four[2]},{home:four[1],away:four[3]}],semiDate,1,true)
  }
  return finalists?final(cal,e,finalists,next+(fa?'-05-24':'-02-19')):e
}

export function southeastCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField):Edition{
  if(cal.input.start!=='2026-01-01')return defer(e,'January competition packet required.')
  if(e.competition.startsWith('THA.'))return thailand(cal,e,year,current,declared)
  if(e.competition==='HKG.LeagueCup')return hongKongLeagueCup(cal,e,year,current)
  return hongKongKnockout(cal,e,year,current,prior)
}
