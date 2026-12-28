import {Calendar,day,warning} from './calendar'
import {roundRobin,standings} from './formats'
import {check} from './match'
import {rememberTable} from './phases'
import {mlsGroups,mlsOpeningFixtures} from './domesticExpansion'
import type {Edition,LeagueRule,Pairing,Pack} from './types'

export function mlsSchedule(groups:string[][],year:number,winter:boolean):Pairing[][]{
  if(winter){
    const divisions=groups.map(g=>g.slice().sort())
    const local=divisions.map(g=>roundRobin(g,2))
    const divisionRounds=Array.from({length:10},(_,r)=>local.flatMap(g=>g[r]))
    // Ten three-club half-groups. The initial perfect matching is the
    // five intra-division pairs; omit it, then rotate the remaining eight.
    const halves=divisions.map(g=>[g.slice(0,3),g.slice(3)])
    const slots=[...halves.map((_,i)=>String(2*i)),...halves.slice().reverse().map((_,i)=>String(2*(4-i)+1))]
    const cross=roundRobin(slots,1).slice(1).flatMap(round=>Array.from({length:3},(_,offset)=>round.flatMap(({home,away})=>{
      const a=Number(home),b=Number(away),ga=Math.floor(a/2),gb=Math.floor(b/2)
      check(ga!==gb,'MLS cross-division pairing')
      return halves[ga][a%2].map((id,i)=>{
        const other=halves[gb][b%2][(i+offset)%3]
        const ai=divisions[ga].indexOf(id),bi=divisions[gb].indexOf(other)
        const low=ga<gb
        const lowHosts=((low?bi-ai:ai-bi)+6)%6<3
        const hostA=(low===lowHosts)===(year%2===1)
        return hostA?{home:id,away:other}:{home:other,away:id}
      })
    })))
    const first=cross.slice(0,19)
    // Five division rounds across the first half; return fixtures close.
    const rounds:Pairing[][]=[]
    for(let i=0;i<5;i++){rounds.push(divisionRounds[i],...first.slice(i*4,Math.min((i+1)*4,19)))}
    return [...rounds,...cross.slice(19),...divisionRounds.slice(5)]
  }
  const [east,west]=groups.map(g=>g.slice().sort())
  const [er,wr]=[east,west].map(g=>roundRobin(g,1))
  if(year===2027)return er.map((r,i)=>[...r,...wr[i]])
  const bye=(g:string[],round:Pairing[])=>g.find(id=>!round.some(p=>p.home===id||p.away===id))!
  const eb=er.map(r=>bye(east,r)),wb=wr.map(r=>bye(west,r))
  const flip=(g:Pairing)=>({home:g.away,away:g.home})
  const rounds=er.map((r,i)=>[...r,...wr[i],{home:eb[i],away:wb[i]}])
  rounds.push(...er.map((r,i)=>[...r.map(flip),...wr[(i+1)%15].map(flip),{home:wb[(i+1)%15],away:eb[i]}]))
  for(let k=2;k<6;k++)rounds.push(eb.map((id,i)=>k%2===0?{home:id,away:wb[(i+k)%15]}:{home:wb[(i+k)%15],away:id}))
  return rounds
}

export function mlsLeague(cal:Calendar,e:Edition,ids:string[],year:number,rule:LeagueRule,p?:Pack){
  const winter=rule.calendar==='winter',sprint=year===2027&&!winter
  const groups=mlsGroups(cal.input.start,winter),members=Object.values(groups)
  check(members.flat().length===ids.length&&members.flat().every(id=>ids.includes(id)),'MLS field mismatch')
  const rounds=mlsSchedule(members,year,winter)
  if(!winter&&!sprint)cal.pause(e,year+'-05-25',year+'-07-16')
  if(winter)cal.pause(e,year+'-12-01',(year+1)+'-02-05')
  const targetDates=rounds.map((_,i)=>{
    if(sprint)return day(year+'-02-19',Math.round(i*78/(rounds.length-1)))
    if(winter){
      // July-November and February-April, then playoff rounds through May.
      return i<24?day(year+'-07-17',Math.round(i*133/23)):day((year+1)+'-02-05',Math.round((i-24)*77/9))
    }
    return i<15?day(year+'-02-21',Math.round(i*92/14)):day(year+'-07-16',Math.round((i-15)*114/18))
  })
  if(year===2026&&p){
    // Dated results were opened by Calendar; only residual pairings are scheduled.
    for(const f of mlsOpeningFixtures(cal.input.start))cal.game(e,{...f,stage:'league'})
    warning(e,'Opening fixtures are sourced; displayed dates may differ from local venue dates and are projected after the anchor.')
  }else for(const [i,round] of rounds.entries())for(const pair of round)
    cal.game(e,{...pair,stage:'league',round:i+1,date:targetDates[i]})
  const games=e.fixtures.filter(f=>f.stage==='league')
  const ranking={...rule,...cal.input.options.rankings?.[e.competition]}
  e.table=standings(ids,games,{},ranking,cal.input.seed,e.season+'/shield')
  const tables=Object.entries(groups).map(([name,group])=>{
    const rows=winter?standings(group,games.filter(f=>group.includes(f.home)&&group.includes(f.away)),{},ranking,cal.input.seed,e.season+name):
      e.table!.filter(r=>group.includes(r.club)).map((r,i)=>({...r,rank:i+1}))
    rememberTable(e,name,rows)
    return rows
  })
  if(games.some(g=>!g.score))return e
  e.supportersShield=e.table[0].club
  const rank=new Map(e.table.map(r=>[r.club,r.rank]))
  const host=(a:string,b:string)=>rank.get(a)!<rank.get(b)!?[a,b]:[b,a]
  const end=[targetDates.at(-1)!,...games.map(f=>f.date)].sort().at(-1)!
  function tie(a:string,b:string,stage:string,ref:string,offset:number,legs=1,direct=false){
    const [hi,lo]=host(a,b)
    return cal.tie(e,stage,legs===2?lo:hi,legs===2?hi:lo,day(end,offset),legs,false,ref,day(end,offset+4),direct)?.winner
  }
  // Fixed 8/16-team bracket ordering, not reseeded.
  const bracket=(seeds:string[])=>{
    let order=[1,2]
    while(order.length<seeds.length){const n=order.length*2+1;order=order.flatMap(x=>[x,n-x])}
    return order.map(i=>seeds[i-1])
  }
  if(winter){
    const winners=new Set(tables.map(t=>t[0].club))
    const entrants=[...e.table.filter(r=>winners.has(r.club)),...e.table.filter(r=>!winners.has(r.club)).slice(0,11)]
      .sort((a,b)=>a.rank-b.rank).map(r=>r.club)
    let field=bracket(entrants)
    for(const [stage,offset,legs] of [['R16',5,2],['QF',14,2],['SF',24,1],['MLS-Cup',31,1]] as const){
      const next=field.filter((_,i)=>i%2===0).map((a,i)=>tie(a,field[i*2+1],stage,stage+'.'+i,offset,legs))
      if(next.some(x=>!x))return e
      field=next as string[]
    }
    e.champion=field[0]
  }else{
    const finalists:string[]=[]
    for(const [c,rows] of tables.entries()){
      const label=c?'West':'East'
      const seeds=rows.slice(0,8).map(r=>r.club)
      if(!sprint){
        const wild=tie(seeds[7],rows[8].club,'wild-card',label,12,1,true)
        if(!wild)continue
        seeds[7]=wild
      }
      let field=bracket(seeds)
      if(!sprint){
        const next=field.filter((_,i)=>i%2===0).map((a,i)=>{
          const b=field[2*i+1], [high,low]=rows.findIndex(r=>r.club===a)<rows.findIndex(r=>r.club===b)?[a,b]:[b,a]
          const wins:Record<string,number>={[high]:0,[low]:0}
          for(let g=0;g<3;g++){
            const h=g===1?low:high,away=h===high?low:high
            const f=cal.game(e,{home:h,away,stage:'round-one',tie:'round-one.'+label+'.'+i,leg:g+1,date:day(end,15+g*4),deciding:true,directKicks:true})
            if(!f.winner)return
            if(++wins[f.winner]===2)return f.winner
          }
        })
        if(next.some(x=>!x))continue
        field=next as string[]
      }
      for(const [stage,offset] of sprint?[['QF',4],['SF',11],['conference-final',18]] as const:[['SF',29],['conference-final',34]] as const){
        const next=field.filter((_,i)=>i%2===0).map((a,i)=>tie(a,field[i*2+1],stage,stage+'.'+label+'.'+i,offset))
        if(next.some(x=>!x))break
        field=next as string[]
      }
      if(field.length===1)finalists.push(field[0])
    }
    if(finalists.length!==2)return e
    e.champion=tie(finalists[0],finalists[1],'MLS-Cup','MLS-Cup',sprint?21:41)
  }
  e.complete=!!e.champion
  return e
}

// The I5 adapter consumes settled sporting order rather than projecting
// from strength. The competition host is not the club's affiliation.
export type MLSResult='table'|'champion'|'shield'|'conference-winner'
export function mlsContinentalOrder(e:Edition,result:MLSResult):string[]|undefined{
  if(e.competition!=='USA.1'||!e.complete||e.deferred||!e.table||!e.champion||!e.supportersShield)return
  const order=e.table.map(r=>r.club)
  if(order.length!==30||new Set(order).size!==30||order.some(id=>!e.clubs[id]||!['USA','CAN'].includes(e.clubs[id].association)))return
  if(e.supportersShield!==order[0]||!order.includes(e.champion))return
  if(result==='table')return order
  if(result==='champion')return [e.champion]
  if(result==='shield')return [e.supportersShield]
  // 2026 and Sprint have conference winners. The other conference leader
  // is a separate berth; there is no conference in the 2027/28 format.
  if(e.season.includes('-'))return
  const leaders=[e.phaseTables?.East?.[0]?.club,e.phaseTables?.West?.[0]?.club]
  if(leaders.some(id=>!id||!order.includes(id))||!leaders.includes(e.supportersShield))return
  return leaders.filter(id=>id!==e.supportersShield) as string[]
}
