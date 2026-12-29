import {warning,type Calendar} from './calendar'
import {promotable} from './eligibility'
import {russianPyramidSenior} from './russianCup'
import type {Edition} from './types'

const groups=['RUS.4.1','RUS.4.2','RUS.4.3','RUS.4.4']
const silver='RUS.3.silver'

// The autumn Silver field can be eight (two vacancies) or ten. Each linked
// B group supplies at most one candidate. A missing licence leaves the
// corresponding incumbent in place. Geography follows the vacated group
// as a projection, never as a historical placement.
export function exchangeWithRegions(cal:Calendar,e:Edition,spring:string[],fields:Map<string,string[]>,year:number){
  const regions=groups.map(code=>cal.editions.find(r=>r.competition===code&&r.season===String(year)))
  if(regions.some(r=>!r?.complete||!r.table||cal.input.settings[r.competition]==='database-only'))return
  const offers=regions.flatMap(r=>{
    const region=r!
    const club=region.table!.slice(0,2).map(row=>row.club).find(id=>
      promotable(cal,region,id,silver,fields)&&russianPyramidSenior(cal.clubs[id],cal.input.options))
    return club?[{region,club}]:[]
  })
  const exits=Math.max(0,spring.length+offers.length-10)
  const autumn=e.table!.map(row=>row.club)
  const down=autumn.slice().reverse().filter(id=>spring.includes(id)).slice(0,exits)
  // The ninth spring finisher contests seventh only when it finishes fifth
  // or sixth in an eight-team autumn field (RFU 3.7.1–3.7.3).
  const prior=cal.editions.find(r=>r.competition===silver&&r.season.startsWith(String(year-1)+'-'))
  const candidate=prior?.phaseTables?.spring?.[8]?.club
  if(candidate&&autumn.length===8&&exits===2&&autumn.slice(4,6).includes(candidate)){
    const tie=cal.tie(e,'silver-survival',autumn[6],candidate,year+'-11-26',2,false,undefined,year+'-11-30')
    if(!tie)return false
    down[1]=tie.winner===candidate?autumn[6]:candidate
  }
  for(const [index,{region,club}] of offers.entries()){
    const out=down[index]
    const code=region.competition
    const next=fields.get(code)!.filter(id=>id!==club)
    if(out){
      spring.splice(spring.indexOf(out),1)
      next.push(out)
      e.movements.push({club:out,kind:'relegation',target:code})
    }
    spring.push(club)
    fields.set(code,next)
    region.movements.push({club,kind:'promotion',target:silver})
  }
  if(offers.length)warning(e,'Regional winners or eligible runners-up enter spring under projected licensing. Vacancies take precedence over relegation.')
  return true
}

// Only dated regional pools can supply applications. Database pools use a
// deterministic order. Two licences at most per group, no inferred results.
export function regionalApplications(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>){
  const destinations=['RUS.4.2','RUS.4.4','RUS.4.4']
  const applications=['golden-ring','siberia','ural-west-siberia']
  const used=new Map<string,number>()
  for(const [i,slug] of applications.entries()){
    const pool=leagues.get('RUS.5.'+slug)
    const code=destinations[i]
    const b=leagues.get(code)
    if(!pool?.complete||!pool.table||!b?.complete||!b.table||cal.input.settings[code]==='database-only')continue
    const p=cal.input.packs.find(p=>p.competition===pool.competition)
    if(!p||p.rules?.candidatesOnly)continue
    const place=used.get(code)??0
    const entrant=pool.table.map(r=>r.club).find(id=>russianPyramidSenior(cal.clubs[id],cal.input.options)&&promotable(cal,pool,id,code,fields))
    const out=b.table.at(-1-place)?.club
    if(!entrant||!out||place>=2||!fields.get(code)?.includes(out))continue
    fields.set(code,fields.get(code)!.map(id=>id===out?entrant:id))
    fields.set(pool.competition,fields.get(pool.competition)!.map(id=>id===entrant?out:id))
    used.set(code,place+1)
    pool.movements.push({club:entrant,kind:'promotion',target:code})
    b.movements.push({club:out,kind:'relegation',target:pool.competition})
    warning(b,'Simulated amateur application accepted subject to projected professional licensing. Unfilled places retain incumbents.')
  }
}
