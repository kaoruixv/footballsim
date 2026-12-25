import type { Nation, QualificationZone, Tournament, TournamentGroup } from '../types';
import {
  annulledGroupTeams, computeGroupStandings, extractZoneSlotOutcomes, getEraCompetitionRules,
  is1990RunnerComparison, isZoneQualifyingDone, nationsLeaguePriority,
} from './simulator';
import { qualifiedTeams } from './qualifiedTeams';

export type QualificationStatus = 'QUALIFIED' | 'CONTENDING' | 'ELIMINATED';

// The last place that can still lead to the finals, including a playoff.
// For formats with other ways back in, wait for the next stage to be drawn.
function contentionCutoff(t: Tournament, z: QualificationZone, g: TournamentGroup) {
  const round = z.currentRound ?? 1;
  if (round >= (z.totalRounds ?? 1)) {
    if (z.zoneStageType === 'AFCON_2015') return 3;
    if (is1990RunnerComparison(z, t.year, t.type) && g.nationIds.length === 4) return 2;
    if (z.groups.some(group => group.directSlots != null || group.interconfedPlayoffSlots != null)) {
      const hosts = t.type === 'AFCON' ? g.nationIds.filter(id => z.automaticIds?.includes(id)).length : 0;
      return (g.directSlots ?? 1) - hosts + (g.interconfedPlayoffSlots ?? 0);
    }
    const seats = (z.directSlots ?? z.slots) - (z.lockedQualifiedIds?.length ?? 0)
      + (z.playoffBerths ?? 0) - (z.lockedPlayoffIds?.length ?? 0);
    return Math.ceil(seats / z.groups.length);
  }
  if (z.zoneStageType === 'ASIAN_MULTI_24') return;
  // Guam and Nepal's withdrawals open another place for the best losing side.
  if (z.zoneStageType === 'AFC_2006' && round === 1 &&
      z.withdrawnIds?.includes('guam') && z.withdrawnIds.includes('nepal')) return;
  if (z.zoneStageType === 'UEFA_WC_32' && round === 1 && t.year !== 2022) return 2;
  if (z.zoneStageType === 'EURO_PLAYOFF_16' && round === 1) return 2;
  if (z.zoneStageType === 'EURO_PLAYOFF_24' && round === 1 && t.year === 2016) return 3;
  if (z.zoneStageType === 'AFC_WC_32' && round === 2 && z.groups.length === 8) return 2;
  if (['AFC_2006', 'AFC_2010_14', 'AFC_WC_32'].includes(z.zoneStageType ?? '') && round === 3) return 3;
  if (z.zoneStageType === 'AFC_1998' || z.zoneStageType === 'AFC_2002') return round === 1 ? 1 : 2;
  if (z.zoneStageType === 'UEFA_2026' && round === 1) return 2;
  if (z.zoneStageType === 'CAF_2026' && round === 1) return 2;
  if (z.zoneStageType === 'REGIONAL_PATH') {
    const index=z.groups.indexOf(g);
    if(t.type==='ASIAN_CUP'){
      if(round===2 || (t.year===2019 && round===3)) return;
      return 1;
    }
    if(z.confederation==='OFC'){
      if(t.year===2022 && round===2) return 2;
      if(t.year===1998 && round===1) return index===0?2:1;
      if(t.year===2010 && round<=3) return round===3 && index===1 ? 1 : 2;
    }
    if(z.confederation==='AFC'){
      if([2010,2014].includes(t.year)) return [0,1,1,2,3][round];
      if([1974,1982].includes(t.year) && round===1) return 2;
      if(t.year===1974 && round===2 && index<2) return 2;
      if(t.year===1982 && round===2 && index>=3) return 2;
      if(t.year===1978 && round===1 && index===0) return 2;
    }
    return 1;
  }
  if (z.zoneStageType === 'CONCACAF_HEX') {
    if (round === (z.totalRounds ?? 1)-1) return 2;
    if (t.year === 2002 && (round === 3 || (round === 1 && g.nationIds.length === 3))) return 2;
    return 1;
  }
  if (z.zoneStageType === 'CONCACAF_2026' && round === 2) return 2;
  if (z.zoneStageType === 'AFC_2026') return [0, 1, 2, 4, 2][round];
  if (z.zoneStageType === 'OFC_2026' && round === 3) return 2;
  if (z.zoneStageType === 'UEFA_1986') return (g.directSlots ?? 1) + (g.playoffSlots ?? 0) + (g.interconfedPlayoffSlots ?? 0);
  if (z.isKnockoutTies && g.nationIds.length === 2) return 1;
}

function zoneContenders(t: Tournament, z: QualificationZone, nations: Record<string, Nation>) {
  if (isZoneQualifyingDone(z)) {
    return t.playoffMatches?.length ? [] : extractZoneSlotOutcomes(z, nations, t.year, t.type).icPoIds;
  }
  const live = new Set([...(z.byeTeamIds ?? []), ...(z.lockedPlayoffIds ?? [])]);
  if (z.zoneStageType === 'ASIAN_MULTI_24' && z.currentRound === 2) {
    for (const id of z.r1LoserIds ?? []) live.add(id);
  }
  const { pointsPerWin } = getEraCompetitionRules(t.type, t.year, z.confederation);
  const outside = new Set<string>();
  const possibleThird = new Set<string>();
  for (const g of z.groups) {
    const cutoff = contentionCutoff(t, z, g);
    const rows = computeGroupStandings(g, nations, t.year, t.type, z.confederation);
    const finished = g.matches.every(m => m.played);
    const unavailable = new Set([...(g.suspendedIds ?? []), ...(g.withdrawnIds ?? []),
      ...annulledGroupTeams(g), ...(z.finalsExcludedIds ?? [])]);
    if (t.type === 'AFCON' && g.directSlots != null) {
      for (const host of z.automaticIds ?? []) unavailable.add(host);
    }
    const eligible = rows.filter(r => !unavailable.has(r.nationId));
    for (const [index, row] of eligible.entries()) {
      const id = row.nationId;
      if (g.walkoverWinnerId && id !== g.walkoverWinnerId) continue;
      // A first-leg loss or an unresolved annulment is not an elimination.
      if (cutoff == null || (!finished && (z.isKnockoutTies || g.nationIds.length === 2 || g.annulAfter))) {
        live.add(id);
        continue;
      }
      const left = g.matches.filter(m => !m.played && (m.homeId === id || m.awayId === id)).length;
      const maximum = row.points + left * pointsPerWin;
      const best = finished ? index : eligible.filter(other => other.points > maximum).length;
      if (best < cutoff) live.add(id);
      else {
        outside.add(id);
        if (best === 2) possibleThird.add(id);
      }
    }
  }
  // UEFA can restore teams outside the top two through Nations League priority.
  // Only count higher-priority teams that are already certain to need this route.
  if (z.zoneStageType === 'UEFA_2026' && (z.currentRound ?? 1) === 1) {
    let places = 16 - z.groups.length;
    const { ids } = nationsLeaguePriority(z, t.linkedNationsLeague, t.year);
    for (const id of new Set(ids)) {
      if (places <= 0) break;
      if (outside.has(id) && nations[id]?.active && !z.playoffExclusions?.includes(id)) {
        live.add(id);
        places--;
      }
    }
    if (places > 0) for (const id of possibleThird) live.add(id);
  }
  return live;
}

export function qualificationStatus(t: Tournament, nations: Record<string, Nation>) {
  const entrants = new Set<string>();
  const live = new Set<string>();
  for (const z of t.qualificationZones ?? []) {
    for (const round of [...(z.completedRounds ?? []), z]) {
      for (const group of round.groups) for (const id of group.nationIds) entrants.add(id);
      for (const id of round.byeTeamIds ?? []) entrants.add(id);
    }
    for (const id of [...(z.lockedPlayoffIds ?? []), ...(z.lockedQualifiedIds ?? [])]) entrants.add(id);
    if (t.status === 'QUALIFYING') for (const id of zoneContenders(t, z, nations)) live.add(id);
  }
  const playoffLosers = new Set<string>();
  for (const m of t.playoffMatches ?? []) {
    for (const id of [m.homeId, m.awayId]) {
      if (!id) continue;
      entrants.add(id);
      if (m.played && m.winnerId && id !== m.winnerId) playoffLosers.add(id);
      else live.add(id);
    }
  }
  for (const id of playoffLosers) live.delete(id);
  const result = new Map<string, QualificationStatus>();
  for (const id of entrants) result.set(id, 'ELIMINATED');
  if (t.status === 'QUALIFYING') for (const id of live) result.set(id, 'CONTENDING');
  for (const { nationId } of qualifiedTeams(t, nations)) result.set(nationId, 'QUALIFIED');
  return result;
}
