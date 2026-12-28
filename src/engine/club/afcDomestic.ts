// AFC domestic admissions are distinct from continental participation licences.
import {Calendar,day,warning} from './calendar'
import {senior} from './eligibility'
import type {Edition,LeagueRule,Options} from './types'

// Stable I1 IDs; ordering approximates the north-to-south locations of
// the registered home cities, not a future CFA regional draw.
const localities=[
  ['6e409c02ff7fd6bd6990','e76ce10771cdc33c145a','629184c22f5a229815a5','f1ea50eb1d91b3689da6'],
  ['5c73f96ccb320ceba5bf','4b958141a21a599c169d','bbdd7600721d217ffd41'],
  ['b51a6d41b7a338f0fdaa','0de82eea25175403c352','20a9cc2b1c5354546499','9e4bb1ec9537f3df7457','9f7ce05c5aba5ed701d1','feb92f57378bd89b651f'],
  ['3c0caab54d9ec047a4cd','bd5f19baac52e20446da','73d0802f54fd77cd6350','a95dbb4a69404487d16c','d89dd113399ca5d782c4','d560b818f7647b258bd6','48c1e53bd9b21e5eacc4'],
  ['dbbe80e3544f5e668e93','c88384671e1299242337'],
  ['be479642ca71518f8bc8','0558f9968f78f1aabba8','bc1d6d0edfcf2a4b052e','763007cdae0745634f79','921c502430ffb76feb33','103fd3227d7bb43c43be','c1a28a92efe41b32bbdb','9e6209f0986193275655','ead231e6fe13338b4b7f'],
  ['ab92d6efba148f323249','23973cd23746fef4b2b6','0366ae5c611fdefab3d9','b4d3dcdb07b144a68e98','23fc5648f1ea67cc7ff6','379706b2fc33d98bf639','2494e0a1f3f4377742a4','cd2364ab198e84b19c00','aacc91143f42c4bcdd42','96878a13e41f6bf25db6'],
  ['e0206cacefec4055eefe','12cf262a09616457a992','b54cb21f159d25f35e89','d23395c865b501ba0cf7'],
  ['6c520376fd99029ab3dc','e0e9ede99fd6bf0dc9ed','ca04ed6df4946bf394f5','fdd4906da2e3142d2bc1','0d1813ad14c13c4174c2','a26a9a68288073d4e6cd','29e33e2293ad49fe4757','ca6e286a4ee87a590ee2','223acd19b4694296df9b','1d94bee27f421622e993','c7354b3f9090e80e7401']
]
const northOrder=new Map(localities.flat().map((id,i)=>[id,i]))
const chineseParents:Record<string,string>={
  '9e4bb1ec9537f3df7457':'b51a6d41b7a338f0fdaa',
  'd89dd113399ca5d782c4':'a95dbb4a69404487d16c',
  'ead231e6fe13338b4b7f':'c1a28a92efe41b32bbdb',
  '23973cd23746fef4b2b6':'ab92d6efba148f323249',
  '2494e0a1f3f4377742a4':'379706b2fc33d98bf639'
}

export function afcFields(rules:Record<string,LeagueRule>,fields:Map<string,string[]>,options:Options){
  if(!options.afcDomesticPolicy)return
  for(const code of ['CHN.2','KOR.3','KOR.4','JPN.4']){
    const n=fields.get(code)?.length
    if(n&&rules[code])rules[code].size=n
  }
  const ids=fields.get('CHN.3'),r=rules['CHN.3']
  if(!ids||!r?.regionalGroups||ids.every(id=>r.regionalGroups!.flat().includes(id)))return
  // The initial sourced groups are kept verbatim. New fields use a
  // deterministic geographic balancing rule and explicit region overrides.
  const order=(id:string)=>options.regions?.[id]==='CHN.3.north'?-1:
    options.regions?.[id]==='CHN.3.south'?1000:northOrder.get(id)??500
  const sorted=ids.slice().sort((a,b)=>order(a)-order(b)||a.localeCompare(b))
  r.regionalGroups=[sorted.slice(0,12),sorted.slice(12)]
}

export function afcExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  if(!cal.input.options.afcDomesticPolicy)return
  const ready=(code:string)=>{
    const e=leagues.get(code)
    return e?.complete&&!e.deferred&&e.table?.length&&cal.input.settings[code]!=='database-only'?e:undefined
  }
  const rank=(e:Edition)=>e.table!.map(r=>r.club).filter(id=>fields.get(e.competition)!.includes(id))
  const allowed=(e:Edition,id:string,destination?:Edition)=>{
    const a=cal.regulation(e.competition,e.season)
    const to=destination&&cal.regulation(destination.competition,destination.season)
    return !a?.excluded?.includes(id)&&!a?.forceDown?.includes(id)&&
      (!a?.promotionLicensed||a.promotionLicensed.includes(id))&&
      !to?.excluded?.includes(id)&&!to?.forceDown?.includes(id)&&
      (!to?.promotionLicensed||to.promotionLicensed.includes(id))
  }
  const approved=(e:Edition,to:Edition,id:string|undefined)=>!!id&&allowed(e,id,to)&&senior(cal.clubs[id],true)&&
    !cal.input.options.reserveParents?.[id]&&cal.regulation(e.competition,e.season)?.promotionAdmissions?.includes(id)
  const move=(e:Edition,to:Edition,ids:string[],kind:'promotion'|'relegation')=>{
    const from=fields.get(e.competition)!,dest=fields.get(to.competition)!
    for(const club of ids){
      from.splice(from.indexOf(club),1);dest.push(club)
      e.movements.push({club,kind,target:to.competition})
    }
    sizes.set(e.competition,from.length);sizes.set(to.competition,dest.length)
  }
  const swap=(lower:Edition,upper:Edition,up:string[],down:string[])=>{
    move(lower,upper,up,'promotion');move(upper,lower,down,'relegation')
    lower.promoted=up
  }
  const feeder=(e:Edition,source:string,down:string[],count:number,regionRequired=false)=>{
    const a=cal.regulation(e.competition,e.season)
    const incoming=a?.feederEntrants??[]
    const occupied=new Set([...fields.values()].flat())
    if(incoming.length!==count||new Set(incoming).size!==count||!down.every(id=>fields.get(e.competition)!.includes(id))||
      !incoming.every(id=>{
        const c=cal.clubs[id]
        return !!c&&!c.placeholder&&c.association===e.competition.slice(0,3)&&!occupied.has(id)&&
          senior(c,true)&&!cal.input.options.reserveParents?.[id]&&allowed(e,id)&&
          (!regionRequired||['CHN.3.north','CHN.3.south'].includes(cal.input.options.regions?.[id]??''))
      }))return false
    const current=fields.get(e.competition)!
    for(const club of down){
      current.splice(current.indexOf(club),1)
      const target=source==='CHN.CMAL'&&(chineseParents[club]||cal.input.options.reserveParents?.[club])?'CHN.U21':source
      e.movements.push({club,kind:'relegation',target})
    }
    current.push(...incoming);sizes.set(e.competition,current.length)
    e.feederDecision={from:source,relegated:down,admitted:incoming.slice()}
    return true
  }
  const date=(...es:Edition[])=>day(es.flatMap(e=>e.fixtures.map(f=>f.date)).sort().at(-1)!,5)
  const china=ready('CHN.3'),one=ready('CHN.2'),top=ready('CHN.1')
  chinaBoundary: if(china&&one&&top){
    const owner=(id:string)=>chineseParents[id]??cal.input.options.reserveParents?.[id]
    const ranked=rank(china),bottom=rank(one).reverse(),topIds=fields.get('CHN.1')!
    const currentReserves=fields.get('CHN.2')!.filter(id=>!!owner(id))
    let reserveSlot=false
    const candidates=ranked.slice(0,3).map(id=>{
      if(!allowed(china,id,one))return undefined
      if(!owner(id))return senior(cal.clubs[id],true)?id:undefined
      if(reserveSlot||!topIds.includes(owner(id)!)||
        !cal.regulation(china.competition,china.season)?.promotionAdmissions?.includes(id))return undefined
      reserveSlot=true;return id
    })
    const up=candidates.slice(0,2).filter((id):id is string=>!!id)
    const forced=currentReserves.filter(id=>!topIds.includes(owner(id)!))
    const administrative=(cal.regulation(one.competition,one.season)?.forceDown??[]).filter(id=>bottom.includes(id))
    const down=[...new Set([...forced,...administrative,...bottom])].slice(0,up.length)
    const challenger=candidates[2],incumbent=bottom[2]
    // A reserve and its parent cannot be allocated to the same division.
    // If mandatory exits cannot be funded, preserve the unresolved boundary
    // instead of inventing a CMAL entrant or an alternative relegation rank.
    const conflict=(out:string[])=>{
      return forced.some(id=>!out.includes(id))
    }
    if(new Set([...forced,...administrative]).size>up.length||conflict(down)){
      warning(china,'Administrative reserve exit or replacement unresolved; sporting League One exchange withheld.')
      // A mandatory family separation is not optional. Move the affected
      // reserve even when the receiving field now has no verified vacancy.
      // The next regional edition is staged if its field is no longer 24.
      move(one,china,forced,'relegation')
      warning(one,'Mandatory reserve demotion; replacement not inferred.')
    }else{
      if(challenger&&incumbent&&!down.includes(incumbent)&&!conflict([...down,incumbent])){
        const tie=cal.tie(china,'afc-survival',challenger,incumbent,date(china,one),2)
        if(!tie){china.complete=false;break chinaBoundary}
        if(tie.winner===challenger){up.push(challenger);down.push(incumbent)}
      }
      swap(china,one,up,down)
      warning(china,'League One sporting exchange projected; reserve entrants require explicit domestic admission.')
    }
    const relegated=['retention-a','retention-b'].flatMap(stage=>china.phaseTables?.[stage]?.slice(-2).map(r=>r.club)??[])
    if(relegated.length===4&&!feeder(china,'CHN.CMAL',relegated,4,true))
      warning(china,'CMAL/U21 exits and replacements held until verified admission field is available.')
    const third=fields.get('CHN.3')!
    for(const club of third.slice().filter(id=>!!owner(id)&&third.includes(owner(id)!))){
      third.splice(third.indexOf(club),1)
      // A club coming down from League One has no League Two match
      // record yet; attach its administrative movement to its source.
      const source=china.table!.some(r=>r.club===club)?china:one
      source.movements.push({club,kind:'relegation',target:'CHN.U21'})
      warning(china,'Mandatory reserve exit to U21; regional replacement not inferred.')
    }
    sizes.set('CHN.3',third.length)
  }
  const k3=ready('KOR.3'),k2=ready('KOR.2'),k4=ready('KOR.4')
  koreaProfessional: if(k3&&k2){
    const champion=rank(k3)[0],last=rank(k2).at(-1)!
    if(approved(k3,k2,champion)){
      const tie=cal.tie(k3,'afc-k2-survival',last,champion,date(k3,k2),1)
      if(!tie){k3.complete=false;break koreaProfessional}
      if(tie.winner===champion)swap(k3,k2,[champion],[last])
    }else warning(k3,'K2 challenge requires the champion’s season-specific professional admission.')
  }
  koreaSemiPro: if(k3?.complete&&k4){
    const [champion,runner]=rank(k4),bottom=rank(k3).reverse()
    const size=fields.get('KOR.3')!.length
    const direct=approved(k4,k3,champion),challenge=approved(k4,k3,runner)
    const up=direct?[champion]:[],down=direct&&size>=16?[bottom[0]]:[]
    const last=bottom[down.length]
    // At 16 the 2026 rule stops guaranteeing no automatic relegation;
    // the exact two-route allocation is not published. Hold the additional
    // playoff rather than infer a second-last opponent.
    if(challenge&&last&&!(size>=16&&direct)){
      const tie=cal.tie(k4,'afc-k3-survival',last,runner,date(k3,k4),1)
      if(!tie){k4.complete=false;break koreaSemiPro}
      if(tie.winner===runner){up.push(runner);down.push(last)}
    }
    swap(k4,k3,up,down)
    if(!direct&&!challenge)warning(k4,'K3 admission requires the verified budget and declaration before June 30.')
    if(size>=16&&direct&&challenge)warning(k4,'Additional playoff held until the 16-team rule is confirmed.')
    const vacancies=Math.max(0,13-fields.get('KOR.4')!.length)
    if(vacancies&&cal.regulation(k4.competition,k4.season)?.feederEntrants)
      if(!feeder(k4,'KOR.5',[],vacancies))warning(k4,'K4 vacancy remains; approved applicants not available.')
  }
  const jfl=ready('JPN.4'),j3=ready('JPN.3')
  japanBoundary: if(jfl&&j3){
    const [winner,runner]=rank(jfl),bottom=rank(j3).reverse()
    const up=approved(jfl,j3,winner)?[winner]:[],down=up.length?[bottom[0]]:[]
    if(approved(jfl,j3,runner)){
      const incumbent=bottom[down.length]
      const tie=cal.tie(jfl,'afc-j3-survival',runner,incumbent,date(jfl,j3),2)
      if(!tie){jfl.complete=false;break japanBoundary}
      if(tie.winner===runner){up.push(runner);down.push(incumbent)}
    }
    swap(jfl,j3,up,down)
    if(!up.length)warning(jfl,'J3 entry requires league board admission.')
    // The 2026-27 expansion decision was issued December 11, after both
    // opening anchors. Only an explicitly supplied dated admission field
    // opts into this decision; do not backfill a historical opening table.
    const expansion=jfl.season==='2026-27'&&cal.regulation(jfl.competition,jfl.season)?.feederExpansion===true
    const relegated=expansion?[]:rank(jfl).slice(-2)
    if(!feeder(jfl,'JPN.5',relegated,2))
      warning(jfl,'Regional championship admission field unavailable; JFL regional exchange held.')
  }
}
