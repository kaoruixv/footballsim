import type { Calendar } from './calendar'
import type { Club, Edition } from './types'
import {reserveRulesEnabled,reserveTeam,reserveOwner,reservePromotion} from './reserveRules'

// Association-specific C0.5 aliases. Never interpret the II in Willem II,
// or the initial digits of a founding year, as a reserve suffix.
const feeders:Record<string,string>={
  'ŁKS II Łódź':'ŁKS Łódź','Śląsk II Wrocław':'WKS Śląsk Wrocław',
  'Iberia 1999-2 (Tbilisi)':'FC Iberia 1999 Tbilisi','Dinamo-2 (Tbilisi)':'FC Dinamo Tbilisi',
  'Gagra GU-2 (Tbilisi)':'Gagra GU','Samgurali-2 (Cqaltubo)':'FC Samgurali',
  'Torpedo-2 (Kutaisi)':'FC Torpedo Kutaisi','Kolxeti-2 (Photi)':'Kolxeti 1913 (Photi)'
}
function secondTeam(c:Club) {
  return (['BLR','ARM','GEO','KAZ','UKR'].includes(c.association) && /-2(?: |$)/.test(c.name)) ||
    (c.association==='ARM' && c.name==='Pyunik Academy (Yerevan)') ||
    (c.association==='POL' && Object.hasOwn(feeders,c.name))
}

// Older snapshots use exactly the C3B predicate. C4 strips city suffixes
// and handles several academy brands without matching a senior namesake.
export function senior(c: Club, modern=false, expanded=false) {
  if(expanded && secondTeam(c)) return false
  if (modern && c.association==='LVA' && /-2(?:$|[ /])/.test(c.name)) return false
  if (modern && /(?:\b(?:B|II|III|U-?2[13]|NXT|Futures|Akatemia|NG)|Castilla|Celta Fortuna|Bilbao Athletic|Betis Deportivo|\/2)(?: \([^)]*\))?$/i.test(c.name)) return false
  return !/(?:^Jong |\bII$|\bIII$|\bU-?2[13]$|\bB$|\bNXT$|\bAkatemia$|^Klubi 04$)/i.test(c.name)
}

export function parent(cal:Calendar,id:string) {
  if(cal.input.options.reservePolicy)return reserveOwner(cal,id)
  const mapped=cal.input.options.reserveParents?.[id]
  if (mapped) return mapped
  if(reserveRulesEnabled(cal.input.options))return reserveOwner(cal,id)
  const club=cal.clubs[id]
  if(cal.c45 && club.name==='Deportivo Fabril') return Object.values(cal.clubs).find(c=>c.name==='RCD La Coruña')?.id
  if(cal.c453 && secondTeam(club)) {
    const name=feeders[club.name]??club.name.replace(/-2(?= |$)/,'')
    return Object.values(cal.clubs).find(c=>c.association===club.association && c.name===name)?.id
  }
  if (senior(club,true)) return
  const name=club.name.replace(/ \([^)]*\)$/,'').replace(/ (B|II|III|U23|NG)$/,'')
    .replace('Real Madrid Castilla','Real Madrid').replace('RC Celta Fortuna','RC Celta Vigo')
    .replace('Bilbao Athletic','Athletic Club Bilbao').replace('Betis Deportivo','Real Betis')
    .replace('Atlético de Madrid','Atlético Madrid').replace(/^Inter$/,'FC Internazionale Milano')
    .replace(/^Atalanta$/,'Atalanta Bergamo')
  if(cal.c45 && club.association==='GER') {
    const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(?:FC|SC|SV|TSG|SpVgg|1899|1\.|VfB)\s+/g,'').trim()
    const found=Object.values(cal.clubs).filter(c=>c.association==='GER' && senior(c,true) && clean(c.name)===clean(name))
    if(found.length===1) return found[0].id
  }
  return Object.values(cal.clubs).find(c=>c.id!==id && c.association===club.association && c.name===name)?.id
}

export function promotable(cal:Calendar,e:Edition,id:string,to:string,fields?:Map<string,string[]>) {
  if(e.competition==='VIE.2'&&to==='VIE.1'&&['Ho Chi Minh City Youth','PVF-CAND B'].includes(e.clubs[id].name))return false
  if ((cal.input.options.domesticVersion??0)<2) return senior(e.clubs[id])
  if(cal.c45) {
    const admin=cal.regulation(e.competition,e.season)
    if(admin?.excluded?.includes(id)||admin?.forceDown?.includes(id)||admin?.promotionLicensed&&!admin.promotionLicensed.includes(id)) return false
    const destination=cal.regulation(to,e.season)
    if(destination?.promotionLicensed&&!destination.promotionLicensed.includes(id))return false
  }
  if(reserveRulesEnabled(cal.input.options)) {
    if(!reserveTeam(e.clubs[id],cal.input.options))return true
    return reservePromotion(cal,e,id,to,fields)
  }
  if(cal.c453 && secondTeam(e.clubs[id])) {
    if(!fields || !['POL.2','GEO.2','GEO.3'].includes(to)) return false
    const owner=parent(cal,id)
    return !!owner && (fields.get(to.slice(0,4)+'1')?.includes(owner) ||
      (to==='GEO.3' && fields.get('GEO.2')?.includes(owner)))===true
  }
  if (!(cal.c45 && e.clubs[id].name==='Deportivo Fabril') && senior(e.clubs[id],true) && !cal.input.options.reserveParents?.[id]) return true
  const owner=parent(cal,id)
  if (!owner || !['ESP.2','ITA.2','GER.3'].includes(to)) return false
  if(cal.c45 && to==='GER.3') return cal.editions.some(g=>g.season===e.season &&
    ['GER.1','GER.2'].includes(g.competition) && g.table?.some(r=>r.club===owner) &&
    !g.movements.some(m=>m.club===owner && m.target==='GER.3'))
  const league=cal.editions.find(g=>g.season===e.season && g.competition===to.slice(0,4)+'1')
  return !!league?.table?.some(r=>r.club===owner) && !league.movements.some(m=>m.club===owner && m.kind==='relegation')
}
