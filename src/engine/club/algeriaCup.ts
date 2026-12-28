import {season,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Pack,Score} from './types'
import archive from './algeriaCup-2025.json'

export const algeriaCupCode='ALG.Cup'
export const algeriaCupClubs=archive.clubs
type Match=[stage:string,date:string,home:string,away:string,score:Score]
const opening=archive.matches as unknown as Match[]
export const algeriaCupField=()=>opening.slice(0,32).flatMap(([, ,h,a])=>[h,a])
export function algeriaCup(cal:Calendar,p:Pack,year:number){
  const e=cal.open(p.competition,p.title,season(year),[])
  const ids=algeriaCupField()
  if(year!==2025||cal.input.start!=='2026-01-01'||new Set(ids).size!==64||ids.some(id=>cal.clubs[id]?.association!=='ALG')){
    e.deferred=true;warning(e,'Complete future regional qualifying fields unavailable.');return e
  }
  warning(e,'Verified December national rounds; preceding regional qualification not replayed. Later draws, dates and venues projected.')
  let winners:string[]=[]
  for(const [i,[stage,date,home,away,score]] of opening.entries()){
    const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
    const winner=cal.game(e,{home,away,date,stage,tie:stage+'.'+i,leg:1,deciding:true,source:'historical',score,winner:margin>0?home:away},undefined,true).winner!
    if(stage==='R32')winners.push(winner)
  }
  for(const [stage,date] of [['R16','2026-01-14'],['QF','2026-02-07'],['SF','2026-03-21'],['final','2026-05-02']]){
    const draw=shuffle(winners,cal.input.seed,e.competition+'/'+e.season+'/'+stage)
    const next=cal.round(e,stage,draw.flatMap((home,i)=>i%2===0?[{home,away:draw[i+1]}]:[]),date,1,stage==='final')
    if(!next)return e
    winners=next
  }
  e.champion=winners[0];e.complete=!!e.champion
  return e
}
