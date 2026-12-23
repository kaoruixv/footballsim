import type { Club, Edition } from './types'
import type { RankingList } from './draw'

export type SeasonScores = { year:number; clubs:RankingList; associations:RankingList }
const truncate = (value:number) => Math.floor(value*1000+1e-8)/1000
export function placeBonus(code:string, rank:number) {
  const main = Math.max(0,25-rank)
  return code==='UEFA.co' ? (main+Math.max(0,9-rank))/8 : main/4+(code==='UEFA.cl'?6:0)
}

// Annex D. A transferred club only counts once in the divisor. Match
// points in the knockout play-offs count for associations alone.
export function seasonScores(year:number, editions:Edition[]): SeasonScores {
  const clubs:RankingList = {}, associations:RankingList = {}
  const members = new Map<string,Set<string>>()
  for (const e of editions) {
    const code = e.competition
    const bonus = code==='UEFA.cl'?1.5:code==='UEFA.el'?1:.5
    const league:RankingList = {}
    function add(id:string, national:number, individual=national) {
      const host = e.clubs[id].association
      if (host==='UNK') return
      if (!members.has(host)) members.set(host,new Set())
      members.get(host)!.add(id)
      associations[host]=(associations[host]??0)+national
      clubs[id]=(clubs[id]??0)+individual
    }
    for (const row of e.table??[]) add(row.club,placeBonus(code,row.rank))
    for (const f of e.fixtures) {
      if (!f.counts || !f.score) continue
      const qualifier = /^(Q[123]|PO)/.test(f.stage)
      const reached = ['R16','QF','SF','final'].includes(f.stage) && f.leg!==2 ? bonus : 0
      for (const id of [f.home,f.away]) {
        const margin = (f.score.hg-f.score.ag)*(id===f.home?1:-1)
        const points = 1+Math.sign(margin)
        if (f.stage==='league') league[id]=(league[id]??0)+points
        const exit = qualifier && code==='UEFA.co' && f.winner && f.winner!==id
        const individual = exit ? (f.stage.startsWith('PO')?2.5:(1+Number(f.stage[1]))/2) :
          qualifier || f.stage==='knockout-playoff' ? 0 : points
        add(id,(qualifier?points/2:points)+reached,individual+reached)
      }
    }
    const floor = code==='UEFA.el'?3:code==='UEFA.co'?2.5:0
    for (const [id,total] of Object.entries(league)) add(id,0,Math.max(0,floor-total))
  }
  for (const [host,ids] of members) associations[host]=truncate(associations[host]/ids.size)
  return { year, clubs, associations }
}

export function rolling(history:SeasonScores[], end:number, clubs:Record<string,Club>) {
  const years = history.filter(s=>s.year<=end && s.year>end-5)
  const associations:RankingList = {}, scores:RankingList = {}
  for (const s of years) for (const [host,points] of Object.entries(s.associations))
    associations[host]=truncate((associations[host]??0)+points)
  for (const [id,club] of Object.entries(clubs)) {
    const earned=years.reduce((n,s)=>n+(s.clubs[id]??0),0)
    scores[id]=truncate(Math.max(earned,(associations[club.association]??0)/5))
  }
  return {associations,scores}
}

// D.8 is ordinal. Keep these values separate from earned points so a tie
// breaker can never inflate a five-year coefficient or a national divisor.
export function clubRanks(history:SeasonScores[], end:number, clubs:Record<string,Club>, prior:Map<string,Edition>) {
  const {scores,associations}=rolling(history,end,clubs)
  const seasons=history.filter(s=>s.year>end-5 && s.year<=end).sort((a,b)=>b.year-a.year)
  const positions=new Map<string,number>()
  for(const [code,e] of prior) if(e.complete && /^[A-Z]{3}\.1$/.test(code))
    for(const r of e.table??[]) positions.set(r.club,r.rank)
  const compare=(a:string,b:string)=>{
    for(const list of [scores,...seasons.map(s=>s.clubs)]) {
      const d=(list[a]??0)-(list[b]??0)
      if(d) return d
    }
    return (associations[clubs[a].association]??0)-(associations[clubs[b].association]??0) ||
      (positions.get(b)??999)-(positions.get(a)??999)
  }
  const ranks:RankingList={}
  const ids=Object.keys(clubs).sort(compare)
  ids.forEach((id,i)=>ranks[id]=i && !compare(id,ids[i-1])?ranks[ids[i-1]]:i+1)
  return ranks
}
