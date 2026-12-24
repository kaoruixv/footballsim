import { lazy, Suspense, useMemo, useState } from 'react';
import { ChevronDown, Globe2 } from 'lucide-react';
import type { TimelineState, Tournament } from '../types';
import { qualifiedTeams } from '../engine/qualifiedTeams';
import { NationFlag } from './NationFlag';

const QualificationMap = lazy(() => import('./WorldMapView').then(m => ({ default: m.WorldMapView })));

export function QualifiedTeams({ tournament, state, onInspectNation }: {
  tournament: Tournament;
  state: TimelineState;
  onInspectNation: (id: string) => void;
}) {
  const { nations } = state;
  const [mapOpen, setMapOpen] = useState(false);
  const teams = useMemo(() => qualifiedTeams(tournament, nations), [tournament, nations]);
  const zones = new Map(tournament.qualificationZones?.map(z => [z.id, z.name]));
  const sections = new Map<string, string[]>();
  for (const r of teams) {
    const label = r.kind === 'Host' ? 'Hosts' : r.kind === 'Playoff' ? 'Playoff winners'
      : r.kind === 'Direct' ? zones.get(r.zoneId ?? '') ?? 'Qualified' : r.kind;
    if (!sections.has(label)) sections.set(label, []);
    sections.get(label)!.push(r.nationId);
  }
  const name = (id: string) => nations[id]?.name ?? id;
  const remaining = tournament.teamCount - teams.length;
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <details className="group min-w-0 rounded-lg border border-line bg-inset text-xs">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 font-semibold text-heading">
          Qualified teams
          <span aria-live="polite" className="font-mono-num text-emerald-ink">{teams.length} / {tournament.teamCount}</span>
          <span className="hidden h-1.5 max-w-48 flex-1 overflow-hidden rounded-full bg-emerald-500/15 sm:block" aria-hidden>
            <span className="block h-full rounded-full bg-emerald-500" style={{width: teams.length / tournament.teamCount * 100 + '%'}} />
          </span>
          <span className="ml-auto font-normal text-muted">{remaining ? remaining + (remaining === 1 ? ' place left' : ' places left') : 'Field complete'}</span>
          <ChevronDown className="h-4 w-4 text-muted group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-3 border-t border-line px-3 py-3">
          {!teams.length && <p className="text-muted">No team has secured a finals place yet.</p>}
          {[...sections].map(([label, ids]) => (
            <section key={label}>
              <h4 className="mb-1.5 font-semibold text-muted">{label} · {ids.length}</h4>
              <ul className="grid gap-x-3 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {ids.sort((a,b) => name(a).localeCompare(name(b))).map(id => (
                  <li key={id} className="flex items-center gap-2 font-medium text-heading">
                    <NationFlag nation={nations[id]} year={tournament.year} size="xs" />
                    {name(id)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </details>
      <button type="button" aria-expanded={mapOpen} aria-controls="qualification-map" onClick={() => setMapOpen(open => !open)}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-semibold text-accent-ink hover:border-accent aria-expanded:bg-accent/10">
        <Globe2 className="h-4 w-4" aria-hidden /> Qualification map
      </button>
      {mapOpen && <section id="qualification-map" aria-label="Qualification map" className="col-span-full min-w-0 rounded-lg border border-line bg-inset p-2.5">
        <Suspense fallback={<p className="text-xs text-muted">Loading map…</p>}>
          <QualificationMap qualificationOnly state={state} initialTournamentId={tournament.id} onInspectNation={onInspectNation} />
        </Suspense>
      </section>}
    </div>
  );
}
