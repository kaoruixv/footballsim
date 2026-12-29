import {warning,type Calendar} from './calendar'
import {seniorEntrant} from './reserveRules'
import {singaporeOpening,westAsiaCup} from './westAsia160'
import type {RegistryField} from './registryRules'
import type {Edition,Pack,Start} from './types'

type Editions=Map<string,Edition>
export const singaporeEntries={
  'SGP.Supercup':{title:'Community Shield',calendar:'winter' as const,from:['SGP.1','SGP.Cup'],category:'supercup' as const}
}

export function singaporeReservations(start:Start,packs:Pack[]){
  return start===singaporeOpening.start&&packs.some(p=>p.competition==='SGP.Cup')?singaporeOpening.matches:[]
}

export function singaporeCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField):Edition {
  if(e.competition==='SGP.Cup')return westAsiaCup(cal,e,year,current,prior,declared)
  const defer=(reason:string)=>{e.deferred=true;warning(e,reason);return e}
  if(cal.input.start!==singaporeOpening.start)return defer('Requires the January Singapore league snapshot.')
  const eligible=(id:string)=>cal.clubs[id]?.association==='SGP'&&!cal.clubs[id].placeholder&&seniorEntrant(cal.clubs[id],cal.input.options)
  let winner:string|undefined
  if(year===2025){
    // Both sides also contested the August Shield. Only that result was
    // settled at the cutoff. The following January Cup final stays open.
    const {home,away}=singaporeOpening.matches[0]
    if(![home,away].every(id=>current.get('SGP.1')?.clubs[id]&&eligible(id)))
      return defer('Awaiting both verified 2025 Community Shield entrants.')
    winner=cal.game(e,{home,away,date:'2025-08-16',stage:'final',tie:'final.1',leg:1,
      source:'historical',score:{hg:1,ag:4},winner:away,neutral:true,deciding:true,publishedPairing:true,publishedDate:true
    },undefined,true).winner
  }else{
    const league=prior.get('SGP.1'),cup=prior.get('SGP.Cup')
    const home=league?.complete?league.champion:undefined
    const away=cup?.complete?cup.champion:undefined
    if(!home||!away||home===away||!eligible(home)||!eligible(away))
      return defer('Two eligible prior winners required. A double needs a federation replacement decision.')
    warning(e,'Provisional Community Shield date and venue. Draws go directly to penalties.')
    winner=cal.round(e,'final',[{home,away}],year+'-08-16',1,true,true)?.[0]
  }
  if(winner){e.champion=winner;e.complete=true}
  return e
}
