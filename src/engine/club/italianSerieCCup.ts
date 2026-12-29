import {type Calendar, editionKey, warning} from './calendar'
import {shuffle} from './match'
import type {Edition,Pack,Start} from './types'
import type {RegistryField} from './registryRules'

type Editions=Map<string,Edition>
const divisions=['ITA.3.a','ITA.3.b','ITA.3.c']
// Lega Pro 19/CIT and 20/CIT, published 12 and 16 December 2025.
const semifinals=[
  {home:'f91cd92099fc04df2fd6',away:'8239f12778a2f758086c'}, // Ternana – Potenza
  {home:'9749a2177b301ae5b3ae',away:'cfde06f645bdf08c28cf'}  // Renate – Latina
]
// Coppa Italia draw of 24 June 2026. Registered Serie C sides enter the
// second round, including previous Serie C cup champion Potenza.
const julyByes=['f6de6d790bd0fdacc3b2','d93b1a645c905729355a','193f2562484a8ec8dc72','8239f12778a2f758086c']

export function italianReservations(start:Start,packs:Pack[]){
  if(start!=='2026-01-01'||!packs.some(p=>p.competition==='ITA.SerieCCup'))return []
  return semifinals.flatMap(({home,away})=>[
    {home,away,date:'2026-01-14'},
    {home:away,away:home,date:'2026-01-28'}
  ])
}

function knockout(cal:Calendar,e:Edition,ids:string[],stage:string,date:string,seed?:string){
  const field=shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  // Once drawn the protected club is always at home in the second round.
  const games=Array.from({length:field.length/2},(_,i)=>{
    const home=field[2*i],away=field[2*i+1]
    return away===seed?{home:away,away:home}:{home,away}
  })
  return cal.round(e,stage,games,date,1,false,true)
}

function publishedSemis(cal:Calendar,e:Edition){
  const winners:string[]=[]
  const legs=semifinals.map(({home,away},i)=>{
    const shared={tie:'SF.'+(i+1),stage:'SF',publishedPairing:true as const,publishedDate:true as const}
    return cal.game(e,{...shared,home,away,date:'2026-01-14',leg:1,deciding:false},undefined,true)
  })
  for(const [i,first] of legs.entries()){
    const second=cal.game(e,{home:first.away,away:first.home,tie:first.tie,stage:'SF',leg:2,firstLeg:first.id,
      date:'2026-01-28',deciding:true,publishedPairing:true,publishedDate:true},first,true)
    if(second.winner)winners[i]=second.winner
  }
  if(winners[0]&&winners[1])return winners
}

export function italianSerieCCup(cal:Calendar,e:Edition,year:number,current:Editions,_prior:Editions,declared?:RegistryField){
  // The host of the combined promotion playoff also carries opponents
  // from the other two gironi in edition.clubs. Membership is the table.
  const memberLists=divisions.map(code=>{
    const league=current.get(code)
    if(!league)return []
    return league.table?.map(row=>row.club)??Object.keys(league.clubs)
  })
  const ids=memberLists.flat()
  const active=new Set(ids)
  const opening=year===2025
  const valid=(id:string)=>active.has(id)&&cal.clubs[id]?.association==='ITA'&&!cal.clubs[id].placeholder
  let finalists:string[]|undefined
  if(opening){
    const entrants=semifinals.flatMap(pair=>[pair.home,pair.away])
    if(!entrants.every(valid)){
      e.deferred=true
      warning(e,'Requires the four published semifinalists. No replacement selected.')
      return e
    }
    for(const id of entrants)cal.add(e,id)
    warning(e,'December 2025 semifinal draw and calendar. Earlier rounds omitted. Semifinal A winner hosts the first leg of the final.')
    finalists=publishedSemis(cal,e)
  }else{
    const byeGroup=declared?.groups.length===1?declared.groups[0]:undefined
    const national=Object.keys(current.get('ITA.Cup')?.clubs??{}).filter(id=>active.has(id))
    const byes=byeGroup??(year===2026&&cal.input.start==='2026-07-01'?julyByes:national)
    if(memberLists.some(row=>row.length!==20)||active.size!==60||!ids.every(valid)||
      byes.length!==4||new Set(byes).size!==4||!byes.every(valid)){
      e.deferred=true
      warning(e,'Requires all three current Serie C divisions and four distinct Serie C clubs admitted to Coppa Italia.')
      return e
    }
    for(const club of ids)cal.add(e,club)
    warning(e,'Provisional dates, regional pools and draws. Coppa Italia participants join in round two. Serie C promotion playoffs are modelled separately.')
    // Provisional geography follows the current north/centre/south division
    // order, with exactly fourteen first-round clubs per regional section.
    const pool=memberLists.flatMap((group,i)=>shuffle(group.filter(id=>!byes.includes(id)).sort(),cal.input.seed,editionKey(e)+'/area/'+i))
    const quarterfinalists:string[]=[]
    for(const [i,seed] of byes.entries()){
      const zone=String.fromCharCode(65+i)
      const winners=knockout(cal,e,pool.slice(i*14,i*14+14),'R1-'+zone,year+'-08-23')
      if(!winners)continue
      const last16=knockout(cal,e,[...winners,seed],'R32-'+zone,year+'-10-28',seed)
      if(!last16)continue
      const last8=knockout(cal,e,last16,'R16-'+zone,year+'-11-25')
      if(last8)quarterfinalists.push(...last8)
    }
    if(quarterfinalists.length!==8)return e
    const last4=knockout(cal,e,quarterfinalists,'QF',year+'-12-10')
    if(!last4)return e
    const draw=shuffle(last4.slice().sort(),cal.input.seed,editionKey(e)+'/SF')
    finalists=cal.round(e,'SF',[{home:draw[0],away:draw[1]},{home:draw[2],away:draw[3]}],(year+1)+'-01-14',2,false,false,(year+1)+'-01-28')
  }
  if(!finalists)return e
  const [home,away]=finalists
  const seasonEnd=year+1
  const first=cal.game(e,{home,away,stage:'final',leg:1,tie:'final.1',date:seasonEnd+'-03-18',deciding:false,
    ...(opening?{publishedDate:true as const}:{})},undefined,opening)
  const second=cal.game(e,{home:away,away:home,stage:'final',leg:2,tie:'final.1',firstLeg:first.id,
    date:seasonEnd+'-04-01',deciding:true,...(opening?{publishedDate:true as const}:{})},first,opening)
  if(second.winner){e.champion=second.winner;e.complete=true}
  return e
}
