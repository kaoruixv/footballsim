import {warning,type Calendar} from './calendar'
import type {Edition} from './types'
import {seniorEntrant} from './reserveRules'

// Liga FUTVE confirmed the 2025 double and award on May 30, 2026.
// A trophy awarded off the pitch has no match input, score or opponent.
const central='c89d0cdac9b9d48c80cf'

export function venezuelaShield(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,prior:Map<string,Edition>){
  const defer=(reason:string)=>{e.deferred=true;warning(e,reason);return e}
  if(year===2026){
    if(cal.input.start!=='2026-07-01'||!current.get('VEN.1')?.clubs[central]||!cal.clubs[central]||
      cal.clubs[central].association!=='VEN'||cal.clubs[central].placeholder)
      return defer('Awaiting the federation decision on the 2025 domestic double.')
    cal.add(e,central)
    e.complete=true
    e.champion=central
    warning(e,'Liga FUTVE confirmed the title award to Universidad Central on 30 May 2026 following the 2025 double. No game played.')
    return e
  }
  const league=prior.get('VEN.1'),cup=prior.get('VEN.Cup')
  const home=league?.complete?league.champion:undefined
  const away=cup?.complete?cup.champion:undefined
  if(!home||!away||home===away||[home,away].some(id=>!cal.clubs[id]||cal.clubs[id].association!=='VEN'||
    cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options)))
    return defer('Two verified prior champions required. A domestic double needs its own federation decision.')
  warning(e,'Provisional single match between the previous league and cup winners. Projected March date, league champion hosts, direct penalties.')
  const winner=cal.round(e,'final',[{home,away}],year+'-03-22',1,false,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}
