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
  const [confFilter, setConfFilter] = useState<Confederation | 'ALL'>('ALL');
  const [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'ELO' | 'FIFA' | 'UEFA_COEFF' | 'PRESTIGE'>('ELO');

  const completedList = useMemo(
    () =>
      state.activeTournament
        ? [...state.tournaments, state.activeTournament]
        : state.tournaments,
    [state.tournaments, state.activeTournament]
  );

  const fifaScores = useMemo(
    () => computeFifaRankingScores(state.nations, state.currentYear, state.tournaments),
    [state.nations, state.currentYear, state.tournaments]
  );
  const uefaCoeff = useMemo(
    () => computeUefaCoefficient40_40_20(state.nations, state.currentYear, state.tournaments),
    [state.nations, state.currentYear, state.tournaments]
  );

  const nations = Object.values(state.nations);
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
        search.trim()
          ? n.name.toLowerCase().includes(search.toLowerCase()) ||
            n.code.toLowerCase().includes(search.toLowerCase())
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
        return b.fifaPts - a.fifaPts || b.nat.elo - a.nat.elo;
      }
      if (sortBy === 'UEFA_COEFF') {
        return b.uefaPts - a.uefaPts || b.nat.elo - a.nat.elo;
      }
      return b.nat.elo - a.nat.elo || b.prestige - a.prestige;
    });
    return list;
  }, [nations, showInactive, confFilter, search, sortBy, state.currentYear, completedList, fifaScores, uefaCoeff]);

  return (
    <div className="space-y-4 p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#9b82ff]" />
          <div>
            <h2 className="text-sm font-bold text-white">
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
            <p className="text-xs text-[#8c95b2]">
              {sortBy === 'UEFA_COEFF'
                ? '40% latest cycle + 40% prior World Cup + 20% prior Euro average ranking points per game.'
                : `Click any nation row to open its ${state.currentYear} squad, historical record, and trophy cabinet.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
            <input
              type="text"
              placeholder="Search nation or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-2.5 text-xs text-white focus:border-[#7c5cff] focus:outline-none"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#8c95b2]">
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
              onClick={() => setConfFilter(c)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                confFilter === c
                  ? 'bg-[#7c5cff] text-white'
                  : 'border border-[#2a3147] bg-[#181c2b] text-[#8c95b2] hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-md border border-[#2a3147] bg-[#181c2b] p-0.5 text-xs">
          <span className="px-2 text-[10px] font-semibold uppercase text-[#707999]">Sort:</span>
          <button
            onClick={() => setSortBy('ELO')}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'ELO' ? 'bg-[#7c5cff] text-white' : 'text-[#8c95b2] hover:text-white'
            }`}
          >
            Elo
          </button>
          <button
            onClick={() => setSortBy('FIFA')}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'FIFA' ? 'bg-sky-500 text-slate-950' : 'text-[#8c95b2] hover:text-white'
            }`}
          >
            FIFA Pts
          </button>
          <button
            onClick={() => setSortBy('UEFA_COEFF')}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'UEFA_COEFF' ? 'bg-indigo-500 text-white' : 'text-[#8c95b2] hover:text-white'
            }`}
          >
            UEFA Coeff
          </button>
          <button
            onClick={() => setSortBy('PRESTIGE')}
            className={`rounded px-2.5 py-1 font-semibold transition ${
              sortBy === 'PRESTIGE' ? 'bg-amber-500 text-slate-950' : 'text-[#8c95b2] hover:text-white'
            }`}
          >
            Prestige
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#2a3147] bg-[#181c2b]">
        <div className="max-h-[68vh] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[#2a3147] bg-[#141724] text-[10px] font-bold uppercase text-[#707999]">
              <tr>
                <th className="px-3 py-2.5">Rk</th>
                <th className="px-3 py-2.5">Nation</th>
                <th className="px-2 py-2.5">Code</th>
                <th className="px-2 py-2.5">Conf</th>
                <th className="px-2 py-2.5">FIFA Affiliation</th>
                <th className="px-2 py-2.5 text-center">WC</th>
                <th className="px-2 py-2.5 text-center">All Titles</th>
                <th className="px-2 py-2.5 text-right">Prestige</th>
                {sortBy === 'FIFA' && <th className="px-2 py-2.5 text-right">FIFA Pts</th>}
                {sortBy === 'UEFA_COEFF' && <th className="px-2 py-2.5 text-right">UEFA Coeff</th>}
                <th className="px-3 py-2.5 text-right">Elo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#23293d]">
              {rankedNations.map(({ nat, prestige, fifaPts, uefaPts }, i) => {
                const totalTitles = (Object.values(nat.titles) as number[]).reduce((a, b) => a + b, 0);
                return (
                  <tr
                    key={nat.id}
                    onClick={() => onInspectNation(nat.id)}
                    className={`cursor-pointer transition hover:bg-[#20263a] ${
                      !nat.active ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-mono-num text-[#707999]">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <NationFlag nation={nat} year={state.currentYear} size="xs" />
                        <span className="font-semibold text-white">{nat.name}</span>
                        {nat.isHistorical && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                            HIST
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-2 font-mono-num text-[#8c95b2]">{nat.code}</td>
                    <td className="px-2 py-2 text-[#8c95b2]">
                      {getEffectiveConfederation(nat, state.currentYear)}
                    </td>
                    <td className="px-2 py-2 font-mono-num text-[#8c95b2]">
                      {nat.isHistorical
                        ? `${nat.foundedYear ?? nat.fifaJoinYear}–${nat.dissolvedYear ?? '?'}`
                        : nat.fifaJoinYear}
                    </td>
                    <td className="px-2 py-2 text-center font-mono-num text-amber-300">
                      {nat.titles.WORLD_CUP > 0 ? nat.titles.WORLD_CUP : '–'}
                    </td>
                    <td className="px-2 py-2 text-center font-mono-num text-[#c3cbe0]">
                      {totalTitles > 0 ? totalTitles : '–'}
                    </td>
                    <td className="px-2 py-2 text-right font-mono-num font-bold text-amber-300">
                      {prestige}
                    </td>
                    {sortBy === 'FIFA' && (
                      <td className="px-2 py-2 text-right font-mono-num font-bold text-sky-300">
                        {fifaPts}
                      </td>
                    )}
                    {sortBy === 'UEFA_COEFF' && (
                      <td className="px-2 py-2 text-right font-mono-num font-bold text-indigo-300">
                        {uefaPts.toLocaleString('en-US')}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right font-mono-num font-bold text-emerald-300">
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
