import {warning,editionKey,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// Irish FA round three in published order. See research/cups160/niIntermediate.md. Resolve all six open positions
// from November results. The order carries no bracket rights after R32.
type Registration={id:string;name:string;guest?:boolean;parent?:string}
const teams:Registration[]=[
  {id:'70bdc39100fcaaa323d9',name:'Desertmartin',guest:true},
  {id:'4b49a808d966b28ff3a1',name:'Dundonald',guest:true},
  {id:'9ed01330fab309721e04',name:'Ballymacash Rangers'},
  {id:'e7dbf4f8cb6de09f2cef',name:'Dunmurry YM',guest:true},
  {id:'5b4677b841833c17c8aa',name:'East Belfast',guest:true},
  {id:'c80ce83c222b13067b64',name:'Dromara Village',guest:true},
  {id:'0a4cee082b81f589482d',name:'Cliftonville Olympic',guest:true,parent:'21d86aa8e2edc46ff059'},
  {id:'ec49df6ba94d7b293b1f',name:'Sirocco Works',guest:true},
  {id:'12d6caabac6f4d73f7e1',name:'Coleraine Reserves',guest:true,parent:'842b1526b3cf1e9cbd6c'},
  {id:'5ff342d206cdf8af9d68',name:'Rathfriland Rangers'},
  {id:'b3e785f1b80db2751127',name:'Crewe United',guest:true},
  {id:'r3-NIR.3-St%20James%20Swifts',name:'St James Swifts'},
  {id:'ba1d5784684ed1bcc088',name:'Islandmagee',guest:true},
  {id:'2ba634f36637e3ffa1f3',name:'Oxford Sunnyside'},
  {id:'b0965d6c2758a5b8bc71',name:'Kilmore Rec.',guest:true},
  {id:'f97b536671a0e95525c2',name:'Crumlin United',guest:true},
  {id:'5e8eb02e64eb32e65009',name:'Lisburn Rangers',guest:true},
  {id:'4c88257f9868e9fe6e61',name:'Dergview'},
  {id:'be29e63f1f2d86e5829b',name:'Moyola Park'},
  {id:'00deb15145d01cba44c8',name:'Dromore Amateurs',guest:true},
  {id:'470f4b69e3020eb4f3c1',name:'Seagoe',guest:true},
  {id:'14d94e8cf92770f17ec7',name:'Newtowne',guest:true},
  {id:'1aa2ddfebeb489f5ce29',name:'St Mary’s (Newtownabbey)',guest:true},
  {id:'d08cc1e8d511854760ff',name:'Ballyclare Comrades'},
  {id:'35aa9222558dd7827664',name:'St Mary’s YC',guest:true},
  {id:'da6fc313f9a0434eb6e0',name:'Holywood',guest:true},
  {id:'12ba703b769a16cf003e',name:'Ballymoney United',guest:true},
  {id:'4ba0ebe2596690cc01c0',name:'Crumlin Star',guest:true},
  {id:'a22d421a67926486b1aa',name:'Strabane Athletic'},
  {id:'dcbda1e1327434e8fa00',name:'Wellington Rec.',guest:true},
  {id:'debcb60346911492f87f',name:'Malachians',guest:true},
  {id:'64c7f887863887dc7cb5',name:'Comber Rec.',guest:true},
]

export const intermediateParents=Object.fromEntries(teams.flatMap(t=>t.parent?[[t.id,t.parent]]:[]))

export function intermediateGuests():Record<string,Club>{
  const extra:Record<string,Club>={}
  for(const entry of teams){
    if(!entry.guest)continue
    // January NIR.3 participation estimate. Never present it as observed Elo.
    extra[entry.id]={id:entry.id,name:entry.name,association:'NIR',elo:null,estimate:1019}
  }
  return extra
}

type Tie={home:string;away:string}
const january=Array.from({length:16},(_,i)=>({home:teams[2*i].id,away:teams[2*i+1].id,date:'2026-01-24'}))

export function intermediateDates(start:Start,selected:boolean){
  return selected&&start==='2026-01-01'?january:[]
}

// Archive at July only. Zero-based team indices identify the home or away
// entrant of the original January draw, never an assumed fixed winner path.
type Result=[date:string,home:number,away:number,hg:number,ag:number,kicks?:[number,number],regulation?:[number,number]]
const past:Record<string,Result[]>={
  R32:[
    ['2026-01-24',0,1,2,1],['2026-01-24',2,3,6,4],['2026-01-24',4,5,6,2],
    ['2026-01-24',6,7,1,1,[4,2]],['2026-01-31',8,9,1,5],['2026-01-24',10,11,1,2],
    ['2026-01-24',12,13,2,1],['2026-01-24',14,15,2,2,[4,2]],['2026-01-24',16,17,5,0],
    ['2026-01-24',18,19,11,0],['2026-01-24',20,21,2,3,undefined,[2,2]],['2026-01-23',22,23,1,7],
    ['2026-01-24',25,24,2,1],['2026-01-24',26,27,0,3],['2026-01-24',28,29,5,2],['2026-01-31',30,31,0,5]
  ],
  R16:[
    ['2026-02-14',31,2,1,0],['2026-02-14',27,16,4,2],['2026-02-14',0,9,1,4],
    ['2026-02-14',12,14,2,0],['2026-02-14',18,6,4,1],['2026-02-14',11,23,3,2],
    ['2026-02-21',21,4,1,5],['2026-02-21',28,25,4,1]
  ],
  QF:[
    ['2026-03-14',31,9,2,3],['2026-03-14',4,12,3,2],
    ['2026-03-14',11,18,0,2],['2026-03-14',28,27,3,3,[4,3],[3,3]]
  ],
  SF:[['2026-04-01',18,27,2,2,[4,5],[2,2]],['2026-04-01',9,4,1,0,undefined,[0,0]]],
  final:[['2026-04-21',27,9,3,1]]
}

function history(cal:Calendar,e:Edition){
  let players=teams.map(t=>t.id)
  for(const [stage,ties] of Object.entries(past)){
    const live=new Set(players)
    const advanced:string[]=[]
    for(const [i,[date,h,a,hg,ag,kicks,regulation]] of ties.entries()){
      const home=teams[h].id,away=teams[a].id
      const margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
      if(!margin||!live.delete(home)||!live.delete(away))throw Error('Invalid Intermediate Cup archive: '+stage)
      const winner=margin>0?home:away
      cal.game(e,{home,away,stage,date,tie:stage+'.'+(i+1),leg:1,deciding:true,extraMinutes:20,
        neutral:stage==='SF'||stage==='final',source:'historical',winner,
        score:{hg,ag,...(kicks?{kicks}:{}),...(regulation?{regulation}:{})},publishedPairing:true,publishedDate:true},undefined,true)
      // Irish FA decision after the quarterfinal: Strabane were removed for
      // an ineligible player. Keep their on-field shootout win in the ledger.
      advanced.push(stage==='QF'&&winner===teams[28].id?teams[27].id:winner)
    }
    if(live.size)throw Error('Incomplete Intermediate Cup archive: '+stage)
    players=advanced
  }
  e.complete=true
  e.champion=players[0]
  warning(e,'2025/26 from round three. Strabane Athletic won the shootout but were expelled for an ineligible player. Crumlin Star were reinstated.')
  return e
}

export function intermediateCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2025
  const sides:Tie[]=first?january:packet?.groups.map(([home,away])=>({home,away}))??[]
  const clubs=sides.flatMap(t=>[t.home,t.away])
  const upper=new Set(['NIR.1','NIR.2'].flatMap(code=>Object.keys(current.get(code)?.clubs??{})))
  if(sides.length!==16||(!first&&packet?.groups.some(g=>g.length!==2))||new Set(clubs).size!==32||
    clubs.some(id=>cal.clubs[id]?.association!=='NIR'||cal.clubs[id].placeholder||(!first&&upper.has(id)))){
    e.deferred=true
    warning(e,'Awaiting 16 published third-round ties between approved intermediate squads. Registration is annual.')
    return e
  }
  for(const id of clubs)cal.add(e,id)
  if(first&&cal.input.start==='2026-07-01')return history(cal,e)
  warning(e,'First drawn club hosts before neutral semifinals. Final at Windsor Park by default. Level after 90: two ten-minute periods, then penalties.')
  if(first)warning(e,'Third round published for 24 January at 13:30. Later draws and dates projected.')
  if(!first)warning(e,'Provisional continuation from dated Intermediate Cup admissions. No senior UEFA berth.')
  const next=year+1
  const play=(stage:string,pairs:Tie[],date:string,neutral:boolean,fixed=false)=>{
    const matches=pairs.map(({home,away},i)=>cal.game(e,{home,away,stage,tie:stage+'.'+(i+1),leg:1,date,neutral,
      deciding:true,extraMinutes:20,...(stage==='R32'?{publishedPairing:true as const}:{}),
      ...(fixed?{publishedDate:true as const}:{})},undefined,fixed))
    if(matches.every(g=>g.winner))return matches.map(g=>g.winner!)
  }
  let alive=play('R32',sides,next+'-01-24',false,first)
  for(const [stage,date] of [['R16','02-14'],['QF','03-14'],['SF','04-01'],['final','05-05']]){
    if(!alive)return e
    const draw=shuffle(alive.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const pairs=Array.from({length:draw.length/2},(_,i)=>({home:draw[2*i],away:draw[2*i+1]}))
    alive=play(stage,pairs,next+'-'+date,stage==='SF'||stage==='final')
  }
  if(alive){e.champion=alive[0];e.complete=true}
  return e
}
