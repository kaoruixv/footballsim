import {warning,editionKey,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// Irish FA fourth round in draw order. Index 1 is conditional in January.
// See research/cups160/junior.md for the conflicting records and cutoffs.
const teams:{id:string;name:string;parent?:string}[]=[
  {id:'a72f2115b2f1a8cfa323',name:"Ballynure OB"},
  {id:'9815ef6c885660fd5bf6',name:"Ards Reserves",parent:'87e5e56c2963373234be'},
  {id:'6fd933a03affe69d2f0d',name:"Belfast United"},
  {id:'f528d02dcdc6779efbea',name:"Dergview Reserves",parent:'4c88257f9868e9fe6e61'},
  {id:'610d0a17b47234a3128b',name:"Cleary Celtic"},
  {id:'fefe8831541a0e0cbc7b',name:"Holywood II",parent:'da6fc313f9a0434eb6e0'},
  {id:'154512dde76b0733ff84',name:"Crumlin Star II",parent:'4ba0ebe2596690cc01c0'},
  {id:'7e87a792dd747f8dd03c',name:"Enniskillen Rangers"},
  {id:'2387b71aeecd369ce25b',name:"Enniskillen Town United"},
  {id:'333e57ffdec2a9ea6bf4',name:"Ballycastle United"},
  {id:'ec14d0756eacf5c8cc84',name:"Foyle Wanderers"},
  {id:'3ee625a39586c0848177',name:"NFC Kesh"},
  {id:'82976af3f51ae7cbfb61',name:"Groomsport"},
  {id:'e95448f7d8147922b524',name:"Ardmore"},
  {id:'eeb9978bafdae70416e8',name:"Hill Street"},
  {id:'c5a30c51d6c3ad2c7c17',name:"Newhill"},
  {id:'1e4be3cecc07e7d887a7',name:"Kilrea United"},
  {id:'782178bd2fecc5033e52',name:"Limavady United U21",parent:'790efd1db42ff62765b8'},
  {id:'ca0eb8ca76fc2b550bb7',name:"Magheraveely"},
  {id:'512fad1bd9f6da9fb995',name:"Lisbellaw United"},
  {id:'0186d7daf6f2101dfa18',name:"Mountfield"},
  {id:'02dd3dd06a210dca44ea',name:"Clonard"},
  {id:'6d8d8e8aecda70fe3917',name:"Newry Celtic"},
  {id:'e0cfd04dff381d20c3ae',name:"Ballinamallard United Reserves",parent:'be3be9f409b933dfd888'},
  {id:'1ddb0b9417d72d669619',name:"Rathfriland Rangers Reserves",parent:'5ff342d206cdf8af9d68'},
  {id:'2cd7881693044b4bd041',name:"FC Antrim"},
  {id:'8ec38c221643dd32c453',name:"Rosario YC II"},
  {id:'25f7ba4da381b20159c2',name:"Killen Rangers"},
  {id:'c4bcf5b48264b2ce9cbe',name:"Sandy Hill"},
  {id:'ee0c9c5bf61be4740115',name:"Greencastle Rovers"},
  {id:'e4ae2410fce391b19161',name:"St James Swifts Reserves",parent:'r3-NIR.3-St%20James%20Swifts'},
  {id:'ed7be852402813a273d1',name:"Connor"},
]
const keys=teams.map(t=>t.id)
export const juniorParents=Object.fromEntries(teams.flatMap(t=>t.parent?[[t.id,t.parent]]:[]))

export function juniorGuests(start:Start):Record<string,Club>{
  return Object.fromEntries(teams.filter((_,i)=>start==='2026-07-01'||i!==1)
    .map(t=>[t.id,{id:t.id,name:t.name,association:'NIR',elo:null,estimate:1019}]))
}

export function juniorDates(start:Start,selected:boolean){
  if(!selected||start!=='2026-01-01')return []
  return Array.from({length:15},(_,i)=>({home:keys[2*i+2],away:keys[2*i+3],date:'2026-01-03'}))
}

type Result=[date:string,home:number,away:number,hg:number,ag:number,kicks?:[number,number]]
const ledger:Record<string,Result[]>={
  R32:[
    ["2026-01-03",16,17,2,0],
    ["2026-01-03",12,13,2,2,[4,3]],
    ["2026-01-03",31,30,4,3],
    ["2026-01-03",2,3,3,0],
    ["2026-01-10",20,21,4,0],
    ["2026-01-10",18,19,0,3],
    ["2026-01-10",14,15,0,1],
    ["2026-01-10",10,11,1,4],
    ["2026-01-10",8,9,3,1],
    ["2026-01-10",4,5,5,1],
    ["2026-01-17",27,26,0,3],
    ["2026-01-17",29,28,3,1],
    ["2026-01-17",25,24,1,2],
    ["2026-01-17",7,6,5,3],
    ["2026-01-17",23,22,5,0],
    ["2026-01-17",1,0,3,0]
  ],
  R16:[
    ["2026-02-07",26,29,2,2,[5,3]],
    ["2026-02-07",11,19,2,1],
    ["2026-02-07",15,8,0,3],
    ["2026-02-07",12,24,1,0],
    ["2026-02-07",4,7,2,3],
    ["2026-02-07",2,31,0,1],
    ["2026-02-07",23,1,0,1]
  ],
  QF:[
    ["2026-02-28",26,7,3,1],
    ["2026-02-28",12,8,0,4],
    ["2026-02-28",1,11,0,2]
  ],
  SF:[
    ["2026-03-25",26,31,2,0],
    ["2026-03-25",11,8,1,1,[4,5]]
  ],
  final:[
    ["2026-05-04",8,26,4,0]
  ]
}

export function juniorArchive(cal:Calendar,e:Edition){
  for(const id of keys)cal.add(e,id)
  for(const [stage,games] of Object.entries(ledger)){
    for(const [i,[date,h,a,hg,ag,kicks]] of games.entries()){
      const home=keys[h],away=keys[a]
      const margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
      if(!margin)throw Error('Junior Cup archive requires a tiebreak')
      const winner=margin>0?home:away
      cal.game(e,{home,away,stage,date,tie:stage+'.'+(i+1),leg:1,deciding:true,extraMinutes:20,
        neutral:stage==='SF'||stage==='final',source:'historical',winner,
        score:{hg,ag,...(kicks?{kicks}:{})},publishedPairing:true,publishedDate:true},undefined,true)
      if(stage==='final')e.champion=winner
    }
  }
  e.complete=true
  warning(e,'Irish FA round four onwards. Two unpublished results omitted on the Connor path. Shootout scores retained where reported.')
  return e
}

export function juniorCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2025
  const pairs=first?juniorDates(cal.input.start,true):packet?.groups.map(([home,away])=>({home,away}))??[]
  const clubs=pairs.flatMap(t=>[t.home,t.away])
  const upper=new Set(['NIR.1','NIR.2','NIR.3'].flatMap(c=>Object.keys(current.get(c)?.clubs??{})))
  if(!first&&(pairs.length!==16||packet?.groups.some(g=>g.length!==2)||new Set(clubs).size!==32||
    clubs.some(id=>cal.clubs[id]?.association!=='NIR'||cal.clubs[id].placeholder||upper.has(id)))){
    e.deferred=true
    warning(e,'Awaiting 16 published fourth-round ties between approved junior squads.')
    return e
  }
  if(first){
    cal.add(e,keys[0])
    warning(e,'Ballynure OB await confirmation of their third-round opponent. Only the 15 settled ties can be played. Advancement requires the missing entrant.')
  }
  for(const id of clubs)cal.add(e,id)
  const next=year+1
  const games=pairs.map(({home,away},i)=>cal.game(e,{home,away,stage:'R32',tie:'R32.'+(i+(first?2:1)),
    leg:1,date:next+'-01-03',deciding:true,extraMinutes:20,publishedPairing:true,...(first?{publishedDate:true as const}:{})},undefined,first))
  if(games.some(g=>!g.winner))return e
  if(first){
    e.deferred=true
    return e
  }
  let alive=games.map(g=>g.winner!)
  warning(e,'Junior Cup dates and subsequent draws projected. Two ten-minute periods then penalties. No European berth.')
  for(const [stage,date] of [['R16','02-07'],['QF','02-28'],['SF','03-25'],['final','05-04']]){
    const draw=shuffle(alive.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const ties=Array.from({length:draw.length/2},(_,i)=>({home:draw[2*i],away:draw[2*i+1]}))
    const games=ties.map((p,i)=>cal.game(e,{...p,stage,date:next+'-'+date,tie:stage+'.'+(i+1),leg:1,
      neutral:stage==='SF'||stage==='final',deciding:true,extraMinutes:20}))
    if(games.some(g=>!g.winner))return e
    alive=games.map(g=>g.winner!)
  }
  e.champion=alive[0]
  e.complete=true
  return e
}
