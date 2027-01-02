import {spanishFeederCodes,spanishFeederDirectory} from './spainFeederData161'
import {italianFeederCodes,italianFeederDirectory} from './italyFeederData161'
import openingAccess from './uefaAccess2025.json'
import {expandedHistory,recordedCutoff,europeanStage,europeanPairs,europeanReservations} from './europeResults'
import {cupRecord,cupPairings} from './europeanCupHistory'
import {calendarOrigin} from './calendarOrigin'
import {leagueResults} from './leagueResults'
import {datedLeagueFixtures,datedStageTemplate} from './datedLeagueFixtures'
import {isRealised} from '../temporal'
import {cafNational160Reservations} from './cafNational160'
import {confirmedPro2027,pro2027} from './global/professional'
import maltaOpening from './qualification-malta-opening.json'
import {openingSeed} from './july'
import {registryReservations} from './registryRules'
import {nationalDraw,stateEntries,stateFallback} from './germanStates160'
import {feederCatalogue} from './feederCatalogue'
import {calibratedClub,usesCalibratedElo} from './eloCalibration'
import { international, protectedDates } from './windows'
import { check, playMatch, validateScore, competitionRates } from './match'
import { unique, type Outcome } from './formats'
import type { Club, Edition, Fixture, Inputs, Pack, Pairing } from './types'

import {day} from '../dateMath'
export {day} from '../dateMath'

export function validDate(date: string) {
  check(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && day(date) === date, 'Invalid date ' + date)
}
export const season = (year: number) => year + '-' + String(year + 1).slice(-2)
export const editionKey = (e: Edition) => e.competition + '/' + e.season
export const matchKey = (e: Edition, id: string) => editionKey(e) + '/' + id
export function warning(e: Edition, message: string) {
  if (!e.warnings.includes(message)) e.warnings.push(message)
}

type Plan = Pairing & Pick<Fixture, 'stage' | 'date'> & Partial<Fixture>

// Index existing club IDs by day instead of retaining two concatenated
// date/club strings for every fixture across the entire timeline.
class DateMembership {
  private readonly days=new Map<string,Set<string>>()
  busy(date:string,home:string,away:string){
    const ids=this.days.get(date)
    return !!ids&&(ids.has(home)||ids.has(away))
  }
  add(date:string,id:string){
    let ids=this.days.get(date)
    if(!ids)this.days.set(date,ids=new Set())
    ids.add(id)
  }
}

type PublishedSlot = {date:string;exact:boolean}

type RecordedGame = Pairing & {date:string;round?:number;publishedDayGroup?:string} & (
  | {source:'historical';score:{hg:number;ag:number}}
  | {source:'scheduled';publishedDate?:true;publishedPairing:true}
)

// One temporary builder per projection. Neither a cursor nor a mutable cache
// survives the command. Recorded dates take priority over generated windows.
export class Calendar {
  readonly clubs: Record<string, Club> = {}
  readonly feederOrigin=new Map<string,number>()
  readonly feeders:Record<string,string[][]>={}
  readonly editions: Edition[] = []
  readonly cutoff?:string
  readonly origin:string
  readonly recordedLeagues=new Map<string,Map<string,RecordedGame>>()
  private readonly opening=new Map<string,Map<string,PublishedSlot>>()
  private readonly publishedTies=new Map<string,string[][]>()
  private readonly fixtureIds = new Map<string,Set<string>>()
  // Both published reservations and projected games block either participant.
  // Entries only accumulate, so a single lookup covers both sources.
  private readonly occupied = new DateMembership()
  // Reservations include the fixture itself; distinguish them from actual
  // bookings before checking a published fixture for a duplicate.
  private readonly materialized = new DateMembership()
  private readonly materializedGrounds = new Set<string>()
  private readonly verifiedDated = new Set<string>()
  private readonly supplementalEditions = new Set<string>()
  hasSupplemental(e:Edition){return this.supplementalEditions.has(editionKey(e))}
  private readonly datedStages=new Set<string>()
  datedTemplate(e:Edition,ids:string[]){
    return datedStageTemplate(this.input.start,e.competition,e.season,this.input.options,ids)
  }
  // Real stage fixtures are booked first. Any club-slot substitutions caused
  // by counterfactual promotion/relegation remain projections, never evidence.
  applyDatedStage(e:Edition,stage:string,ids:string[]){
    const key=editionKey(e)+'/'+stage
    if(this.datedStages.has(key))return true
    const template=this.datedTemplate(e,ids),rows=template?.stages[stage]
    if(!rows||e.fixtures.some(f=>f.stage===stage))return false
    this.datedStages.add(key)
    for(const g of rows)if(g.published){
      for(const id of [g.home,g.away])this.occupied.add(g.date,id)
      const venue=this.input.options.venues?.[g.home]
      if(venue)this.grounds.add(g.date+'/'+venue)
    }
    for(const g of rows.filter(g=>g.published)){
      this.verifiedDated.add(editionKey(e)+'/'+(g.round??g.date)+'/'+g.home+'/'+g.away)
      this.game(e,{date:g.date,round:g.round,home:g.home,away:g.away,stage,counts:true,publishedPairing:true,...(g.exact?{publishedDate:true as const}:{})},undefined,true)
    }
    for(const g of rows.filter(g=>!g.published))this.game(e,{date:g.date,round:g.round,home:g.home,away:g.away,stage,counts:true,projectedMatchday:true})
    warning(e,'Published phase fixtures retained; individual kickoff dates may be provisional.')
    if(template!.substituted)warning(e,'The simulated league field differs from the published field; fixtures involving replacement clubs are projected.')
    return true
  }

  // A complete consecutive block supersedes generated matchdays inside its
  // window. Only advance the projection floor when the earlier field and
  // every intervening matchday are fully accounted for.
  verifiedLeagueRun(e:Edition,ids:string[]){
    if(ids.length%2)return
    const key=editionKey(e)
    const dated=e.fixtures.filter(f=>f.stage==='league'&&f.counts&&f.round!==undefined&&
      this.verifiedDated.has(key+'/'+f.round+'/'+f.home+'/'+f.away))
    if(!dated.length)return
    const first=Math.min(...dated.map(f=>f.round!))
    const firstDate=dated.filter(f=>f.round===first).map(f=>f.originalDate??f.date).sort()[0]
    const prior=new Map(ids.map(id=>[id,0]))
    for(const f of e.fixtures)if(f.stage==='league'&&f.counts&&f.date<firstDate){
      for(const id of [f.home,f.away])prior.set(id,(prior.get(id)??0)+1)
    }
    if(ids.some(id=>prior.get(id)!==first-1))return
    let round=first,through=''
    for(;;round++){
      const fixtures=dated.filter(f=>f.round===round)
      const members=new Set(fixtures.flatMap(f=>[f.home,f.away]))
      if(fixtures.length!==ids.length/2||ids.some(id=>!members.has(id)))break
      for(const f of fixtures){
        const date=f.originalDate??f.date
        if(date>through)through=date
      }
    }
    if(through)return {round:round-1,through}
  }
  private readonly edits?: Inputs['edits']
  // Edition and fixture IDs already exist in the projection. Avoid retaining
  // a second full compound key for each fixture merely to validate edits.
  hasMatch(key:string){
    const separator=key.indexOf('/',key.indexOf('/')+1)
    if(separator<0)return false
    return this.fixtureIds.get(key.slice(0,separator))?.has(key.slice(separator+1))??false
  }
  private readonly latest = new WeakMap<Edition,Map<string,string>>()
  private readonly adjacentDates = new Map<string, [string, string, string, string]>()
  private readonly europeanDates = new Map<string,string>()
  readonly played: Set<string>
  get c455() { return this.input.options.domesticVersion===7 }
  get c454() { return this.c455 || this.input.options.domesticVersion===6 }
  get c453() { return this.c454 || this.input.options.domesticVersion===5 }
  get c452() { return this.c453 || this.input.options.domesticVersion===4 }
  get c45() { return this.c452 || this.input.options.domesticVersion===3 }
  get modern() { return this.c45 || this.input.options.domesticVersion===2 }
  regulation(code:string,label:string) {
    return this.c45 ? this.input.options.regulations?.[code+'/'+label] : undefined
  }
  private readonly cupDates=new DateMembership()
  private readonly grounds=new Set<string>()
  private readonly phaseDays=new Set<string>()
  private readonly protected=new Set<string>()
  private readonly pauses=new WeakMap<Edition,[string,string][]>()
  pause(e:Edition,after:string,before:string) {
    this.pauses.set(e,[[day(after,1),day(before,-1)]])
  }
  // Published delayed cup fixtures retain their official edition label
  // while being played in a later calendar window.
  extendEditionWindow(e:Edition,end:string){
    validDate(end)
    const nominal=(Number(e.season.slice(0,4))+1)+'-07-01'
    check((e.competition==='MAR.Cup'&&end>nominal&&end<=(Number(e.season.slice(0,4))+3)+'-07-01'||e.competition==='TAN.Cup'&&e.season==='2025-26'&&end==='2026-07-05'),'Invalid delayed edition window')
    e.calendarEnd=end
  }
  private arrange(e:Edition,plan:Plan,key:string,notBefore?:string) {
    const {home,away,stage,date}=plan
    const europe=e.competition.startsWith('UEFA.')
    const qualifying=europe && /^(Q[123]|PO)/.test(stage)
    const latest=europe?this.europeanDates:this.latest.get(e)??new Map<string,string>()
    this.latest.set(e,latest)
    const delay=this.input.options.postponements?.[key]
    if(delay) {
      validDate(delay)
      check(delay>=date && delay<=day(date,14),'Postponement outside rescheduling window')
    }
    const year=Number(e.season.slice(0,4)), annual=e.season.length===4
    const end=e.calendarEnd??(year+1)+(annual?'-01-01':'-07-01')
    const league=stage==='league'||stage.startsWith('split-')||!!this.input.options.fixturePolicy&&/^(opening|closing)(-top|-bottom)?$/.test(stage)
    const top=league && /^[A-Z]{3}\.1$/.test(e.competition)
    const h=latest.get(home)??'',a=latest.get(away)??''
    const previous=h>a?h:a
    let floor=year+(annual?'-01-01':'-07-01')
    const earliest=expandedHistory(this.input.options)?this.origin:this.input.start
    if(earliest>floor)floor=earliest
    if(delay&&delay>floor)floor=delay
    if(notBefore&&notBefore>floor)floor=notBefore
    if(previous){
      const rest=day(previous,2)
      if(rest>floor)floor=rest
    }
    const venue=!plan.neutral && this.input.options.venues?.[home]
    const breaks=this.regulation(e.competition,e.season)?.breaks
    const busy=(d:string)=>this.occupied.busy(d,home,away)
    // When a published window conflicts with the rest target, preserve
    // the announced days rather than importing a later postponement.
    const window=qualifying&&!delay&&!notBefore&&plan.tie?this.publishedTies.get(editionKey(e)+'/'+plan.tie)?.[(plan.leg??1)-1]:undefined
    if(window?.length){
      const available=window.filter(d=>d>=floor&&!busy(d)&&(!venue||!this.grounds.has(d+'/'+venue)))
      const rest=(d:string)=>busy(day(d,-1))||busy(day(d,1))?1:busy(day(d,-2))||busy(day(d,2))?2:3
      const best=available.sort((a,b)=>rest(b)-rest(a))[0]
      if(best){
        if(rest(best)<3)warning(e,'Short rest between published fixtures in a qualifying window.')
        return accept(best)
      }
      warning(e,'No free day in the published window. Qualifying date projected outside it.')
    }
    // Try nearby alternatives in both directions. A domestic knockout
    // may move across the weekend, a qualifier must stay in its own week.
    // A generated domestic final has no next round to displace. Check
    // the previous week before taking a protected European midweek.
    const early=notBefore?0:qualifying?2:europe?3:league?0:this.c455 && stage==='final'?7:5
    // Align generated league matchdays around a common weekend. This leaves
    // both opponents the same spare date for a domestic cup or a rearrangement.
    const summerWindow=league && !europe && this.protected.size && date.slice(5)>='07-06' && date.slice(5)<='08-27'
    const anchor=summerWindow ? (Date.parse(date)-Date.parse(year+'-07-11'))/86400000 : 0
    const target=delay??(summerWindow?day(date,7*Math.round(anchor/7)-anchor):date)
    const last=qualifying&&!notBefore?day(date,2):end
    let fallback='', preferred=false
    for(let i=0;;i++) {
      const forward=i?day(target,i):target
      if((forward>=end || forward>last) && (i>early || delay)) break
      for(const d of i && i<=early && !delay ? [forward,day(target,-i)] : [forward]) {
        if(d<floor || d>=end || d>last || (top && international(d,true)) || busy(d)) continue
        if(league && this.cupDates.busy(d,home,away)) continue
        if(breaks?.some(([a,b])=>d>=a&&d<=b) || league && this.pauses.get(e)?.some(([a,b])=>d>=a&&d<=b)) continue
        const before=day(d,-1), after=day(d,1)
        if(busy(before)||busy(after)) continue
        if(venue && [d,before,after].some(v=>this.grounds.has(v+'/'+venue))) continue
        const clash=!europe && (this.protected.has(d)||this.protected.has(before)||this.protected.has(after))
        if(clash && d.slice(5)>='07-07' && d.slice(5)<='08-27') continue
        const short=busy(day(d,-2))||busy(day(d,2))
        if(!clash && !short) return accept(d)
        if(!fallback || (!clash && !preferred)) {
          fallback=d
          preferred=!clash
        }
      }
      if(fallback && i>=(preferred?2:this.phaseDays.has(fallback)?9:4)) break
    }
    // A fixed domestic fixture can consume the entire standard window.
    // Only rescue an otherwise impossible projected qualifier: keep all
    // existing bookings, the previous-leg floor and the two-day rest minimum.
    // The shared qualifying round spans at most four days before its nominal
    // date (e.g. Monday instead of Thursday for the Europa League).
    if(!fallback && qualifying && !delay && !notBefore && !window?.length) {
      for(const offset of [-3,-4]) {
        const d=day(date,offset), before=day(d,-1), after=day(d,1)
        if(d<floor || d>=end || busy(d)||busy(before)||busy(after)) continue
        if(breaks?.some(([a,b])=>d>=a&&d<=b)) continue
        if(venue && [d,before,after].some(v=>this.grounds.has(v+'/'+venue))) continue
        if(!busy(day(d,-2))&&!busy(day(d,2))) {fallback=d;break}
        if(!fallback) fallback=d
      }
      if(fallback) warning(e,'Projected qualifying fixture brought forward due to fixed calendar congestion.')
    }
    check(fallback,'No compatible date within '+(qualifying?'qualifying window ':'season ')+key)
    if(busy(day(fallback,-2))||busy(day(fallback,2))) warning(e,'Congestion reduced the target three-day gap between games.')
    return accept(fallback)
    function accept(d:string) {
      for(const id of [home,away]) latest.set(id,d)
      if(d>day(date,14)) warning(e,'Fixture delayed over two weeks due to congestion.')
      return d
    }
  }
  private readonly rates:ReturnType<typeof competitionRates>
  constructor(readonly input: Inputs,private readonly play:typeof playMatch=playMatch,private readonly finish?:ReadonlySet<string>) {
    if(Object.keys(input.edits).length)this.edits=input.edits
    this.origin=calendarOrigin(input.start,input.options)
    this.cutoff=recordedCutoff(input.options)
    if(this.cutoff)for(const p of input.packs){
      if(!p.competition?.startsWith('UEFA.'))continue
      // Announced UEFA dates take priority over generated domestic windows.
      for(const fixture of europeanReservations(input.start,input.options,p)){
        for(const club of [fixture.home,fixture.away])this.occupied.add(fixture.date,club)
      }
    }
    this.rates=competitionRates(input.options,input.packs)
    if(this.c45 && input.packs.some(p=>p.competition?.startsWith('UEFA.'))) {
      for(let y=2025;y<=Number(input.date.slice(0,4));y++) {
        for(const d of protectedDates(y)) this.protected.add(d)
        for(const d of protectedDates(y,true)) for(const n of [-1,0,1]) this.phaseDays.add(day(d,n))
      }
    }
    if(this.c45) for(const p of input.packs) {
      if(p.competition==='ENG.FA' && p.ties?.length) for(const id of Object.keys(p.clubs))
        for(const offset of [-1,0,1]) this.cupDates.add(day('2026-01-10',offset),id)
    }
    this.played = new Set(input.played)
    const register = (c: Club, estimate?: number) => {
      unique([c.id])
      // UEFA eligibility follows the participating association. Preserve
      // geographic affiliations on the original pack and on older saves.
      if (this.modern) {
        if (c.association==='NIR' && c.name==='Derry City FC') c={...c,association:'IRL'}
        if (c.association==='WAL' && ['Cardiff City FC','Swansea City AFC','Wrexham AFC','Newport County AFC'].includes(c.name))
          c={...c,association:'ENG'}
      }
      if (c.eloDate) {
        validDate(c.eloDate)
        check(c.eloDate <= input.start && (c.eloSource !== 'clubelo_previous_close' || c.eloDate < input.start), 'Future rating')
      }
      check(c.elo === null || Number.isFinite(c.elo), 'Invalid Elo')
      const previous = this.clubs[c.id]
      if (previous?.elo != null && c.elo != null) check(previous.elo === c.elo, 'Conflicting Elo for ' + c.id)
      if (!previous || previous.elo === null) {
        const value = input.options.estimates?.[c.id] ?? estimate ?? c.estimate ?? previous?.estimate ?? 1450
        check(Number.isFinite(value), 'Invalid estimate')
        const entry=c.elo == null ? { ...c, estimate: value } : c
        this.clubs[c.id] = usesCalibratedElo(input.options.eloPolicy)?calibratedClub(entry,input.start,input.options.eloPolicy,calendarOrigin(input.start,input.options)):entry
      }
    }
    for (const p of input.packs) {
      check(p.start === input.start, 'Mixed historical starts')
      // These published continental matches bypass arrange(). Reserve their
      // dates before any domestic template is projected, in either pack order.
      if(p.continental?.calendar){
        const {games,qualifying}=p.continental
        const professional=p.continental.professional&&input.date>=confirmedPro2027&&
          !p.continental.access?.some(a=>a.competition==='OFC.pro'&&a.year===2027)?pro2027:undefined
        for(const rows of [professional,games.ofc,games.pro,games.elite,games.cl,games.conf,qualifying]){
          for(const [date,home,away] of rows??[])if(date>=input.start){
            this.occupied.add(date,home)
            this.occupied.add(date,away)
          }
        }
      }
      for (const [id, c] of Object.entries(p.clubs)) {
        check(id === c.id, 'Club ID mismatch')
        register(c, p.estimates?.[id])
      }
      const cutoff=input.options.historicalCutoff
      const season=p.competition+'/'+p.season
      // Clausura has a dedicated stage-aware consumer on July opening saves.
      // Do not reserve those dates in unsupported January-opening histories.
      const rows=!(season==='ARG.1/2026'&&input.start!=='2026-07-01')&&input.options.resultPolicy&&leagueResults(p.competition,p.season,input.options.resultPolicy)
      const recorded=new Map<string,RecordedGame>()
      const rearranged=new Map<string,string>()
      // A published four-leg season can have the same home/away pair
      // twice. Match each occurrence to its own opening round in date order.
      const slots=new Map<string,number[]>()
      if(rows&&rows.length&&(input.options.resultPolicy==='europe-v3'||input.options.resultPolicy==='europe-v4'||input.options.resultPolicy==='europe-v5'||input.options.resultPolicy==='europe-open-v5'||input.options.resultPolicy==='europe-v6'||input.options.resultPolicy==='europe-v7'||input.options.resultPolicy==='europe-v8'||input.options.resultPolicy==='europe-open-v8')&&p.scheduled?.length){
        for(const game of [...p.scheduled].sort((a,b)=>a.round-b.round)){
          const key=game.home+'/'+game.away
          if(!slots.has(key))slots.set(key,[])
          slots.get(key)!.push(game.round)
        }
        for(const [key,rounds] of slots)if(rounds.length===1)slots.delete(key)
      }
      const pairing=(home:string,away:string,round:number)=>{
        const key=home+'/'+away
        return slots.has(key)?key+'/'+round:key
      }
      if(rows&&rows.length&&cutoff){
        for(const [date,home,away,hg,ag] of rows){
          // July core packs already include the first half of calendar-year leagues.
          // V6 includes one independently sourced award absent from the January
          // core (Podillya–Prykarpattia). No general pre-anchor backfill.
          const openingAward=(input.options.resultPolicy==='europe-v6'||input.options.resultPolicy==='europe-v7'||input.options.resultPolicy==='europe-v8')&&season==='UKR.2/2025-26'&&
            date==='2025-09-28'&&home==='1e4f11fc5575bfb6aa6d'&&away==='c448abfe78b148247dbf'&&hg===0&&ag===3
          const brazilOpening=(input.options.resultPolicy==='europe-v7'||input.options.resultPolicy==='europe-v8')&&season==='BRA.1/2026'&&input.start==='2026-07-01'&&typeof date==='string'&&date<'2026-07-01'
          if(typeof date!=='string'||date<input.start&&!openingAward&&!brazilOpening)continue
          check(typeof home==='string'&&typeof away==='string'&&typeof hg==='number'&&typeof ag==='number'&&p.clubs[home]&&p.clubs[away],'Invalid league result')
          // Generated calendars consume every meeting. Only a published
          // template needs lookup by directed pairing to replace a fixture.
          const key=home+'/'+away
          const round=slots.get(key)?.shift()
          const pair=round!==undefined?pairing(home,away,round):!p.scheduled?.length&&(input.options.resultPolicy==='europe-v3'||input.options.resultPolicy==='europe-v4'||input.options.resultPolicy==='europe-v5'||input.options.resultPolicy==='europe-open-v5'||input.options.resultPolicy==='europe-v6'||input.options.resultPolicy==='europe-v7'||input.options.resultPolicy==='europe-v8'||input.options.resultPolicy==='europe-open-v8')?key+'/'+date:key
          if(date>=cutoff){
            // A provisional round may already have passed. Keep the actual
            // pairing playable, without copying its outcome into the save.
            rearranged.set(pair,date)
            if(date>cutoff)continue
            recorded.set(pair,{date,home,away,source:'scheduled',publishedDate:true,publishedPairing:true})
          }else{
            recorded.set(pair,{date,home,away,score:{hg,ag},source:'historical'})
          }
          for(const club of [home,away])this.occupied.add(date,club)
          const venue=input.options.venues?.[home]
          if(venue)this.grounds.add(date+'/'+venue)
        }
      }
      const dated=datedLeagueFixtures(input.start,p.competition,p.season,input.options)
      for(const g of dated){
        const {date,round,home,away,score,exact}=g
        this.supplementalEditions.add(season)
        validDate(date)
        check((round===undefined||Number.isInteger(round)&&round>=1)&&home!==away&&p.clubs[home]&&p.clubs[away],'Invalid supplemental league fixture')
        const pair=home+'/'+away
        const seenKey=season+'/'+(round??date)+'/'+pair
        check(!this.verifiedDated.has(seenKey),'Duplicate supplemental league fixture '+seenKey)
        this.verifiedDated.add(seenKey)
        if(score)validateScore(score)
        const slot=p.scheduled?.length?pairing(home,away,round??0):pair+'/'+date
        const previous=recorded.get(slot)
        if(previous?.source==='historical'){
          check(previous.date===date&&(!score||previous.score.hg===score.hg&&previous.score.ag===score.ag),'Conflicting supplemental score '+seenKey)
          recorded.set(slot,{...previous,round})
        }else{
          const group=round===undefined?{publishedDayGroup:date}:{}
          recorded.set(slot,score?{date,round,home,away,...group,source:'historical',score}:
            {date,round,home,away,...group,source:'scheduled',...(exact?{publishedDate:true as const}:{}),publishedPairing:true})
        }
        for(const club of [home,away])this.occupied.add(date,club)
        const venue=input.options.venues?.[home]
        if(venue)this.grounds.add(date+'/'+venue)
      }
      if(recorded.size)this.recordedLeagues.set(season,recorded)
      const prefix=p.competition+'/'+p.season+'/'
      if(p.fixtureRevision&&p.start==='2026-07-01') for(const tie of p.ties??[]){
        if(!Array.isArray(tie)) {
          const {id,round}=tie as {id:string;round:number}
          this.publishedTies.set(prefix+id,p.legWindows?.slice(2*round-2,2*round)??[])
        }
      }
      const provisional=new Set(p.opening?.provisional)
      let published=this.opening.get(season)
      for (const g of p.scheduled ?? []) {
        const pair=g.home+'/'+g.away
        if(p.fixtureRevision){
          const stage=p.tier||p.competition.startsWith('UEFA.')?'league':
            p.competition==='ENG.FA'?'R3':p.competition==='ENG.EFL'||p.competition==='ESP.Supercup'?'SF':
            p.competition.endsWith('.Cup')?'round-1':'final'
          const slot=pairing(g.home,g.away,g.round)
          const record=recorded.get(slot)
          const actual=record?.date??rearranged.get(slot)
          if(!published)this.opening.set(season,published=new Map())
          published.set(stage+'/'+pair+(p.tier?'/'+g.round:''),{date:actual??g.date,exact:input.options.schedulePolicy!=='published-2027-v1'&&!!input.options.schedulePolicy&&record?.source==='scheduled'?!!record.publishedDate:!!actual||!provisional.has(pair)})
        }
        check(Object.keys(g).every(k => ['home', 'away', 'date', 'round'].includes(k)), 'Unexpected scheduled result')
      }
      for (const g of [...p.results, ...p.scheduled ?? []]) {
        validDate(g.date)
        check(g.home !== g.away && p.clubs[g.home] && p.clubs[g.away], 'Invalid historical clubs')
        check(('hg' in g) === (g.date < input.start), 'Historical cutoff violation')
        const pair=pairing(g.home,g.away,g.round??0)
        if(recorded.has(pair))continue
        const fixedDate=rearranged.get(pair)??g.date
        const venue=this.c45 && input.options.venues?.[g.home]
        if(venue)this.grounds.add(fixedDate+'/'+venue)
        for (const club of [g.home, g.away]) this.occupied.add(fixedDate,club)
      }
    }
    if(input.options.qualificationPolicy==='annex-v3'&&input.start==='2026-01-01'){
      const maltese=input.packs.find(p=>p.competition==='MLT.1')
      if(maltese&&!maltese.results.length)for(const f of [...maltaOpening.recorded,...maltaOpening.schedule]){
        for(const id of [f.home,f.away])this.occupied.add(f.date,id)
        const venue=input.options.venues?.[f.home]
        if(venue)this.grounds.add(f.date+'/'+venue)
      }
      if(!input.packs.some(p=>p.competition==='NIR.LeagueCup')&&input.packs.some(p=>p.competition==='NIR.1')){
        for(const id of ['e113a3040f8a13d5592a','b6f032c17305c7de0197'])this.occupied.add('2026-01-27',id)
        for(const id of ['b92ee2db6c7005c02c18','842b1526b3cf1e9cbd6c'])this.occupied.add('2026-01-28',id)
      }
    }
    if(input.options.registryPolicy!==undefined)for(const g of registryReservations(input.start,input.packs,true)){
      for(const id of [g.home,g.away])this.occupied.add(g.date,id)
    }
    if(input.start==='2026-01-01'&&expandedHistory(input.options)&&input.packs.some(p=>p.competition==='UEFA.cl')){
      for(const club of openingAccess.clubs)if(!this.clubs[club.id])register(club as Club)
    }
    for(const g of cafNational160Reservations(input.start,input.packs))for(const id of [g.home,g.away])this.occupied.add(g.date,id)
    if(input.start==='2026-07-01'&&input.packs.some(p=>p.competition==='GER.Cup'&&p.rules?.dfbJuneDraw===true)){
      for(const game of nationalDraw)for(const id of [game.home,game.away])this.occupied.add(game.date,id)
    }
    if(spanishFeederCodes.every(code=>input.packs.some(p=>p.competition===code)))
      for(const club of spanishFeederDirectory(input.start))if(!this.clubs[club.id])register(club)
    if(italianFeederCodes.every(code=>input.packs.some(p=>p.competition===code)))
      for(const club of italianFeederDirectory(input.start))if(!this.clubs[club.id])register(club)
    for (const c of input.options.reserve ?? []) register(c)
    for(const [code,groups] of Object.entries(feederCatalogue(input))){
      const pools=code==='ROU.3'?[0,2,4,6].map(i=>[...groups[i],...groups[i+1]]):groups
      this.feeders[code]=pools.map((group,i)=>group.map(club=>{
        this.feederOrigin.set(club.id,i)
        // The stable Turkish feeder IDs may already appear in a cup-only pack.
        // Preserve that registration (and its rating), rather than mint an alias.
        if(code==='TUR.4'&&this.clubs[club.id])check(this.clubs[club.id].association==='TUR','Feeder identity mismatch '+club.id)
        else {check(!this.clubs[club.id],'Duplicate feeder club '+club.id);register(club)}
        return club.id
      }))
    }
    // Standalone Landespokale also work with database-only parent leagues.
    // Reuse live Oberliga membership and its seasonal estimate when available.
    for(const p of input.packs){
      if(!Object.hasOwn(stateEntries,p.competition)&&!(p.competition==='GER.Cup'&&p.rules?.dfbJuneDraw===true))continue
      for(const club of stateFallback(p.competition,input.start))if(!this.clubs[club.id])register(club)
    }
  }
  add(e: Edition, id: string) {
    const c = this.clubs[id]
    check(c && Object.hasOwn(this.clubs, id), 'Unknown entrant ' + id)
    e.clubs[id] = c
    if (c.eloSource === 'archive_snapshot' || c.eloMarker) warning(e, 'Includes provisional or archive-snapshot Elo observations.')
    if (c.elo === null) warning(e, 'Unrated clubs use separate estimates (default 1450).')
    if (c.placeholder) warning(e, 'Missing access-list entrants represented by synthetic clubs.')
  }
  open(code: string, title: string, label: string, ids: string[], pack?: Pack, stage = 'league') {
    const e: Edition = { competition: code, title, season: label, clubs: {}, fixtures: [], movements: [], complete: false, warnings: [] }
    this.editions.push(e)
    for (const id of unique(ids, code).slice().sort()) this.add(e, id)
    if (pack) {
      if (pack.status === 'retrospective_membership_only') warning(e, 'Retrospective membership only. No verified results.')
      if (!pack.opening && pack.status === 'provisional_results') warning(e, 'Provisional results. Unrecorded pairings scheduled as simulations.')
      for (const g of pack.results) {
        validateScore(g)
        check(typeof g.counts === 'boolean' && !!g.id, 'Invalid historical fixture')
        const f: Fixture = {
          id: g.id, stage, date: g.date, home: g.home, away: g.away, counts: g.counts,
          ...(g.date<this.origin
            ?{source:'historical' as const,score:{hg:g.hg,ag:g.ag}}
            :{source:'scheduled' as const,publishedPairing:true,publishedDate:true})
        }
        if (g.round != null) f.round = g.round
        this.game(e, f, undefined, true)
      }
    }
    return e
  }
  game(e: Edition, plan: Plan, first?: Fixture, recorded = false) {
    const { home, away, stage } = plan
    check(home !== away, 'Self fixture')
    this.add(e, home)
    this.add(e, away)
    const occurrence=recorded&&stage==='league'&&!plan.round&&(this.input.options.resultPolicy==='europe-v3'||this.input.options.resultPolicy==='europe-v4'||this.input.options.resultPolicy==='europe-v5'||this.input.options.resultPolicy==='europe-open-v5'||this.input.options.resultPolicy==='europe-v6'||this.input.options.resultPolicy==='europe-v7'||this.input.options.resultPolicy==='europe-v8'||this.input.options.resultPolicy==='europe-open-v8')
      ?plan.date:undefined
    const baseId = plan.id ?? [encodeURIComponent(stage),encodeURIComponent(plan.round??occurrence??''),
      encodeURIComponent(plan.leg??''),encodeURIComponent(home),encodeURIComponent(away)].join(':')
    const edition=editionKey(e)
    let ids=this.fixtureIds.get(edition)
    if(!ids)this.fixtureIds.set(edition,ids=new Set())
    // In a partial published multi-leg league, the generated round number
    // can coincide with a sourced round for another meeting of the same
    // directed pair. Keep the real fixture's ID and disambiguate only the
    // residual projected match. Never suppress a duplicate source fixture.
    const projectedCollision=ids.has(baseId)&&this.input.options.schedulePolicy==='published-2027-v3'&&
      stage==='league'&&!recorded&&!plan.id&&!plan.score&&!plan.publishedPairing&&
      this.hasSupplemental(e)&&this.verifiedDated.has(edition+'/'+plan.round+'/'+home+'/'+away)&&
      e.fixtures.some(f=>f.id===baseId&&(f.publishedPairing||f.source==='historical'))
    const id=projectedCollision?baseId+':projected':baseId
    if(projectedCollision)plan={...plan,projectedMatchday:true}
    const key = matchKey(e, id)
    check(!ids.has(id),'Duplicate match '+key)
    ids.add(id)
    // A playoff can repeat a league pairing, even at the same ground.
    const publication=!projectedCollision&&!plan.score&&this.opening.get(edition)?.get(stage+'/'+home+'/'+away+
      (stage==='league'&&!e.competition.startsWith('UEFA.')?'/'+plan.round:''))
    const publishedTie=plan.tie&&this.publishedTies.has(edition+'/'+plan.tie)
    const seedSide=publishedTie&&plan.tie?openingSeed(plan.tie):undefined
    if(publication){
      plan={...plan,date:publication.date}
      recorded=true
    }
    if(this.cutoff&&!plan.score&&!projectedCollision){
      const game=e.competition.startsWith('UEFA.')
        ?europeanStage(this.input.start,this.input.options,e,stage)?.byPair.get(home+'/'+away)
        :cupRecord(e.competition,e.season,stage,home,away,this.input.options.resultPolicy)
      if(game){
        const score=game.date<this.cutoff?game.score:undefined
        plan={...plan,date:game.date,publishedDate:true,publishedPairing:true,
          ...(score?{source:'historical',score}: {})}
        recorded=true
      }
    }
    let date = plan.date
    validDate(date)
    if (recorded && !plan.score) check(date >= this.origin, 'Pre-start schedule without result')
    const clashPolicy=!!this.input.options.schedulePolicy
    const venue=!plan.neutral&&this.input.options.venues?.[home]
    const clash=clashPolicy&&recorded&&!plan.score&&date>=(this.input.options.historicalCutoff??this.origin)&&
      (this.materialized.busy(date,home,away)||!!venue&&this.materializedGrounds.has(date+'/'+venue)||
        !!first&&date<=first.date)
    if(clash){
      // Fixed dates take precedence over projected matches. If two fixed
      // future bookings conflict, keep the first and move the second forward.
      // Historical scored fixtures never enter this path.
      const floor=first&&first.date>=date?day(first.date,2):day(date,1)
      date=this.arrange(e,plan,key,floor)
      const {publishedDate:_publishedDate,...moved}=plan
      plan=moved
      warning(e,'Fixture postponed due to a calendar clash; replacement date projected.')
    }
    if (!recorded) {
      check(date >= (expandedHistory(this.input.options)?this.origin:this.input.start), 'Cannot invent pre-start fixtures')
      const busy=(d:string)=>this.occupied.busy(d,home,away)
      if (this.c45) date=this.arrange(e,plan,key)
      else if (this.input.options.domesticVersion===2) {
        const latest=e.competition.startsWith('UEFA.') ? this.europeanDates :
          this.latest.get(e)??new Map<string,string>()
        this.latest.set(e,latest)
        const delay=this.input.options.postponements?.[key]
        if (delay) {
          validDate(delay)
          check(delay>=date && delay<=day(date,14),'Postponement outside rescheduling window')
          date=delay
        }
        // A delayed return leg cannot be overtaken by the next round.
        for (const id of [home,away]) {
          const prior=latest.get(id)
          if (prior && date<=prior) date=day(prior,1)
        }
        const league=/^[A-Z]{3}\.1$/.test(e.competition) && (stage==='league'||stage.startsWith('split-'))
        const blocked=(d:string)=>busy(d)||league && international(d)
        // Summer leagues can leave two qualifying opponents with disjoint
        // rest days for over 60 days. Search up to the actual edition boundary.
        const end=e.calendarEnd??(Number(e.season.slice(0,4))+1)+(e.season.length===4?'-01-01':'-07-01')
        let available=''
        for (const gap of [3,2]) {
          for (let i=0;gap===2 || i<=2;i++) {
            const d=i?day(date,i):date
            if (d>=end) break
            if (blocked(d)) continue
            // Many competitions test the same rest windows. Cache only dates,
            // never bookings, within this projection.
            let adjacent=this.adjacentDates.get(d)
            if (!adjacent) {
              adjacent=[day(d,-1),day(d,1),day(d,-2),day(d,2)]
              this.adjacentDates.set(d,adjacent)
            }
            if (busy(adjacent[0])||busy(adjacent[1])) continue
            if (gap>2 && (busy(adjacent[2])||busy(adjacent[3]))) continue
            available=d
            break
          }
          if (available) {
            if (gap<3) warning(e,'Congestion reduced the target three-day gap between games.')
            break
          }
        }
        check(available, 'No date within season '+key)
        if (available>day(plan.date,14)) warning(e,'Fixture delayed over two weeks due to congestion.')
        date=available
        for (const id of [home,away]) latest.set(id,date)
      } else while (busy(date)) date=day(date,1)
    }
    const ground=this.c45 && !plan.neutral && this.input.options.venues?.[home]
    if(ground) this.grounds.add(date+'/'+ground)
    for (const c of [home, away]) {
      this.occupied.add(date,c)
      if(clashPolicy)this.materialized.add(date,c)
    }
    if(clashPolicy&&ground)this.materializedGrounds.add(date+'/'+ground)
    const cutoff=this.input.options.historicalCutoff
    const rawUnknown=!!cutoff&&!plan.score&&(date<cutoff||!recorded&&plan.date<cutoff)
    const verifiedDated=!projectedCollision&&this.verifiedDated.has(edition+'/'+(plan.round??plan.publishedDayGroup??plan.date)+'/'+home+'/'+away)
    const fallbackPolicy=this.input.options.gapFillPolicy
    // Verified scores always win. Only actual pre-kickoff dates may be simulated.
    const gapFill=rawUnknown&&(fallbackPolicy==='deterministic-v2'||!verifiedDated&&fallbackPolicy==='deterministic-v1')&&date>=this.origin&&date<cutoff!
    const unknown=rawUnknown&&!gapFill&&!(fallbackPolicy==='deterministic-v2'&&date>=cutoff!)
    const f: Fixture = { source: 'scheduled', counts: true, ...plan, id, date,
      ...(seedSide?{seededClub:(seedSide==='first')===(plan.leg===1)?home:away}:{}),
      ...(publication||publishedTie?{publishedPairing:true as const}:{}),
      ...(!clash&&(publication?publication.exact:cutoff&&recorded&&(!verifiedDated||this.input.options.schedulePolicy==='published-2027-v1'||!this.input.options.schedulePolicy||plan.source==='historical'||plan.publishedDate))?{publishedDate:true as const}:{}),
      ...(unknown?{historicalUnknown:true as const}:{}),
      ...(gapFill?{gapFallback:true as const}:{}) }
    if(f.deciding&&f.source==='historical'&&f.score&&!f.winner){
      const margin=f.score.hg-f.score.ag+(first?.score?first.score.ag-first.score.hg:0)
      const diff=margin|| (f.score.kicks?f.score.kicks[0]-f.score.kicks[1]:0)
      check(diff&&((margin===0)===!!f.score.kicks),'Missing or unexpected recorded knockout decision '+key)
      f.winner=diff>0?home:away
    }
    if(unknown)warning(e,'Historical fixtures/results are incomplete; unsourced matches are not simulated.')
    if(gapFill)warning(e,'Unverified pre-start gap fixtures were deterministically simulated and labeled as simulated.')
    if(this.c45 && recorded && e.competition.startsWith('UEFA.')) for(const id of [home,away]) {
      if(date>(this.europeanDates.get(id)??'')) this.europeanDates.set(id,date)
    }
    if (this.modern && plan.date!==date) f.originalDate=plan.date
    const revision=this.input.regenerations?.[key]
    if(revision&&!f.score&&!unknown)f.regeneration=revision
    const edit = this.edits?.[key]
    const ready = !f.firstLeg || first?.score
    const selected=this.finish?.has(edition) || (this.finish?.has('UEFA/qualifying/'+e.season) &&
      e.competition.startsWith('UEFA.') && /^(Q[123]|PO)/.test(stage))
    if(selected&&ready&&f.counts&&!unknown&&!f.score&&!edit&&date>=this.input.date)
      this.played.add(key)
    const due = isRealised(date,this.input.date) || this.played.has(key) || edit
    const result = ready && !unknown && (edit || (!f.score && due)) ?
      this.play(f, this.clubs, this.input.seed, key, this.rates?.get(e.competition)??this.input.options, this.input.settings[e.competition] === 'detailed' && (this.input.options.realRosters===undefined||date>=this.origin), first, edit) : f
    e.fixtures.push(result)
    return result
  }
  tie(e: Edition, stage: string, home: string, away: string, date: string, legs = 1, neutral = false,
    ref = stage, returnDate = day(date, 7), directKicks = false, drawWinner?: string, noExtraTime = false, awayGoalsRule = false): Outcome | undefined {
    check(legs === 1 || (legs === 2 && returnDate > date), 'Invalid legs or return date')
    check(!drawWinner || drawWinner === home || drawWinner === away, 'Invalid tie preference')
    const preference = drawWinner ? { drawWinner, noExtraTime } : {}
    const first = this.game(e, { home, away, stage, tie: ref, date, leg: 1, neutral, deciding: legs === 1, directKicks: legs === 1 && directKicks,
      ...(legs === 1 ? preference : {}) })
    const last = legs === 1 ? first : this.game(e, {
      home: away, away: home, stage, tie: ref, ...(neutral&&e.competition==='JAM.1'?{neutral:true}:{}),
      date: returnDate > first.date ? returnDate : day(first.date, 1), leg: 2, firstLeg: first.id, deciding: true, ...(awayGoalsRule?{awayGoalsRule:true}:{}), ...(directKicks ? { directKicks } : {}), ...preference
    }, first)
    if (last.winner) return { winner: last.winner, loser: last.winner === home ? away : home }
  }
  round(e: Edition, stage: string, pairs: Pairing[], date: string, legs = 1, neutral = false, directKicks = false, returnDate?:string, awayGoalsRule=false) {
    unique(pairs.flatMap(p => [p.home, p.away]), stage)
    if(this.cutoff){
      const participants=pairs.flatMap(g=>[g.home,g.away])
      const known=europeanPairs(this.input.start,this.input.options,e,stage,participants)
        ??cupPairings(e.competition,e.season,stage,this.cutoff,participants,this.input.options.resultPolicy)
      if(known)pairs=known
    }
    const results = pairs.map(({ home, away }, i) => this.tie(e, stage, home, away, date, legs, neutral,
      stage + '.' + (i + 1), returnDate, directKicks,undefined,false,awayGoalsRule))
    if (results.every(r => !!r)) return results.map(r => r!.winner)
  }
}
