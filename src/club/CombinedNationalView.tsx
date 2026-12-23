import {useState} from 'react';
import type {CombinedNational} from '../engine/combinedNational';
import {nationalFixtureDate} from '../engine/combinedNational';
import {getAllTournamentMatches} from '../engine/simulator';

export function CombinedNationalView({calendar,date}:{calendar:CombinedNational;date:string}){
  const {world}=calendar;
  const [selected,setSelected]=useState('');
  const [limit,setLimit]=useState(24);
  const editions=[...world.ongoingTournaments??[],...world.tournaments.slice().reverse()];
  const edition=editions.find(t=>t.id===selected)??editions[0];
  if(!edition)return <section className="fm-panel p-4">
    <h2 className="font-bold">National competitions</h2>
    <p className="mt-2 text-muted">No national competition is open on this calendar date.</p>
  </section>;

  const dates=getAllTournamentMatches(edition)
    .filter(match=>match.homeId&&match.awayId)
    .map(match=>({match,date:nationalFixtureDate(edition,match)}))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.match.id.localeCompare(b.match.id));
  const current=dates.findIndex(entry=>!entry.match.played&&entry.date>=date);
  const offset=current<0?Math.max(0,dates.length-12):Math.max(0,current-6);
  const from=Math.max(0,offset-(limit-24));
  const visible=dates.slice(from,offset+limit);
  const name=(id:string|null)=>id?world.nations[id]?.name??id:'To be determined';
  return <section className="fm-panel min-w-0">
    <div className="fm-header-bar flex flex-wrap items-center justify-between gap-3 px-4">
      <div><h2 className="font-bold text-heading">National competitions</h2>
        <p className="text-xs text-muted">National matches follow the shared date. Fixture dates are projected where the competition has no recorded date.</p></div>
      <label className="grid gap-1 text-xs">National competition
        <select className="fm-control" aria-label="National competition" value={edition.id} onChange={e=>{setSelected(e.target.value);setLimit(24)}}>
          {editions.map(t=><option key={t.id} value={t.id}>{t.name}{t.status==='FINISHED'?' · Complete':''}</option>)}
        </select>
      </label>
    </div>
    {edition.championId&&<p className="p-4 font-bold">Champion · {name(edition.championId)}</p>}
    {!visible.length&&<p className="p-4 text-muted">Fixtures appear once the draw is ready.</p>}
    <ul className="divide-y divide-line">
      {visible.map(({match,date:fixtureDate})=><li key={match.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
        <span className="text-xs text-muted">{fixtureDate}
          {match.originalFixtureDate?<span className="block">Moved from {match.originalFixtureDate}</span>:
            (!match.fixtureDate||match.projectedFixtureDate)&&<span className="block">Projected date</span>}
        </span>
        <span>{name(match.homeId)} · {name(match.awayId)}</span>
        <strong className="text-sm">{match.played?(match.homeScore??'–')+' – '+(match.awayScore??'–'):'Scheduled'}</strong>
      </li>)}
    </ul>
    {visible.length<dates.length&&<div className="p-4"><button type="button" className="fm-btn" onClick={()=>setLimit(limit+40)}>Show more national fixtures</button></div>}
  </section>;
}
