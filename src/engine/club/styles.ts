import {variation,type Tactics,type TeamPlan} from '../management'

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
export function clubStyle(id:string){
  return names[Math.floor(variation('club-style/'+id)*names.length)%names.length]
}
export function startingPlan(id:string,plan:TeamPlan={}):TeamPlan{
  return {...plan,tactics:{...styles[clubStyle(id)],...plan.tactics}}
}
