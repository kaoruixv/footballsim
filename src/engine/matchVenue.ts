import type { Match, Nation } from '../types';
import { computeEnvironmentDeltaForVenue, getNationGeography } from '../data/geography';
import { getActiveCustomStadiums, HISTORICAL_STADIUMS, pickStadiumForMatch } from '../data/stadiums';

export function matchVenue(match: Match, nations: Record<string,Nation>, hosts: string[], year: number, strength: number) {
  const home = nations[match.homeId!];
  const away = nations[match.awayId!];
  const qualifier = match.stage === 'QUAL';
  const venueNation = qualifier ? home : nations[hosts[0]] ?? home;
  const saved = match.venueId && (HISTORICAL_STADIUMS.find(s=>s.id===match.venueId) ?? getActiveCustomStadiums().find(s=>s.id===match.venueId));
  const stadium = saved || pickStadiumForMatch(venueNation, hosts, nations, year, match.stage, match.id, qualifier);
  const oceanicGroup = stadium.oceanicGroup ?? getNationGeography(nations[stadium.nationId] ?? venueNation).oceanicGroup;
  function effect(team: Nation) {
    const penalties = computeEnvironmentDeltaForVenue(team, {...stadium,oceanicGroup}, year, strength);
    const crowd = stadium.nationId === team.id ? Math.round(strength * (qualifier ? 0.75 : 1)) : 0;
    return {...penalties, crowd, net: crowd - penalties.totalPenalty};
  }
  return {stadium, home: effect(home), away: effect(away)};
}
