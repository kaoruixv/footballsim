import {tierNumber} from '../engine/club/reserveRules'
import type {LeagueRule,State} from '../engine/club/types'
import type {Edition,Fixture} from './contract'

type Status='promotion'|'survival'|'up'|'down'|'neutral'
const promotion=/^(promotion-|eliminator$|ladder-|regional-|national-|group-R)/
const challenge=/^survival(?:-\d+)?$/
const retention=/^(relegation$|playout$|retention-final$|oberliga-bayern-)/
export function movementFixture(f:Fixture){
  const stage=f.stage??''
  return promotion.test(stage)||challenge.test(stage)||retention.test(stage)||stage==='survival-pool'||stage==='Promotion playoff'
}

// A playoff may be hosted by a different group or by the lower division.
// Read the last tie per club, not the last round of the whole competition.
// Calendar.tie emits its legs in sequence and sets winner only on the
// deciding game, after aggregate, preference, extra time and penalties.
export function playoffOutcomes(e:Edition,divisions:State['editions'],rules:Record<string,LeagueRule>,state?:State){
  const members=new Set(e.table?.map(r=>r.club))
  const boundary=e.competition.split('.')[0]+'.'
  const events=new Map<string,{status:Status;date:string}>()
  const record=(club:string,status:Status,f:Fixture)=>{
    if(!members.has(club))return
    const date=f.date??''
    if(date>=(events.get(club)?.date??''))events.set(club,{status,date})
  }
  const withdrawals=state?.options.regulations?.[e.competition+'/'+e.season]?.withdrawnWinners
  const hosts:Edition[]=[e,...divisions.filter(g=>g.competition!==e.competition&&g.competition.startsWith(boundary)&&!g.deferred)]
  for(const host of hosts){
    const route=rules[host.competition]?.promotion
    const incumbent=route?.to===e.competition||tierNumber(host.competition)>tierNumber(e.competition)
    const albanian=host.competition.startsWith('ALB.4.')
    const transition=albanian&&host.season==='2026-27'
    const blocked=rules[route?.to??e.competition]?.split?.chanceLiga&&
      (withdrawals?.length||state?.options.regulations?.[route?.to+'/'+e.season]?.withdrawnWinners?.length)
    for(const f of host.fixtures){
      if(!movementFixture(f)||f.historicalUnknown||!members.has(f.home)&&!members.has(f.away))continue
      const stage=f.stage!
      // Other national finals (e.g. Kazakhstan) only settle the title.
      if(stage.startsWith('national-')&&route?.combined!=='national')continue
      const survivor=retention.test(stage)||stage==='Promotion playoff'&&host.competition==='BOL.1'
      const pool=stage==='survival-pool'
      const survival=survivor||incumbent
      const live=survival?'survival':'promotion'
      const winner=pool?host.poolWinner:f.deciding&&f.score?f.winner:undefined
      const terminal=survivor||pool||challenge.test(stage)||stage==='promotion-playoff'||
        stage==='promotion-final'&&(!route?.challenge||host.competition==='ALB.2'&&route.expansion)||
        stage==='national-final'&&route?.combined==='national'||
        stage==='regional-final'&&(!albanian||transition)&&!['scotland','estonia'].includes(route?.combined??'')||
        stage==='ladder-'+((route?.ladder??0)-1)&&!route?.challenge
      for(const id of [f.home,f.away]){
        if(!members.has(id))continue
        let status:Status=live
        if(winner&&!blocked){
          if(id===winner){
            if(terminal)status=survival?'neutral':'up'
          }else if(stage==='regional-final'&&(route?.combined==='bulgaria'||transition)||
            stage==='promotion-final'&&host.competition==='ALB.2'&&route?.expansion||
            stage==='playout'&&albanian){
            // The loser has another challenge for a place in the higher tier.
            status=live
          }else status=survival?'down':'neutral'
        }
        record(id,status,f)
      }
    }
  }
  return new Map(Array.from(events,([club,event])=>[club,event.status]))
}
