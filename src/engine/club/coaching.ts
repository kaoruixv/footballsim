import {survivalLedger} from './survival'
import {calendarOrigin} from './calendarOrigin'
import {activateResults,compareResults,isRealised} from '../temporal'
import {compactFixture,shouldCompact} from './lightweight'
import type {ReportProgress} from '../../club/timelineProgress'
import {congestionContribution} from '../matchDynamics'
import {Availability,openingGames} from './availability'
import {moraleAt,confidenceAfter,rivalryWeight,type Confidence} from './confidence'
import {fixtureRating,ratingExpectation,ratingLookup,ratedClubs} from './seasonalElo'
import {playedMinutes,strength,homeEdge,competitionRates,usesMatchDynamics,experimentalScoringPolicy,check,playMatch,applyEditedLeagueScore} from './match'
import {beginReplayPass,recordProgressEvent,recordReusedFixture} from './replayTelemetry'
import {matchKey} from './calendar'
import type {Command,Inputs,State,Fixture,Edition,Score} from './types'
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
  return {...state,options:{...state.options,coaching:{...old,enabled:cmd.enabled,teams,log:old?.log??{}}}}
}

type Args=Parameters<typeof playMatch>
type Entry={args:Args;settled?:Fixture;plans:Coaching['log'][string]}
type Build=(input:Inputs,play:typeof playMatch)=>State

// Only recorded, countable fixtures played in this save serve suspensions.
// No-report results have an empty workload: existing one-match bans expire,
// but there are no invented appearances, card totals or changes to fitness.
function serviceable(f:Fixture,start:string){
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
export function managedProjection(input:Inputs,previous:State|undefined,build:Build,strictReplay=true,prediction?:Map<string,Fixture>,report?:ReportProgress) {
  const modern=usesMatchDynamics(input.options.scoringPolicy)
  const coach:Coaching=input.options.coaching??{teams:{},log:{},enabled:false}
  check(typeof coach.enabled==='boolean'&&coach.log&&coach.teams&&!Array.isArray(coach.log)&&!Array.isArray(coach.teams),'Invalid management settings')
  const old=coach.log
  const boundary=coach.chronologicalFrom
  check(boundary===undefined||!modern&&Number.isInteger(boundary)&&boundary>=0&&boundary<=Object.keys(old).length,'Invalid squad replay boundary')
  const legacyKeys=modern?undefined:new Set(Object.keys(old).slice(0,boundary))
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
  const origin=calendarOrigin(input.start,input.options)
  const opening=modern?openingGames(input.packs,origin):undefined
  const recorded=new Map<string,number>()
  const windows=input.kickoffWindows??[]
  if(modern)windows.forEach((batch,i)=>{
    for(const key of batch.matches)recorded.set(key,i)
  })
  const cached=prediction??new Map<string,Fixture>()
  const canReuse=modern&&!input.options.coaching&&!windows.length
  type Replay={index:number;signature:string;homePrior?:string;awayPrior?:string;leaguePrior?:string}
  let prior=new Map<string,Replay>()
  // The previous committed world is also a valid prediction for same-date
  // corrections. Compare *inputs* (not just cached scores) and propagate
  // changed participant histories through later opponents. A cold validation
  // always starts without this optimization.
  const signatureFor=(f:Fixture,first:Score|undefined,fixed:Score|undefined,detailed:boolean,clubs:Edition['clubs'])=>{
    const {score:_score,winner:_winner,kickoff:_kickoff,players:_players,detail:_detail,compact:_compact,source:_source,...pairing}=f
    return JSON.stringify([pairing,first,fixed,detailed,strength(clubs[f.home]),strength(clubs[f.away])])
  }
  const committed=new Map<string,Fixture>()
  if(modern&&!input.options.coaching&&previous&&prediction&&previous.date===input.date&&previous.options===input.options&&
    (input.edits!==previous.edits||input.regenerations!==previous.regenerations)&&
    previous.kickoffWindows===input.kickoffWindows&&previous.played===input.played&&previous.ratingAsOf===input.ratingAsOf&&
    previous.packs===input.packs&&Object.keys(previous.settings).length===Object.keys(input.settings).length&&
    Object.keys(input.settings).every(k=>input.settings[k]===previous.settings[k])){
    const history=previous.ratingHistory
    const lookup=history?.length?ratingLookup(history):undefined
    const oldEntries:{f:Fixture;key:string;signature:string}[]=[]
    for(const e of previous.editions){
      const byId=new Map(e.fixtures.map(f=>[f.id,f]))
      for(const f of e.fixtures){
        if(!f.score||!serviceable(f,origin))continue
        const key=matchKey(e,f.id)
        const clubs=lookup?ratedClubs(f,e.clubs,previous.ratingAsOf?.[key]??f.date,history![0].date,lookup):e.clubs
        const detailed=previous.settings[e.competition]==='detailed'&&(previous.options.realRosters===undefined||f.date>=origin)
        oldEntries.push({f,key,signature:signatureFor(f,f.firstLeg?byId.get(f.firstLeg)?.score:undefined,previous.edits[key],detailed,clubs)})
        committed.set(key,f)
      }
    }
    const last=new Map<string,string>(),leagueLast=new Map<string,string>()
    oldEntries.sort((a,b)=>compareResults(a.f.date,a.key,b.f.date,b.key))
    for(const [index,{f,key,signature}] of oldEntries.entries()){
      const league=input.options.survivalPolicy&&f.stage==='league'?key.split('/',2).join('/'):undefined
      prior.set(key,{index,signature,homePrior:last.get(f.home),awayPrior:last.get(f.away),leaguePrior:league?leagueLast.get(league):undefined})
      if(league)leagueLast.set(league,key)
      last.set(f.home,key);last.set(f.away,key)
    }
  }
  const emptyPlans={}
  for(let pass=0;pass<128;pass++){
    const pending=new Map<string,Entry>()
    const next=build(input,(...args)=>{
      const [f,, ,key,,detailed]=args
      if((modern||banService)&&!serviceable(f,origin))return playMatch(...args)
      let plans=old[key]
      if(!plans&&previous&&(modern||detailed)&&coach.enabled&&!alreadyPlayed.has(key)&&f.date>=origin){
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
      // Only provisional. A fixed return score may require a different first leg.
      const compact=modern&&shouldCompact(input,key,f)
      const result=playMatch(f,args[1],args[2],key,args[4],compact?false:detailed,args[6],args[7],undefined,compact)
      return compact?compactFixture(result,key):result
    })
    // The dependency builder visits competitions separately. The replay
    // ledger must interleave them by kickoff date even after an edit.
    // Sort the entries, avoiding a Map lookup for each sort comparison.
    const order=(a:Entry,b:Entry)=>{
      const x=a.args[0].date,y=b.args[0].date
      return compareResults(x,a.args[3],y,b.args[3])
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
    const leagueLast=new Map<string,string>(),changedLeagues=new Set<string>()
    let stable=keys.length===prior.size
    for(const [i,{args}] of ordered.entries()){
      const [f,clubs,,key,,detailed,first,fixed]=args
      const signature=JSON.stringify([f,first?.score,fixed,detailed,strength(clubs[f.home]),strength(clubs[f.away])])
      const before=prior.get(key)
      const homePrior=last.get(f.home),awayPrior=last.get(f.away)
      const league=input.options.survivalPolicy&&f.stage==='league'?key.split('/',2).join('/'):undefined
      const leaguePrior=league?leagueLast.get(league):undefined
      const same=before?.signature===(pass===0&&committed.size?signatureFor(f,first?.score,fixed,!!detailed,clubs):signature)
      if(!same||before.index!==i)stable=false
      if((canReuse||pass===0&&committed.size>0)&&cached.has(key)&&same&&before.homePrior===homePrior&&before.awayPrior===awayPrior&&
        !changed.has(f.home)&&!changed.has(f.away)&&(!league||!changedLeagues.has(league)&&before.leaguePrior===leaguePrior)&&
        (pass>0||cached.get(key)===committed.get(key))){
        ordered[i].settled=cached.get(key)
      }else{
        if(league)changedLeagues.add(league)
        changed.add(f.home)
        changed.add(f.away)
      }
      replay.set(key,{index:i,signature,homePrior,awayPrior,leaguePrior})
      if(league)leagueLast.set(league,key)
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
      const {formationLog:_,chronologicalFrom:__,...rest}=coach
      const chronologicalFrom=legacyKeys?keys.filter(key=>legacyKeys.has(key)).length:keys.length
      return {...next,options:{...input.options,coaching:{...rest,log,...Object.keys(formationLog).length?{formationLog}:{},
        ...chronologicalFrom<keys.length?{chronologicalFrom}:{}}}}
    }
    prior=replay
    // Rebuild availability, suspensions and morale even for reused reports.
    cached.clear()
    resolveGames(input,pending,keys,cached,coach,opening,recorded,report,legacyKeys,next.editions)
  }
  throw new Error('Club player replay did not converge')
}

function byDate(pending:Map<string,Entry>){
  return (a:string,b:string)=>{
      const x=pending.get(a)!.args[0].date,y=pending.get(b)!.args[0].date
      return compareResults(x,a,y,b)
    }
}

// A matchday shares the opening ledger and ratings across divisions.
// Keep player condition and the pending fixture set local to each batch.
export function leagueContext(state:State){
  const origin=calendarOrigin(state.start,state.options)
  return {origin,lookup:ratingLookup(state.ratingHistory),rates:competitionRates(state.options,state.packs),
    opening:openingGames(state.packs,origin)}
}

// Include each participating club's earlier games across competitions, using
// the same date order, ratings, morale and suspension rules as a full replay.
export function playLeagueFixtures(state:State,edition:Edition,fixtures:Fixture[],context=leagueContext(state)){
  const {origin,lookup,rates,opening}=context
  const pending=new Map<string,Entry>()
  const clubs=new Set(fixtures.flatMap(f=>[f.home,f.away]))
  const history=state.ratingHistory!
  function add(e:Edition,f:Fixture){
    const key=matchKey(e,f.id)
    const pair=ratedClubs(f,e.clubs,state.ratingAsOf?.[key]??f.date,history[0].date,lookup)
    pending.set(key,{plans:{},settled:f.score?f:undefined,
      args:[f,pair,state.seed,key,rates?.get(e.competition)??state.options,state.settings[e.competition]==='detailed']})
  }
  for(const e of state.editions){
    if(!Object.keys(e.clubs).some(id=>clubs.has(id)))continue
    for(const f of e.fixtures)if(f.score&&serviceable(f,origin)&&(clubs.has(f.home)||clubs.has(f.away)))add(e,f)
  }
  for(const f of fixtures)add(edition,f)
  const results=new Map<string,Fixture>()
  resolveGames(state,pending,[...pending.keys()].sort(byDate(pending)),results,
    {teams:{},log:{},enabled:false},opening,undefined,undefined,undefined,state.editions)
  return results
}

// Apply a score edit to a single completed regular-season league fixture
// without invoking playMatch or touching any other fixture in the world.
export function editLeagueFixture(state:State,edition:Edition,fixture:Fixture,score:Score):Fixture {
  const origin=calendarOrigin(state.start,state.options)
  const modern=usesMatchDynamics(state.options.scoringPolicy)
  const refined=state.options.scoringPolicy===experimentalScoringPolicy
  const key=matchKey(edition,fixture.id)
  const rates=competitionRates(state.options,state.packs)
  const opts=rates?.get(edition.competition)??state.options
  const detailed=state.settings[edition.competition]==='detailed'&&(state.options.realRosters===undefined||fixture.date>=origin)
  const compact=modern&&shouldCompact(state,key,fixture)
  if(!detailed&&!fixture.players&&!fixture.compact&&!compact&&(!modern||fixture.kickoff)&&fixture.source!=='historical'){
    return applyEditedLeagueScore(fixture,edition.clubs,state.seed,key,opts,false,score,undefined,false)
  }
  const history=state.ratingHistory
  const lookup=history?.length?ratingLookup(history):undefined
  const pair=lookup?ratedClubs(fixture,edition.clubs,state.ratingAsOf?.[key]??fixture.date,history![0].date,lookup):edition.clubs
  if((modern||state.options.suspensionPolicy==='played-fixture-v1')&&!serviceable(fixture,origin)){
    const updated=applyEditedLeagueScore(fixture,pair,state.seed,key,opts,compact?false:detailed,score,undefined,compact)
    return compact?compactFixture(updated,key):updated
  }
  const opening=modern?openingGames(state.packs,origin):undefined
  const clubs=new Set([fixture.home,fixture.away])
  const priorFixtures:{key:string;day:number;fixture:Fixture;clubs:Edition['clubs']}[]=[]
  for(const e of state.editions){
    if(!Object.keys(e.clubs).some(id=>clubs.has(id)))continue
    for(const g of e.fixtures){
      if(!g.score||!serviceable(g,origin))continue
      if(g.home!==fixture.home&&g.away!==fixture.home&&g.home!==fixture.away&&g.away!==fixture.away)continue
      const gKey=matchKey(e,g.id)
      if(compareResults(g.date,gKey,fixture.date,key)>=0)continue
      const gClubs=lookup?ratedClubs(g,e.clubs,state.ratingAsOf?.[gKey]??g.date,history![0].date,lookup):e.clubs
      priorFixtures.push({key:gKey,day:dateDay(g.date),fixture:g,clubs:gClubs})
    }
  }
  priorFixtures.sort((a,b)=>compareResults(a.fixture.date,a.key,b.fixture.date,b.key))
  const windows=state.kickoffWindows??[]
  const recorded=new Map<string,number>()
  if(modern)windows.forEach((batch,i)=>{for(const k of batch.matches)recorded.set(k,i)})
  const targetBatch=recorded.get(key)
  const targetAsOf=targetBatch!==undefined?windows[targetBatch].date:undefined
  const availability=new Map<string,Availability>()
  const confidence=new Map<string,Confidence>()
  const recent=new Map<string,{day:number;duration:number}[]>()
  const forms:Record<string,Form>=Object.create(null)
  const days:Record<string,number>=Object.create(null)
  const banService=state.options.suspensionPolicy==='played-fixture-v1'
  for(const {key:gKey,day:gDay,fixture:g,clubs:gClubs} of priorFixtures){
    if(targetAsOf!==undefined&&g.date>=targetAsOf&&(recorded.get(gKey)??Infinity)>targetBatch!)continue
    if(modern){
      const expected=ratingExpectation(strength(gClubs[g.home]),strength(gClubs[g.away]),g.neutral?0:homeEdge(opts))
      const derby=rivalryWeight(g.home,g.away,state.options.rivalryPolicy)
      for(const [side,id] of [g.home,g.away].entries()){
        if(!clubs.has(id))continue
        const prediction=side===0?expected:1-expected
        if(refined){
          const list=(recent.get(id)??[]).filter(r=>gDay-r.day<6)
          list.push({day:gDay,duration:playedMinutes(g)})
          recent.set(id,list)
        }
        confidence.set(id,afterResult(confidence.get(id),gDay,id,g,prediction,derby,refined))
        if(g.players||g.compact?.load||opts.realRosters?.[id]?.length||availability.has(id)){
          let book=availability.get(id)
          if(!book){book=new Availability(opening);availability.set(id,book)}
          book.record(gKey,gDay,id,g)
        }
      }
    }else{
      for(const id of [g.home,g.away])if(clubs.has(id)){
        days[id]=Math.max(gDay,days[id]??0)
        if(g.players||banService&&g.score)loadFixture(forms[id]??=Object.create(null),gKey,days[id],id,g,banService)
      }
    }
  }
  const matchDay=dateDay(fixture.date)
  const morale:[number,number]=[0,0],fatigue:[number,number]=[0,0]
  if(modern)for(const [side,id] of [fixture.home,fixture.away].entries()){
    morale[side]=moraleAt(confidence.get(id),matchDay)
    fatigue[side]=refined?Math.min(.045,(recent.get(id)??[]).reduce((n,r)=>n+congestionContribution(r.day,matchDay,r.duration),0)):0
    const book=availability.get(id)
    if(book)forms[id]=book.prepare(edition.competition,edition.season)
  }
  const named=opts.realRosters!==undefined
  const preparation={
    teams:{},
    forms,
    day:matchDay,
    days,
    ...modern?{morale,...(refined?{fatigue}:{}),teamOnly:!named||state.options.teamLevelResults?.[key]===1}:{}
  }
  const updated=applyEditedLeagueScore(fixture,pair,state.seed,key,opts,compact?false:detailed,score,preparation,compact)
  return compact?compactFixture(updated,key):updated
}

// The live reader and kickoff replay use the same event, even when a
// lightweight fixture carries no visible report or kickoff snapshot.
function afterResult(last:Confidence|undefined,day:number,id:string,f:Fixture,expected:number,derby:number,refined:boolean){
  const {hg,ag,kicks}=f.score!
  const sign=f.home===id?1:-1
  return confidenceAfter(moraleAt(last,day),day,expected,sign*(hg-ag),kicks?sign*(kicks[0]-kicks[1]):0,
    derby,refined&&f.deciding&&f.winner===id)
}

function resolveGames(input:Inputs,pending:Map<string,Entry>,keys:string[],cached:Map<string,Fixture>,
  coach:Coaching,opening:ReturnType<typeof openingGames>|undefined,recorded?:Map<string,number>,report?:ReportProgress,legacyKeys?:Set<string>,editions?:Edition[]){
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
    type Event={key:string;day:number;fixture:Fixture;expected:number;derby:number}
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
        prior=afterResult(prior,event.day,id,event.fixture,event.expected,event.derby,refined)
        book?.record(event.key,event.day,id,event.fixture)
        if(refined)fatigue+=congestionContribution(event.day,day,playedMinutes(event.fixture))
      }
      return {book,morale:moraleAt(prior,day),fatigue:Math.min(.045,fatigue)}
    }
    const survival=input.options.survivalPolicy&&editions?survivalLedger(input,editions,(key,f)=>pending.has(key)?cached.get(key)?.score:f.score,recorded):undefined
    const forms:Record<string,Form>=Object.create(null)
    const days:Record<string,number>=Object.create(null)
    const latest=new Map<string,number>()
    const disordered=new Set<string>()
    const toReplay=keys.reduce((n,k)=>n+(pending.get(k)!.settled?0:1),0)
    const endResolvePass=beginReplayPass('resolveGames',0,toReplay)
    let replayed=0
    const progress=(completed:number)=>{
      if(!report||toReplay===0)return
      recordProgressEvent()
      report({label:'Replaying club fixtures',completed,total:toReplay,unit:'fixtures'})
    }
    try{
    for(const [index,key] of keys.entries()){
      const entry=pending.get(key)!
      if(report&&toReplay>0&&!entry.settled&&replayed%32===0)progress(replayed)
      const {args,plans,settled}=entry
      if(settled)recordReusedFixture()
      else replayed++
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
      // Legacy plans retain click order to reproduce each explicitly played
      // fixture. When a later one came first, rebuild only this team's known
      // prior loads at kickoff. Never retroactively alter old saved reports.
      if(!modern)for(const id of ids){
        const high=latest.get(id)??-Infinity
        if(day<=high)disordered.add(id)
        latest.set(id,Math.max(high,day))
        if(legacyKeys?.has(key)||!disordered.has(id))continue
        const prior:Form=Object.create(null)
        activateResults(cached,f.date,([,g])=>g.date,([k])=>k,([k,g])=>{
          if(g.home===id||g.away===id)loadFixture(prior,k,dateDay(g.date),id,g,banService)
        })
        forms[id]=prior
        days[id]=day
        if(day>high)disordered.delete(id)
      }
      // A team without squad data still uses its tactical sheet at team level.
      const named=options.realRosters!==undefined||Object.values(teams).some(t=>t.roster.length>0)
      const compact=modern&&shouldCompact(input,key,f)
      const played=settled??playMatch(f,clubs,seed,key,options,compact?false:detailed,first,fixed,{teams,forms,day,days,
        ...modern?{morale,survival:survival?.(f,key),...(refined?{fatigue}:{}),teamOnly:!named||input.options.teamLevelResults?.[key]===1}:{},
        legacyFormation:!modern&&oldFormation[key]!==1&&(!modernFormation||Object.hasOwn(old,key))},compact)
      const result=compact?compactFixture(played,key):played
      cached.set(key,result)
      if(modern&&result.score){
        const expected=ratingExpectation(strength(clubs[f.home]),strength(clubs[f.away]),f.neutral?0:homeEdge(options))
        const score=result.score
        const derby=rivalryWeight(f.home,f.away,input.options.rivalryPolicy)
        for(const [side,id] of ids.entries()){
          const prediction=side===0?expected:1-expected
          if(refined){
            const list=(recent.get(id)??[]).filter(r=>day-r.day<6)
            list.push({day,duration:playedMinutes(result)})
            recent.set(id,list)
          }
          confidence.set(id,afterResult(confidence.get(id),day,id,result,prediction,derby,refined))
          if(windows.length){
            const list=events.get(id)??[]
            list.push({key,day,fixture:result,expected:prediction,derby})
            events.set(id,list)
          }
          if(result.players||result.compact?.load||options.realRosters?.[id]?.length||coach.teams[id]||availability.has(id)){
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
    if(toReplay>0)progress(toReplay)
    }finally{endResolvePass?.()}
}

// Projected fixtures remain editable and can seed later rounds. Reconstruct the
// live squad independently, so reloading or correcting a score replaces its
// effects and a future report cannot serve a ban or advance the recovery clock.
export function clubHistory(state:State,id:string){
  const origin=calendarOrigin(state.start,state.options)
  const modern=usesMatchDynamics(state.options.scoringPolicy)
  const book=modern?new Availability(openingGames(state.packs,origin)):undefined
  const banService=state.options.suspensionPolicy==='played-fixture-v1'
  const form:Form=Object.create(null)
  const reports:NonNullable<Fixture["players"]>[]=[]
  let confidence:Confidence|undefined
  const fixtures:{key:string;fixture:Fixture;clubs:Edition['clubs']}[]=[]
  let next: {date:string;competition:string;season:string;stage:string}|undefined
  for(const e of state.editions)for(const f of e.fixtures){
    if((f.home!==id&&f.away!==id)||!f.counts||f.historicalUnknown)continue
    if(!isRealised(f.date,state.date)){
      if(!next||f.date<next.date||f.date===next.date&&e.competition<next.competition)
        next={date:f.date,competition:e.competition,season:e.season,stage:f.stage}
    }else if(f.score&&serviceable(f,origin)){
      fixtures.push({key:matchKey(e,f.id),fixture:f,clubs:e.clubs})
    }
  }
  activateResults(fixtures,state.date,r=>r.fixture.date,r=>r.key,({key,fixture:f,clubs})=>{
    if(book){
      const day=dateDay(f.date)
      book.record(key,day,id,f)
      const home=fixtureRating(state,clubs[f.home],key,f.date)
      const away=fixtureRating(state,clubs[f.away],key,f.date)
      const expected=ratingExpectation(home,away,f.neutral?0:homeEdge(state.options))
      confidence=afterResult(confidence,day,id,f,id===f.home?expected:1-expected,rivalryWeight(f.home,f.away,state.options.rivalryPolicy),
        state.options.scoringPolicy===experimentalScoringPolicy)
    }else if(state.options.coaching?.log[key])loadFixture(form,key,dateDay(f.date),id,f,banService)
    else if(state.options.realRosters===undefined)return
    if(f.players)reports.push(f.players)
  })
  const day=dateDay(state.date)
  if(!book)return {reports,form,day}
  const suspensions=book.pending()
  return {reports,morale:moraleAt(confidence,day),form:book.prepare(next?.competition??'',next?.season),day,
    suspensions,nextCompetition:next?.competition,
    warnings:next?book.warnings(next.competition,next.season,next.stage):[]}
}
