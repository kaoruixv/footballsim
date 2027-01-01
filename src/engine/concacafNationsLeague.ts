import type {Nation,Match,Tournament,TournamentGroup,NationsLeagueStandings,GroupStanding} from '../types';
import {mkNation} from '../data/nations/helpers';
import {comparePlaces} from './standings';

// CONCACAF's six non-FIFA associations are regional-only. Inactive in the
// FIFA world, so they cannot enter World Cup or Olympic qualifying.
const regional = [
  ['martinique','Martinique','MTQ','🇲🇶',1580], ['guadeloupe','Guadeloupe','GLP','🇬🇵',1530],
  ['french_guiana','French Guiana','GUF','🇬🇫',1460], ['bonaire','Bonaire','BOE','🇧🇶',1300],
  ['saint_martin','Saint Martin','SMN','🇲🇫',1260], ['sint_maarten','Sint Maarten','SMA','🇸🇽',1320],
] as const;
export const regionalConcacafIds = new Set<string>(regional.map(row=>row[0]));
export function withConcacafAssociations(nations:Record<string,Nation>){
  if(regional.every(([id])=>nations[id]))return nations;
  const next={...nations};
  for(const [id,name,code,flag,elo] of regional)next[id]??=mkNation(id,name,code,flag,'CONCACAF',elo,9999,'PACIFIC_CARIBBEAN',['#f8fafc','#2563eb'],{note:'CONCACAF member, not FIFA. Provisional simulation Elo.'});
  return next;
}
// Published 2026/27 draw and four direct quarter-final entrants.
export const cnlOpening = {
  seeds:['mexico','usa','canada','panama'],
  A:[['costa_rica','haiti','trinidad_tobago','curacao','nicaragua','dominican_rep'],['honduras','jamaica','guatemala','suriname','martinique','el_salvador']],
  B:[['guyana','puerto_rico','dominica','cayman_islands'],['guadeloupe','bermuda','st_lucia','barbados'],['cuba','grenada','st_kitts','bonaire'],['french_guiana','st_vincent','belize','sint_maarten']],
  C:[['montserrat','turks_caicos','british_virgin'],['antigua_barbuda','aruba','anguilla'],['saint_martin','bahamas','us_virgin']],
};
// Four matches (two home, two away), mirroring the published paired
// opponent format; two other pairings in between.
export function swissFour(ids:string[],name:string,prefix:string):Match[]{
  const rounds=[[[0,3],[5,4],[1,2]],[[1,0],[3,4],[2,5]],[[4,0],[3,2],[5,1]],[[0,1],[2,3],[4,5]]];
  return rounds.flatMap((pairs,d)=>pairs.map(([h,a],i)=>({id:`${prefix}_${d+1}_${i}`,stage:'GROUP',groupName:name,matchday:d+1,homeId:ids[h],awayId:ids[a],played:false,homeScore:null,awayScore:null})));
}
export function cnlTables(t:Tournament,table:(g:TournamentGroup)=>GroupStanding[]){
  const tables=(tier:'A'|'B'|'C')=>t.groups.filter(g=>g.leagueTier===tier).map(table);
  const A=tables('A'),B=tables('B'),C=tables('C');
  const place=(tables:GroupStanding[][],p:number)=>tables.map(r=>r[p]).filter(Boolean).sort((a,b)=>comparePlaces(a,b)).map(r=>r.nationId);
  const seeds=t.participantIds.filter(id=>!t.groups.some(g=>g.nationIds.includes(id)));
  const winners=place(A,0),runners=place(A,1),upB=place(B,0),upC=[...place(C,0),...place(C,1).slice(0,1)],downA=[...place(A,4),...place(A,5)],downB=place(B,3);
  const members={A:[...seeds,...A.flat().map(r=>r.nationId).filter(id=>!downA.includes(id)),...upB],B:[...B.flat().map(r=>r.nationId).filter(id=>!upB.includes(id)&&!downB.includes(id)),...downA,...upC],C:[...C.flat().map(r=>r.nationId).filter(id=>!upC.includes(id)),...downB],D:[]};
  const standings:NationsLeagueStandings={year:t.year,leagueMembers:members,leagueGroupWinners:{A:winners,B:upB,C:place(C,0),D:[]},overallRanking:[...seeds,...A.flat(),...B.flat(),...C.flat()].map(r=>typeof r==='string'?r:r.nationId),promotedIds:[...upB,...upC],relegatedIds:[...downA,...downB]};
  return {seeds,winners,runners,standings};
}

function extra(id:string,name:string,year:number,homeId:string|null,awayId:string|null,day:string,matchday=1):Match {
  return {id,stage:'PLAYOFF',groupName:name,homeId,awayId,played:false,homeScore:null,awayScore:null,matchday,matchYear:year,fixtureDate:year+'-'+day,projectedFixtureDate:true};
}
function series(id:string,name:string,year:number,higher:string,lower:string,first:string,second:string):Match[]{
  const leg=extra(id+'_1',name+' · Leg 1',year,lower,higher,first);
  return [{...leg,leg:1},{...extra(id+'_2',name+' · Leg 2',year,higher,lower,second,2),leg:2,firstLegId:leg.id}];
}
export function cnlExtraFixtures(t:Tournament,table:(g:TournamentGroup)=>GroupStanding[]):Match[]{
  const {standings}=cnlTables(t,table);
  const A=t.groups.filter(g=>g.leagueTier==='A').map(table);
  const place=(rows:GroupStanding[][],p:number)=>rows.map(r=>r[p]).sort((a,b)=>comparePlaces(a,b)).map(r=>r.nationId);
  const lower=standings.promotedIds.slice(4).reverse(),upper=[...place(A,4),...place(A,5)];
  const fixtures=upper.flatMap((id,i)=>series('CNL_PI_'+i,'Gold Cup Play-In',t.year-1,id,lower[i],'11-12','11-16'));
  for(const tier of ['B','C'] as const){
    const ids=tier==='B'?standings.leagueGroupWinners.B:standings.promotedIds.slice(4);
    const prefix='CNL_'+tier;
    fixtures.push(extra(prefix+'_SF0',`League ${tier} championship · semi-final`,t.year,ids[0],ids[3],'03-23'),extra(prefix+'_SF1',`League ${tier} championship · semi-final`,t.year,ids[1],ids[2],'03-23'),extra(prefix+'_THIRD',`League ${tier} championship · third place`,t.year,null,null,'03-27',2),extra(prefix+'_FINAL',`League ${tier} championship · final`,t.year,null,null,'03-27',2));
  }
  return fixtures;
}
// All these paths use separate IDs from League A's title bracket.
export function propagateCnlExtras(matches:Match[],includePredetermined=true):Match[]{
  if(!matches.some(m=>m.id.startsWith('CNL_B_')))return matches;
  return matches.map(m=>{
    const match=/^CNL_([BC])_(THIRD|FINAL)$/.exec(m.id);
    if(!match)return m;
    const semis=[0,1].map(i=>matches.find(x=>x.id===`CNL_${match[1]}_SF${i}`));
    const ids=semis.map(x=>{
      const report=includePredetermined&&x?.predetermined?.homeId===x?.homeId&&x?.predetermined?.awayId===x?.awayId?x?.predetermined:x;
      return report?.winnerId?(match[2]==='FINAL'?report.winnerId:report.winnerId===report.homeId?report.awayId:report.homeId):null;
    });
    if(m.played&&(m.homeId!==ids[0]||m.awayId!==ids[1]))throw Error('Reset dependent CNL championship first');
    const updated={...m,homeId:ids[0]??null,awayId:ids[1]??null};
    if(updated.predetermined&&(updated.homeId!==m.homeId||updated.awayId!==m.awayId)){delete updated.predetermined;delete updated.predictionRevision;}
    return updated;
  });
}
export function cnlPrelims(t:Tournament,nations:Record<string,Nation>,table:(g:TournamentGroup)=>GroupStanding[]):Match[]{
  if(t.knockoutMatches.some(m=>m.id.startsWith('CNL_GC_')))return [];
  const qf=t.knockoutMatches.filter(m=>m.stage==='QF'&&m.leg===2),pi=t.knockoutMatches.filter(m=>m.id.startsWith('CNL_PI_')&&m.leg===2);
  if(qf.length!==4||pi.length!==4||[...qf,...pi].some(m=>!m.played||!m.tieWinnerId))return [];
  const a=qf.map(m=>m.tieWinnerId===m.homeId?m.awayId!:m.homeId!);
  const A=t.groups.filter(g=>g.leagueTier==='A').map(table),B=t.groups.filter(g=>g.leagueTier==='B').map(table);
  const b=B.map(rows=>rows[1]).sort((a,b)=>comparePlaces(a,b)).slice(0,2).map(r=>r.nationId);
  const field=[...a,...A.flatMap(rows=>rows.slice(2,4).map(r=>r.nationId)),...b,...pi.map(m=>m.tieWinnerId!)].sort((a,b)=>nations[b].elo-nations[a].elo||a.localeCompare(b));
  if(new Set(field).size!==14)throw Error('CNL Gold Cup prelim field must contain 14 unique nations');
  return field.slice(0,7).flatMap((id,i)=>series('CNL_GC_'+i,'Gold Cup Prelims',t.year,id,field[13-i],'03-21','03-24'));
}
export function cnlGoldCupField(t:Tournament){
  const direct=[...t.knockoutMatches.filter(m=>m.stage==='QF'&&m.leg===2).map(m=>m.tieWinnerId),...t.nationsLeagueStandings?.leagueGroupWinners.B??[]];
  const prelim=t.knockoutMatches.filter(m=>m.id.startsWith('CNL_GC_')&&m.leg===2).map(m=>m.tieWinnerId);
  if(direct.length!==8||prelim.length!==7||[...direct,...prelim].some(id=>!id))return;
  return {direct:direct as string[],prelim:prelim as string[]};
}

// Source: CONCACAF's Aug 21 and Oct 9, 2026 official schedule announcements.
// Each entry: date, ordered home/away indexes into the published group above,
// and optional actual host association (central or relocated venue).
const publishedGroups:Record<string,readonly string[]>={
 A0:['09-24 03 54 12:jamaica','09-27 10:jamaica 34 25','10-01 40 32 51','10-04 01 23 45'],
 A1:['09-25 03 54 12','09-28 10 34 25','10-02 40 32 51','10-05 01 23 45'],
 B0:['09-24 10:dominica 32:dominica','09-27 03:dominica 21:dominica','10-01 20:puerto_rico 31:puerto_rico','10-04 02:puerto_rico 13:puerto_rico','11-12 30:guyana','11-13 12:guyana','11-16 01:guyana','11-17 23:guyana'],
 B1:['09-25 10:st_lucia 32:st_lucia','09-28 03:st_lucia 21:st_lucia','10-02 20:barbados 31:barbados','10-05 02:barbados 13:barbados','11-12 30:guadeloupe','11-13 12:guadeloupe','11-16 01:guadeloupe','11-17 23:guadeloupe'],
 B2:['09-25 10:st_kitts 32:st_kitts','09-28 03:st_kitts 21:st_kitts','10-02 20:trinidad_tobago 31:trinidad_tobago','10-05 02:trinidad_tobago 13:trinidad_tobago','11-12 30:cuba','11-13 12:cuba','11-16 01:cuba','11-17 23:cuba'],
 B3:['09-26 10:belize 32:belize','09-29 03:belize 21:belize','10-03 20:belize 31:belize','10-06 02:belize 13:belize','11-14 30:st_vincent 12:st_vincent','11-17 23:st_vincent 01:st_vincent'],
 C0:['09-23 10:turks_caicos','09-26 02:turks_caicos','09-29 21:turks_caicos','10-01 20:turks_caicos','10-04 12:turks_caicos','10-06 01:turks_caicos'],
 C1:['09-23 10:antigua_barbuda','09-26 02:antigua_barbuda','09-29 21:antigua_barbuda','10-01 20:antigua_barbuda','10-04 12:antigua_barbuda','10-06 01:antigua_barbuda'],
 C2:['09-23 10:us_virgin','09-26 02:us_virgin','09-29 21:us_virgin','10-01 20:us_virgin','10-04 12:us_virgin','10-06 01:us_virgin'],
};
const published=new Map<string,Match>();
for(const tier of ['A','B','C'] as const)for(const [g,ids] of cnlOpening[tier].entries()){
  const name=`League ${tier} Group ${g+1}`;
  let index=0;
  for(const [i,row] of publishedGroups[tier+g].entries()){
    const [date,...pairs]=row.split(' ');
    for(const pair of pairs){
      const [s,venue]=pair.split(':');
      const day=tier==='B'&&i>=4?(date<'11-15'?5:6):i+1;
      const id=`cnl2027_${tier}_${g+1}_${++index}`;
      published.set(id,{id,stage:'GROUP',groupName:name,homeId:ids[Number(s[0])],awayId:ids[Number(s[1])],matchday:day,matchYear:2026,fixtureDate:'2026-'+date,projectedFixtureDate:false,centralVenue:!!venue,centralVenueNationId:venue,played:false,homeScore:null,awayScore:null});
    }
  }
}
export function cnlPublishedGroup(tier:'A'|'B'|'C',index:number){
  return [...published.values()].filter(m=>m.id.startsWith(`cnl2027_${tier}_${index+1}_`)).map(m=>({...m}));
}
export function cnlPublishedDate(t:Tournament,m:Match){
  const row=t.type==='CONCACAF_NATIONS_LEAGUE'&&t.year===2027&&t.drawMode==='HISTORICAL_DRAW'&&published.get(m.id);
  return row&&row.homeId===m.homeId&&row.awayId===m.awayId?row.fixtureDate:undefined;
}
