import React, { useMemo, useState } from 'react';
import { Archive, Trophy, Search, Eye, Award, Sparkles, Calendar } from 'lucide-react';
import { CompetitionType, TimelineState } from '../types';
import {
  COMPETITION_META,
  getAllTournamentMatches,
  getTournamentHostIds,
} from '../engine/simulator';
import { getNationDisplayName } from '../data/nations';
import { NationFlag } from './NationFlag';

interface ArchiveGamesViewProps {
  state: TimelineState;
  onInspectTournament: (tournamentId: string) => void;
  onInspectNation: (nationId: string) => void;
}

export const ArchiveGamesView: React.FC<ArchiveGamesViewProps> = ({
  state,
  onInspectTournament,
  onInspectNation,
}) => {
  const [query, setQuery] = useState('');
  const [compFilter, setCompFilter] = useState<'ALL' | CompetitionType>('ALL');

  const tournaments = state.tournaments;
  const nations = state.nations;

  const availableTypes = useMemo(() => {
    const set = new Set<CompetitionType>();
    for (const t of tournaments) set.add(t.type);
    return Array.from(set);
  }, [tournaments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...tournaments]
      .reverse()
      .filter((t) => {
        if (compFilter !== 'ALL' && t.type !== compFilter) return false;
        if (!q) return true;
        const champName = t.championId
          ? getNationDisplayName(nations[t.championId], t.year).toLowerCase()
          : '';
        const hostNames = getTournamentHostIds(t)
          .map((hid) => getNationDisplayName(nations[hid], t.year).toLowerCase())
          .join(' ');
        const goldenBootName = t.goldenBoot?.playerName.toLowerCase() ?? '';
        return (
          String(t.year).includes(q) ||
          t.name.toLowerCase().includes(q) ||
          champName.includes(q) ||
          hostNames.includes(q) ||
          goldenBootName.includes(q)
        );
      });
  }, [tournaments, compFilter, query, nations]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2a3147] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#7c5cff]/40 bg-[#7c5cff]/15">
            <Archive className="h-5 w-5 text-[#9b82ff]" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">Archive Games</h2>
            <p className="text-xs text-[#8c95b2]">
              Browse every completed tournament, group table, qualification round, knockout bracket, and fixture from past years.
            </p>
          </div>
        </div>
        <span className="rounded-md border border-[#2a3147] bg-[#141724] px-3 py-1.5 font-mono-num text-xs font-bold text-[#c5b8ff]">
          {tournaments.length} Completed Tournament{tournaments.length === 1 ? '' : 's'}
        </span>
      </div>

      {tournaments.length === 0 ? (
        <div className="fm-panel flex flex-col items-center justify-center rounded-lg p-12 text-center">
          <Archive className="mb-3 h-10 w-10 text-[#707999]" />
          <h3 className="text-sm font-bold text-white">No Archived Tournaments Yet</h3>
          <p className="mt-1 max-w-md text-xs text-[#8c95b2]">
            Finish a tournament in the Tournament Hub or advance time with <strong className="text-amber-300">+12Y</strong> / <strong className="text-white">Next Year</strong> to record completed tournaments and all their fixtures here.
          </p>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#707999]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by year, tournament, champion, host, or Golden Boot..."
                className="w-full rounded-md border border-[#2a3147] bg-[#141724] py-2 pl-9 pr-3 text-xs text-white placeholder-[#707999] focus:border-[#7c5cff] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter Archive by Competition"
              value={compFilter}
              onChange={(e) => setCompFilter(e.target.value as 'ALL' | CompetitionType)}
              className="rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
            >
              <option value="ALL">All Competitions ({tournaments.length})</option>
              {availableTypes.map((ct) => (
                <option key={ct} value={ct}>
                  {COMPETITION_META[ct]?.label ?? ct}
                </option>
              ))}
            </select>
          </div>

          {/* Archive Cards */}
          <div className="grid gap-3.5 md:grid-cols-2">
            {filtered.map((t) => {
              const hostIds = getTournamentHostIds(t);
              const champ = t.championId ? nations[t.championId] : null;
              const runnerUp = t.runnerUpId ? nations[t.runnerUpId] : null;
              const totalMatches = getAllTournamentMatches(t, true).length;

              return (
                <div
                  key={t.id}
                  className="fm-panel flex flex-col justify-between rounded-lg p-4 transition hover:border-[#7c5cff]/60"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#7c5cff]/20 px-2 py-0.5 font-mono-num text-xs font-bold text-[#c5b8ff]">
                          {t.year}
                        </span>
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          DONE
                        </span>
                        <span className="text-[11px] font-semibold text-[#8c95b2]">
                          {COMPETITION_META[t.type]?.shortLabel ?? t.type}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#8c95b2]">
                        <Calendar className="h-3 w-3" />
                        {totalMatches} matches
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-extrabold text-white">{t.name}</h3>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8c95b2]">
                      <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                      {hostIds.map((hid, idx) => (
                        <button
                          key={hid}
                          type="button"
                          onClick={() => onInspectNation(hid)}
                          className="inline-flex items-center gap-1 text-[#c3cbe0] hover:text-white"
                        >
                          {idx > 0 && <span className="text-[#707999]">/</span>}
                          <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                          <span>{getNationDisplayName(nations[hid], t.year)}</span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2 text-xs">
                      {champ ? (
                        <button
                          type="button"
                          onClick={() => onInspectNation(champ.id)}
                          className="inline-flex items-center gap-1.5 font-bold text-amber-300 hover:text-amber-200"
                        >
                          <Trophy className="h-3.5 w-3.5 text-amber-400" />
                          <NationFlag nation={champ} year={t.year} size="xs" />
                          <span>{getNationDisplayName(champ, t.year)}</span>
                        </button>
                      ) : (
                        <span className="text-[#8c95b2]">Completed</span>
                      )}
                      {runnerUp && (
                        <button
                          type="button"
                          onClick={() => onInspectNation(runnerUp.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#8c95b2] hover:text-white"
                        >
                          <span>def.</span>
                          <NationFlag nation={runnerUp} year={t.year} size="xs" />
                          <span>{getNationDisplayName(runnerUp, t.year)}</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2 text-[10px]">
                      {t.goldenBoot && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-amber-200">
                          <Award className="h-3 w-3 text-amber-400" />
                          {t.goldenBoot.playerName} ({t.goldenBoot.goals}G)
                        </span>
                      )}
                      {t.goldenBall && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                          <Sparkles className="h-3 w-3 text-emerald-400" />
                          {t.goldenBall.playerName}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectTournament(t.id)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#2a3147] bg-[#20263a] px-3 py-2 text-xs font-bold text-[#c5b8ff] transition hover:border-[#7c5cff] hover:bg-[#7c5cff] hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Fixtures, Tables &amp; Results
                  </button>
                </div>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="fm-panel rounded-lg p-8 text-center text-xs text-[#8c95b2]">
              No archived tournaments match your filter.
            </div>
          )}
        </>
      )}
    </div>
  );
};
