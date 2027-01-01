import type { Match, Nation, QualificationZone, Tournament, TournamentGroup } from '../types';
import {
  advanceReviewedZone,
  drawQualificationPlayoffs,
  finalizeQualificationsAndDrawFinals,
  isZoneQualifyingDone,
  pendingReview,
  propagateQualificationPlayoffs,
} from './simulator';
import { withPrediction } from './simulationContext';

// Phase draws use a separate, repeatable stream. Neither traversing a forecast
// nor rebuilding one after an edit consumes the live simulation stream.
export function withQualificationProjectionDraw<T>(t: Tournament, key: string, operation: () => T): T {
  return withPrediction(t.id + '/qualification/' + key, 0, operation);
}

function pairingKey(m: Match) {
  return JSON.stringify([m.id, m.stage, m.homeId, m.awayId]);
}

function report(m: Match): Match {
  const prediction = m.predetermined;
  return !m.played && prediction?.played && pairingKey(prediction) === pairingKey(m)
    ? {...prediction} : {...m};
}

function resolvedGroup(g: TournamentGroup): TournamentGroup {
  const provisional = g.matches.some(m => !m.played);
  return {...g, matches: g.matches.map(report),
    ...(provisional ? {officialTable: undefined} : {})};
}

function resolvedZone(z: QualificationZone): QualificationZone {
  return {...z, groups: z.groups.map(resolvedGroup),
    completedRounds: z.completedRounds?.map(r => ({...r, groups: r.groups.map(resolvedGroup)}))};
}

// Preserve the raw reports, including original dates, prediction revisions and
// played/effect state. Do not transfer reports between opponents if a draw has
// changed. None of the materialized qualification scores escape this shadow.
function restoreGroup(g: TournamentGroup, source?: TournamentGroup): TournamentGroup {
  if (!source) return g;
  const originals = new Map(source.matches.map(m => [pairingKey(m), m]));
  const matches = g.matches.map(m => originals.get(pairingKey(m)) ?? m);
  return {...g, matches};
}

function restoreGroups(groups: TournamentGroup[], source?: TournamentGroup[]): TournamentGroup[] {
  return groups.map(g => restoreGroup(g, source?.find(s => s.name === g.name)));
}

function restoreZone(z: QualificationZone, original: QualificationZone): QualificationZone {
  const sourceForRound = (round: number) => round === (original.currentRound ?? 1)
    ? original.groups : original.completedRounds?.find(r => r.round === round)?.groups;
  return {...z, groups: restoreGroups(z.groups, sourceForRound(z.currentRound ?? 1)),
    completedRounds: z.completedRounds?.map(r => ({...r, groups: restoreGroups(r.groups, sourceForRound(r.round))}))};
}

function restoreQualification(t: Tournament, original: Tournament): Tournament {
  const oldPlayoffs = new Map(original.playoffMatches?.map(m => [pairingKey(m), m]));
  return {...t, qualificationZones: t.qualificationZones?.map(z => {
    const old = original.qualificationZones?.find(s => s.id === z.id);
    return old ? restoreZone(z, old) : z;
  }),
    playoffMatches: t.playoffMatches?.map(m => oldPlayoffs.get(pairingKey(m)) ?? m),
    // Stage-transition discipline only takes effect when that stage is real.
    suspendedPlayerKeys: original.suspendedPlayerKeys,
    yellowCardCounts: original.yellowCardCounts};
}

// One structural forecast advancement. The caller reserves the newly drawn
// fixtures and repeats until there is no further progress. A manual eligibility
// review remains a barrier until the caller explicitly permits it to advance.
export function projectQualificationStep(
  t: Tournament,
  nations: Record<string, Nation>,
  history: Tournament[],
  automaticReview = false,
): Tournament {
  if (t.status !== 'QUALIFYING' || !t.qualificationZones?.length) return t;
  const shadowZones = t.qualificationZones.map(resolvedZone);
  let advanced = false;
  const nextZones = shadowZones.map((z, i) => {
    if (pendingReview(z) && !automaticReview) return t.qualificationZones![i];
    const next = withQualificationProjectionDraw(t, 'zone/' + z.id + '/' + (z.currentRound ?? 1), () =>
      advanceReviewedZone(z, t, nations, history, automaticReview));
    if (next === z) return t.qualificationZones![i];
    advanced = true;
    return restoreZone(next, t.qualificationZones![i]);
  });
  if (advanced) return {...t, qualificationZones: nextZones};
  if (!shadowZones.every(isZoneQualifyingDone) || shadowZones.some(pendingReview)) return t;

  const shadow = {...t, qualificationZones: shadowZones};
  if (t.playoffPhase === 'PENDING') {
    const drawn = withQualificationProjectionDraw(t, 'playoffs', () =>
      drawQualificationPlayoffs(shadow, nations, history));
    return drawn === shadow ? t : restoreQualification(drawn, t);
  }
  if (t.playoffPhase === 'ACTIVE') {
    const old = t.playoffMatches ?? [];
    // Fill the dependent final from the reserved semifinal reports; keep a
    // final's own report detached until its pairing has been validated.
    const propagated = propagateQualificationPlayoffs(old.map(m => m.id.startsWith('PS_') ? report(m) : {...m}));
    const originals = new Map(old.map(m => [pairingKey(m), m]));
    const next = propagated.map(m => originals.get(pairingKey(m)) ?? m);
    const done = next.length > 0 && next.every(m => report(m).played);
    if (done) return {...t, playoffMatches: next, playoffPhase: 'DONE'};
    return next.some((m, i) => m !== old[i]) ? {...t, playoffMatches: next} : t;
  }
  const ready = {...shadow, playoffMatches: t.playoffMatches?.map(report)};
  const finals = withQualificationProjectionDraw(t, 'finals', () =>
    finalizeQualificationsAndDrawFinals(ready, nations, history));
  return finals === ready ? t : restoreQualification(finals, t);
}
