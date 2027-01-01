import qualifiers from './uefaQualifying2025.json'
import ledger from './uefaResults.json'
import type {Edition,Pairing,Score,Options,Start} from './types'

type Match = Pairing & {date:string;score?:Score;round?:number}
type LedgerRow = [string,string,string,number?,number?,(number|Pick<Score,'regulation'|'kicks'>)?]
type Stage = {rows:Match[];byPair:Map<string,Match>;opens:string}
const archive=new Map<string,Stage>()
for(const source of [ledger,qualifiers]){
  for(const [season,rounds] of Object.entries(source as unknown as Record<string,Record<string,LedgerRow[]>>)){
    for(const [stage,games] of Object.entries(rounds)){
      const rows:Match[]=games.map(g=>{
        const [date,home,away]=g
        const [hg,ag,details]=stage==='league'?g.slice(4):g.slice(3)
        const score=typeof hg==='number'&&typeof ag==='number'?{hg,ag,...(typeof details==='object'?details:{})}:undefined
        return {date,home,away,...(stage==='league'?{round:g[3]}:{}),...(score?{score}:{})}
      })
      archive.set(season+'/'+stage,{rows,byPair:new Map(rows.map(g=>[g.home+'/'+g.away,g])),opens:rows.map(g=>g.date).sort()[0]})
    }
  }
}

export function expandedHistory(options:Options){
  return options.resultPolicy==='europe-v3'||options.resultPolicy==='europe-open-v3'||options.resultPolicy==='europe-v4'||options.resultPolicy==='europe-open-v4'||options.resultPolicy==='europe-v5'||options.resultPolicy==='europe-open-v5'||options.resultPolicy==='europe-v6'||options.resultPolicy==='europe-v7'||options.resultPolicy==='europe-v8'||options.resultPolicy==='europe-open-v8'
}

export function recordedCutoff(options:Options){
  return options.resultPolicy==='europe-v2'||options.resultPolicy==='europe-open-v2'||expandedHistory(options)?options.historicalCutoff:undefined
}

// Keep later campaigns and counterfactual fields on the seeded draw. Use
// recorded rounds only in the opening season and only with the same entrants.
export function europeanStage(start:Start,options:Options,e:Pick<Edition,'competition'|'season'>,stage:string){
  const cutoff=recordedCutoff(options)
  if(!cutoff||e.season!==(start==='2026-01-01'?'2025-26':'2026-27'))return
  if(e.season==='2025-26'&&/^(Q[123]|PO)/.test(stage)&&!expandedHistory(options))return
  const phase=archive.get(e.competition+'/'+e.season+'/'+stage)
  if(!phase)return
  // The January schedule and July Q1/Q2 pairings were already public at
  // the snapshot. Do not reveal an unpublished knockout bracket or field.
  const winter=start==='2026-01-01'
  const leagueKnown=(winter&&!expandedHistory(options))||cutoff>=(winter?'2025-09-01':'2026-09-01')
  const published=stage==='league'?leagueKnown:
    /^Q[12]/.test(stage)||stage==='knockout-playoff'&&e.competition==='UEFA.co'&&cutoff>='2025-12-20'
  if(published||phase.opens<=cutoff)return phase
}

export function matchesField(ids:string[],expected:string[]){
  if(ids.length!==expected.length)return false
  const field=new Set(ids)
  return field.size===ids.length&&expected.every(id=>field.has(id))
}

export function europeanPairs(start:Start,options:Options,e:Pick<Edition,'competition'|'season'>,stage:string,eligible:string[]){
  const phase=europeanStage(start,options,e,stage)
  if(!phase||stage==='league')return
  const legs=stage==='final'?1:2
  const games=phase.rows.filter((_,i)=>i%legs===0)
  return matchesField(eligible,games.flatMap(g=>[g.home,g.away]))?games:undefined
}

export function europeanResultCount(code:string,season:string,start:string,date:string){
  let count=0
  for(const [key,phase] of archive)if(key.startsWith(code+'/'+season+'/')){
    for(const g of phase.rows)if(g.score&&g.date>=start&&g.date<date)count++
  }
  return count
}

export function europeanLeague(start:Start,options:Options,e:Edition,field:string[]){
  if(start!=='2026-07-01'&&!expandedHistory(options))return
  const phase=europeanStage(start,options,e,'league')
  if(!phase)return
  const teams=[...new Set(phase.rows.flatMap(g=>[g.home,g.away]))]
  if(matchesField(field,teams))return phase.rows
}

export function* europeanReservations(start:Start,options:Options,e:Pick<Edition,'competition'|'season'>){
  const prefix=e.competition+'/'+e.season+'/'
  for(const key of archive.keys())if(key.startsWith(prefix)){
    const name=key.slice(prefix.length)
    // Second-round slots can still transfer to a simulated Q1 winner.
    // Avoid blocking both venues for an opponent who may never advance.
    if(e.season==='2025-26'&&/^Q2/.test(name)&&(options.historicalCutoff??start)<='2025-07-17')continue
    const stage=europeanStage(start,options,e,name)
    for(const g of stage?.rows??[])if(g.date>=(expandedHistory(options)?options.historicalCutoff??start:start))yield g
  }
}
