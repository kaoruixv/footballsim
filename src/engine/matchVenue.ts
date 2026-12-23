import {cityCoordinates} from '../data/venueCoordinates';
import {qualifierGrounds} from '../data/qualifierVenues';
import { recordedGrounds } from '../data/recordedVenues';
import type { Match, Nation, Stadium } from '../types';
import { computeEnvironmentDeltaForVenue, getNationGeography } from '../data/geography';
import { getActiveCustomStadiums, HISTORICAL_STADIUMS, pickStadiumForMatch, unconfirmedGround } from '../data/stadiums';

export function matchVenue(match: Match, nations: Record<string,Nation>, hosts: string[], year: number, strength: number, model=match.matchModel) {
  const home = nations[match.homeId!];
  const away = nations[match.awayId!];
  const qualifier = (!!match.leg&&!match.centralVenue) || match.stage === 'QUAL' || match.id.startsWith('UNL_') || (match.stage === 'QF' && match.matchday !== undefined && /^QF_(first_)?[0-3]$/.test(match.id));
  const venueNation = qualifier ? home : nations[hosts[0]] ?? home;
  const savedId = match.venueId;
  let saved: Stadium | undefined;
  if (savedId) {
    const legacyHost = savedId.startsWith('nat_ground_') && nations[savedId.slice('nat_ground_'.length)];
    saved = legacyHost ? (match.played || year<2026 ? unconfirmedGround(legacyHost) : undefined) : HISTORICAL_STADIUMS.find(s => s.id === savedId && s.openedYear <= year && year < (s.demolishedYear ?? Infinity))
      ?? qualifierGrounds.get(savedId)
      ?? getActiveCustomStadiums().find(s => s.id === savedId);
    if (saved && (saved.openedYear > year || year >= (saved.demolishedYear ?? Infinity)
      || (saved.observedYears && !saved.observedYears.includes(year)))) saved = undefined;
  }
  const record = match.recordedGround && recordedGrounds[match.recordedGround];
  let recorded: Stadium | undefined;
  if (record) {
    const [name, city, nationId, linked] = record;
    if (name && city && nationId && nations[nationId]) {
      const known = HISTORICAL_STADIUMS.find(s => s.id === linked && s.openedYear <= year && year < (s.demolishedYear ?? Infinity));
      const center = cityCoordinates(nationId,city) ?? HISTORICAL_STADIUMS.find(s => s.city === city && s.nationId === nationId);
      const geo = getNationGeography(nations[nationId]);
      recorded = known ?? {
        ...geo, id:'recorded_' + match.recordedGround, name, city, nationId, openedYear:0, capacity:0,
        lat:center?.lat ?? geo.lat, lng:center?.lng ?? geo.lng,
        coordinateBasis:center ? 'city' : 'association', estimatedCoordinates:true,
      };
    }
  }
  const stadium = recorded ?? saved ?? pickStadiumForMatch(venueNation,hosts,nations,year,match.stage,match.id,qualifier);
  const oceanicGroup = stadium.oceanicGroup ?? getNationGeography(nations[stadium.nationId] ?? venueNation).oceanicGroup;
  function effect(team: Nation) {
    const penalties = computeEnvironmentDeltaForVenue(team, {...stadium,oceanicGroup}, year, strength);
    // Halfway to the training estimate of 140, without strengthening travel penalties.
    const multiplier=model==='calibrated'?94/48:qualifier?.75:1;
    const crowd = stadium.nationId === team.id ? Math.round(strength * multiplier) : 0;
    return {...penalties, crowd, net: crowd - penalties.totalPenalty};
  }
  return {stadium, home: effect(home), away: effect(away)};
}
