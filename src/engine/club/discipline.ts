import type { Fixture } from './types'
import { check,randomFor } from './match'
import { editionKey, type Calendar } from './calendar'
import type { Edition } from './types'

type Card = {teamId:string; type:string; secondYellow?:boolean}

// A second caution already has a yellow in the 5B report. Count the
// dismissal as three including that caution, a straight red as three more.
export function cardPoints(cards:Card[],id:string) {
  return cards.filter(c=>c.teamId===id).reduce((n,c)=>n+(c.type==='YELLOW'?1:c.secondYellow?2:3),0)
}

export function discipline(cal:Calendar,e:Edition,phase:Fixture[],field:string[],override?:Record<string,number>) {
  if(override) {
    check(field.every(id=>Number.isSafeInteger(override[id]) && override[id]>=0),'Incomplete disciplinary totals')
    return override
  }
  const totals:Record<string,number>=Object.fromEntries(field.map(id=>[id,0]))
  for(const f of phase) {
    if(!f.score) continue
    if(f.date<cal.input.start) return undefined
    for(const id of [f.home,f.away]) {
      if(f.players?.cards) totals[id]+=cardPoints(f.players.cards,id)
      else {
        // Separate from the score stream and independent of display detail.
        const roll=randomFor(cal.input.seed,editionKey(e)+'/'+f.id+'/discipline/'+id)
        for(let i=0;i<10;i++) if(roll()<.2) totals[id]++
        if(roll()<.04) totals[id]+=3
      }
    }
  }
  return totals
}
