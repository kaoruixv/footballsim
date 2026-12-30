import {warning,type Calendar} from './calendar'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// Palloliitto's two published brackets, top to bottom on the left then
// the right. Bracket positions link QFs to SFs; no fresh semifinal draw.
const regions='FIN.RegionsCup'
const squads:{id:string;name:string;parent?:string}[]=[
  {id:'7601c1218be1061e60c6',name:"IF Gnistan/M35",parent:'0f0f33fc3e8cae2cb931'},
  {id:'9b94c978b49943babcba',name:"FC Ylivieska"},
  {id:'e4cfa26dc0ce06c261c8',name:"PIF"},
  {id:'1c7624dbb10e4c4af369',name:"Töölön Taisto"},
  {id:'fe98019ae8efc3d790a9',name:"JPS"},
  {id:'0d7111ac857edc158eb0',name:"FC Futura"},
  {id:'65364b20b462512c91f3',name:"RoPo"},
  {id:'fc1e926f33ae7a06fcf9',name:"VJS/Akatemia",parent:'c3f2f29b98cbe56e1a61'},
  {id:'12a940f09bf546c1855b',name:"FC POHU/CJ United"},
  {id:'dff8e799fd913a959ed3',name:"TamFu"},
  {id:'8d5f6254fbf1f6b5883c',name:"TPS 2",parent:'a437c6e21224a8a4d80e'},
  {id:'ef592a213e0102f4c4c3',name:"MuurY"},
  {id:'62b02dd902f097d31e09',name:"Kaskö IK"},
  {id:'a6eaafe4b7d74eb1d424',name:"LappBK"},
  {id:'593bb9b207e88ea02b3c',name:"FC Germania"},
  {id:'acd0371b1c004bfb3a84',name:"KyPa"},
]
export const finnishParents=Object.fromEntries(squads.flatMap(t=>t.parent?[[t.id,t.parent]]:[]))

export function finnishGuests(code:string,start:Start):Record<string,Club>{
  if(start!=='2026-07-01')return {}
  const entries=code===regions?squads.slice(0,8):squads.slice(8)
  return Object.fromEntries(entries.map(({id,name})=>[id,{id,name,association:'FIN',elo:null,estimate:1079}]))
}

type Quarter={day:string;score?:[number,number];kicks?:[number,number]}
const records:Record<string,Quarter[]>={
  'FIN.RegionsCup':[
    {day:'06-28',score:[3,2]},
    {day:'06-17',score:[1,1],kicks:[4,3]},
    {day:'06-07',score:[1,0]},
    {day:'06-27',score:[0,1]}
  ],
  'FIN.RootsCup':[
    {day:'06-06',score:[3,0]},
    {day:'06-27',score:[1,1],kicks:[3,1]},
    {day:'06-23',score:[1,2]},
    {day:'07-04'}
  ]
}

export function finnishDates(start:Start,selected:boolean){
  if(!selected||start!=='2026-07-01')return []
  return [{home:squads[14].id,away:squads[15].id,date:'2026-07-04'}]
}

export function finnishCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2026&&cal.input.start==='2026-07-01'
  const roots=e.competition==='FIN.RootsCup'
  const groups=first?Array.from({length:4},(_,i)=>squads.slice((roots?8:0)+2*i,(roots?8:0)+2*i+2).map(t=>t.id)):packet?.groups??[]
  const ids=groups.flat()
  const higher=new Set<string>()
  for(const [code,league] of current)if(/^FIN\.[1-4](\.|$)/.test(code))for(const id of Object.keys(league.clubs))higher.add(id)
  const parents=ids.map(id=>cal.input.options.reserveParents?.[id]??id)
  if(groups.length!==4||groups.some(g=>g.length!==2)||new Set(parents).size!==8||
    ids.some(id=>cal.clubs[id]?.association!=='FIN'||cal.clubs[id].placeholder||higher.has(id))){
    e.deferred=true
    warning(e,'Awaiting four official quarterfinals in bracket order, certified from the Suomen Cup with annual amateur eligibility and no rematches.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  warning(e,'Quarterfinals in bracket order. Direct penalties in all Roots ties and Regions quarterfinals. Regions semifinals and final use extra time. No UEFA place.')
  if(!first)warning(e,'Admission from dated draw. Projected windows. Team, division and player restrictions require federation approval each season.')
  const matches=groups.map(([home,away],i)=>{
    const tie:Quarter=first?records[e.competition][i]:{day:'06-27'}
    const [hg,ag]=tie.score??[0,0]
    const kicks=tie.kicks
    const margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
    return cal.game(e,{home,away,stage:'QF',tie:'QF.'+(i+1),leg:1,date:year+'-'+tie.day,deciding:true,
      directKicks:true,publishedPairing:true,...(first?{publishedDate:true as const}:{}),
      ...(tie.score?{source:'historical' as const,score:{hg,ag,...(kicks?{kicks}:{})},winner:margin>0?home:away}:{})},undefined,first)
  })
  if(matches.some(g=>!g.winner))return e
  const semis=cal.round(e,'SF',[{home:matches[0].winner!,away:matches[1].winner!},
    {home:matches[2].winner!,away:matches[3].winner!}],year+'-08-08',1,false,roots)
  if(!semis)return e
  const champ=cal.round(e,'final',[{home:semis[0],away:semis[1]}],year+(roots?'-09-05':'-09-04'),1,true,roots)?.[0]
  if(champ){e.complete=true;e.champion=champ}
  return e
}
