import {warning,type Calendar} from './calendar'
import type {Edition,Pairing} from './types'
import type {RegistryField} from './registryRules'
import {seniorEntrant} from './reserveRules'

// June 25 draw, games 65–72, in match-number order. See research/cups160/world.md.
const opening=[
  ['103fd3227d7bb43c43be','bd5f19baac52e20446da'],
  ['c88384671e1299242337','b51a6d41b7a338f0fdaa'],
  ['d23395c865b501ba0cf7','ab92d6efba148f323249'],
  ['96878a13e41f6bf25db6','3c0caab54d9ec047a4cd'],
  ['20a9cc2b1c5354546499','5c73f96ccb320ceba5bf'],
  ['48c1e53bd9b21e5eacc4','dbbe80e3544f5e668e93'],
  ['c1a28a92efe41b32bbdb','223acd19b4694296df9b'],
  ['379706b2fc33d98bf639','a95dbb4a69404487d16c'],
]

export function chinaCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2026&&cal.input.start==='2026-07-01'
  const ties=first?opening:packet?.groups??[]
  const eligible=new Set(['CHN.1','CHN.2','CHN.3'].flatMap(id=>Object.keys(current.get(id)?.clubs??{})))
  const ids=ties.flat()
  if(ties.length!==8||ties.some(pair=>pair.length!==2)||new Set(ids).size!==16||
    ids.some(id=>!eligible.has(id)||!cal.clubs[id]||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Eight verified fifth-round pairings required. Earlier amateur qualifying results and invitations are unresolved.')
    return e
  }
  warning(e,first?'June 25 fifth-round draw and winner paths. Earlier rounds omitted. Dates projected within round windows.':
    'Provisional single-leg continuation of the supplied fifth-round draw. Dates projected.')
  const draw:Pairing[]=ties.map(([home,away])=>({home,away}))
  const games=draw.map((pair,i)=>cal.game(e,{...pair,stage:'R16',tie:'R16.'+(i+1),leg:1,
    date:year+'-07-21',deciding:true,publishedPairing:true}))
  if(!games.every(g=>g.winner))return e
  const w=games.map(g=>g.winner!)
  // The host slots of matches 73, 75, 76 and 77 run against match-number order.
  const q=cal.round(e,'QF',[{home:w[1],away:w[0]},{home:w[2],away:w[3]},
    {home:w[5],away:w[4]},{home:w[7],away:w[6]}],year+'-09-01')
  if(!q)return e
  const s=cal.round(e,'SF',[{home:q[1],away:q[0]},{home:q[2],away:q[3]}],year+'-11-21')
  if(!s)return e
  const winner=cal.round(e,'final',[{home:s[1],away:s[0]}],year+'-12-06',1,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}
