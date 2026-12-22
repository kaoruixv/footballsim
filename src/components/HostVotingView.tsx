import {HelpText} from './FeatureHelp';
import React, { useState } from 'react';
import { Vote, CheckCircle2, Sparkles, RefreshCw, Search } from 'lucide-react';
import { CompetitionType, HostVoteResult, TimelineState } from '../types';
import { COMPETITION_META, getEligibleNations } from '../engine/simulator';
import { getNextCompetitionYear, isCompetitionScheduledInYear } from '../engine/schedule';
import { getHistoricalHostIds } from '../data/historicalHosts';
import { getHostVenueRequirements } from '../data/stadiums';
import { runHostVote, qualifiesHostBid } from '../engine/hostVoting';
import { NationFlag } from './NationFlag';

interface HostVotingViewProps {
  state: TimelineState;
  latestVote: HostVoteResult | null;
  onVoteComplete: (vote: HostVoteResult) => void;
  onUpdateDrift: (drift: number) => void;
  onLaunchTournamentWithHost: (type: CompetitionType, hostIdOrIds: string | string[]) => void;
}

export const HostVotingView: React.FC<HostVotingViewProps> = ({
  state,
  latestVote,
  onVoteComplete,
  onUpdateDrift,
  onLaunchTournamentWithHost,
}) => {
  const [competition, setCompetition] = useState<CompetitionType>('WORLD_CUP');
  const [customBids, setCustomBids] = useState<string[]>([]);
  const [voteMessage,setVoteMessage] = useState('');
  const [candSearch, setCandSearch] = useState('');

  const eligible = getEligibleNations(state.nations, competition, state.currentYear, [], false, state.settings.ignoreWw2Pause)
    .filter(n => qualifiesHostBid([n.id],competition,state.currentYear,state.nations));
  const eligibleIdSet = new Set(eligible.map((n) => n.id));
  const validCustomBids = customBids.filter((id) => eligibleIdSet.has(id));
  const filteredCandidates = eligible
    .filter((n) =>
      candSearch.trim()
        ? n.name.toLowerCase().includes(candSearch.toLowerCase()) ||
          n.code.toLowerCase().includes(candSearch.toLowerCase())
        : true
    )
    .slice(0, 60);
  const historicalHostIds = getHistoricalHostIds(competition, state.currentYear, state.nations);
  const historicalHosts = historicalHostIds.map((id) => state.nations[id]).filter(Boolean);

  const toggleCustomBid = (id: string) => {
    setCustomBids((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
          ? [...prev, id]
          : prev
    );
  };

  const handleHoldVote = () => {
    const recentHosts = state.tournaments.slice(-4).map((t) => t.hostId);
    const result = runHostVote(
      state.currentYear,
      competition,
      state.nations,
      recentHosts,
      state.settings.historicalDrift,
      validCustomBids.length > 0 ? validCustomBids : undefined, undefined, state.settings.ignoreWw2Pause
    );
    setVoteMessage(result ? '' : 'No qualified bids for this edition.');
    if (result) onVoteComplete(result);
  };

  return (
    <div className="space-y-4 p-4 lg:p-5">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-line bg-surface p-4 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Vote className="h-4 w-4 text-accent-ink" />
              <h2 className="text-sm font-bold text-heading">Congress Host Selection</h2>
            </div>
            <span className="rounded bg-raised px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-ink">
              {state.currentYear}
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <label className="font-bold uppercase tracking-wider text-muted">
                Competition
              </label>
              {isCompetitionScheduledInYear(competition, state.currentYear, state.scenarioId, false, state.startYear, state.settings.ignoreWw2Pause, state.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false)) ? (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-ink">
                  Scheduled in {state.currentYear}
                </span>
              ) : (
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-ink">
                  Off-cycle ·{' '}
                  {getNextCompetitionYear(competition, state.currentYear, state.scenarioId, state.startYear, state.settings.ignoreWw2Pause, state.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false))
                    ? `Next ${getNextCompetitionYear(competition, state.currentYear, state.scenarioId, state.startYear, state.settings.ignoreWw2Pause, state.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false))}`
                    : 'Discontinued'}
                </span>
              )}
            </div>
            <select aria-label="Host competition"
              value={competition}
              onChange={(e) => {
                setCompetition(e.target.value as CompetitionType);
                setCustomBids([]);
                setVoteMessage('');
              }}
              className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
            >
              {(Object.keys(COMPETITION_META) as CompetitionType[]).map((c) => (
                <option key={c} value={c}>
                  [{COMPETITION_META[c].shortLabel}] {COMPETITION_META[c].label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-md border border-line bg-inset p-3">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-heading"><HelpText>Historical Drift</HelpText></span>
              <span className="font-mono-num font-bold text-accent-ink">
                {state.settings.historicalDrift}%
              </span>
            </div>
            <input aria-label="Historical drift"
              type="range"
              min={0}
              max={100}
              value={state.settings.historicalDrift}
              onChange={(e) => onUpdateDrift(Number(e.target.value))}
              className="w-full accent-[#7c5cff]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-muted">
              <span>0% Real Historical Host</span>
              <span>100% Open Alternate Vote</span>
            </div>
            {historicalHosts.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-ink">
                <span>Real {state.currentYear} Host{historicalHosts.length > 1 ? 's' : ''}:</span>
                {historicalHosts.map((hh, idx) => (
                  <span key={hh.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-amber-ink/70">/</span>}
                    <NationFlag nation={hh} year={state.currentYear} size="xs" />
                    <strong>{hh.name}</strong>
                  </span>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-[11px] text-muted">
                No historical host record for {state.currentYear}{' '}
                {COMPETITION_META[competition].shortLabel} — open Congress vote.
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-bold uppercase tracking-wider text-muted">
                Bid Candidates ({validCustomBids.length > 0 ? `${validCustomBids.length}/4 custom` : 'Auto shortlist'})
              </span>
              {validCustomBids.length > 0 && (
                <button
                  onClick={() => setCustomBids([])}
                  className="text-accent-ink hover:underline"
                >
                  Reset to Auto
                </button>
              )}
            </div>
            <div className="relative mb-1.5">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3 w-3 text-muted" />
              <input aria-label="Search eligible candidate nation"
                type="text"
                placeholder="Search eligible candidate nation..."
                value={candSearch}
                onChange={(e) => setCandSearch(e.target.value)}
                className="w-full rounded border border-line bg-canvas py-1 pl-7 pr-2.5 text-[11px] text-heading placeholder-[#4e5672] focus:border-accent focus:outline-none"
              />
            </div>
            <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto rounded-md border border-line bg-canvas p-2">
              {filteredCandidates.map((n) => {
                const selected = validCustomBids.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => toggleCustomBid(n.id)}
                    className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition ${
                      selected
                        ? 'border-accent bg-accent/20 text-heading'
                        : 'border-line bg-surface text-muted hover:text-heading'
                    }`}
                  >
                    <NationFlag nation={n} year={state.currentYear} size="xs" />
                    <span className="font-mono-num">{n.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-md border border-line bg-inset px-3 py-2 text-[11px]">
            {(() => {
              const req = getHostVenueRequirements(competition, state.currentYear);
              return (
                <div className="flex items-center justify-between text-ink">
                  <span className="font-semibold">FIFA Venue Requirement</span>
                  <span className="font-mono-num text-amber-ink">
                    Min {req.minVenues} Venues ({Math.round(req.minCapacity / 1000)}k+ · {Math.round(req.minFinalCapacity / 1000)}k+ Final)
                  </span>
                </div>
              );
            })()}
          </div>

          {voteMessage && <p role="status" className="text-xs text-amber-ink">{voteMessage}</p>}
          <button
            onClick={handleHoldVote}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-accent py-2.5 text-xs font-bold text-white transition hover:bg-accent-hover"
          >
            <Vote className="h-4 w-4" />
            Hold {state.currentYear} FIFA Congress Ballot
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-bold text-heading">Congress Ballot Results</h2>
            {latestVote && (
              <button
                onClick={handleHoldVote}
                className="flex items-center gap-1 rounded border border-line bg-raised px-2.5 py-1 text-[11px] font-semibold text-heading hover:bg-raised"
              >
                <RefreshCw className="h-3 w-3" />
                Re-Vote
              </button>
            )}
          </div>

          {!latestVote ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-md border border-dashed border-line text-center text-xs text-muted">
              <Vote className="mb-2 h-8 w-8 opacity-40" />
              <p>Click &ldquo;Hold FIFA Congress Ballot&rdquo; to simulate multi-round host voting.</p>
              <p className="mt-1">
                All active FIFA associations vote based on confederation alliances, prestige,
                rotation, and Historical Drift.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3.5">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-emerald-ink">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Host Elected · {latestVote.year} {COMPETITION_META[latestVote.competition].label}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-lg font-extrabold text-heading">
                    {(latestVote.winnerIds ?? [latestVote.winnerId]).map((wid, idx) => (
                      <span key={wid} className="inline-flex items-center gap-1.5">
                        {idx > 0 && <span className="text-muted">/</span>}
                        <NationFlag
                          nation={state.nations[wid]}
                          year={latestVote.year}
                          size="md"
                        />
                        <span>{state.nations[wid]?.name}</span>
                      </span>
                    ))}
                    {!latestVote.wasHistoricalOutcome && latestVote.historicalHostId && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-ink">
                        ALT HOST DRIFT
                      </span>
                    )}
                  </div>
                  {(() => {
                    const winCand = latestVote.bidCandidates?.find(
                      (c) => c.nationIds.join('+') === (latestVote.winnerIds ?? [latestVote.winnerId]).join('+')
                    );
                    if (!winCand || winCand.requiredVenues === undefined) return null;
                    return (
                      <div className="mt-1 text-[11px]">
                        {(winCand.plannedNewVenues ?? 0) > 0 ? (
                          <span className="text-amber-ink">
                            {winCand.qualifiedVenues}/{winCand.requiredVenues} Venues Ready · +{winCand.plannedNewVenues} New Host Stadium{(winCand.plannedNewVenues ?? 0) > 1 ? 's' : ''} Constructed
                          </span>
                        ) : (
                          <span className="text-emerald-ink">
                            {winCand.qualifiedVenues}/{winCand.requiredVenues} Qualified Venues Ready
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <p className="mt-1 text-xs text-ink">{latestVote.summary}</p>
                </div>

                <button
                  onClick={() =>
                    onLaunchTournamentWithHost(
                      latestVote.competition,
                      latestVote.winnerIds ?? [latestVote.winnerId]
                    )
                  }
                  className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Stage in{' '}
                  {(latestVote.winnerIds ?? [latestVote.winnerId])
                    .map((id) => state.nations[id]?.code)
                    .filter(Boolean)
                    .join('/')}
                </button>
              </div>

              <div className="space-y-3">
                {latestVote.rounds.map((r) => {
                  const total = r.votes.reduce((s, v) => s + v.votes, 0);
                  return (
                    <div
                      key={r.round}
                      className="rounded-md border border-line bg-inset p-3"
                    >
                      <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase text-muted">
                        <span>Ballot Round {r.round}</span>
                        <span className="font-mono-num">{total} Member Votes</span>
                      </div>
                      <div className="space-y-2">
                        {r.votes.map((v, idx) => {
                          const coHostIds = v.nationIds ?? [v.nationId];
                          const pct = total > 0 ? Math.round((v.votes / total) * 100) : 0;
                          const isWinner = r.round === latestVote.rounds.length && idx === 0;
                          const histKey = (
                            latestVote.historicalHostIds ??
                            (latestVote.historicalHostId ? [latestVote.historicalHostId] : [])
                          )
                            .slice()
                            .sort()
                            .join('+');
                          const candKey = coHostIds.slice().sort().join('+');
                          const isHistCand = Boolean(histKey && candKey === histKey);
                          return (
                            <div key={v.bidId ?? v.nationId} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="flex flex-wrap items-center gap-1.5 font-semibold text-heading">
                                  {coHostIds.map((hid, hIdx) => (
                                    <span key={hid} className="inline-flex items-center gap-1">
                                      {hIdx > 0 && <span className="text-muted">/</span>}
                                      <NationFlag
                                        nation={state.nations[hid]}
                                        year={latestVote.year}
                                        size="xs"
                                      />
                                      <span>{state.nations[hid]?.name}</span>
                                    </span>
                                  ))}
                                  {coHostIds.length > 1 && (
                                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] text-sky-ink">
                                      JOINT BID
                                    </span>
                                  )}
                                  {isHistCand && (
                                    <span className="rounded bg-raised px-1.5 py-0.5 text-[9px] text-amber-ink">
                                      HISTORICAL
                                    </span>
                                  )}
                                  {v.eliminated && (
                                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] text-rose-ink">
                                      ELIMINATED
                                    </span>
                                  )}
                                </span>
                                <span className="font-mono-num font-bold text-heading">
                                  {v.votes} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-sm bg-canvas">
                                <div
                                  className={`h-full transition-all ${
                                    isWinner
                                      ? 'bg-emerald-500'
                                      : v.eliminated
                                        ? 'bg-rose-500/60'
                                        : 'bg-accent'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
