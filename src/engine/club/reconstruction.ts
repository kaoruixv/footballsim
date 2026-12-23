import {warning,type Calendar} from './calendar'
import type {Edition,Pack} from './types'

// One missing future game can be identified from matchday membership and
// the final home quota. Never guess a past score, a venue with two possible
// orientations, or a draw with multiple missing pairings.
export function recoverScheduled(cal:Calendar,e:Edition,p:Pack,field:string[],games:number) {
  const scheduled=p.scheduled??[]
  const known=[...p.results.filter(g=>g.counts),...scheduled]
  if(known.length!==games*18-1) return
  const pending=Array.from({length:games},(_,i)=>i+1).filter(r=>known.filter(g=>g.round===r).length!==18)
  if(pending.length!==1) return
  const round=pending[0]
  const onDay=known.filter(g=>g.round===round)
  if(onDay.length!==17 || onDay.some(g=>g.date<cal.input.start)) return
  const missing=field.filter(id=>!onDay.some(g=>g.home===id||g.away===id))
  if(missing.length!==2 || known.some(g=>missing.includes(g.home)&&missing.includes(g.away))) return
  const home=missing.find(id=>known.filter(g=>g.home===id).length===games/2-1)
  const away=missing.find(id=>known.filter(g=>g.home===id).length===games/2)
  if(!home || !away || missing.some(id=>known.filter(g=>g.home===id||g.away===id).length!==games-1)) return
  const date=onDay.map(g=>g.date).sort()[8]
  warning(e,'One missing league-phase pairing reconstructed from round and home quotas. Date estimated.')
  return {home,away,date,round}
}
