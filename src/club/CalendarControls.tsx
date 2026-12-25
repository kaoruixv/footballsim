import {useState} from 'react'
import {Play,ChevronDown} from 'lucide-react'
import {day} from '../engine/club/calendar'
import {nextRatingBoundary} from '../engine/club/seasonalElo'
import type {CalendarView} from './calendarView'
import type {Club} from './contract'
import type {State,Command} from '../engine/club'
import {lastCombinedDate} from './contract'
import {validDate} from './database'

export const readable=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})

export type ScheduledGame={
  date:string; id:string; competition:string; title:string; home:string; away:string;
  national:boolean; projected:boolean; projectedPairing?:boolean; homeClub?:Club; awayClub?:Club
}

// Read only the fixtures the current draw can schedule. Rest periods and new
// draws can still change the order when the worker advances the shared clock.
export function schedule(state:State,national:CalendarView|undefined,selected:string,scope:string,query:string,limit:number) {
  const shown:ScheduledGame[]=[]
  const competitions=new Map<string,string>()
  const latest=new Map(state.editions.map(e=>[e.competition,e]))
  const search=query.trim().toLowerCase()
  let total=0, available=0
  let nextClub:ScheduledGame|undefined
  const compare=(a:ScheduledGame,b:ScheduledGame)=>a.date.localeCompare(b.date)||Number(b.national)-Number(a.national)||
    a.competition.localeCompare(b.competition)||a.id.localeCompare(b.id)
  // Bound the sorted list to the requested page even with all leagues loaded.
  function include(game:ScheduledGame) {
    available++
    if(!game.national&&game.competition===selected&&(!nextClub||compare(game,nextClub)<0))nextClub=game
    if(scope!=='all'&&!(scope==='selected'?!game.national&&game.competition===selected:
      scope==='national'?game.national:scope==='clubs'?!game.national:game.competition===scope))return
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
    for(const f of e.fixtures) {
      if(f.historicalUnknown||f.score||!f.counts||!f.date||f.date<state.date)continue
      include({date:f.date,id:f.id,competition:e.competition,title:e.title,national:false,projected:!!state.options.historicalCutoff&&!f.publishedDate,projectedPairing:!!state.options.historicalCutoff&&!f.publishedDate,homeClub:e.clubs[f.home],awayClub:e.clubs[f.away],
        home:e.clubs[f.home]?.name??f.home,away:e.clubs[f.away]?.name??f.away})
    }
  }
  if(national) {
    const {names,editions}=national
    for(const t of editions) {
      if(!t.active)continue
      competitions.set(t.id,t.name)
      for(const {match:m,date,scheduled,publishedDate,publishedPairing} of t.dates) {
        if(!scheduled||!m.homeId||!m.awayId)continue
        include({date:date<state.date?state.date:date,id:m.id,competition:t.id,title:t.name,national:true,
          projectedPairing:!publishedPairing,
          projected:(!publishedDate&&(!m.fixtureDate||!!m.projectedFixtureDate))||date<state.date,
          home:names[m.homeId]??m.homeId,away:names[m.awayId]??m.awayId})
      }
    }
  }
  return {shown,total,available,competitions,nextClub}
}

export function CalendarControls({state,first,act,rollover,combined,seasonBoundary}:{
  state:State;first?:ScheduledGame;act:(action:Command)=>void;rollover?:()=>void;combined:boolean;seasonBoundary?:string
}) {
  const [target,setTarget]=useState('')
  const {date}=state
  const next=nextRatingBoundary(date)
  const advance=(to:string)=>{
    if(to>date&&to<=lastCombinedDate)act({type:'advance',through:day(to,-1)})
  }
  const allowed=validDate(target)&&target>date&&target<=lastCombinedDate
  return <section className="fm-panel club-clock" aria-label="Advance timeline">
    <div className="club-clock-primary">
      <button className="fm-btn fm-btn-primary" disabled={!first||first.date>=lastCombinedDate}
        onClick={()=>first&&advance(day(first.date,1))}><Play size={14}/>Play next matchday{first&&' · '+readable(first.date)}</button>
      {!combined&&<button className="fm-btn" disabled={!rollover} onClick={rollover}>Next season</button>}
      <details className="fm-disclosure club-advance-options">
        <summary>Simulate / advance <ChevronDown size={14}/></summary>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {[1,7,30].map(n=><button key={n} className="fm-btn" disabled={day(date,n)>lastCombinedDate}
            onClick={()=>advance(day(date,n))}>Play {n} {n===1?'day':'days'}</button>)}
          {state.options.eloPolicy&&<button className="fm-btn" disabled={next>lastCombinedDate} onClick={()=>advance(next)}>Advance to Elo window</button>}
          {seasonBoundary&&seasonBoundary>date&&seasonBoundary<=lastCombinedDate&&<button className="fm-btn" title="Advance all competitions to this season boundary" onClick={()=>advance(seasonBoundary)}>Advance to season boundary · {readable(seasonBoundary)}</button>}
        </div>
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();if(allowed)advance(target)}}>
          <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">Advance to date
            <input className="fm-control" type="date" min={day(date,1)} max={lastCombinedDate} value={target} required onChange={e=>setTarget(e.target.value)}/>
          </label>
          <button className="fm-btn" disabled={!allowed}>Advance calendar</button>
        </form>
      </details>
    </div>
    <form className="flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();if(allowed)advance(target)}}>
      <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">Advance to date
        <input className="fm-control" type="date" min={day(date,1)} max={lastCombinedDate} value={target} required onChange={e=>setTarget(e.target.value)}/>
      </label>
      <button className="fm-btn" disabled={!allowed}>Advance calendar</button>
    </form>
    <p className="text-xs text-muted">{first&&<strong>Next match · {readable(first.date)} · {first.title}. </strong>}These calendar controls advance all competitions together. Use Matches to play one competition independently. Play includes the day shown. Advance stops before kickoff.{!combined&&' Next season follows the selected competition.'}</p>
  </section>
}
