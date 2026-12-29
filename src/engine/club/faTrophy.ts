import accepted from '../../../research/west/cups/trophy.json'
import {editionKey,warning,type Calendar} from './calendar'
import {regionalPairs} from './cupDraw'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Edition} from './types'

const july=accepted.snapshots['2026-07-01']
export const trophyDivisions=[...new Set(july.entrants.map(row=>row.division))]
const stages=['P','Q1','Q2','Q3','R1','R2','R3','R4','R5','R6','SF','final']
const dates=['08-15','08-29','09-12','09-26','10-24','11-14','12-12','01-16','02-06','03-06','04-03','05-16']
const january=['01-10','01-31','02-28','03-28','05-17']

export function faTrophy(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>){
  const opening=year===2025
  const published=accepted.snapshots['2026-01-01'].round4HomeAwayClubIds
  const field=new Map<string,number>()
  for(const code of trophyDivisions){
    for(const id of Object.keys(current.get(code)?.clubs??{})){
      if(seniorEntrant(cal.clubs[id],cal.input.options))field.set(id,Number(code.split('.')[1]))
    }
  }
  // League packs use the anchor membership ID, including July's revised IDs.
  const snapshot=accepted.snapshots[cal.input.start]
  const announced=opening||year===2026&&cal.input.start==='2026-07-01'
  const incomplete=announced&&snapshot.entrants.some(r=>!current.get(r.division)?.clubs[r.membershipId])
  if(incomplete||![24,48,88,176].every((n,i)=>[...field.values()].filter(t=>t===i+5).length===n)){
    e.deferred=true
    warning(e,'FA Trophy requires the complete eligible Steps 1–4 membership.')
    return e
  }
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  const tier=(n:number)=>[...field.keys()].filter(id=>field.get(id)===n)
  const step4=draw(tier(8),'preliminary')
  warning(e,opening?'FA fourth-round draw only. Earlier results unavailable.':
    'Provisional regional draws and dates. Future admission and ground approvals assumed for current senior Step 1–4 members.')
  if(!opening)for(const id of field.keys())cal.add(e,id)
  let winners:string[]=[]
  for(let i=opening?7:0;i<stages.length;i++){
    const stage=stages[i]
    const date=opening?'2026-'+january[i-7]:(i<7?year:year+1)+'-'+dates[i]
    if(opening&&i===7){
      const games=published.map(([home,away],index)=>cal.game(e,{home,away,stage,date,leg:1,
        tie:stage+'.'+(index+1),deciding:true,directKicks:true,publishedPairing:true}))
      if(!games.every(g=>g.winner))return e
      winners=games.map(g=>g.winner!)
      continue
    }
    const entrants=stage==='P'?step4.slice(0,32):stage==='Q1'?step4.slice(32):
      stage==='Q3'?tier(7):stage==='R2'?tier(6):stage==='R3'?tier(5):[]
    const ids=draw([...winners,...entrants],stage)
    const pairs=i<7?regionalPairs(cal,ids,false):
      Array.from({length:ids.length/2},(_,j)=>({home:ids[2*j],away:ids[2*j+1]}))
    const result=cal.round(e,stage,pairs,date,1,stage==='final',true)
    if(!result)return e
    winners=result
  }
  e.complete=true
  e.champion=winners[0]
  return e
}
