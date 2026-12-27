import {useColumnSort} from './ColumnSort'
import React from 'react';
import { Scale } from 'lucide-react';
import { CompetitionType, Confederation, Match, Nation, TournamentGroup } from '../types';
import {
  computeGroupStandings,
  describeTwoLegTiebreakers,
  getEraCompetitionRules,
  QualSwapSlot,
} from '../engine/simulator';
import { NationFlag } from './NationFlag';

interface KnockoutTiesTableProps {
  groups: TournamentGroup[];
  byeTeamIds?: string[];
  nations: Record<string, Nation>;
  year: number;
  competitionType: CompetitionType;
  confederation?: Confederation;
  selectedMatchId?: string | null;
  onInspectNation: (nationId: string) => void;
  onSelectMatch?: (match: Match) => void;
  qualifiedIds?: string[];
  swapMode?: boolean;
  swapSource?: QualSwapSlot | null;
  onSwapSelect?: (slot: QualSwapSlot) => void;
}

function orientReplayScore(replayScore: string, flip: boolean): string {
  const match = replayScore.match(/^(\d+)-(\d+)(.*)$/);
  if (!match) return replayScore;
  const [, a, b, suffix] = match;
  return flip ? `${b}–${a}${suffix}` : `${a}–${b}${suffix}`;
}

export const KnockoutTiesTable: React.FC<KnockoutTiesTableProps> = ({
  groups,
  byeTeamIds = [],
  nations,
  year,
  competitionType,
  confederation,
  selectedMatchId,
  onInspectNation,
  onSelectMatch,
  qualifiedIds,
  swapMode = false,
  swapSource = null,
  onSwapSelect,
}) => {
  const rules = getEraCompetitionRules(competitionType, year, confederation);
  const ruleSummary = describeTwoLegTiebreakers(competitionType, year, confederation);
  const qualSet = qualifiedIds ? new Set(qualifiedIds) : null;
  const mixedLegs = groups.some(g=>g.matches.length===1) && groups.some(g=>g.matches.length===2);
  const isSingleLegRound = groups.length > 0 && groups.every((g) => g.matches.length === 1 || Boolean(g.walkoverWinnerId));

  const goalTotal=(m:Match|undefined)=>m?.played&&m.homeScore!=null&&m.awayScore!=null?m.homeScore+m.awayScore:undefined;
  const sort=useColumnSort(groups,[g=>nations[g.matches[0]?.homeId??g.nationIds[0]]?.name,g=>g.matches.length&&g.matches.every(m=>goalTotal(m)!==undefined)?g.matches.reduce((n,m)=>n+(goalTotal(m)??0),0):undefined,g=>nations[g.matches[0]?.awayId??g.nationIds[1]]?.name,g=>goalTotal(g.matches[0]),g=>goalTotal(g.matches[1])]);
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3.5 py-2 text-[11px]">
        <div className="flex items-center gap-2 text-accent-ink">
          <Scale className="h-3.5 w-3.5 shrink-0 text-accent-ink" />
          <span className="font-bold uppercase tracking-wider text-[10px]">
            {mixedLegs ? 'Single matches and two-legged ties' : isSingleLegRound ? `Single-Leg Knockout Rules (${year})` : `Two-Legged Tiebreakers (${year})`}
          </span>
        </div>
        <span className="font-medium text-ink">
          {mixedLegs ? 'Single matches are decided on the day. '+ruleSummary : isSingleLegRound ? 'Single Match · Extra Time + Penalties if level' : ruleSummary}
        </span>
      </div>

      <p className="text-xs text-muted sm:hidden">Scroll across for leg scores, aggregate and advancement.</p>
      <div role="region" tabIndex={0} aria-label="Knockout ties and leg results" className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[600px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-line bg-inset text-[10px] font-bold uppercase tracking-wider text-muted">
              {sort.header('Team 1',0,'px-3 py-2.5 text-right w-[31%]')}
              {sort.header(isSingleLegRound?'Score':'Agg.',1,'border-x border-line px-2.5 py-2.5 text-center w-[14%]')}
              {sort.header('Team 2',2,'px-3 py-2.5 text-left w-[31%]')}
              {sort.header(isSingleLegRound?'Match':'1st leg',3,'border-l border-line px-2.5 py-2.5 text-center w-[12%]')}
              {!isSingleLegRound && (
                sort.header('2nd leg',4,'border-l border-line px-2.5 py-2.5 text-center w-[12%]')
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sort.ordered.map(({row:g,index:gIdx},displayIndex) => {
              const leg1 = g.matches[0];
              const leg2 = g.matches[1];
              const t1Id = leg1?.homeId ?? g.nationIds[0];
              const t2Id = leg1?.awayId ?? g.nationIds[1];
              const t1 = t1Id ? nations[t1Id] : undefined;
              const t2 = t2Id ? nations[t2Id] : undefined;

              const leg1Played = Boolean(
                leg1?.played && leg1.homeScore !== null && leg1.awayScore !== null
              );
              const leg2Played = Boolean(
                leg2?.played && leg2.homeScore !== null && leg2.awayScore !== null
              );
              const bothPlayed = !leg2 ? leg1Played : leg1Played && leg2Played;

              // Orient all scores as Team 1 - Team 2 so left + left = Agg left
              const leg1T1 = leg1Played ? (leg1!.homeScore ?? 0) : null;
              const leg1T2 = leg1Played ? (leg1!.awayScore ?? 0) : null;
              const leg2T1 = leg2Played
                ? leg2!.homeId === t1Id
                  ? (leg2!.homeScore ?? 0)
                  : (leg2!.awayScore ?? 0)
                : null;
              const leg2T2 = leg2Played
                ? leg2!.homeId === t1Id
                  ? (leg2!.awayScore ?? 0)
                  : (leg2!.homeScore ?? 0)
                : null;

              let aggT1: number | null = null;
              let aggT2: number | null = null;
              let winnerId: string | null = null;
              let aggNote = '';

              if (!leg2 && leg1Played && leg1T1 !== null && leg1T2 !== null) {
                aggT1 = leg1T1;
                aggT2 = leg1T2;
                const standings = computeGroupStandings(g, nations, year, competitionType, confederation);
                winnerId = leg1?.winnerId ?? standings[0]?.nationId ?? null;
                if (
                  leg1?.decidedBy === 'PENS' &&
                  leg1.homePen !== null &&
                  leg1.awayPen !== null
                ) {
                  aggNote = `(${leg1.homePen}–${leg1.awayPen} p)`;
                } else if (leg1?.wentToExtraTime) {
                  if (leg1.decidedBy === 'GOLDEN_GOAL') aggNote = '(gg)';
                  else if (leg1.decidedBy === 'SILVER_GOAL') aggNote = '(sg)';
                  else aggNote = '(a.e.t.)';
                }
              } else if (leg1Played && leg2Played && leg1T1 !== null && leg1T2 !== null && leg2T1 !== null && leg2T2 !== null) {
                aggT1 = leg1T1 + leg2T1;
                aggT2 = leg1T2 + leg2T2;
                const standings = computeGroupStandings(g, nations, year, competitionType, confederation);
                winnerId = standings[0]?.nationId ?? null;

                const away1 = leg2T1; // Team 1 goals away in Leg 2
                const away2 = leg1T2; // Team 2 goals away in Leg 1

                if (aggT1 === aggT2) {
                  if (rules.awayGoalsRule && away1 !== away2) {
                    aggNote = leg2?.wentToExtraTime ? '(a.e.t., a)' : '(a)';
                  } else if (
                    leg2?.decidedBy === 'PENS' &&
                    leg2.homePen !== null &&
                    leg2.awayPen !== null
                  ) {
                    const pen1 = leg2.homeId === t1Id ? leg2.homePen : leg2.awayPen;
                    const pen2 = leg2.homeId === t1Id ? leg2.awayPen : leg2.homePen;
                    aggNote = `(${pen1}–${pen2} p)`;
                  } else if (leg2?.decidedBy === 'REPLAY' && leg2.replayScore) {
                    const flipped = orientReplayScore(leg2.replayScore, leg2.homeId !== t1Id);
                    aggNote = `(RPL ${flipped})`;
                  }
                } else if (leg2?.wentToExtraTime) {
                  if (leg2.decidedBy === 'GOLDEN_GOAL') aggNote = '(gg)';
                  else if (leg2.decidedBy === 'SILVER_GOAL') aggNote = '(sg)';
                  else aggNote = '(a.e.t.)';
                }
              }

              const t1Won = winnerId !== null && winnerId === t1Id;
              const t2Won = winnerId !== null && winnerId === t2Id;
              const t1Qualified = t1Won || (qualSet ? qualSet.has(t1Id) : false);
              const t2Qualified = t2Won || (qualSet ? qualSet.has(t2Id) : false);

              const t1SwapSelected = Boolean(
                swapMode &&
                  swapSource?.kind === 'GROUP' &&
                  swapSource.groupIndex === gIdx &&
                  swapSource.nationId === t1Id
              );
              const t2SwapSelected = Boolean(
                swapMode &&
                  swapSource?.kind === 'GROUP' &&
                  swapSource.groupIndex === gIdx &&
                  swapSource.nationId === t2Id
              );

              if (g.nationIds.length===1 && (g.suspendedIds?.length || g.withdrawnIds?.length)) {
                const opponent=(g.suspendedIds ?? g.withdrawnIds)![0];
                return <tr key={g.name}><td colSpan={5} className="px-3 py-3">{g.name} · {t1?.name} advance by walkover. Fixtures against {nations[opponent]?.name} cancelled.</td></tr>;
              }
              const path = g.name.match(/^(Path [A-Z]) ·/)?.[1];
              return (<React.Fragment key={g.name}>
                {path && !sort.ordered[displayIndex-1]?.row.name.startsWith(path+' ·') && <tr><th colSpan={5} className="bg-raised px-3 py-2 text-left text-accent-ink">{path}</th></tr>}
                {g.walkoverWinnerId ? <tr><td colSpan={5} className="px-3 py-3">{t1?.name} — {t2?.name} · Cancelled. {nations[g.walkoverWinnerId]?.name} advance by walkover. {year === 2022 && competitionType === 'WORLD_CUP' && g.nationIds.includes('russia') && 'Russia was suspended after group play. Its group results stand. Historically Poland advanced to the path final.'}</td></tr> :
                <tr key={g.name} className="transition hover:bg-surface/75">
                  <td className="px-3 py-2 text-right">
                    {t1Id && (
                      <button
                        type="button"
                        onClick={() =>
                          swapMode && onSwapSelect
                            ? onSwapSelect({ kind: 'GROUP', groupIndex: gIdx, nationId: t1Id })
                            : onInspectNation(t1Id)
                        }
                        className={`inline-flex items-center justify-end gap-2 rounded px-1.5 py-0.5 text-right transition ${
                          t1SwapSelected
                            ? 'bg-accent/25 ring-1 ring-accent'
                            : swapMode
                              ? 'border border-dashed border-line hover:border-accent hover:bg-accent/10'
                              : 'hover:underline'
                        }`}
                      >
                        {t1Qualified && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                            title="Advancing"
                          />
                        )}
                        <span
                          className={
                            bothPlayed
                              ? t1Won
                                ? 'font-bold text-heading'
                                : 'font-normal text-muted'
                              : 'font-semibold text-heading'
                          }
                        >
                          {t1?.name ?? t1Id}
                        </span>
                        <NationFlag nation={t1} year={year} size="xs" />
                      </button>
                    )}
                  </td>

                  <td className="border-x border-line bg-inset/55 px-2.5 py-2 text-center font-mono-num">
                    {bothPlayed && aggT1 !== null && aggT2 !== null ? (
                      <div className="inline-flex flex-col items-center leading-tight">
                        <span className="font-bold text-heading">
                          {aggT1}–{aggT2}
                        </span>
                        {aggNote && (
                          <span className="mt-0.5 text-[10px] font-semibold text-amber-ink">
                            {aggNote}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted">vs</span>
                    )}
                  </td>

                  <td className="px-3 py-2 text-left">
                    {t2Id && (
                      <button
                        type="button"
                        onClick={() =>
                          swapMode && onSwapSelect
                            ? onSwapSelect({ kind: 'GROUP', groupIndex: gIdx, nationId: t2Id })
                            : onInspectNation(t2Id)
                        }
                        className={`inline-flex items-center gap-2 rounded px-1.5 py-0.5 text-left transition ${
                          t2SwapSelected
                            ? 'bg-accent/25 ring-1 ring-accent'
                            : swapMode
                              ? 'border border-dashed border-line hover:border-accent hover:bg-accent/10'
                              : 'hover:underline'
                        }`}
                      >
                        <NationFlag nation={t2} year={year} size="xs" />
                        <span
                          className={
                            bothPlayed
                              ? t2Won
                                ? 'font-bold text-heading'
                                : 'font-normal text-muted'
                              : 'font-semibold text-heading'
                          }
                        >
                          {t2?.name ?? t2Id}
                        </span>
                        {t2Qualified && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                            title="Advancing"
                          />
                        )}
                      </button>
                    )}
                  </td>

                  <td className="border-l border-line px-2 py-2 text-center font-mono-num">
                    {leg1 && onSelectMatch ? (
                      <button
                        type="button"
                        onClick={() => onSelectMatch(leg1)}
                        aria-label={`${t1?.name} vs ${t2?.name}, first leg, ${leg1Played ? leg1T1+'–'+leg1T2 : 'unplayed'}`}
                        title={`1st leg at ${t1?.name ?? 'Team 1'} — click to view / edit match report`}
                        className={`rounded px-2 py-0.5 transition ${
                          selectedMatchId === leg1.id
                            ? 'bg-accent/25 font-bold text-heading ring-1 ring-accent'
                            : leg1Played
                              ? 'font-semibold text-accent-ink hover:bg-raised hover:text-heading'
                              : 'text-muted hover:bg-raised hover:text-ink'
                        }`}
                      >
                        {leg1Played ? `${leg1T1}–${leg1T2}` : '–'}
                      </button>
                    ) : (
                      <span className={leg1Played ? 'font-semibold text-accent-ink' : 'text-muted'}>
                        {leg1Played ? `${leg1T1}–${leg1T2}` : '–'}
                      </span>
                    )}
                  </td>

                  {!isSingleLegRound && (
                    <td className="border-l border-line px-2 py-2 text-center font-mono-num">
                      {!leg2 ? 'Single match' : onSelectMatch ? (
                        <button
                          type="button"
                          onClick={() => onSelectMatch(leg2)}
                          aria-label={`${t2?.name} vs ${t1?.name}, second leg, ${leg2Played ? leg2.homeScore+'–'+leg2.awayScore : 'unplayed'}`}
                          title={
                            leg2Played
                              ? `2nd leg at ${t2?.name ?? 'Team 2'}: ${leg2.homeScore}–${leg2.awayScore} (oriented Team 1–Team 2: ${leg2T1}–${leg2T2})`
                              : `2nd leg at ${t2?.name ?? 'Team 2'} — click to view / edit`
                          }
                          className={`rounded px-2 py-0.5 transition ${
                            selectedMatchId === leg2.id
                              ? 'bg-accent/25 font-bold text-heading ring-1 ring-accent'
                              : leg2Played
                                ? 'font-semibold text-accent-ink hover:bg-raised hover:text-heading'
                                : 'text-muted hover:bg-raised hover:text-ink'
                          }`}
                        >
                          {leg2Played ? `${leg2T1}–${leg2T2}` : '–'}
                        </button>
                      ) : (
                        <span className={leg2Played ? 'font-semibold text-accent-ink' : 'text-muted'}>
                          {leg2Played ? `${leg2T1}–${leg2T2}` : '–'}
                        </span>
                      )}
                    </td>
                  )}
                </tr>}</React.Fragment>
              );
            })}

            {byeTeamIds.map((nid) => {
              const nat = nations[nid];
              const byeSwapSelected = Boolean(
                swapMode && swapSource?.kind === 'BYE' && swapSource.nationId === nid
              );
              return (
                <tr key={`bye_${nid}`} className="bg-inset/45 transition hover:bg-surface/60">
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        swapMode && onSwapSelect
                          ? onSwapSelect({ kind: 'BYE', nationId: nid })
                          : onInspectNation(nid)
                      }
                      className={`inline-flex items-center justify-end gap-2 rounded px-1.5 py-0.5 text-right transition ${
                        byeSwapSelected
                          ? 'bg-accent/25 ring-1 ring-accent'
                          : swapMode
                            ? 'border border-dashed border-line hover:border-accent hover:bg-accent/10'
                            : 'hover:underline'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                        title="Bye"
                      />
                      <span className="font-bold text-heading">{nat?.name ?? nid}</span>
                      <NationFlag nation={nat} year={year} size="xs" />
                    </button>
                  </td>
                  <td className="border-x border-line bg-inset/70 px-2.5 py-2 text-center">
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-ink">
                      Bye
                    </span>
                  </td>
                  <td className="px-3 py-2 text-left text-muted">—</td>
                  <td className="border-l border-line px-2 py-2 text-center text-muted">—</td>
                  {!isSingleLegRound && (
                    <td className="border-l border-line px-2 py-2 text-center text-muted">—</td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
