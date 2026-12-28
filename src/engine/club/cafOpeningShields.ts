import {season,warning,type Calendar} from './calendar'
import type {Pack,Start} from './types'

type Game=[stage:string,date:string,home:string,away:string,hg:number,ag:number,kicks?:[number,number]]
const archives:Record<string,{title:string;games:Game[]}>={
  'EGY.Supercup':{title:'Egyptian Super Cup',games:[
    ['SF','11-06','70f4030d7eb6ccd441a9','305b56e51fbc0c7ea194',2,1],
    ['SF','11-06','e8857211be2426d921c8','e0a3991feaa07032b618',0,0,[5,4]],
    ['third','11-09','305b56e51fbc0c7ea194','e0a3991feaa07032b618',2,1],
    ['final','11-09','70f4030d7eb6ccd441a9','e8857211be2426d921c8',2,0]
  ]},
  'TUN.Supercup':{title:'Tunisian Super Cup',games:[
    ['final','08-03','500532becce9d0aaf3f8','a19a4e1d2ae12edbefa8',1,0]
  ]},
  'TAN.Supercup':{title:'Community Shield',games:[
    ['final','09-16','ea933b75fce100270efd','1ed8d9db7a32c65e5a9e',1,0]
  ]}
}
export const cafOpeningShield=(code:string,start?:Start)=>start!=='2026-07-01'&&Object.hasOwn(archives,code)
export function cafOpeningShieldEntries(start:Start){
  return Object.entries(archives).filter(([code])=>cafOpeningShield(code,start)).map(([competition,d])=>({competition,title:d.title,season:season(2025),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))
}
export function cafOpeningShieldCup(cal:Calendar,p:Pack,year:number){
  const e=cal.open(p.competition,p.title,season(year),[])
  const games=archives[p.competition].games
  if(year!==2025||games.some(([, ,h,a])=>!cal.clubs[h]||!cal.clubs[a])){
    e.deferred=true;warning(e,'Opening archive only; future cup holders, wildcard selection or double-winner regulations unavailable. No trophy or CAF berth inferred.');return e
  }
  games.forEach(([stage,date,home,away,hg,ag,kicks],i)=>{
    const game=cal.game(e,{home,away,date:'2025-'+date,stage,tie:stage+'.'+i,leg:1,deciding:true,neutral:true,
      source:'historical',score:{hg,ag,...(kicks?{kicks}:{})},...(kicks?{directKicks:true}:{}),winner:(hg-ag||(kicks?kicks[0]-kicks[1]:0))>0?home:away},undefined,true)
    if(stage==='final')e.champion=game.winner
  })
  e.complete=!!e.champion
  return e
}
