import {warning,type Calendar} from './calendar'
import type {Edition} from './types'

// Both legs were settled by February 14. Do not feed the archived scores
// back into July ratings or derive a Battle of the Giants winner from FACT.
const rewa='bd38f2b5691e9db509a8'
const labasa='abcb1ea3ff85f3acd78c'

export function fijiChampionSeries(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>){
  const league=current.get('FIJ.1')
  if(cal.input.start!=='2026-07-01'||year!==2026||[rewa,labasa].some(id=>
     !league?.clubs[id]||cal.clubs[id]?.association!=='FIJ'||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'Requires the approved Premier League and Battle of the Giants champions, double-winner procedure and level-aggregate rule.')
    return e
  }
  const first=cal.game(e,{home:rewa,away:labasa,stage:'final',date:'2026-02-08',leg:1,
    tie:'final.1',deciding:false,score:{hg:1,ag:0},source:'historical',publishedDate:true,publishedPairing:true
  },undefined,true)
  const second=cal.game(e,{home:labasa,away:rewa,stage:'final',date:'2026-02-14',leg:2,firstLeg:first.id,
    tie:'final.1',deciding:true,score:{hg:0,ag:0},winner:rewa,source:'historical',publishedDate:true,publishedPairing:true
  },first,true)
  if(second.winner){e.complete=true;e.champion=second.winner}
  return e
}
