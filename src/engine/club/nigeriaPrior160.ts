import {type Calendar,warning} from './calendar'
import type {Club,Pack,Score,Start} from './types'
import {expansionPack} from './domesticExpansion'
import data from './nigeriaPrior160.json'

// Archive known before both 2026 anchors. Keep league pack records and
// existing stable cup-only identity supplements authoritative on duplicates.
export function nigeriaPrior160Clubs(start:Start):Record<string,Club>{
 const active=new Set(Object.keys(expansionPack(start,'NGA.1')?.clubs??{}))
 return Object.fromEntries(Object.values(data.clubs).filter(c=>!active.has(c.id)).map(c=>[c.id,c]))
}
export function nigeriaPrior160(cal:Calendar,p:Pack){
 const e=cal.open('NGA.Cup',p.title,'2025',[]),ids=Object.keys(data.clubs)
 if(!ids.every(id=>cal.clubs[id]?.association==='NGA'&&!cal.clubs[id].placeholder)){
  e.deferred=true;warning(e,'Published last-32 identities unavailable.');return e
 }
 // Make all entrants visible, including the two eliminated on administrative
 // decisions for which no score was published. Do not invent 3-0 scores.
 for(const id of ids)cal.add(e,id)
 for(const [i,row] of data.archive.entries()){
  const score=row.score as Score,margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
  if(!margin)throw new Error('Unresolved recorded Federation Cup game')
  cal.game(e,{...row,score,source:'historical',winner:margin>0?row.home:row.away,leg:1,tie:row.stage+'.'+(i+1),deciding:true,neutral:true,directKicks:row.stage==='final'},undefined,true)
 }
 e.complete=true;e.champion=e.fixtures.at(-1)?.winner
 warning(e,'2025 archive contains all last-32 outcomes: 29 scored fixtures; Warri Wolves progressed following Shooting Stars’ disqualification, and Inter Lagos progressed by walkover over Junior Danburam. These two scoreless administrative decisions are not fabricated as matches. Earlier rounds are not reconstructed because dated match coverage is incomplete. No full 64-club qualification field asserted.')
 return e
}
