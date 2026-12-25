import type {HistoricalPlayer,PlayerPosition} from '../types'
import records from './historical/nationalSelections.csv?raw'
import {readSheet,requireNation} from './catalogue'

// Supplemental squad records are separate from the verified senior career index.
// A team sheet is evidence of selection, never an inferred debut or retirement.
type Observation=HistoricalPlayer & {years:number[], olympic:boolean}
let index:Map<string,Observation[]>|undefined
function load(){
  const groups=new Map<string,Observation[]>()
  readSheet('nationalSelections.csv',records,'nation,id,name,position,birth,years,appearances',
    ([nationId,id,name,unit,dob,dates,games],at)=>{
      requireNation(nationId,at)
      const years=dates.split('|').map(Number)
      if(!['GK','DF','MF','FW'].includes(unit)||!years.every(Number.isInteger)||!name)
        throw new Error('Invalid squad evidence '+at)
      const olympic=id.startsWith('ol')
      const pool=groups.get(nationId)??[]
      pool.push({nationId,id,name,position:unit as PlayerPosition,birthDate:dob==='-'?undefined:dob,
        years,olympic,eraStart:years[0],eraEnd:years.at(-1)!,
        rating:Math.min(79,57+Math.round(4*Math.log1p(Number(games)))),source:'reconstructed'})
      groups.set(nationId,pool)
    })
  return groups
}

export function additionalPlayers(members:string[],year:number,olympic:boolean){
  if(year<1904||year>2030)return []
  const groups=index??=load()
  return members.flatMap(id=>groups.get(id)??[]).filter(p=>{
    if(p.id.startsWith('y17_')||p.id.startsWith('y20_')){
      return olympic&&year>=1992&&year>=p.eraStart&&year-p.eraStart<=5&&!!p.birthDate&&
        year-Number(p.birthDate.slice(0,4))>=16
    }
    if(olympic&&p.olympic)return p.years.includes(year)
    // Modern Olympics may draw age-eligible senior internationals. Unknown
    // dates cannot prove U23 eligibility. Earlier amateur rules stay separate.
    if(olympic&&(year<1992||!p.birthDate))return false
    // Early Olympic teams provide national selections before the World Cup.
    // Later amateur and age-restricted squads stay in their own competition.
    if(p.olympic&&p.eraEnd>1928)return false
    if(p.years.includes(year))return true
    if(p.birthDate){
      const age=year-Number(p.birthDate.slice(0,4))
      if(age<16||age>(p.position==='GK'?40:36))return false
    }
    if(year>=2025&&year>=p.eraEnd){
      const recent=p.eraEnd>=2024 || p.eraEnd===2023&&year<=2026
      return recent&&year>=p.eraStart
    }
    // Project only from nearby editions or within a recorded national career.
    return p.years.some(y=>Math.abs(y-year)<=2)
  }).sort((a,b)=>Number(b.years.includes(year))-Number(a.years.includes(year)))
}
