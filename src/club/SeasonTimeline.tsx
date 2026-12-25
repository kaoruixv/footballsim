import {CompetitionLogo} from '../components/CompetitionLogo'
import {Crest} from './Crest'
import {useMemo,useState} from 'react'
import {Clock,TrendingUp} from 'lucide-react'
import {nextRatingBoundary,ratingLookup} from '../engine/club/seasonalElo'
import type {State} from '../engine/club'
import {readable,type schedule,type ScheduledGame} from './CalendarControls'

export function SeasonTimeline({state,fixtures,selected,combined,open,scope,setScope,query,setQuery,limit,setLimit}:{
  state:State;fixtures:ReturnType<typeof schedule>;selected:string;combined:boolean;open:(game:ScheduledGame)=>void
  scope:string;setScope:(scope:string)=>void;query:string;setQuery:(text:string)=>void;limit:number;setLimit:(n:number)=>void
}){
  const [period,setPeriod]=useState('')
  const {date}=state
  const next=nextRatingBoundary(date)
  const active=!!state.options.eloPolicy
  const last=state.ratingHistory?.at(-1)
  const {shown,total,available,competitions}=fixtures
  const history=state.ratingHistory??[]
  const settlement=history.find(p=>p.date===period)??last
  const clubs=useMemo(()=>new Map(state.editions.flatMap(e=>Object.values(e.clubs).map(c=>[c.id,c] as const))),[state.editions])
  const lookup=useMemo(()=>ratingLookup(history),[state.ratingHistory])
  const movers=settlement?Object.entries(settlement.changes).sort((a,b)=>Math.abs(b[1].after-b[1].before)-Math.abs(a[1].after-a[1].before)||a[0].localeCompare(b[0])).slice(0,12):[]
  const opening=date.slice(0,4)+(date.slice(5)<'07-01'?'-01-01':'-07-01')
  const until=Math.min(100,Math.max(0,100*(Date.parse(date)-Date.parse(opening))/(Date.parse(next)-Date.parse(opening))))
  return <div className="season-overview">
    <section className="fm-panel">
      <div className="fm-header-bar flex flex-wrap items-center justify-between gap-2 px-4">
        <h2 className="font-bold flex items-center gap-2"><Clock size={16}/> Upcoming fixtures</h2>
        <span className="text-xs text-muted" role="status">{total} scheduled</span>
      </div>
      <div className="flex flex-wrap gap-2 p-3">
        <select className="fm-control" aria-label="Timeline competition filter" value={scope} onChange={e=>{setScope(e.target.value);setLimit(24)}}>
          <option value="all">All competitions</option>
          {combined&&<><option value="national">National teams</option><option value="clubs">All clubs</option></>}
          {!['all','national','clubs','selected'].includes(scope)&&!competitions.has(scope)&&<option value={scope}>Completed competition</option>}
          {!combined&&<option value="selected">Selected competition · {selected}</option>}
          {[...competitions].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,title])=>
            <option key={id} value={id}>{title}</option>)}
        </select>
        <input className="fm-control grow min-w-0" type="search" aria-label="Find a fixture" placeholder="Team or competition"
          value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/>
        {(scope!=='all'||query)&&<button className="fm-btn" onClick={()=>{setQuery('');setScope('all');setLimit(24)}}>Clear filters</button>}
      </div>
      {combined&&<p className="px-4 pb-3 text-xs text-muted">Matches follow this save’s actual draws and results. Estimated dates may move; they are not official schedules. Play next matchday follows your filters.</p>}
      {shown.map((f,i)=><div key={f.competition+'/'+f.id}>
        {shown[i-1]?.date!==f.date&&<h3 className="bg-inset px-4 py-2 text-xs font-bold text-accent-ink">{readable(f.date)}</h3>}
        <button className="schedule-row" onClick={()=>open(f)}>
          <span className="fixture-title text-xs text-muted"><CompetitionLogo code={f.national?f.nationalType:f.competition} size={21}/>{f.national?'International':'Club'} · {f.title}{f.projectedPairing?' · Simulated pairing':''}{f.projected?' · Estimated date':''}</span>
          <strong className="club-pair">
            <span className="club-side home-side"><Crest club={f.homeClub}/><span>{f.home}</span></span>
            <span className="font-normal text-muted">vs</span>
            <span className="club-side"><Crest club={f.awayClub}/><span>{f.away}</span></span>
          </strong>
          <span aria-hidden>→</span>
        </button>
      </div>)}
      {!shown.length&&<p className="p-4 text-muted">{available?'No fixtures match these filters.':'No fixtures scheduled yet. Play a few days to reach the next draw or season.'}</p>}
      {total>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(limit+24)}>More fixtures ({total-limit})</button>}
    </section>
    <aside className="grid content-start gap-3">
    {active&&<div className="fm-panel p-4" tabIndex={-1} id="elo-checkpoint">
      <p className="text-xs text-muted">Next Elo window</p>
      <h2 className="text-xl font-bold text-heading">{readable(next)}</h2>
      {last&&<p className="text-xs text-accent-ink">Last update · {readable(last.date)}</p>}
      <div className="mt-3 border-t border-line pt-3">
      <div className="flex justify-between gap-2 text-xs text-muted"><span>{date.slice(5)<'07-01'?'January–June':'July–December'} results</span><span>{Math.round((Date.parse(next)-Date.parse(date))/86400000)} days remaining</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded bg-inset" role="progressbar" aria-label="Elo period elapsed" aria-valuenow={Math.round(until)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded bg-accent" style={{width:until+'%'}}/></div>
      <p className="mt-2 text-xs text-muted">Club ratings stay fixed until 1 January and 1 July. Results accumulate across all loaded leagues and cups.</p>
      </div>
    </div>}
    {!active&&<p className="fm-panel p-4 text-muted">This older timeline uses fixed ratings. Seasonal Elo updates are available in new timelines.</p>}
    {active&&<section className="fm-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3"><h3 className="font-bold flex items-center gap-2"><TrendingUp size={15}/> Club Elo changes</h3>
        {history.length>0&&<select className="fm-control" aria-label="Rating settlement date" value={settlement?.date??''} onChange={e=>setPeriod(e.target.value)}>{[...history].reverse().map(p=><option key={p.date} value={p.date}>{readable(p.date)}</option>)}</select>}
      </div>
      {settlement?<><p className="px-3 pt-3 text-xs text-muted">{settlement.matches} matches · {Object.keys(settlement.changes).length} clubs · Largest changes</p>
        <div className="overflow-x-auto"><table className="fm-data w-full text-xs text-right"><thead><tr><th className="text-left">Club</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>
          {movers.map(([id,c])=><tr key={id}><th scope="row" className="text-left"><span className="club-side"><Crest club={clubs.get(id)} size={20}/>{clubs.get(id)?.name??id}</span></th><td>{c.before.toFixed(1)}</td><td>{c.after.toFixed(1)}</td><td className={c.after>=c.before?'text-accent-ink':'text-red-ink'}>{c.after>=c.before?'+':''}{(c.after-c.before).toFixed(1)}</td></tr>)}
        </tbody></table></div></>:<p className="p-3 text-sm text-muted">No window has settled yet. Your starting Elo remains active.</p>}
      <details className="p-3 text-xs"><summary className="cursor-pointer">How ratings are calculated</summary><p className="mt-2">{state.options.eloPolicy==='half-year-v4'?'Domestic K = 12; European K = 18, with a 15% gain bonus. January and July development depends on performance against Elo expectations; league-average pullback and weak anti-snowball drift still apply.':state.options.eloPolicy==='half-year-v2'||state.options.eloPolicy==='half-year-v3'?'Domestic K = 12; European K = 18, with a 15% gain bonus. Seeded swings, weak anti-snowball drift and league-average pullback apply each January and July.':'K = 12 per competitive result, using each club’s opening rating and home advantage.'} A penalty shootout does not turn a drawn match into an Elo win. Only matches on or after the save's starting date count.</p></details>
    </section>}
    {active&&<details className="rounded-lg border border-line p-3"><summary className="font-bold cursor-pointer">{combined?'Club ratings · '+selected:'Current selected competition ratings'}</summary>
      <div className="mt-2 grid gap-1">{Object.values([...state.editions].reverse().find(e=>e.competition===selected)?.clubs??{}).map(c=><div className="flex justify-between gap-2 text-xs" key={c.id}><span className="club-side"><Crest club={c} size={20}/>{c.name}</span><strong>{lookup(c,date).toFixed(1)}</strong></div>)}</div>
    </details>}
    </aside>
  </div>
}
