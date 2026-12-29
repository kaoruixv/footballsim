import { venueLabel } from '../data/stadiums';
import React from 'react';
import { displayMatchVenue } from '../engine/matchVenue';
import { Match, Nation, Tournament } from '../types';
import {FixtureScoreline} from './FixtureScoreline';
import {NationEntityLink} from './NationEntityLink';
import { NationFlag } from './NationFlag';

interface MatchCardProps {
  match: Match;
  nations: Record<string, Nation>;
  year?: number;
  tournament?: Tournament;
  onClick?: () => void;
  onInspectNation?: (id:string)=>void;
  selected?: boolean;
  compact?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match: originalMatch,
  tournament,
  nations,
  year,
  onClick,
  onInspectNation,
  selected = false,
  compact = false,
}) => {
  const match=tournament?displayMatchVenue(originalMatch,tournament,nations):originalMatch;
  const home = match.homeId ? nations[match.homeId] : null;
  const away = match.awayId ? nations[match.awayId] : null;
  const homeWon = match.played && match.winnerId === match.homeId;
  const awayWon = match.played && match.winnerId === match.awayId;

  const homeGoals = (match.goals ?? []).filter((g) => g.teamId === match.homeId);
  const awayGoals = (match.goals ?? []).filter((g) => g.teamId === match.awayId);

  const KNOCKOUT_LABELS: Partial<Record<Match['stage'], string>> = {
    R128: 'Round of 128',
    R64: 'Round of 64',
    R32: 'Round of 32',
    R16: 'Round of 16',
    QF: 'Quarter-Final',
    SF: 'Semi-Final',
    THIRD: '3rd Place Play-Off',
    FINAL: 'Final',
  };

  const effectiveYear = match.matchYear ?? year;
  const stageTag =
    match.stage === 'QUAL'
      ? `${match.zoneName ?? 'Qualifiers'} · ${match.groupName ?? ''}${match.matchday ? ` · MD ${match.matchday}` : ''}${match.matchYear ? ` · ${match.matchYear}` : ''}`
      : match.stage === 'PLAYOFF'
        ? `${match.zoneName ?? 'Playoff'}${match.groupName ? ` · ${match.groupName}` : ''}${match.matchYear ? ` · ${match.matchYear}` : ''}`
        : match.stage === 'GROUP'
          ? `${match.groupName ?? 'Group'}${match.matchday ? ` · MD ${match.matchday}` : ''}${match.matchYear ? ` · ${match.matchYear}` : ''}`
          : `${KNOCKOUT_LABELS[match.stage] ?? match.stage}${match.matchYear ? ` · ${match.matchYear}` : ''}`;

  const open=home&&away?onClick:undefined;
  const score=<><span>{match.played ? `${match.homeScore} - ${match.awayScore}` : 'vs'}</span>
    {match.homePen !== null && match.homePen !== undefined && <span className="block text-[9px] font-semibold text-amber-ink">({match.homePen}-{match.awayPen}p)</span>}
    {match.decidedBy === 'REPLAY' && match.replayScore && <span className="block text-[9px] font-semibold text-sky-ink">(RPL {match.replayScore})</span>}</>
  const scoreClass="fixture-score min-w-[54px] rounded border border-line bg-canvas px-2 py-0.5 text-center font-mono-num text-xs font-extrabold text-heading";
  return (
    <div
      onClick={open}
      className={`fixture-tile w-full rounded-md border p-2.5 text-left transition ${
        selected
          ? 'border-accent bg-gradient-to-b from-raised to-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_12px_rgba(124,92,255,0.2)]'
          : match.isUpset
            ? 'border-amber-500/45 bg-gradient-to-b from-raised to-inset shadow-[inset_0_1px_0_rgba(251,191,36,0.08),0_4px_10px_rgba(0,0,0,0.4)] hover:border-amber-400'
            : 'fm-card hover:border-line'
      } ${open ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-muted">
        <span className="truncate font-semibold uppercase tracking-wider">{stageTag}</span>{match.legacyDetailsUnavailable?<span>Legacy player details unavailable</span>:match.stats?.teamOnly?<span>Team score only</span>:null}
        <div className="flex shrink-0 items-center gap-1">
          {match.predetermined&&<span className="font-semibold text-accent-ink">Predetermined · {match.predetermined.homeScore}–{match.predetermined.awayScore}</span>}
          {!match.predetermined && !match.played && home && away && onClick && <span className="font-semibold text-accent-ink">Watch or sim</span>}
          {(match.decidedBy && match.decidedBy !== 'REGULAR') || match.wentToExtraTime ? (
            <span className="rounded bg-raised px-1 py-0.5 font-mono-num text-[9px] text-ink">
              {match.decidedBy === 'GOLDEN_GOAL'
                ? 'GG'
                : match.decidedBy === 'SILVER_GOAL'
                  ? 'SG'
                  : match.decidedBy === 'REPLAY'
                    ? 'RPL'
                    : match.homePen !== null && match.homePen !== undefined
                      ? 'PEN'
                      : 'AET'}
            </span>
          ) : null}
          {match.isUpset && (
            <span className="rounded bg-amber-500/20 px-1 py-0.5 font-bold text-amber-ink">
              UPSET
            </span>
          )}
        </div>
      </div>

      <FixtureScoreline home={<NationEntityLink nation={home} inspect={onInspectNation}
          className={'flex min-w-0 items-center justify-end gap-1.5 text-xs '+(homeWon?'font-bold':'font-medium')}>
          <span className="truncate">{home?.name??'TBD'}</span><NationFlag nation={home} year={effectiveYear} size="xs"/>
        </NationEntityLink>}
        score={open?<button type="button" className={scoreClass} aria-label={'Open match: '+home!.name+' vs '+away!.name}
          onClick={event=>{event.stopPropagation();open()}}>{score}</button>:<span className={scoreClass}>{score}</span>}
        away={<NationEntityLink nation={away} inspect={onInspectNation}
          className={'flex min-w-0 items-center justify-start gap-1.5 text-xs '+(awayWon?'font-bold':'font-medium')}>
          <NationFlag nation={away} year={effectiveYear} size="xs"/><span className="truncate">{away?.name??'TBD'}</span>
        </NationEntityLink>}/>


      {match.played && !compact && (homeGoals.length > 0 || awayGoals.length > 0) && (
        <div className="mt-2 grid grid-cols-2 gap-3 border-t border-line pt-1.5 text-[10px] text-muted">
          <div className="space-y-0.5 text-right">
            {homeGoals.map((g, idx) => (
              <div key={idx} className="truncate">
                <span className={g.isReal ? 'font-semibold text-emerald-ink' : 'text-ink'}>
                  {g.teamOnly?'Team goal':g.scorerName}
                </span>{' '}
                <span className="font-mono-num text-muted">
                  {g.minute}&apos;{g.isPenalty ? '(P)' : g.isOwnGoal?' (OG)':''}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-0.5 text-left">
            {awayGoals.map((g, idx) => (
              <div key={idx} className="truncate">
                <span className="font-mono-num text-muted">
                  {g.minute}&apos;{g.isPenalty ? '(P)' : g.isOwnGoal?' (OG)':''}
                </span>{' '}
                <span className={g.isReal ? 'font-semibold text-sky-ink' : 'text-ink'}>
                  {g.teamOnly?'Team goal':g.scorerName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {match.played && !compact && (match.cards?.length ?? 0) > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-1 text-[10px]">
          {match.cards!.map((c, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 text-muted"
            >
              {c.type === 'RED' && (year ?? 2026) < 1970 ? (
                <span className="rounded bg-rose-500/20 px-1 text-[8px] font-extrabold text-rose-ink">
                  EXP
                </span>
              ) : (
                <span
                  className={`inline-block h-2.5 w-1.5 rounded-[1px] ${
                    c.type === 'RED' ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                />
              )}
              <span className={c.type === 'RED' ? 'font-semibold text-rose-ink' : ''}>
                {c.secondYellow && '2nd yellow · '}{c.playerName}
              </span>
              <span className="font-mono-num text-muted">{c.minute}&apos;</span>
            </span>
          ))}
        </div>
      )}

      {match.played && match.stats && !compact && (
        <div className="mt-1.5 space-y-0.5 border-t border-line pt-1 text-[10px] text-muted">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num">
              {match.stats.homePossession}%–{match.stats.awayPossession}% Poss ·{' '}
              {match.stats.homeShots}–{match.stats.awayShots} Sh ·{' '}
              {match.stats.homeXg.toFixed(2)}–{match.stats.awayXg.toFixed(2)} xG
            </span>
            {match.stats.manOfTheMatch && (
              <span className="truncate text-amber-ink/90">
                MOTM {match.stats.manOfTheMatch.name} ({match.stats.manOfTheMatch.rating}) {match.stats.manOfTheMatch.reason}
              </span>
            )}
          </div>
          {match.venueName && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-muted">
              <span className="truncate">
                {venueLabel(match.venueId,match.venueName,match.venueCity)}
              </span>
              <span className="font-mono-num">
                {match.stats.attendance > 0 && match.venueId===originalMatch.venueId && !match.venueId?.startsWith('nat_ground_') && 'Att: ' + match.stats.attendance.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
