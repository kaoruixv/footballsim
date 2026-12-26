import {CompetitionLogo} from '../components/CompetitionLogo'
import {ClubLink} from './profiles/context'
import {Clock} from 'lucide-react'
import type {State} from '../engine/club'
import {readable,type schedule,type ScheduledGame} from './CalendarControls'

export function SeasonTimeline({state,fixtures,selected,combined,open,scope,setScope,query,setQuery,limit,setLimit}:{
  state:State;fixtures:ReturnType<typeof schedule>;selected:string;combined:boolean;open:(game:ScheduledGame)=>void
  scope:string;setScope:(scope:string)=>void;query:string;setQuery:(text:string)=>void;limit:number;setLimit:(n:number)=>void
}){
  const {shown,total,available,competitions}=fixtures
  return <div className="grid min-w-0">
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
        <div className="schedule-row" onClick={()=>open(f)}>
          <span className="fixture-title text-xs text-muted"><CompetitionLogo code={f.national?f.nationalType:f.competition} size={21}/>{f.national?'International':'Club'} · {f.title}{f.projectedPairing?' · Simulated pairing':''}{f.projected?' · Estimated date':''}</span>
          <strong className="club-pair">
            <ClubLink className="club-side home-side" club={f.homeClub} name={f.home}/>
            <span className="font-normal text-muted">vs</span>
            <ClubLink className="club-side" club={f.awayClub} name={f.away}/>
          </strong>
          <span><button type="button" aria-label={'Open fixture: '+f.home+' vs '+f.away} onClick={e=>{e.stopPropagation();open(f)}}>→</button></span>
        </div>
      </div>)}
      {!shown.length&&<p className="p-4 text-muted">{available?'No fixtures match these filters.':'No fixtures scheduled yet. Play a few days to reach the next draw or season.'}</p>}
      {total>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(limit+24)}>More fixtures ({total-limit})</button>}
    </section>

  </div>
}
