import {applyLoad,workload,type Form} from '../management'
import type {Fixture,Pack} from './types'

// Player IDs come only from named reports. A completed team-only game can
// serve a sanction, but estimated team cards never book an individual.
type Sanction={scope:string;remaining:number;reason:string}
type RecordBook={pending:Sanction[]}
const europe=(code:string)=>['UEFA.cl','UEFA.el','UEFA.co'].includes(code)
const english=(code:string)=>/^ENG\.([1-4]|FA|EFL)$/.test(code)
const scopeOf=(code:string)=>europe(code)?'UEFA':english(code)?'English domestic':code

// FA 2025/26 Table 1 and UEFA CL Art 63 (2025/26 and 2026/27). Use these as simulation defaults
// for future editions. Uncovered competitions retain the five-card model.
export function cautionBan(code:string,total:number,played:number,season='2025-26',stage='league'){
  if(/^ENG\.[1-4]$/.test(code)){
    if(stage!=='league')return 0
    if(total===5&&played<=19)return 1
    if(total===10&&played<=(code==='ENG.1'?32:37))return 2
    return total===15?3:0
  }
  if(code==='ENG.FA'||code==='ENG.EFL')return Number(total%2===0&&stage!=='SF'&&stage!=='final')
  if(europe(code)){
    const threshold=Number(season.slice(0,4))>=2026&&!qualifying(stage)?4:3
    return Number(total>=threshold&&(total-threshold)%2===0)
  }
  return Number(total%5===0)
}

const qualifying=(stage:string)=>/^(Q[123]|PO)/.test(stage)

// Opening results establish the club's cut-off clock. They contain no
// individual bookings, so no player receives retrospective cautions.
export function openingGames(packs:Pack[],start:string){
  const played=new Map<string,number>()
  for(const pack of packs){
    if(!/^ENG\.[1-4]$/.test(pack.competition))continue
    for(const game of pack.results)if(game.counts&&game.date<start){
      for(const id of [game.home,game.away]){
        const key=id+'/'+pack.competition+'/'+pack.season
        played.set(key,(played.get(key)??0)+1)
      }
    }
  }
  return played
}

export class Availability {
  constructor(private readonly opening?:ReadonlyMap<string,number>){}
  readonly form:Form=Object.create(null)
  private readonly players=new Map<string,RecordBook>()
  private europeanSeason?:string
  private readonly games=new Map<string,number>()
  private readonly totals=new Map<string,Map<string,number>>()
  private readonly roundPlayers=new Set<string>()
  private readonly qualifyingRounds=new Map<string,number>()
  private readonly dismissals=new Map<string,number>()

  // The selector already consumes condition.ban. Project only the applicable
  // sanction before resolving the real roster or filling a managed lineup.
  prepare(code:string,season?:string){
    if(europe(code)&&season&&season!==this.europeanSeason){
      this.roundPlayers.clear()
      this.expireCautions()
      this.europeanSeason=season
    }
    for(const [id,record] of this.players){
      const ban=record.pending.find(b=>b.scope===code||b.scope===scopeOf(code))
      this.form[id].ban=ban?.remaining??0
    }
    return this.form
  }

  warnings(code:string,season:string,stage:string){
    if(europe(code)&&(stage==='final'||stage==='SF'))return []
    const group=europe(code)?'UEFA':code
    const edition=group+'/'+season
    const qualifier=europe(code)&&qualifying(stage)
    const played=(this.games.get(edition)??0)+1
    const pool=edition+(qualifier?'/qualifying':'')
    const totals=this.totals.get(pool)
    if(!totals)return []
    return [...totals].flatMap(([id,total])=>{
      const length=cautionBan(code,total+1,played,season,stage)
      return length&&!this.form[id]?.ban?[{id,total,length}]:[]
    })
  }

  pending(){
    return [...this.players].flatMap(([id,p])=>p.pending.map(b=>({id,...b})))
  }

  record(key:string,day:number,club:string,f:Fixture){
    const [code,season]=key.split('/')
    if(europe(code)&&season!==this.europeanSeason)this.prepare(code,season)
    const scope=scopeOf(code)
    const qualifier=europe(code)&&qualifying(f.stage)
    const group=europe(code)?'UEFA':code
    const edition=group+'/'+season
    const played=(this.games.get(edition)??this.opening?.get(club+'/'+edition)??0)+1
    this.games.set(edition,played)
    const pool=edition+(qualifier?'/qualifying':'')
    const totals=this.totals.get(pool)??new Map<string,number>()
    this.totals.set(pool,totals)
    for(const record of this.players.values()){
      const ban=record.pending.find(b=>b.scope===code||b.scope===scope)
      if(ban)ban.remaining--
      record.pending=record.pending.filter(b=>b.remaining>0)
    }
    if(f.players||f.compact?.load?.[club]){
      const load=f.players?workload(key,day,club,f.players,true):{key,day,players:f.compact!.load![club]}
      // Keep the shared fitness/injury calculations. Discipline is replayed
      // separately below so an intervening cup cannot consume a league ban.
      applyLoad(this.form,{...load,players:load.players.map(([id,cost,minutes,injury])=>[id,cost,minutes,injury,0,0])})
      for(const [id,,,,red,yellow] of load.players){
        if(qualifier)this.roundPlayers.add(id)
        if(!red&&!yellow)continue
        let record=this.players.get(id)
        if(!record){record={pending:[]};this.players.set(id,record)}
        if(yellow){
          const count=(totals.get(id)??0)+yellow
          totals.set(id,count)
          const remaining=cautionBan(code,count,played,season,f.stage)
          if(remaining)record.pending.push({scope:europe(code)?group:code,remaining,reason:count+' yellows'})
        }
        if(red){
          const token=scope+'/'+season+'/'+id
          const previous=this.dismissals.get(token)??0
          this.dismissals.set(token,previous+1)
          record.pending.push({scope,remaining:red+(english(code)?previous:0),reason:'Sending off'})
        }
      }
    }
    if(europe(code)&&f.leg===2){
      if(f.stage==='QF')totals.clear()
      // Use actual qualifying appearances as a proxy for squad registration.
      if(qualifier){
        for(const id of this.roundPlayers){
          const token=edition+'/'+id
          const rounds=(this.qualifyingRounds.get(token)??0)+1
          this.qualifyingRounds.set(token,rounds)
          const count=totals.get(id)??0
          if(rounds%2===0&&count>0&&!cautionBan(code,count,played,season,f.stage))totals.set(id,count-1)
        }
        this.roundPlayers.clear()
      }
      if(f.stage.startsWith('PO')){
        totals.clear()
        this.expireCautions()
      }
    }
  }

  private expireCautions(){
    for(const record of this.players.values())
      record.pending=record.pending.filter(b=>b.scope!=='UEFA'||b.reason==='Sending off')
  }
}
