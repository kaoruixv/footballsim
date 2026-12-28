import raw from './northAmericanCups.json'
import type {Catalogue,Pack,Start} from '../../club/contract'
import type {CupRule,Score} from './types'

export type CupGame={home:string;away:string;date:string;id:string;stage:string;hg?:number;ag?:number;kicks?:Score['kicks']}
export type CupField={clubs:{id:string;name:string;association:string;group:string}[];games:CupGame[]}
const fields=raw as unknown as Record<string,CupField>
const titles:Record<string,string>={'USA.Cup':'U.S. Open Cup','CAN.Cup':'Canadian Championship','USA.USLCup':'USL Cup'}
export function northAmericanCupRule(code:string):CupRule|undefined{
  return Object.hasOwn(fields,code)?{calendar:'summer',from:[],rounds:[]}:undefined
}
export function northAmericanCupPack(start:Start,code:string):Pack|undefined{
  const f=fields[code]
  if(!f)return
  // Pin all entrant IDs and only the evidence visible at the chosen anchor.
  // January uses the final retrospective field and opening draw as a projection.
  const games:CupGame[]=f.games.filter(g=>g.date<start||code==='USA.USLCup'||g.stage==='R1'||g.stage==='preliminary')
    .map(({hg,ag,kicks,...g})=>g.date<start&&hg!==undefined?{...g,hg,ag,kicks}:g)
  const results=games.filter(g=>g.hg!==undefined).map(g=>({id:g.id,home:g.home,away:g.away,date:g.date,hg:g.hg!,ag:g.ag!,kicks:g.kicks,counts:true}))
  return {competition:code,title:titles[code],season:'2026',tier:null,status:results.length?'provisional_results':'retrospective_membership_only',
    start,releaseReady:false,source:'reviewed regional cup membership and results',rules:{northAmericanCup:{clubs:f.clubs,games}},
    clubs:Object.fromEntries(f.clubs.map(({group,...c})=>[c.id,{...c,elo:null}])),estimates:{},results,details:[],
    scheduled:games.filter(g=>g.date>=start).map((g,i)=>({home:g.home,away:g.away,date:g.date,round:i+1}))}
}
export function northAmericanCupEntries(start:Start):Catalogue['competitions']{
  return Object.keys(fields).map(code=>{
    const p=northAmericanCupPack(start,code)!
    return {competition:code,title:p.title,season:p.season,tier:null,status:p.status,teams:Object.keys(p.clubs).length,
      results:p.results.length,elo:0,ties:0,members:Object.values(p.clubs).map(({id,name})=>({id,name}))}
  })
}
