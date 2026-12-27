// Match and ground identifiers adapted from the Fjelstul World Cup Database.
// Attribution, license and field definitions: docs/venue-audit.md.
import archive from './historical/worldCupVenues.json';
import type { Match, Tournament } from '../types';

const fixtures: Record<string,string | null> = archive.fixtures;
export const recordedGrounds: Record<string,(string | null)[]> = archive.venues;

export function recordedFixture(t: Tournament, m: Match, report=false): Match {
  if ((!report&&(m.played || m.venueId)) || t.type !== 'WORLD_CUP' || t.drawMode !== 'HISTORICAL_DRAW' || !m.homeId || !m.awayId) return m;
  const teams = [m.homeId,m.awayId].sort();
  const ground = fixtures[[t.year,m.stage,...teams].join('-')];
  if (!ground) return m;
  const host = recordedGrounds[ground][2]!;
  const hosts = t.hostIds?.length ? t.hostIds : [t.hostId];
  if (!hosts.includes(host) && !(host === 'germany' && hosts.includes('west_germany'))) return m;
  return {...m, recordedGround:ground};
}
