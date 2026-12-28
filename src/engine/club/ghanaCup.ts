import {season,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Pack,Score} from './types'

export const ghanaCupCode='GHA.Cup'
// GFA December draw: three verified amateur entrants missing from I1.
// Cup-only identities; no fabricated league memberships or source ratings.
export const ghanaCupAmateurs={
  b2320d61d0ac47dd0836:{id:'b2320d61d0ac47dd0836',name:'Debiso Soccer Lions FC',association:'GHA',elo:null},
  '9115065cbdec0d00b715':{id:'9115065cbdec0d00b715',name:'Asanska FC',association:'GHA',elo:null},
  a8754ac82becba83cc04:{id:'a8754ac82becba83cc04',name:'True Life FC',association:'GHA',elo:null}
}
type Match=[home:string,away:string,date:string,score?:Score]
const opening:Match[]=[
  ['8628bcfa7ad345fce34f','f89c0da72ca3b9ecbbbf','2025-12-30',{hg:0,ag:0,kicks:[2,4]}],
  ['86847402b29852b7335c','673ecb6f4e9ae9bafa2f','2025-12-31',{hg:3,ag:0}],
  ['daafa90dd1ff4cb5ab5f','068c039606776abb5549','2025-12-31',{hg:3,ag:0}],
  ['0704cd8d58c1f5dfe4ec','428e9cedb2fd628ff4d5','2025-12-31',{hg:1,ag:0}],
  ['8c18d3efaf7f3e1e078c','759431ea8298c34b8467','2025-12-31',{hg:0,ag:2}],
  ['dca2effbcb61c6add949','c9fb5ec01184227b28a0','2025-12-31',{hg:1,ag:0}],
  ['a0cf6eeeaa1db3d36782','b2320d61d0ac47dd0836','2025-12-31',{hg:9,ag:1}],
  ['ee96251453770d2ddf2a','9115065cbdec0d00b715','2025-12-31',{hg:2,ag:0}],
  ['e1f241fe29ac0afd9f0c','2cf827531e0d915f2ac0','2025-12-31',{hg:1,ag:2}],
  ['ac6a6832fa58b6b15d6f','a8754ac82becba83cc04','2025-12-31',{hg:0,ag:1}],
  ['cdabc3220c200998e206','72597f59e40d673521ed','2026-01-01'],
  ['0e6fbe2751c416f7f719','7af3279eb13457b2dcb0','2026-01-07'],
  ['aa39bd17642d8269f925','12dc5979ef73f7e3a369','2026-01-07'],
  ['9dd45f485f2d8415ff7a','e28960f2acccc75d7eda','2026-01-07'],
  ['2320f3d287c056eabecc','b3f8e35c68a9f512329a','2026-01-07'],
  ['584e9dbf7b1e91d262f1','a2b911035a76292d801a','2026-01-07']
]
export const ghanaCupField=()=>opening.flatMap(([h,a])=>[h,a])
export function ghanaCup(cal:Calendar,p:Pack,year:number){
  const e=cal.open(p.competition,p.title,season(year),[])
  const ids=ghanaCupField()
  if(year!==2025||cal.input.start!=='2026-01-01'||new Set(ids).size!==32||ids.some(id=>cal.clubs[id]?.association!=='GHA')){
    e.deferred=true;warning(e,'Complete verified preliminary qualification and national field unavailable.');return e
  }
  warning(e,'Official December Round of 32 field; previous rounds outside opening scope. Subsequent draws, dates and venue allocations projected.')
  let winners=opening.map(([home,away,date,score],i)=>{
    if(!score)return cal.tie(e,'R32',home,away,date,1,false,'R32.'+i,undefined,true)?.winner
    const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
    return cal.game(e,{home,away,date,stage:'R32',tie:'R32.'+i,leg:1,deciding:true,directKicks:true,source:'historical',score,winner:margin>0?home:away},undefined,true).winner
  })
  for(const [stage,date] of [['R16','2026-02-06'],['QF','2026-03-14'],['SF','2026-04-17'],['final','2026-05-31']]){
    if(winners.some(w=>!w))return e
    const draw=shuffle(winners as string[],cal.input.seed,e.competition+'/'+e.season+'/'+stage)
    winners=draw.flatMap((home,i)=>i%2===0?[cal.tie(e,stage,home,draw[i+1],date,1,stage==='final',stage+'.'+i,undefined,stage==='R16')?.winner]:[])
  }
  e.champion=winners[0];e.complete=!!e.champion
  return e
}
