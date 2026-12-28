import {simulationRandom} from './simulationContext'
import {onPitch,type MatchLineup} from './lineups'
import {tacticsAt,intensity,gridFeatures,gridRole,roles,position,type TeamPlan} from './management'
import {fitsRole} from './roleAssignment'
import type {PlayerPosition} from '../types'

function units(plan:MatchLineup,minute:number){
  const selection=plan.selection!
  const {sheet,reference}=selection
  const t=tacticsAt(sheet,minute),geometry=gridFeatures(sheet.grid,sheet.formation,sheet.roleGrid)
  const score={GK:0,DF:0,MF:0,FW:0},count={...score}
  for(const p of onPitch(plan,minute)){
    const pos:PlayerPosition=p.position
    const natural=(p as typeof selection.squad[number]).natural
    const appearance=plan.appearances.find(a=>a.playerId===p.id)!
    // Pre-role club saves used only the primary unit, even if the pinned
    // roster already carried observations for a secondary role.
    const inPosition=natural===pos||(plan.naturalOnly!==false&&pos!=='GK'&&p.recordedRoles&&appearance.role&&fitsRole(p,appearance.role))
    const elapsed=minute-appearance.on
    const fatigue=Math.max(0,elapsed-40)*.085*intensity(sheet,minute)
    score[pos]+=p.rating-reference[pos]-(inPosition?0:pos==='GK'?32:12)-fatigue
    count[pos]++
  }
  const avg=(pos:PlayerPosition)=>Math.max(-25,Math.min(10,score[pos]/(count[pos]||1)))
  return {t,geometry,attack:.006*avg('FW')+.004*avg('MF'),defense:.006*avg('DF')+.004*avg('GK'),
    ...shapeTerms(count)}
}

function shapeTerms(count:{DF:number;MF:number;FW:number}){
  return {shape:(count.FW-2)*.029-(count.DF-4)*.024,mid:count.MF-4}
}

function teamUnits(plan:TeamPlan,minute:number){
  const formation=plan.formation??'4-4-2'
  const slots=plan.grid?.map(gridRole)??roles(formation)
  const count={GK:0,DF:0,MF:0,FW:0}
  for(const role of slots)count[position(role)]++
  return {
    t:tacticsAt({formation,captain:'',...plan},minute),
    geometry:gridFeatures(plan.grid,formation),attack:0,defense:0,...shapeTerms(count)
  }
}

function modifiers(sides:ReturnType<typeof units>[],minute=45,refined=false){
  return sides.map(({t,attack,shape,mid,geometry},i)=>{
    const rival=sides[1-i],o=rival.t
    // More bodies forward and quicker play open both ends. The value of
    // pressure, possession and counter runs depends on the opposing setup.
    const openness=.065*(t.mentality+o.mentality)+.035*(t.tempo+o.tempo)+shape+rival.shape
      -.018*(t.possession+o.possession)-.014*(t.counter+o.counter)
    const matchup=.042*(t.counter*o.line-o.counter*t.line)+.028*(t.pressing*o.possession-o.pressing*t.possession)
      +.018*(t.width*rival.mid-o.width*mid)+.013*(t.possession*mid-o.possession*rival.mid)
      +.017*(t.line+o.line)+.014*(t.width+o.width)+.018*(t.pressing+o.pressing)
    if(refined){
      // Pressing wins territory against short passing, at the cost of late
      // defensive exposure. Counterattacks need space; a low block denies it.
      // These corrections are symmetric and bounded, including empty XI plans.
      const late=Math.max(0,minute-50)/70
      const pressCost=.035*Math.max(0,t.pressing)*late
      const counterSpace=.025*(t.counter*o.line-o.counter*t.line)
      const widthFit=.018*(t.width-o.width)*(mid-rival.mid)/4
      const risk=.025*(Math.max(0,t.mentality)+Math.max(0,t.line)-Math.max(0,o.mentality)-Math.max(0,o.line))
      const shapeRisk=.055*(geometry.depth-rival.geometry.depth)
      const interaction=matchup*.70+counterSpace+widthFit-risk-shapeRisk
      return Math.max(.65,Math.min(1.40,1+attack-rival.defense+openness*.75+interaction-pressCost
        +.035*(geometry.width-rival.geometry.width)+.035*(geometry.central-rival.geometry.central)))
    }
    return Math.max(.55,Math.min(1.55,1+attack-rival.defense+openness+matchup
      +.045*geometry.width+.08*geometry.depth-.07*rival.geometry.cover+.04*geometry.central
      +.04*(geometry.depth+rival.geometry.depth)))
  })
}

// Condition goal times on the same intervals used for the joint score.
export function scoringExposure(plans:MatchLineup[], base:number[],random=simulationRandom, fallback?:TeamPlan[],refined=false) {
  const exits=plans.map(p=>p.appearances.filter(a=>a.off!==undefined&&!p.incidents.some(e=>e.kind==='substitution'&&e.playerId===a.playerId)).map(a=>a.off!))
  const advanced=!!plans[0]?.selection
  const changes=advanced?plans.flatMap(p=>[46,76,p.selection!.sheet.switchAt??1,...p.appearances.map(a=>a.on)]):[]
  if(fallback)for(const plan of fallback)changes.push(plan.switchAt??1)
  const starts=[...new Set([1,...exits.flat(),...changes,...(refined?[46,76]:[])])].filter(m=>m>0&&m<=90).sort((a,b)=>a-b)
  function ratesAt(minute:number) {
    if(fallback){
      // A missing XI still has a team plan. Do not fabricate player ratings or events.
      const sides=fallback.map(plan=>teamUnits(plan,minute))
      return modifiers(sides,minute,refined).map((factor,i)=>factor*base[i])
    }
    const short=exits.map(times=>times.filter(m=>m<=minute).length)
    const mult=advanced?modifiers(plans.map(p=>units(p,minute)),minute,refined):[1,1]
    return base.map((value,side)=>value*.86**short[side]*1.14**short[1-side]*mult[side])
  }
  const segments=starts.map((start,i)=>{
    const duration=(starts[i+1]??91)-start
    return {start,duration,rates:ratesAt(start+Math.floor((duration-1)/2))}
  })
  const regulation=base.map((_,side)=>segments.reduce((n,s)=>n+s.rates[side]*s.duration/90,0))
  function minute(side:number){
    let target=random()*regulation[side]*90
    for(const s of segments){
      const weight=s.duration*s.rates[side]
      if(target<weight)return s.start+Math.floor(target/s.rates[side])
      target-=weight
    }
    return 90
  }
  const extraRates=()=>advanced||fallback?ratesAt(105):segments[segments.length-1].rates
  function chanceMinute(side:number,duration:number){
    const extra=Math.max(0,duration-90)
    if(extra&&random()*(regulation[side]*90+extraRates()[side]*extra)>=regulation[side]*90)
      return 91+Math.floor(random()*extra)
    return minute(side)
  }
  return {regulation,minute,chanceMinute,get extra(){return extraRates()}}
}
