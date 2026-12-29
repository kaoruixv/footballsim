import {warning,type Calendar} from './calendar'
import {seniorEntrant} from './reserveRules'
import type {RegistryField} from './registryRules'
import type {Edition} from './types'

type Editions=Map<string,Edition>

export const africa160Entries={
  'TUN.Supercup':{title:'Tunisian Super Cup',calendar:'winter' as const,from:['TUN.1'],category:'supercup' as const}
}

// Sporting titleholders known in May. No event date or draw imported after July.
const clubAfricain='0b1a16a2f3f38e41bc7d',esperance='500532becce9d0aaf3f8'

export function africa160(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField):Edition {
  const defer=(reason:string)=>{
    e.deferred=true
    warning(e,reason)
    return e
  }
  if(cal.input.start!=='2026-07-01')return defer('The January opening uses the archived Tunisian Super Cup.')
  const opening=year===2026
  const league=prior.get('TUN.1'),cup=prior.get('TUN.Cup')
  const champion=opening?clubAfricain:league?.complete?league.champion:undefined
  // A dated packet can supply the national cup result when its field is unavailable.
  const field=declared?.groups.length===1?declared.groups[0]:[]
  const holder=opening?esperance:cup?.complete?cup.champion:field[0]
  const valid=(id:string)=>cal.clubs[id]?.association==='TUN'&&!cal.clubs[id].placeholder&&seniorEntrant(cal.clubs[id],cal.input.options)
  if(!champion||!holder||!valid(champion)||!valid(holder)||
    opening&&(!current.get('TUN.1')?.clubs[champion]||!current.get('TUN.1')?.clubs[holder])){
    return defer('Tunisian Super Cup requires the prior league and national cup champions.')
  }
  warning(e,'Provisional edition and dates under FTF Article 6. Neutral venues projected. No continental place.')
  let opponent:string|undefined=holder
  if(champion===holder){
    const runner=league?.table?.[1]?.club
    const final=cup?.fixtures.find(f=>f.stage==='final'&&f.winner===holder)
    const finalist=final?(final.home===holder?final.away:final.home):field[1]
    if(!runner||!finalist||new Set([champion,runner,finalist]).size!==3||!valid(runner)||!valid(finalist))
      return defer('The league runner-up and cup finalist must be distinct and eligible for the double-winner playoff.')
    opponent=cal.tie(e,'playoff',runner,finalist,year+'-07-25',1,true,'playoff',undefined,true)?.winner
    if(!opponent)return e
  }
  const winner=cal.tie(e,'final',champion,opponent,year+'-08-02',1,true,'final',undefined,true)?.winner
  if(winner){e.champion=winner;e.complete=true}
  return e
}
