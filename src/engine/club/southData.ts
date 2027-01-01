import raw from './south.json'
import {playableSouthLower} from './americas161Codes'
import opening from '../../../research/domestic150/south-opening.json'
import type {LeagueRule,Start} from './types'
import type {Pack,Catalogue} from '../../club/contract'

export const south:Record<string,{clubs:Record<string,{name:string;group:string|null}>;estimates:Record<Start,Record<string,number>>;results:Pack['results']}>=raw
export const names:Record<string,string>={ARG:'Argentina',COL:'Colombia',CHI:'Chile',URU:'Uruguay',ECU:'Ecuador',PAR:'Paraguay',PER:'Peru',BOL:'Bolivia',VEN:'Venezuela'}
const titles:Record<string,string[]>={
  ARG:['Liga Profesional','Primera Nacional','Copa Argentina','Supercopa Argentina','Trofeo de Campeones'],
  COL:['Liga BetPlay','Torneo BetPlay','Copa Colombia','Superliga de Colombia'],
  CHI:['Liga de Primera','Primera B','Copa Chile','Supercopa de Chile','Copa de la Liga'],
  URU:['Liga AUF Uruguaya','Segunda División','Copa AUF Uruguay','Supercopa Uruguaya'],
  ECU:['LigaPro Serie A','Serie B','Copa Ecuador','Supercopa Ecuador'],
  PAR:['División de Honor','División Intermedia','Copa Paraguay','Supercopa Paraguay'],
  PER:['Liga 1','Liga 2','Copa de la Liga','Supercopa Peruana'],
  BOL:['División Profesional','Copa Simón Bolívar','Copa Bolivia'],
  VEN:['Liga FUTVE','Liga FUTVE 2','Copa Venezuela']
}
export const southCups=Object.entries(titles).flatMap(([host,list])=>list.slice(2).map((title,i)=>({
  competition:host+'.'+['Cup','SuperCup',host==='ARG'?'Trophy':'LeagueCup'][i],title,
  season:'2026',status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0
})))
export const southTop=(code:string)=>!!south[code]&&code.endsWith('.1')
export const southRules:Record<string,LeagueRule>=Object.fromEntries(Object.entries(south).map(([code,f])=>
  [code,{calendar:'summer',size:Object.keys(f.clubs).length,opens:code.endsWith('.2')?'07-01':'01-20',closes:'12-20',provisional:true}]))
export function southPack(start:Start,code:string):Pack|undefined{
  const f=south[code]
  if(!f)return
  const [host,t]=code.split('.'),tier=Number(t)
  const results=start==='2026-07-01'?structuredClone(f.results):[]
  const sources:Record<string,string>={...opening.sources,BOL2:'https://es.wikipedia.org/wiki/Copa_Sim%C3%B3n_Bol%C3%ADvar_2026_%28Bolivia%29'}
  return {competition:code,title:titles[host][tier-1],season:'2026',tier,start,releaseReady:false,
    status:results.length?'provisional_results':'retrospective_membership_only',source:'reviewed research membership',
    rules:{sources:[sources[host+t]],note:'I1 retrospective field. I2 non-staged estimates only. Future formats and licensing provisional.'},
    clubs:Object.fromEntries(Object.entries(f.clubs).map(([id,{name}])=>[id,{id,name,association:host,elo:null}])),
    estimates:{...f.estimates[start]},results,details:[]}
}
export function southEntries(start:Start):Catalogue['competitions']{
  return Object.keys(south).filter(code=>southTop(code)||playableSouthLower.has(code)).map(code=>{
    const p=southPack(start,code)!
    return {competition:code,title:p.title,season:p.season,tier:p.tier,status:p.status,teams:Object.keys(p.clubs).length,
      results:p.results.length,elo:0,ties:0,members:Object.values(p.clubs).map(({id,name})=>({id,name}))}
  })
}
