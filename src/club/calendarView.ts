import {leaguePresentation} from '../components/nationsLeagueStandings';
import type {Timeline} from './saves';
import type {CombinedNational} from '../engine/combinedNational';
import {canPlayLeg} from '../engine/fixtures';
import {activeNationalFixtures,nationalFixtureDate} from '../engine/combinedNational';
import {editionRecords,publishedFixtureDate,publishedPairing} from '../data/historical/combinedFixtureRecords';
import {computeGroupStandings,getAllTournamentMatches} from '../engine/simulator';

// The calendar never edits a saved world. Leave reports, squads and replay
// history in IndexedDB and fetch a validated full source for Workshop only.
export function calendarView({world,historicalCutoff}:CombinedNational) {
  const names=Object.fromEntries(Object.values(world.nations).map(n=>[n.id,n.name]));
  // Keep only the identity needed for flags, not full nation rosters or ratings.
  const nationFlags=Object.fromEntries(Object.values(world.nations).map(({id,name,code,colors})=>[id,{id,name,code,colors}]));
  const editions=[...world.activeTournament?[world.activeTournament]:[],...world.ongoingTournaments??[],...world.tournaments.slice().reverse()].map(t=>{
    const league=(t.type==='NATIONS_LEAGUE'||t.type==='CONCACAF_NATIONS_LEAGUE')&&!t.historicalIncomplete?leaguePresentation(t,world.nations):undefined;
    const active=new Set(activeNationalFixtures(t,true).filter(m=>!m.played&&m.homeId&&m.awayId&&canPlayLeg(t,m,true)).map(m=>m.id));
    const groups=t.status==='QUALIFYING'?(t.qualificationZones??[]).flatMap(zone=>
      zone.isKnockoutTies?[]:zone.groups.map(group=>({group,zone}))):t.groups.map(group=>({group,zone:undefined}));
    const matches=getAllTournamentMatches(t).filter(m=>m.homeId&&m.awayId);
    const dates=matches.filter(m=>!t.historicalIncomplete||m.played).map(m=>({
      date:nationalFixtureDate(t,m),scheduled:active.has(m.id),publishedPairing:publishedPairing(t,m),
      publishedDate:!!publishedFixtureDate(t,m)&&(!m.fixtureDate||m.fixtureDate===publishedFixtureDate(t,m)),
      match:{id:m.id,homeId:m.homeId,awayId:m.awayId,played:m.played,homeScore:m.homeScore,
        awayScore:m.awayScore,homePen:m.homePen,awayPen:m.awayPen,originalFixtureDate:m.originalFixtureDate,fixtureDate:m.fixtureDate,
        projectedFixtureDate:m.projectedFixtureDate,
        ...(m.predetermined?{predetermined:{homeScore:m.predetermined.homeScore,awayScore:m.predetermined.awayScore,
          homePen:m.predetermined.homePen,awayPen:m.predetermined.awayPen}}:{})},
    }));
    // Source-only records remain visible even when the simulator's format cannot
    // replay them. These are archival rows, never eligible for automatic play.
    for(const [i,r] of editionRecords(t).entries()){
      if(!t.historicalIncomplete&&!(t.type==='AFF_CUP'&&r.date<'2026-07-01'&&historicalCutoff&&r.date<historicalCutoff))continue;
      if(dates.some(d=>d.date===r.date&&(d.match.homeId===r.home&&d.match.awayId===r.away||d.match.homeId===r.away&&d.match.awayId===r.home)))continue;
      const score=historicalCutoff&&r.date<historicalCutoff?r.score:undefined;
      dates.push({date:r.date,scheduled:false,publishedDate:true,publishedPairing:true,match:{
        id:t.id+'_source_'+i,homeId:r.home,awayId:r.away,played:!!score,homeScore:score?.[0]??null,awayScore:score?.[1]??null,
        homePen:score?r.kicks?.[0]:undefined,awayPen:score?r.kicks?.[1]:undefined,
        originalFixtureDate:undefined,fixtureDate:r.date,projectedFixtureDate:false,
      }});
    }
    return {
      historicalIncomplete:!!t.historicalIncomplete,
      active:world.activeTournament===t||!!world.ongoingTournaments?.includes(t),
      teamCount:t.teamCount,qualificationRoutes:t.historicalIncomplete?undefined:t.qualificationRoutes,
      qualificationZones:t.qualificationZones?.map(({id,name})=>({id,name})),
      groups:(t.historicalIncomplete?[]:groups).map(({group,zone})=>({
        name:group.name,zone:zone?.name,hint:league?.hints.get(group),legend:league?.legends.get(group),
        rows:computeGroupStandings(group,world.nations,t.year,t.type,zone?.confederation)
          .map(({nationId,played,gd,points})=>({nationId,played,gd,points,outcome:league?.rows.get(nationId)})),
      })),
      id:t.id,type:t.type,name:t.name,status:t.status,championId:t.championId,
      dates:dates.sort((a,b)=>a.date.localeCompare(b.date)||a.match.id.localeCompare(b.match.id)),
    };
  });
  return {names,nationFlags,editions};
}
// Outside a national match/draw, the shared date can move while the national
// view remains exactly the same. A warm caller already holds that projection.
// Group ordering also depends on nations, so require that reference as well.
export function sameCalendarSource(before:CombinedNational,after:CombinedNational):boolean {
  const a=before.world,b=after.world
  const same=<T,>(x:readonly T[],y:readonly T[])=>x===y||x.length===y.length&&x.every((v,i)=>v===y[i])
  return before.historicalCutoff===after.historicalCutoff&&a.nations===b.nations&&a.activeTournament===b.activeTournament&&
    same(a.ongoingTournaments??[],b.ongoingTournaments??[])&&same(a.tournaments,b.tournaments)
}
export type CalendarView=ReturnType<typeof calendarView>;
export type ClubView=Timeline & {calendar?:CalendarView};

export function scoreline(m:{homeScore:number|null;awayScore:number|null;homePen?:number|null;awayPen?:number|null}){
  return (m.homeScore??'–')+' – '+(m.awayScore??'–')+(m.homePen==null?'':' ('+m.homePen+'–'+m.awayPen+' pens)')
}
