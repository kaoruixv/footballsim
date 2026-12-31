import {leagueRulesFor} from './index'
import {promotionPlaces} from './pools'
import {matchKey} from './calendar'
import type {Edition,Fixture,Inputs,Score} from './types'

export const survivalBoost=.04

// Only a known, ordinary points-table movement path qualifies. We do not
// infer relegation from a club's rank in a cup, split or aggregate table.
export function survivalLedger(input:Inputs,editions:Edition[],score:(key:string,f:Fixture)=>Score|undefined,
  recorded?:Map<string,number>){
  const rulesByYear=new Map<number,ReturnType<typeof leagueRulesFor>>()
  const byEdition=new Map(editions.map(e=>[e.competition+'/'+e.season,e]))
  const contexts=new Map<string,((f:Fixture,key:string)=>[number,number]|undefined)|undefined>()
  function context(code:string,e:Edition){
    const year=Number(e.season.slice(0,4))
    let rules=rulesByYear.get(year)
    if(!rules)rulesByYear.set(year,rules=leagueRulesFor(input.start,year,input.options))
    const r=rules[e.competition]
    if(!r||r.feederOnly||r.provisional||r.split||r.championship||r.regionalGroups||r.interzone||r.playout||r.relegationTie||r.excludeAnnulled||e.deferred||!e.table||
      r.shootoutBonus||r.points&&r.points.join(',')!=='3,1,0'||input.options.rankings?.[e.competition]?.points||input.options.regulations?.[code]?.forceDown?.length)return
    const sources=Object.entries(rules).filter(([,rule])=>rule.promotion?.to===e.competition)
    if(sources.length!==1)return
    const [lower,rule]=sources[0],p=rule.promotion!
    if(p.combined||p.expansion||p.koreanExpansion||p.survivalPool||rule.provisional||!input.packs.some(pack=>pack.competition===lower)||
      input.options.regulations?.[lower+'/'+e.season]?.excluded?.length)return
    const down=promotionPlaces(p),playoff=p.challenges??Number(!!(p.challenge||p.includeIncumbent))
    const ids=e.table.map(row=>row.club),n=ids.length,full=(n-1)*(r.legs??2)
    if(!down||down+playoff>=n||full<8)return
    if(input.packs.some(pack=>pack.competition===e.competition&&pack.season===e.season&&
      (pack.deductions?.length||Object.values(pack.standings??{}).some(row=>row.adjustment))))return
    const games=e.fixtures.filter(f=>f.counts&&f.stage==='league'&&ids.includes(f.home)&&ids.includes(f.away))
    // Check the regular field is a complete balanced schedule, not a custom
    // league phase (nor a historical season with unavailable pairings).
    if(games.length!==n*full/2)return
    const counts=new Map(ids.map(id=>[id,0]))
    for(const f of games)for(const id of [f.home,f.away])counts.set(id,counts.get(id)!+1)
    if([...counts.values()].some(x=>x!==full))return
    const minimum=Math.ceil(full*.75)
    const earliest=games.map(g=>g.date).sort()[Math.ceil(n*minimum/2)-1]
    const snapshots=new Map<string,Set<string>>()
    return (f:Fixture,key:string):[number,number]|undefined=>{
      if(f.date<=earliest)return
      const batch=recorded?.get(key),window=batch===undefined?undefined:input.kickoffWindows?.[batch]
      const token=f.date+'/'+(batch??'current')
      let motivated=snapshots.get(token)
      if(!motivated){
        motivated=new Set<string>()
        snapshots.set(token,motivated)
        const rows=new Map(ids.map(id=>[id,{id,played:0,points:0}]))
        for(const g of games){
          if(g.date>=f.date)continue
          const k=matchKey(e,g.id)
          if(window&&g.date>=window.date&&(recorded?.get(k)??Infinity)>batch!)continue
          const s=score(k,g)
          if(!s)continue
          const h=rows.get(g.home)!,a=rows.get(g.away)!
          h.played++;a.played++
          h.points+=s.hg>s.ag?3:s.hg===s.ag?1:0
          a.points+=s.ag>s.hg?3:s.hg===s.ag?1:0
        }
        const table=[...rows.values()].sort((a,b)=>b.points-a.points)
        // Missing results must not create a false relegation race.
        if(table.every(row=>row.played>=minimum)){
          const danger=table[n-down-playoff].points
          const escape=table[n-down-1].points
          for(const row of table){
            const remaining=full-row.played
            if(remaining<=0)continue
            const max=row.points+3*remaining
            const above=table.filter(other=>other.id!==row.id&&other.points>max).length
            const canCatch=table.filter(other=>other.id!==row.id&&other.points+3*(full-other.played)>=row.points).length
            // Ties remain live. Include threatened clubs just above the line
            // and those fighting for a playoff, but not mathematically doomed.
            if(above>=n-down||canCatch<n-down-playoff||max<escape||row.points>danger+6)continue
            motivated.add(row.id)
          }
        }
      }
      const boost:[number,number]=[motivated.has(f.home)?survivalBoost:0,motivated.has(f.away)?survivalBoost:0]
      return boost.some(Boolean)?boost:undefined
    }
  }
  return (f:Fixture,key:string)=>{
    if(f.stage!=='league'||!f.counts||f.tie)return
    const code=key.split('/',2).join('/')
    if(!contexts.has(code)){
      const e=byEdition.get(code)
      contexts.set(code,e?context(code,e):undefined)
    }
    return contexts.get(code)?.(f,key)
  }
}
