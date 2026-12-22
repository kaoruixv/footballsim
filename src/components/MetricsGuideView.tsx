import {modelVersion} from '../engine/metrics';
import React, { useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { METRICS_GUIDE, MetricDoc } from '../data/metricsGuide';
import { SimSettings } from '../types';

interface MetricsGuideViewProps {
  settings: SimSettings;
}

export const MetricsGuideView: React.FC<MetricsGuideViewProps> = ({ settings }) => {
  const [cat, setCat] = useState<'ALL' | MetricDoc['category']>('ALL');
  const [query, setQuery] = useState('');

  const filtered = METRICS_GUIDE.filter((m) => {
    if (cat !== 'ALL' && m.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q) ||
      m.formula.toLowerCase().includes(q)
    );
  });

  return (
    <div className="metrics-guide space-y-4 p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 text-accent-ink" />
          <div>
            <h2 className="text-sm font-bold text-heading">
              Simulation Metrics, Equations &amp; Engine Reference
            </h2>
            <p className="text-xs text-muted">
              Model {modelVersion} · Worked examples use the current engine. Other descriptions summarize the rules. Earlier matches retain their original values.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" />
          <input aria-label="Search metrics"
            type="text"
            placeholder="Search metrics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-line bg-canvas py-1.5 pl-8 pr-3 text-xs text-heading focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['ALL', 'All Metrics'],
            ['RATINGS', 'Elo Ratings'],
            ['MATCH_ENGINE', 'Match & Stats'],
            ['PLAYERS', 'Players & Awards'],
            ['GOVERNANCE', 'Voting & FIFA Sync'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setCat(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              cat === id
                ? 'bg-accent text-white'
                : 'border border-line bg-surface text-muted hover:text-heading'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((m) => (
          <div
            key={m.id}
            className="flex flex-col justify-between rounded-lg border border-line bg-surface p-4"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-raised px-2 py-0.5 text-[10px] font-bold uppercase text-accent-ink">
                    {m.category.replace('_', ' ')}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold text-heading">{m.name}</h3>
                </div>
                <span className="max-w-full break-words rounded border border-line bg-inset px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-ink">
                  {m.range}
                </span>
              </div>

              <div className="mt-2.5 break-words rounded-md border border-line bg-canvas px-3 py-2 font-mono-num text-[11px] text-amber-ink">
                {m.formula}
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-ink">{m.summary}</p>

              <ul className="mt-2.5 space-y-1 border-t border-line pt-2.5 text-[11px] text-muted">
                {m.details.map((d, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent-ink">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            {m.liveSettingNote && (
              <div className="mt-3 rounded border border-accent/30 bg-accent/10 px-2.5 py-1.5 font-mono-num text-[11px] font-semibold text-accent-ink">
                {m.liveSettingNote(settings)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
