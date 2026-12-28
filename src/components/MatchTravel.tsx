import {ColumnSorting} from './ColumnSort'
import { venueLabel, getStadiumDisplayName } from '../data/stadiums';
import { geoNaturalEarth1, geoAzimuthalEquidistant, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';
import { baseEvidence, computeDistanceKm, getNationGeography } from '../data/geography';
import {withWorld} from '../engine/simulationContext';
import {nationalContext} from '../engine/matchDynamics';
import {dateDay,matchDay} from '../engine/management';
import { matchVenue } from '../engine/matchVenue';
import type { Match, Nation } from '../types';

const countries=feature(atlas as never,atlas.objects.countries as never);
type Point=[number,number];

// Rotate the seam away from the destination, then fit the complete great-circle
// paths (including their latitude extrema). Cap zoom for coincident bases.
export function journeyProjection(bases:Point[],destination:Point){
  const routes={type:'MultiLineString' as const,coordinates:bases.map(base=>[base,destination])};
  const projection=geoNaturalEarth1().rotate([-destination[0],0]).scale(1000).translate([0,0]);
  const [[left,top],[right,bottom]]=geoPath(projection).bounds(routes);
  const zoom=Math.min(2.5,450/(right-left),204/(bottom-top));
  return projection.scale(1000*zoom)
    .translate([250-zoom*(left+right)/2,125-zoom*(top+bottom)/2])
    .clipExtent([[0,0],[500,250]]);
}
type Coordinate = [number,number];
// A venue-centred projection keeps even dateline crossings and polar trips in
// one region. Fit the three pins, with a minimum extent for same-city fixtures.
export function fitTravelMap(destination:Coordinate,origins:Coordinate[]){
  const projection=geoAzimuthalEquidistant().rotate([-destination[0],-destination[1]]).scale(1).translate([0,0]);
  const points=[destination,...origins].map(point=>projection(point)!);
  const xs=points.map(point=>point[0]),ys=points.map(point=>point[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const scale=Math.min(436/Math.max(.24,x1-x0),186/Math.max(.16,y1-y0),1050);
  return projection.scale(scale).translate([250-scale*(x0+x1)/2,125-scale*(y0+y1)/2]).clipExtent([[0,0],[500,250]]);
}
const colors = ['var(--color-sky-ink)','var(--color-amber-ink)'];

export function MatchTravel({match, year, hosts, nations, strength,world,competition}: {
  world:import('../types').TimelineState;
  competition?:import('../types').CompetitionType;
  match: Match; year: number; hosts: string[]; nations: Record<string,Nation>; strength: number;
}) {
  const venue = withWorld(world,()=>matchVenue(match,nations,hosts,year,match.travelStrength ?? strength,match.matchModel,competition,true));
  const stadium = venue.stadium;
  const destination: [number,number] = [stadium.lng,stadium.lat];

  const teams = [nations[match.homeId!],nations[match.awayId!]];
  const bases=teams.map(team=>getNationGeography(team));
  const preview=!match.played&&world.settings.matchDynamics==='shared-v1'?teams.map(n=>nationalContext(n.workloads,match.fixtureDate?dateDay(match.fixtureDate):matchDay(year,undefined,n.workloads?.at(-1)?.day))):undefined;
  const dynamics=match.kickoffDynamics??(preview?{morale:preview.map(c=>c.morale),fatigue:preview.map(c=>c.fatigue)}:undefined);
  const projection=journeyProjection(bases.map(b=>[b.lng,b.lat]),destination);
  const pin=projection(destination)!;
  const path=geoPath(projection);
  return <details className="rounded-md border border-line bg-inset p-3 text-xs">
    <summary className="cursor-pointer font-semibold">{venueLabel(stadium.id,getStadiumDisplayName(stadium,year),stadium.city)} · Match travel · {year}</summary>
    <svg className="mx-auto max-h-48 w-full" viewBox="0 0 500 250" role="img" aria-label={'Team journeys to '+stadium.city}>
      <path d={path(countries)??''} fill="#35455e" stroke="var(--color-inset)" strokeWidth=".6"/>
      {teams.map((team,i)=>{
        const origin = bases[i];
        const start: [number,number] = [origin.lng,origin.lat];
        const point = projection(start)!;
        return <g key={team.id}><path d={path({type:'LineString',coordinates:[start,destination]}) ?? ''} stroke={colors[i]} fill="none" strokeWidth="1.7"/>
          <circle cx={point[0]} cy={point[1]} r="3" fill={colors[i]}><title>{team.name}</title></circle></g>;
      })}
      <circle cx={pin[0]} cy={pin[1]} r="4" fill="var(--color-heading)"><title>{stadium.city}</title></circle>
    </svg>
    <p className="text-muted">{venue.venueSource}{venue.correctedSavedVenue?' · Corrected location; original result and rating effects retained.':''}</p>
    <p>{stadium.estimatedCoordinates ? (stadium.coordinateBasis === 'association' ? 'Estimated association coordinates' : 'Estimated city coordinates') : 'Stadium coordinates'} · {stadium.lat.toFixed(2)}°, {stadium.lng.toFixed(2)}°{stadium.altitude !== 'NONE' && ' · ' + stadium.altitude.toLowerCase() + ' elevation'}</p>
    <div className="min-w-0 overflow-x-auto" role="region" aria-label="Journey distance and rating adjustments" tabIndex={0}>
    <ColumnSorting rows={teams} keys={[r=>r.code,r=>computeDistanceKm(getNationGeography(r),stadium),...(['travelPenalty','climatePenalty','altitudePenalty','crowd','net'] as const).map((key,j)=>(_:Nation,i:number)=>(j<3?-1:1)*(i===0?venue.home:venue.away)[key])]}>{sort=><table className="my-2 w-full text-right"><caption className="sr-only">Journey distance and match rating adjustments in Elo</caption>
      <thead><tr>{['Team','km','Travel','Climate','Altitude','Home','Net Elo'].map((k,i)=>sort.header(k,i))}</tr></thead>
      <tbody>{sort.ordered.map(({row:team,index:i})=>{
        const e = i===0 ? venue.home : venue.away;
        const km = 10*Math.round(computeDistanceKm(getNationGeography(team),stadium)/10);
        return <tr key={team.id}><th style={{color:colors[i]}}>{team.code}</th><td>≈{km.toLocaleString()}</td>
          {[-e.travelPenalty,-e.climatePenalty,-e.altitudePenalty,e.crowd,e.net].map((v,j)=><td key={j}>{v>0?'+'+v:v}</td>)}</tr>;
      })}</tbody></table>}</ColumnSorting>
    </div>
    <p className="mb-2 text-muted">Base locations · {teams.map(n=>n.code+' '+baseEvidence(n)).join(' · ')}. These are fixed proxies across eras.</p>
    {dynamics&&<p className="mb-2 text-ink">{match.played?'Kickoff':'Estimated'} morale / congestion effect · {teams.map((n,i)=>`${n.code}: ${dynamics.morale[i].toFixed(1)} / ${(100*dynamics.fatigue[i]).toFixed(1)}%`).join(" · ")}</p>}
    {match.strengthBreakdown?.length===2&&<details className="mb-2">
      <summary className="cursor-pointer font-semibold">Match strength · {match.matchModel==='calibrated'?'Experimental calibration':match.matchModel==='neutral'?'Roster-neutral':'Classic'}</summary>
      <div className="overflow-x-auto"><ColumnSorting rows={match.strengthBreakdown} keys={[(_,i)=>teams[i].code,(_,i)=>i?match.ratingContext?.away:match.ratingContext?.home,r=>r.anchor,r=>r.squad,r=>r.venue,r=>r.effective-r.anchor-r.squad-r.venue,r=>r.effective]}>{sort=><table className="my-2 w-full text-right">
        <thead><tr>{['Team','Elo','Anchor','Squad','Venue','Other','Final'].map((k,i)=>sort.header(k,i))}</tr></thead>
        <tbody>{sort.ordered.map(({row:s,index:i})=><tr key={s.teamId}><th>{teams[i].code}</th>
          {[i?match.ratingContext?.away:match.ratingContext?.home,s.anchor,s.squad,s.venue,s.effective-s.anchor-s.squad-s.venue,s.effective].map((n,j)=><td key={j}>{n==null?'—':Number(n.toFixed(1))}</td>)}
        </tr>)}</tbody>
      </table>}</ColumnSorting></div>
      <p>Final strength starts from the tournament anchor including recent form. Other adjustments include prestige and competition rules.</p>
    </details>}
    <p className="text-ink">Estimated direct distances from team bases. {venue.correctedSavedVenue||match.played && match.travelStrength===undefined ? 'Legacy result shown with current model estimates.' : 'Adjustments apply to match strength.'}</p>
  </details>;
}
