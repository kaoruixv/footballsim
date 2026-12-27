// Dated R3 additions. Registry research candidates are not automatically
// playable: runtime entries must have an explicit builder and data contract.
import opening from './registry-opening.json'
import type {CupRule,Fixture,Pairing,Pack,Start} from './types'

type Candidate={title:string;calendar:'summer'|'winter';from:string[];category:'league-cup'|'supercup'|'specialist'}
export const registryCompetitions:Record<string,Candidate>={
  'NIR.LeagueCup':{title:'BetMcLean Cup',calendar:'winter',from:['NIR.1','NIR.2'],category:'league-cup'},
  'POR.LeagueCup':{title:'Taça da Liga',calendar:'winter',from:['POR.1','POR.2'],category:'league-cup'},
  'FIN.LeagueCup':{title:'Liigacup',calendar:'summer',from:['FIN.1'],category:'league-cup'},
  'NED.Supercup':{title:'Johan Cruijff Schaal',calendar:'winter',from:['NED.1','NED.Cup'],category:'supercup'},
  'IRL.PresidentsCup':{title:"President’s Cup",calendar:'summer',from:['IRL.1','IRL.Cup'],category:'supercup'},
  'FRA.Supercup':{title:'Trophée des Champions',calendar:'winter',from:['FRA.1','FRA.Cup'],category:'supercup'},
  'ITA.Supercup':{title:'Supercoppa Italiana',calendar:'winter',from:['ITA.1','ITA.Cup'],category:'supercup'},
  'ENG.EFLTrophy':{title:'EFL Trophy',calendar:'winter',from:['ENG.1','ENG.3','ENG.4'],category:'specialist'},
}
export type RegistryField={source:string;knownBy:string;groups:string[][]}
export type RegistryOpening={knownBy:string;start:string;season:string;sources:string[];
  matches?: (Pairing&Partial<Pick<Fixture,'date'|'stage'>>)[];groups?:string[][];academies?:{id:string;parent:string;name:string}[]}
const openings=opening as Record<string,RegistryOpening>
export function registryOpening(code:string,start:Start,label?:string){
  const key=code==='POR.LeagueCup'?code+(start==='2026-01-01'?'-JAN':'-JUL'):code
  const row=openings[key]
  return row&&row.start===start&&row.knownBy<=start&&(!label||row.season===label)?row:undefined
}
export function registryRule(code:string):CupRule|undefined{
  const row=registryCompetitions[code]
  return row?{special:true,generated:true,from:row.from,calendar:row.calendar,rounds:[]}:undefined
}
export function registryEntries(start:Start){
  const year=start==='2026-01-01'?2025:2026
  return Object.entries(registryCompetitions).map(([competition,c])=>({competition,title:c.title,season:c.calendar==='summer'?'2026':year+'-'+String(year+1).slice(-2),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))
}
// The Calendar reserves already published fixtures before scheduling leagues.
// No date is reserved for a draw where only pairings or groups were published.
export function registryReservations(start:Start,packs:Pack[],nativeNorway=false){
  return packs.flatMap(p=>{
    if(!registryCompetitions[p.competition]&&!(nativeNorway&&p.competition==='NOR.Cup'))return []
    return (registryOpening(p.competition,start,p.season)?.matches??[]).filter((m):m is Pairing&{date:string}=>!!m.date&&m.date>=start)
  })
}
export function registryAcademies(start:Start,packs:Pack[]){
  if(!packs.some(p=>p.competition==='ENG.EFLTrophy'))return []
  return registryOpening('ENG.EFLTrophy',start)?.academies??[]
}
