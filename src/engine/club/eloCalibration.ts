import {feederCatalogue} from './feederCatalogue'
import ratings from './eloRatingsV2.json'
import corrections from './eloRatingsV5.json'
import reviewed from './eloRatingsV6.json'
import balance from './eloRatingsV7.json'
import expansion from './eloGlobalV9.json'
import approved from './eloRatingsV8.json'
import snapshots from './eloSnapshotsV10.json'
import revisions from './eloSnapshotsV11.json'
import globalReview from './eloSnapshotsV12.json'
import performanceReview from './eloSnapshotsV13.json'
import phase3Review from './eloSnapshotsV14.json'
import ownerReview from './eloSnapshotsV15.json'
import pyramidReview from './eloSnapshotsV16.json'
import {calendarOrigin} from './calendarOrigin'
import type {Club,Inputs,RatingSettlement,Start,Options} from './types'
import {randomFor,strength} from './match'

const table=ratings as unknown as Record<string,[number,number,boolean,boolean]>
const v5=corrections as unknown as Record<string,[number|null,number|null]>
const v8=approved as unknown as Record<string,[number,number]>
const globalV9:Record<string,(number|null)[]>=expansion
function expansionRating(id:string,start:Start){
  return globalV9[id]?.[start==='2026-01-01'?0:1]??undefined
}
export function expansionClub(c:Club,start:Start){
  return !v8[c.id]&&(c.expansionPrior==='peer-v1'||expansionRating(c.id,start)!==undefined)
}
const v7=balance as unknown as Record<string,[number,number]>
const v6=reviewed as unknown as Record<string,[number,number]>
const v10=snapshots as unknown as Record<string,[number|null,number|null]>
const v11=revisions as unknown as Record<string,[number|null,number|null,number|null,number|null]>
const v12=globalReview as unknown as Record<string,[number|null,number|null,number|null,number|null]>
const v13:Record<string,(number|null)[]>=performanceReview
const v14:Record<string,(number|null)[]>=phase3Review
const v15:Record<string,(number|null)[]>=ownerReview
const v16:Record<string,(number|null)[]>=pyramidReview
export const snapshotRating=(id:string,date:string,policy:Options['eloPolicy']='half-year-v10'):number|undefined=>
  policy==='half-year-v16'?((date==='2025-07-01'?v16[id]?.[0]:date==='2027-01-01'?v16[id]?.[3]:undefined)??snapshotRating(id,date,'half-year-v15')):
  policy==='half-year-v15'?((date==='2025-07-01'?v15[id]?.[0]:date==='2027-01-01'?v15[id]?.[3]:undefined)??snapshotRating(id,date,'half-year-v14')):
  policy==='half-year-v14'?((date==='2025-07-01'?v14[id]?.[0]:date==='2027-01-01'?v14[id]?.[3]:undefined)??snapshotRating(id,date,'half-year-v13')):
  policy==='half-year-v13'?((date==='2025-07-01'?v13[id]?.[0]:date==='2027-01-01'?v13[id]?.[3]:undefined)??snapshotRating(id,date,'half-year-v12')):
  policy==='half-year-v12'?((date==='2025-07-01'?v12[id]?.[0]:date==='2027-01-01'?v12[id]?.[3]:undefined)??snapshotRating(id,date,'half-year-v11')):
  date==='2025-07-01'?((policy==='half-year-v11'?v11[id]?.[0]:undefined)??v10[id]?.[0]??undefined):
  date==='2027-01-01'?((policy==='half-year-v11'?v11[id]?.[3]:undefined)??v10[id]?.[1]??undefined):undefined
export const usesCalibratedElo=(policy:Options['eloPolicy'])=>policy==='half-year-v16'||policy==='half-year-v15'||policy==='half-year-v14'||policy==='half-year-v13'||policy==='half-year-v12'||policy==='half-year-v11'||policy==='half-year-v10'||policy==='half-year-v2'||policy==='half-year-v3'||policy==='half-year-v4'||policy==='half-year-v5'||(policy==='half-year-v6'||policy==='half-year-v7'||(policy==='half-year-v8'||policy==='half-year-v9'))
// Versioned adjustments preserve the exact previous candidate's replay.
export const calibratedRating=(id:string,start:Start,policy:Options['eloPolicy']='half-year-v2'):number|undefined=>
  policy==='half-year-v16'?(v16[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v15')):
  policy==='half-year-v15'?(v15[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v14')):
  policy==='half-year-v14'?(v14[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v13')):
  policy==='half-year-v13'?(v13[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v12')):
  policy==='half-year-v12'?(v12[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v11')):
  policy==='half-year-v11'?(v11[id]?.[start==='2026-01-01'?1:2]??calibratedRating(id,start,'half-year-v10')):
  policy==='half-year-v10'?calibratedRating(id,start,'half-year-v9'):
  ((policy==='half-year-v8'||policy==='half-year-v9')?v8[id]?.[start==='2026-01-01'?0:1]:undefined)??(policy==='half-year-v9'?expansionRating(id,start):undefined)??(policy==='half-year-v7'?v7[id]?.[start==='2026-01-01'?0:1]:undefined)??((policy==='half-year-v6'||policy==='half-year-v7'||(policy==='half-year-v8'||policy==='half-year-v9'))?v6[id]?.[start==='2026-01-01'?0:1]:undefined)??(policy==='half-year-v5'?v5[id]?.[start==='2026-01-01'?0:1]:undefined)??(
  (policy==='half-year-v3'||policy==='half-year-v4'||policy==='half-year-v5'||(policy==='half-year-v6'||policy==='half-year-v7'||(policy==='half-year-v8'||policy==='half-year-v9')))&&start==='2026-07-01'&&id==='7675657a08058bfbef22'?1830:table[id]?.[start==='2026-01-01'?0:1])
const estimated=(id:string,start:Start)=>table[id]?.[start==='2026-01-01'?2:3]??true
export const roundRating=(n:number)=>Math.round(n*100)/100
export function ratingSwing(seed:number,id:string,date:string,max:number){
  const random=randomFor(seed,'club-elo-v2/'+date+'/'+id)
  return Math.round((random()+random()-1)*max)
}
export function calibratedClub(c:Club,start:Start,policy:Options['eloPolicy']='half-year-v2',openingDate:string=start):Club{
  if(policy==='half-year-v16'){
    const value=openingDate<'2026-01-01'?v16[c.id]?.[0]:v16[c.id]?.[start==='2026-01-01'?1:2]
    return value==null?calibratedClub(c,start,'half-year-v15',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v15'){
    // Explicit owner corrections supersede prior observations only for amended cells.
    const value=openingDate<'2026-01-01'?v15[c.id]?.[0]:v15[c.id]?.[start==='2026-01-01'?1:2]
    return value==null?calibratedClub(c,start,'half-year-v14',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v14'){
    if(expansionClub(c,start)&&c.elo!==null&&c.eloDate&&c.eloDate<=start&&openingDate>='2026-01-01')
      return calibratedClub(c,start,'half-year-v13',openingDate)
    const value=openingDate<'2026-01-01'?v14[c.id]?.[0]:v14[c.id]?.[start==='2026-01-01'?1:2]
    return value==null?calibratedClub(c,start,'half-year-v13',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v13'){
    // Evidence-based prior adjustments do not replace dated observations.
    if(expansionClub(c,start)&&c.elo!==null&&c.eloDate&&c.eloDate<=start&&openingDate>='2026-01-01')
      return calibratedClub(c,start,'half-year-v12',openingDate)
    const value=openingDate<'2026-01-01'?v13[c.id]?.[0]:v13[c.id]?.[start==='2026-01-01'?1:2]
    return value==null?calibratedClub(c,start,'half-year-v12',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v12'){
    // The approved review only discounts model priors, not dated observations.
    if(expansionClub(c,start)&&c.elo!==null&&c.eloDate&&c.eloDate<=start&&openingDate>='2026-01-01')
      return calibratedClub(c,start,'half-year-v11',openingDate)
    const early=openingDate<'2026-01-01'
    const value=early?v12[c.id]?.[0]:v12[c.id]?.[start==='2026-01-01'?1:2]
    const previous=early?snapshotRating(c.id,'2025-07-01','half-year-v11'):calibratedRating(c.id,start,'half-year-v11')
    return value==null||value===previous?calibratedClub(c,start,'half-year-v11',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v11'){
    const early=openingDate<'2026-01-01'
    const value=early?v11[c.id]?.[0]:v11[c.id]?.[start==='2026-01-01'?1:2]
    const previous=early?snapshotRating(c.id,'2025-07-01'):calibratedRating(c.id,start,'half-year-v10')
    // Unchanged columns in a sparse row must not override a dated observation.
    return value==null||value===previous?calibratedClub(c,start,'half-year-v10',openingDate):{...c,simulationElo:value}
  }
  if(policy==='half-year-v10'){
    const early=openingDate<'2026-01-01'?snapshotRating(c.id,'2025-07-01'):undefined
    return early===undefined?calibratedClub(c,start,'half-year-v9'):{...c,simulationElo:early}
  }
  // A dated observation outranks a provisional estimate. V8 locks always win.
  if(policy==='half-year-v9'&&expansionClub(c,start)&&c.elo!==null&&c.eloDate&&c.eloDate<=start)
    return {...c,simulationElo:c.elo}
  const value=calibratedRating(c.id,start,policy)
  return value===undefined?c:{...c,simulationElo:value,...(c.name==='Dynama Br'&&c.association==='BLR'?{name:'Dinamo Brest'}:{})}
}
// Snapshot-only ledger: independent of subsequently generated entrants and fixtures.
export function openingRatingSettlement(input:Inputs):RatingSettlement {
  const snapshotsPolicy=input.options.eloPolicy==='half-year-v10'||input.options.eloPolicy==='half-year-v11'||input.options.eloPolicy==='half-year-v12'||input.options.eloPolicy==='half-year-v13'||input.options.eloPolicy==='half-year-v14'||input.options.eloPolicy==='half-year-v15'||input.options.eloPolicy==='half-year-v16'
  const date=snapshotsPolicy?calendarOrigin(input.start,input.options):input.start
  const balanced=input.options.eloPolicy==='half-year-v9'||snapshotsPolicy
  const clubs=new Map<string,Club>()
  const add=(c:Club,estimate?:number)=>{
    const previous=clubs.get(c.id)
    if(!previous||(balanced&&previous.elo===null&&c.elo!==null))clubs.set(c.id,calibratedClub(c.elo===null?{...c,estimate:input.options.estimates?.[c.id]??estimate??c.estimate??1450}:c,input.start,input.options.eloPolicy,date))
  }
  for(const pack of input.packs)for(const c of Object.values(pack.clubs))add(c,pack.estimates?.[c.id])
  for(const c of input.options.reserve??[])add(c)
  for(const club of Object.values(feederCatalogue(input)).flat(2))add(club)
  const changes:RatingSettlement['changes']={}
  for(const id of [...clubs.keys()].sort()){
    const c=clubs.get(id)!
    if(c.placeholder)continue
    const before=strength(c)
    if(balanced&&(expansionClub(c,input.start)||(snapshotsPolicy&&date<'2026-01-01'&&snapshotRating(id,'2025-07-01',input.options.eloPolicy)!==undefined))){
      changes[id]={before,after:before,played:0}
      continue
    }
    const wide=input.options.eloPolicy==='half-year-v3'
    const max=(input.options.eloPolicy==='half-year-v4'||input.options.eloPolicy==='half-year-v5'||input.options.eloPolicy==='half-year-v6'||input.options.eloPolicy==='half-year-v7'||(input.options.eloPolicy==='half-year-v8'||balanced))?20:estimated(id,input.start)?(wide?55:45):(wide?40:12)
    changes[id]={before,after:roundRating(before+ratingSwing(input.seed,id,date,max)),played:0}
  }
  return {date,matches:0,changes}
}
