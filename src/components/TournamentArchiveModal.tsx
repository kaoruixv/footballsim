import React, { useEffect, useState } from 'react';
import { X, Trophy, Award, Sparkles, Search, Swords } from 'lucide-react';
import { Match, Nation, Tournament } from '../types';
import {
  computeGroupStandings,
  computeTournamentLeaderboards,
  getAllTournamentMatches,
  getEraCompetitionRules,
  getTournamentHostIds,
  isSingleTableTournament,
} from '../engine/simulator';
import { MatchCard } from './MatchCard';
import { NationFlag } from './NationFlag';
import { KnockoutTiesTable } from './KnockoutTiesTable';

interface TournamentArchiveModalProps {
  tournament: Tournament | null;
  nations: Record<string, Nation>;
  onClose: () => void;
  onInspectNation: (nationId: string) => void;
}

export const TournamentArchiveModal: React.FC<TournamentArchiveModalProps> = ({
  tournament,
  nations,
  onClose,
  onInspectNation,
}) => {
  const [tab, setTab] = useState<'SUMMARY' | 'QUALS' | 'GROUPS' | 'BRACKET' | 'MATCHES' | 'STATS'>(
    'SUMMARY'
  );
  const [matchSearch, setMatchSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'QUAL' | 'GROUP' | 'KO'>('ALL');
  const [selectedZoneIdx, setSelectedZoneIdx] = useState(0);
  const [inspectQualRoundIdx, setInspectQualRoundIdx] = useState<number | null>(null);

  useEffect(() => {
    setTab('SUMMARY');
    setSelectedZoneIdx(0);
    setInspectQualRoundIdx(null);
    setStageFilter('ALL');
    setMatchSearch('');
  }, [tournament?.id]);

  if (!tournament) return null;

  const t = tournament;
  const hostIds = getTournamentHostIds(t);
  const allMatches = getAllTournamentMatches(t, true);
  const boards = computeTournamentLeaderboards(t, true);
  const safeZoneIdx = selectedZoneIdx < (t.qualificationZones?.length ?? 0) ? selectedZoneIdx : 0;

  const filteredMatches = allMatches.filter((m) => {
    if (stageFilter === 'QUAL' && m.stage !== 'QUAL' && m.stage !== 'PLAYOFF') return false;
    if (stageFilter === 'GROUP' && m.stage !== 'GROUP') return false;
    if (stageFilter === 'KO' && (m.stage === 'QUAL' || m.stage === 'PLAYOFF' || m.stage === 'GROUP')) return false;
    if (!matchSearch.trim()) return true;
    const q = matchSearch.toLowerCase();
    const hName = m.homeId ? nations[m.homeId]?.name.toLowerCase() ?? '' : '';
    const aName = m.awayId ? nations[m.awayId]?.name.toLowerCase() ?? '' : '';
    const scorers = (m.goals ?? []).map((g) => g.scorerName.toLowerCase()).join(' ');
    return hName.includes(q) || aName.includes(q) || scorers.includes(q);
  });

  const stagesPresent: Match['stage'][] = (
    ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'THIRD', 'FINAL'] as Match['stage'][]
  ).filter((st) => t.knockoutMatches.some((m) => m.stage === st));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[#2a3147] bg-[#141724] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#2a3147] bg-[#181c2b] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#8c95b2]">
              <span className="rounded bg-[#7c5cff]/20 px-2 py-0.5 font-mono-num font-bold text-[#c5b8ff]">
                {t.year}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                {hostIds.map((hid, idx) => (
                  <span key={hid} className="inline-flex items-center gap-1 text-white">
                    {idx > 0 && <span className="text-[#707999]">/</span>}
                    <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                    <span>{nations[hid]?.name}</span>
                  </span>
                ))}
                <span>· {allMatches.length} Total Matches</span>
                {t.drawMode === 'HISTORICAL_DRAW' && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                    Historical Draw
                  </span>
                )}
                {(t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel) && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300">
                    {t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel}
                  </span>
                )}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-white">{t.name}</h2>
            {t.procedureNote && (
              <p className="mt-1 text-[11px] text-[#8c95b2]">{t.procedureNote}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-[#8c95b2] hover:bg-[#20263a] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-[#2a3147] bg-[#181c2b]/60 px-5 py-2">
          {(
            [
              ['SUMMARY', 'Summary & Awards'],
              ...(t.hasQualifications && t.qualificationZones?.length ? [['QUALS', 'Qualifications']] : []),
              ...(t.groups.length ? [['GROUPS', 'Group Tables']] : []),
              ...(t.knockoutMatches.length ? [['BRACKET', 'Knockout']] : []),
              ['MATCHES', `All Matches (${allMatches.length})`],
              ['STATS', 'Top Scorers & Stats'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id as typeof tab)}
              className={`rounded px-3 py-1 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-[#7c5cff] text-white'
                  : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'SUMMARY' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-[#1c1b29] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
                  <Trophy className="h-4 w-4" />
                  Tournament Verdict
                </div>
                <h3 className="mt-1 flex items-center gap-2 text-xl font-extrabold text-white">
                  {t.championId && (
                    <NationFlag nation={nations[t.championId]} year={t.year} size="md" />
                  )}
                  <span>{t.headline}</span>
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {t.goldenBoot && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                      <Award className="h-3.5 w-3.5 text-amber-400" />
                      Golden Boot: {t.goldenBoot.playerName}
                      <NationFlag
                        nation={nations[t.goldenBoot.nationId]}
                        year={t.year}
                        size="xs"
                      />
                      <span>({t.goldenBoot.goals}G)</span>
                    </span>
                  )}
                  {t.goldenBall && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                      Golden Ball: {t.goldenBall.playerName}
                      <NationFlag
                        nation={nations[t.goldenBall.nationId]}
                        year={t.year}
                        size="xs"
                      />
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-1 text-xs text-[#c3cbe0]">
                  {t.highlights.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'Champion', id: t.championId },
                  { label: 'Runner-Up', id: t.runnerUpId },
                  { label: 'Third Place', id: t.thirdPlaceId },
                ].map(
                  (slot) =>
                    slot.id &&
                    nations[slot.id] && (
                      <button
                        key={slot.label}
                        onClick={() => onInspectNation(slot.id!)}
                        className="rounded-md border border-[#2a3147] bg-[#181c2b] p-3.5 text-left hover:border-[#7c5cff]"
                      >
                        <div className="text-[10px] font-bold uppercase text-[#8c95b2]">
                          {slot.label}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-base font-bold text-white">
                          <NationFlag nation={nations[slot.id]} year={t.year} size="md" />
                          <span>{nations[slot.id].name}</span>
                        </div>
                      </button>
                    )
                )}
              </div>
            </div>
          )}

          {tab === 'QUALS' && t.qualificationZones && (
            <div className="space-y-4">
              {t.qualificationFormatName && (
                <div className="rounded-md border border-[#2a3147] bg-[#181c2b] px-3.5 py-2 text-xs">
                  <span className="font-bold text-[#c5b8ff]">{t.qualificationFormatName}</span>
                  {t.qualificationFormatDesc && (
                    <span className="ml-2 text-[#8c95b2]">{t.qualificationFormatDesc}</span>
                  )}
                </div>
              )}

              {(t.playoffMatches ?? []).length > 0 && (
                <div className="rounded-md border border-amber-500/40 bg-[#181c2b] p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Swords className="h-3.5 w-3.5" />
                    Qualification Playoff Bracket ({t.playoffSlots} Finals Spot
                    {(t.playoffSlots ?? 0) > 1 ? 's' : ''})
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {(t.playoffMatches ?? []).map((m) => (
                      <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {t.qualificationZones.map((z, idx) => (
                  <button
                    key={z.id}
                    onClick={() => {
                      setSelectedZoneIdx(idx);
                      setInspectQualRoundIdx(null);
                    }}
                    className={`rounded px-3 py-1.5 text-xs font-semibold ${
                      safeZoneIdx === idx
                        ? 'bg-[#7c5cff] text-white'
                        : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
                    }`}
                  >
                    {z.name} ({z.directSlots ?? z.slots} direct
                    {z.playoffBerths ? ` + ${z.playoffBerths} PO` : ''})
                  </button>
                ))}
              </div>
              {t.qualificationZones[safeZoneIdx] && (() => {
                const z = t.qualificationZones[safeZoneIdx];
                const completedRounds = z.completedRounds ?? [];
                const inspectedRound =
                  inspectQualRoundIdx !== null && completedRounds[inspectQualRoundIdx]
                    ? completedRounds[inspectQualRoundIdx]
                    : null;
                const displayGroups = inspectedRound ? inspectedRound.groups : z.groups;
                const displayByes = inspectedRound ? inspectedRound.byeTeamIds : z.byeTeamIds;
                const isTwoLegTiesView =
                  displayGroups.length > 0 &&
                  displayGroups.every((g) => g.nationIds.length === 2 && g.matches.length === 2);

                return (
                  <div className="space-y-3">
                    {completedRounds.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded border border-[#2a3147] bg-[#141724] px-3 py-2 text-[11px]">
                        <span className="font-bold text-white mr-1">
                          {inspectedRound ? inspectedRound.label : z.roundLabel ?? z.name}
                        </span>
                        <div className="flex flex-wrap gap-1 ml-auto">
                          {completedRounds.map((cr, crIdx) => (
                            <button
                              key={cr.round}
                              type="button"
                              onClick={() => setInspectQualRoundIdx(crIdx)}
                              className={`rounded px-2 py-0.5 font-semibold ${
                                inspectQualRoundIdx === crIdx
                                  ? 'bg-[#7c5cff] text-white'
                                  : 'text-[#8c95b2] hover:text-white'
                              }`}
                            >
                              R{cr.round}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setInspectQualRoundIdx(null)}
                            className={`rounded px-2 py-0.5 font-semibold ${
                              inspectQualRoundIdx === null
                                ? 'bg-emerald-500 text-slate-950'
                                : 'text-[#8c95b2] hover:text-white'
                            }`}
                          >
                            R{z.currentRound ?? 1} (Final)
                          </button>
                        </div>
                      </div>
                    )}

                    {isTwoLegTiesView ? (
                      <KnockoutTiesTable
                        groups={displayGroups}
                        byeTeamIds={displayByes}
                        nations={nations}
                        year={t.year}
                        competitionType={t.type}
                        confederation={z.confederation}
                        onInspectNation={onInspectNation}
                        qualifiedIds={!inspectedRound ? z.qualifiedIds : undefined}
                      />
                    ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {displayGroups.map((g) => {
                    const standings = computeGroupStandings(g, nations, t.year, t.type, z.confederation);
                    const qSet = new Set(z.qualifiedIds);
                    return (
                      <div key={g.name} className="rounded-md border border-[#2a3147] bg-[#181c2b] p-3">
                        <h4 className="mb-2 text-xs font-bold text-white">{g.name}</h4>
                        <table className="mb-3 w-full text-left text-xs">
                          <thead className="border-b border-[#2a3147] text-[10px] text-[#707999]">
                            <tr>
                              <th className="py-1">Nation</th>
                              <th className="py-1 text-center">P</th>
                              <th className="py-1 text-center">GD</th>
                              <th className="py-1 text-right">Pts</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#23293d]">
                            {standings.map((r) => {
                              const nat = nations[r.nationId];
                              const qual = qSet.has(r.nationId);
                              return (
                                <tr key={r.nationId} className={qual ? 'bg-emerald-500/10' : ''}>
                                  <td className="py-1.5">
                                    <button
                                      onClick={() => onInspectNation(r.nationId)}
                                      className="flex items-center gap-1.5 hover:underline"
                                    >
                                      <NationFlag nation={nat} year={t.year} size="xs" />
                                      <span className="font-semibold text-white">{nat?.name}</span>
                                      {qual && (
                                        <span className="rounded bg-emerald-500/20 px-1 text-[9px] font-bold text-emerald-300">
                                          Q
                                        </span>
                                      )}
                                    </button>
                                  </td>
                                  <td className="py-1.5 text-center font-mono-num text-[#8c95b2]">
                                    {r.played}
                                  </td>
                                  <td className="py-1.5 text-center font-mono-num">
                                    {r.gd > 0 ? `+${r.gd}` : r.gd}
                                  </td>
                                  <td className="py-1.5 text-right font-mono-num font-bold text-white">
                                    {r.points}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="space-y-1.5">
                          {g.matches.map((m) => (
                            <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {tab === 'GROUPS' && (
            <div className="space-y-5">
              {t.firstStageGroups && t.firstStageGroups.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                    {t.secondStageLabel ?? 'Second Stage / Final Group'}
                  </h4>
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                {t.groups.map((g) => {
                  const standings = computeGroupStandings(g, nations, t.year, t.type);
                  const isSingle = isSingleTableTournament(t);
                  const advanceSpots =
                    isSingle ||
                    t.finalsFormat === 'FINAL_GROUP_STAGE' ||
                    t.finalsFormat === 'WINNERS_ONLY_SF'
                      ? 1
                      : 2;
                  const is48 = t.groups.length === 12;
                  return (
                    <div key={g.name} className="rounded-md border border-[#2a3147] bg-[#181c2b] p-3.5">
                      <h4 className="mb-2 text-xs font-bold text-white">{g.name}</h4>
                      <table className="mb-3 w-full text-left text-xs">
                        <thead className="border-b border-[#2a3147] text-[10px] text-[#707999]">
                          <tr>
                            <th className="py-1">Nation</th>
                            <th className="py-1 text-center">P</th>
                            <th className="py-1 text-center">W</th>
                            <th className="py-1 text-center">D</th>
                            <th className="py-1 text-center">L</th>
                            <th className="py-1 text-center">GD</th>
                            <th className="py-1 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#23293d]">
                          {standings.map((r, i) => {
                            const nat = nations[r.nationId];
                            const qualifies = i < advanceSpots;
                            const thirdBubble = is48 && i === 2;
                            return (
                              <tr
                                key={r.nationId}
                                className={
                                  qualifies
                                    ? 'bg-emerald-500/[0.06]'
                                    : thirdBubble
                                      ? 'bg-amber-500/[0.04]'
                                      : ''
                                }
                              >
                                <td className="py-1.5">
                                  <button
                                    onClick={() => onInspectNation(r.nationId)}
                                    className="flex items-center gap-1.5 font-semibold text-white hover:underline"
                                  >
                                    <NationFlag nation={nat} year={t.year} size="xs" />
                                    <span>{nat?.name}</span>
                                  </button>
                                </td>
                                <td className="py-1.5 text-center font-mono-num">{r.played}</td>
                                <td className="py-1.5 text-center font-mono-num">{r.won}</td>
                                <td className="py-1.5 text-center font-mono-num">{r.drawn}</td>
                                <td className="py-1.5 text-center font-mono-num">{r.lost}</td>
                                <td className="py-1.5 text-center font-mono-num">
                                  {r.gd > 0 ? `+${r.gd}` : r.gd}
                                </td>
                                <td className="py-1.5 text-right font-mono-num font-bold">{r.points}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="space-y-1.5">
                        {g.matches.map((m) => (
                          <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {t.firstStageGroups && t.firstStageGroups.length > 0 && (
                <div className="space-y-3 border-t border-[#2a3147] pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                    First Round Groups ({t.firstStageGroups.length})
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    {t.firstStageGroups.map((g) => {
                      const standings = computeGroupStandings(g, nations, t.year, t.type);
                      const advanceSpots =
                        t.finalsFormat === 'FINAL_GROUP_STAGE' ? 1 : 2;
                      return (
                        <div key={`fs_${g.name}`} className="rounded-md border border-[#2a3147] bg-[#181c2b] p-3.5">
                          <h4 className="mb-2 text-xs font-bold text-white">{g.name}</h4>
                          <table className="mb-3 w-full text-left text-xs">
                            <thead className="border-b border-[#2a3147] text-[10px] text-[#707999]">
                              <tr>
                                <th className="py-1">Nation</th>
                                <th className="py-1 text-center">P</th>
                                <th className="py-1 text-center">W</th>
                                <th className="py-1 text-center">D</th>
                                <th className="py-1 text-center">L</th>
                                <th className="py-1 text-center">GD</th>
                                <th className="py-1 text-right">Pts</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#23293d]">
                              {standings.map((r, i) => {
                                const nat = nations[r.nationId];
                                const qualifies = i < advanceSpots;
                                return (
                                  <tr
                                    key={r.nationId}
                                    className={qualifies ? 'bg-emerald-500/[0.06]' : ''}
                                  >
                                    <td className="py-1.5">
                                      <button
                                        onClick={() => onInspectNation(r.nationId)}
                                        className="flex items-center gap-1.5 font-semibold text-white hover:underline"
                                      >
                                        <NationFlag nation={nat} year={t.year} size="xs" />
                                        <span>{nat?.name}</span>
                                      </button>
                                    </td>
                                    <td className="py-1.5 text-center font-mono-num">{r.played}</td>
                                    <td className="py-1.5 text-center font-mono-num">{r.won}</td>
                                    <td className="py-1.5 text-center font-mono-num">{r.drawn}</td>
                                    <td className="py-1.5 text-center font-mono-num">{r.lost}</td>
                                    <td className="py-1.5 text-center font-mono-num">
                                      {r.gd > 0 ? `+${r.gd}` : r.gd}
                                    </td>
                                    <td className="py-1.5 text-right font-mono-num font-bold">{r.points}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          <div className="space-y-1.5">
                            {g.matches.map((m) => (
                              <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'BRACKET' && (
            <div className="space-y-4">
              {stagesPresent.map((st) => (
                <div key={st}>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                    {st}
                  </h4>
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {t.knockoutMatches
                      .filter((m) => m.stage === st)
                      .map((m) => (
                        <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'MATCHES' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      ['ALL', 'All'],
                      ['QUAL', 'Qualifiers'],
                      ['GROUP', 'Finals Groups'],
                      ['KO', 'Knockout'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => setStageFilter(k)}
                      className={`rounded px-2.5 py-1 text-xs font-semibold ${
                        stageFilter === k
                          ? 'bg-[#7c5cff] text-white'
                          : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
                  <input
                    type="text"
                    placeholder="Filter by team or scorer..."
                    value={matchSearch}
                    onChange={(e) => setMatchSearch(e.target.value)}
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-3 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid gap-2.5 md:grid-cols-2">
                {filteredMatches.map((m) => (
                  <MatchCard key={m.id} match={m} nations={nations} year={t.year} />
                ))}
              </div>
            </div>
          )}

          {tab === 'STATS' && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-md border border-[#2a3147] bg-[#181c2b] p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-300">
                  Top Scorers (All Matches)
                </h4>
                <div className="max-h-96 space-y-1 overflow-y-auto">
                  {boards.topScorers.slice(0, 25).map((s, idx) => (
                    <div
                      key={`${s.nationId}_${s.playerName}`}
                      className="flex items-center justify-between rounded bg-[#141724] px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 font-mono-num text-[#707999]">{idx + 1}</span>
                        <NationFlag nation={nations[s.nationId]} year={t.year} size="xs" />
                        <span className="font-semibold text-white">{s.playerName}</span>
                      </div>
                      <span className="font-mono-num font-bold text-amber-300">{s.goals} G</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-[#2a3147] bg-[#181c2b] p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-300">
                  Top Assisters (All Matches)
                </h4>
                <div className="max-h-96 space-y-1 overflow-y-auto">
                  {boards.topAssisters.slice(0, 25).map((a, idx) => (
                    <div
                      key={`${a.nationId}_${a.playerName}`}
                      className="flex items-center justify-between rounded bg-[#141724] px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 font-mono-num text-[#707999]">{idx + 1}</span>
                        <NationFlag nation={nations[a.nationId]} year={t.year} size="xs" />
                        <span className="font-semibold text-white">{a.playerName}</span>
                      </div>
                      <span className="font-mono-num font-bold text-sky-300">{a.assists} A</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
