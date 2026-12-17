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
    const q = query.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q) ||
      m.formula.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 text-[#9b82ff]" />
          <div>
            <h2 className="text-sm font-bold text-white">
              Simulation Metrics, Equations &amp; Engine Reference
            </h2>
            <p className="text-xs text-[#8c95b2]">
              Exact mathematical definition of every rating, match statistic, player OVR, and voting
              weight used in Chronicle Pitch.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#707999]" />
          <input
            type="text"
            placeholder="Search metrics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-3 text-xs text-white focus:border-[#7c5cff] focus:outline-none"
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
                ? 'bg-[#7c5cff] text-white'
                : 'border border-[#2a3147] bg-[#181c2b] text-[#8c95b2] hover:text-white'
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
            className="flex flex-col justify-between rounded-lg border border-[#2a3147] bg-[#181c2b] p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-[#20263a] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9b82ff]">
                    {m.category.replace('_', ' ')}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold text-white">{m.name}</h3>
                </div>
                <span className="shrink-0 rounded border border-[#2a3147] bg-[#141724] px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                  {m.range}
                </span>
              </div>

              <div className="mt-2.5 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-2 font-mono-num text-[11px] text-amber-200">
                {m.formula}
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#c3cbe0]">{m.summary}</p>

              <ul className="mt-2.5 space-y-1 border-t border-[#2a3147] pt-2.5 text-[11px] text-[#8c95b2]">
                {m.details.map((d, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-[#7c5cff]">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            {m.liveSettingNote && (
              <div className="mt-3 rounded border border-[#7c5cff]/30 bg-[#7c5cff]/10 px-2.5 py-1.5 font-mono-num text-[11px] font-semibold text-[#c5b8ff]">
                {m.liveSettingNote(settings)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
