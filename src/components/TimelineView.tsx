import React from 'react';
import { Trophy, ScrollText, Eye } from 'lucide-react';
import { CompetitionType, TimelineState } from '../types';
import { COMPETITION_META } from '../engine/simulator';
import { NationFlag } from './NationFlag';

interface TimelineViewProps {
  state: TimelineState;
  onInspectNation: (nationId: string) => void;
  onInspectTournament: (tournamentId: string) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  state,
  onInspectNation,
  onInspectTournament,
}) => {
  const nations = Object.values(state.nations);

  const trophyLeaders = nations
    .map((n) => ({
      nation: n,
      total: (Object.values(n.titles) as number[]).reduce((a, b) => a + b, 0),
    }))
    .filter((item) => item.total > 0)
    .sort((a, b) => {
      if (b.nation.titles.WORLD_CUP !== a.nation.titles.WORLD_CUP) {
        return b.nation.titles.WORLD_CUP - a.nation.titles.WORLD_CUP;
      }
      return b.total - a.total;
    });

  const reversedChronicle = [...state.chronicle].reverse();

  return (
    <div className="space-y-4 p-4 lg:p-5">
      <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="mb-3 flex items-center justify-between border-b border-[#2a3147] pb-2.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Alternate History Trophy Cabinet</h2>
          </div>
          <span className="font-mono-num text-xs text-[#8c95b2]">
            {state.tournaments.length} tournaments recorded
          </span>
        </div>

        {trophyLeaders.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#2a3147] py-8 text-center text-xs text-[#707999]">
            No trophies lifted yet. Simulate a tournament in Tournament Hub or click{' '}
            <strong className="text-amber-300">+12Y</strong> in the top bar.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {trophyLeaders.slice(0, 12).map(({ nation, total }, idx) => (
              <button
                key={nation.id}
                onClick={() => onInspectNation(nation.id)}
                className={`rounded-md border p-3 text-left transition hover:border-[#7c5cff] ${
                  idx === 0
                    ? 'border-amber-500/50 bg-[#1c1b29]'
                    : 'border-[#2a3147] bg-[#141724]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <NationFlag nation={nation} year={state.currentYear} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-white">{nation.name}</div>
                      {!nation.active && (
                        <span className="text-[10px] text-rose-400">
                          Dissolved {nation.dissolvedYear ?? ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono-num text-base font-extrabold text-amber-300">
                    {total}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                  {(Object.keys(COMPETITION_META) as CompetitionType[]).map((comp) => {
                    const count = nation.titles[comp] ?? 0;
                    if (count === 0) return null;
                    const meta = COMPETITION_META[comp];
                    return (
                      <span
                        key={comp}
                        className="rounded bg-[#20263a] px-1.5 py-0.5 font-semibold text-amber-200"
                      >
                        {count} {meta.shortLabel}
                      </span>
                    );
                  })}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="mb-3 flex items-center gap-2 border-b border-[#2a3147] pb-2.5">
          <ScrollText className="h-4 w-4 text-[#9b82ff]" />
          <h2 className="text-sm font-bold text-white">Historical Chronicle</h2>
        </div>

        <div className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-[#2a3147]">
          {reversedChronicle.map((entry) => {
            const isEvent = entry.kind === 'EVENT';
            const isTourn = entry.kind === 'TOURNAMENT';
            const isVote = entry.kind === 'HOST_VOTE';
            const champ = entry.championId ? state.nations[entry.championId] : null;
            const linkedTournament = entry.tournamentId
              ? state.tournaments.find((t) => t.id === entry.tournamentId)
              : null;
            return (
              <div
                key={entry.id}
                className={`relative rounded-md border p-3.5 ${
                  isEvent
                    ? 'border-amber-500/30 bg-[#1c1b29]'
                    : isTourn
                      ? 'border-emerald-500/30 bg-[#141724]'
                      : isVote
                        ? 'border-[#7c5cff]/40 bg-[#18182b]'
                        : 'border-[#2a3147] bg-[#141724]'
                }`}
              >
                <span
                  className={`absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-[#181c2b] ${
                    isEvent
                      ? 'bg-amber-400'
                      : isTourn
                        ? 'bg-emerald-400'
                        : isVote
                          ? 'bg-[#7c5cff]'
                          : 'bg-sky-400'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-amber-300">
                      {entry.year}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        isEvent
                          ? 'bg-amber-500/20 text-amber-300'
                          : isTourn
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : isVote
                              ? 'bg-[#7c5cff]/25 text-[#c5b8ff]'
                              : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {isEvent
                        ? 'Geopolitics'
                        : isVote
                          ? 'Congress Vote'
                          : entry.competitionType
                            ? COMPETITION_META[entry.competitionType].shortLabel
                            : 'Timeline'}
                    </span>
                    <h3 className="text-xs font-bold text-white">{entry.title}</h3>
                  </div>
                  {champ && (
                    <button
                      onClick={() => onInspectNation(champ.id)}
                      className="flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                    >
                      <NationFlag nation={champ} year={entry.year} size="xs" />
                      <span>{champ.name}</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#c3cbe0]">{entry.summary}</p>
                {entry.highlights && entry.highlights.length > 0 && (
                  <ul className="mt-2 space-y-0.5 border-t border-[#23293d] pt-2 text-[11px] text-[#8c95b2]">
                    {entry.highlights.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                )}
                {linkedTournament && (
                  <div className="mt-2.5 pt-1">
                    <button
                      onClick={() => onInspectTournament(linkedTournament.id)}
                      className="inline-flex items-center gap-1.5 rounded border border-[#2a3147] bg-[#20263a] px-2.5 py-1 text-[11px] font-bold text-[#c5b8ff] transition hover:border-[#7c5cff] hover:text-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect All Matches, Tables, Scorers &amp; Stats
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
