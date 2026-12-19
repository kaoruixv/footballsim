import React from 'react';
import { X, Users, Star, Trophy, Calendar, Shield, BarChart2, Award, Globe } from 'lucide-react';
import { CompetitionType, Nation, PlayerPosition, Tournament } from '../types';
import { getSquadForNation, NEWGEN_START_YEAR } from '../engine/squads';
import {
  COMPETITION_META,
  computeNationAllTimeRecord,
  computeNationPrestigeBreakdown,
  getEffectiveConfederation,
} from '../engine/simulator';
import { NationFlag } from './NationFlag';
import { getNationTournamentRecordSummary } from '../data/historicalTitles';
import { getActiveStadiumsForNation, getStadiumDisplayName } from '../data/stadiums';

interface NationModalProps {
  nation: Nation | null;
  year: number;
  allNations: Record<string, Nation>;
  tournaments: Tournament[];
  activeTournament: Tournament | null;
  playerRatingOffsets?: Record<string, number>;
  onClose: () => void;
}

const POS_BADGE: Record<PlayerPosition, string> = {
  GK: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  DF: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  MF: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  FW: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
};

export const NationModal: React.FC<NationModalProps> = ({
  nation,
  year,
  allNations,
  tournaments,
  activeTournament,
  playerRatingOffsets,
  onClose,
}) => {
  if (!nation) return null;

  const squad = getSquadForNation(nation, year, undefined, playerRatingOffsets);
  const realCount = squad.filter((p) => p.isReal).length;
  const totalTitles = (Object.values(nation.titles) as number[]).reduce((a, b) => a + b, 0);
  const record = computeNationAllTimeRecord(nation.id, tournaments, activeTournament);
  const winPct = record.played > 0 ? Math.round((record.won / record.played) * 100) : 0;
  const completedForPrestige = activeTournament
    ? [...tournaments, activeTournament]
    : tournaments;
  const prestige = computeNationPrestigeBreakdown(nation, year, completedForPrestige);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#2a3147] bg-[#181c2b] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#2a3147] pb-4">
          <div className="flex items-center gap-3.5">
            <NationFlag nation={nation} year={year} size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">{nation.name}</h2>
                <span className="rounded bg-[#20263a] px-2 py-0.5 font-mono-num text-xs font-bold text-[#c3cbe0]">
                  {nation.code}
                </span>
                {nation.isHistorical && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    Historical
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#8c95b2]">
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-sky-400" />
                  <span>{getEffectiveConfederation(nation, year)}</span>
                  {getEffectiveConfederation(nation, year) !== nation.confederation && (
                    <span className="text-[10px] text-amber-300">
                      (later {nation.confederation})
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#9b82ff]" />
                  {nation.isHistorical
                    ? `Active ${nation.foundedYear ?? nation.fifaJoinYear}${nation.dissolvedYear ? `–${nation.dissolvedYear}` : '+'}`
                    : `Joined FIFA: ${nation.fifaJoinYear}`}
                </span>
                <span className="font-mono-num font-bold text-emerald-300">
                  Elo {nation.elo}
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  Prestige {prestige.total}/100
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded p-1.5 text-[#8c95b2] hover:bg-[#20263a] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(nation.note || (nation.constituentIds && nation.constituentIds.length > 0)) && (
          <div className="mt-3.5 space-y-2 rounded-md border border-[#2a3147] bg-[#141724] p-3 text-xs">
            {nation.note && <p className="text-[#c3cbe0]">{nation.note}</p>}
            {nation.constituentIds && nation.constituentIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="font-semibold text-amber-300">Inherits players from:</span>
                {nation.constituentIds.map((cid) => {
                  const c = allNations[cid];
                  if (!c) return null;
                  return (
                    <span
                      key={cid}
                      className="inline-flex items-center gap-1.5 rounded border border-[#2a3147] bg-[#0f1119] px-2 py-0.5 text-[11px] text-[#e6e9f2]"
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

        {/* Prestige & Historical Pedigree Breakdown */}
        <div className="mt-4 rounded-md border border-[#2a3147] bg-[#141724] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
              <Award className="h-3.5 w-3.5 text-amber-400" />
              Prestige & Historical Pedigree ({prestige.total}/100)
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#8c95b2]">
              <Globe className="h-3 w-3 text-sky-400" />
              <span>
                WC Apps: <strong className="font-mono-num text-white">{prestige.wcApps}</strong> · Best:{' '}
                <strong className="text-amber-300">{prestige.bestWcFinish}</strong>
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
            <div className="rounded bg-[#181c2b] p-2">
              <div className="text-[10px] text-[#707999]">Trophies</div>
              <div className="font-mono-num text-xs font-bold text-amber-300">
                {prestige.trophyPts.toFixed(1)}
                <span className="text-[10px] font-normal text-[#707999]"> / 44</span>
              </div>
            </div>
            <div className="rounded bg-[#181c2b] p-2">
              <div className="text-[10px] text-[#707999]">WC Pedigree</div>
              <div className="font-mono-num text-xs font-bold text-sky-300">
                {prestige.wcPedigreePts.toFixed(1)}
                <span className="text-[10px] font-normal text-[#707999]"> / 32</span>
              </div>
            </div>
            <div className="rounded bg-[#181c2b] p-2">
              <div className="text-[10px] text-[#707999]">Continental</div>
              <div className="font-mono-num text-xs font-bold text-emerald-300">
                {prestige.continentalPts.toFixed(1)}
                <span className="text-[10px] font-normal text-[#707999]"> / 11</span>
              </div>
            </div>
            <div className="rounded bg-[#181c2b] p-2">
              <div className="text-[10px] text-[#707999]">Hosting</div>
              <div className="font-mono-num text-xs font-bold text-[#c5b8ff]">
                {prestige.hostPts.toFixed(1)}
                <span className="text-[10px] font-normal text-[#707999]"> / 3</span>
              </div>
            </div>
            <div className="rounded bg-[#181c2b] p-2">
              <div className="text-[10px] text-[#707999]">Elo Stature</div>
              <div className="font-mono-num text-xs font-bold text-rose-300">
                {prestige.standingPts.toFixed(1)}
                <span className="text-[10px] font-normal text-[#707999]"> / 18</span>
              </div>
            </div>
          </div>
        </div>

        {/* All-Time Timeline Record */}
        <div className="mt-4 rounded-md border border-[#2a3147] bg-[#141724] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
            <BarChart2 className="h-3.5 w-3.5 text-[#9b82ff]" />
            All-Time Record in This Timeline
          </div>
          {record.played === 0 ? (
            <p className="text-xs text-[#707999]">No competitive matches played in this timeline yet.</p>
          ) : (
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="rounded bg-[#181c2b] p-2">
                <div className="text-[10px] text-[#707999]">Played</div>
                <div className="font-mono-num text-sm font-bold text-white">{record.played}</div>
              </div>
              <div className="rounded bg-[#181c2b] p-2">
                <div className="text-[10px] text-[#707999]">W - D - L</div>
                <div className="font-mono-num text-sm font-bold text-emerald-300">
                  {record.won}-{record.drawn}-{record.lost}
                </div>
              </div>
              <div className="rounded bg-[#181c2b] p-2">
                <div className="text-[10px] text-[#707999]">Win %</div>
                <div className="font-mono-num text-sm font-bold text-[#c5b8ff]">{winPct}%</div>
              </div>
              <div className="rounded bg-[#181c2b] p-2">
                <div className="text-[10px] text-[#707999]">GF / GA</div>
                <div className="font-mono-num text-sm font-bold text-white">
                  {record.gf}/{record.ga}
                </div>
              </div>
              <div className="rounded bg-[#181c2b] p-2">
                <div className="text-[10px] text-[#707999]">Podiums</div>
                <div className="font-mono-num text-sm font-bold text-amber-300">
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
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                Major Tournament Record &amp; Lineage
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {historySections.map((sec) => {
                  const multiEntity = sec.entityRecords.length > 1;
                  return (
                    <div
                      key={sec.competition}
                      className="rounded border border-[#23293d] bg-[#141724] p-2.5 text-xs"
                    >
                      <div className="mb-1.5 border-b border-[#23293d] pb-1 text-[11px] font-bold text-[#9b82ff]">
                        {sec.title}
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        <div>
                          <span className="font-semibold text-[#8c95b2]">Appearances: </span>
                          {multiEntity ? (
                            <div className="mt-0.5 space-y-0.5 pl-2 text-[#e6e9f2]">
                              {sec.entityRecords.map((er) => (
                                <div key={er.entityId}>
                                  <span className="font-mono-num font-bold text-white">{er.appearances}</span> as{' '}
                                  <span className="font-medium text-[#c5b8ff]">{er.entityLabel}</span>{' '}
                                  <span className="text-[#707999]">(first in {er.firstYear})</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#e6e9f2]">
                              <strong className="font-mono-num text-white">{sec.totalAppearances}</strong>{' '}
                              <span className="text-[#707999]">(first in {sec.firstYear})</span>
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="font-semibold text-[#8c95b2]">Best result: </span>
                          {multiEntity ? (
                            <div className="mt-0.5 space-y-0.5 pl-2 text-[#e6e9f2]">
                              {sec.entityRecords.map((er) => (
                                <div key={er.entityId}>
                                  <span className="text-[#c5b8ff]">As {er.entityLabel}:</span>{' '}
                                  <span
                                    className={
                                      er.bestFinishLabel === 'Champions'
                                        ? 'font-bold text-amber-300'
                                        : 'font-semibold text-white'
                                    }
                                  >
                                    {er.bestFinishLabel}
                                  </span>{' '}
                                  <span className="font-mono-num text-[#707999]">
                                    ({er.bestYears.join(', ')})
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#e6e9f2]">
                              <strong
                                className={
                                  sec.entityRecords[0].bestFinishLabel === 'Champions'
                                    ? 'text-amber-300'
                                    : 'text-white'
                                }
                              >
                                {sec.entityRecords[0].bestFinishLabel}
                              </strong>{' '}
                              <span className="font-mono-num text-[#707999]">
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
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            Honors ({totalTitles})
          </div>
          {totalTitles === 0 ? (
            <p className="text-xs text-[#707999]">No major international titles won yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(COMPETITION_META) as CompetitionType[]).map((comp) => {
                const count = nation.titles[comp] ?? 0;
                if (count === 0) return null;
                return (
                  <span
                    key={comp}
                    className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-200"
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
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
              <Users className="h-3.5 w-3.5 text-[#9b82ff]" />
              {year} National Squad ({squad.length} {squad.length === 1 ? 'Player' : 'Players'})
            </div>
            <span className="text-[11px] text-[#8c95b2]">
              {realCount === squad.length && realCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {year < NEWGEN_START_YEAR
                    ? `${realCount} Real Players`
                    : `${realCount} Real Stars`}
                </span>
              ) : realCount > 0 && realCount < squad.length ? (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {realCount} Real · {squad.length - realCount} Newgens
                </span>
              ) : (
                `Newgen Squad (${year})`
              )}
            </span>
          </div>

          <div className="grid gap-1.5 sm:grid-cols-2">
            {squad.map((pl) => {
              const origin = pl.originNationId ? allNations[pl.originNationId] : null;
              return (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs ${
                    pl.isReal
                      ? 'border-amber-500/35 bg-[#1c1b29]'
                      : 'border-[#2a3147] bg-[#141724]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`w-7 shrink-0 rounded border py-0.5 text-center font-mono-num text-[10px] font-bold ${POS_BADGE[pl.position]}`}
                    >
                      {pl.position}
                    </span>
                    <span className="truncate font-semibold text-white">{pl.name}</span>
                    {pl.isReal && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
                    {origin && <NationFlag nation={origin} year={year} size="xs" />}
                  </div>
                  <span
                    className={`ml-2 font-mono-num text-xs font-bold ${
                      pl.rating >= 90
                        ? 'text-amber-300'
                        : pl.rating >= 80
                          ? 'text-emerald-300'
                          : 'text-[#8c95b2]'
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
            const stadiums = getActiveStadiumsForNation(nation, year, allNations);
            return (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                    <Globe className="h-3.5 w-3.5 text-sky-400" />
                    {year} National Stadiums &amp; Venues ({stadiums.length})
                  </h3>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {stadiums.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-white">
                            {getStadiumDisplayName(s, year)}
                          </span>
                          {s.isGeneratedExpansion && (
                            <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[8px] font-bold uppercase text-amber-300">
                              Expansion
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#707999]">
                          {s.city} · Built {s.openedYear}
                          · {s.lat.toFixed(2)}°, {s.lng.toFixed(2)}° · {s.climate.toLowerCase().replace(/_/g,' ')} · {s.altitude.toLowerCase()} altitude tier
                        </div>
                      </div>
                      <span className="ml-2 shrink-0 font-mono-num text-[11px] font-bold text-emerald-300">
                        {s.capacity.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
