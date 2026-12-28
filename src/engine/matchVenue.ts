import {cityCoordinates} from '../data/venueCoordinates';
import {qualifierGrounds} from '../data/qualifierVenues';
import { recordedGrounds, recordedFixture } from '../data/recordedVenues';
import { publishedNationalVenue, savedPublishedGround } from '../data/publishedNationalVenues';
import type { CompetitionType, Match, Nation, Stadium, Tournament } from '../types';
import { computeEnvironmentDeltaForVenue, getNationGeography } from '../data/geography';
import { getActiveCustomStadiums, HISTORICAL_STADIUMS, pickStadiumForMatch, unconfirmedGround, getStadiumDisplayName } from '../data/stadiums';

export function matchVenue(match: Match, nations: Record<string,Nation>, hosts: string[], year: number, strength: number, model=match.matchModel, competition?:CompetitionType, report=false) {
  const home = nations[match.homeId!];
  const away = nations[match.awayId!];
  // Nations League group games and promotion/relegation/quarter-final ties
  // are home-and-away; its finals host applies only to the final tournament.
  const leagueHome = (competition==='NATIONS_LEAGUE'||competition==='CONCACAF_NATIONS_LEAGUE')&&['GROUP','QF','PLAYOFF'].includes(match.stage);
  const localGroup = match.stage==='GROUP'&&(competition==='BRITISH_HOME'||
    competition==='AFF_CUP'&&year>=2018&&year!==2020&&year!==2021);
  const qualifier = !match.centralVenue&&(leagueHome||localGroup||!!match.leg||match.stage==='QUAL'||
    match.id.startsWith('UNL_')||(match.stage==='QF'&&match.matchday!==undefined&&/^QF_(first_)?[0-3]$/.test(match.id)));

  const venueNation = match.centralVenueNationId&&nations[match.centralVenueNationId]|| (qualifier ? home : nations[hosts[0]] ?? home);
  const savedId = match.venueId;
  let saved: Stadium | undefined;
  if (savedId) {
    const legacyHost = savedId.startsWith('nat_ground_') && nations[savedId.slice('nat_ground_'.length)];
    saved = legacyHost ? (match.played || year<2026 ? unconfirmedGround(legacyHost) : undefined) : HISTORICAL_STADIUMS.find(s => s.id === savedId && s.openedYear <= year && year < (s.demolishedYear ?? Infinity))
      ?? qualifierGrounds.get(savedId)
      ?? savedPublishedGround(savedId,nations,year)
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
  const published=publishedNationalVenue(match,competition,year,nations,hosts);
  // Preserve the original venue for a completed result when replaying its
  // stored simulation/rating context. The report can show corrected geography
  // without mutating that result or pretending it was originally simulated there.
  const preserveSaved=!!saved&&!report&&(match.played||!!match.ratingContext);
  const staleLeagueHost=qualifier&&(leagueHome||localGroup)&&saved&&saved.nationId!==home.id;
  const stadium = recorded ?? (preserveSaved?saved:undefined) ?? published?.stadium ??
    (staleLeagueHost?undefined:saved) ?? pickStadiumForMatch(venueNation,hosts,nations,year,match.stage,match.id,qualifier);
  const correctedSavedVenue=!!(report&&match.played&&match.venueId&&stadium.id!==match.venueId);
  const venueSource=recorded?'Recorded fixture venue':published&&stadium.id===published.stadium.id?'Published fixture venue':
    stadium===saved?'Saved match venue':qualifier?'Estimated home venue':'Estimated tournament venue';

  const oceanicGroup = stadium.oceanicGroup ?? getNationGeography(nations[stadium.nationId] ?? venueNation).oceanicGroup;
  function effect(team: Nation) {
    const penalties = computeEnvironmentDeltaForVenue(team, {...stadium,oceanicGroup}, year, strength);
    // Halfway to the training estimate of 140, without strengthening travel penalties.
    const multiplier=model==='calibrated'?94/48:qualifier?.75:1;
    const crowd = stadium.nationId === team.id ? Math.round(strength * multiplier) : 0;
    return {...penalties, crowd, net: crowd - penalties.totalPenalty};
  }
  return {stadium, venueSource, correctedSavedVenue, home: effect(home), away: effect(away)};
}


// Display-only projection for cards and playback, never written into a save.
export function displayMatchVenue(match:Match,t:Tournament,nations:Record<string,Nation>):Match {
  if(!match.played||!match.homeId||!match.awayId||!nations[match.homeId]||!nations[match.awayId]||match.awardedScore)return match;
  const year=Number(match.fixtureDate?.slice(0,4))||match.matchYear||t.year;
  const prepared=recordedFixture(t,match,true);
  if(t.type!=='NATIONS_LEAGUE'&&t.type!=='BRITISH_HOME'&&t.type!=='AFF_CUP'&&
    !(t.type==='WORLD_CUP'&&(year===2026||prepared.recordedGround)))return match;
  const hosts=t.hostIds?.length?t.hostIds:[t.hostId];
  const {stadium}=matchVenue(prepared,nations,hosts,year,match.travelStrength??0,match.matchModel,t.type,true);
  return {...match,venueId:stadium.id,venueName:getStadiumDisplayName(stadium,year),venueCity:stadium.city};
}
