import type {ReportProgress} from '../../club/timelineProgress'
import {congestionContribution} from '../matchDynamics'
import {Availability,openingGames} from './availability'
import {moraleAt,confidenceAfter,isRivalry,type Confidence} from './confidence'
import {ratingExpectation,ratingLookup,ratedClubs} from './seasonalElo'
import {strength,homeEdge,competitionRates,usesMatchDynamics,experimentalScoringPolicy,check,playMatch} from './match'
import {matchKey} from './calendar'
import type {Command,Inputs,State,Fixture,Edition} from './types'
import type {Coaching,ClubPlan} from './players'
import {applyLoad,dateDay,validPlan,workload,type Form} from '../management'

function validateTeam(team:ClubPlan){
  check(validPlan(team.plan)&&Array.isArray(team.roster)&&team.roster.every(p=>
    typeof p.id==='string'&&p.id.length&&typeof p.name==='string'&&p.name.length&&
    ['GK','DF','MF','FW'].includes(p.position)&&Number.isFinite(p.rating)&&p.rating>0&&p.rating<=100),'Invalid club squad')
}

export function configure(state:State,cmd:Extract<Command,{type:'manage'}>):State {
  check(state.editions.some(e=>Object.hasOwn(e.clubs,cmd.club)),'Unknown club')
  const old=state.options.coaching
  const teams={...old?.teams}
  if(cmd.selection){
    validateTeam(cmd.selection)
    if(state.options.realRosters!==undefined)check(JSON.stringify(cmd.selection.roster)===JSON.stringify(state.options.realRosters[cmd.club]),'Use the dated real roster for this club')
    const roster=teams[cmd.club]?.roster??cmd.selection.roster
    teams[cmd.club]=structuredClone({roster,plan:cmd.selection.plan})
  }else if(teams[cmd.club])teams[cmd.club]={...teams[cmd.club],inactive:true}
  return {...state,options:{...state.options,coaching:{enabled:cmd.enabled,teams,log:old?.log??{},...(old?.formationLog?{formationLog:old.formationLog}:{})}}}
}

type Args=Parameters<typeof playMatch>
type Entry={args:Args;settled?:Fixture;plans:Coaching['log'][string]}
type Replay={index:number;signature:string;homePrior?:string;awayPrior?:string}
export type ProjectionCache={fixtures:Map<string,Fixture>;inputs:Map<string,Replay>}
type Build=(input:Inputs,play:typeof playMatch)=>State

// Only recorded, countable fixtures played in this save serve suspensions.
// No-report results have an empty workload: existing one-match bans expire,
// but there are no invented appearances, card totals or changes to fitness.
function serviceable(f:Fixture,start:Inputs['start']){
  return f.counts&&f.date>=start&&f.source!=='historical'
}
function loadFixture(form:Form,key:string,day:number,id:string,f:Fixture,banService:boolean){
  if(f.players)applyLoad(form,workload(key,day,id,f.players,true))
  else if(banService)applyLoad(form,{key,day,players:[]})
}

// C3 builds competitions in dependency order rather than fixture-date order.
// Discover the affected fixtures, replay their player loads in play order,
// then feed their scores back through the unchanged competition builder.
// A changed draw may expose another round, so stop only at stable inputs.
export function managedProjection(input:Inputs,previous:State|undefined,build:Build,strictReplay=true,prediction?:ProjectionCache,report?:ReportProgress) {
  const modern=usesMatchDynamics(input.options.scoringPolicy)
  const coach:Coaching=input.options.coaching??{teams:{},log:{},enabled:false}
  check(typeof coach.enabled==='boolean'&&coach.log&&coach.teams&&!Array.isArray(coach.log)&&!Array.isArray(coach.teams),'Invalid management settings')
  const old=coach.log
  const banService=input.options.suspensionPolicy==='played-fixture-v1'
  const oldFormation=coach.formationLog??{}
  // Historic competition engine versions keep their pinned lineup policy.
  // Current C4.5.5 saves adopt automatic formations only for new reports.
  const modernFormation=(input.options.domesticVersion??0)>=7
  check(!Array.isArray(oldFormation)&&typeof oldFormation==='object'&&
    Object.entries(oldFormation).every(([key,value])=>Object.hasOwn(old,key)&&value===1),'Invalid formation replay log')
  const alreadyPlayed=new Set<string>()
  if(previous&&coach.enabled)for(const e of previous.editions)if(modern||input.settings[e.competition]==='detailed')for(const f of e.fixtures)
    if(f.score)alreadyPlayed.add(e.competition+'/'+e.season+'/'+f.id)
  for(const [id,team] of Object.entries(coach.teams)){
    validateTeam(team)
    if(input.options.realRosters!==undefined)check(JSON.stringify(team.roster)===JSON.stringify(input.options.realRosters[id]),'Invalid pinned real roster')
  }
  const opening=modern?openingGames(input.packs,input.start):undefined
  const recorded=new Map<string,number>()
  const windows=input.kickoffWindows??[]
  if(modern)windows.forEach((batch,i)=>{
    for(const key of batch.matches)recorded.set(key,i)
  })
  const cached=prediction?.fixtures??new Map<string,Fixture>()
  const canReuse=modern&&!input.options.coaching&&!windows.length
  let prior=prediction?.inputs??new Map<string,Replay>()
  const emptyPlans={}
  for(let pass=0;pass<128;pass++){
    const pending=new Map<string,Entry>()
    const next=build(input,(...args)=>{
      const [f,, ,key,,detailed]=args
      if((modern||banService)&&!serviceable(f,input.start))return playMatch(...args)
      let plans=old[key]
      if(!plans&&previous&&(modern||detailed)&&coach.enabled&&!alreadyPlayed.has(key)&&f.date>=input.start){
        plans={}
        for(const id of [f.home,f.away]){
          const team=coach.teams[id]
          if(team&&!team.inactive)plans[id]=team.plan
        }
      }
      if(modern)plans??=emptyPlans
      else if(!plans||!Object.keys(plans).some(id=>id===f.home||id===f.away))return playMatch(...args)
      pending.set(key,{args,plans})
      const hit=cached.get(key)
      // Teams can retain their fixture ID while moving to a different tie
      // slot after a table settles. The two legs must carry the same draw.
      if(hit&&hit.home===f.home&&hit.away===f.away&&hit.date===f.date&&
        hit.tie===f.tie&&hit.firstLeg===f.firstLeg)return hit
      // A provisional pairing only needs a score to expose the next round.
      // Every new pairing is resolved with its full squads in kickoff order.
      if(prediction&&!args[7]&&args[4]?.realRosters?.[f.home]?.length&&args[4].realRosters[f.away]?.length)
        return playMatch(f,args[1],args[2],key,args[4],false,args[6],undefined,
          {teams:{},forms:{},day:dateDay(f.date),teamOnly:true})
      // A fixed return score may require a different first leg.
      return playMatch(f,args[1],args[2],key,args[4],detailed,args[6],args[7])
    })
    // The dependency builder visits competitions separately. The replay
    // ledger must interleave them by kickoff date even after an edit.
    // Sort the entries, avoiding a Map lookup for each sort comparison.
    const order=(a:Entry,b:Entry)=>{
      const x=a.args[0].date,y=b.args[0].date
      return x<y?-1:x>y?1:a.args[3]<b.args[3]?-1:a.args[3]>b.args[3]?1:0
    }
    const ordered=modern?[...pending.values()].sort(order):
      [...Object.keys(old).filter(k=>pending.has(k)).map(k=>pending.get(k)!),
        ...[...pending.values()].filter(entry=>!old[entry.args[3]]).sort(order)]
    const keys=ordered.map(entry=>entry.args[3])
    // A changed cup draw does not invalidate unrelated leagues. Reuse a
    // result only when both clubs have identical histories up to kickoff.
    // Once either history changes, propagate that change to every opponent.
    const replay=new Map<string,Replay>()
    const last=new Map<string,string>()
    const changed=new Set<string>()
    let stable=keys.length===prior.size
    for(const [i,{args}] of ordered.entries()){
      const [f,clubs,,key,,detailed,first,fixed]=args
      const signature=JSON.stringify([f,first?.score,fixed,detailed,strength(clubs[f.home]),strength(clubs[f.away])])
      const before=prior.get(key)
      const homePrior=last.get(f.home),awayPrior=last.get(f.away)
      const same=before?.signature===signature
      if(!same||before.index!==i)stable=false
      if(canReuse&&same&&before.homePrior===homePrior&&before.awayPrior===awayPrior&&
        !changed.has(f.home)&&!changed.has(f.away)){
        ordered[i].settled=cached.get(key)
      }else{
        changed.add(f.home)
        changed.add(f.away)
      }
      replay.set(key,{index:i,signature,homePrior,awayPrior})
      last.set(f.home,key)
      last.set(f.away,key)
    }
    if(stable&&(!prediction||pass>0||!cached.size)){
      if(modern){
        const kept=new Set(next.played)
        const groups=windows.map(w=>({date:w.date,matches:w.matches.filter(key=>kept.has(key))}))
          .filter(w=>w.matches.length)
        const added=next.played.filter(key=>!recorded.has(key))
        if(added.length)groups.push({date:input.date,matches:added})
        if(groups.length)next.kickoffWindows=groups
        else delete next.kickoffWindows
      }
      if(!input.options.coaching)return next
      const log=Object.fromEntries(keys.flatMap(k=>{
        const plans=pending.get(k)!.plans
        return modern&&!Object.keys(plans).length?[]:[[k,plans] as const]
      }))
      if(!previous&&strictReplay)check(Object.keys(log).length===Object.keys(old).length,'Invalid squad replay key')
      const formationLog:NonNullable<Coaching['formationLog']>=Object.fromEntries(Object.keys(log)
        .filter(key=>oldFormation[key]===1||modernFormation&&!Object.hasOwn(old,key)).map(key=>[key,1]))
      // Do not add a field to pre-upgrade snapshots on validation alone.
      const {formationLog:_,...rest}=coach
      return {...next,options:{...input.options,coaching:{...rest,log,...Object.keys(formationLog).length?{formationLog}:{}}}}
    }
    if(prediction)prediction.inputs=replay
    prior=replay
    // Rebuild prior loads only for clubs with an unresolved kickoff.
    // The full settled fixture still goes back to the competition builder.
    cached.clear()
    const affected=canReuse&&changed.size<last.size?keys.filter(key=>{
      const entry=pending.get(key)!
      const f=entry.args[0]
      if(!entry.settled||changed.has(f.home)||changed.has(f.away))return true
      cached.set(key,entry.settled)
      return false
    }):keys
    resolveGames(input,pending,affected,cached,coach,opening,recorded,report)
  }
  throw new Error('Club player replay did not converge')
}

function byDate(pending:Map<string,Entry>){
  return (a:string,b:string)=>{
      const x=pending.get(a)!.args[0].date,y=pending.get(b)!.args[0].date
      return x<y?-1:x>y?1:a<b?-1:a>b?1:0
    }
}

// An independent, non-final league batch cannot change any prior kickoff.
// Include each participating club's earlier games across competitions, using
// the same date order, ratings, morale and suspension rules as a full replay.
export function playLeagueFixtures(state:State,edition:Edition,fixtures:Fixture[]){
  const pending=new Map<string,Entry>()
  const clubs=new Set(fixtures.flatMap(f=>[f.home,f.away]))
  const history=state.ratingHistory!
  const lookup=ratingLookup(history)
  const rates=competitionRates(state.options,state.packs)
  function add(e:Edition,f:Fixture){
    const key=matchKey(e,f.id)
    const pair=ratedClubs(f,e.clubs,state.ratingAsOf?.[key]??f.date,history[0].date,lookup)
    pending.set(key,{plans:{},settled:f.score?f:undefined,
      args:[f,pair,state.seed,key,rates?.get(e.competition)??state.options,state.settings[e.competition]==='detailed']})
  }
  for(const e of state.editions){
    if(!Object.keys(e.clubs).some(id=>clubs.has(id)))continue
    for(const f of e.fixtures)if(f.score&&serviceable(f,state.start)&&(clubs.has(f.home)||clubs.has(f.away)))add(e,f)
  }
  for(const f of fixtures)add(edition,f)
  const results=new Map<string,Fixture>()
  resolveGames(state,pending,[...pending.keys()].sort(byDate(pending)),results,
    {teams:{},log:{},enabled:false},openingGames(state.packs,state.start))
  return results
}

function resolveGames(input:Inputs,pending:Map<string,Entry>,keys:string[],cached:Map<string,Fixture>,
  coach:Coaching,opening:ReturnType<typeof openingGames>|undefined,recorded?:Map<string,number>,report?:ReportProgress){
    const modern=usesMatchDynamics(input.options.scoringPolicy)
    const refined=input.options.scoringPolicy===experimentalScoringPolicy
    const recent=new Map<string,{day:number;duration:number}[]>()
    const banService=input.options.suspensionPolicy==='played-fixture-v1'
    const oldFormation=coach.formationLog??{}
    const modernFormation=(input.options.domesticVersion??0)>=7
    const old=coach.log
    const windows=recorded?input.kickoffWindows??[]:[]
    const availability=new Map<string,Availability>()
    const confidence=new Map<string,Confidence>()
    // Explicitly played future fixtures have a smaller set of prior results
    // than a later calendar advance. Rebuild their kickoff context from IDs,
    // never from trusted scores or copied condition snapshots.
    type Event={key:string;day:number;fixture:Fixture;expected:number;goals:number;kicks:number;derby:boolean}
    const events=new Map<string,Event[]>()
    function atKickoff(id:string,key:string,day:number){
      const batch=recorded?.get(key)
      if(batch===undefined)
        return {book:availability.get(id),morale:moraleAt(confidence.get(id),day),fatigue:refined?Math.min(.045,(recent.get(id)??[]).reduce((n,x)=>n+congestionContribution(x.day,day,x.duration),0)):0}
      const asOf=windows[batch].date
      let prior:Confidence|undefined, fatigue=0
      const book=availability.has(id)?new Availability(opening):undefined
      for(const event of events.get(id)??[]){
        if(event.fixture.date>=asOf&&(recorded?.get(event.key)??Infinity)>batch)continue
        prior=confidenceAfter(moraleAt(prior,event.day),event.day,event.expected,event.goals,event.kicks,event.derby,refined&&event.fixture.deciding&&event.fixture.winner===id)
        book?.record(event.key,event.day,id,event.fixture)
        if(refined)fatigue+=congestionContribution(event.day,day,event.fixture.score?.regulation?120:90)
      }
      return {book,morale:moraleAt(prior,day),fatigue:Math.min(.045,fatigue)}
    }
    const forms:Record<string,Form>=Object.create(null)
    const days:Record<string,number>=Object.create(null)
    const progress=(completed:number)=>report?.({label:'Replaying club fixtures',completed,total:keys.length,unit:'fixtures'})
    for(const [index,key] of keys.entries()){
      if(report&&index%32===0)progress(index)
      const {args,plans,settled}=pending.get(key)!
      const [f,clubs,seed,,options={},detailed,first,fixed]=args
      const teams:Record<string,ClubPlan>={}
      for(const id of [f.home,f.away])if(plans[id]){
        check(coach.teams[id]&&validPlan(plans[id]),'Invalid recorded team plan')
        teams[id]={plan:plans[id],roster:coach.teams[id].roster}
      }
      const day=dateDay(f.date)
      const ids=[f.home,f.away]
      const [competition,season]=key.split('/',2)
      const morale:[number,number]=[0,0], fatigue:[number,number]=[0,0]
      if(modern)for(const [side,id] of ids.entries()){
        const context=atKickoff(id,key,day)
        morale[side]=context.morale
        fatigue[side]=context.fatigue
        if(context.book)forms[id]=context.book.prepare(competition,season)
      }
      // A team without squad data still uses its tactical sheet at team level.
      const named=options.realRosters!==undefined||Object.values(teams).some(t=>t.roster.length>0)
      const result=settled??playMatch(f,clubs,seed,key,options,detailed,first,fixed,{teams,forms,day,days,
        ...modern?{morale,...(refined?{fatigue}:{}),teamOnly:!named||input.options.teamLevelResults?.[key]===1}:{},
        legacyFormation:!modern&&oldFormation[key]!==1&&(!modernFormation||Object.hasOwn(old,key))})
      cached.set(key,result)
      if(modern&&result.score){
        const expected=ratingExpectation(strength(clubs[f.home]),strength(clubs[f.away]),f.neutral?0:homeEdge(options))
        const score=result.score
        const kicks=score.kicks?score.kicks[0]-score.kicks[1]:0
        const derby=isRivalry(f.home,f.away)
        for(const [side,id] of ids.entries()){
          const sign=side===0?1:-1
          const prediction=side===0?expected:1-expected
          const goals=sign*(score.hg-score.ag)
          if(refined){
            const list=(recent.get(id)??[]).filter(r=>day-r.day<6)
            list.push({day,duration:score.regulation?120:90})
            recent.set(id,list)
          }
          confidence.set(id,confidenceAfter(moraleAt(confidence.get(id),day),day,prediction,goals,sign*kicks,derby,refined&&result.deciding&&result.winner===id))
          if(windows.length){
            const list=events.get(id)??[]
            list.push({key,day,fixture:result,expected:prediction,goals,kicks:sign*kicks,derby})
            events.set(id,list)
          }
          if(result.players||options.realRosters?.[id]?.length||coach.teams[id]||availability.has(id)){
            let book=availability.get(id)
            if(!book){book=new Availability(opening);availability.set(id,book)}
            book.record(key,day,id,result)
          }
        }
        continue
      }
      for(const id of [f.home,f.away]){
        days[id]=Math.max(day,days[id]??0)
        if(result.players||banService&&result.score)loadFixture(forms[id]??=Object.create(null),key,days[id],id,result,banService)
      }
    }
    if(keys.length)progress(keys.length)
}

export function clubHistory(state:State,id:string){
  const form:Form=Object.create(null)
  const fixtures=new Map<string,Fixture>()
  const modern=usesMatchDynamics(state.options.scoringPolicy)
  const banService=modern||state.options.suspensionPolicy==='played-fixture-v1'
  for(const e of state.editions)for(const f of e.fixtures)
    if((f.players||banService&&f.score&&serviceable(f,state.start))&&(f.home===id||f.away===id))fixtures.set(e.competition+'/'+e.season+'/'+f.id,f)
  const reports:NonNullable<Fixture["players"]>[]=[]
  if(modern){
    const book=new Availability(openingGames(state.packs,state.start))
    const ordered=[...fixtures].filter(([,f])=>f.score&&serviceable(f,state.start))
      .sort(([a,x],[b,y])=>x.date<y.date?-1:x.date>y.date?1:a<b?-1:1)
    for(const [key,f] of ordered){
      book.record(key,dateDay(f.date),id,f)
      if(f.players)reports.push(f.players)
    }
    const next=state.editions.flatMap(e=>e.fixtures.filter(f=>!f.score&&f.counts&&!f.historicalUnknown&&
      (f.home===id||f.away===id)).map(f=>({date:f.date,competition:e.competition,season:e.season,stage:f.stage})))
      .sort((a,b)=>a.date.localeCompare(b.date)||a.competition.localeCompare(b.competition))[0]
    return {reports,form:book.prepare(next?.competition??'',next?.season),day:dateDay(next&&next.date>state.date?next.date:state.date),
      suspensions:book.pending(),nextCompetition:next?.competition,
      warnings:next?book.warnings(next.competition,next.season,next.stage):[]}
  }
  let day=0
  for(const key of Object.keys(state.options.coaching?.log??{})){
    const f=fixtures.get(key)
    if(f&&(banService?f.score&&serviceable(f,state.start):f.players)){
      day=Math.max(day,dateDay(f.date))
      loadFixture(form,key,day,id,f,banService)
      if(f.players)reports.push(f.players)
    }
  }
  if(state.options.realRosters!==undefined){
    const all=[...fixtures.values()].filter(f=>f.players).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))
    return {reports:all.map(f=>f.players!),form,day:Math.max(day,dateDay(state.date))}
  }
  return {reports,form,day:Math.max(day,dateDay(state.date))}
}
