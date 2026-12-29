import {warning,type Calendar} from './calendar'
import type {Edition,Start} from './types'

const brazil={home:'9f3264b34bbd88e6c964',away:'93f7c0c774b097c65c4b',date:'2026-02-01'}
const mexico={home:'8a9a1e4a62af29e8432e',away:'cd8a78043d6784c2a07a',date:'2026-07-25'}
const china={home:'c1a28a92efe41b32bbdb',away:'5c73f96ccb320ceba5bf',date:'2026-03-01'}
const korea={home:'0844fb41016948e07b83',away:'613e17aed81860a7280b',date:'2026-02-21'}
export const shieldDates=(code:string,start:Start)=>{
  if(code==='BRA.Supercup'&&start==='2026-01-01')return [brazil]
  if(code==='MEX.Supercup'&&start==='2026-07-01')return [mexico]
  return []
}

export function worldShield(cal:Calendar,e:Edition,year:number,prior:Map<string,Edition>){
  const host=e.competition.split('.')[0]
  const july=year===2026&&cal.input.start==='2026-07-01'
  const historical=july&&host!=='MEX'
  const neutral=host!=='KOR'
  const directKicks=host!=='CHN'
  const fixed=year===2026?(host==='BRA'?brazil:july?(host==='CHN'?china:host==='KOR'?korea:mexico):undefined):undefined
  const league=prior.get(host+'.1'),cup=prior.get(host+'.Cup')
  let home=fixed?.home,away=fixed?.away
  const hold=(reason:string)=>{e.deferred=true;warning(e,reason);return e}
  if(!fixed){
    warning(e,'Provisional single match. Entrants follow the simulated domestic titles. Projected date.')
    if(host==='MEX'){
      if(!league?.complete)return hold('Awaiting both Liga MX championships.')
      home=league.periodChampions?.opening
      away=league.periodChampions?.closing
      if(home&&home===away){
        cal.add(e,home)
        e.champion=home
        e.complete=true
        warning(e,'Double champion receives the title automatically. The replacement Supercopa is a separate competition.')
        return e
      }
    }else if(league?.complete&&cup?.complete){
      home=league.champion
      away=cup.champion
      if(home===away&&host==='KOR')away=league.table?.[1]?.club
    }
  }
  if(!home||!away||home===away||[home,away].some(id=>!cal.clubs[id]||cal.clubs[id].placeholder))
    return hold('Awaiting distinct verified domestic titleholders or an approved replacement.')
  const date=fixed?.date??year+'-'+(host==='MEX'?'07-25':host==='BRA'?'02-01':host==='KOR'?'02-21':'03-01')
  const score=host==='BRA'?{hg:0,ag:2}:host==='KOR'?{hg:2,ag:0}:{hg:0,ag:2}
  const game=cal.game(e,{home,away,stage:'final',tie:'final',date,neutral,leg:1,deciding:true,directKicks,
    ...(fixed?{publishedDate:true,publishedPairing:true}:{}),
    ...(historical?{score,source:'historical' as const,winner:score.hg>score.ag?home:away}:{})
  },undefined,!!fixed)
  if(game.winner){e.champion=game.winner;e.complete=true}
  return e
}
