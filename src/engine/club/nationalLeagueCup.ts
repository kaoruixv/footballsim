import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Edition} from './types'

const qualifiers=[
  '0e4129cebf813163fe65', // Boreham Wood FC
  '9dce37ca7d404fd8393f', // Boston United FC
  '1bc31265f994a86c2720', // Brackley Town FC
  '6ba75df9ad257e2804b4', // Braintree Town FC
  '33e01a61d336c36ba544', // FC Halifax Town
  '0d40dc0bdd1ef711d40a', // Tamworth FC
  'e9773494dfbb60861e9f', // Truro City FC
]
export const hammersAcademy={id:'ed8453386d3093abf2f8',parent:'c5c1d5e209df37930a02',name:'West Ham United U21'}

export function nationalLeagueCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>){
  const academy=hammersAcademy.id
  if(year!==2025||!qualifiers.every(id=>current.get('ENG.5')?.clubs[id])||
     !cal.clubs[academy]||cal.input.options.reserveParents?.[academy]!==hammersAcademy.parent){
    e.deferred=true
    warning(e,'Invitation-only field. Requires confirmed senior clubs and invited development squads for this edition.')
    return e
  }
  warning(e,'December group qualifiers. The knockout pairings, host draw and dates are projected. Earlier group scores omitted.')
  let field=[...qualifiers,academy]
  for(const [stage,on] of [['QF','01-27'],['SF','02-24'],['final','03-24']]){
    const bag=shuffle(field.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const ties=Array.from({length:bag.length/2},(_,i)=>{
      const home=bag[2*i],away=bag[2*i+1]
      return home===academy?{home:away,away:home}:{home,away}
    })
    const winners=cal.round(e,stage,ties,'2026-'+on,1,false,true)
    if(!winners)return e
    field=winners
  }
  e.complete=true
  e.champion=field[0]
  return e
}
