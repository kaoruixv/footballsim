import {season,warning,type Calendar} from './calendar'
import type {Pack,Score} from './types'

export const egyptCupCode='EGY.Cup'
// EFA's 15 November 2025 numbered draw, in bracket order.
// Stable IDs from the reviewed I1 league/feeder fields. Alo Egypt uses the
// active G FC identity (rename), not the separate unresolved I1 duplicate.
type Match=[string,string,string,number,number,[number,number]?]
const opening:Match[]=[
  ['70f4030d7eb6ccd441a9','d6652addcd19da1726e9','12-27',1,2,[1,1]],
  ['d2093284a2e0b751a5ab','b4b94e06ea966d5fa4b8','11-30',2,0],
  ['b47c4c21669aff4f39be','32adec50287a70a93b23','11-27',4,1,[0,0]],
  ['44001f070de20ba97fe1','ed1f1ab143cfcc8e1fe1','11-30',1,0],
  ['8ebb268b55d2c65d8cd3','48b2a47e36122c99051b','11-27',1,0],
  ['13a34163a72538f4f005','44810c77df573985fad9','12-27',1,0,[0,0]],
  ['69c2fc568ed6b17e10cd','9880048bd485c5d989d3','12-04',2,1],
  ['e0a3991feaa07032b618','4174ed2870f93b52e32e','12-22',2,0],
  ['e8857211be2426d921c8','7e98be7b5132d3fd751c','12-28',1,0],
  ['305b56e51fbc0c7ea194','30fa78680db4a4d45230','12-23',2,0,[0,0]],
  ['b1fe4bda2cd53c3c8db8','b857ee65b87e9a5816ec','12-01',2,0],
  ['7190f58511ce51aa6980','54683de7e12ba28e428a','11-29',0,1,[0,0]],
  ['fb6c02af5218c1bb194c','226c494451acf97a0154','12-01',3,1,[1,1]],
  ['ff2f8e61ced821c83379','0b6f1cd68693d62fb4ec','11-27',3,1],
  ['68b7b52888c62e4603b1','d2f95e97715ae165c2fe','12-26',1,0],
  ['a5e7ae3f2cd22eec95d9','2db66bba79d36ba902d4','12-22',4,2]
]
export const egyptCupField=()=>opening.flatMap(([home,away])=>[home,away])
export function egyptCup(cal:Calendar,p:Pack,year:number){
  const e=cal.open(p.competition,p.title,season(year),[])
  const ids=egyptCupField()
  if(year!==2025||cal.input.start!=='2026-01-01'||new Set(ids).size!==32||ids.some(id=>cal.clubs[id]?.association!=='EGY')){
    e.deferred=true;warning(e,'Verified preliminary qualifiers and bracket required; no invented entrants.');return e
  }
  warning(e,'Official 2025/26 bracket from Round of 32. Preliminary rounds outside opening scope; remaining dates and venues projected.')
  const historical=(stage:string,i:number,home:string,away:string,date:string,score:Score)=>{
    const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
    return cal.game(e,{home,away,stage,tie:stage+'.'+i,date:'2025-'+date,leg:1,deciding:true,
      source:'historical',score,winner:margin>0?home:away},undefined,true).winner!
  }
  const r32=opening.map(([h,a,date,hg,ag,regulation],i)=>historical('R32',i,h,a,date,{hg,ag,...(regulation?{regulation}:{})}))
  const known=new Map<number,string>([
    [1,historical('R16',1,r32[2],r32[3],'12-28',{hg:0,ag:1,regulation:[0,0]})],
    [5,historical('R16',5,r32[10],r32[11],'12-27',{hg:1,ag:1,regulation:[1,1],kicks:[4,2]})]
  ])
  const r16=Array.from({length:8},(_,i)=>known.get(i)??cal.tie(e,'R16',r32[2*i],r32[2*i+1],'2026-01-20',1,false,'R16.'+i)?.winner)
  if(r16.some(w=>!w))return e
  let winners=r16 as string[]
  for(const [stage,date] of [['QF','2026-02-21'],['SF','2026-03-21'],['final','2026-05-16']]){
    const next=winners.filter((_,i)=>i%2===0).map((home,i)=>cal.tie(e,stage,home,winners[2*i+1],date,1,stage==='final',stage+'.'+i)?.winner)
    if(next.some(w=>!w))return e
    winners=next as string[]
  }
  e.champion=winners[0];e.complete=!!e.champion
  return e
}
