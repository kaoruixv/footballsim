import {nationalBirth} from './nationalBirth'
import type {HistoricalPlayer,PlayerPosition} from '../types'
import records from './historical/nationalSelections.csv?raw'
import {readSheet,requireNation} from './catalogue'

// Supplemental squad records are separate from the verified senior career index.
// A team sheet is evidence of selection, never an inferred debut or retirement.
type Observation=HistoricalPlayer & {years:number[], olympic:boolean}
let supplemental:Map<string,string>|undefined
export function supplementalName(id:string){
  if(!supplemental){
    supplemental=new Map()
    for(const pool of (index??=load()).values())for(const row of pool)supplemental.set(row.id,row.name)
  }
  return supplemental.get(id)
}
let index:Map<string,Observation[]>|undefined
function load(){
  const ids=new Set<string>()
  const groups=new Map<string,Observation[]>()
  readSheet('nationalSelections.csv',records,'nation,id,name,position,birth,years,appearances',
    ([nationId,id,name,unit,dob,dates,games],at)=>{
      requireNation(nationId,at)
      const years=dates.split('|').map(Number)
      if(!['GK','DF','MF','FW'].includes(unit)||!years.every(Number.isInteger)||!name)
        throw new Error('Invalid squad evidence '+at)
      if(ids.has(id)||!/^(ns\d+_[a-z_]+|(?:rs|rg|pr|cs|eaXI)_[a-z0-9_]+|nft(?:95624|95626|94470|94578|95758)|nt\d+|bh_[a-z0-9_]+_\d+|y(?:17|20)_\d{4}_[a-z_]+_\d+|(?:ol|af|ca|as|gc|eu|wc|cc|un|ec|ea|ar|pk)\d{4}_(?:[a-z0-9_]+_)?\d+)$/.test(id)||
        years.some(y=>y<1902||y>2026)||/^[., -]|[0-9?]|^(unknown|reserve |player |tbd$)/i.test(name))
        throw new Error('Unidentified selection '+id+' at '+at)
      if(dob!=='-'&&(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||!Number.isFinite(Date.parse(dob))||
        new Date(dob).toISOString().slice(0,10)!==dob))throw new Error('Invalid birth date at '+at)
      ids.add(id)
      const olympic=id.startsWith('ol')
      const pool=groups.get(nationId)??[]
      pool.push({nationId,id,name,position:unit as PlayerPosition,birthDate:dob==='-'?nationalBirth(id):dob,
        years,olympic,eraStart:years[0],eraEnd:years.at(-1)!,
        rating:Math.min(79,57+Math.round(4*Math.log1p(Number(games)))),source:'reconstructed'})
      groups.set(nationId,pool)
    })
  return groups
}

export function observationDistance(p:HistoricalPlayer,year:number){
  if(!('years' in p)||!Array.isArray(p.years))return 0
  return Math.min(...p.years.map((y:number)=>Math.abs(y-year)))
}
export function additionalPlayers(members:string[],year:number,olympic:boolean){
  if(year<1904||year>2030)return []
  const groups=index??=load()
  return members.flatMap(id=>groups.get(id)??[]).filter(p=>{
    if(p.id.startsWith('y17_')||p.id.startsWith('y20_')){
      return olympic&&year>=1992&&year>=p.eraStart&&year-p.eraStart<=5&&!!p.birthDate&&
        year-Number(p.birthDate.slice(0,4))>=16
    }
    if(p.olympic){
      // A genuine amateur or youth selection can support a neighbouring
      // simulated Olympic edition. Age restrictions are applied by the caller.
      if(olympic){
        if(p.years.includes(year))return true
        if(year>=1992)return p.eraStart>=1992&&!!p.birthDate&&year>p.eraStart&&year-p.eraStart<=4
        return p.eraStart<1992&&Math.abs(year-p.eraStart)<=2
      }
      // Before the U23 era these were adult representatives. Their names
      // can fill a senior simulation shortage without implying a senior cap.
      if(p.eraEnd>=1992)return false
    }
    // A senior record does not prove amateur status or a youth birth date.
    if(olympic&&(year<1992||!p.birthDate))return false
    if(p.years.includes(year))return true
    if(p.birthDate){
      const age=year-Number(p.birthDate.slice(0,4))
      if(age<16||age>(p.position==='GK'?40:36))return false
    }
    if(year>=2025&&year>=p.eraEnd){
      const recent=p.eraEnd>=2024 || p.eraEnd===2023&&year<=2026
      return recent&&year>=p.eraStart
    }
    // Bridge dated observations of the same player and association. Longer
    // extrapolations require a birth date and are lower priority than nearby facts.
    return year>p.eraStart&&year<p.eraEnd ||
      p.years.some(y=>Math.abs(y-year)<=(p.birthDate?4:2))
  })
}
