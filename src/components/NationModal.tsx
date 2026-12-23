import {TeamButton,TeamEditor} from './TeamEditor'
import {nationalReport} from '../engine/fixtures'
import {formFrom,matchDay,type Management} from '../engine/management'
import {getAllTournamentMatches,tournamentFixture} from '../engine/simulator'
import {Modal} from './Modal';
import React from 'react';
import { X, Users, Star, Trophy, Calendar, Shield, BarChart2, Award, Globe } from 'lucide-react';
import { CompetitionType, Nation, PlayerPosition, Tournament, RankingSnapshot } from '../types';
import { getSquadForNation, NEWGEN_START_YEAR } from '../engine/squads';
import {
  COMPETITION_META,
  computeNationAllTimeRecord,
  computeNationPrestigeBreakdown,
  getEffectiveConfederation,
} from '../engine/simulator';
import { NationRankingChart } from './NationRankingChart';
import { makeRankingSnapshot } from '../engine/rankingHistory';
import { NationFlag } from './NationFlag';
import { getNationTournamentRecordSummary } from '../data/historicalTitles';
import { getActiveStadiumsForNation, getPreviouslyRecordedGrounds, getStadiumDisplayName, venueLabel } from '../data/stadiums';

interface NationModalProps {
  active?:Tournament|null;
  management?:Management;
  configure?:(value:Management)=>void;
  nation: Nation | null;
  year: number;
  allNations: Record<string, Nation>;
  tournaments: Tournament[];
  career: Tournament[];
  customStadiums?: import("../types").Stadium[];
  playerRatingOffsets?: Record<string, number>;
  rankingHistory?: RankingSnapshot[];
  onClose: () => void;
}

const POS_BADGE: Record<PlayerPosition, string> = {
  GK: 'bg-amber-500/20 text-amber-ink border-amber-500/30',
  DF: 'bg-sky-500/20 text-sky-ink border-sky-500/30',
  MF: 'bg-emerald-500/20 text-emerald-ink border-emerald-500/30',
  FW: 'bg-rose-500/20 text-rose-ink border-rose-500/30',
};

export const NationModal: React.FC<NationModalProps> = ({
  nation,
  year,
  allNations,
  tournaments,
  career,
  customStadiums,
  playerRatingOffsets,
  rankingHistory = [],active,management,configure,
  onClose,
}) => {
  const [editing,edit]=React.useState(false)
  React.useEffect(()=>edit(false),[nation?.id])
  if (!nation) return null;

  const squad = getSquadForNation(nation, year, undefined, playerRatingOffsets);
  const recordedCount=squad.filter(p=>p.source==='documented').length;
  const totalTitles = (Object.values(nation.titles) as number[]).reduce((a, b) => a + b, 0);
  const record = computeNationAllTimeRecord(nation.id, career, null);
  const winPct = record.played > 0 ? Math.round((record.won / record.played) * 100) : 0;
  const completedForPrestige = tournaments;
  const prestige = computeNationPrestigeBreakdown(nation, year, completedForPrestige);

  return (
    <Modal title="Nation profile" onClose={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-line bg-surface p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3.5">
            <NationFlag nation={nation} year={year} size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-heading">{nation.name}</h2>
                <span className="rounded bg-raised px-2 py-0.5 font-mono-num text-xs font-bold text-ink">
                  {nation.code}
                </span>
                {nation.isHistorical && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-ink">
                    Historical
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-sky-ink" />
                  <span>{getEffectiveConfederation(nation, year)}</span>
                  {getEffectiveConfederation(nation, year) !== nation.confederation && (
                    <span className="text-[10px] text-amber-ink">
                      (later {nation.confederation})
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-accent-ink" />
                  {nation.isHistorical
                    ? `Active ${nation.foundedYear ?? nation.fifaJoinYear}${nation.dissolvedYear ? `–${nation.dissolvedYear}` : '+'}`
                    : `Joined FIFA: ${nation.fifaJoinYear}`}
                </span>
                <span className="font-mono-num font-bold text-emerald-ink">
                  Elo {nation.elo}
                </span>
                <span className="font-mono-num font-bold text-amber-ink">
                  Prestige {prestige.total}/100
                </span>
              </div>
            </div>
          </div>

          <button
            aria-label="Close nation profile" onClick={onClose}
            className="rounded p-1.5 text-muted hover:bg-raised hover:text-heading"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(nation.note || (nation.constituentIds && nation.constituentIds.length > 0)) && (
          <div className="mt-3.5 space-y-2 rounded-md border border-line bg-inset p-3 text-xs">
            {nation.note && <p className="text-ink">{nation.note}</p>}
            {nation.constituentIds && nation.constituentIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="font-semibold text-amber-ink">Inherits players from:</span>
                {nation.constituentIds.map((cid) => {
                  const c = allNations[cid];
                  if (!c) return null;
                  return (
                    <span
                      key={cid}
                      className="inline-flex items-center gap-1.5 rounded border border-line bg-canvas px-2 py-0.5 text-[11px] text-heading"
                    >
                      <NationFlag nation={c} year={year} size="xs" />
                      {c.name}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {configure&&<div className="mt-3 grid min-w-0 grid-cols-1 gap-2">
          <TeamButton open={editing} toggle={()=>edit(!editing)}/>
          {editing&&(()=>{
            const id=nation.id
            const game=active&&getAllTournamentMatches(active).find(m=>!m.played&&(m.homeId===id||m.awayId===id))
            const fixture=active&&game?tournamentFixture(active,game):undefined
            const y=fixture?.matchYear??active?.year??year
            const bans=new Set(Object.entries(active?.suspendedPlayerKeys??{}).filter(([,n])=>n>0).map(([key])=>key))
            const reports=career.flatMap(t=>getAllTournamentMatches(t)).filter(m=>!m.sharedFrom&&m.stats?.lineups?.[id]).map(nationalReport)
            return <TeamEditor key={id} id={id} name={nation.name} enabled={!!management?.enabled}
              saved={management?.teams[id]} roster={getSquadForNation(nation,y,active?.type,playerRatingOffsets)}
              form={formFrom(nation.workloads)} day={matchDay(y,fixture?.fixtureDate,nation.workloads?.at(-1)?.day)}
              bans={bans} reports={reports} note={(active?.name??String(y))+' · Selection follows competition eligibility.'}
              save={(enabled,plan)=>{
                const teams={...management?.teams}
                if(plan)teams[id]=plan
                else delete teams[id]
                configure({enabled,teams})
              }}/>
          })()}
        </div>}

        {/* Prestige & Historical Pedigree Breakdown */}
        <div className="mt-4 rounded-md border border-line bg-inset p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
              <Award className="h-3.5 w-3.5 text-amber-ink" />
              Prestige & Historical Pedigree ({prestige.total}/100)
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted">
              <Globe className="h-3 w-3 text-sky-ink" />
              <span>
                WC Apps: <strong className="font-mono-num text-heading">{prestige.wcApps}</strong> · Best:{' '}
                <strong className="text-amber-ink">{prestige.bestWcFinish}</strong>
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
            <div className="rounded bg-surface p-2">
              <div className="text-[10px] text-muted">Trophies</div>
              <div className="font-mono-num text-xs font-bold text-amber-ink">
                {prestige.trophyPts.toFixed(1)}
                <span className="text-[10px] font-normal text-muted"> / 44</span>
              </div>
            </div>
            <div className="rounded bg-surface p-2">
              <div className="text-[10px] text-muted">WC Pedigree</div>
              <div className="font-mono-num text-xs font-bold text-sky-ink">
                {prestige.wcPedigreePts.toFixed(1)}
                <span className="text-[10px] font-normal text-muted"> / 32</span>
              </div>
            </div>
            <div className="rounded bg-surface p-2">
              <div className="text-[10px] text-muted">Continental</div>
              <div className="font-mono-num text-xs font-bold text-emerald-ink">
                {prestige.continentalPts.toFixed(1)}
                <span className="text-[10px] font-normal text-muted"> / 11</span>
              </div>
            </div>
            <div className="rounded bg-surface p-2">
              <div className="text-[10px] text-muted">Hosting</div>
              <div className="font-mono-num text-xs font-bold text-accent-ink">
                {prestige.hostPts.toFixed(1)}
                <span className="text-[10px] font-normal text-muted"> / 3</span>
              </div>
            </div>
            <div className="rounded bg-surface p-2">
              <div className="text-[10px] text-muted">Elo Stature</div>
              <div className="font-mono-num text-xs font-bold text-rose-ink">
                {prestige.standingPts.toFixed(1)}
                <span className="text-[10px] font-normal text-muted"> / 18</span>
              </div>
            </div>
          </div>
        </div>

        <NationRankingChart key={nation.id} history={rankingHistory} current={makeRankingSnapshot(allNations, year, tournaments)} nationId={nation.id} />

        {/* All-Time Timeline Record */}
        <div className="mt-4 rounded-md border border-line bg-inset p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
            <BarChart2 className="h-3.5 w-3.5 text-accent-ink" />
            All-Time Record in This Timeline
          </div>
          <p className="mb-2 text-xs text-muted">Includes parked and abandoned results and awards. Level scores count as draws, including shootouts.</p>
          {record.played === 0 ? (
            <p className="text-xs text-muted">No competitive matches played in this timeline yet.</p>
          ) : (
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="rounded bg-surface p-2">
                <div className="text-[10px] text-muted">Played</div>
                <div className="font-mono-num text-sm font-bold text-heading">{record.played}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-[10px] text-muted">W - D - L</div>
                <div className="font-mono-num text-sm font-bold text-emerald-ink">
                  {record.won}-{record.drawn}-{record.lost}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-[10px] text-muted">Win %</div>
                <div className="font-mono-num text-sm font-bold text-accent-ink">{winPct}%</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-[10px] text-muted">GF / GA</div>
                <div className="font-mono-num text-sm font-bold text-heading">
                  {record.gf}/{record.ga}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-[10px] text-muted">Podiums</div>
                <div className="font-mono-num text-sm font-bold text-amber-ink">
                  {record.podiums.length}
                </div>
              </div>
            </div>
          )}
        </div>

        {(() => {
          const historySections = getNationTournamentRecordSummary(nation, year, tournaments, allNations);
          if (historySections.length === 0) return null;
          return (
            <div className="mt-4 fm-card rounded-md p-3">
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                <Globe className="h-3.5 w-3.5 text-sky-ink" />
                Major Tournament Record &amp; Lineage
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {historySections.map((sec) => {
                  const multiEntity = sec.entityRecords.length > 1;
                  return (
                    <div
                      key={sec.competition}
                      className="rounded border border-line bg-inset p-2.5 text-xs"
                    >
                      <div className="mb-1.5 border-b border-line pb-1 text-[11px] font-bold text-accent-ink">
                        {sec.title}
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        <div>
                          <span className="font-semibold text-muted">Appearances: </span>
                          {multiEntity ? (
                            <div className="mt-0.5 space-y-0.5 pl-2 text-heading">
                              {sec.entityRecords.map((er) => (
                                <div key={er.entityId}>
                                  <span className="font-mono-num font-bold text-heading">{er.appearances}</span> as{' '}
                                  <span className="font-medium text-accent-ink">{er.entityLabel}</span>{' '}
                                  <span className="text-muted">(first in {er.firstYear})</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-heading">
                              <strong className="font-mono-num text-heading">{sec.totalAppearances}</strong>{' '}
                              <span className="text-muted">(first in {sec.firstYear})</span>
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="font-semibold text-muted">Best result: </span>
                          {multiEntity ? (
                            <div className="mt-0.5 space-y-0.5 pl-2 text-heading">
                              {sec.entityRecords.map((er) => (
                                <div key={er.entityId}>
                                  <span className="text-accent-ink">As {er.entityLabel}:</span>{' '}
                                  <span
                                    className={
                                      er.bestFinishLabel === 'Champions'
                                        ? 'font-bold text-amber-ink'
                                        : 'font-semibold text-heading'
                                    }
                                  >
                                    {er.bestFinishLabel}
                                  </span>{' '}
                                  <span className="font-mono-num text-muted">
                                    ({er.bestYears.join(', ')})
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-heading">
                              <strong
                                className={
                                  sec.entityRecords[0].bestFinishLabel === 'Champions'
                                    ? 'text-amber-ink'
                                    : 'text-heading'
                                }
                              >
                                {sec.entityRecords[0].bestFinishLabel}
                              </strong>{' '}
                              <span className="font-mono-num text-muted">
                                ({sec.entityRecords[0].bestYears.join(', ')})
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
            <Trophy className="h-3.5 w-3.5 text-amber-ink" />
            Honors ({totalTitles})
          </div>
          {totalTitles === 0 ? (
            <p className="text-xs text-muted">No major international titles won yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(COMPETITION_META) as CompetitionType[]).map((comp) => {
                const count = nation.titles[comp] ?? 0;
                if (count === 0) return null;
                return (
                  <span
                    key={comp}
                    className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-ink"
                  >
                    {count}x {COMPETITION_META[comp].label}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
              <Users className="h-3.5 w-3.5 text-accent-ink" />
              {year} National Squad ({squad.length} {squad.length === 1 ? 'Player' : 'Players'})
            </div>
            <span className="text-[11px] text-muted">
              {recordedCount} documented this year · {squad.length-recordedCount} estimated or generated
            </span>
          </div>
          <details className="mb-2 text-xs text-muted">
            <summary className="cursor-pointer">How squad records are classified</summary>
            <p className="mt-1">Documented players have a squad or match record for this year. Reconstructed players use estimated career windows. Placeholders are database fillers. Generated players cover vacancies. Ratings are estimates.</p>
          </details>

          <div className="grid gap-1.5 sm:grid-cols-2">
            {squad.map((pl) => {
              const origin = pl.originNationId ? allNations[pl.originNationId] : null;
              return (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs ${
                    pl.source==='documented'
                      ? 'border-amber-500/35 bg-surface'
                      : 'border-line bg-inset'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`w-7 shrink-0 rounded border py-0.5 text-center font-mono-num text-[10px] font-bold ${POS_BADGE[pl.position]}`}
                    >
                      {pl.position}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-heading">{pl.name}</span>
                      <small className="block text-muted capitalize">{pl.source}{pl.birthDate?' · '+pl.birthDate.slice(0,4):''}</small>
                    </span>
                    {pl.source==='documented' && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-ink" />}
                    {origin && <NationFlag nation={origin} year={year} size="xs" />}
                  </div>
                  <span
                    className={`ml-2 font-mono-num text-xs font-bold ${
                      pl.rating >= 90
                        ? 'text-amber-ink'
                        : pl.rating >= 80
                          ? 'text-emerald-ink'
                          : 'text-muted'
                    }`}
                  >
                    {pl.rating}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          {(() => {
            const stadiums = getActiveStadiumsForNation(nation, year, allNations,customStadiums??[]);
            const pastGrounds = getPreviouslyRecordedGrounds(nation,year,stadiums);
            const namedCount = stadiums.filter(s => !s.id.startsWith('nat_ground_') && !s.id.startsWith('city_')).length;
            return (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                    <Globe className="h-3.5 w-3.5 text-sky-ink" />
                    {year} National Stadiums &amp; Venues ({namedCount})
                  </h3>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {stadiums.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-md border border-line bg-inset px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="break-words font-semibold text-heading">
                            {venueLabel(s.id, getStadiumDisplayName(s, year), s.city)}
                          </span>
                          {s.isGeneratedExpansion && (
                            <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[8px] font-bold uppercase text-amber-ink">
                              Expansion
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-muted">
                          {s.openedYear > 0 && (s.id.startsWith('pool_') ? 'Simulation pool since ' : s.id === 'prk_moranbong' ? 'Reopened ' : 'Opened ') + s.openedYear}
                          {s.altitude !== 'NONE' && ' · ' + s.altitude.toLowerCase() + ' elevation'}
                        </div>
                      </div>
                      <span className="ml-2 shrink-0 font-mono-num text-[11px] font-bold text-emerald-ink">
                        {s.capacity > 0 && s.capacity.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
                {pastGrounds.length > 0 && <details open={namedCount===0 ? true : undefined} className="mt-3 rounded-md border border-line bg-surface p-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-heading">Other recorded historical venues ({pastGrounds.length})</summary>
                  <p className="my-1.5 text-[10px] text-muted">Recorded in previous qualifiers; availability in {year} is not confirmed.</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {pastGrounds.map(s=><div key={s.id} className="rounded border border-line bg-inset p-2 text-xs">
                      <div className="font-semibold text-heading">{venueLabel(s.id,s.name,s.city)}</div>
                      <div className="text-[10px] text-muted">Last recorded: {Math.max(...s.observedYears!)}</div>
                    </div>)}
                  </div>
                </details>}
              </>
            );
          })()}
        </div>
      </div>
    </Modal>
  );
};
