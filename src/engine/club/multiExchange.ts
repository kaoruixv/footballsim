import {day,editionKey,warning,type Calendar} from './calendar'
import {promotable,parent} from './eligibility'
import {shuffle} from './match'
import {allocateRegions} from './regional'
import {reserveMinimumTier,tierNumber} from './reserveRules'
import type {Edition,Row} from './types'

// RFEF arts. 3–4. Seed by finishing position, draw within a pot and
// avoid a rematch from the same group whenever the pot allows it.
function spanishDraw(cal:Calendar,e:Edition,groups:Row[][],start:string){
  function round(field:Row[],stage:string,date:string){
    const rows=shuffle(field,cal.input.seed,editionKey(e)+stage).sort((a,b)=>a.rank-b.rank)
    const half=rows.length/2,low=rows.splice(half).reverse()
    const zone=(r:Row)=>groups.findIndex(g=>g.includes(r))
    for(const [i,high] of rows.entries())if(zone(low[i])===zone(high)){
      const j=low.findIndex((r,j)=>r.rank===low[i].rank&&zone(r)!==zone(high)&&zone(rows[j])!==zone(low[i]))
      if(j>=0)[low[i],low[j]]=[low[j],low[i]]
    }
    const results=rows.map((r,i)=>{
      const opponent=low[i]
      const tie=cal.tie(e,stage,opponent.club,r.club,date,2,false,stage+'.'+i,undefined,false,
        r.rank===opponent.rank?undefined:r.club)
      if(tie)return tie.winner===r.club?r:opponent
    })
    if(results.every(r=>!!r))return results as Row[]
  }
  const finals=round(groups.flatMap(g=>g.slice(1,5)),'regional-SF',start)
  return finals&&round(finals,'regional-final',day(start,12))
}

function italianDown(cal:Calendar,e:Edition,start:string){
  const rows=e.table!.slice().reverse()
  const losers=[rows[0].club]
  for(const i of [1,2]){
    const low=rows[i],high=rows[5-i]
    if(high.points-low.points>8)losers.push(low.club)
    else{
      const result=cal.tie(e,'playout',low.club,high.club,start,2,false,'playout.'+i,undefined,false,high.club,true)
      if(result)losers.push(result.loser)
    }
  }
  if(losers.length===3)return losers
}

// Every departing club creates one regional vacancy. Allocate the two
// directions together only after all shared ties are resolved.
export function multiExchange(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  const groups=(prefix:string)=>[...leagues.values()].filter(e=>e.competition.startsWith(prefix+'.')&&
    cal.input.settings[e.competition]!=='database-only').sort((a,b)=>a.competition.localeCompare(b.competition))
  for(const [host,tier,n,m] of [['ESP',4,5,2],['ITA',4,9,3],['ALB',4,2,2],['MDA',3,2,2]] as const){
    const target=host+'.'+(tier-1)
    const lower=groups(host+'.'+tier), upper=groups(target)
    const all=[...upper,...lower]
    if(lower.length!==n||upper.length!==m||all.some(g=>!g.complete))continue
    const e=lower[0]
    const start=day(all.flatMap(g=>g.fixtures.filter(f=>['league','retention'].includes(f.stage)).map(f=>f.date)).sort().at(-1)!,4)
    const transition=host==='ALB'&&e.season==='2026-27'
    const rows=lower.map(g=>g.table!.filter(r=>promotable(cal,g,r.club,upper[0].competition,fields)))
    if(rows.some(g=>g.length<(host==='ESP'?5:host==='ALB'?(transition?3:2):1))){
      warning(e,'Insufficient eligible entrants for regional exchange.')
      continue
    }
    const up=rows.map(r=>r[0].club)
    let down:string[]=[]
    if(host==='ESP'){
      const winners=spanishDraw(cal,e,rows,start)
      if(!winners){e.complete=false;continue}
      up.push(...winners.map(r=>r.club))
      down=upper.flatMap(g=>g.table!.slice(-5).map(r=>r.club))
    }else if(host==='ITA'){
      for(const g of upper){
        const losers=italianDown(cal,g,start)
        if(!losers)g.complete=false
        else down.push(...losers)
      }
      if(down.length!==n)continue
    }else if(host==='MDA'){
      const retention=upper[0].phaseTables?.retention
      if(!retention)continue
      down=retention.slice(-2).map(r=>r.club)
    }else{
      down=upper.map(g=>g.table!.at(-1)!.club)
      const index=transition?2:1
      const runner=cal.tie(e,'regional-final',rows[0][index].club,rows[1][index].club,start,1,true)
      const survival=cal.tie(e,'playout',upper[0].table!.at(-2)!.club,upper[1].table!.at(-2)!.club,start,1,true)
      if(!runner||!survival){e.complete=false;continue}
      if(transition)up.push(rows[0][1].club,rows[1][1].club,runner.winner)
      const challenger=transition?runner.loser:runner.winner
      const result=cal.tie(e,'survival',challenger,survival.loser,day(start,6),1,true)
      if(!result){e.complete=false;continue}
      if(result.winner===challenger){up.push(result.winner);down.push(result.loser)}
    }
    for(const g of upper){
      const members=g.table!.map(r=>r.club)
      const forced=members.filter(id=>cal.regulation(g.competition,g.season)?.forceDown?.includes(id)||
        parent(cal,id)&&(reserveMinimumTier(cal,id,fields)??0)>tierNumber(g.competition))
      for(const id of forced)if(!down.includes(id)){
        const spare=members.find(c=>down.includes(c)&&!forced.includes(c))
        if(spare)down[down.indexOf(spare)]=id
      }
    }
    const source=(id:string)=>all.find(g=>g.table!.some(r=>r.club===id))!
    for(const g of lower)g.promoted=up.filter(id=>source(id)===g)
    // Each Albanian third-tier group already surrendered one club
    // to tier two. The five promotions refill those places and add one.
    const slots=[...up,...down].map(source)
    if(transition){
      const fill=[upper[0],upper[0],upper[1]]
      for(const g of fill){
        const from=g===upper[0]?lower[0]:lower[1]
        const i=slots.indexOf(from)
        slots[i]=g
        sizes.set(from.competition,sizes.get(from.competition)!-1)
        sizes.set(g.competition,sizes.get(g.competition)!+1)
      }
    }
    allocateRegions(cal,fields,upper,lower,[
      ...up.map(club=>({club,source:source(club),kind:'promotion' as const})),
      ...down.map(club=>({club,source:source(club),kind:'relegation' as const}))
    ],new RegExp('^'+host+'[.]['+tier+(tier-1)+'][.]'),slots)
  }
}
