import type { Calendar } from './calendar'
import type { Club, Edition } from './types'

// Older snapshots use exactly the C3B predicate. C4 strips city suffixes
// and handles several academy brands without matching a senior namesake.
export function senior(c: Club, modern=false) {
  if (modern && c.association==='LVA' && /-2(?:$|[ /])/.test(c.name)) return false
  if (modern && /(?:\b(?:B|II|III|U-?2[13]|NXT|Futures|Akatemia|NG)|Castilla|Celta Fortuna|Bilbao Athletic|Betis Deportivo|\/2)(?: \([^)]*\))?$/i.test(c.name)) return false
  return !/(?:^Jong |\bII$|\bIII$|\bU-?2[13]$|\bB$|\bNXT$|\bAkatemia$|^Klubi 04$)/i.test(c.name)
}

export function parent(cal:Calendar,id:string) {
  const mapped=cal.input.options.reserveParents?.[id]
  if (mapped) return mapped
  const club=cal.clubs[id]
  if (senior(club,true)) return
  const name=club.name.replace(/ \([^)]*\)$/,'').replace(/ (B|II|III|U23|NG)$/,'')
    .replace('Real Madrid Castilla','Real Madrid').replace('RC Celta Fortuna','RC Celta Vigo')
    .replace('Bilbao Athletic','Athletic Club Bilbao').replace('Betis Deportivo','Real Betis')
    .replace('Atlético de Madrid','Atlético Madrid').replace(/^Inter$/,'FC Internazionale Milano')
    .replace(/^Atalanta$/,'Atalanta Bergamo')
  return Object.values(cal.clubs).find(c=>c.id!==id && c.association===club.association && c.name===name)?.id
}

export function promotable(cal:Calendar,e:Edition,id:string,to:string) {
  if (cal.input.options.domesticVersion!==2) return senior(e.clubs[id])
  if (senior(e.clubs[id],true) && !cal.input.options.reserveParents?.[id]) return true
  const owner=parent(cal,id)
  if (!owner || !['ESP.2','ITA.2','GER.3'].includes(to)) return false
  const league=cal.editions.find(g=>g.season===e.season && g.competition===to.slice(0,4)+'1')
  return !!league?.table?.some(r=>r.club===owner) && !league.movements.some(m=>m.club===owner && m.kind==='relegation')
}
