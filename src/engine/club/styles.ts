import {choices,variation,type Tactics,type TeamPlan} from '../management'

// Simulated identities, stable across seasons and independent of club rating.
export const styles:Record<string,Tactics>={
  'Balanced':{},
  'High press':{pressing:1,line:1,tempo:1},
  'Quick counters':{counter:1,possession:-1,line:-1},
  'Possession':{possession:1,tempo:-1},
  'Low block':{mentality:-1,line:-1,width:-1,pressing:-1},
  'Wide attack':{mentality:1,width:1,tempo:1}
}
const names=Object.keys(styles)
const controls=Object.keys(choices) as (keyof Tactics)[]
export function styleName(t:Tactics){
  return names.find(k=>controls.every(field=>(styles[k][field]??0)===(t[field]??0)))??'Custom'
}

export function preset(name:string):Tactics{
  return Object.fromEntries(controls.map(field=>[field,styles[name][field]??0]))
}

export function clubStyle(id:string){
  return names[Math.floor(variation('club-style/'+id)*names.length)%names.length]
}
// Automatic kickoff sheets are read-only historical data. Share just the
// six presets, including across structured clones and IndexedDB writes.
const defaults=Object.fromEntries(names.map(name=>[name,Object.freeze({tactics:Object.freeze({...styles[name]})})]))
export function startingPlan(id:string,plan?:TeamPlan):TeamPlan&{tactics:Tactics} {
  const style=clubStyle(id)
  return plan?{...plan,tactics:{...styles[style],...plan.tactics}}:defaults[style]
}
