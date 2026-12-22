import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { RankingSnapshot } from '../types';

export function NationRankingChart({ history, current, nationId }: {
  history: RankingSnapshot[]; current: RankingSnapshot; nationId: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const snapshots = [...history.filter(s => s.year < current.year), current];
  const points = snapshots.flatMap(s => s.ranks[nationId] ? [{year:s.year,rank:s.ranks[nationId]}] : []);
  const active = points.find(p => p.year === selected) ?? points.at(-1);
  const best = points.length ? Math.min(...points.map(p=>p.rank)) : null;
  const maxRank = Math.max(10, ...points.map(p=>p.rank));
  const first = points[0]?.year ?? current.year;
  const last = current.year;
  const x = (y:number) => 44 + 490 * (y-first)/Math.max(1,last-first);
  const y = (r:number) => 15 + 145 * (r-1)/(maxRank-1);
  const ticks = [...new Set([1,Math.round(maxRank/2),maxRank])];
  // Never connect across inactive or unrecorded seasons.
  const path = points.map((p,i) => (i && p.year===points[i-1].year+1?'L':'M')+x(p.year)+','+y(p.rank)).join(' ');
  return <section className="mt-4 rounded-md border border-line bg-inset p-3">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted"><TrendingUp className="h-3.5 w-3.5 text-accent-ink"/> FIFA Ranking Trajectory</h3>
      <span className="text-xs font-semibold text-emerald-ink">{current.ranks[nationId] ? 'Current #'+current.ranks[nationId] : 'Currently unranked'}{best!==null?' · Best #'+best:''}</span>
    </div>
    {points.length ? <>
      <svg role="img" aria-label="World ranking by year in this simulated timeline; rank one is at the top" viewBox="0 0 560 190" className="w-full overflow-visible text-muted">
        {ticks.map(rank=><g key={rank}><line x1="44" x2="534" y1={y(rank)} y2={y(rank)} stroke="currentColor" opacity=".2"/><text x="37" y={y(rank)+4} textAnchor="end" fill="currentColor" fontSize="11">#{rank}</text></g>)}
        <path d={path} fill="none" stroke="currentColor" className="text-accent-ink" strokeWidth="2.5" strokeLinejoin="round"/>
        {points.map(p=><circle key={p.year} cx={x(p.year)} cy={y(p.rank)} r={p.year===active?.year?5:2.5} fill="currentColor" className="text-accent-ink" onPointerEnter={()=>setSelected(p.year)}><title>{p.year}: #{p.rank}</title></circle>)}
        {first!==last&&<text x="44" y="183" textAnchor="start" fill="currentColor" fontSize="11">{first}</text>}
        <text x={first===last?44:534} y="183" textAnchor={first===last?'start':'end'} fill="currentColor" fontSize="11">{last}</text>
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <label className="flex items-center gap-2">Season <select value={active?.year} onChange={e=>setSelected(Number(e.target.value))} className="rounded border border-line bg-surface px-1.5 py-0.5 text-heading">{points.map(p=><option key={p.year} value={p.year}>{p.year}</option>)}</select></label>
        <strong className="text-heading">{active?.year}: #{active?.rank}</strong>
      </div>
    </> : <p className="text-xs text-muted">No recorded ranking for this association yet.</p>}
    <p className="mt-2 text-[10px] text-muted">Simulated FIFA points ranking, not official historical FIFA publications. Annual snapshots begin when this feature is available in your save; missing seasons are not invented.</p>
  </section>;
}
