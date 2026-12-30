import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// Cup-only simulation fallback: lowest January HUN.3 and MLT.3 estimates.
// Section VII, MFA Amateur Cup. These clubs already entered the FA Trophy.
// MLSZ §21 uses Magyar Kupa progress. Earlier cup games stay in HUN.Cup.
const hungary=[
  {id:'25db12e89fee530b96a9',name:'Mezőörs KSE',association:'HUN',elo:null,estimate:1189},
  {id:'63e554ba0a4c648a81d2',name:'Kelen SC',association:'HUN',elo:null,estimate:1189}
]
// September draw slots in the order of the eight reported last-16 ties.
const maltese16=[
  {"id":"48ee15bcfd3f3f809a8e","name":"San Gwann","association":"MLT","elo":null,"estimate":806},
  {"id":"a9d214e680096cb8373e","name":"Xghajra Tornados","association":"MLT","elo":null,"estimate":806},
  {"id":"eeddad86ffc02234c149","name":"Pembroke Athleta","association":"MLT","elo":null,"estimate":806},
  {"id":"dcdaaae7b61d34467e1e","name":"Gharghur","association":"MLT","elo":null,"estimate":806},
  {"id":"a75a372ba67866edf14c","name":"Luqa St Andrew's","association":"MLT","elo":null,"estimate":806},
  {"id":"82bfb5f0fc1eba53da53","name":"Lija Athletic","association":"MLT","elo":null,"estimate":806},
  {"id":"3803f23afadde49386be","name":"Dingli Swallows","association":"MLT","elo":null,"estimate":806},
  {"id":"6cc85d750f39f8755df9","name":"Qormi","association":"MLT","elo":null,"estimate":806},
  {"id":"ab2b9d3311b0644225ee","name":"Qrendi","association":"MLT","elo":null,"estimate":806},
  {"id":"6cdb3fcbf53480f09c2a","name":"Victoria Hotspurs","association":"MLT","elo":null,"estimate":806},
  {"id":"775ea055ea0c5b707035","name":"Kirkop United","association":"MLT","elo":null,"estimate":806},
  {"id":"e6c9a289f97dc9db35cf","name":"Attard","association":"MLT","elo":null,"estimate":806},
  {"id":"ab2c30308cd3d1657420","name":"Msida St Joseph","association":"MLT","elo":null,"estimate":806},
  {"id":"33c23b1186f82bf5f85c","name":"Ta' Xbiex","association":"MLT","elo":null,"estimate":806},
  {"id":"72cc4b209820ad5455f0","name":"Mqabba","association":"MLT","elo":null,"estimate":806},
  {"id":"fe4738a42483280d5bb4","name":"Senglea Athletic","association":"MLT","elo":null,"estimate":806}
]
const malta=[maltese16[9],maltese16[14],maltese16[2],maltese16[7]]

export function amateurArchiveClubs(code:string,start:Start):Record<string,Club>{
  if(code==='HUN.AmateurCup')return Object.fromEntries(hungary.map(c=>[c.id,{...c}]))
  if(code!=='MLT.NationalCup'||start!=='2026-07-01')return {}
  // Victoria Hotspurs are in the July Challenge League. Reuse the opening
  // identities of the other fifteen without assigning a current league or Elo.
  return Object.fromEntries(maltese16.filter(c=>c!==malta[0]).map(c=>[c.id,{...c}]))
}

export function amateurFinals(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,declared?:RegistryField){
  const host=e.competition.split('.')[0],maltese=host==='MLT'
  const first=year===2025
  const required=maltese?4:2
  const field=first?(maltese?malta:hungary).map(c=>c.id):declared?.groups.flat()??[]
  // The January qualifiers were already admitted. Later decisions must
  // respect the linked season's promotions, relegations and parent clubs.
  const excluded=new Set<string>()
  if(!first){
    for(const [code,league] of current){
      if(!code.startsWith(host+'.'))continue
      const tier=Number(code.split('.')[1])
      if(tier>=1&&tier<=(maltese?2:3))for(const id of Object.keys(league.clubs))excluded.add(id)
    }
  }
  const eligible=(id:string)=>cal.clubs[id]?.association===host&&!cal.clubs[id].placeholder&&
    !excluded.has(id)&&!cal.input.options.reserveParents?.[id]&&seniorEntrant(cal.clubs[id],cal.input.options)
  if(field.length!==required||new Set(field).size!==required||!field.every(eligible)||
     !first&&declared?.groups.length!==1){
    e.deferred=true
    warning(e,maltese?'Awaiting a dated list of four qualifying semifinalists, including any eligible Gozo sides.':
      'Requires two published MLSZ regional finalists after national cup progress, division-gap wins and tie resolution.')
    return e
  }
  for(const id of field)cal.add(e,id)
  if(maltese&&first){
    if(!maltese16.every(c=>cal.clubs[c.id]?.association==='MLT'&&!cal.clubs[c.id].placeholder)){
      e.deferred=true
      warning(e,'Incomplete match-centre roster for the 2025/26 Amateur Cup.')
      return e
    }
    for(const c of maltese16)cal.add(e,c.id)
    const game=(stage:string,index:number,a:number,b:number,date:string,hg:number,ag:number,regulation?:[number,number],kicks?:[number,number])=>{
      const home=maltese16[a].id,away=maltese16[b].id
      const margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
      cal.game(e,{home,away,stage,date,tie:stage+'.'+index,leg:1,deciding:true,
        score:{hg,ag,...(regulation?{regulation}:{}),...(kicks?{kicks}:{})},source:'historical',
        publishedDate:true,publishedPairing:true,winner:margin>0?home:away},undefined,true)
    }
    game('R16',1,0,1,'2025-11-01',0,1)
    game('R16',2,2,3,'2025-11-02',4,0)
    game('R16',3,4,5,'2025-11-01',1,3)
    game('R16',4,6,7,'2025-11-01',1,5)
    game('R16',5,8,9,'2025-11-01',4,4,[3,3],[4,5])
    game('R16',6,10,11,'2025-11-02',3,2,[2,2])
    game('R16',7,12,13,'2025-11-01',3,1,[1,1])
    game('R16',8,14,15,'2025-11-02',2,1)
    game('QF',1,9,10,'2025-11-22',3,1)
    warning(e,'Match Centre last 16 and one quarterfinal score. Opening round omitted. The other three confirmed quarterfinal advances carry no assumed score or date.')
  }
  const archive=first&&cal.input.start==='2026-07-01'
  if(archive){
    const game=(stage:string,index:number,home:string,away:string,date:string,hg:number,ag:number,extra=false)=>
      cal.game(e,{home,away,stage,date,tie:stage+'.'+index,leg:1,deciding:true,neutral:true,
        score:{hg,ag,...(extra?{regulation:[0,0] as [number,number]}:{})},source:'historical',
        publishedDate:true,publishedPairing:true,winner:hg>ag?home:away},undefined,true).winner!
    if(maltese){
      const a=game('SF',1,field[0],field[1],'2026-04-14',1,0,true)
      const b=game('SF',2,field[2],field[3],'2026-04-15',1,4)
      e.champion=game('final',1,b,a,'2026-05-09',4,0)
    }else e.champion=game('final',1,field[0],field[1],'2026-05-09',2,0)
    e.complete=true
    warning(e,'Historical deciding stage of 2025/26. Earlier rounds omitted.')
    return e
  }
  const next=year+1
  let finalists=field
  if(maltese){
    warning(e,'Four semifinalists already admitted to the FA Trophy. Projected draw, dates and neutral grounds. Single matches with extra time and penalties.')
    const [a,b,c,d]=shuffle(field.slice().sort(),cal.input.seed,editionKey(e)+'/SF')
    const winners=cal.round(e,'SF',[{home:a,away:b},{home:c,away:d}],next+'-04-08',1,true)
    if(!winners)return e
    finalists=winners
  }else warning(e,'Single neutral MLSZ final after the Magyar Kupa eligibility decision. Date projected. Extra time then penalties.')
  if(!first)warning(e,'Provisional continuation from dated federation admissions. No additional European place.')
  const [home,away]=finalists
  const deciding=cal.game(e,{home,away,date:next+'-05-06',stage:'final',leg:1,tie:'final.1',neutral:true,
    deciding:true,...(!maltese&&first?{publishedPairing:true as const}:{})})
  if(deciding.winner){e.complete=true;e.champion=deciding.winner}
  return e
}
