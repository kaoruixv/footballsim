import {ColumnSorting} from '../components/ColumnSort'
import {ROW_STYLE,LEGEND_DOT} from '../components/GroupStandingsCard';
import {lastCombinedDate} from './contract';
import {CompetitionLogo} from '../components/CompetitionLogo'
import {NationFlag} from '../components/NationFlag'
import {useState} from 'react';
import type {CalendarView} from './calendarView';
import type {Timeline} from './saves';
import {careerEditions} from '../engine/timelineStats';
import {NationModal} from '../components/NationModal';
import {QualificationRoutes} from '../components/QualificationRoutes';
import type {ScheduledGame} from './CalendarControls';

import {scoreline} from './calendarView'

export function CombinedNationalView({calendar,date,game,loadHistory,openCompetition,playMatch,playThrough}:{calendar:CalendarView;loadHistory:(show:(source:Timeline)=>void)=>void;date:string;game?:ScheduledGame;openCompetition:(id:string)=>void;playMatch:(competition:string,match:string)=>void;playThrough:(date:string)=>void}){
  const {names,nationFlags,editions}=calendar;
  const [selected,setSelected]=useState(game?.competition??'');
  const [focus,setFocus]=useState(game?.id);
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const [profile,setProfile]=useState<{nation:string;world:import('../types').TimelineState}>();
  const [limit,setLimit]=useState(24);
  const edition=editions.find(t=>t.id===selected)??editions[0];
  if(!edition)return <section className="fm-panel p-4">
    <h2 className="font-bold">National competitions</h2>
    <p className="mt-2 text-muted">No national competition is open on this calendar date.</p>
  </section>;

  const name=(id:string|null)=>id?names[id]??id:'To be determined';
  const team=(id:string|null,home=false,fixtureDate=date)=>{
    const className='club-side font-semibold'+(home?' home-side':'');
    const body=<><NationFlag nation={id?nationFlags?.[id]:undefined} year={Number(fixtureDate.slice(0,4))} size="md"/><span className="min-w-0 [overflow-wrap:anywhere]">{name(id)}</span></>;
    return id&&names[id]?<button type="button" className={className+' text-accent-ink hover:underline'}
      data-entity-kind="nation" data-entity-id={id}
      onClick={()=>loadHistory(source=>setProfile({nation:id,world:source.national!.world}))}>{body}</button>:<span className={className}>{body}</span>;
  };
  const dates=edition.dates;
  const played=dates.filter(d=>d.match.played).length;
  const matching=dates.filter(({match:m})=>
    (!focus||m.id===focus)&&(filter==='all'||m.played===(filter==='played'))&&
    (name(m.homeId)+' '+name(m.awayId)).toLowerCase().includes(query.trim().toLowerCase()));
  const current=matching.findIndex(entry=>!entry.match.played&&entry.date>=date);
  const offset=current<0?Math.max(0,matching.length-12):Math.max(0,current-6);
  const from=Math.max(0,offset-(limit-24));
  const visible=matching.slice(from,offset+limit);
  function reset(){
    setLimit(24);setFocus(undefined);setQuery('');setFilter('all');
  }
  const groups=edition.groups;
  return <section className="fm-panel min-w-0">
    <div className="fm-header-bar flex flex-wrap items-center justify-between gap-3 px-4">
      <div><h2 className="flex items-center gap-2 font-bold text-heading"><CompetitionLogo code={edition.type} size={26}/>National competitions</h2>
        <p className="text-xs text-muted">{played} of {dates.length} fixtures played · Dates may change after draws and rest days.</p></div>
      {edition.active&&!edition.historicalIncomplete&&<button className="fm-btn fm-btn-primary" onClick={()=>openCompetition(edition.id)}>Open competition controls</button>}
      <label className="grid min-w-0 gap-1 text-xs">National competition
        <select className="fm-control min-w-0" aria-label="National competition" value={edition.id} onChange={e=>{setSelected(e.target.value);reset()}}>
          {editions.map(t=><option key={t.id} value={t.id}>{t.name}{t.status==='FINISHED'?' · Complete':''}</option>)}
        </select>
      </label>
    </div>
    {edition.historicalIncomplete&&<p className="p-4 text-sm text-muted">Historical records are incomplete. Unsourced fixtures and results are unknown; dependent rounds are paused.</p>}
    {edition.championId&&<p className="p-4 font-bold">Champion · {name(edition.championId)}</p>}
    <QualificationRoutes t={edition} nations={Object.fromEntries(Object.entries(names).map(([id,name])=>[id,{name}]))}/>
    {!!groups.length&&<details className="p-4" key={edition.id}>
      <summary className="font-bold">Group standings · {groups.length}</summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(({name,zone,rows,hint,legend},i)=><div className="overflow-auto" key={i}>
          <ColumnSorting rows={rows} keys={[r=>names[r.nationId],r=>r.played,r=>r.gd,r=>r.points]}>{sort=><table className="fm-data w-full text-right text-xs">
            <caption className="text-left font-bold py-2">{zone&&zone+' · '}{name}
              {hint&&<span className="block text-xs font-normal text-muted">{hint}</span>}</caption>
            <thead><tr>{['Team','Played','GD','Pts'].map((h,i)=>sort.header(h,i,i===0?'text-left':undefined))}</tr></thead>
            <tbody>{sort.ordered.map(({row})=>
              <tr key={row.nationId} data-nation-id={row.nationId} className={ROW_STYLE[row.outcome?.kind??'NONE']}>
                <th scope="row" className="text-left">{team(row.nationId)}
                  {row.outcome&&<span className="block normal-case">{row.outcome.label}</span>}
                </th>
                <td>{row.played}</td><td>{row.gd}</td><td className="font-bold">{row.points}</td></tr>)}</tbody>
          </table>}</ColumnSorting>
          {legend&&<div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
            {legend.map(({kind,text})=><span key={kind} className="inline-flex items-center gap-1">
              <span className={'h-2 w-2 rounded-full '+LEGEND_DOT[kind]}/>{text}
            </span>)}
          </div>}
        </div>)}
      </div>
    </details>}
    <div className="flex flex-wrap gap-2 p-3">
      {focus?<button className="fm-btn" onClick={reset}>Show all matches</button>:<>
        <select className="fm-control" aria-label="National match filter" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(24)}}>
          <option value="all">All matches</option><option value="upcoming">Upcoming</option><option value="played">Results</option>
        </select>
        <input className="fm-control grow min-w-0" type="search" aria-label="Search national fixtures" placeholder="Find a national team"
          value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/>
      </>}
    </div>
    {!visible.length&&<p className="p-4 text-muted">{dates.length?'No matching fixtures.':edition.historicalIncomplete?'Historical fixtures unknown.':'Fixtures appear once the draw is ready.'}</p>}
    <ul className="divide-y divide-line">
      {visible.map(({match,date:fixtureDate,publishedDate,publishedPairing,scheduled})=><li key={match.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
        <span className="text-xs text-muted">{fixtureDate}
          {match.originalFixtureDate?<span className="block">Moved from {match.originalFixtureDate}</span>:
            (!publishedDate&&(!match.fixtureDate||match.projectedFixtureDate))&&<span className="block">Estimated date</span>}
        </span>
        <div className="min-w-0"><div className="club-pair">{team(match.homeId,true,fixtureDate)}<span className="text-muted">vs</span>{team(match.awayId,false,fixtureDate)}</div>{!publishedPairing&&<span className="block text-xs text-muted">Simulated pairing</span>}</div>
        <strong className="text-sm">{match.played?scoreline(match):match.predetermined?'Predetermined · '+scoreline(match.predetermined):edition.historicalIncomplete?'Unknown / not simulated':'Scheduled'}
          {scheduled&&!match.played&&edition.active&&!edition.historicalIncomplete&&fixtureDate<lastCombinedDate&&<span className="flex flex-wrap gap-1 pt-1">{!match.predetermined&&<button className="fm-btn" onClick={()=>playMatch(edition.id,match.id)}>Sim Match</button>}<button className="fm-btn" title="Advance the shared calendar and play all due fixtures through this date" onClick={()=>playThrough(fixtureDate<date?date:fixtureDate)}>Play through date</button></span>}</strong>
      </li>)}
    </ul>
    {visible.length<matching.length&&<div className="p-4"><button type="button" className="fm-btn" onClick={()=>setLimit(limit+40)}>Show more national fixtures</button></div>}
    {profile&&<NationModal nation={profile.world.nations[profile.nation]} year={profile.world.currentYear} career={careerEditions(profile.world)}
      tournaments={profile.world.tournaments} allNations={profile.world.nations} rankingHistory={profile.world.rankingHistory}
      customStadiums={profile.world.customStadiums} onClose={()=>setProfile(undefined)}/>}
  </section>;
}
