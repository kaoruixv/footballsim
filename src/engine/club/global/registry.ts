import data from './database.json'
import type {Club,Start} from '../types'
import type {GlobalSnapshot,Confederation} from './qualification'
export const globalDatabase=data
export function globalSnapshot(start:Start):GlobalSnapshot{
  return {version:'global-v1',start,qualifications:data.qualifications.filter(q=>q.known_by&&q.known_by<=start),
    confederations:Object.fromEntries(data.clubs.map(c=>[c.club_id,c.confederation_id as Confederation])),uefa:data.uefa}
}
export function globalClubs(start:Start):Record<string,Club>{
  // Uncalibrated, high-uncertainty participation prior: no invented observed Elo.
  // Only pre-anchor achievements affect the estimate. Never used as FIFA ranking points.
  return Object.fromEntries(data.clubs.map(c=>{
    const titleRecords=data.champions.filter(r=>r.champion_club_id===c.club_id&&r.known_by&&r.known_by<=start&&r.status==='confirmed'&&
      ['afc_cl','afc_acle','caf_cl','concacaf_cc','conmebol_lib','ofc_cl','ofc_pro'].includes(r.competition_id))
    const cwc=data.qualifications.find(q=>q.club_id===c.club_id&&q.target_competition_id==='fifa_cwc'&&q.target_edition==='2025'&&q.status==='confirmed'&&q.known_by<=start)
    const estimate=1450+Math.min(180,45*titleRecords.length)+(cwc?75:0)
    return [c.club_id,{id:c.club_id,name:c.canonical_name,association:c.association_code,elo:null,estimate,globalRating:{status:'estimated',model:'participation-prior-v1',asOf:start,confidence:'low',sourceIds:[...new Set([...titleRecords.flatMap(r=>r.source_ids.split(';')),...(cwc?cwc.source_ids.split(';'):[])])].sort()}}]
  }))
}
