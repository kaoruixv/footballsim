import {applyLoad,workload,type Form} from '../management'
import type {Fixture} from './types'

// Player IDs come only from named reports. A completed team-only game can
// serve a sanction, but estimated team cards never book an individual.
type Sanction={scope:string;remaining:number;reason:string}
type RecordBook={pending:Sanction[]}
const europe=(code:string)=>['UEFA.cl','UEFA.el','UEFA.co'].includes(code)
const english=(code:string)=>/^ENG\.([1-4]|FA|EFL)$/.test(code)
const scopeOf=(code:string)=>europe(code)?'UEFA':english(code)?'English domestic':code

// FA 2025/26 Table 1 and UEFA CL Art 63. Use these as simulation defaults
// for future editions. Uncovered competitions retain the five-card model.
export function cautionBan(code:string,total:number,played:number){
  if(code==='ENG.1'){
    if(total===5&&played<=19)return 1
    if(total===10&&played<=32)return 2
    return total===15?3:0
  }
  if(europe(code))return Number(total>=3&&total%2===1)
  return Number(total%5===0)
}

export class Availability {
  readonly form:Form=Object.create(null)
  private readonly players=new Map<string,RecordBook>()
  private europeanSeason?:string
  private readonly games=new Map<string,number>()
  private readonly totals=new Map<string,Map<string,number>>()
  private readonly dismissals=new Map<string,number>()

  // The selector already consumes condition.ban. Project only the applicable
  // sanction before resolving the real roster or filling a managed lineup.
  prepare(code:string){
    for(const [id,record] of this.players){
      const ban=record.pending.find(b=>b.scope===code||b.scope===scopeOf(code))
      this.form[id].ban=ban?.remaining??0
    }
    return this.form
  }

  pending(){
    return [...this.players].flatMap(([id,p])=>p.pending.map(b=>({id,...b})))
  }

  record(key:string,day:number,club:string,f:Fixture){
    const [code,season]=key.split('/')
    if(europe(code)&&this.europeanSeason!==season){
      this.expireCautions()
      this.europeanSeason=season
    }
    const scope=scopeOf(code)
    const qualifying=europe(code)&&/^(Q[123]|PO)/.test(f.stage)
    const group=europe(code)?'UEFA':code
    const edition=group+'/'+season
    const played=(this.games.get(edition)??0)+1
    this.games.set(edition,played)
    const pool=edition+(qualifying?'/qualifying':'')
    const totals=this.totals.get(pool)??new Map<string,number>()
    this.totals.set(pool,totals)
    for(const record of this.players.values()){
      const ban=record.pending.find(b=>b.scope===code||b.scope===scope)
      if(ban)ban.remaining--
      record.pending=record.pending.filter(b=>b.remaining>0)
    }
    if(f.players){
      const load=workload(key,day,club,f.players,true)
      // Keep the shared fitness/injury calculations. Discipline is replayed
      // separately below so an intervening cup cannot consume a league ban.
      applyLoad(this.form,{...load,players:load.players.map(([id,cost,minutes,injury])=>[id,cost,minutes,injury,0,0])})
      for(const [id,,,,red,yellow] of load.players){
        if(!red&&!yellow)continue
        let record=this.players.get(id)
        if(!record){record={pending:[]};this.players.set(id,record)}
        if(yellow){
          const count=(totals.get(id)??0)+yellow
          totals.set(id,count)
          const remaining=cautionBan(code,count,played)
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
