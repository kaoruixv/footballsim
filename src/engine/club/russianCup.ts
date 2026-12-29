import {editionKey,season,warning,type Calendar} from './calendar'
import {roundRobin,standings,unique} from './formats'
import {shuffle,check} from './match'
import type {Club,Edition,Options,Pack,Pairing} from './types'
import {seniorEntrant} from './reserveRules'

export const russianCupCode='RUS.Cup'
export const russianProfessionalRegions=['RUS.3.gold','RUS.3.silver','RUS.4.1','RUS.4.2','RUS.4.3','RUS.4.4'] as const
// Only a versioned, reviewed cup pack enables the expanded field. Old
// saves and the two published opening draws do not use this policy.
export type RussianPyramidCup={version:'regional-membership-v1';invited:string[]}
export function russianPyramidSenior(club:Club|undefined,options:Options){
  return !!club&&!club.placeholder&&seniorEntrant(club,options)&&!/(?:-[234M]| [234])(?: |$)/i.test(club.name)
}
export function russianPyramidEntrants(current:Map<string,Edition>,clubs:Record<string,Club>,options:Options,plan:RussianPyramidCup,top:string[],first:string[],seed:number,key:string):string[]|undefined {
  const occupied=new Set([...top,...first])
  // The present R4 bracket expects 18 eligible First League entrants.
  // Do not admit reserves or silently alter the bracket if that changes.
  if(first.some(id=>!russianPyramidSenior(clubs[id],options)))return
  const pro:string[]=[]
  for(const code of russianProfessionalRegions){
    const e=current.get(code)
    if(!e||!Object.keys(e.clubs).length)return
    // Edition membership is stable while standings and scores change.
    for(const id of (e.field??Object.keys(e.clubs)).slice().sort()){
      if(occupied.has(id))return
      occupied.add(id)
      if(russianPyramidSenior(clubs[id],options))pro.push(id)
    }
  }
  // Article 4.3: professional main teams and selected amateur invitees.
  // Being in a database-only feeder does not, by itself, qualify a club.
  const invited=[...new Set(plan.invited)].filter(id=>!occupied.has(id)&&russianPyramidSenior(clubs[id],options)).sort()
  // Project the known R2 field size of 56 and 16 amateur invitations.
  // Include all eligible professionals, without manufacturing extra teams.
  const entrants=[...pro,...shuffle(invited,seed,key+'/regions-invitations').slice(0,16)]
  if(entrants.length<56||entrants.length>112)return
  return entrants.sort()
}
type Opening={pyramid?:RussianPyramidCup;pool:string[];groups?:string[][];r1?:string[][];r2?:string[][];alternative?:string;historicalGroups?:string[][];historicalStages:{id:string;stage:string;leg?:number;tie?:string}[]}
type Outcome={winner:string;loser:string}
const table=(e?:Edition)=>e?.table?.map(r=>r.club)??[]
const pair=(home:string,away:string)=>({home,away})
const pairs=(ids:string[])=>Array.from({length:ids.length/2},(_,i)=>pair(ids[2*i],ids[2*i+1]))
const points={shootoutBonus:true,order:['headPoints','headGd','headGoals','won','gd','gf'] as const}

// Format according to RFU regulations 4.5–4.9 and Annex 4. Both paths are
// one edition, so an edit invalidates all dependent ties, never a second cup.
export function russianCup(cal:Calendar,p:Pack,year:number,current:Map<string,Edition>,previous:Map<string,Edition>){
  const e=cal.open(p.competition,p.title,season(year),[])
  const rules=p.rules as unknown as Opening
  const key=editionKey(e), seed=cal.input.seed
  const draw=(ids:string[],stage:string)=>shuffle(ids,seed,key+'/'+stage)
  const when=(date:string)=>((date.slice(0,2)<'07'?year+1:year)+'-'+date)
  const old=year===2025
  // 2026/27 renamed the three upper rounds (R16, QF, SF) without
  // changing their structure. Keep the old edition's historic labels.
  const upper=[old?'rpl-QF':'rpl-R16',old?'rpl-SF':'rpl-QF',old?'rpl-final':'rpl-SF']
  const lower=[old?'regions-QF-1':'regions-R16-1',old?'regions-QF-2':'regions-R16-2',old?'regions-SF-1':'regions-QF-1',old?'regions-SF-2':'regions-QF-2',old?'regions-final':'regions-SF']
  // Current standings include spring results on a full-season advance.
  // Seed the autumn draw from opening membership so later Elo settlements
  // cannot change earlier opponents. Older saves retain their original draw.
  const field=(code:string)=>{
    const entrants=table(current.get(code))
    return cal.input.options.russianCupDraw?entrants.sort():entrants
  }
  const top=field('RUS.1'),first=field('RUS.2')
  const fixed=cal.input.start==='2026-07-01'&&year===2026&&!!rules.groups
  const past=old&&cal.input.start==='2026-01-01'
  if(!rules?.pool||!rules.historicalStages||top.length!==16||first.length!==18){e.deferred=true;warning(e,'Russian Cup requires both national divisions and the cup entrant catalogue.');return e}
  const tie=(stage:string,field:Pairing[],d:string,legs=1,ret?:string,neutral=false)=>{
    unique(field.flatMap(g=>[g.home,g.away]),stage)
    const outcomes=field.map((g,i)=>{
      if(fixed&&(stage==='regions-qual-1'||stage==='regions-qual-2')){
        const f=cal.game(e,{...g,stage,date:when(d),tie:stage+'.'+(i+1),leg:1,deciding:true,directKicks:true,publishedPairing:true});
        return f.winner?{winner:f.winner,loser:f.winner===g.home?g.away:g.home}:undefined;
      }
      return cal.tie(e,stage,g.home,g.away,when(d),legs,neutral,stage+'.'+(i+1),ret?when(ret):undefined,true)
    })
    return outcomes.every(Boolean)?outcomes as Outcome[]:undefined
  }
  const win=(o:Outcome[])=>o.map(x=>x.winner),lose=(o:Outcome[])=>o.map(x=>x.loser)
  const lowerHost=(a:string,b:string)=>top.includes(a)&&!top.includes(b)?pair(b,a):!top.includes(a)&&top.includes(b)?pair(a,b):pair(b,a)
  let q:Outcome[]|undefined,r1:Outcome[]|undefined
  if(past){
    // January cut-off: the first knockout ties are recorded; the group and
    // original regional qualifiers are not reconstructed from later results.
    warning(e,'Opening archive contains all RPL group results and November knockout results. Earlier Regions qualifying scores are not imported.')
    for(const g of p.results){
      const m=rules.historicalStages.find(m=>m.id===g.id)!
      check(m,'Russian Cup opening stage missing')
      const prior=m.leg===2?e.fixtures.find(f=>f.tie===m.tie&&f.leg===1):undefined
      const deciding=m.stage.startsWith('group-')||m.stage===lower[0]||m.leg===2
      const margin=g.hg-g.ag+(prior?.score?prior.score.ag-prior.score.hg:0)
      const winner=deciding?(margin>0||margin===0&&g.kicks&&g.kicks[0]>g.kicks[1]?g.home:g.away):undefined
      cal.game(e,{home:g.home,away:g.away,id:g.id,date:g.date,stage:m.stage,tie:m.tie,leg:m.leg,firstLeg:prior?.id,round:g.round,counts:g.counts,
        source:'historical',score:{hg:g.hg,ag:g.ag,...(g.kicks?{kicks:g.kicks}:{})},deciding,directKicks:deciding,winner},prior,true)
    }
    e.splits=rules.historicalGroups;
    if(e.splits)e.table=e.splits.flatMap((g,i)=>standings(g,e.fixtures.filter(f=>f.stage==='group-'+(i+1)),{}, {...points,order:[...points.order]},seed,key+'group-'+(i+1)));
    const outcomes=(stage:string)=>e.fixtures.filter(f=>f.stage===stage&&f.winner).map(f=>({winner:f.winner!,loser:f.winner===f.home?f.away:f.home}))
    q=outcomes(upper[0]);r1=outcomes(lower[0]);check(q.length===4&&r1.length===4,'Incomplete Russian opening knockout seed')
  }else{
    const prev=table(previous.get('RUS.1'))
    const ranked=[...prev.filter(id=>top.includes(id)),...top.filter(id=>!prev.includes(id))]
    const pots=Array.from({length:4},(_,i)=>draw(ranked.slice(i*4,i*4+4),'pot'+i))
    const groups=fixed?rules.groups!:Array.from({length:4},(_,i)=>pots.map(p=>p[i]))
    e.splits=groups
    const dates=fixed?['08-05','08-19','09-02','10-14','10-28','11-25']:['07-29','08-12','08-26','09-16','10-14','11-04']
    const patterns=[[[0,2],[3,1]],[[3,2],[1,0]],[[0,3],[2,1]],[[3,0],[1,2]],[[0,1],[2,3]],[[2,0],[1,3]]]
    // RFU July group schedules: groups B,C,D use the same pair matrix
    // with an independent ordering of each published group.
    const fixedPatterns=[patterns,
      [[[0,2],[3,1]],[[1,0],[2,3]],[[1,2],[3,0]],[[0,3],[2,1]],[[0,1],[3,2]],[[2,0],[1,3]]],
      [[[3,2],[0,1]],[[2,0],[1,3]],[[1,2],[0,3]],[[2,1],[3,0]],[[2,3],[1,0]],[[3,1],[0,2]]],
      [[[0,1],[3,2]],[[2,0],[1,3]],[[2,1],[3,0]],[[1,2],[0,3]],[[1,0],[2,3]],[[0,2],[3,1]]]]
    const tables=groups.map((g,i)=>{
      const stage='group-'+(i+1)
      const rounds=fixed?fixedPatterns[i].map(r=>r.map(([a,b])=>pair(g[a],g[b]))):roundRobin(g,2)
      const fixtures=rounds.flatMap((r,j)=>r.map(game=>cal.game(e,{...game,date:when(dates[j]),round:j+1,stage,deciding:true,directKicks:true,...(fixed?{publishedPairing:true as const}:{})})))
      return standings(g,fixtures,{}, {...points,order:[...points.order]},seed,key+stage)
    })
    e.table=tables.flat()
    if(fixed)warning(e,'RPL group draw and matchday windows published before 1 July 2026. Individual kickoff dates may be provisional.')
    else warning(e,rules.pyramid?'Projected group pots and regional qualification using current professional memberships; amateur invitations and future regulations provisional.':'Projected group pots, qualifying draws and cup-only invitations. Unrated clubs use simulation priors.')
    // Regions qualification: all non-league clubs in the invitation pool
    // reduce to 56 for R2, then 28, 14; 18 second-tier clubs enter R4.
    const eligible=rules.pool.filter(id=>!top.includes(id)&&!first.includes(id))
    let r2field:Pairing[]|undefined
    if(fixed){
      const a=rules.r1!.map(p=>p.slice());
      if(draw([a[10][0],rules.alternative!],'alternate-entrant')[0]===rules.alternative)a[10][0]=rules.alternative!
      const opens=tie('regions-qual-1',a.map(([h,b])=>pair(h,b)),'07-29')
      if(opens){const winners=win(opens);r2field=rules.r2!.map(p=>pair(...p.map(id=>id.startsWith('@')?winners[Number(id.slice(1))]:id) as [string,string]))}
      warning(e,'The July Regions draw includes one unresolved invitation (Amkal/SKA); its representative is chosen by the timeline seed. Unverified later draw details are projected.')
    }else{
      const projected=rules.pyramid?.version==='regional-membership-v1'?russianPyramidEntrants(current,cal.clubs,cal.input.options,rules.pyramid,top,first,seed,key):undefined
      if(rules.pyramid&&!projected){e.deferred=true;warning(e,'Russian pyramid cup field unresolved: verify all professional divisions, identities and eligible invitations.');return e}
      const field=projected?draw(projected,'regions-pool'):draw(eligible,'regions-pool').slice(0,68)
      const n=field.length-56
      if(n<0){e.deferred=true;warning(e,'Insufficient known Regions entrants.');return e}
      const opens=n?tie('regions-qual-1',pairs(field.slice(0,2*n)),'07-29'):[]
      if(opens)r2field=pairs(draw([...win(opens),...field.slice(2*n)],'regions-qual-2'))
    }
    let qualifiers:Outcome[]|undefined
    if(r2field){
      const a=tie('regions-qual-2',r2field,'08-12')
      const b=a&&tie('regions-qual-3',pairs(win(a)),'08-26')
      const entrants=draw(first,'first-league-r4')
      const c=b&&tie('regions-qual-4',[...win(b).map((id,i)=>lowerHost(id,entrants[i])),...pairs(entrants.slice(14))],'09-23')
      const d=c&&tie('regions-qual-5',pairs(win(c)),'10-14')
      qualifiers=d&&tie('regions-qual-6',pairs(win(d)),'10-28')
    }
    if(e.fixtures.filter(f=>f.stage.startsWith('group-')).some(f=>!f.score))return e
    const order=fixed?[0,3,2,1]:draw(['0','1','2','3'],'upper-draw').map(Number)
    const g=order.map(i=>tables[i])
    q=tie(upper[0],[pair(g[0][1].club,g[1][0].club),pair(g[2][1].club,g[3][0].club),pair(g[1][1].club,g[0][0].club),pair(g[3][1].club,g[2][0].club)],'02-24',2,'03-03')
    // Four RPL third-place finishers join the four Regions qualifiers.
    if(qualifiers){const third=fixed?[3,1,0,2].map(i=>tables[i][2].club):draw(tables.map(t=>t[2].club),'third');r1=tie(lower[0],win(qualifiers).map((id,i)=>pair(id,third[i])),'02-24')}
  }
  if(!q||!r1)return e
  let r2pairs:Pairing[],sfpairs:Pairing[]
  if(past){
    // Known winter draw (index refers to the November ties, not later results).
    r2pairs=[pair(r1[0].winner,q[2].loser),pair(r1[3].winner,q[0].loser),pair(r1[2].winner,q[1].loser),pair(r1[1].winner,q[3].loser)]
    sfpairs=[pair(q[2].winner,q[3].winner),pair(q[1].winner,q[0].winner)]
  }else{
    const losers=fixed?[q[0],q[2],q[1],q[3]].map(x=>x.loser):draw(lose(q),'lower-entry')
    r2pairs=win(r1).map((id,i)=>lowerHost(id,losers[i]));sfpairs=pairs(win(q))
  }
  const r2=tie(lower[1],r2pairs,old?'03-04':'03-10')
  const sf=tie(upper[1],sfpairs,old?'03-05':'03-17',2,old?'03-18':'04-07')
  if(!r2)return e
  const r3=tie(lower[2],pairs(win(r2)),old?'03-18':'03-31')
  if(!sf||!r3)return e
  const r4=tie(lower[3],win(r3).map((id,i)=>lowerHost(id,lose(sf)[i])),old?'04-08':'04-21')
  const uf=tie(upper[2],pairs(win(sf)),old?'04-08':'04-28',2,'05-07')
  if(!r4)return e
  const lf=tie(lower[4],pairs(win(r4)),old?'05-06':'05-12')
  if(!uf||!lf)return e
  const final=tie('final',[pair(uf[0].winner,lf[0].winner)],'05-24',1,undefined,true)
  if(final){e.champion=final[0].winner;e.complete=true}
  return e
}
