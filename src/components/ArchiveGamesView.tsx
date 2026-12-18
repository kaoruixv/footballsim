import React, { useMemo, useState } from 'react';
import { Archive, Trophy, Search, Eye, Award, Sparkles, Calendar, Users, Swords } from 'lucide-react';
import { CompetitionType, Match, TimelineState, Tournament } from '../types';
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
  const [tab, setTab] = useState<'TOURNAMENTS' | 'SCORERS' | 'H2H'>('TOURNAMENTS');
  const [h2hHomeId, setH2hHomeId] = useState<string>('brazil');
  const [h2hAwayId, setH2hAwayId] = useState<string>('argentina');

  const tournaments = state.tournaments;
  const nations = state.nations;

  const allSaveTournaments = useMemo(() => {
    const list: Tournament[] = [...tournaments, ...(state.ongoingTournaments ?? [])];
    if (state.activeTournament) list.push(state.activeTournament);
    return list;
  }, [tournaments, state.ongoingTournaments, state.activeTournament]);

  const careerScorers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; nationId: string; goals: number; assists: number; motm: number }
    >();
    const bump = (nationId: string | undefined, name: string | undefined, field: 'goals' | 'assists' | 'motm') => {
      if (!nationId || !name) return;
      const key = `${nationId}::${name.trim().toLowerCase()}`;
      const cur = map.get(key) ?? { name: name.trim(), nationId, goals: 0, assists: 0, motm: 0 };
      cur[field] += 1;
      map.set(key, cur);
    };
    for (const t of allSaveTournaments) {
      for (const m of getAllTournamentMatches(t)) {
        if (!m.played) continue;
        for (const g of m.goals ?? []) {
          bump(g.teamId, g.scorerName, 'goals');
          if (g.assistName) bump(g.teamId, g.assistName, 'assists');
        }
        if (m.stats?.manOfTheMatch?.teamId && m.stats.manOfTheMatch.name) {
          bump(m.stats.manOfTheMatch.teamId, m.stats.manOfTheMatch.name, 'motm');
        }
      }
    }
    return [...map.values()]
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.motm - a.motm)
      .slice(0, 60);
  }, [allSaveTournaments]);

  const nationList = useMemo(
    () => Object.values(nations).sort((a, b) => a.name.localeCompare(b.name)),
    [nations]
  );

  const h2hData = useMemo(() => {
    if (!h2hHomeId || !h2hAwayId || h2hHomeId === h2hAwayId) {
      return { meetings: [] as { t: Tournament; m: Match }[], wA: 0, d: 0, wB: 0, gfA: 0, gfB: 0 };
    }
    const meetings: { t: Tournament; m: Match }[] = [];
    let wA = 0;
    let d = 0;
    let wB = 0;
    let gfA = 0;
    let gfB = 0;
    for (const t of allSaveTournaments) {
      for (const m of getAllTournamentMatches(t)) {
        if (!m.played || m.homeScore === null || m.awayScore === null) continue;
        const isDirect = m.homeId === h2hHomeId && m.awayId === h2hAwayId;
        const isFlipped = m.homeId === h2hAwayId && m.awayId === h2hHomeId;
        if (!isDirect && !isFlipped) continue;
        meetings.push({ t, m });
        const sA = isDirect ? m.homeScore : m.awayScore;
        const sB = isDirect ? m.awayScore : m.homeScore;
        gfA += sA;
        gfB += sB;
        if (sA > sB) wA++;
        else if (sB > sA) wB++;
        else d++;
      }
    }
    meetings.sort((a, b) => (b.m.matchYear ?? b.t.year) - (a.m.matchYear ?? a.t.year));
    return { meetings, wA, d, wB, gfA, gfB };
  }, [allSaveTournaments, h2hHomeId, h2hAwayId]);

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
        <div className="flex flex-wrap items-center gap-2">
          {(['TOURNAMENTS', 'SCORERS', 'H2H'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                tab === k
                  ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                  : 'border-[#2a3147] bg-[#141724] text-[#8c95b2] hover:text-white'
              }`}
            >
              {k === 'TOURNAMENTS' && <Archive className="h-3.5 w-3.5" />}
              {k === 'SCORERS' && <Users className="h-3.5 w-3.5" />}
              {k === 'H2H' && <Swords className="h-3.5 w-3.5" />}
              {k === 'TOURNAMENTS'
                ? `Tournaments (${tournaments.length})`
                : k === 'SCORERS'
                  ? `All-Time Scorers (${careerScorers.length})`
                  : 'Head-to-Head'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'SCORERS' ? (
        careerScorers.length === 0 ? (
          <div className="fm-panel rounded-lg p-10 text-center text-xs text-[#8c95b2]">
            No goals recorded in this timeline yet. Simulate matches to build career international stats.
          </div>
        ) : (
          <div className="fm-panel overflow-hidden rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2a3147] bg-[#141724] text-[11px] uppercase tracking-wider text-[#8c95b2]">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Player</th>
                  <th className="px-4 py-2.5">Nation</th>
                  <th className="px-4 py-2.5 text-right">Goals</th>
                  <th className="px-4 py-2.5 text-right">Assists</th>
                  <th className="px-4 py-2.5 text-right">MOTM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22283c]">
                {careerScorers.map((p, idx) => (
                  <tr key={`${p.nationId}_${p.name}_${idx}`} className="hover:bg-[#1a1f32]">
                    <td className="px-4 py-2 font-mono-num text-[#707999]">{idx + 1}</td>
                    <td className="px-4 py-2 font-bold text-white">{p.name}</td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => onInspectNation(p.nationId)}
                        className="inline-flex items-center gap-1.5 text-[#c8cfe6] hover:text-white"
                      >
                        <NationFlag nation={nations[p.nationId]} year={state.currentYear} size="xs" />
                        <span>{nations[p.nationId]?.name ?? p.nationId}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2 text-right font-mono-num font-extrabold text-emerald-300">
                      {p.goals}
                    </td>
                    <td className="px-4 py-2 text-right font-mono-num text-[#a9b3d1]">{p.assists}</td>
                    <td className="px-4 py-2 text-right font-mono-num text-amber-300">{p.motm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === 'H2H' ? (
        <div className="space-y-4">
          <div className="fm-panel flex flex-wrap items-center gap-3 rounded-lg p-4">
            <select
              aria-label="Head-to-Head Nation A"
              value={h2hHomeId}
              onChange={(e) => setH2hHomeId(e.target.value)}
              className="flex-1 min-w-[180px] rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2 text-xs font-semibold text-white"
            >
              {nationList.map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
            <span className="text-xs font-bold text-[#8c95b2]">vs</span>
            <select
              aria-label="Head-to-Head Nation B"
              value={h2hAwayId}
              onChange={(e) => setH2hAwayId(e.target.value)}
              className="flex-1 min-w-[180px] rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2 text-xs font-semibold text-white"
            >
              {nationList.map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
          </div>
          <div className="fm-panel rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3147] pb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <NationFlag nation={nations[h2hHomeId]} year={state.currentYear} size="sm" />
                <span>{nations[h2hHomeId]?.name}</span>
                <span className="font-mono-num text-emerald-300">{h2hData.wA}</span>
                <span className="text-[#707999]">–</span>
                <span className="font-mono-num text-[#a9b3d1]">{h2hData.d}</span>
                <span className="text-[#707999]">–</span>
                <span className="font-mono-num text-sky-300">{h2hData.wB}</span>
                <span>{nations[h2hAwayId]?.name}</span>
                <NationFlag nation={nations[h2hAwayId]} year={state.currentYear} size="sm" />
              </div>
              <div className="font-mono-num text-xs text-[#8c95b2]">
                {h2hData.meetings.length} Meetings · Goals {h2hData.gfA}–{h2hData.gfB}
              </div>
            </div>
            {h2hData.meetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8c95b2]">No competitive meetings recorded between these nations in this save yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#22283c]">
                {h2hData.meetings.map(({ t, m }) => (
                  <div key={`${t.id}_${m.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span className="text-[#8c95b2]">
                      <strong className="text-white">{m.matchYear ?? t.year}</strong> · {t.name} ({m.stage})
                    </span>
                    <button
                      onClick={() => onInspectTournament(t.id)}
                      className="font-mono-num font-bold text-white hover:text-[#9b82ff]"
                    >
                      {(m.homeId && nations[m.homeId]?.name) || m.homeId || 'TBD'} {m.homeScore}–{m.awayScore}{' '}
                      {(m.awayId && nations[m.awayId]?.name) || m.awayId || 'TBD'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tournaments.length === 0 ? (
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
