import type { CompetitionType, Match, Nation, QualificationZone, Tournament, TournamentGroup } from '../types';
import type {FixedResult} from './resultRules';
import afc2022 from '../../scripts/fixtures/afc2022-third-round.json';
import { computeGroupStandings } from './simulator';
import {getHistoricalQualifyingDraw} from '../data/historicalDraws';
import euroEditions from '../../scripts/fixtures/euros.json';
import samples from '../../scripts/fixtures/format-groups.json';
import caf2006 from '../../scripts/fixtures/caf2006.json';
import leagues from '../../scripts/fixtures/conmebol.csv?raw';
import worldCup from '../../scripts/fixtures/wc2022.csv?raw';

type Score = [string,string,number,number,string?];
interface ReferenceGroup {
  round: number;
  name: string;
  teams: string[];
  scores: Score[];
  exactDraw?: boolean;
  pair?: boolean;
  path?: string;
  completeFixtures?: boolean;
  activeOnly?: boolean;
  standings?: string[];
  walkover?: string;
}
type Finding = {fixtureId?:string;kind:'Fixture'|'Standings'|'Draw'; location:string; historical:string; replay:string};
export interface ReplayReport {
  covered: boolean;
  checked: number;
  pending: number;
  finding?: Finding;
}

const southAmericanPlaces: Record<number,string> = {
  1998:'argentina paraguay colombia chile',
  2002:'argentina ecuador brazil paraguay uruguay',
  2006:'brazil argentina ecuador paraguay uruguay',
  2010:'brazil chile paraguay argentina uruguay',
  2014:'argentina colombia chile ecuador uruguay',
  2018:'brazil uruguay argentina colombia peru',
  2022:'brazil argentina uruguay ecuador peru',
};
const europeanGroups = [
  'serbia portugal ireland luxembourg azerbaijan','spain sweden greece georgia kosovo',
  'switzerland italy n_ireland bulgaria lithuania','france ukraine finland bosnia kazakhstan',
  'belgium wales czechia estonia belarus','denmark scotland israel austria faroe_islands moldova',
  'netherlands turkey norway montenegro latvia gibraltar','croatia russia slovakia slovenia cyprus malta',
  'england poland albania hungary andorra san_marino','germany north_macedonia romania armenia iceland liechtenstein',
];
const scoreFromColumns = ([h,a,x,y]:string[]):Score => [h,a,Number(x),Number(y)];
const records2022 = worldCup.trim().split(/\r?\n/).map(line => scoreFromColumns(line.split(',')));
const recordOrder=new Map(records2022.map((record,i)=>[record,i]));
const teamsIn = (scores:Score[]) => [...new Set(scores.flatMap(([h,a]) => [h,a]))];

function reference(competition:CompetitionType, year:number, zone:QualificationZone):ReferenceGroup[] {
  const euro = (euroEditions as unknown as Record<number,{group:Score[];playoffs:Score[]}>)[year];
  if (competition === 'EUROS' && euro && zone.id === 'zone_EUROS') {
    const draw = getHistoricalQualifyingDraw(competition,year)?.zones.find(z => z.id===zone.id);
    if (draw) {
      const groups:ReferenceGroup[] = draw.groups.map(g => {
        // Group labels come from the recorded draw. Recover membership from opponents so
        // historical aliases in the save (for example USSR/Russia) follow the score archive.
        const anchor = g.nationIds.find(id => euro.group.some(([h,a]) => h===id || a===id));
        const teams = new Set(anchor ? [anchor] : []);
        for (const id of teams) {
          for (const [h,a] of euro.group) {
            if (h===id) teams.add(a);
            if (a===id) teams.add(h);
          }
        }
        const scores = euro.group.filter(([h]) => teams.has(h));
        return {round:1,name:g.name,teams:teamsIn(scores),scores,completeFixtures:true,exactDraw:true};
      });
      for (const [h,a] of euro.playoffs.slice(0,euro.playoffs.length/2)) {
        groups.push({round:2,name:'Playoff · '+h+' v '+a,pair:true,exactDraw:true,teams:[h,a],
          scores:euro.playoffs.filter(([home,away]) => home===h && away===a || home===a && away===h)});
      }
      return groups;
    }
  }
  if (competition === 'WORLD_CUP' && year === 1958 && zone.id === 'zone_AFRO_ASIAN') {
    const active = (round:number,name:string,teams:string[],scores:Score[] = []):ReferenceGroup =>
      ({round,name,teams,scores,exactDraw:true,activeOnly:true,completeFixtures:true});
    return [
      active(1,'Preliminary tie',['indonesia']),
      active(2,'Tie 1',['indonesia','china'],[['indonesia','china',2,0],['china','indonesia',4,3]]),
      active(2,'Tie 2',['israel']),active(2,'Tie 3',['egypt']),
      active(2,'Tie 4',['sudan','syria'],[['sudan','syria',1,0],['syria','sudan',1,1]]),
      active(3,'Tie 1',['israel']),active(3,'Tie 2',['sudan']),active(4,'Tie 1',['israel'])
    ];
  }
  if (competition === 'WORLD_CUP' && zone.id === 'zone_CONMEBOL' && southAmericanPlaces[year]) {
    const scores = year === 2022 ? records2022.filter(([h]) =>
      'argentina bolivia brazil chile colombia ecuador paraguay peru uruguay venezuela'.split(' ').includes(h))
      : leagues.trim().split(/\r?\n/).filter(line => line.startsWith(year+','))
        .map(line => scoreFromColumns(line.split(',').slice(1)));
    return [{round:1,name:'CONMEBOL Qualifiers League',teams:teamsIn(scores),scores,
      exactDraw:true,completeFixtures:true,standings:southAmericanPlaces[year].split(' ')}];
  }
  if (competition === 'WORLD_CUP' && year === 2022 && zone.id === 'zone_UEFA') {
    const groups:ReferenceGroup[] = europeanGroups.map((list,i) => {
      const teams = list.split(' ');
      return {round:1,name:'Group '+'ABCDEFGHIJ'[i],teams,exactDraw:true,completeFixtures:true,standings:teams,
        scores:records2022.filter(([h,a]) => teams.includes(h) && teams.includes(a))};
    });
    for (const [i,pairs] of [
      ['wales austria','scotland ukraine','russia poland','sweden czechia','italy north_macedonia','portugal turkey'],
      ['wales ukraine','poland sweden','portugal north_macedonia']
    ].entries()) {
      pairs.forEach((pair,j) => {
        const teams = pair.split(' ');
        groups.push({round:i+2,name:'Path '+'ABC'[i===0 ? Math.floor(j/2) : j],teams,pair:true,path:'Path '+'ABC'[i===0 ? Math.floor(j/2) : j],exactDraw:true,
          walkover:pair==='russia poland' ? 'poland' : undefined,
          scores:records2022.filter(([h,a]) => h===teams[0] && a===teams[1])});
      });
    }
    return groups;
  }
  // These reference scores are for the first round after a newly restored
  // preliminary stage. Older campaigns still open at the sampled round.
  const sampleRound=zone.zoneStageType==='REGIONAL_PATH' &&
    ((competition==='AFCON' && year===1986) || (competition==='WORLD_CUP' && year===2022 && zone.id==='zone_OFC')) ? 2 : 1;
  const sampledGroups:ReferenceGroup[] = (samples as [string,number,string,string,string,Score[]][]).filter(([c,y,,id]) =>
    c===competition && y===year && id===zone.id).map(([,,,,name,scores]) =>
      ({round:sampleRound,name,teams:teamsIn(scores),scores}));
  if (competition === 'WORLD_CUP' && year === 2006 && zone.id === 'zone_CAF') {
    for (const {name,standings,scores} of caf2006) {
      sampledGroups.push({round:2,name,standings,teams:standings,scores:scores as Score[],
        exactDraw:true,completeFixtures:true});
    }
  }
  return sampledGroups;
}


// Reuse the same historical source groups used by the replay audit. The
// reference is immutable catalogue data; avoid rebuilding it for each match.
const reservationReferences=new Map<string,ReferenceGroup[]>();
function reservationReference(t:Tournament,zone:QualificationZone){
  const key=[t.type,t.year,zone.id,zone.zoneStageType].join('/');
  let refs=reservationReferences.get(key);
  if(!refs){
    refs=reference(t.type,t.year,zone);
    if(t.type==='WORLD_CUP'&&t.year===2022&&zone.id==='zone_AFC'){
      const results:Score[]=afc2022.map(([date,h,a,x,y])=>[String(h),String(a),Number(x),Number(y),String(date)]);
      for(const [i,teams] of ['iran south_korea uae iraq syria lebanon','saudi_arabia japan australia oman china vietnam'].entries()){
        const ids=teams.split(' ');
        const scores=results.filter(([h,a])=>ids.includes(h)&&ids.includes(a));
        refs.push({round:3,name:'Group '+String.fromCharCode(65+i),teams:ids,scores,exactDraw:true,completeFixtures:true});
      }
    }
    reservationReferences.set(key,refs);
  }
  return refs;
}

/** A known qualifying score is reusable only in its recorded phase, with
 * the recorded home/away ordering. An unrelated later rematch is not a match. */
export function recordedQualifyingResult(t:Tournament,m:Match):FixedResult|undefined{
  if(m.stage!=='QUAL'||m.played||!m.homeId||!m.awayId)return;
  for(const zone of t.qualificationZones??[]){
    const round=zone.currentRound??1;
    const choice=zone.historicalDraws?.[round]??(round===2?zone.historicalRound2:undefined);
    if(choice===false||t.drawMode!=='HISTORICAL_DRAW'&&choice!==true)continue;
    const group=zone.groups.find(g=>g.name===m.groupName&&g.matches.some(x=>x.id===m.id));
    if(!group)continue;
    const refs=reservationReference(t,zone).filter(ref=>ref.round===round&&
      (ref.pair ? (!ref.path||group.name.startsWith(ref.path+' ·'))&&ref.teams.includes(m.homeId!)&&ref.teams.includes(m.awayId!)
        :ref.name===group.name||zone.id==='zone_CONMEBOL'&&zone.groups.length===1));
    const allIds=[...new Set([...group.nationIds,...group.withdrawnIds??[],...group.suspendedIds??[]])];
    for(const ref of refs){
      const ids=ref.activeOnly?group.nationIds:allIds;
      if(ref.teams.some(id=>!ids.includes(id))||ref.exactDraw&&ref.teams.length!==ids.length)continue;
      // Some historical series repeat the exact home-away pairing. Consume
      // scores in date/fixture order, just as the replay audit does.
      const matches=group.matches.filter(x=>x.homeId===m.homeId&&x.awayId===m.awayId);
      const position=matches.findIndex(x=>x.id===m.id);
      const records=ref.scores.filter(([h,a])=>h===m.homeId&&a===m.awayId)
        .sort((a,b)=>(a[4]??'').localeCompare(b[4]??'')||(recordOrder.get(a)??-1)-(recordOrder.get(b)??-1));
      const row=records[position];
      if(row)return {score:[row[2],row[3]]};
    }
    return;
  }
}

export function qualifyingReplayReport(competition:CompetitionType,year:number,zone:QualificationZone,
  nations:Record<string,Nation>):ReplayReport {
  const refs = reference(competition,year,zone);
  const result:ReplayReport = {covered:refs.length>0,checked:0,pending:0};
  const team = (id:string) => nations[id]?.name ?? id;
  const list = (ids:string[]) => ids.map(team).join(', ') || 'Empty group';
  const score = (h:string,a:string,x:number|null,y:number|null) => team(h)+' '+x+'–'+y+' '+team(a);
  const rounds = new Map(zone.completedRounds?.map(r => [r.round,r.groups]));
  rounds.set(zone.currentRound ?? 1,zone.groups);
  for (const round of [...new Set(refs.map(g => g.round))]) {
    const groups = rounds.get(round);
    const entries = refs.filter(g => g.round===round);
    if (!groups) {result.pending += entries.length; continue;}
    const matched = new Map<ReferenceGroup,TournamentGroup>();
    for (const ref of entries) {
      const group = ref.pair ? groups.find(g => (!ref.path || g.name.startsWith(ref.path+' ·')) && g.nationIds.includes(ref.teams[0])) :
        groups.find(g => g.name===ref.name) ?? (groups.length===1 && zone.id==='zone_CONMEBOL' ? groups[0] : undefined);
      const ids = ref.activeOnly && group ? group.nationIds : group ? [...new Set([...group.nationIds,...(group.withdrawnIds ?? []),...(group.suspendedIds ?? [])])] : [];
      const location = 'Round '+round+' · '+ref.name;
      if (!group || ref.teams.some(id => !ids.includes(id)) || ref.exactDraw && ref.teams.length!==ids.length) {
        result.finding = {kind:'Draw',location,historical:list(ref.teams),replay:group ? list(ids) : groups.find(g => g.nationIds.includes(ref.teams[0]))?.name ?? 'Group missing'};
        return result;
      }
      matched.set(ref,group);
      result.checked++;
    }
    const fixtures = entries.flatMap(ref => ref.scores.map(record => ({ref,record})));
    // Dated samples use historical dates. Undated rounds use reference group and file order.
    fixtures.sort((a,b) => (a.record[4] ?? '').localeCompare(b.record[4] ?? '') ||
      (recordOrder.get(a.record)??-1) - (recordOrder.get(b.record)??-1));
    // Consume repeated pairings in fixture order within each round and group.
    const queues=new Map<TournamentGroup,Map<string,TournamentGroup['matches']>>();
    for(const group of new Set(matched.values())){
      const pairs=new Map<string,TournamentGroup['matches']>();
      for(const m of group.matches){
        const key=JSON.stringify([m.homeId,m.awayId]);
        const queue=pairs.get(key)??[];
        queue.push(m);
        pairs.set(key,queue);
      }
      queues.set(group,pairs);
    }
    const used = new Set<object>();
    for (const {ref,record:[h,a,x,y,date]} of fixtures) {
      const group = matched.get(ref)!;
      const m = queues.get(group)?.get(JSON.stringify([h,a]))?.shift();
      if (m) used.add(m);
      if (m && !m.played) {result.pending++; continue;}
      if (!m || m.homeScore!==x || m.awayScore!==y) {
        result.finding = {kind:'Fixture',fixtureId:m?.id,location:['Round '+round,ref.name,date].filter(Boolean).join(' · '),
          historical:score(h,a,x,y),replay:m ? score(h,a,m.homeScore,m.awayScore) : 'Fixture missing'};
        return result;
      }
      result.checked++;
    }
    for (const ref of entries) {
      const group = matched.get(ref)!;
      const location = 'Round '+round+' · '+ref.name;
      if (ref.completeFixtures) {
        const extra = group.matches.find(m => !used.has(m) && m.played);
        if (extra) {
          result.finding = {kind:'Fixture',fixtureId:extra.id,location,historical:'No recorded result',
            replay:score(extra.homeId!,extra.awayId!,extra.homeScore,extra.awayScore)};
          return result;
        }
      }
      if (ref.walkover) {
        if (group.walkoverWinnerId!==ref.walkover) {
          result.finding = {kind:'Fixture',location,historical:team(ref.walkover)+' advances by walkover',
            replay:group.walkoverWinnerId ? team(group.walkoverWinnerId)+' advances by walkover' : 'No walkover'};
          return result;
        }
        result.checked++;
      }
      if (!ref.standings) continue;
      if (ref.scores.some(([h,a]) => !group.matches.some(m => m.played && m.homeId===h && m.awayId===a))) {
        result.pending++; continue;
      }
      const table = computeGroupStandings(group,nations,year,competition,zone.confederation);
      for (const [index,id] of ref.standings.entries()) {
        if (table[index]?.nationId!==id) {
          result.finding = {kind:'Standings',location:location+' · position '+(index+1),
            historical:team(id),replay:table[index] ? team(table[index].nationId) : 'Position missing'};
          return result;
        }
        result.checked++;
      }
    }
  }
  return result;
}
