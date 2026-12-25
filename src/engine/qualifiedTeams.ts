import type { Nation, QualificationRoute, QualificationZone, Tournament, TournamentGroup } from '../types';
import {
  automaticRoutes, computeGroupStandings, extractZoneSlotOutcomes, getEraCompetitionRules,
  groupClinchCheck, is1990RunnerComparison, isZoneQualifyingDone,
} from './simulator';

// Count only guaranteed finals places. Other groups can still change the
// best runner-up rankings, and many early rounds only lead to another round.
function guaranteedPlaces(t: Tournament, z: QualificationZone, g: TournamentGroup) {
  const round = z.currentRound ?? 1;
  const seats = (z.directSlots ?? z.slots) - (z.lockedQualifiedIds?.length ?? 0);
  if (round >= (z.totalRounds ?? 1)) {
    if (z.zoneStageType === 'AFCON_2015') return 0;
    if (is1990RunnerComparison(z, t.year, t.type) && g.nationIds.length === 4) return 1;
    if (z.groups.some(group => group.directSlots != null || group.interconfedPlayoffSlots != null)) {
      const automatic = t.type === 'AFCON' ? g.nationIds.filter(id => z.automaticIds?.includes(id)).length : 0;
      return (g.directSlots ?? 1) - automatic;
    }
    return Math.floor(seats / z.groups.length);
  }
  switch (z.zoneStageType) {
    case 'REGIONAL_PATH':
      if (t.type==='WORLD_CUP' && z.confederation==='AFC' && round===4 && [2010,2014].includes(t.year)) return 2;
      return 0;
    case 'UEFA_2026':
    case 'CAF_2026':
    case 'UEFA_WC_32':
    case 'EURO_PLAYOFF_16':
      return round === 1 && seats >= z.groups.length ? 1 : 0;
    case 'EURO_PLAYOFF_24':
      if (round !== 1) return 0;
      return Math.min(2, Math.floor((seats - (seats >= 24 ? 4 : 3)) / z.groups.length));
    case 'AFC_2026':
      return round === 3 ? 2 : round === 4 ? 1 : 0;
    case 'AFC_WC_32':
    case 'AFC_2010_14':
    case 'AFC_2006':
      return round === 3 ? Math.floor(seats / z.groups.length) : 0;
    default:
      return 0;
  }
}

export function qualifiedTeams(t: Tournament, nations: Record<string, Nation>): QualificationRoute[] {
  if (t.status !== 'QUALIFYING') {
    // Older saves can predate the route ledger. The drawn field is authoritative.
    const routes = new Map(t.qualificationRoutes?.map(r => [r.nationId, r]));
    return t.participantIds.map(nationId => routes.get(nationId) ?? { nationId, kind: 'Direct' });
  }
  const routes = automaticRoutes(t);
  for (const z of t.qualificationZones ?? []) {
    const direct = new Set(z.lockedQualifiedIds);
    if (isZoneQualifyingDone(z)) {
      const { directIds } = extractZoneSlotOutcomes(z, nations, t.year, t.type);
      for (const id of directIds) direct.add(id);
    } else {
      const { pointsPerWin } = getEraCompetitionRules(t.type, t.year, z.confederation);
      for (const g of z.groups) {
        const places = guaranteedPlaces(t, z, g);
        if (places <= 0 || !g.matches.some(m => m.played)) continue;
        if ((z.isKnockoutTies || g.nationIds.length === 2) && g.matches.some(m => !m.played)) continue;
        const rows = computeGroupStandings(g, nations, t.year, t.type, z.confederation)
          .filter(r => !z.finalsExcludedIds?.includes(r.nationId) &&
            !z.automaticIds?.includes(r.nationId) && !z.playoffExclusions?.includes(r.nationId));
        const clinched = groupClinchCheck(g, rows, pointsPerWin);
        rows.forEach((r, index) => {
          if (clinched(index, places)) direct.add(r.nationId);
        });
      }
    }
    for (const nationId of direct) routes.push({ nationId, kind: 'Direct', zoneId: z.id });
  }
  for (const m of t.playoffMatches ?? []) {
    if (m.id.startsWith('PF_') && m.played && m.winnerId) {
      routes.push({ nationId: m.winnerId, kind: 'Playoff', matchId: m.id });
    }
  }
  if (t.type === 'EUROS' && t.year === 1992 && !nations.ussr?.active && nations.cis) {
    for (const r of routes) if (r.nationId === 'ussr') r.nationId = 'cis';
  }
  return routes.filter((r, i) => routes.findIndex(other => other.nationId === r.nationId) === i);
}
