import {regionalPolicy,membershipPolicy,regionalliga} from './federations'
import {gammaExchange} from './gamma'
import {recycleTurkeyRegions} from './geography'
import {oberliga} from './oberliga'
import {warning,type Calendar} from './calendar'
import {reserveTeam} from './reserveRules'
import type {Edition,LeagueRule} from './types'
import {poolOrder,type RatingAt} from './pools'

export function conferenceRule():LeagueRule{
  return {calendar:'winter',size:12,legs:2,provisional:true,
    order:['gd','gf','headPoints','headGd'],
    split:{sizes:[6,6],legs:2,carry:'full'},
    promotion:{to:'NIR.2',automatic:1,challenge:true}}
}

// Welsh opening tables are missing. Sample one departure from each
// original field and three arrivals from each licensed regional pool.
export function refillWales(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,rating?:RatingAt){
  for(const zone of ['north','south']){
    const code='WAL.2.cymru-'+zone, from='WAL.3.'+zone
    const e=leagues.get(code)!, current=fields.get(code)!
    const pool=cal.feeders[from]?.[0]
    if(!pool||current.length!==14)continue
    const last=poolOrder(cal,e,Object.keys(e.clubs),rating).at(-1)!
    const excluded=cal.regulation(from,e.season)?.excluded??[]
    const admitted=poolOrder(cal,e,pool,rating,from).filter(id=>!excluded.includes(id)).slice(0,3)
    if(!current.includes(last)||admitted.length<3)continue
    e.feederDecision={from,relegated:[last],admitted}
    e.movements.push({club:last,kind:'relegation',target:from})
    fields.set(code,[...current.filter(id=>id!==last),...admitted])
    warning(e,'Seeded regional selection from FAW Tier 2 licensees. No opening results or titles inferred.')
  }
}

// The four pairs of neighbouring series each supply a winner. A
// separate draw among runners-up resolves the fifth pool place.
function romanianPlaces(cal:Calendar,e:Edition,groups:string[][],rating?:RatingAt){
  const rules=cal.regulation('ROU.3',e.season)
  const places=groups.map((group,i)=>{
    const ids=group.filter(id=>!rules?.excluded?.includes(id)&&!rules?.forceDown?.includes(id))
    return poolOrder(cal,e,ids,rating,'ROU.3','ROU.3.group'+i).slice(0,2)
  })
  if(places.some(pair=>pair.length<2))return []
  return [...places.map(pair=>pair[0]),poolOrder(cal,e,places.map(pair=>pair[1]),rating,'ROU.3','ROU.3.playoff')[0]]
}

// Sporting outcomes survive a missing feeder. Change membership only with
// a complete, eligible admission list. No placeholder or automatic return.
export function settleFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  const played=(e?:Edition)=>e?.complete&&e.table&&cal.input.settings[e.competition]!=='database-only'
  const championship=leagues.get('NIR.2')
  const pil=leagues.get('NIR.3')
  const current=membershipPolicy(cal.input.options.domesticPolicy)
  if(current&&pil&&year>=2026){
    warning(pil,'Conference Premier. Championship licences assumed unless excluded. Two-leg playoff format projected.')
    if(played(pil)&&year===2026){
      pil.feederDecision={from:'NIR.4',relegated:[pil.table!.at(-1)!.club],admitted:[]}
      warning(pil,'League One replacements unavailable. Last place recorded without exchange.')
    }
  }else if(year>=2026&&championship&&played(championship)&&championship.table!.length===16){
    const [playoffClub,...relegated]=championship.table!.slice(-3).map(r=>r.club)
    championship.feederDecision={from:'NIR.3',relegated,playoffClub,admitted:[]}
    warning(championship,'National Conference field unavailable. Bottom two and 14th-place playoff recorded without exchange.')
  }
  if(!current&&pil&&year>=2026)warning(pil,'Legacy membership only. National Conference groups and licences unavailable.')

  function admit(batch:Edition[],projected?:string[]){
    const occupied=new Set([...fields.values()].flat())
    const changes=batch.map(e=>{
      const {relegated}=e.feederDecision!
      const code=e.competition
      const current=fields.get(code)!
      const rules=cal.regulation(code,e.season)
      const incoming=rules?.feederEntrants??projected??[]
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
  const turkey=cal.feeders['TUR.4']
  const turkish=['TUR.3.red','TUR.3.white'].map(code=>leagues.get(code))
  if(turkey&&turkish.every(e=>played(e))&&played(leagues.get('TUR.2'))){
    const batch=turkish as Edition[]
    const occupied=new Set([...fields.values()].flat())
    const excluded=cal.regulation('TUR.4',batch[0].season)?.excluded??[]
    const candidates=turkey.flat().filter(id=>!occupied.has(id)&&!excluded.includes(id)&&!reserveTeam(cal.clubs[id],cal.input.options))
    const ordered=poolOrder(cal,batch[0],candidates,rating,'TUR.4')
    // Six sporting places are available nationally. At the July cutoff the
    // next regional draw is not yet published. Retain one candidate from
    // each prior region before filling the remaining places from the same
    // seeded order; this projects admissions, not actual group results.
    const representatives=turkey.flatMap(group=>ordered.find(id=>group.includes(id))??[])
    const selected=[...new Set([...representatives,...ordered])].slice(0,6)
    let offset=0
    const changes=batch.map(e=>{
      const count=year===2025?(e.competition.endsWith('.red')?2:4):3
      const current=fields.get(e.competition)!
      const relegated=e.table!.map(r=>r.club).reverse().filter(id=>current.includes(id)).slice(0,count)
      const admitted=selected.slice(offset,offset+count);offset+=count
      e.feederDecision={from:'TUR.4',relegated,admitted:[]}
      return {e,current,relegated,admitted,count}
    })
    if(changes.every(c=>c.relegated.length===c.count&&c.admitted.length===c.count)){
      const regional=cal.input.options.geographyPolicy==='geography-v2'&&recycleTurkeyRegions(cal,turkey,changes.flatMap(c=>c.admitted),changes.flatMap(c=>c.relegated))
      for(const {e,current,relegated,admitted} of changes){
        e.feederDecision!.admitted=admitted
        fields.set(e.competition,[...current.filter(id=>!relegated.includes(id)),...admitted])
        admitted.forEach((id,i)=>{
          if(!regional){
            const group=turkey.find(g=>g.includes(id))!
            group.splice(group.indexOf(id),1,relegated[i])
          }
          e.movements.push({club:relegated[i],kind:'relegation',target:'TUR.4'})
        })
        warning(e,'Six TFF 3. Lig promotion places projected from dated eligible feeder candidates; future licensing and regional draw provisional.')
      }
    }else for(const e of batch)warning(e,'Complete eligible Turkish feeder admissions unavailable. Sporting exits recorded without exchange.')
  }
  const liga=leagues.get('ROU.2')
  if(liga?.feederDecision&&played(liga)){
    const groups=cal.feeders['ROU.3']
    const supplied=cal.regulation('ROU.2',liga.season)?.feederEntrants
    const projected=groups&&!supplied?romanianPlaces(cal,liga,groups,rating):undefined
    admit([liga],projected)
    const {admitted,relegated}=liga.feederDecision
    if(groups&&admitted.length){
      // Keep the vacated slot as the fallback when no regional allocation
      // is known. This pool belongs to the current replay only.
      admitted.forEach((id,i)=>{
        const group=groups.find(g=>g.includes(id))??groups[i%groups.length]
        if(group.includes(id))group.splice(group.indexOf(id),1)
        group.push(relegated[i])
      })
      if(projected)warning(liga,'Liga 3 places projected from four paired regional pools and a runners-up draw. Licences and future regions provisional.')
    }
  }
  if(regionalPolicy(cal.input.options.domesticPolicy)){
    const a=leagues.get('GRE.2.a'),b=leagues.get('GRE.2.b')
    if(cal.feeders['GRE.3']||leagues.has('GRE.3.1'))gammaExchange(cal,leagues,fields,year,rating)
    else if(year===2025&&a?.complete&&b?.complete&&leagues.get('GRE.1')?.complete){
      const unified=[a,b].flatMap(e=>{
        const ids=fields.get(e.competition)!
        const down=e.table!.map(r=>r.club).reverse().filter(id=>ids.includes(id)).slice(0,2)
        for(const club of down)e.movements.push({club,kind:'relegation',target:'GRE.3'})
        warning(e,'Net contraction only. Gamma Ethniki replacements unavailable.')
        return ids.filter(id=>!down.includes(id))
      })
      fields.set(a.competition,unified)
      fields.set(b.competition,[])
      for(const m of leagues.get('GRE.1')!.movements)if(m.target===b.competition)m.target=a.competition
    }
    const greek=leagues.get('GRE.2')??(!b?a:undefined)
    if(!cal.feeders['GRE.3']&&greek&&played(greek)&&year>=2026){
      greek.feederDecision={from:'GRE.3',relegated:greek.table!.slice(-4).map(r=>r.club),admitted:[]}
      warning(greek,'Bottom four recorded. Gamma Ethniki replacements unavailable.')
    }
    if(oberliga(cal,leagues,fields,year,rating))return
  }
  if(year<2028||fields.get('GER.4.bayern')?.length!==0)return
  const groups=regionalliga.slice(0,4).map(code=>leagues.get(code)!)
  if(!groups.every(e=>played(e)&&e.table!.length===20))return
  for(const e of groups)e.feederDecision={from:'GER.5',relegated:e.table!.slice(-4).map(r=>r.club),admitted:[]}
  admit(groups)
}
