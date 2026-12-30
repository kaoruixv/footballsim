// Dated R3 additions. Registry research candidates are not automatically
// playable: runtime entries must have an explicit builder and data contract.
import {westAsiaEntries,singaporeOpening} from './westAsia160'
import {italianReservations} from './italianSerieCCup'
import {stateAvailable,stateDates,stateEntries} from './germanStates160'
import {finnishDates} from './finnish160'
import {juniorDates} from './irishJunior160'
import {australiaDates} from './australia160'
import {vaseDates} from './faVase160'
import {intermediateDates} from './irishIntermediate160'
import {welshEntries,welshDates} from './welshSecondTier'
import {singaporeEntries} from './singapore160'
import {vietnamOpening} from './vietnamCups'
import {southeastEntries,southeastDates} from './southeast160'
import {africa160Entries} from './africa160'
import {hammersAcademy} from './nationalLeagueCup'
import {trophyDivisions} from './faTrophy'
import {europeanLeagueCups,scottishReservations} from './europeanLeagueCups'
import {europeanShields,europeanShieldReservations} from './europeanShields'
import {shieldDates} from './worldShields'
import {qatarOpening} from './qatarCup'
import {emiratesOpening} from './emiratesCup'
import {brazilOpening} from './brazilCup'
import opening from './registry-opening.json'
import type {CupRule,Fixture,Pairing,Pack,Start} from './types'

type Candidate={title:string;calendar:'summer'|'winter';from:string[];category:'league-cup'|'supercup'|'specialist'|'national'}
export const originalRegistry:Record<string,Candidate>={
  'NIR.LeagueCup':{title:'BetMcLean Cup',calendar:'winter',from:['NIR.1','NIR.2'],category:'league-cup'},
  'POR.LeagueCup':{title:'Taça da Liga',calendar:'winter',from:['POR.1','POR.2'],category:'league-cup'},
  'FIN.LeagueCup':{title:'Liigacup',calendar:'summer',from:['FIN.1'],category:'league-cup'},
  'NED.Supercup':{title:'Johan Cruijff Schaal',calendar:'winter',from:['NED.1','NED.Cup'],category:'supercup'},
  'IRL.PresidentsCup':{title:"President’s Cup",calendar:'summer',from:['IRL.1','IRL.Cup'],category:'supercup'},
  'FRA.Supercup':{title:'Trophée des Champions',calendar:'winter',from:['FRA.1','FRA.Cup'],category:'supercup'},
  'ITA.Supercup':{title:'Supercoppa Italiana',calendar:'winter',from:['ITA.1','ITA.Cup'],category:'supercup'},
  'ENG.EFLTrophy':{title:'EFL Trophy',calendar:'winter',from:['ENG.1','ENG.3','ENG.4'],category:'specialist'},
}
export const registryCompetitions:Record<string,Candidate>={
  ...originalRegistry,
  ...stateEntries,
  'CYP.LowerCup':{title:'Cyprus Third Division and STOK Cup',calendar:'winter',from:['CYP.3','CYP.4'],category:'specialist'},
  'ESP.FederacionCup':{title:'Copa Federación',calendar:'winter',from:['ESP.1','ESP.2','ESP.3.1','ESP.3.2','ESP.4.1','ESP.4.2','ESP.4.3','ESP.4.4','ESP.4.5','ESP.Cup'],category:'specialist'},
  'NIR.IntermediateCup':{title:'McComb’s Coach Travel Intermediate Cup',calendar:'winter',from:['NIR.1','NIR.2','NIR.3'],category:'specialist'},
  'EST.SmallCup':{title:'Väikesed karikavõistlused',calendar:'summer',from:['EST.4','EST.5.se','EST.5.nw'],category:'specialist'},
  'HUN.AmateurCup':{title:'Amatőr Kupa',calendar:'winter',from:['HUN.1'],category:'specialist'},
  'MLT.NationalCup':{title:'BOV Amateur Cup',calendar:'winter',from:['MLT.1'],category:'specialist'},
  'QAT.QatarCup':{title:'Qatar Cup',calendar:'winter',from:['QAT.1'],category:'specialist'},
  'VIE.Cup':{title:'Cúp Quốc gia',calendar:'winter',from:['VIE.1','VIE.2'],category:'national'},
  'VIE.Supercup':{title:'Siêu cúp Quốc gia',calendar:'winter',from:['VIE.1','VIE.Cup'],category:'supercup'},
  'FIJ.Supercup':{title:'Champion vs Champion',calendar:'summer',from:['FIJ.1'],category:'supercup'},
  'VEN.SuperCup':{title:'Supercopa de Venezuela',calendar:'summer',from:['VEN.1','VEN.Cup'],category:'supercup'},
  ...europeanLeagueCups,
  ...europeanShields,
  ...africa160Entries,
  ...southeastEntries,
  ...welshEntries,
  ...singaporeEntries,
  ...westAsiaEntries,
  'MAS.Supercup':{title:'Piala Sumbangsih',calendar:'winter',from:['MAS.1'],category:'supercup'},
  'MAS.Cup':{title:'Piala Malaysia',calendar:'winter',from:['MAS.1'],category:'national'},
  'BRA.Cup':{title:'Copa do Brasil',calendar:'summer',from:['BRA.1','BRA.2'],category:'national'},
  'CHN.Cup':{title:'Chinese FA Cup',calendar:'summer',from:['CHN.1','CHN.2','CHN.3'],category:'national'},
  'BRA.Supercup':{title:'Supercopa Rei',calendar:'summer',from:['BRA.1','BRA.Cup'],category:'supercup'},
  'MEX.Supercup':{title:'Campeón de Campeones',calendar:'winter',from:['MEX.1'],category:'supercup'},
  'CHN.Supercup':{title:'Chinese FA Super Cup',calendar:'summer',from:['CHN.1','CHN.Cup'],category:'supercup'},
  'KOR.Supercup':{title:'K League Super Cup',calendar:'summer',from:['KOR.1','KOR.Cup'],category:'supercup'},
  'UAE.Cup':{title:'President’s Cup',calendar:'winter',from:['UAE.1','UAE.2'],category:'national'},
  'QAT.Cup':{title:'Amir Cup',calendar:'winter',from:['QAT.1','QAT.2'],category:'national'},
  'ITA.SerieCCup':{title:'Coppa Italia Serie C',calendar:'winter',from:['ITA.3.a','ITA.3.b','ITA.3.c','ITA.Cup'],category:'specialist'},
  'ENG.NationalLeagueCup':{title:'National League Cup',calendar:'winter',from:['ENG.1','ENG.5'],category:'specialist'},
  'FIN.RegionsCup':{title:'Miesten Regions Cup',calendar:'summer',from:[],category:'specialist'},
  'FIN.RootsCup':{title:'Miesten Roots Cup',calendar:'summer',from:[],category:'specialist'},
  'NIR.JuniorCup':{title:'fonaCAB Craig Stanfield Junior Cup',calendar:'winter',from:['NIR.1','NIR.2','NIR.3'],category:'specialist'},
  'AUS.Cup':{title:'Hahn Australia Cup',calendar:'summer',from:[],category:'national'},
  'ENG.FAVase':{title:'Isuzu FA Vase',calendar:'winter',from:[],category:'specialist'},
  'ENG.FATrophy':{title:'FA Trophy',calendar:'winter',from:trophyDivisions,category:'specialist'},
}
export const newDomesticCup=(code:string)=>Object.hasOwn(registryCompetitions,code)&&!Object.hasOwn(originalRegistry,code)
export type RegistryField={source:string;knownBy:string;groups:string[][]}
export function knownRegistryField(value:RegistryField|undefined,start:Start):value is RegistryField{
  if(!value?.source?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(value.knownBy)||value.knownBy>start)return false
  const known=new Date(value.knownBy+'T00:00:00Z')
  if(!Number.isFinite(+known)||known.toISOString().slice(0,10)!==value.knownBy)return false
  return Array.isArray(value.groups)&&value.groups.every(g=>Array.isArray(g)&&g.every(id=>typeof id==='string'))
}
export type RegistryOpening={knownBy:string;start:string;season:string;sources:string[];
  matches?: (Pairing&Partial<Pick<Fixture,'date'|'stage'>>)[];groups?:string[][];academies?:{id:string;parent:string;name:string}[]}
const datedOpenings:Record<string,RegistryOpening>={
  ...opening as Record<string,RegistryOpening>,
  'VIE.Cup':vietnamOpening,'SGP.Cup':singaporeOpening,'QAT.Cup':qatarOpening,'UAE.Cup':emiratesOpening,'BRA.Cup':brazilOpening
}
export function registryOpening(code:string,start:Start,label?:string):RegistryOpening|undefined{
  const key=code==='POR.LeagueCup'?code+(start==='2026-01-01'?'-JAN':'-JUL'):code
  const row=datedOpenings[key]
  return row&&row.start===start&&row.knownBy<=start&&(!label||row.season===label)?row:undefined
}
function registryAvailable(code:string,start?:Start){
  if(Object.hasOwn(southeastEntries,code))return start!=='2026-07-01'
  if(code==='ENG.NationalLeagueCup')return start!=='2026-07-01'
  if(code==='WAL.SecondTierCup')return start!=='2026-07-01'
  if(code==='CYP.LowerCup'||code==='VIE.Cup')return start!=='2026-07-01'
  if(code==='EST.SmallCup'||code==='LUX.Supercup'||code==='VEN.SuperCup'||code==='FIJ.Supercup')return start==='2026-07-01'
  if(code==='JOR.Cup'||code==='MAS.Cup'||code==='MAS.Supercup'||code.startsWith('SGP.'))return start!=='2026-07-01'
  if(code==='TUN.Supercup')return start==='2026-07-01'
  if(code==='UAE.Cup'||code==='QAT.Cup')return start!=='2026-07-01'
  if(Object.hasOwn(stateEntries,code))return stateAvailable(code,start)
  if(code==='AUS.Cup')return start==='2026-07-01'
  if(code==='BRA.Cup'||code.startsWith('CHN.'))return start!=='2026-01-01'
  return true
}
export function registryRule(code:string,start?:Start):CupRule|undefined{
  if(!registryAvailable(code,start))return
  const row=registryCompetitions[code]
  const from=code==='MLT.NationalCup'&&start==='2026-01-01'?['MLT.3','MLT.4']:row?.from
  return row?{special:true,generated:true,from,calendar:row.calendar,rounds:[]}:undefined
}
export function registryEntries(start:Start){
  const year=start==='2026-01-01'?2025:2026
  return Object.entries(registryCompetitions).filter(([id])=>registryAvailable(id,start)).map(([competition,c])=>({competition,title:c.title,season:c.calendar==='summer'?'2026':year+'-'+String(year+1).slice(-2),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0}))
}
// The Calendar reserves already published fixtures before scheduling leagues.
// No date is reserved for a draw where only pairings or groups were published.
export function registryReservations(start:Start,packs:Pack[],nativeNorway=false){
  return [
    ...stateDates(start,packs.map(p=>p.competition)),
    ...finnishDates(start,packs.some(p=>p.competition==='FIN.RootsCup')),
    ...australiaDates(start,packs.some(p=>p.competition==='AUS.Cup')),
    ...juniorDates(start,packs.some(p=>p.competition==='NIR.JuniorCup')),
    ...vaseDates(start,packs.some(p=>p.competition==='ENG.FAVase')),
    ...intermediateDates(start,packs.some(p=>p.competition==='NIR.IntermediateCup')),
    ...welshDates(start,packs),
    ...southeastDates(start,packs),
    ...italianReservations(start,packs),
    ...europeanShieldReservations(start,packs),
    ...packs.flatMap(p=>shieldDates(p.competition,start)),
    ...scottishReservations(start,packs),
    ...packs.flatMap(p=>{
      if(!registryCompetitions[p.competition]&&!(nativeNorway&&p.competition==='NOR.Cup'))return []
      return (registryOpening(p.competition,start,p.season)?.matches??[]).filter((m):m is Pairing&{date:string}=>!!m.date&&m.date>=start)
    })
  ]
}
export function registryAcademies(start:Start,packs:Pack[]){
  const efl=packs.some(p=>p.competition==='ENG.EFLTrophy')?registryOpening('ENG.EFLTrophy',start)?.academies??[]:[]
  const invited=packs.some(p=>p.competition==='ENG.NationalLeagueCup')&&start==='2026-01-01'
  return invited?[...efl,hammersAcademy]:efl
}
