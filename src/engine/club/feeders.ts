import {warning,type Calendar} from './calendar'
import {regionalliga} from './federations'
import {reserveTeam} from './reserveRules'
import type {Edition} from './types'

// Sporting outcomes survive a missing feeder. Change membership only with
// a complete, eligible admission list. No placeholder or automatic return.
export function settleFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  const played=(e?:Edition)=>e?.complete&&e.table&&cal.input.settings[e.competition]!=='database-only'
  const championship=leagues.get('NIR.2')
  if(year>=2026&&championship&&played(championship)&&championship.table!.length===16){
    const [playoffClub,...relegated]=championship.table!.slice(-3).map(r=>r.club)
    championship.feederDecision={from:'NIR.3',relegated,playoffClub,admitted:[]}
    warning(championship,'National Conference field unavailable. Bottom two and 14th-place playoff recorded without exchange.')
  }
  const pil=leagues.get('NIR.3')
  if(pil&&year>=2026)warning(pil,'Legacy membership only. National Conference groups and licences unavailable.')

  function admit(batch:Edition[]){
    const occupied=new Set([...fields.values()].flat())
    const changes=batch.map(e=>{
      const {relegated}=e.feederDecision!
      const code=e.competition
      const current=fields.get(code)!
      const rules=cal.regulation(code,e.season)
      const incoming=rules?.feederEntrants??[]
      const valid=incoming.length===relegated.length&&relegated.every(id=>current.includes(id))&&incoming.every(id=>{
        const club=cal.clubs[id]
        if(!club||club.placeholder||club.association!==code.split('.')[0]||occupied.has(id)||
          reserveTeam(club,cal.input.options)||rules?.excluded?.includes(id)||rules?.forceDown?.includes(id))return false
        occupied.add(id)
        return true
      })
      return {e,current,relegated,incoming,valid}
    })
    if(changes.some(change=>!change.valid)){
      for(const e of batch)warning(e,'Complete eligible feeder admissions unavailable. Sporting relegations recorded without exchange.')
      return
    }
    for(const {e,current,relegated,incoming} of changes){
      e.feederDecision!.admitted=incoming.slice()
      fields.set(e.competition,[...current.filter(id=>!relegated.includes(id)),...incoming])
      for(const club of relegated)e.movements.push({club,kind:'relegation',target:e.feederDecision!.from})
    }
  }
  const liga=leagues.get('ROU.2')
  if(liga?.feederDecision&&played(liga))admit([liga])
  if(year<2028||fields.get('GER.4.bayern')?.length!==0)return
  const groups=regionalliga.slice(0,4).map(code=>leagues.get(code)!)
  if(!groups.every(e=>played(e)&&e.table!.length===20))return
  for(const e of groups)e.feederDecision={from:'GER.5',relegated:e.table!.slice(-4).map(r=>r.club),admitted:[]}
  admit(groups)
}
