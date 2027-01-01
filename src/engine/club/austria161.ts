import {Calendar, editionKey, season, warning} from './calendar'
import {schedule} from './domestic'
import {standings} from './formats'
import {promotable} from './eligibility'
import {reserveTeam} from './reserveRules'
import type {Edition, LeagueRule, Pack, Row} from './types'
import states from './austriaStates161.json'

const stateByClub:Record<string,string> = states
const regionStates:Record<string,string[]> = {
  'AUT.3.ost':['burgenland','noe','wien'],
  'AUT.3.nord':['ooe','salzburg'],
  'AUT.3.sud':['karnten','steiermark'],
  'AUT.3.west':['tirol','vorarlberg'],
}
const regionOf=(id:string)=>Object.keys(regionStates).find(region=>regionStates[region].includes(stateByClub[id]))
const division=(state:string)=>'AUT.4.'+state
const poolDivision=(state:string)=>'AUT.4.pool.'+state
const hasPools=(fields:Map<string,string[]>)=>fields.has(poolDivision('karnten'))
const legacyRegionStates:Record<string,string[]>={
  'AUT.3.ost':['burgenland','noe','wien'],
  'AUT.3.mitte':['ooe','karnten','steiermark'],
  'AUT.3.west':['salzburg','tirol','vorarlberg'],
}
const legacyRegionOf=(id:string)=>Object.keys(legacyRegionStates).find(code=>legacyRegionStates[code].includes(stateByClub[id]))
const combined=(rows:Row[][])=>rows.flat().map((r,i)=>({...r,rank:i+1}))

// The July 2026 membership pack is the migration boundary. Do not change
// older selective-v9 saves (including January 2026's three-region pyramid).
export function austriaFields(rules:Record<string,LeagueRule>,fields:Map<string,string[]>) {
  if(!fields.has('AUT.3.sud')&&!hasPools(fields))return
  for(const [code,ids] of fields)if(/^AUT\.[34]\./.test(code)&&rules[code]){
    rules[code].size=ids.length
    if(hasPools(fields)&&code.startsWith('AUT.3.'))delete rules[code].promotion
  }
}

export function austriaSouthLeague(cal:Calendar,code:string,title:string,ids:string[],year:number,rule:LeagueRule,p?:Pack) {
  const e=cal.open(code,title,season(year),ids,p)
  const states=regionStates[code]
  const groups=states.map(state=>ids.filter(id=>stateByClub[id]===state))
  if(groups.some(group=>group.length!==8)||ids.length!==16) {
    e.deferred=true
    warning(e,'Regionalliga Süd requires eight clubs from each state. No fixtures while admissions are unresolved.')
    return e
  }
  warning(e,'Autumn state groups; spring championship and retention groups. Match dates are projected.')
  const ranking=rule
  const table=(group:string[],stage:string,carry:Record<string,number>={},order=ranking)=>
    standings(group,e.fixtures.filter(f=>f.stage===stage),carry,order,cal.input.seed,editionKey(e)+'/'+stage)
  e.phaseTables={}
  const autumn=states.map((state,i)=>{
    const stage='autumn-'+state
    schedule(cal,e,groups[i],2,stage,year+'-08-01',year+'-11-22')
    const order=table(groups[i],stage)
    e.phaseTables![stage]=order
    return order
  })
  e.table=combined(autumn)
  if(!e.fixtures.every(f=>!!f.score))return e
  const titleGroup=autumn.flatMap(rows=>rows.slice(0,4)).map(r=>r.club)
  const retention=autumn.flatMap(rows=>rows.slice(4))
  const relegationGroup=retention.map(r=>r.club)
  const carried=Object.fromEntries(retention.map(r=>[r.club,Math.floor(r.points/2)]))
  const rounding=Object.fromEntries(retention.map(r=>[r.club,r.points/2-Math.floor(r.points/2)]))
  const open=(year+1)+'-03-01',close=(year+1)+'-05-23'
  schedule(cal,e,titleGroup,2,'championship',open,close)
  schedule(cal,e,relegationGroup,2,'retention',open,close)
  const championship=table(titleGroup,'championship')
  const survival=table(relegationGroup,'retention',carried,{...ranking,rounding,order:['rounding',...(ranking.order??['gd','gf'])]})
  e.phaseTables.championship=championship
  e.phaseTables.retention=survival
  e.table=combined([championship,survival])
  e.complete=e.fixtures.every(f=>!!f.score)
  if(e.complete)e.champion=championship[0].club
  return e
}

type Transfer={club:string,from:string,to:string}
function apply(fields:Map<string,string[]>,leagues:Map<string,Edition>,transfers:Transfer[]) {
  for(const {club,from,to} of transfers) {
    fields.set(from,fields.get(from)!.filter(id=>id!==club))
    fields.set(to,[...fields.get(to)!,club])
    leagues.get(from)!.movements.push({club,kind:Number(from.split('.')[1])>Number(to.split('.')[1])?'promotion':'relegation',target:to})
  }
}
const full=(e:Edition|undefined)=>!!e?.complete&&!e.deferred&&!!e.table?.length
export function austriaExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,_rules:Record<string,LeagueRule>,year:number) {
  if(cal.input.start==='2026-01-01'&&hasPools(fields))return legacyPoolExchange(cal,leagues,fields,year)
  if(cal.input.start!=='2026-07-01'||!cal.input.packs.some(p=>p.competition==='AUT.3.sud'))return
  const poolMode=hasPools(fields),lowerDivision=poolMode?poolDivision:division
  const regions=Object.keys(regionStates)
  const upper=leagues.get('AUT.2')
  if(!full(upper)||!regions.every(code=>full(leagues.get(code))&&cal.input.settings[code]!=='database-only'))return
  const top=upper!
  const topField=fields.get('AUT.2')!
  const currentReserves=topField.filter(id=>reserveTeam(cal.clubs[id],cal.input.options)).length
  let reserveSlots=Math.max(0,3-currentReserves)
  function candidate(code:string) {
    const e=leagues.get(code)!
    const licence=cal.regulation(code,e.season)?.promotionLicensed
    return e.table!.slice(0,2).map(r=>r.club).find(id=>fields.get(code)?.includes(id)&&
      promotable(cal,e,id,'AUT.2',fields)&&(!reserveTeam(cal.clubs[id],cal.input.options)||!!licence?.includes(id)&&reserveSlots>0))
  }
  // The 16 June 2026 ÖFB draw determines the first renewed cycle.
  // Subsequent seasons repeat the arrangement provisionally, never as published draws.
  const pairings=[['AUT.3.ost','AUT.3.sud'],['AUT.3.west','AUT.3.nord']]
  const winners:Transfer[]=[]
  let pending=false
  pairings.forEach(([home,away],i)=>{
    const e=leagues.get(home)!,other=leagues.get(away)!
    if(year>2026)warning(e,'Projected regional playoff pairing; later official draws unavailable.')
    const a=candidate(home),b=candidate(away)
    if(!a&&!b){warning(e,'Neither region has an eligible top-two promotion applicant.');return}
    let winner=a??b!
    if(a&&b) {
      const date=(year+1)+'-06-0'+(i+1),returnDate=(year+1)+'-06-0'+(i+4)
      const result=cal.tie(e,'regional-final',a,b,date,2,false,'AUT.3.regional-final.'+(i+1),returnDate)
      if(!result){pending=true;return}
      winner=result.winner
    } else {
      warning(e,'Unopposed regional promotion applicant; admission remains provisional.')
      warning(other,'Unopposed regional promotion applicant; admission remains provisional.')
    }
    if(reserveTeam(cal.clubs[winner],cal.input.options))reserveSlots--
    winners.push({club:winner,from:winner===a?home:away,to:'AUT.2'})
  })
  if(pending)return
  const forced=top.pendingReserveAdmissions??[]
  const bottom=top.table!.slice().reverse().filter(r=>topField.includes(r.club)||forced.includes(r.club))
    .sort((a,b)=>Number(forced.includes(b.club))-Number(forced.includes(a.club)))
  const down=bottom.slice(0,winners.length)
  if(down.length!==winners.length||down.some(row=>!regionOf(row.club))) {
    warning(top,'Regional destinations unresolved; second-tier exchange retained. '+down.map(r=>r.club+':'+(regionOf(r.club)??'unknown')).join(', ')+' '+winners.length)
    return
  }
  const south='AUT.3.sud'
  const southStates=regionStates[south]
  const downMoves=down.map(r=>({club:r.club,from:'AUT.2',to:regionOf(r.club)!}))
  // Plan Southern exchange before committing any professional boundary:
  // each state must finish with exactly eight regional entrants.
  const regionField=(code:string)=>[...fields.get(code)!.filter(id=>!winners.some(w=>w.club===id)),...downMoves.filter(m=>m.to===code).map(m=>m.club)]
  const stateTransfers:Transfer[]=[]
  const eligible=(code:string,to:string)=>{
    const e=leagues.get(code)
    if(!full(e))return []
    const admissions=cal.regulation(code,e!.season)?.promotionAdmissions
    return e!.table!.map(r=>r.club).filter(id=>fields.get(code)?.includes(id)&&(!admissions||admissions.includes(id))&&
      promotable(cal,e!,id,to,fields))
  }
  const southTable=leagues.get(south)!.phaseTables?.retention
  for(const state of southStates) {
    const lower=lowerDivision(state)
    const field=regionField(south).filter(id=>stateByClub[id]===state)
    const losers=southTable?.slice().reverse().map(r=>r.club).filter(id=>field.includes(id))??[]
    const candidates=eligible(lower,south)
    // State-specific worst retention club goes down. Extra placements
    // preserve 8+8 in the event of professional relegation/promotion.
    const nDown=Math.max(1,field.length-7)
    const nUp=8-(field.length-nDown)
    if(losers.length<nDown||candidates.length<nUp) {
      warning(leagues.get(south)!,'Southern state quota unresolved; regional exchange held.')
      return
    }
    stateTransfers.push(...losers.slice(0,nDown).map(club=>({club,from:south,to:lower})),
      ...candidates.slice(0,nUp).map(club=>({club,from:lower,to:south})))
  }
  apply(fields,leagues,[...winners,...downMoves,...stateTransfers])
  if(top.pendingReserveAdmissions) {
    top.pendingReserveAdmissions=top.pendingReserveAdmissions.filter(id=>!downMoves.some(move=>move.club===id))
    if(!top.pendingReserveAdmissions.length)delete top.pendingReserveAdmissions
  }
  for(const code of regions.filter(code=>code!==south)) {
    const e=leagues.get(code)!
    if(poolMode&&code!=='AUT.3.ost') {
      // Opening reform quotas are known; annual demotion rules are not.
      // Project one eligible state return, balancing eight per state.
      const stateMoves:Transfer[]=[]
      let viable=true
      for(const state of regionStates[code]) {
        const lower=lowerDivision(state)
        const members=fields.get(code)!.filter(id=>stateByClub[id]===state)
        const losers=e.table!.slice().reverse().map(r=>r.club).filter(id=>members.includes(id))
        const candidates=eligible(lower,code)
        const nDown=Math.max(1,members.length-7)
        const nUp=8-members.length+nDown
        if(losers.length<nDown||candidates.length<nUp){viable=false;break}
        stateMoves.push(...losers.slice(0,nDown).map(club=>({club,from:code,to:lower})),...candidates.slice(0,nUp).map(club=>({club,from:lower,to:code})))
      }
      if(viable){
        apply(fields,leagues,stateMoves)
        warning(e,'Projected annual state quota exchange (8+8): exact post-reform admission regulations unavailable.')
      }else warning(e,'State feeder admissions insufficient; no cross-state replacement inferred.')
      continue
    }
    const lowerCodes=regionStates[code].map(lowerDivision)
    if(!lowerCodes.every(lower=>full(leagues.get(lower))))continue
    // East regulation establishes a Landesliga champion pathway for each
    // of the three participating states; subsequent-year use is provisional.
    // North and West's post-reform annual rules are not established here.
    const candidates:Transfer[]=lowerCodes.flatMap(lower=>{
      const g=leagues.get(lower)!,explicit=cal.regulation(lower,g.season)?.promotionAdmissions
      const pool=eligible(lower,code)
      if(code!=='AUT.3.ost'&&!explicit)return []
      return pool.slice(0,explicit?.length??1).map(club=>({club,from:lower,to:code}))
    })
    if(code!=='AUT.3.ost'&&!candidates.length) {
      warning(e,'Post-reform state league admissions await verified annual provisions; no automatic lower-tier exchange.')
      continue
    }
    const field=fields.get(code)!
    let nDown=Math.max(0,field.length+candidates.length-16)
    const bottom=e.table!.slice().reverse().map(r=>r.club).filter(id=>field.includes(id))
    let relegated=bottom.slice(0,nDown)
    if(poolMode){
      // Do not exhaust a state pool without a same-state returning club.
      for(let i=candidates.length-1;i>=0;i--){
        const src=candidates[i].from
        if(fields.get(src)!.length===1&&!relegated.some(id=>lowerDivision(stateByClub[id])===src)){
          candidates.splice(i,1);nDown=Math.max(0,field.length+candidates.length-16);relegated=bottom.slice(0,nDown);i=candidates.length
          warning(e,'State candidate pool would be exhausted; one provisional admission held.')
        }
      }
    }
    if(relegated.length!==nDown||relegated.some(id=>!lowerCodes.includes(lowerDivision(stateByClub[id])))) {
      warning(e,'State destinations unresolved; lower-tier exchange retained.')
      continue
    }
    apply(fields,leagues,[...candidates,...relegated.map(club=>({club,from:code,to:lowerDivision(stateByClub[club])}))])
  }
}

// Opening T3 and feeder scores are absent in January. Hold the first
// exchange; later seasons project the old three regions but respect states.
function legacyPoolExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  const codes=Object.keys(legacyRegionStates),upper=leagues.get('AUT.2')
  if(!full(upper)||!codes.every(code=>full(leagues.get(code))&&cal.input.settings[code]!=='database-only'))return
  if(year===2025)return
  const top=upper!,topField=fields.get('AUT.2')!
  const winners:Transfer[]=codes.flatMap(code=>{
    const e=leagues.get(code)!,licence=cal.regulation(code,e.season)?.promotionLicensed
    const id=e.table!.slice(0,2).map(r=>r.club).find(id=>fields.get(code)?.includes(id)&&
      promotable(cal,e,id,'AUT.2',fields)&&(!reserveTeam(cal.clubs[id],cal.input.options)||!!licence?.includes(id)))
    return id?[{club:id,from:code,to:'AUT.2'}]:[]
  })
  const forced=top.pendingReserveAdmissions??[]
  const bottom=top.table!.slice().reverse().filter(r=>topField.includes(r.club)||forced.includes(r.club))
    .sort((a,b)=>Number(forced.includes(b.club))-Number(forced.includes(a.club)))
  const down=bottom.slice(0,winners.length)
  if(down.length!==winners.length||down.some(row=>!legacyRegionOf(row.club))){warning(top,'Legacy regional allocation unresolved; exchange held.');return}
  const reserveCount=topField.filter(id=>reserveTeam(cal.clubs[id],cal.input.options)&&!down.some(r=>r.club===id)).length+winners.filter(m=>reserveTeam(cal.clubs[m.club],cal.input.options)).length
  if(reserveCount>3){warning(top,'Legacy regional admission would exceed reserve limit; exchange held.');return}
  const professionalDown=down.map(r=>({club:r.club,from:'AUT.2',to:legacyRegionOf(r.club)!}))
  apply(fields,leagues,[...winners,...professionalDown])
  if(top.pendingReserveAdmissions){top.pendingReserveAdmissions=top.pendingReserveAdmissions.filter(id=>!professionalDown.some(move=>move.club===id));if(!top.pendingReserveAdmissions.length)delete top.pendingReserveAdmissions}
  for(const code of codes){
    const e=leagues.get(code)!
    warning(e,'January timeline excludes unverified 2026 reform opening outcomes; legacy three-region format projected.')
    const members=fields.get(code)!
    const stateMoves:Transfer[]=[]
    for(const state of legacyRegionStates[code]){
      const lower=poolDivision(state),g=leagues.get(lower)
      if(!full(g))continue
      const candidate=g!.table!.map(r=>r.club).find(id=>fields.get(lower)?.includes(id)&&promotable(cal,g!,id,code,fields))
      const loser=e.table!.slice().reverse().map(r=>r.club).find(id=>members.includes(id)&&stateByClub[id]===state)
      if(candidate&&loser)stateMoves.push({club:candidate,from:lower,to:code},{club:loser,from:code,to:lower})
    }
    apply(fields,leagues,stateMoves)
    warning(e,'Provisional one-per-state reciprocal feeder exchange; no pre-anchor sporting outcome inferred.')
  }
}
