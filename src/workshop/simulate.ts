import {activateResult} from '../engine/temporal'
import {fixtureDate,scheduledRounds} from './calendar'
import {standings} from '../engine/club/formats'
import {check,playMatch,randomFor} from '../engine/club/match'
import type {Fixture,Row} from '../engine/club/types'
import type {ClubPlan,Preparation} from '../engine/club/players'
import {dateDay,applyLoad,workload,type Form} from '../engine/management'
import {knockout,type Stage,type Template} from './schema'
import {anniversary,draw,plan,slots,type Pool,type Step} from './plan'

import {getSquadForNation} from '../engine/squads'
import type {Nation} from '../types'
import {ALL_NATION_LIST} from '../data/nations'
type NationalTeam=Pick<Nation,'id'|'confederation'|'elo'|'constituentIds'|'namePool'>
export type Context = {lineupPolicy?:2; national?:Record<string,NationalTeam>; teams:Pool; plans:Record<string,ClubPlan>; forms:Record<string,Form>}
export type Game = Fixture & {legacyDetailsUnavailable?:true;ground:string; label:string; decision?:string}
export type Result = {
  id:string; field:string[]; games:Game[]; tables:Row[][]; places:string[][]
  qualifiers:{from:string;ids:string[]}[]; champion?:string
}
export type Season = {template:Template; initial:Context; results:Result[]; final:Context; movements:{id:string;to:string;up:boolean}[]}

// A template has no mutable results. Each command operates on detached inputs
// and publishes only after every draw and every fixture has succeeded.
export function simulate(template:Template,initial:Context):Season {
  const steps=plan(template,initial.teams)
  const final=structuredClone(initial)
  const results:Result[]=[]
  const source=(id:string)=>results.find(r=>r.id===id)!
  for(const step of steps){
    const s=step.stage
    const qualifiers=s.paths.map(p=>{
      const places=source(p.from).places
      const sizes=steps.find(x=>x.stage.id===p.from)!.sizes
      const ids=slots(p,sizes).map(slot=>{
        const [rank,index]=slot.split('/').map(Number)
        if(p.group)return source(p.from).tables[p.group-1][rank-1].club
        return places[rank-1][index]
      })
      return {from:p.from,ids}
    })
    const field=[...template.teams.filter(e=>e.entry===s.id).map(e=>e.id),...qualifiers.flatMap(q=>q.ids)]
    check(new Set(field).size===step.size,'Duplicate participant in '+s.name)
    const groups=step.draw??draw(template,s,field,final.teams)
    const result:Result={id:s.id,field,games:[],tables:[],places:[],qualifiers}
    const play=matchRunner(template,step,final,result.games)
    if(knockout(s)){
      result.places=bracket(s,groups,play,final.teams).map(id=>[id])
    }else{
      const prior=s.carry==='reset'?[]:source(s.paths[0].from).tables[0]
      const games=groups.map(()=>[] as Game[])
      scheduledRounds(s,groups,template.seed).forEach((round,r)=>{
        for(const {table,home,away} of round){
          const title=(groups.length>1?'Group '+(table+1)+' · ':'')+'Matchday '+(r+1)
          games[table].push(play(home,away,r,title))
        }
      })
      result.tables=groups.map((ids,i)=>{
        const adjustments=Object.fromEntries(prior.filter(row=>ids.includes(row.club)).map(row=>
          [row.club,s.carry==='half'?Math.floor(row.points/2):row.points]))
        return standings(ids,games[i],adjustments,template,template.seed,s.id+'/'+i)
      })
      result.places=crossGroup(result.tables,template,s)
    }
    if(s.trophy && result.tables.length<=1 && s.kind!=='playoff' && !steps.some(x=>x.stage.paths.some(p=>p.from===s.id)))result.champion=result.places[0][0]
    results.push(result)
  }
  const movements=template.swaps.flatMap(m=>[
    ...source(m.upper).places.slice(-m.count).map(([id])=>({id,to:m.lower,up:false})),
    ...source(m.lower).places.slice(0,m.count).map(([id])=>({id,to:m.upper,up:true}))
  ])
  return {template:structuredClone(template),initial:structuredClone(initial),results,final,movements}
}

export function nextEdition(season:Season){
  const t=structuredClone(season.template)
  check(t.frequency,'This competition is a one-off.')
  t.start=anniversary(t.start,t.frequency)
  t.seed=(t.seed+1)>>>0
  for(const move of season.movements)t.teams.find(e=>e.id===move.id)!.entry=move.to
  return simulate(t,season.final)
}

function crossGroup(tables:Row[][],t:Template,s:Stage){
  const lot=(id:string)=>randomFor(t.seed,s.id+'/wildcard/'+id)()
  return Array.from({length:Math.max(...tables.map(g=>g.length))},(_,rank)=>
    tables.map(g=>g[rank]).filter(Boolean).sort((a,b)=>{
      // Compare rates so a larger group does not award a free extra match.
      for(const k of ['points' as const,...t.order]){
        if(k==='headAwayGoals'||k==='headPoints'||k==='headGd'||k==='headGoals')continue
        const diff=b[k]*a.played-a[k]*b.played
        if(diff)return diff
      }
      return lot(a.club)-lot(b.club)
    }).map(row=>row.club))
}

function matchRunner(t:Template,step:Step,context:Context,games:Game[]){
  const {teams,plans,forms}=context,s=step.stage
  const applied=new Set<string>()
  const usage=new Map<number,number>()
  return (a:string,b:string,round:number,label:string,tie?:string,deciding=false,first?:Game):Game=>{
    const slot=usage.get(round)??0
    usage.set(round,slot+1)
    const venue=t.venues[slot%t.venues.length]
    const date=fixtureDate(step.start,round,t.interval,slot,t.venues.length)
    const home=a,away=b
    const id=s.id+'-'+(games.length+1)
    const advantage=s.neutral?0:t.neutral?Number(t.hosts.includes(a))-Number(t.hosts.includes(b)):1
    const f:Fixture={id,stage:s.id,home,away,date,counts:!tie,round:round+1,source:'scheduled',
      tie,leg:tie?first?2:1:undefined,firstLeg:first?.id,deciding,neutral:!advantage,noExtraTime:!s.extra}
    const now=dateDay(date)
    // Embedded Workshop rosters may predate the rule or belong to an earlier
    // season. Resolve both sides anew on the actual date, including replays.
    const dated={...plans}
    const year=Number(date.slice(0,4))
    for(const id of [a,b])if(id.startsWith('n:')){
      const key=id.slice(2)
      const n=context.national?.[id]??ALL_NATION_LIST.find(x=>x.id===key)
      const squad=n?.id===key?getSquadForNation(n as Nation,year,undefined,{}):[]
      dated[id]={plan:plans[id]?.plan??{},roster:squad}
    }
    const prep:Preparation|undefined=dated[a]||dated[b]?{teams:dated,forms,day:now,workshopPolicy:context.lineupPolicy??1,naturalOnly:context.lineupPolicy===2}:undefined
    const run=()=>playMatch(f,teams,t.seed,id,{homeAdvantage:60*advantage},false,first,undefined,prep)
    // The modern engine ignores away goals. Probe regulation on its own
    // deterministic stream, then request extra time only if still level.
    let decision:string|undefined
    if(first&&s.awayGoals){
      f.deciding=false
      const reg=run().score!
      if(reg.hg+first.score!.ag===reg.ag+first.score!.hg && reg.ag!==first.score!.ag){
        f.noExtraTime=true
        f.drawWinner=reg.ag>first.score!.ag?b:a
        decision='Away goals'
      }
      f.deciding=true
    }
    if(deciding&&!s.penalties&&!f.drawWinner)f.drawWinner=teams[a].elo>=teams[b].elo?a:b
    const game:Game={...run(),label,ground:venue??(t.neutral||s.neutral?'Central ground '+(slot+1):teams[home].name+' · Home')}
    const score=game.score!
    const diff=score.hg-score.ag
    if(deciding&&f.drawWinner&&diff+(first?first.score!.ag-first.score!.hg:0)===0)game.decision=decision??'Higher Elo'
    // Only the final report commits. Regulation probes share the fixture ID.
    activateResult(id,applied,()=>{
      if(game.players)for(const team of [home,away]){
        applyLoad(forms[team]??={},workload(id,now,team,game.players,true),team.startsWith('n:'))
      }
      if(t.rated){
        const expected=1/(1+10**((teams[b].elo-teams[a].elo-60*advantage)/400))
        const delta=Math.round(24*((1+Math.sign(diff))/2-expected))
        teams[a].elo+=delta
        teams[b].elo-=delta
      }
    })
    games.push(game)
    return game
  }
}

function bracket(s:Stage,opening:string[][],play:ReturnType<typeof matchRunner>,teams:Pool){
  let pairs=opening,round=0
  // Opening byes occupy the last slots. Restore seed order before folding
  // the bracket, otherwise seed 1 can meet seed 2 immediately after a bye.
  const seeded=s.reseed&&['ranked','seeded','qualified'].includes(s.draw)
  const order=[...opening.filter(g=>g.length===1).flat(),
    ...opening.filter(g=>g.length===2).map(g=>g[0]),
    ...opening.filter(g=>g.length===2).reverse().map(g=>g[1])]
  const rank=new Map(order.map((id,index)=>[id,index]))
  const eliminated:string[]=[]
  let bronze:string[]=[]
  while(pairs.length){
    const final=s.kind==='cup'&&pairs.length===1
    const title=s.kind==='playoff'?'Playoff':final?'Final':pairs.length===2?'Semifinal':pairs.length===4?'Quarterfinal':'Round '+(round+1)
    const index=round*(s.legs+Number(s.replay))
    if(final&&bronze.length)pairs=[...pairs,bronze]
    const ties=pairs.map(([a,b],i)=>{
      const label=final&&i===1?'Third place':title
      const tie=s.id+'/'+round+'/'+i
      const first=b?play(a,b,index,label,tie,s.legs===1&&!s.replay):undefined
      return {a,b,first,label,tie}
    })
    const winners:string[]=[],losers:string[]=[]
    for(const {a,b,first,label,tie} of ties){
      if(!first){winners.push(a);continue}
      let winner=first.winner
      if(s.legs===2)winner=play(b,a,index+1,label,tie,true,first).winner
      if(s.replay){
        const {hg,ag}=first.score!
        winner=hg===ag?play(b,a,index+1,label+' · Replay',tie+'/replay',true).winner:hg>ag?a:b
        first.winner=hg===ag?undefined:winner
      }
      check(winner,'Unresolved tie.')
      winners.push(winner)
      losers.push(winner===a?b:a)
    }
    if(final)return [winners[0],losers[0],...(bronze.length?[winners[1],losers[1]]:[]),...eliminated]
    if(s.kind==='playoff')return [...winners,...losers]
    if(winners.length===2&&s.third)bronze=losers
    else eliminated.unshift(...losers.sort((a,b)=>teams[b].elo-teams[a].elo))
    if(seeded)winners.sort((a,b)=>rank.get(a)!-rank.get(b)!)
    pairs=Array.from({length:winners.length/2},(_,i)=>[winners[i],winners[winners.length-1-i]])
    round++
  }
  throw new Error('Empty bracket.')
}
