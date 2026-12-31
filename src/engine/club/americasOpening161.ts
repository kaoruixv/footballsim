import {editionKey,warning,type Calendar} from './calendar'
import {roundRobin} from './formats'
import {playMatch,shuffle} from './match'
import type {Edition,Pack,Pairing,Score} from './types'

// Persist the opt-in on the opening pack, not the global engine policy:
// already serialized saves keep their original strict opening behavior.
export const projectedOpening161=(p?:Pack)=>p?.start==='2026-07-01'&&p.rules?.openingProjection==='americas-v1'
export const projectionWarning161='Opening standings include rating-based simulated results for missing pre-start matches. These are projections, not historical scores.'

type OpeningGame=Pairing&{stage:string;counts:true;score:Score}

// Never register projections with Calendar.game: they initialize standings
// only, without match history, player statistics, form or Elo settlements.
export function projectOpeningPairs(cal:Calendar,e:Edition,stage:string,pairs:Pairing[],neutral=false):OpeningGame[]{
  if(pairs.length)warning(e,projectionWarning161)
  return pairs.map(({home,away},i)=>{
    const id='opening-projection/'+stage+'/'+home+'/'+away+'/'+i
    const result=playMatch({home,away,id,stage,date:cal.input.start,counts:true,source:'scheduled',neutral},
      cal.clubs,cal.input.seed,editionKey(e)+'/'+id)
    return {home,away,stage,counts:true,score:result.score!}
  })
}

// These opening fields have no verified score ledger. The unplayed part of
// the same round-robin template is already in the calendar; only its omitted
// pre-anchor pairings contribute to the projected opening classification.
export function projectMissingRounds(cal:Calendar,e:Edition,field:string[],legs:number,stage:string){
  const remaining=new Map<string,number>()
  for(const f of e.fixtures.filter(f=>f.counts&&f.stage===stage)){
    const k=f.home+'/'+f.away
    remaining.set(k,(remaining.get(k)??0)+1)
  }
  const pairs=roundRobin(shuffle(field.slice().sort(),cal.input.seed,editionKey(e)+stage),legs).flat().filter(f=>{
    const k=f.home+'/'+f.away,n=remaining.get(k)??0
    if(n){remaining.set(k,n-1);return false}
    return true
  })
  return projectOpeningPairs(cal,e,stage,pairs)
}
