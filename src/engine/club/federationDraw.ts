import {day,editionKey,warning,type Calendar} from './calendar'
import {roundRobin,standings} from './formats'
import {shuffle} from './match'
import {reserveTeam} from './reserveRules'
import {rememberTable} from './phases'
import type {Edition,Promotion,Row} from './types'

type Eligible=(e:Edition,id:string)=>boolean
const ids=(e:Edition)=>e.table!.map(r=>r.club)
const compare=(a:Row,b:Row)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf

// Draw only from closed source tables. Do not replace the zone tables:
// these also supply the following season's membership and cup entries.
export function federationDraw(cal:Calendar,mode:Promotion['combined'],groups:Edition[],upper:Edition,
  bottom:string[],eligible:Eligible,start:string){
  const [e,other]=groups
  const rows=groups.map(g=>g.table!.filter(r=>eligible(g,r.club)))
  const owner=(id:string)=>groups.find(g=>ids(g).includes(id))!
  const promote=(id:string)=>owner(id).promoted!.push(id)
  const challenge=(id:string)=>{owner(id).challenger=id}
  const draw=(field:string[],stage:string)=>shuffle(field,cal.input.seed,editionKey(e)+stage)
  const date=(offset:number)=>day(start,offset)
  const missing=()=>{warning(e,'Insufficient eligible clubs for the shared draw. Remaining places retained.');return true}
  const leaders=rows.map(r=>r[0]?.club)
  if(mode==='ukraine'){
    // PFL 2025/26 art. 9(4–8): both group champions qualify directly;
    // neutral medal matches do not themselves grant a promotion. The
    // bronze winner meets 14th in the First League, loser meets 13th.
    if(groups.length!==2||groups.some(g=>g.table!.length<2))return missing()
    const [a,b]=groups.map(g=>g.table!.slice(0,2).map(r=>r.club))
    const title=draw([a[0],b[0]],'ukraine-title')
    const bronze=draw([a[1],b[1]],'ukraine-bronze')
    const final=cal.tie(e,'national-final',title[0],title[1],start,1,true)
    const third=cal.tie(e,'national-third',bronze[0],bronze[1],start,1,true)
    if(!final||!third)return false
    e.poolWinner=final.winner
    // Administrative or reserve restrictions do not erase sporting
    // medals. Never create a survival entrant by substituting an
    // unverified third-place club for an ineligible runner-up.
    for(const g of groups){
      delete g.challenger
      const winner=g.table![0].club
      g.promoted=eligible(g,winner)?[winner]:[]
      if(!g.promoted.length)warning(g,'Group winner not eligible for First League admission; no pass-down assumed.')
    }
    const direct=groups.reduce((n,g)=>n+(g.promoted?.length??0),0)
    if(direct!==2||upper.table!.length!==16||bottom.length<4){
      warning(e,'First League admission vacancies require a separately verified PFL ruling. Survival ties held.')
      return true
    }
    const incumbents=new Map([[third.winner,bottom[2]],[third.loser,bottom[3]]])
    const ordered:string[]=[]
    for(const g of groups){
      const id=g.table![1].club
      if(!eligible(g,id)||g.promoted!.includes(id)){
        warning(g,'Runner-up not eligible for First League admission. Survival place retained pending PFL ruling.')
        continue
      }
      challenge(id)
      ordered.push(incumbents.get(id)!)
    }
    // Generic progression iterates feeders in this order after the two
    // direct exchanges. Preserve the order even with just one challenger.
    bottom.splice(2,2,...ordered,...bottom.slice(2,4).filter(id=>!ordered.includes(id)))
    return true
  }
  if(mode==='bulgaria'){
    const north=groups.filter(g=>g.competition.startsWith('BUL.3.n'))
    const [a,b]=draw(north.map(g=>rows[groups.indexOf(g)][0]?.club),'north')
    if(!a||!b)return missing()
    const result=cal.tie(north[0],'regional-final',a,b,start,1,true)
    if(!result)return false
    promote(result.winner)
    challenge(result.loser)
    return true
  }
  if(mode==='champions'){
    for(const g of groups){
      if(g.competition==='GRE.2')warning(g,'Only the champion route is modelled. Additional places need the season proclamation.')
      if(g.champion&&eligible(g,g.champion))promote(g.champion)
      else warning(g,'No eligible champion. No verified pass-down to the runner-up.')
    }
    return true
  }
  if(mode==='scotland'&&groups.length===3){
    // Annex 6 III(b). Draw league identities once, then rotate fixtures,
    // even when a different club represents a league next year.
    const entrants=shuffle(groups,cal.input.seed,'SCO.5/2026/allocation').flatMap(g=>{
      const champion=g.table!.find(r=>r.club===g.champion)
      return champion&&champion.played>=15&&eligible(g,champion.club)?[champion.club]:[]
    })
    if(!entrants.length)return missing()
    if(entrants.length===1)challenge(entrants[0])
    else if(entrants.length===2){
      const [a,b]=draw(entrants,'eligible')
      const result=cal.tie(e,'regional-final',a,b,start,2)
      if(!result)return false
      challenge(result.winner)
    }else{
      const rotation=(parseInt(e.season)-2026)%6
      const [a,b,c]=entrants
      const schedule=[[[a,b],[b,c],[c,a]],[[a,c],[b,a],[c,b]],
        [[b,c],[c,a],[a,b]],[[b,a],[c,b],[a,c]],
        [[c,a],[a,b],[b,c]],[[c,b],[a,c],[b,a]]][rotation]
      const games=schedule.map(([home,away],i)=>cal.game(e,{
        stage:'final-pool',round:i+1,date:date(5*i),deciding:true,directKicks:true,home,away
      }))
      e.finalPool=standings(entrants,games,{},{order:['headPoints','gd','gf'],shootoutBonus:true},
        cal.input.seed,editionKey(e)+'/pyramid')
      for(const g of groups.slice(1))warning(g,'The pyramid playoff table and fixtures appear in '+e.competition+'.')
      if(games.some(f=>!f.score))return false
      e.poolWinner=e.finalPool[0].club
      challenge(e.poolWinner)
    }
    return true
  }
  if(leaders.some(c=>!c))return missing()
  if(mode==='scotland'||mode==='estonia'){
    const entrants=mode==='scotland'?leaders:rows.map(g=>g[1]?.club)
    if(entrants.some(c=>!c))return missing()
    const result=cal.tie(e,'regional-final',entrants[0],entrants[1],start,2)
    if(!result)return false
    challenge(result.winner)
  }else if(mode==='hungary'){
    const field=draw(leaders,'champions')
    const results=cal.round(e,'regional-final',[{home:field[0],away:field[1]},{home:field[2],away:field[3]}],start,2)
    if(!results)return false
    results.forEach(promote)
  }else if(mode==='poland'){
    const field=draw(groups.map(g=>g.table![1].club),'runners')
    if(field.some(id=>!eligible(owner(id),id)||owner(id).promoted!.includes(id)))return missing()
    const results=cal.round(e,'regional-challenge',[{home:field[0],away:field[1]},{home:field[2],away:field[3]}],start)
    if(!results)return false
    results.forEach(challenge)
    // First drawn winner faces 13th, second faces 14th.
    const assigned=groups.flatMap(g=>g.challenger??[])
    if(assigned[0]===results[0])bottom.splice(4,2,bottom[5],bottom[4])
  }else if(mode==='swiss'){
    if(rows.some(r=>r.length<3))return missing()
    const ranked=[0,1,2].map(i=>rows.map(r=>r[i]).sort(compare).map(r=>r.club))
    const [a,b,c]=ranked[0], [x,y]=ranked[2]
    const swap=owner(a)===owner(y)||owner(b)===owner(x)
    const remaining=ranked[1]
    const opponent=remaining.slice().reverse().find(id=>owner(id)!==owner(c))!
    const [d,f]=remaining.filter(id=>id!==opponent)
    const winners=cal.round(e,'regional-SF',[{home:swap?x:y,away:a},{home:swap?y:x,away:b},
      {home:opponent,away:c},{home:f,away:d}],start,2)
    if(!winners)return false
    const field=draw(winners,'final')
    const final=cal.round(e,'regional-final',[{home:field[0],away:field[1]},{home:field[2],away:field[3]}],date(12),2)
    if(!final)return false
    final.forEach(promote)
  }else if(mode==='latvia'){
    if(!e.finalPool)return false
    e.finalPool.filter(r=>eligible(owner(r.club),r.club)).slice(0,2).forEach(r=>promote(r.club))
  }else if(mode==='dutch'){
    // KNVB ordinary first teams. Jong teams have their own boundary.
    const senior=bottom.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options))
    const periods=groups.map((g,i)=>{
      const candidates=rows[i].slice(1).map(r=>r.club)
      const selected=new Set<string>()
      const matches=g.fixtures.filter(f=>f.stage==='league')
      for(const [lo,hi] of [[0,12],[12,23],[23,34]]){
        const games=matches.filter(f=>f.round&&f.round>lo&&f.round<=hi)
        const winner=standings(ids(g),games,{}, {},cal.input.seed,editionKey(g)+lo)
          .find(r=>candidates.includes(r.club)&&!selected.has(r.club))
        if(winner)selected.add(winner.club)
      }
      return candidates.filter(id=>selected.has(id))
    })
    if(periods.some(p=>p.length<3)||senior.length<3)return missing()
    const [a,b]=periods,[last,h2,h1]=senior
    const first=cal.round(e,'regional-QF',[{home:a[2],away:b[0]},{home:b[2],away:a[0]},
      {home:a[1],away:h1},{home:b[1],away:h2}],start,2)
    if(!first)return false
    const order=[[a[0],b[0]],[h1],[h2],[a[1],b[1]],[a[2],b[2]]]
    const priority=(id:string)=>order.findIndex(p=>p.includes(id))
    const pair=(home:string,away:string)=>priority(home)<priority(away)?{home:away,away:home}:{home,away}
    const second=cal.round(e,'regional-SF',[pair(first[2],first[0]),pair(first[3],first[1])],date(11),2)
    if(!second)return false
    const winner=cal.round(e,'regional-final',[pair(second[0],second[1])],date(22),2)
    if(!winner)return false
    if(!senior.includes(winner[0]))promote(winner[0])
    bottom.splice(0,bottom.length,...[last,h2,h1].filter(id=>id!==winner[0]))
  }else if(mode==='portugal'||mode==='moldova'){
    const moldova=mode==='moldova'
    const opening=Number(e.season.slice(0,4))+1
    const top=groups.flatMap((g,i)=>moldova?rows[i].slice(0,2).map(r=>r.club):ids(g).slice(0,4))
    if(moldova)top.push(...bottom.slice(0,2))
    if(top.length!==(moldova?6:8))return missing()
    const from=[start,opening+(moldova?'-03-01':'-02-07')].sort()[1]
    function pool(g:Edition,field:string[],stage:string,legs:number,bonus:Record<string,number>={}){
      const rounds=roundRobin(field,legs)
      const fixtures=rounds.flatMap((pairs,i)=>pairs.map(pair=>cal.game(g,{
        ...pair,stage,round:i+1,date:day(from,i*7)
      })))
      const result=standings(field,fixtures,bonus,{},cal.input.seed,editionKey(g)+stage)
      if(stage==='final-pool')g.finalPool=result
      else rememberTable(g,stage,result)
      return result.map(r=>r.club)
    }
    const high=pool(e,top,'final-pool',2)
    const rest=groups.flatMap(g=>g.table!.filter(r=>!top.includes(r.club)))
    let low:string[]=[]
    if(moldova){
      const bonus:Record<string,number>={}
      for(const g of groups){
        const mutual=g.fixtures.filter(f=>f.stage==='league'&&(top.includes(f.home)||top.includes(f.away)))
        for(const r of standings(ids(g),mutual))if(!top.includes(r.club))bonus[r.club]=Math.ceil(r.points/2)
      }
      low=pool(e,rest.map(r=>r.club),'retention',1,bonus)
    }else for(const g of groups){
      const field=g.table!.slice(4)
      const bonus=Object.fromEntries(field.map(r=>[r.club,opening===2026?11-r.rank:
        r.points<10?0:11-r.rank+Math.min(4,Math.floor(r.points/5)-2)]))
      pool(g,field.map(r=>r.club),'retention',2,bonus)
    }
    warning(other,'The joint promotion table and fixtures appear in '+e.competition+'.')
    if(groups.some(g=>g.fixtures.some(f=>!f.score)))return false
    e.poolWinner=high[0]
    if(!moldova){
      const qualified=high.filter(id=>eligible(owner(id),id))
      qualified.slice(0,2).forEach(promote)
      if(qualified[2])challenge(qualified[2])
      return true
    }
    const rank=[...high,...low]
    const play=(stage:string,pairs:string[][],offset:number)=>{
      const results=pairs.map(([a,b],i)=>{
        // A second team cannot play the knockout. Two exclusions
        // leave a bye for the corresponding quarter-final seed.
        if(!a||!b)return a||b
        const [home,away]=rank.indexOf(a)<rank.indexOf(b)?[a,b]:[b,a]
        return cal.tie(e,stage,home,away,day(from,offset),1,false,stage+'.'+i)?.winner
      })
      if(results.every(id=>id!==undefined))return results as string[]
    }
    const entrants=low.slice(0,6).map(id=>eligible(owner(id),id)?id:'')
    const first=play('promotion-R1',[0,1,2].map(i=>[entrants[i],entrants[5-i]]),67)
    if(!first)return false
    const qf=play('promotion-QF',[[high[1],first[2]],[high[2],first[1]],[high[3],first[0]],[high[4],high[5]]],73)
    if(!qf)return false
    const sf=play('promotion-SF',[[qf[0],qf[3]],[qf[1],qf[2]]],79)
    if(!sf)return false
    const final=play('promotion-final',[sf],85)
    if(!final)return false
    const qualified=[high[0],final[0]]
    for(const id of qualified)if(!bottom.includes(id))promote(id)
    bottom.splice(0,bottom.length,...bottom.slice(0,2).filter(id=>!qualified.includes(id)))
  }
  return true
}
