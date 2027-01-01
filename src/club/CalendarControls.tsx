import {useState} from 'react'
import {Play,ChevronDown} from 'lucide-react'
import {day} from '../engine/club/calendar'
import {nextRatingBoundary} from '../engine/club/seasonalElo'
import {scoreline,type CalendarView} from './calendarView'
import type {Club} from './contract'
import type {NationFlagIdentity} from '../components/NationFlag'
import type {State,Command} from '../engine/club'
import {lastCombinedDate} from './contract'
import {validDate} from './database'
import {nationalPinKey} from './CompetitionPins'

export const readable=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})

export type ScheduledGame={
  date:string; id:string; competition:string; title:string; home:string; away:string;
  predetermined?:string; national:boolean; nationalType?:import('../types').CompetitionType; projected:boolean; projectedPairing?:boolean; homeClub?:Club; awayClub?:Club; homeNationId?:string; awayNationId?:string; homeNation?:NationFlagIdentity; awayNation?:NationFlagIdentity; season?:string
}

// Read only the fixtures the current draw can schedule. Rest periods and new
// draws can still change the order when the worker advances the shared clock.
export function schedule(state:State,national:CalendarView|undefined,selected:string,scope:string,query:string,limit:number,firstOnly=false,pins:readonly string[]=[]) {
  const shown:ScheduledGame[]=[]
  const competitions=new Map<string,string>()
  const latest=new Map(state.editions.map(e=>[e.competition,e]))
  const search=query.trim().toLowerCase()
  let total=0, available=0
  let nextClub:ScheduledGame|undefined
  let nextPinned:ScheduledGame|undefined
  const pinned=new Set(pins)
  const compare=(a:ScheduledGame,b:ScheduledGame)=>a.date.localeCompare(b.date)||Number(b.national)-Number(a.national)||
    a.competition.localeCompare(b.competition)||a.id.localeCompare(b.id)
  // Bound the sorted list to the requested page even with all leagues loaded.
  function include(game:ScheduledGame) {
    available++
    const isPinned=pinned.has(game.national&&game.nationalType?nationalPinKey(game.nationalType,game.competition):game.competition)
    if(isPinned&&(!nextPinned||compare(game,nextPinned)<0))nextPinned=game
    if(!game.national&&game.competition===selected&&(!nextClub||compare(game,nextClub)<0))nextClub=game
    if(scope!=='all'&&!(scope==='selected'?!game.national&&game.competition===selected:
      scope==='national'?game.national:scope==='clubs'?!game.national:scope==='pinned'?isPinned:scope.startsWith('national:')?!!game.nationalType&&nationalPinKey(game.nationalType,game.competition)===scope:game.competition===scope))return
    if(search&&!(game.title+' '+game.home+' '+game.away).toLowerCase().includes(search))return
    total++
    if(shown.length===limit&&compare(game,shown[limit-1])>=0)return
    let i=shown.length
    while(i>0&&compare(game,shown[i-1])<0)i--
    shown.splice(i,0,game)
    if(shown.length>limit)shown.pop()
  }
  for(const e of latest.values()) {
    competitions.set(e.competition,e.title)
    // Outside the timeline only the first game and next selected game
    // are visible. Compare every tie on the first date, skip later dates.
    let firstDate:string|undefined
    for(const f of e.fixtures) {
      if(firstOnly&&firstDate&&f.date>firstDate)break
      if(f.historicalUnknown||!f.counts||!f.date||f.date<state.date)continue
      firstDate=f.date
      include({date:f.date,id:f.id,
        predetermined:f.score?scoreline({homeScore:f.score.hg,awayScore:f.score.ag,homePen:f.score.kicks?.[0],awayPen:f.score.kicks?.[1]}):undefined,
        competition:e.competition,title:e.title,national:false,projected:!f.publishedDate,projectedPairing:!f.publishedDate&&!f.publishedPairing,homeClub:e.clubs[f.home],awayClub:e.clubs[f.away],season:e.season,
        home:e.clubs[f.home]?.name??f.home,away:e.clubs[f.away]?.name??f.away})
    }
  }
  if(national) {
    const {names,nationFlags,editions}=national
    for(const t of editions) {
      if(!t.active)continue
      competitions.set(t.id,t.name)
      for(const {match:m,date,scheduled,publishedDate,publishedPairing} of t.dates) {
        if(!scheduled||!m.homeId||!m.awayId)continue
        include({date:date<state.date?state.date:date,id:m.id,competition:t.id,title:t.name,national:true,nationalType:t.type,
          predetermined:m.predetermined?scoreline(m.predetermined):undefined,
          projectedPairing:!publishedPairing,
          projected:(!publishedDate&&(!m.fixtureDate||!!m.projectedFixtureDate))||date<state.date,
          home:names[m.homeId]??m.homeId,away:names[m.awayId]??m.awayId,homeNationId:m.homeId,awayNationId:m.awayId,homeNation:nationFlags?.[m.homeId],awayNation:nationFlags?.[m.awayId]})
      }
    }
  }
  return {shown,total,available,competitions,nextClub,nextPinned}
}

// Stop before the highlighted date; if already there, play just that day.
export function pinnedAdvanceThrough(date:string,next?:ScheduledGame):string|undefined {
  if(!next||next.date<date||next.date>=lastCombinedDate)return
  return next.date===date?date:day(next.date,-1)
}

export function CalendarControls({state,first,nextPinned,act,rollover,combined,seasonBoundary}:{
  state:State;first?:ScheduledGame;nextPinned?:ScheduledGame;act:(action:Command)=>void;rollover?:()=>void;combined:boolean;seasonBoundary?:string
}) {
  const [target,setTarget]=useState('')
  const {date}=state
  const next=nextRatingBoundary(date)
  const advance=(to:string)=>{
    if(to>date&&to<=lastCombinedDate)act({type:'advance',through:day(to,-1)})
  }
  const pinnedThrough=pinnedAdvanceThrough(date,nextPinned)
  const allowed=validDate(target)&&target>date&&target<=lastCombinedDate
  const canPlay=validDate(target)&&target>=date&&target<lastCombinedDate
  return <section className="club-clock" aria-label="Advance timeline">
    <div className="club-clock-primary">
      <span className="club-clock-label">Shared calendar · <time dateTime={date}>{readable(date)}</time></span>
      <button className="fm-btn" disabled={!first||first.date>=lastCombinedDate}
        onClick={()=>first&&advance(day(first.date,1))}><Play size={14}/>Play next matchday</button>
      <button className="fm-btn" disabled={!pinnedThrough} data-matchday={nextPinned?.date}
        title={nextPinned?`${nextPinned.title} · ${readable(nextPinned.date)}`:'No upcoming scheduled pinned fixtures'}
        onClick={()=>pinnedThrough&&act({type:'advance',through:pinnedThrough})}><Play size={14}/>{nextPinned?.date===date?'Play pinned matchday':'Next pinned matchday'}</button>
      <button className="fm-btn" disabled={!rollover||!seasonBoundary||seasonBoundary<=date||seasonBoundary>lastCombinedDate} onClick={rollover}>+1 Season</button>
      <details className="fm-disclosure club-advance-options">
        <summary>More calendar actions <ChevronDown size={14}/></summary>
        <p className="mt-2 text-xs text-muted">Calendar actions advance all competitions together. Play includes the day shown; advance stops before kickoff. Next pinned matchday stops before the next currently scheduled pinned fixture, or plays today if already there. {seasonBoundary&&<>+1 Season advances {combined?'clubs and national teams':'all clubs'} to {readable(seasonBoundary)}.</>}</p>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {first&&first.date>date&&<button className="fm-btn" onClick={()=>advance(first.date)}>Stop before matchday · {readable(first.date)}</button>}
          {[1,7,30].map(n=><button key={n} className="fm-btn" disabled={day(date,n)>lastCombinedDate}
            onClick={()=>advance(day(date,n))}>Play {n} {n===1?'day':'days'}</button>)}
          {state.options.eloPolicy&&<button className="fm-btn" disabled={next>lastCombinedDate} onClick={()=>advance(next)}>Advance to next half-season</button>}
          {seasonBoundary&&seasonBoundary>date&&seasonBoundary<=lastCombinedDate&&<button className="fm-btn" title="Advance all competitions to this season boundary" onClick={()=>advance(seasonBoundary)}>Advance to season boundary · {readable(seasonBoundary)}</button>}
        </div>
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();if(allowed)advance(target)}}>
          <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">Advance to date
            <input className="fm-control" type="date" min={date} max={lastCombinedDate} value={target} required onChange={e=>setTarget(e.target.value)}/>
          </label>
          <button className="fm-btn" disabled={!allowed}>Advance calendar</button>
          <button type="button" className="fm-btn" disabled={!canPlay} onClick={()=>advance(day(target,1))}>Play through date</button>
          {(allowed||canPlay)&&<p className="w-full text-xs text-muted" role="status">
            {allowed&&<>Advance stops before kickoff on {readable(target)}. </>}
            {canPlay&&<>Play through includes all fixtures up to and including {readable(target)}.</>}
          </p>}
        </form>
      </details>
    </div>
    <p className="text-xs text-muted">{first&&<>Next · {readable(first.date)} · {first.title}. </>}{nextPinned?<>Pinned · {readable(nextPinned.date)} · {nextPinned.title}. </>:<>No pinned fixtures currently scheduled. </>}Use Matches for independent simulation.</p>
  </section>
}
