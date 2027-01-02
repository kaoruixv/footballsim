import {calendarOrigin} from './calendarOrigin'
import {clubResultPhase} from '../temporal'
import {expansionClub,openingRatingSettlement,ratingSwing,snapshotRating,usesCalibratedElo} from './eloCalibration'
import type {Club, Inputs, State, RatingSettlement} from './types'
import {strength,playMatch,check,homeEdge} from './match'

/** The calendar date is the first unplayed day. January/July 1 settle the
 * preceding six months, including the final day, before any new games. */
export function nextRatingBoundary(date:string) {
  const year=Number(date.slice(0,4))
  return date.slice(5)<'07-01'?year+'-07-01':(year+1)+'-01-01'
}
const round=(n:number)=>Math.round(n*100)/100
export function ratingExpectation(home:number,away:number,advantage:number) {
  return 1/(1+10**((away-home-advantage)/400))
}

/** Development variance is additional to ordinary K-rated match results.
 * Only sustained surprise counts: a five percentage-point deadband, sample
 * shrinkage, and a small seeded amplitude variation that cannot flip the sign. */
export function performanceSwing(seed:number,id:string,date:string,residual:number,played:number,balanced=false){
  if(!played)return 0
  const surprise=residual/played
  const excess=Math.max(0,Math.abs(surprise)-.05)
  if(!excess)return 0
  const confidence=played/(played+8)
  const variation=1+ratingSwing(seed,id,date,10)/100
  return round(Math.sign(surprise)*Math.min(balanced?15:35,(balanced?90:180)*excess*confidence*variation))
}

export function settleRatings(state:State):RatingSettlement[] {
  // Source packs/edition clubs must remain immutable. Synthetic access-list
  // entrants use their model estimate just like other unrated clubs.
  const v2=usesCalibratedElo(state.options.eloPolicy)
  const v10=state.options.eloPolicy==='half-year-v10'||state.options.eloPolicy==='half-year-v11'||state.options.eloPolicy==='half-year-v12'||(state.options.eloPolicy==='half-year-v13'||(state.options.eloPolicy==='half-year-v14'||(state.options.eloPolicy==='half-year-v15'||state.options.eloPolicy==='half-year-v16')))
  const origin=v10?calendarOrigin(state.start,state.options):state.start
  // Before the first boundary there are no games eligible to settle.
  if(state.date<nextRatingBoundary(origin))return v2?[openingRatingSettlement(state)]:[]
  const balanced=state.options.eloPolicy==='half-year-v9'||v10
  const performanceBased=balanced||(state.options.eloPolicy==='half-year-v4'||state.options.eloPolicy==='half-year-v5'||state.options.eloPolicy==='half-year-v6'||state.options.eloPolicy==='half-year-v7'||state.options.eloPolicy==='half-year-v8')
  const european=v2?new WeakSet<State['editions'][number]['fixtures'][number]>():undefined
  const bases=new Map<string,number>()
  const games=new Map<string,State['editions'][number]['fixtures']>()
  // A catalogue repeats the same match dates across leagues. Resolve each
  // date once per projection and keep references only until settlement.
  const byDay=new Map<string,State['editions'][number]['fixtures']>()
  for(const e of state.editions){
    for(const c of Object.values(e.clubs)) if(!bases.has(c.id))bases.set(c.id,strength(c))
    const settled=new Set<string>()
    for(const f of e.fixtures){
      if(!f.counts||f.historicalUnknown||f.date<origin||clubResultPhase(f,state.date)!=='realised'||settled.has(f.id))continue
      settled.add(f.id)
      let list=byDay.get(f.date)
      if(!list){
        const boundary=nextRatingBoundary(f.date)
        if(boundary>state.date)continue
        list=games.get(boundary)??[]
        games.set(boundary,list)
        byDay.set(f.date,list)
      }
      list.push(f)
      if(e.competition.startsWith('UEFA.'))european?.add(f)
    }
  }
  // Keep the V9 transfer and elite damping. Expansion participants settle
  // only the paired transfer, including during moves through inactive pools.
  const expansion=new Set<string>()
  if(balanced){
    const register=(c:Club)=>{
      if(expansionClub(c,state.start))expansion.add(c.id)
    }
    for(const p of state.packs)for(const c of Object.values(p.clubs))register(c)
    for(const c of state.options.reserve??[])register(c)
  }
  const current=new Map(bases)
  const result:RatingSettlement[]=v2?[openingRatingSettlement(state)]:[]
  for(const [id,c] of Object.entries(result[0]?.changes??{}))current.set(id,c.after)
  const leagueCodes=v2?new Set(state.packs.filter(p=>p.tier!==null).map(p=>p.competition)):undefined
  for(let date=nextRatingBoundary(origin);date<=state.date;date=nextRatingBoundary(date)){
    const totals=new Map<string,{delta:number;played:number;residual:number}>()
    const record=(id:string,change:number,residual:number)=>{
      const previous=totals.get(id)
      if(previous){previous.delta+=change;previous.played++;previous.residual+=residual}
      else totals.set(id,{delta:change,played:1,residual})
    }
    const list=games.get(date)??[]
    // Use integer hundredths for each zero-sum adjustment. Every game is
    // evaluated against the same opening ratings, not a moving daily rating.
    for(const f of list){
      const h=current.get(f.home)!,a=current.get(f.away)!
      check(Number.isFinite(h)&&Number.isFinite(a),'Missing settlement club rating')
      const {hg,ag}=f.score!
      const actual=hg>ag?1:hg<ag?0:.5
      const isEurope=european?.has(f)??false
      const residual=actual-ratingExpectation(h,a,f.neutral?0:homeEdge(state.options))
      const raw=(balanced?(isEurope?1500:1000):(isEurope?1800:1200))*residual
      const winner=raw>=0?h:a
      // Club elite gains are damped, not suppressed; both sides share the transfer.
      const factor=v2?Math.max(.65,1-Math.max(0,winner-1930)/600):1
      const change=Math.round(raw*factor)
      const bonus=isEurope&&!expansion.has(change>0?f.home:f.away)?Math.round(Math.abs(change)*.15):0
      record(f.home,change+(change>0?bonus:0),residual)
      record(f.away,-change+(change<0?bonus:0),-residual)
    }
    // Use the league occupied during the settled window, not next season's
    // promoted/relegated membership. Regional groups remain separate.
    const targets=new Map<string,number>()
    if(v2){
      for(const e of state.editions){
        if(!leagueCodes?.has(e.competition)||!e.table?.length)continue
        const year=Number(e.season.slice(0,4))
        const from=year+(e.season.length===4?'-01-01':'-07-01')
        const until=(year+1)+(e.season.length===4?'-01-01':'-07-01')
        if(date<=from||date>until)continue
        const ids=e.table.map(r=>r.club).filter(id=>current.has(id)&&!e.clubs[id]?.placeholder)
        if(!ids.length)continue
        const mean=ids.reduce((sum,id)=>sum+current.get(id)!,0)/ids.length
        for(const id of ids)if(!targets.has(id))targets.set(id,mean)
      }
    }
    const changes:RatingSettlement['changes']={}
    for(const id of [...new Set([...totals.keys(),...targets.keys(),...Object.keys(v2?result[0].changes:{})])].sort()){
      const {delta,played,residual}=totals.get(id)??{delta:0,played:0,residual:0}
      const before=current.get(id)!
      let after=before+delta/100
      // No performance signal exists while a feeder is dormant. The
      // pre-V9 anchor and pull must still replay exactly for old saves.
      if(v2&&!(balanced&&(!played||expansion.has(id)))){
        const base=bases.get(id)??before
        const gap=base-after
        // Very weak long-term anchor, beyond a 100-point freedom band.
        const anchor=Math.sign(gap)*Math.min(5,Math.max(0,Math.abs(gap)-100)*.025)
        const league=targets.get(id)
        const pull=league===undefined?0:Math.max(balanced?-5:-12,Math.min(balanced?5:12,(league-after)*(balanced ? .015 : .04)))
        const swing=performanceBased?performanceSwing(state.seed,id,date,residual,played,balanced):ratingSwing(state.seed,id,date,state.options.eloPolicy==='half-year-v3'?35:26)
        after=Math.max(350,Math.min(2400,after+anchor+pull+swing))
      }
      // Only a directly selected January 2027 historical opening uses the global
      // snapshot. Other timelines settle their own simulated or edited outcomes.
      if(v10&&date==='2027-01-01'&&(state.options.historicalCutoff===date||!!state.options.schedulePolicy&&state.options.historicalCutoff==='2027-01-02'))after=snapshotRating(id,date,state.options.eloPolicy)??after
      after=round(after)
      changes[id]={before,after,played}
      current.set(id,after)
    }
    result.push({date,matches:list.length,changes})
  }
  return result
}

// Sparse reads for a single squad or match report. Respect the Elo window
// pinned at reservation without indexing every club in every settlement.
export function fixtureRating(state:Pick<State,'ratingHistory'|'ratingAsOf'>,club:Club,identity:string,date:string){
  const asOf=state.ratingAsOf?.[identity]??date
  const history=state.ratingHistory
  if(history)for(let i=history.length-1;i>=0;i--){
    const period=history[i]
    if(period.date<=asOf&&period.changes[club.id])return period.changes[club.id].after
  }
  return strength(club)
}

export function ratingLookup(history:RatingSettlement[]=[]){
  // The opening settlement already indexes every club. No secondary
  // history index is needed until a second window has been settled.
  if(history.length===1){
    const period=history[0]
    return (club:Club,date:string)=>date<period.date?strength(club):period.changes[club.id]?.after??strength(club)
  }
  const index=new Map<string,{date:string;rating:number}[]>()
  for(const period of history)for(const [id,c] of Object.entries(period.changes)){
    const points=index.get(id)??[]
    points.push({date:period.date,rating:c.after})
    index.set(id,points)
  }
  return (club:Club,date:string)=>{
    const points=index.get(club.id)
    if(points)for(let i=points.length-1;i>=0;i--)if(points[i].date<=date)return points[i].rating
    return strength(club)
  }
}

// Apply date-specific ratings before *any* match calculation, including
// managed-player exposure. Only the two fixture clubs need a transient clone.
type Builder=(input:Inputs,play?:typeof playMatch,rating?:ReturnType<typeof ratingLookup>)=>State
export function ratedBuilder(build:Builder,history:RatingSettlement[]):Builder {
  if(!history.length)return build
  const lookup=ratingLookup(history)
  const first=history[0].date
  const rated=new WeakMap<Club,Club>()
  return (input,play=playMatch)=>build(input,(...args)=>{
    const [f,clubs,...rest]=args
    // An explicitly played fixture retains the rating window available at kickoff.
    const asOf=input.ratingAsOf?.[args[3]]??f.date
    return play(f,ratedClubs(f,clubs,asOf,first,lookup,rated),...rest)
  },lookup)
}

export function ratedClubs(f:Parameters<typeof playMatch>[0],clubs:Record<string,Club>,asOf:string,first:string,lookup:ReturnType<typeof ratingLookup>,rated?:WeakMap<Club,Club>){
  if(asOf<first)return clubs
  const pair:Record<string,Club>=Object.create(null)
  for(const id of [f.home,f.away]){
    const c=clubs[id],value=lookup(c,asOf)
    const hit=rated?.get(c)
    pair[id]=hit&&strength(hit)===value?hit:strength(c)===value?c:c.simulationElo!==undefined?{...c,simulationElo:value}:c.elo===null?{...c,estimate:value}:{...c,elo:value}
    rated?.set(c,pair[id])
  }
  return pair
}
