import { venueLabel, getStadiumDisplayName } from '../data/stadiums';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import land from 'world-atlas/land-110m.json';
import { baseEvidence, computeDistanceKm, getNationGeography } from '../data/geography';
import {withWorld} from '../engine/simulationContext';
import { matchVenue } from '../engine/matchVenue';
import type { Match, Nation } from '../types';

const projection = geoNaturalEarth1().scale(91).translate([250,123]);
const path = geoPath(projection);
const coastline = path(feature(land as never,land.objects.land as never)) ?? '';
const colors = ['var(--color-sky-ink)','var(--color-amber-ink)'];

export function MatchTravel({match, year, hosts, nations, strength,world}: {
  world:import('../types').TimelineState;
  match: Match; year: number; hosts: string[]; nations: Record<string,Nation>; strength: number;
}) {
  const venue = withWorld(world,()=>matchVenue(match,nations,hosts,year,match.travelStrength ?? strength));
  const stadium = venue.stadium;
  const destination: [number,number] = [stadium.lng,stadium.lat];
  const pin = projection(destination)!;
  const teams = [nations[match.homeId!],nations[match.awayId!]];
  return <details className="rounded-md border border-line bg-inset p-3 text-xs">
    <summary className="cursor-pointer font-semibold">{venueLabel(stadium.id,getStadiumDisplayName(stadium,year),stadium.city)} · Match travel · {year}</summary>
    <svg className="mx-auto max-h-48 w-full" viewBox="0 0 500 250" role="img" aria-label={'Team journeys to '+stadium.city}>
      <path d={coastline} fill="#35455e"/>
      {teams.map((team,i)=>{
        const origin = getNationGeography(team);
        const start: [number,number] = [origin.lng,origin.lat];
        const point = projection(start)!;
        return <g key={team.id}><path d={path({type:'LineString',coordinates:[start,destination]}) ?? ''} stroke={colors[i]} fill="none" strokeWidth="1.7"/>
          <circle cx={point[0]} cy={point[1]} r="3" fill={colors[i]}><title>{team.name}</title></circle></g>;
      })}
      <circle cx={pin[0]} cy={pin[1]} r="4" fill="var(--color-heading)"><title>{stadium.city}</title></circle>
    </svg>
    <p>{stadium.estimatedCoordinates ? (stadium.coordinateBasis === 'association' ? 'Estimated association coordinates' : 'Estimated city coordinates') : 'Stadium coordinates'} · {stadium.lat.toFixed(2)}°, {stadium.lng.toFixed(2)}°{stadium.altitude !== 'NONE' && ' · ' + stadium.altitude.toLowerCase() + ' elevation'}</p>
    <table className="my-2 w-full text-right"><caption className="sr-only">Journey distance and match rating adjustments in Elo</caption>
      <thead><tr>{['Team','km','Travel','Climate','Altitude','Home','Net Elo'].map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{teams.map((team,i)=>{
        const e = i===0 ? venue.home : venue.away;
        const km = 10*Math.round(computeDistanceKm(getNationGeography(team),stadium)/10);
        return <tr key={team.id}><th style={{color:colors[i]}}>{team.code}</th><td>≈{km.toLocaleString()}</td>
          {[-e.travelPenalty,-e.climatePenalty,-e.altitudePenalty,e.crowd,e.net].map((v,j)=><td key={j}>{v>0?'+'+v:v}</td>)}</tr>;
      })}</tbody></table>
    <p className="mb-2 text-muted">Base locations · {teams.map(n=>n.code+' '+baseEvidence(n)).join(' · ')}. These are fixed proxies across eras.</p>
    {match.strengthBreakdown?.length===2&&<details className="mb-2">
      <summary className="cursor-pointer font-semibold">Match strength · {match.matchModel==='calibrated'?'Experimental calibration':match.matchModel==='neutral'?'Roster-neutral':'Classic'}</summary>
      <div className="overflow-x-auto"><table className="my-2 w-full text-right">
        <thead><tr>{['Team','Elo','Anchor','Squad','Venue','Other','Final'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{match.strengthBreakdown.map((s,i)=><tr key={s.teamId}><th>{teams[i].code}</th>
          {[i?match.ratingContext?.away:match.ratingContext?.home,s.anchor,s.squad,s.venue,s.effective-s.anchor-s.squad-s.venue,s.effective].map((n,j)=><td key={j}>{n==null?'—':Number(n.toFixed(1))}</td>)}
        </tr>)}</tbody>
      </table></div>
      <p>Final strength starts from the tournament anchor including recent form. Other adjustments include prestige and competition rules.</p>
    </details>}
    <p className="text-ink">Estimated direct distances from team bases. {match.played && match.travelStrength===undefined ? 'Legacy result shown with current model estimates.' : 'Adjustments apply to match strength.'}</p>
  </details>;
}
