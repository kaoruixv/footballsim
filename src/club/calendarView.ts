import type {Timeline} from './saves';
import type {CombinedNational} from '../engine/combinedNational';
import {canPlayLeg} from '../engine/fixtures';
import {activeNationalFixtures,nationalFixtureDate} from '../engine/combinedNational';
import {worldCup2026Date} from '../data/historical/worldCup2026Results';
import {computeGroupStandings,getAllTournamentMatches} from '../engine/simulator';

// The calendar never edits a saved world. Leave reports, squads and replay
// history in IndexedDB and fetch a validated full source for Workshop only.
export function calendarView({world}:CombinedNational) {
  const names=Object.fromEntries(Object.values(world.nations).map(n=>[n.id,n.name]));
  const editions=[...world.ongoingTournaments??[],...world.tournaments.slice().reverse()].map(t=>{
    const active=new Set(activeNationalFixtures(t).filter(m=>!m.played&&m.homeId&&m.awayId&&canPlayLeg(t,m)).map(m=>m.id));
    const groups=t.status==='QUALIFYING'?(t.qualificationZones??[]).flatMap(zone=>
      zone.isKnockoutTies?[]:zone.groups.map(group=>({group,zone}))):t.groups.map(group=>({group,zone:undefined}));
    return {
      active:!!world.ongoingTournaments?.includes(t),
      teamCount:t.teamCount,qualificationRoutes:t.qualificationRoutes,
      qualificationZones:t.qualificationZones?.map(({id,name})=>({id,name})),
      groups:groups.map(({group,zone})=>({
        name:group.name,zone:zone?.name,
        rows:computeGroupStandings(group,world.nations,t.year,t.type,zone?.confederation)
          .map(({nationId,played,gd,points})=>({nationId,played,gd,points})),
      })),
      id:t.id,name:t.name,status:t.status,championId:t.championId,
      dates:getAllTournamentMatches(t).filter(m=>m.homeId&&m.awayId).map(m=>({
        date:nationalFixtureDate(t,m),scheduled:active.has(m.id),
        publishedDate:!!worldCup2026Date(t,m)&&(!m.fixtureDate||m.fixtureDate===worldCup2026Date(t,m)),
        match:{id:m.id,homeId:m.homeId,awayId:m.awayId,played:m.played,homeScore:m.homeScore,
          awayScore:m.awayScore,homePen:m.homePen,awayPen:m.awayPen,originalFixtureDate:m.originalFixtureDate,fixtureDate:m.fixtureDate,
          projectedFixtureDate:m.projectedFixtureDate},
      })).sort((a,b)=>a.date.localeCompare(b.date)||a.match.id.localeCompare(b.match.id)),
    };
  });
  return {names,editions};
}
export type CalendarView=ReturnType<typeof calendarView>;
export type ClubView=Timeline & {calendar?:CalendarView};
