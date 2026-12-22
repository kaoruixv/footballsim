import { useLayoutEffect, useRef, useState } from 'react';
import type { TimelineState, Tournament } from '../types';

export function BranchComparison({ tournament, nations }: {
  tournament: Tournament;
  nations: TimelineState['nations'];
}) {
  const [other, setOther] = useState<Tournament>();
  const [status, setStatus] = useState('');
  const request = useRef(0);
  useLayoutEffect(()=>()=>{request.current++},[]);
  const names = (ids: string[]) => ids.map(id => nations[id]?.name ?? id).join(', ') || 'None';
  const finalists = (t: Tournament) => t.status === 'QUALIFYING' ? undefined : t.participantIds;
  const current = finalists(tournament);
  const comparison = other && finalists(other);
  return <details className="fm-disclosure">
    <summary className="cursor-pointer">Compare a saved branch</summary>
    <label className="mt-2 block">Choose an exported timeline
      <input className="ml-2" type="file" accept=".json" onChange={async e => {
        const file = e.target.files?.[0];
        const id=++request.current;
        e.currentTarget.value='';
        setOther(undefined);
        setStatus(file?'Reading '+file.name+'…':'');
        if (!file) return;
        try {
          const text=await file.text();
          if(id!==request.current) return;
          const save = JSON.parse(text) as TimelineState;
          const match = [save.activeTournament, ...(save.tournaments ?? []), ...(save.ongoingTournaments ?? [])]
            .find(t => t?.id === tournament.id && t.year === tournament.year && t.type === tournament.type);
          if (!match || !Array.isArray(match.participantIds) ||
              match.participantIds.some(id=>typeof id!=='string') ||
              (match.championId!=null && typeof match.championId!=='string')) throw new Error();
          setOther(match);
          setStatus('Comparing '+file.name);
        } catch {
          if(id===request.current) setStatus('This file has no matching tournament.');
        }
      }}/>
    </label>
    <p className="break-all" role="status">{status}</p>
    {other && <div className="mt-2 space-y-1">
      <p>Current champion · {tournament.championId ? names([tournament.championId]) : 'Undecided'}</p>
      <p>Saved champion · {other.championId ? names([other.championId]) : 'Undecided'}</p>
      {current && comparison ? <>
        <p>Finalists only in current branch · {names(current.filter(id => !comparison.includes(id)))}</p>
        <p>Finalists only in saved branch · {names(comparison.filter(id => !current.includes(id)))}</p>
      </> : <p>Finalist differences appear once both branches reach the finals.</p>}
    </div>}
  </details>;
}
