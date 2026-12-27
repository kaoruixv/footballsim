import {useColumnSort} from './ColumnSort'
import React, { useMemo, useState } from 'react';
import { BarChart3, Search } from 'lucide-react';
import { Confederation, TimelineState } from '../types';
import {
  computeFifaRankingScores,
  computeNationPrestige,
  computeUefaCoefficient40_40_20,
  getEffectiveConfederation,
} from '../engine/simulator';
import { NationFlag } from './NationFlag';

interface WorldRankingsViewProps {
  state: TimelineState;
  onInspectNation: (nationId: string) => void;
}

export const WorldRankingsView: React.FC<WorldRankingsViewProps> = ({
  state,
  onInspectNation,
}) => {
  const [fullTable,setFullTable]=useState(false);
  const [confFilter, setConfFilter] = useState<Confederation | 'ALL'>('ALL');
  const [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'ELO' | 'FIFA' | 'UEFA_COEFF' | 'PRESTIGE'>('ELO');

  const completedList = useMemo(
    () =>
      state.tournaments,
    [state.tournaments]
  );

  const fifaScores = useMemo(
    () => computeFifaRankingScores(state.nations, state.currentYear, state.tournaments),
    [state.nations, state.currentYear, state.tournaments]
  );
  const uefaCoeff = useMemo(
    () => computeUefaCoefficient40_40_20(state.nations, state.currentYear, state.tournaments),
    [state.nations, state.currentYear, state.tournaments]
  );

  const nations = useMemo(() => Object.values(state.nations), [state.nations]);
  const query=search.trim().toLowerCase();
  const rankedNations = useMemo(() => {
    const list = nations
      .filter((n) => (showInactive ? true : n.active))
      .filter((n) =>
        sortBy === 'UEFA_COEFF'
          ? getEffectiveConfederation(n, state.currentYear) === 'UEFA'
          : confFilter === 'ALL'
            ? true
            : getEffectiveConfederation(n, state.currentYear) === confFilter
      )
      .filter((n) =>
        query
          ? n.name.toLowerCase().includes(query) ||
            n.code.toLowerCase().includes(query)
          : true
      )
      .map((nat) => ({
        nat,
        prestige: computeNationPrestige(nat, state.currentYear, completedList),
        fifaPts: fifaScores.scores[nat.id] ?? Math.round(nat.elo),
        uefaPts: uefaCoeff.scores[nat.id] ?? 0,
      }));

    list.sort((a, b) => {
      if (sortBy === 'PRESTIGE') {
        return b.prestige - a.prestige || b.nat.elo - a.nat.elo;
      }
      if (sortBy === 'FIFA') {
        return b.fifaPts - a.fifaPts || b.nat.elo - a.nat.elo || a.nat.id.localeCompare(b.nat.id);
      }
      if (sortBy === 'UEFA_COEFF') {
        return b.uefaPts - a.uefaPts || b.nat.elo - a.nat.elo;
      }
      return b.nat.elo - a.nat.elo || b.prestige - a.prestige;
    });
    return list;
  }, [nations, showInactive, confFilter, search, sortBy, state.currentYear, completedList, fifaScores, uefaCoeff]);

  const order=useColumnSort(rankedNations,[(r,i)=>i,r=>r.nat.name,r=>r.nat.code,r=>getEffectiveConfederation(r.nat,state.currentYear),r=>r.nat.foundedYear??r.nat.fifaJoinYear,r=>r.nat.titles.WORLD_CUP,r=>(Object.values(r.nat.titles) as number[]).reduce((a,b)=>a+b,0),r=>r.prestige,r=>r.fifaPts,r=>r.uefaPts,r=>r.nat.elo]);
  return (
    <div className="space-y-4 p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-accent-ink" />
          <div>
            <h2 className="text-sm font-bold text-heading">
              {state.currentYear}{' '}
              {sortBy === 'PRESTIGE'
                ? 'FIFA World Prestige Rankings'
                : sortBy === 'FIFA'
                  ? 'FIFA World Ranking Points'
                  : sortBy === 'UEFA_COEFF'
                    ? 'UEFA National Team Coefficient (40/40/20)'
                    : 'FIFA World Elo Rankings'}{' '}
              ({rankedNations.length} Nations)
            </h2>
            <p className="text-xs text-muted">
              {sortBy === 'UEFA_COEFF'
                ? 'UEFA only. Switch ranking to restore the prior region. 40% latest cycle + 40% prior World Cup + 20% prior Euro average ranking points per game.'
                : `Live Elo includes ongoing games. Ranking history and prestige use completed editions. Select a nation to view its record.`}
            </p>
            {state.currentYear>=2027 && sortBy==='ELO' && <details className="mt-1 text-xs text-muted">
              <summary className="cursor-pointer">How 2027 starting ratings work</summary>
              New timelines from 2027 use the <a className="underline" target="_blank" rel="noreferrer"
                href="https://www.international-football.net/elo-ratings-table?day=19&month=12&year=2026">19 December 2026 Elo table</a> as an estimate.
              Ratings below 1,100 and above 2,100 are compressed to fit the game. Starts vary by up to 12 points.
              Existing timelines keep their results and follow the annual drift settings.
            </details>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              aria-label="Search rankings by nation or code" placeholder="Search nation or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-line bg-canvas py-1.5 pl-8 pr-2.5 text-xs text-heading focus:border-accent focus:outline-none"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="accent-[#7c5cff]"
            />
            Include inactive ({nations.filter((n) => !n.active).length})
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as const).map((c) => (
            <button
              key={c}
              disabled={sortBy==='UEFA_COEFF'&&c!=='UEFA'}
              aria-pressed={sortBy==='UEFA_COEFF'?c==='UEFA':confFilter===c}
              onClick={()=>setConfFilter(c)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                (sortBy==='UEFA_COEFF'?c==='UEFA':confFilter===c)
                  ? 'bg-accent text-white'
                  : 'border border-line bg-surface text-muted hover:text-heading'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-line bg-surface p-0.5 text-xs">
          <span className="px-2 text-[10px] font-semibold uppercase text-muted">Sort:</span>
          <button
            onClick={()=>{order.reset();setSortBy('ELO')}}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'ELO' ? 'bg-accent text-white' : 'text-muted hover:text-white'
            }`}
          >
            Elo
          </button>
          <button
            onClick={()=>{order.reset();setSortBy('FIFA')}}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'FIFA' ? 'bg-sky-500 text-slate-950' : 'text-muted hover:text-white'
            }`}
          >
            FIFA Pts
          </button>
          <button
            onClick={()=>{order.reset();setSortBy('UEFA_COEFF')}}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'UEFA_COEFF' ? 'bg-indigo-500 text-heading' : 'text-muted hover:text-heading'
            }`}
          >
            UEFA Coeff
          </button>
          <button
            onClick={()=>{order.reset();setSortBy('PRESTIGE')}}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'PRESTIGE' ? 'bg-amber-500 text-slate-950' : 'text-muted hover:text-white'
            }`}
          >
            Prestige
          </button>
        </div>
      </div>

      <button className="fm-btn md:hidden" aria-expanded={fullTable} onClick={()=>setFullTable(!fullTable)}>
        {fullTable?'Compact rankings':'Show all columns'}
      </button>
      <div className="rank-list overflow-hidden rounded-lg border border-line bg-surface" data-sort={sortBy} data-full={fullTable}>
        <div role="region" aria-label="Rankings table" tabIndex={0} className="max-h-[68vh] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-line bg-inset text-[10px] font-bold uppercase text-muted">
              <tr>
                {order.header('Rk',0,'px-3 py-2.5','ascending')}
                {order.header('Nation',1,'px-3 py-2.5')}
                {order.header('Code',2,'px-2 py-2.5')}
                {order.header('Conf',3,'px-2 py-2.5')}
                {order.header('FIFA Affiliation',4,'px-2 py-2.5')}
                {order.header('WC',5,'px-2 py-2.5 text-center')}
                {order.header('All Titles',6,'px-2 py-2.5 text-center')}
                {order.header('Prestige',7,'px-2 py-2.5 text-right')}
                {sortBy === 'FIFA' && order.header('FIFA Pts',8,'px-2 py-2.5 text-right')}
                {sortBy === 'UEFA_COEFF' && order.header('UEFA Coeff',9,'px-2 py-2.5 text-right')}
                {order.header('Elo',10,'px-3 py-2.5 text-right')}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {order.ordered.map(({row:{ nat, prestige, fifaPts, uefaPts }, index:i}) => {
                const totalTitles = (Object.values(nat.titles) as number[]).reduce((a, b) => a + b, 0);
                return (
                  <tr
                    key={nat.id}
                    onClick={() => onInspectNation(nat.id)}
                    className={`cursor-pointer transition hover:bg-raised ${
                      !nat.active ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-mono-num text-muted">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <NationFlag nation={nat} year={state.currentYear} size="xs" />
                        <button type="button" className="font-semibold text-heading hover:underline" aria-label={'View profile for '+nat.name}>{nat.name}</button>
                        {nat.isHistorical && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-ink">
                            HIST
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-2 font-mono-num text-muted">{nat.code}</td>
                    <td className="px-2 py-2 text-muted">
                      {getEffectiveConfederation(nat, state.currentYear)}
                    </td>
                    <td className="px-2 py-2 font-mono-num text-muted">
                      {nat.isHistorical
                        ? `${nat.foundedYear ?? nat.fifaJoinYear}–${nat.dissolvedYear ?? '?'}`
                        : nat.fifaJoinYear}
                    </td>
                    <td className="px-2 py-2 text-center font-mono-num text-amber-ink">
                      {nat.titles.WORLD_CUP > 0 ? nat.titles.WORLD_CUP : '–'}
                    </td>
                    <td className="px-2 py-2 text-center font-mono-num text-ink">
                      {totalTitles > 0 ? totalTitles : '–'}
                    </td>
                    <td className="px-2 py-2 text-right font-mono-num font-bold text-amber-ink">
                      {prestige}
                    </td>
                    {sortBy === 'FIFA' && (
                      <td className="px-2 py-2 text-right font-mono-num font-bold text-sky-ink">
                        {fifaPts}
                      </td>
                    )}
                    {sortBy === 'UEFA_COEFF' && (
                      <td className="px-2 py-2 text-right font-mono-num font-bold text-accent-ink">
                        {uefaPts.toLocaleString('en-US')}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right font-mono-num font-bold text-emerald-ink">
                      {nat.elo}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
