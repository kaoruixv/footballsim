import {warning,type Calendar} from './calendar'
import type {Edition} from './types'
import {reserveTeam} from './reserveRules'

// DFB Kompassmodell. Pack keys are stable save references. The four
// continuing slots stand for the new groups, not fixed state borders.
import {regionalliga} from './federations'
export const transitionQuotas=[15,16,17,14,14] as const
export function transitionRegions(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>) {
  const third=leagues.get('GER.3')
  if(cal.input.settings['GER.3']==='database-only'||!third?.complete||!regionalliga.every(code=>leagues.get(code)?.complete))return
  const groups=regionalliga.slice(0,4)
  const targets=new Map(groups.map(code=>[code,[] as string[]]))
  const entrants:string[]=[]
  for(const [i,code] of regionalliga.entries()){
    const e=leagues.get(code)!
    // Exclude promoted clubs and any mandatory reserve demotions first.
    const remaining=e.table!.map(r=>r.club).filter(id=>fields.get(code)?.includes(id))
    entrants.push(...remaining.slice(0,transitionQuotas[i]))
    for(const club of remaining.slice(transitionQuotas[i]))e.movements.push({club,kind:'relegation',target:'GER.5'})
  }
  const incoming=third.movements.filter(m=>m.kind==='relegation'&&regionalliga.includes(m.target))
  entrants.push(...incoming.map(m=>m.club))
  const reserve=(id:string)=>reserveTeam(cal.clubs[id],cal.input.options)
  // Dated club locations and travel distances are unavailable. Prefer
  // explicit assignments and the previous region, then balance vacancies.
  entrants.sort((a,b)=>Number(reserve(b))-Number(reserve(a)))
  for(const id of entrants){
    const prior=groups.find(code=>fields.get(code)?.includes(id))
    const preferred=cal.input.options.regions?.[id]??prior
    const available=groups.filter(g=>targets.get(g)!.length<20)
    const capped=available.filter(g=>!reserve(id)||targets.get(g)!.filter(reserve).length<7)
    const choices=capped.length?capped:available
    const dest=choices.includes(preferred??'')?preferred!:
      choices.sort((a,b)=>targets.get(a)!.length-targets.get(b)!.length)[0]
    targets.get(dest)!.push(id)
    const move=incoming.find(m=>m.club===id)
    if(move)move.target=dest
  }
  for(const [code,ids] of targets)fields.set(code,ids)
  fields.set('GER.4.bayern',[])
  warning(third,'Regionalliga transition uses the DFB qualifying quotas. Regional assignments are provisional.')
}
