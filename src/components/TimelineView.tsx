import {CompetitionLogo} from './CompetitionLogo';
import {WorkshopHistory} from '../workshop/Entry'
import React from 'react';
import { Trophy, ScrollText, Eye } from 'lucide-react';
import { CompetitionType, TimelineState } from '../types';
import { COMPETITION_META } from '../engine/simulator';
import { NationFlag } from './NationFlag';

interface TimelineViewProps {
  timelineId?: string;
  state: TimelineState;
  onInspectNation: (nationId: string) => void;
  onInspectTournament: (tournamentId: string) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  state, timelineId,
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
      <WorkshopHistory kind="national" id={timelineId}/>
      <section className="rounded-lg border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-ink" />
            <h2 className="text-sm font-bold text-heading">Alternate History Trophy Cabinet</h2>
          </div>
          <span className="font-mono-num text-xs text-muted">
            {state.tournaments.length} tournaments recorded
          </span>
        </div>

        {trophyLeaders.length === 0 ? (
          <div className="rounded-md border border-dashed border-line py-8 text-center text-xs text-muted">
            Complete a tournament or advance a year on the international timeline to see trophy winners here.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {trophyLeaders.slice(0, 12).map(({ nation, total }, idx) => (
              <button
                key={nation.id}
                onClick={() => onInspectNation(nation.id)}
                className={`rounded-md border p-3 text-left transition hover:border-accent ${
                  idx === 0
                    ? 'border-amber-500/50 bg-surface'
                    : 'border-line bg-inset'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <NationFlag nation={nation} year={state.currentYear} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-heading">{nation.name}</div>
                      {!nation.active && (
                        <span className="text-[10px] text-rose-ink">
                          Dissolved {nation.dissolvedYear ?? ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono-num text-base font-extrabold text-amber-ink">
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
                        className="rounded bg-raised px-1.5 py-0.5 font-semibold text-amber-ink"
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

      <section className="rounded-lg border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 border-b border-line pb-2.5">
          <ScrollText className="h-4 w-4 text-accent-ink" />
          <h2 className="text-sm font-bold text-heading">Historical Chronicle</h2>
        </div>

        <div className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-raised">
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
                    ? 'border-amber-500/30 bg-surface'
                    : isTourn
                      ? 'border-emerald-500/30 bg-inset'
                      : isVote
                        ? 'border-accent/40 bg-surface'
                        : 'border-line bg-inset'
                }`}
              >
                <span
                  className={`absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-line ${
                    isEvent
                      ? 'bg-amber-400'
                      : isTourn
                        ? 'bg-emerald-400'
                        : isVote
                          ? 'bg-accent'
                          : 'bg-sky-400'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-amber-ink">
                      {entry.year}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        isEvent
                          ? 'bg-amber-500/20 text-amber-ink'
                          : isTourn
                            ? 'bg-emerald-500/20 text-emerald-ink'
                            : isVote
                              ? 'bg-accent/25 text-accent-ink'
                              : 'bg-sky-500/20 text-sky-ink'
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
                    <h3 className="text-xs font-bold text-heading"><CompetitionLogo code={entry.competitionType} size={20}/>{entry.title}</h3>
                  </div>
                  {champ && (
                    <button
                      onClick={() => onInspectNation(champ.id)}
                      className="flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-ink hover:bg-amber-500/20"
                    >
                      <NationFlag nation={champ} year={entry.year} size="xs" />
                      <span>{champ.name}</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink">{entry.summary}</p>
                {entry.highlights && entry.highlights.length > 0 && (
                  <ul className="mt-2 space-y-0.5 border-t border-line pt-2 text-[11px] text-muted">
                    {entry.highlights.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                )}
                {linkedTournament && (
                  <div className="mt-2.5 pt-1">
                    <button
                      onClick={() => onInspectTournament(linkedTournament.id)}
                      className="inline-flex items-center gap-1.5 rounded border border-line bg-raised px-2.5 py-1 text-[11px] font-bold text-accent-ink transition hover:border-accent hover:text-heading"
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
