import {simulationRandom} from '../engine/simulationContext';
import { InvitationCandidate, Confederation, NamePoolId, Nation } from '../types';

export type AltitudeTier = 'NONE' | 'MODERATE' | 'HIGH' | 'EXTREME';
export type ClimateZone =
  | 'COLD_TEMPERATE'
  | 'MEDITERRANEAN'
  | 'ARID_HOT'
  | 'TROPICAL_HUMID';
export type OceanicGroup = 'AMERICAS' | 'EURASIA_AFRICA' | 'OCEANIA';

export interface NationGeoProfile {
  lat: number;
  lng: number;
  oceanicGroup: OceanicGroup;
  altitude: AltitudeTier;
  climate: ClimateZone;
}

import modernGrounds from './modernGrounds.json';
const baseLocations=new Map<string,{lat:number;lng:number}>();
for(const ground of modernGrounds) {
  if(!baseLocations.has(ground.nationId)) baseLocations.set(ground.nationId,{lat:ground.lat,lng:ground.lng});
}
const GEO_OVERRIDES: Record<string, NationGeoProfile> = {
  chad:{lat:12.11,lng:15.06,oceanicGroup:'EURASIA_AFRICA',altitude:'NONE',climate:'ARID_HOT'},
  seychelles:{lat:-4.62,lng:55.45,oceanicGroup:'EURASIA_AFRICA',altitude:'NONE',climate:'TROPICAL_HUMID'},
  // South America
  uruguay: { lat: -34.9, lng: -56.2, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  argentina: { lat: -34.6, lng: -58.4, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  brazil: { lat: -22.9, lng: -43.2, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  chile: { lat: -33.4, lng: -70.6, oceanicGroup: 'AMERICAS', altitude: 'MODERATE', climate: 'MEDITERRANEAN' },
  paraguay: { lat: -25.3, lng: -57.6, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  peru: { lat: -12.0, lng: -77.0, oceanicGroup: 'AMERICAS', altitude: 'HIGH', climate: 'MEDITERRANEAN' },
  bolivia: { lat: -16.5, lng: -68.1, oceanicGroup: 'AMERICAS', altitude: 'EXTREME', climate: 'COLD_TEMPERATE' },
  ecuador: { lat: -0.2, lng: -78.5, oceanicGroup: 'AMERICAS', altitude: 'HIGH', climate: 'TROPICAL_HUMID' },
  colombia: { lat: 4.7, lng: -74.1, oceanicGroup: 'AMERICAS', altitude: 'HIGH', climate: 'TROPICAL_HUMID' },
  venezuela: { lat: 10.5, lng: -66.9, oceanicGroup: 'AMERICAS', altitude: 'MODERATE', climate: 'TROPICAL_HUMID' },

  // North & Central America & Caribbean
  usa: { lat: 38.9, lng: -77.0, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  canada: { lat: 45.4, lng: -75.7, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  mexico: { lat: 19.4, lng: -99.1, oceanicGroup: 'AMERICAS', altitude: 'HIGH', climate: 'MEDITERRANEAN' },
  costa_rica: { lat: 9.9, lng: -84.1, oceanicGroup: 'AMERICAS', altitude: 'MODERATE', climate: 'TROPICAL_HUMID' },
  guatemala: { lat: 14.6, lng: -90.5, oceanicGroup: 'AMERICAS', altitude: 'MODERATE', climate: 'TROPICAL_HUMID' },
  honduras: { lat: 14.1, lng: -87.2, oceanicGroup: 'AMERICAS', altitude: 'MODERATE', climate: 'TROPICAL_HUMID' },
  el_salvador: { lat: 13.7, lng: -89.2, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  panama: { lat: 9.0, lng: -79.5, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  jamaica: { lat: 18.0, lng: -76.8, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  cuba: { lat: 23.1, lng: -82.4, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  haiti: { lat: 18.5, lng: -72.3, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  trinidad_tobago: { lat: 10.7, lng: -61.5, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },

  // Europe
  gibraltar: { lat: 36.14, lng: -5.35, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  san_marino: { lat: 43.94, lng: 12.45, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  andorra: { lat: 42.51, lng: 1.52, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  malta: { lat: 35.9, lng: 14.51, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  liechtenstein: { lat: 47.14, lng: 9.52, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  luxembourg: { lat: 49.61, lng: 6.13, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },

  england: { lat: 51.5, lng: -0.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  scotland: { lat: 55.9, lng: -4.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  wales: { lat: 51.5, lng: -3.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  n_ireland: { lat: 54.6, lng: -5.9, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  ireland_united: { lat: 53.3, lng: -6.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  ireland: { lat: 53.3, lng: -6.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  great_britain: { lat: 51.5, lng: -0.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  france: { lat: 48.9, lng: 2.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  belgium: { lat: 50.8, lng: 4.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  netherlands: { lat: 52.4, lng: 4.9, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  germany: { lat: 52.5, lng: 13.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  west_germany: { lat: 50.9, lng: 7.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  east_germany: { lat: 52.5, lng: 13.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  saarland: { lat: 49.2, lng: 7.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  switzerland: { lat: 46.9, lng: 7.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  austria: { lat: 48.2, lng: 16.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  austria_hungary: { lat: 48.2, lng: 16.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  czechoslovakia: { lat: 50.1, lng: 14.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  bohemia: { lat: 50.1, lng: 14.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  czechia: { lat: 50.1, lng: 14.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  slovakia: { lat: 48.1, lng: 17.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  hungary: { lat: 47.5, lng: 19.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  poland: { lat: 52.2, lng: 21.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  italy: { lat: 41.9, lng: 12.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  spain: { lat: 40.4, lng: -3.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  portugal: { lat: 38.7, lng: -9.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  greece: { lat: 38.0, lng: 23.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  turkey: { lat: 39.9, lng: 32.9, oceanicGroup: 'EURASIA_AFRICA', altitude: 'MODERATE', climate: 'MEDITERRANEAN' },
  yugoslavia: { lat: 44.8, lng: 20.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  serbia_montenegro: { lat: 44.8, lng: 20.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  serbia: { lat: 44.8, lng: 20.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  croatia: { lat: 45.8, lng: 16.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  romania: { lat: 44.4, lng: 26.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  bulgaria: { lat: 42.7, lng: 23.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  sweden: { lat: 59.3, lng: 18.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  norway: { lat: 59.9, lng: 10.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  denmark: { lat: 55.7, lng: 12.6, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  finland: { lat: 60.2, lng: 24.9, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  ussr: { lat: 55.8, lng: 37.6, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  cis: { lat: 55.8, lng: 37.6, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  rus_emp: { lat: 59.9, lng: 30.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  russia: { lat: 55.8, lng: 37.6, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  ukraine: { lat: 50.5, lng: 30.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },

  // Africa
  egypt: { lat: 30.0, lng: 31.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  uar: { lat: 30.0, lng: 31.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  morocco: { lat: 34.0, lng: -6.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  algeria: { lat: 36.8, lng: 3.1, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  tunisia: { lat: 36.8, lng: 10.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  nigeria: { lat: 9.1, lng: 7.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  ghana: { lat: 5.6, lng: -0.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  cameroon: { lat: 3.9, lng: 11.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  ivory_coast: { lat: 5.3, lng: -4.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  senegal: { lat: 14.7, lng: -17.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  ethiopia: { lat: 9.0, lng: 38.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'MODERATE', climate: 'MEDITERRANEAN' },
  kenya: { lat: -1.3, lng: 36.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'MODERATE', climate: 'MEDITERRANEAN' },
  south_africa: { lat: -26.2, lng: 28.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'MODERATE', climate: 'MEDITERRANEAN' },
  dr_congo: { lat: -4.3, lng: 15.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  zaire: { lat: -4.3, lng: 15.3, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },

  // Asia & Middle East
  qatar: { lat: 25.3, lng: 51.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  saudi_arabia: { lat: 24.7, lng: 46.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  iran: { lat: 35.7, lng: 51.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'MODERATE', climate: 'ARID_HOT' },
  iraq: { lat: 33.3, lng: 44.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  uae: { lat: 24.5, lng: 54.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'ARID_HOT' },
  japan: { lat: 35.7, lng: 139.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  south_korea: { lat: 37.6, lng: 127.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  north_korea: { lat: 39.0, lng: 125.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  china: { lat: 39.9, lng: 116.4, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  india: { lat: 28.6, lng: 77.2, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  indonesia: { lat: -6.2, lng: 106.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  dutch_east_indies: { lat: -6.2, lng: 106.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  thailand: { lat: 13.8, lng: 100.5, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  vietnam: { lat: 21.0, lng: 105.8, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  malaysia: { lat: 3.1, lng: 101.7, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  philippines: { lat: 14.6, lng: 121.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },

  // Oceania
  australia: { lat: -33.9, lng: 151.2, oceanicGroup: 'OCEANIA', altitude: 'NONE', climate: 'MEDITERRANEAN' },
  new_zealand: { lat: -41.3, lng: 174.8, oceanicGroup: 'OCEANIA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
};

const CONFED_FALLBACK: Record<Confederation, NationGeoProfile> = {
  UEFA: { lat: 48.5, lng: 14.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'COLD_TEMPERATE' },
  CONMEBOL: { lat: -18.0, lng: -62.0, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  CONCACAF: { lat: 17.5, lng: -76.0, oceanicGroup: 'AMERICAS', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  CAF: { lat: 5.0, lng: 18.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  AFC: { lat: 25.0, lng: 90.0, oceanicGroup: 'EURASIA_AFRICA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
  OFC: { lat: -18.0, lng: 175.0, oceanicGroup: 'OCEANIA', altitude: 'NONE', climate: 'TROPICAL_HUMID' },
};

const NAMEPOOL_CLIMATE_HINTS: Partial<Record<NamePoolId, { climate: ClimateZone; lat: number; lng: number }>> = {
  ITALIAN: { climate: 'MEDITERRANEAN', lat: 42.0, lng: 12.5 },
  SPANISH: { climate: 'MEDITERRANEAN', lat: 20.0, lng: -75.0 },
  ARABIC: { climate: 'ARID_HOT', lat: 26.0, lng: 35.0 },
  WEST_AFRICAN: { climate: 'TROPICAL_HUMID', lat: 7.5, lng: -2.0 },
  EAST_AFRICAN: { climate: 'TROPICAL_HUMID', lat: 0.5, lng: 36.0 },
  SOUTHEAST_ASIAN: { climate: 'TROPICAL_HUMID', lat: 10.0, lng: 105.0 },
  SOUTH_ASIAN: { climate: 'TROPICAL_HUMID', lat: 22.0, lng: 79.0 },
  EAST_ASIAN: { climate: 'COLD_TEMPERATE', lat: 36.0, lng: 124.0 },
  PACIFIC_CARIBBEAN: { climate: 'TROPICAL_HUMID', lat: 15.0, lng: -68.0 },
};

export function baseEvidence(nation:Nation){
  if(GEO_OVERRIDES[nation.id])return 'association estimate';
  if(baseLocations.has(nation.id))return 'modern venue proxy';
  return nation.confederation!=='UEFA'&&NAMEPOOL_CLIMATE_HINTS[nation.namePool]?'regional name-pool proxy':'confederation proxy';
}

export function knownNationLocation(id: string): [number, number] | undefined {
  const profile = GEO_OVERRIDES[id];
  return profile && [profile.lng, profile.lat];
}

export function getNationGeography(nation: Nation): NationGeoProfile {
  if (GEO_OVERRIDES[nation.id]) return GEO_OVERRIDES[nation.id];
  const base = CONFED_FALLBACK[nation.confederation] ?? CONFED_FALLBACK.UEFA;
  const hint = NAMEPOOL_CLIMATE_HINTS[nation.namePool];
  const location=baseLocations.get(nation.id);
  if(location) return {...base,...location,climate:hint?.climate??base.climate};
  if (!hint) return base;
  return {
    ...base,
    climate: hint.climate,
    lat: nation.confederation === 'UEFA' ? base.lat : hint.lat,
    lng: nation.confederation === 'UEFA' ? base.lng : hint.lng,
  };
}

export function computeDistanceKm(a: Pick<NationGeoProfile,"lat"|"lng">, b: Pick<NationGeoProfile,"lat"|"lng">): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

const ALT_RANK: Record<AltitudeTier, number> = {
  NONE: 0,
  MODERATE: 1,
  HIGH: 2,
  EXTREME: 3,
};

const ALT_VENUE_PENALTY: Record<AltitudeTier, number> = {
  NONE: 0,
  MODERATE: 10,
  HIGH: 24,
  EXTREME: 45,
};

function travelCost(distance: number, oceanCrossing: boolean, year: number, strength: number) {
  // Gameplay calibration: the same long journey becomes cheaper as air travel develops.
  const progress = Math.min(1, Math.max(0, (year - 1938) / 60));
  const localCost = Math.min(32, distance / 180);
  const overseasCost = oceanCrossing ? Math.min(65, distance / 150) : 0;
  const eraFactor = Math.pow(0.13, progress);
  return Math.round((localCost + overseasCost) * eraFactor * strength / 48);
}

export function computeTravelPenaltyElo(
  team: Nation,
  venueNation: Nation,
  year: number,
  baseHostAdv = 75
): number {
  if (team.id === venueNation.id || baseHostAdv <= 0) return 0;
  const tg = getNationGeography(team);
  const vg = getNationGeography(venueNation);
  const dist = computeDistanceKm(tg, vg);
  const crossOcean = tg.oceanicGroup !== vg.oceanicGroup;

  return travelCost(dist, crossOcean, year, baseHostAdv);
}

export function computeDynamicEnvironmentDelta(
  team: Nation,
  venueNation: Nation,
  year: number,
  baseHostAdv = 75
): { travelPenalty: number; altitudePenalty: number; climatePenalty: number; totalPenalty: number } {
  if (team.id === venueNation.id || baseHostAdv <= 0) {
    return { travelPenalty: 0, altitudePenalty: 0, climatePenalty: 0, totalPenalty: 0 };
  }
  const tg = getNationGeography(team);
  const vg = getNationGeography(venueNation);

  const travelPenalty = computeTravelPenaltyElo(team, venueNation, year, baseHostAdv);

  // Altitude acclimatization
  let altitudePenalty = 0;
  const vAlt = ALT_RANK[vg.altitude];
  const tAlt = ALT_RANK[tg.altitude];
  if (vAlt > tAlt) {
    const baseAlt = ALT_VENUE_PENALTY[vg.altitude];
    const diffMult = vAlt - tAlt === 1 && tAlt > 0 ? 0.4 : 1.0;
    const modernSci = year >= 1998 ? 0.85 : 1.0;
    altitudePenalty = Math.round(baseAlt * diffMult * modernSci);
  }

  // Climate heat/humidity penalty
  let climatePenalty = 0;
  if (
    (vg.climate === 'TROPICAL_HUMID' || vg.climate === 'ARID_HOT') &&
    tg.climate === 'COLD_TEMPERATE'
  ) {
    climatePenalty = year < 1994 ? 12 : 7;
  } else if (vg.climate === 'TROPICAL_HUMID' && tg.climate === 'MEDITERRANEAN') {
    climatePenalty = year < 1994 ? 7 : 4;
  }

  return {
    travelPenalty,
    altitudePenalty,
    climatePenalty,
    totalPenalty: travelPenalty + altitudePenalty + climatePenalty,
  };
}

export function computeEnvironmentDeltaForVenue(
  team: Nation,
  venue: {
    nationId: string;
    oceanicGroup?: OceanicGroup;
    lat: number;
    lng: number;
    altitude: AltitudeTier;
    climate: ClimateZone;
  },
  year: number,
  baseHostAdv = 75
): { travelPenalty: number; altitudePenalty: number; climatePenalty: number; totalPenalty: number } {
  if (team.id === venue.nationId || baseHostAdv <= 0) {
    return { travelPenalty: 0, altitudePenalty: 0, climatePenalty: 0, totalPenalty: 0 };
  }
  const tg = getNationGeography(team);
  const vg: NationGeoProfile = {
    lat: venue.lat,
    lng: venue.lng,
    oceanicGroup: venue.oceanicGroup ?? GEO_OVERRIDES[venue.nationId]?.oceanicGroup ?? 'EURASIA_AFRICA',
    altitude: venue.altitude,
    climate: venue.climate,
  };
  const dist = computeDistanceKm(tg, vg);
  const crossOcean = tg.oceanicGroup !== vg.oceanicGroup;

  const travelPenalty = travelCost(dist, crossOcean, year, baseHostAdv);

  let altitudePenalty = 0;
  const vAlt = ALT_RANK[vg.altitude];
  const tAlt = ALT_RANK[tg.altitude];
  if (vAlt > tAlt) {
    const baseAlt = ALT_VENUE_PENALTY[vg.altitude];
    const diffMult = vAlt - tAlt === 1 && tAlt > 0 ? 0.4 : 1.0;
    const modernSci = year >= 1998 ? 0.85 : 1.0;
    altitudePenalty = Math.round(baseAlt * diffMult * modernSci);
  }

  let climatePenalty = 0;
  if (
    (vg.climate === 'TROPICAL_HUMID' || vg.climate === 'ARID_HOT') &&
    tg.climate === 'COLD_TEMPERATE'
  ) {
    climatePenalty = year < 1994 ? 12 : 7;
  } else if (vg.climate === 'TROPICAL_HUMID' && tg.climate === 'MEDITERRANEAN') {
    climatePenalty = year < 1994 ? 7 : 4;
  }

  return {
    travelPenalty,
    altitudePenalty,
    climatePenalty,
    totalPenalty: travelPenalty + altitudePenalty + climatePenalty,
  };
}

// Alternate early World Cups. Use a stable order because the eligibility list
// is normally sorted by Elo. Changing a rating must not change a seeded draw.
const byAssociation=(a:Nation,b:Nation)=>a.id.localeCompare(b.id);

export function drawInvitationHost(eligible:Nation[],previous:string[]){
  const fresh=eligible.filter(n=>!previous.includes(n.id));
  const pool=(fresh.length?fresh:[...eligible]).sort(byAssociation);
  return pool[Math.floor(simulationRandom()*pool.length)].id;
}

export function selectEarlyInvitedParticipants(
  eligible:Nation[],hostIds:string[],teamCount:number,allNations:Record<string,Nation>,
  year:number,ranking?:InvitationCandidate[]
):Nation[]{
  const hosts=hostIds.map(id=>allNations[id]).filter(Boolean);
  const destination=getNationGeography(hosts[0]);
  const pool=eligible.filter(n=>!hostIds.includes(n.id)).sort(byAssociation).map(n=>{
    const origin=getNationGeography(n);
    const distanceKm=Math.round(computeDistanceKm(origin,destination));
    const overseas=origin.oceanicGroup!==destination.oceanicGroup;
    // Gameplay assumptions. The individual interest roll is independent of
    // team strength. Long travel and ocean crossings reduce acceptance.
    const willingness=0.5+simulationRandom()*0.5;
    const weight=willingness/(1+distanceKm/2000)*(overseas&&year<=1930?0.45:1);
    return {id:n.id,distanceKm,overseas,willingness,weight,invited:false};
  });
  const participants=[...hosts];
  while(pool.length&&participants.length<teamCount){
    let ticket=simulationRandom()*pool.reduce((sum,row)=>sum+row.weight,0);
    let index=0;
    while(index<pool.length-1&&ticket>=pool[index].weight) ticket-=pool[index++].weight;
    const [picked]=pool.splice(index,1);
    ranking?.push({...picked,invited:true});
    participants.push(allNations[picked.id]);
  }
  ranking?.push(...pool);
  return participants;
}
