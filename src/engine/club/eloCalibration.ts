import ratings from './eloRatingsV2.json'
import type {Club,Inputs,RatingSettlement,Start} from './types'
import {randomFor,strength} from './match'

const table=ratings as unknown as Record<string,[number,number,boolean,boolean]>
export const calibratedRating=(id:string,start:Start)=>table[id]?.[start==='2026-01-01'?0:1]
const estimated=(id:string,start:Start)=>table[id]?.[start==='2026-01-01'?2:3]??true
export const roundRating=(n:number)=>Math.round(n*100)/100
export function ratingSwing(seed:number,id:string,date:string,max:number){
  const random=randomFor(seed,'club-elo-v2/'+date+'/'+id)
  return Math.round((random()+random()-1)*max)
}
export function calibratedClub(c:Club,start:Start):Club{
  const value=calibratedRating(c.id,start)
  return value===undefined?c:{...c,simulationElo:value,...(c.name==='Dynama Br'&&c.association==='BLR'?{name:'Dinamo Brest'}:{})}
}
// Snapshot-only ledger: independent of subsequently generated entrants and fixtures.
export function openingRatingSettlement(input:Inputs):RatingSettlement {
  const clubs=new Map<string,Club>()
  const add=(c:Club,estimate?:number)=>{
    if(!clubs.has(c.id))clubs.set(c.id,calibratedClub(c.elo===null?{...c,estimate:input.options.estimates?.[c.id]??estimate??c.estimate??1450}:c,input.start))
  }
  for(const pack of input.packs)for(const c of Object.values(pack.clubs))add(c,pack.estimates?.[c.id])
  for(const c of input.options.reserve??[])add(c)
  const changes:RatingSettlement['changes']={}
  for(const id of [...clubs.keys()].sort()){
    const c=clubs.get(id)!
    if(c.placeholder)continue
    const before=strength(c)
    changes[id]={before,after:roundRating(before+ratingSwing(input.seed,id,input.start,estimated(id,input.start)?45:12)),played:0}
  }
  return {date:input.start,matches:0,changes}
}
