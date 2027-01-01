import {useState} from 'react'
import {deferredView} from '../components/deferredView'
import {careerEditions} from '../engine/timelineStats'
import type {Timeline} from './saves'
import type {TimelineState} from '../types'
const NationalProfile=deferredView(()=>import('../components/NationModal').then(m=>m.NationModal))
const NationalArchive=deferredView(()=>import('../components/TournamentArchiveModal').then(m=>m.TournamentArchiveModal))
import {CompetitionLogo} from '../components/CompetitionLogo'
import {NationFlag,type NationFlagIdentity} from '../components/NationFlag'
import {ClubLink,CompetitionLink} from './profiles/context'
import {Clock} from 'lucide-react'
import type {State} from '../engine/club'
import {readable,type schedule,type ScheduledGame} from './CalendarControls'

export function SeasonTimeline({state,fixtures,selected,combined,open,scope,setScope,query,setQuery,limit,setLimit,loadHistory}:{
  state:State;fixtures:ReturnType<typeof schedule>;selected:string;combined:boolean;open:(game:ScheduledGame)=>void
  loadHistory?:(show:(source:Timeline)=>void)=>void;
  scope:string;setScope:(scope:string)=>void;query:string;setQuery:(text:string)=>void;limit:number;setLimit:(n:number)=>void
}){
  const {shown,total,available,competitions}=fixtures
  const [nationalArchive,setNationalArchive]=useState<{world:TimelineState;id:string}>()
  const [nationalProfile,setNationalProfile]=useState<{world:TimelineState;id:string}>()
  const inspect=(id:string,kind:'nation'|'edition')=>loadHistory?.(source=>{
    const world=source.national?.world;if(!world)return;
    if(kind==='nation'&&world.nations[id])setNationalProfile({world,id})
    if(kind==='edition'&&careerEditions(world).some(t=>t.id===id))setNationalArchive({world,id})
  })
  const nationLink=(id:string|undefined,name:string,nation:NationFlagIdentity|undefined,date:string,home=false)=>{
    const className='club-side'+(home?' home-side':'');
    const body=<><NationFlag nation={nation} year={Number(date.slice(0,4))} size="md"/><span className="min-w-0 [overflow-wrap:anywhere]">{name}</span></>;
    return id&&loadHistory?<button type="button" className={className+' hover:underline'} data-entity-kind="nation" data-entity-id={id}
      onClick={event=>{event.stopPropagation();inspect(id,'nation')}}>{body}</button>:<span className={className}>{body}</span>;
  }
  const archived=nationalArchive&&careerEditions(nationalArchive.world).find(t=>t.id===nationalArchive.id)

  return <div className="grid min-w-0">
    <section className="fm-panel">
      <div className="fm-header-bar flex flex-wrap items-center justify-between gap-2 px-4">
        <h2 className="font-bold flex items-center gap-2"><Clock size={16}/> Upcoming fixtures</h2>
        <span className="text-xs text-muted" role="status">{total} scheduled</span>
      </div>
      <div className="flex flex-wrap gap-2 p-3">
        <select className="fm-control" aria-label="Timeline competition filter" value={scope} onChange={e=>{setScope(e.target.value);setLimit(24)}}>
          <option value="all">All competitions</option>
          <option value="pinned">Pinned competitions</option>
          {combined&&<><option value="national">National teams</option><option value="clubs">All clubs</option></>}
          {!['all','national','clubs','selected','pinned'].includes(scope)&&!competitions.has(scope)&&<option value={scope}>{scope.startsWith('national:')?'Selected national competition':'Completed competition'}</option>}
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
          <span className="fixture-title text-xs text-muted"><CompetitionLogo code={f.national?f.nationalType:f.competition} size={21}/>{f.national?'International':'Club'} · {f.national?(loadHistory?<button type="button" className="text-accent-ink hover:underline" onClick={e=>{e.stopPropagation();inspect(f.competition,'edition')}}>{f.title}</button>:f.title):<CompetitionLink code={f.competition} season={f.season} label={f.title}/>}{f.projectedPairing?' · Simulated pairing':''}{f.projected?' · Estimated date':''}{f.predetermined&&<span className="text-amber-ink"> · Predetermined · {f.predetermined}</span>}</span>
          <strong className="club-pair">
            {f.national?nationLink(f.homeNationId,f.home,f.homeNation,f.date,true):<ClubLink className="club-side home-side" club={f.homeClub} name={f.home}/>}
            <span className="font-normal text-muted">vs</span>
            {f.national?nationLink(f.awayNationId,f.away,f.awayNation,f.date):<ClubLink className="club-side" club={f.awayClub} name={f.away}/>}
          </strong>
          <span><button type="button" aria-label={'Open fixture: '+f.home+' vs '+f.away} onClick={e=>{e.stopPropagation();open(f)}}>→</button></span>
        </div>
      </div>)}
      {!shown.length&&<p className="p-4 text-muted">{available?'No fixtures match these filters.':'No fixtures scheduled yet. Play a few days to reach the next draw or season.'}</p>}
      {total>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(limit+24)}>More fixtures ({total-limit})</button>}
    </section>
    {nationalArchive&&archived&&<NationalArchive tournament={archived} nations={nationalArchive.world.nations} onClose={()=>setNationalArchive(undefined)}
      onInspectNation={id=>setNationalProfile({world:nationalArchive.world,id})}/>}
    {nationalProfile&&<NationalProfile nation={nationalProfile.world.nations[nationalProfile.id]} year={nationalProfile.world.currentYear} allNations={nationalProfile.world.nations}
      career={careerEditions(nationalProfile.world)} tournaments={nationalProfile.world.tournaments} rankingHistory={nationalProfile.world.rankingHistory}
      customStadiums={nationalProfile.world.customStadiums} onClose={()=>setNationalProfile(undefined)}/>}
  </div>
}
