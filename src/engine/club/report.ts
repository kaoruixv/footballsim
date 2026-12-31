import type {Appearance,CardEvent,GoalEvent,Match,MatchStats,PenaltyKick} from '../../types'
import {matchId,seasonId,type Fixture,type Edition} from '../../club/contract'
import type {State} from './types'
import {chanceEvents,possessionSequence,shotStats} from '../matchStats'
import {attachMatchChanceXg,matchChanceXgPlans} from '../matchAnalytics'
import {shootoutPlan} from '../shootout'
import {extraFactor,playedMinutes,competitionRates,experimentalScoringPolicy,fixtureDetail,matchRates,randomFor,shootout} from './match'
import {fixtureRating} from './seasonalElo'
import {matchAward} from '../squads'
import {teamDiscipline} from './discipline'

type Context=Pick<State,'packs'|'seed'|'start'|'options'|'ratingHistory'|'ratingAsOf'>
// Views share a read-only state between renders. Discard its rate table
// with that state, and never pass a view cache into engine validation.
const viewRates=new WeakMap<Context,ReturnType<typeof competitionRates>>()
function reportOptions(state:Context,code:string){
  if(!state.options.scoringPolicy)return state.options
  if(!viewRates.has(state))viewRates.set(state,competitionRates(state.options,state.packs))
  return viewRates.get(state)?.get(code)??state.options
}
type Scope=Pick<Edition,'competition'|'season'|'clubs'>
type Roll=()=>number

// Only players actually recorded on the pitch can be credited. An empty
// pool produces a team event, never a roster lookup or a fallback identity.
function active(apps:Appearance[]|undefined,minute:number){
  return apps?.filter(a=>a.on<=minute&&(a.off===undefined||minute<a.off))??[]
}
function keeper(a:Appearance,minute:number){
  return a.role==='GK'||(a.keeperFrom!==undefined&&a.keeperFrom<=minute)
}
function choose(apps:Appearance[],roll:Roll):Appearance|undefined{
  return apps[Math.floor(roll()*apps.length)]
}

function shootoutEvents(f:Fixture,seed:number,key:string,duration:number):PenaltyKick[]|undefined {
  const target=f.score?.kicks
  if(!target)return
  const roll=randomFor(seed,key+'/report/kicks')
  let plan:boolean[]|undefined=[],first=0
  const actual=shootout(randomFor(seed,key+'/kicks'),plan)
  if(actual[0]!==target[0]||actual[1]!==target[1]){
    plan=shootoutPlan(target,roll)
    if(!plan){first=1;plan=shootoutPlan([target[1],target[0]],roll)}
  }
  // Older manual editors allowed unreachable totals. Keep those score-only.
  if(!plan)return
  const ids=[f.home,f.away]
  const pools=ids.map(id=>active(f.players?.lineups[id],duration))
  const size=Math.min(...pools.map(p=>p.length))
  const keepers=pools.map(p=>p.find(a=>keeper(a,duration)))
  const orders=pools.map((p,i)=>[...p.filter(a=>a!==keepers[i]).slice(0,size-1),keepers[i]])
  return plan.map((scored,i)=>{
    const side=(first+i)%2
    const taker=size?orders[side][Math.floor(i/2)%size]:undefined
    const opponent=keepers[1-side]
    return {teamId:ids[side],taker:taker?.name??'',takerId:taker?.playerId,
      keeper:opponent?.name??'',keeperId:opponent?.playerId,outcome:scored?'scored':roll()<.65?'saved':'missed'}
  })
}

function teamCards(seed:number,key:string,teamId:string,duration:number):CardEvent[]{
  const {yellow,red}=teamDiscipline(seed,key,teamId)
  const roll=randomFor(seed,key+'/card-times/'+teamId)
  return Array.from({length:yellow+red},(_,i)=>({
    teamId,minute:1+Math.floor(roll()*duration),playerName:'',type:i<yellow?'YELLOW':'RED'
  }))
}

// Condition conversions on an existing unassisted goal. The original report,
// including every scorer and assist, remains the source of player totals.
function regulationKicks(f:Fixture,goals:GoalEvent[],roll:Roll){
  const kicks:PenaltyKick[]=[]
  for(const teamId of [f.home,f.away]){
    if(roll()>=.10)continue
    const converted=roll()<.76
    const goal=goals.find(g=>g.teamId===teamId&&g.minute<=90&&!g.assistId&&!g.assistName&&!g.isOwnGoal)
    if(converted&&!goal)continue
    const minute=converted?goal!.minute:1+Math.floor(90*roll())
    const opponent=teamId===f.home?f.away:f.home
    const gk=active(f.players?.lineups[opponent],minute).find(a=>keeper(a,minute))
    const taker=converted?undefined:choose(active(f.players?.lineups[teamId],minute).filter(a=>!keeper(a,minute)),roll)
    if(converted)goal!.isPenalty=true
    kicks.push({teamId,minute,taker:converted?goal!.scorerName:taker?.name??'',
      takerId:converted?goal!.scorerId:taker?.playerId,keeper:gk?.name??'',keeperId:gk?.playerId,
      outcome:converted?'scored':roll()<.65?'saved':'missed'})
  }
  return kicks.sort((a,b)=>a.minute!-b.minute!)
}

// Read-only projection. Never attach the derived timeline to a validated save.
function reportData(f:Fixture,e:Scope,state:Context){
  const s=f.score,p=f.players
  if(f.compact||!s||!f.counts||f.historicalUnknown||!f.date||f.date<(state.options.historicalCutoff??state.start)||
    (f.source!=='simulated'&&f.source!=='edited'))return
  const identity=matchId(seasonId(e.competition,e.season),f.id)
  const key=identity+(f.regeneration?'/regeneration/'+f.regeneration:'')
  const {seed}=state
  const ids=[f.home,f.away]
  const home=fixtureRating(state,e.clubs[f.home],identity,f.date)
  const away=fixtureRating(state,e.clubs[f.away],identity,f.date)
  const {gap,base}=matchRates(f,home,away,seed,key,reportOptions(state,e.competition))
  const rates=f.kickoff?.rates??base
  const refined=state.options.scoringPolicy===experimentalScoringPolicy
  const total=refined?rates.map((r,i)=>r+(s.regulation?(f.kickoff?.extraRates?.[i]??r)*extraFactor(f):0)):rates
  const detail=f.detail??fixtureDetail(f,s,seed,key,gap,total[0],total[1],undefined,f.kickoff?.plans,refined)
  const duration=playedMinutes(f)
  const goals:GoalEvent[]=p?.goals?.map(g=>({...g}))??detail.goals.map(({minute,club})=>({
    minute,teamId:club,teamOnly:true,scorerName:''
  }))
  if(goals.length!==s.hg+s.ag||ids.some((id,i)=>goals.filter(g=>g.teamId===id).length!==(i?s.ag:s.hg)))return
  const cards=p?.cards??ids.flatMap(id=>teamCards(seed,key,id,duration)).sort((a,b)=>a.minute-b.minute)
  const penalties=regulationKicks(f,goals,randomFor(seed,key+'/report/penalties'))
  const roll=randomFor(seed,key+'/report/stats')
  const factor=s.regulation?1+extraFactor(f):1
  const shotRates=refined?total:base.map(r=>r*factor)
  const shots=shotStats(e.clubs[f.home],e.clubs[f.away],s.hg,s.ag,shotRates[0],shotRates[1],
    detail.possession,goals,penalties,roll)
  const yellows=ids.map(id=>cards.filter(c=>c.teamId===id&&(c.type==='YELLOW'||c.secondYellow)).length)
  const reds=ids.map(id=>cards.filter(c=>c.teamId===id&&c.type==='RED').length)
  const chanceXg=matchChanceXgPlans(`${seed}/${key}`,f.home,f.away,shotRates[0],shotRates[1],shots,goals,penalties)
  const stats:MatchStats={
    homePossession:detail.possession,awayPossession:100-detail.possession,
    homeXg:detail.xg[0],awayXg:detail.xg[1],
    homeChanceXg:chanceXg[0].total,awayChanceXg:chanceXg[1].total,
    homeShots:shots.homeShots,awayShots:shots.awayShots,
    homeShotsOnTarget:shots.homeShotsOnTarget,awayShotsOnTarget:shots.awayShotsOnTarget,
    homeCorners:shots.homeCorners,awayCorners:shots.awayCorners,
    homeYellows:yellows[0],awayYellows:yellows[1],homeReds:reds[0],awayReds:reds[1],
    lineups:p?.lineups,teamOnly:p?undefined:true,attendance:0
  }
  return {s,p,key,ids,duration,goals,cards,penalties,shots,stats,roll,chanceXg}
}

// The competition table needs the same numbers without allocating a live feed.
export function clubMatchStats(f:Fixture,e:Scope,state:Context){
  return reportData(f,e,state)?.stats
}

export function clubMatchReport(f:Fixture,e:Scope,state:Context):Match|undefined{
  const data=reportData(f,e,state)
  if(!data)return
  const {s,p,key,ids,duration,goals,cards,penalties,shots,stats,roll,chanceXg}=data
  const savedShots:NonNullable<MatchStats['savedShots']>=[]
  const incidents=p?.incidents?.map(e=>({...e}))??[]
  for(const [i,teamId] of ids.entries()){
    chanceEvents(shots,i,duration,roll,(minute,kind)=>{
        const a=choose(active(p?.lineups[teamId],minute).filter(a=>!keeper(a,minute)),roll)
        const event={minute,teamId,player:a?.name??'',playerId:a?.playerId}
        if(kind!=='saved')incidents.push({...event,kind})
        else {
          const gk=active(p?.lineups[ids[1-i]],minute).find(a=>keeper(a,minute))
          savedShots.push({...event,keeper:gk?.name,keeperId:gk?.playerId})
        }
      })
  }
  attachMatchChanceXg(f.home,f.away,chanceXg,goals,penalties,savedShots,incidents)
  stats.incidents=incidents
  stats.savedShots=savedShots
  stats.possessionSequence=possessionSequence(stats.homePossession,roll)
  const shootout=shootoutEvents(f,state.seed,key,duration)
  if(p&&state.options.realRosters){
    const sides=ids.map((id,i)=>{
      const appearances=p.lineups[id]??[]
      const roster=state.options.realRosters?.[id]??[]
      const squad=appearances.flatMap(a=>{const player=roster.find(r=>r.id===a.playerId&&r.name===a.name);return player?[player]:[]})
      return {id,squad,lineup:{appearances},minutes:duration,shotsFaced:i?stats.homeShotsOnTarget:stats.awayShotsOnTarget,conceded:i?s.hg:s.ag}
    })
    if(sides.every(side=>side.squad.length>0&&side.squad.length===side.lineup.appearances.length))
      stats.manOfTheMatch=matchAward(sides,goals,[...penalties??[],...shootout??[]])
  }
  return {id:f.id,fixtureDate:f.date,homeId:f.home,awayId:f.away,homeScore:s.hg,awayScore:s.ag,
    played:true,stage:f.tie?'PLAYOFF':'GROUP',groupName:f.stage,regulation:s.regulation,
    wentToExtraTime:duration>90,...(f.extraMinutes?{extraMinutes:f.extraMinutes}:{}),homePen:s.kicks?.[0],awayPen:s.kicks?.[1],tieWinnerId:f.winner,
    shootout,penalties,goals,cards,stats,sheets:p?.sheets,formations:p?.formations}
}
