import type {Appearance,Match,MatchStats,Tournament} from '../types'
import {getAllTournamentMatches} from './simulator'

// A finished edition has tens of thousands of small event objects. Store
// their ordered keys and repeated scalar values once per edition. Row data
// is private to each match. The dictionary builder dies after packing.
class ReportIndex {
  readonly values:unknown[]=[]
  private readonly lookup=new Map<unknown,number>()
  private readonly shapes=new Map<string,string[]>()

  private id(value:unknown){
    let id=this.lookup.get(value)
    if(id===undefined){
      id=this.values.length
      this.lookup.set(value,id)
      this.values.push(value)
    }
    return id
  }

  append(rows:object[],data:number[]){
    if(!Array.isArray(rows)||rows.length>65535)return false
    data.push(rows.length)
    for(const row of rows){
      if(!row||typeof row!=='object'||Array.isArray(row))return false
      const keys=Object.keys(row)
      const name=keys.join(',')
      let shape=this.shapes.get(name)
      if(!shape){
        if(keys.some(k=>!k||k.includes(',')||k==='__proto__'))return false
        this.shapes.set(name,shape=keys)
      }else if(shape.length!==keys.length)return false
      data.push(this.id(shape))
      for(const key of shape){
        const value=(row as Record<string,unknown>)[key]
        if(typeof value==='object'||Object.is(value,-0))return false
        data.push(this.id(value))
      }
    }
    return this.values.length<=65536
  }
}

// The public shape stays enumerable. JSON, structured clone and report views
// receive ordinary arrays in the original order, including optional fields.
type Report={teams:string[],data:Uint16Array,shots:number,events:number}
type Archive={values:unknown[],reports:Map<Match,Report>}

function archive(stats:MatchStats,values:unknown[],{teams,data,shots,events}:Report):MatchStats {
  function rows<T>(pos:number){
    const len=data[pos++]
    const rows:T[]=[]
    for(let i=0;i<len;i++){
      const row:Record<string,unknown>={}
      for(const key of values[data[pos++]] as string[])row[key]=values[data[pos++]]
      rows.push(row as T)
    }
    return {rows,pos}
  }
  const {possessionSequence,teamOnly,...rest}=stats
  return {
    possessionSequence,
    ...Object.hasOwn(stats,'teamOnly')?{teamOnly}:{},
    get lineups(){
      const result:Record<string,Appearance[]>={}
      let pos=0
      for(const team of teams){
        const decoded=rows<Appearance>(pos)
        result[team]=decoded.rows
        pos=decoded.pos
      }
      return result
    },
    get savedShots(){return rows<NonNullable<MatchStats['savedShots']>[number]>(shots).rows},
    get incidents(){return rows<NonNullable<MatchStats['incidents']>[number]>(events).rows},
    ...rest
  }
}

// Only call for a newly simulated or freshly parsed archive owned by this
// caller. Do not touch active draws, parked campaigns or earlier snapshots.
export function packHistory(t:Tournament){
  restoreReports(extractReports(t))
}

// A Workshop import crosses a structured-clone boundary. Send the dictionary
// and the matches together so references in the map point to the received
// matches. Sending getters would expand every row on the way to the page.
export function extractReports(t:Tournament):Archive {
  const index=new ReportIndex()
  const reports=new Map<Match,Report>()
  const result={values:index.values,reports}
  if(t?.status!=='FINISHED')return result
  for(const match of getAllTournamentMatches(t)){
    if(index.values.length>65536)break
    const stats=match.stats
    if(!stats||Object.getOwnPropertyDescriptor(stats,'lineups')?.get)continue
    if(!stats.lineups||!stats.savedShots||!stats.incidents)continue
    // Older reports can have a different layout. Keep those verbatim.
    const keys=Object.keys(stats)
    if(keys[1]==='teamOnly')keys.splice(1,1)
    else if(Object.hasOwn(stats,'teamOnly'))continue
    const [sequence,lineupKey,shotsKey,eventsKey]=keys
    if(sequence!=='possessionSequence'||lineupKey!=='lineups'||shotsKey!=='savedShots'||eventsKey!=='incidents')continue
    if(typeof stats.lineups!=='object')continue
    const teams=Object.keys(stats.lineups)
    if(teams.length!==2||teams.includes('__proto__')||Array.isArray(stats.lineups))continue
    const data:number[]=[]
    if(!Object.values(stats.lineups).every(a=>index.append(a,data)))continue
    const shots=data.length
    if(!index.append(stats.savedShots,data))continue
    const events=data.length
    if(!index.append(stats.incidents,data))continue
    const {lineups,savedShots,incidents,...scalars}=stats
    match.stats=scalars
    reports.set(match,{teams,data:new Uint16Array(data),shots,events})
  }
  return result
}

export function restoreReports({values,reports}:Archive){
  for(const [match,report] of reports)match.stats=archive(match.stats!,values,report)
}

export function parseArchivedEdition(json:string):Tournament{
  const edition=JSON.parse(json)
  packHistory(edition)
  return edition
}
