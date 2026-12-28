import {ColumnSorting} from './ColumnSort'
import {CompetitionLogo} from './CompetitionLogo';
import {finalsOutcome} from '../engine/timelineStats';
import {QualificationRoutes} from './QualificationRoutes';
import {Modal} from './Modal';
import {MatchReport} from './MatchPlayback';
import {NationEntityLink} from './NationEntityLink';
import {displayMatchVenue} from '../engine/matchVenue';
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
  const [linkedMatch,setLinkedMatch]=useState<Match>();
  const [inspectQualRoundIdx, setInspectQualRoundIdx] = useState<number | null>(null);

  useEffect(() => {
    setTab('SUMMARY');
    setLinkedMatch(undefined);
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
    const q = matchSearch.trim().toLowerCase();
    const hName = m.homeId ? nations[m.homeId]?.name.toLowerCase() ?? '' : '';
    const aName = m.awayId ? nations[m.awayId]?.name.toLowerCase() ?? '' : '';
    const scorers = (m.goals ?? []).map((g) => g.scorerName.toLowerCase()).join(' ');
    return hName.includes(q) || aName.includes(q) || scorers.includes(q);
  });

  const stagesPresent: Match['stage'][] = (
    ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'THIRD', 'FINAL'] as Match['stage'][]
  ).filter((st) => t.knockoutMatches.some((m) => m.stage === st));

  return (
    <>
    <Modal title="Tournament archive" onClose={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-line bg-inset shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="rounded bg-accent/20 px-2 py-0.5 font-mono-num font-bold text-accent-ink">
                {t.year}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                {hostIds.map((hid, idx) => (
                  <span key={hid} className="inline-flex items-center gap-1 text-heading">
                    {idx > 0 && <span className="text-muted">/</span>}
                    <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                    <span>{nations[hid]?.name}</span>
                  </span>
                ))}
                <span>· {allMatches.length} Total Matches</span>
                {t.drawMode === 'HISTORICAL_DRAW' && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-ink">
                    {t.hasQualifications ? 'Historical qualifying draw' : 'Historical Draw'}
                  </span>
                )}
                {t.hasQualifications && t.useRecordedFinals && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-ink">
                    Historical finals draw
                  </span>
                )}
                {(t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel) && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-ink">
                    {t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel}
                  </span>
                )}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-heading"><CompetitionLogo code={t.type} size={32}/>{t.name}</h2>
            {t.hostVote && <details className="mt-1 max-h-32 overflow-auto text-xs text-muted">
              <summary className="cursor-pointer">Host ballot · {t.hostVote.winnerLabel??nations[t.hostVote.winnerId]?.name}</summary>
              <p>{t.hostVote.summary}</p>
              {t.hostVote.rounds.map(r=><p key={r.round}>Round {r.round} · {r.votes.map(v=>
                (v.label??nations[v.nationId]?.name??v.nationId)+' '+v.votes+(v.eliminated?' (out)':'')).join(' · ')}</p>)}
            </details>}
            {t.procedureNote && (
              <p className="mt-1 text-[11px] text-muted">{t.procedureNote}</p>
            )}
          </div>
          <button
            aria-label="Close tournament archive" onClick={onClose}
            className="rounded p-1.5 text-muted hover:bg-raised hover:text-heading"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-line bg-surface/60 px-5 py-2">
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
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-raised hover:text-heading'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab==='SUMMARY' && <QualificationRoutes t={t} nations={nations}/>}
          {tab === 'SUMMARY' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-surface p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-ink">
                  <Trophy className="h-4 w-4" />
                  Tournament Verdict
                </div>
                <h3 className="mt-1 flex items-center gap-2 text-xl font-extrabold text-heading">
                  {t.championId && (
                    <NationFlag nation={nations[t.championId]} year={t.year} size="md" />
                  )}
                  <span>{t.headline}</span>
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {t.goldenBoot && (
                    <span className="inline-flex flex-wrap items-center gap-1.5 rounded bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-ink">
                      <Award className="h-3.5 w-3.5 text-amber-ink" />
                      Golden Boot: {t.goldenBoot.playerName}
                      <NationFlag
                        nation={nations[t.goldenBoot.nationId]}
                        year={t.year}
                        size="xs"
                      />
                      <span>({t.goldenBoot.goals}G)</span>
                      {t.sharedGoldenBoot?.map((s,i)=><span key={i}>· {s.playerName} ({nations[s.nationId]?.code})</span>)}
                    </span>
                  )}
                  {t.goldenBall && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-ink">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-ink" />
                      Golden Ball: {t.goldenBall.playerName}
                      <NationFlag
                        nation={nations[t.goldenBall.nationId]}
                        year={t.year}
                        size="xs"
                      />
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-1 text-xs text-ink">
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
                        className="rounded-md border border-line bg-surface p-3.5 text-left hover:border-accent"
                      >
                        <div className="text-[10px] font-bold uppercase text-muted">
                          {slot.label}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-base font-bold text-heading">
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
                <div className="rounded-md border border-line bg-surface px-3.5 py-2 text-xs">
                  <span className="font-bold text-accent-ink">{t.qualificationFormatName}</span>
                  {t.qualificationFormatDesc && (
                    <span className="ml-2 text-muted">{t.qualificationFormatDesc}</span>
                  )}
                </div>
              )}

              {(t.playoffMatches ?? []).length > 0 && (
                <div className="rounded-md border border-amber-500/40 bg-surface p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-ink">
                    <Swords className="h-3.5 w-3.5" />
                    Qualification Playoff Bracket ({t.playoffSlots} Finals Spot
                    {(t.playoffSlots ?? 0) > 1 ? 's' : ''})
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {(t.playoffMatches ?? []).map((m) => (
                      <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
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
                        ? 'bg-accent text-white'
                        : 'bg-surface text-muted hover:text-heading'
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
                      <div className="flex flex-wrap items-center gap-1.5 rounded border border-line bg-inset px-3 py-2 text-[11px]">
                        <span className="font-bold text-heading mr-1">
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
                                  ? 'bg-accent text-white'
                                  : 'text-muted hover:text-heading'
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
                                : 'text-muted hover:text-heading'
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
                    const routes=t.qualificationRoutes?.filter(r=>!r.vacated).map(r=>r.nationId);
                    const qSet = new Set(inspectedRound ? (z.completedRounds?.find(r=>r.round===inspectedRound.round+1)?.groups??z.groups).flatMap(g=>g.nationIds)
                      : routes?.length ? routes : z.qualifiedIds);
                    return (
                      <div key={g.name} className="rounded-md border border-line bg-surface p-3">
                        <h4 className="mb-2 text-xs font-bold text-heading">{g.name}</h4>
                        <ColumnSorting rows={standings} keys={[r=>nations[r.nationId]?.name,r=>r.played,r=>r.gd,r=>r.points]}>{sort=><table className="mb-3 w-full text-left text-xs">
                          <thead className="border-b border-line text-[10px] text-muted">
                            <tr>
                              {sort.header('Nation',0,'py-1')}
                              {sort.header('P',1,'py-1 text-center')}
                              {sort.header('GD',2,'py-1 text-center')}
                              {sort.header('Pts',3,'py-1 text-right')}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {sort.ordered.map(({row:r}) => {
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
                                      <span className="font-semibold text-heading">{nat?.name}</span>
                                      {qual && (
                                        <span className="rounded bg-emerald-500/20 px-1 text-[9px] font-bold text-emerald-ink">
                                          Q
                                        </span>
                                      )}
                                    </button>
                                  </td>
                                  <td className="py-1.5 text-center font-mono-num text-muted">
                                    {r.played}
                                  </td>
                                  <td className="py-1.5 text-center font-mono-num">
                                    {r.gd > 0 ? `+${r.gd}` : r.gd}
                                  </td>
                                  <td className="py-1.5 text-right font-mono-num font-bold text-heading">
                                    {r.points}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>}</ColumnSorting>
                        <div className="space-y-1.5">
                          {g.matches.map((m) => (
                            <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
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
              {[...t.groups,...t.firstStageGroups??[]].some(g=>!g.officialTable) && <p className="text-xs text-muted">Reconstructed standings · Recorded advancement and results are preserved.</p>}
              {t.firstStageGroups && t.firstStageGroups.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-ink">
                    {t.secondStageLabel ?? 'Second Stage / Final Group'}
                  </h4>
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                {t.groups.map((g) => {
                  const standings = computeGroupStandings(g, nations, t.year, t.type);
                  const isSingle = isSingleTableTournament(t);
                  return (
                    <div key={g.name} className="rounded-md border border-line bg-surface p-3.5">
                      <h4 className="mb-2 text-xs font-bold text-heading">{g.name}</h4>
                      <ColumnSorting rows={standings} keys={[r=>nations[r.nationId]?.name,r=>r.played,r=>r.won,r=>r.drawn,r=>r.lost,r=>r.gd,r=>r.points]}>{sort=><table className="mb-3 w-full text-left text-xs">
                        <thead className="border-b border-line text-[10px] text-muted">
                          <tr>
                            {sort.header('Nation',0,'py-1')}
                            {sort.header('P',1,'py-1 text-center')}
                            {sort.header('W',2,'py-1 text-center')}
                            {sort.header('D',3,'py-1 text-center')}
                            {sort.header('L',4,'py-1 text-center')}
                            {sort.header('GD',5,'py-1 text-center')}
                            {sort.header('Pts',6,'py-1 text-right')}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {sort.ordered.map(({row:r,index:i}) => {
                            const nat = nations[r.nationId];
                            const outcome=finalsOutcome(t,false,isSingle,r.nationId);
                            const qualifies=outcome?.kind==='DIRECT';
                            return (
                              <tr
                                key={r.nationId}
                                className={
                                  qualifies
                                    ? 'bg-emerald-500/[0.06]'
                                      : ''
                                }
                              >
                                <td className="py-1.5">
                                  <button
                                    onClick={() => onInspectNation(r.nationId)}
                                    className="flex items-center gap-1.5 font-semibold text-heading hover:underline"
                                  >
                                    <NationFlag nation={nat} year={t.year} size="xs" />
                                    <span>{nat?.name}</span>
                                  </button>
                                  {outcome && <div className="text-[10px] text-muted">{outcome.label}</div>}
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
                      </table>}</ColumnSorting>
                      <div className="space-y-1.5">
                        {g.matches.map((m) => (
                          <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {t.firstStageGroups && t.firstStageGroups.length > 0 && (
                <div className="space-y-3 border-t border-line pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                    First Round Groups ({t.firstStageGroups.length})
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    {t.firstStageGroups.map((g) => {
                      const standings = computeGroupStandings(g, nations, t.year, t.type);
                      return (
                        <div key={`fs_${g.name}`} className="rounded-md border border-line bg-surface p-3.5">
                          <h4 className="mb-2 text-xs font-bold text-heading">{g.name}</h4>
                          <ColumnSorting rows={standings} keys={[r=>nations[r.nationId]?.name,r=>r.played,r=>r.won,r=>r.drawn,r=>r.lost,r=>r.gd,r=>r.points]}>{sort=><table className="mb-3 w-full text-left text-xs">
                            <thead className="border-b border-line text-[10px] text-muted">
                              <tr>
                                {sort.header('Nation',0,'py-1')}
                                {sort.header('P',1,'py-1 text-center')}
                                {sort.header('W',2,'py-1 text-center')}
                                {sort.header('D',3,'py-1 text-center')}
                                {sort.header('L',4,'py-1 text-center')}
                                {sort.header('GD',5,'py-1 text-center')}
                                {sort.header('Pts',6,'py-1 text-right')}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {sort.ordered.map(({row:r,index:i}) => {
                                const nat = nations[r.nationId];
                                const outcome=finalsOutcome(t,true,false,r.nationId);
                                const qualifies=outcome?.kind==='DIRECT';
                                return (
                                  <tr
                                    key={r.nationId}
                                    className={qualifies ? 'bg-emerald-500/[0.06]' : ''}
                                  >
                                    <td className="py-1.5">
                                      <button
                                        onClick={() => onInspectNation(r.nationId)}
                                        className="flex items-center gap-1.5 font-semibold text-heading hover:underline"
                                      >
                                        <NationFlag nation={nat} year={t.year} size="xs" />
                                        <span>{nat?.name}</span>
                                      </button>
                                  {outcome && <div className="text-[10px] text-muted">{outcome.label}</div>}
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
                          </table>}</ColumnSorting>
                          <div className="space-y-1.5">
                            {g.matches.map((m) => (
                              <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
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
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">
                    {st}
                  </h4>
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {t.knockoutMatches
                      .filter((m) => m.stage === st)
                      .map((m) => (
                        <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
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
                          ? 'bg-accent text-white'
                          : 'bg-surface text-muted hover:text-heading'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                  <input aria-label="Filter by team or scorer"
                    type="text"
                    placeholder="Filter by team or scorer..."
                    value={matchSearch}
                    onChange={(e) => setMatchSearch(e.target.value)}
                    className="w-full rounded-md border border-line bg-canvas py-1.5 pl-8 pr-3 text-xs text-heading"
                  />
                </div>
              </div>
              <div className="grid gap-2.5 md:grid-cols-2">
                {filteredMatches.map((m) => (
                  <MatchCard onInspectNation={onInspectNation} onClick={()=>setLinkedMatch(m)} tournament={t} key={m.id} match={m} nations={nations} year={t.year} />
                ))}
              </div>
            </div>
          )}

          {tab === 'STATS' && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-md border border-line bg-surface p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-ink">
                  Top Scorers (All Matches)
                </h4>
                <div className="max-h-96 space-y-1 overflow-y-auto">
                  {boards.topScorers.map((s, idx) => (
                    <div
                      key={`${s.nationId}_${s.playerName}_${idx}`}
                      className="flex items-center justify-between rounded bg-inset px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 font-mono-num text-muted">{idx + 1}</span>
                        <NationFlag nation={nations[s.nationId]} year={t.year} size="xs" />
                        <span className="font-semibold text-heading">{s.playerName}</span>
                      </div>
                      <span className="font-mono-num font-bold text-amber-ink">{s.goals} G</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-line bg-surface p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-ink">
                  Top Assisters (All Matches)
                </h4>
                <div className="max-h-96 space-y-1 overflow-y-auto">
                  {boards.topAssisters.map((a, idx) => (
                    <div
                      key={`${a.nationId}_${a.playerName}`}
                      className="flex items-center justify-between rounded bg-inset px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 font-mono-num text-muted">{idx + 1}</span>
                        <NationFlag nation={nations[a.nationId]} year={t.year} size="xs" />
                        <span className="font-semibold text-heading">{a.playerName}</span>
                      </div>
                      <span className="font-mono-num font-bold text-sky-ink">{a.assists} A</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
    {linkedMatch&&<Modal title="Archived match report" onClose={()=>setLinkedMatch(undefined)}>
      <section className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-lg border border-line bg-surface p-4">
        <header className="flex items-center justify-between gap-2 border-b border-line pb-3"><h2 className="font-bold">{t.name}</h2><button data-initial-focus type="button" aria-label="Close archived match" onClick={()=>setLinkedMatch(undefined)}><X size={20}/></button></header>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 text-center">
          <NationEntityLink nation={nations[linkedMatch.homeId??'']} inspect={onInspectNation}/>
          <strong>{linkedMatch.played?linkedMatch.homeScore+' – '+linkedMatch.awayScore:'vs'}</strong>
          <NationEntityLink nation={nations[linkedMatch.awayId??'']} inspect={onInspectNation}/>
        </div>
        {linkedMatch.played?<MatchReport match={displayMatchVenue(linkedMatch,t,nations)} nations={nations} year={linkedMatch.matchYear??t.year}/>:<p className="text-muted">No recorded result for this fixture.</p>}
      </section>
    </Modal>}
    </>
  );
};
