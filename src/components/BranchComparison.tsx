import { useState } from 'react';
import type { TimelineState, Tournament } from '../types';

export function BranchComparison({ tournament, nations }: {
  tournament: Tournament;
  nations: TimelineState['nations'];
}) {
  const [other, setOther] = useState<Tournament>();
  const [error, setError] = useState('');
  const names = (ids: string[]) => ids.map(id => nations[id]?.name ?? id).join(', ') || 'None';
  const finalists = (t: Tournament) => t.status === 'QUALIFYING' ? undefined : t.participantIds;
  const current = finalists(tournament);
  const comparison = other && finalists(other);
  return <details className="fm-panel p-2 text-xs">
    <summary className="cursor-pointer">Compare a saved branch</summary>
    <label className="mt-2 block">Choose an exported timeline
      <input className="ml-2" type="file" accept=".json" onChange={async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        setOther(undefined);
        try {
          const save = JSON.parse(await file.text()) as TimelineState;
          const match = [save.activeTournament, ...(save.tournaments ?? []), ...(save.ongoingTournaments ?? [])]
            .find(t => t?.id === tournament.id && t.year === tournament.year && t.type === tournament.type);
          if (!match || !Array.isArray(match.participantIds)) throw new Error();
          setOther(match);
          setError('');
        } catch {
          setError('This file has no matching tournament.');
        }
      }}/>
    </label>
    {error && <p role="status">{error}</p>}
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
