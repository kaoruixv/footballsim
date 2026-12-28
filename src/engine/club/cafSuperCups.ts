import {season,warning,type Calendar} from './calendar'
import type {Edition,Pack,Start} from './types'

const definitions={
  'ANG.Supercup':{title:'Supertaça de Angola',past:['Petro de Luanda','Kabuscorp SC'],date:'09-13',score:[3,1],july:['Petro de Luanda','Wiliete SC'],neutral:true},
  'ALG.Supercup':{title:'Supercoupe d’Algérie',past:['MC Alger','USM Alger'],date:'01-17',july:['MC Alger','USM Alger'],neutral:true},
  'GHA.Supercup':{title:'Champion of Champions',past:['Bibiani Gold Stars','Asante Kotoko FC'],date:'08-31',score:[0,1],july:['Medeama SC','Nations FC'],neutral:false}
} as const
type Code=keyof typeof definitions
export const cafShield=(code:string)=>Object.hasOwn(definitions,code)
export function cafShieldEntries(start:Start){
  return Object.entries(definitions).map(([competition,d])=>({competition,title:d.title,
    season:season(start==='2026-01-01'?2025:2026),status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))
}

export function cafShieldCup(cal:Calendar,p:Pack,year:number,previous:Map<string,Edition>){
  const def=definitions[p.competition as Code],host=p.competition.split('.')[0]
  const e=cal.open(p.competition,p.title,season(year),[])
  const league=previous.get(host+'.1'),cup=previous.get(host+'.Cup')
  const name=(n:string)=>Object.values(cal.clubs).find(c=>c.association===host&&c.name===n)?.id
  const july=year===2026&&cal.input.start==='2026-07-01'
  const ids=year===2025?def.past.map(name):july?def.july.map(name):[league?.champion,cup?.champion]
  if(ids.length!==2||!ids[0]||!ids[1]||ids[0]===ids[1]){
    e.deferred=true;warning(e,'Verified league and cup winners required; no unverified double-winner fallback or replacement entrant.');return e
  }
  if(year===2025&&'score' in def){
    const [hg,ag]=def.score
    const game=cal.game(e,{home:ids[0],away:ids[1],stage:'final',tie:'final',leg:1,deciding:true,neutral:def.neutral,
      date:'2025-'+def.date,source:'historical',score:{hg,ag},winner:hg>ag?ids[0]:ids[1]},undefined,true)
    e.champion=game.winner;e.complete=true;return e
  }
  const date=host==='ALG'?year+1+'-'+def.date:year+'-'+def.date
  // 2025 Algerian final pairing and date were published in November.
  // 2026/27 entrants are established by prior sporting titles; its date is not.
  if(year!==2025)warning(e,'Projected date and tie procedure. No CAF qualification berth awarded for the super cup.')
  const game=cal.game(e,{home:ids[0],away:ids[1],stage:'final',tie:'final',leg:1,deciding:true,neutral:def.neutral,
    date,...(year===2025?{publishedPairing:true,publishedDate:true}:{})})
  e.champion=game.winner;e.complete=!!e.champion
  return e
}
