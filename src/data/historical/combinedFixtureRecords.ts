import {cnlPublishedDate} from '../../engine/concacafNationsLeague';
import type {Match,Tournament,TournamentGroup} from '../../types';
import type {FixedResult} from '../../engine/resultRules';
import worldCalibration from '../../../scripts/fixtures/calibration-world.jsonl?raw';
import {recordedQualifyingResult} from '../../engine/replayReport';
import {unl2027Scores} from './unl2027';
import {worldCup2026Date,worldCup2026Pairing,worldCup2026Recorded} from './worldCup2026Results';

type Pair=[number,number];
type Row={date:string;home:string;away:string;score?:Pair;kicks?:Pair};
function rows(raw:string):Row[]{
  return raw.trim().split('\n').map(line=>{
    const [date,home,away,h,a,p,x,y]=line.trim().split(/\s+/);
    return {date,home,away,score:h===undefined?undefined:[+h,+a],kicks:p==='p'?[+x,+y]:undefined};
  });
}
// Source: https://www.rsssf.org/tablesb/baltic2026.html
const baltic=rows(`
2026-06-06 lithuania latvia 1 1 p 5 4
2026-06-06 estonia faroe_islands 1 0
2026-06-09 latvia faroe_islands 0 1
2026-06-09 estonia lithuania 1 0
`);
// Source: https://www.aseanfootball.org/v3/competitions-2/aff-championship/asean-hyundai-cup-2026/
const aff=rows(`
2026-06-02 brunei timor_leste 0 3
2026-06-09 timor_leste brunei 3 1
2026-07-24 cambodia singapore 1 2
2026-07-24 timor_leste vietnam 0 7
2026-07-25 myanmar malaysia 1 2
2026-07-25 laos thailand 0 5
2026-07-27 singapore timor_leste 2 0
2026-07-27 indonesia cambodia 5 1
2026-07-28 malaysia laos 4 0
2026-07-28 philippines myanmar 1 4
2026-07-31 timor_leste indonesia 0 3
2026-07-31 vietnam singapore 0 0
2026-08-01 laos philippines 1 4
2026-08-01 thailand malaysia 2 0
2026-08-03 indonesia vietnam 0 3
2026-08-03 cambodia timor_leste 3 0
2026-08-04 philippines thailand 0 1
2026-08-04 myanmar laos 7 2
2026-08-07 vietnam cambodia 3 1
2026-08-07 singapore indonesia 1 1
2026-08-08 thailand myanmar 2 0
2026-08-08 malaysia philippines 1 0
2026-08-15 singapore thailand 1 3
2026-08-16 malaysia vietnam 0 2
2026-08-18 thailand singapore 1 2
2026-08-19 vietnam malaysia 2 0
2026-08-22 thailand vietnam 0 2
2026-08-26 vietnam thailand 2 2
`);
// Source: https://www.rsssf.org/tablesg/gulf2026.html
const gulf=rows(`
2026-09-23 iraq oman 1 1
2026-09-23 saudi_arabia kuwait 1 0
2026-09-24 uae yemen 4 0
2026-09-24 qatar bahrain 2 0
2026-09-26 kuwait iraq 2 3
2026-09-26 oman saudi_arabia 0 3
2026-09-27 yemen qatar 0 1
2026-09-27 bahrain uae 0 3
2026-09-29 saudi_arabia iraq 2 0
2026-09-29 oman kuwait 3 1
2026-09-30 uae qatar 1 1
2026-09-30 bahrain yemen 2 5
2026-10-03 saudi_arabia qatar 0 0 p 3 2
2026-10-03 uae oman 1 0
2026-10-06 saudi_arabia uae 2 0
`);
// CAF preliminary round match reports, March 2026; September scores from Yahoo Sports.
// November: https://africasoccer.com/afcon-2027-qualifiers-matchday-3-4-all-fixtures/
// DR Congo–Sierra Leone cross-checked with Reuters and beIN; Botswana–Uganda
// cross-checked with CAF and the Uganda federation (malformed secondary score).
const afcon=rows(`
2026-03-25 eritrea eswatini 2 0
2026-03-26 seychelles lesotho 0 0
2026-03-26 djibouti south_sudan 0 4
2026-03-27 somalia mauritius 0 0
2026-03-27 chad burundi 0 4
2026-03-27 sao_tome ethiopia 0 3
2026-03-29 lesotho seychelles 2 1
2026-03-29 south_sudan djibouti 0 1
2026-03-31 mauritius somalia 0 0 p 2 4
2026-03-31 burundi chad 4 0
2026-03-31 ethiopia sao_tome 1 0
2026-03-31 eswatini eritrea 1 2
2026-09-24 ivory_coast ghana 2 0
2026-09-24 dr_congo equatorial_guinea 2 0
2026-09-24 sierra_leone zimbabwe 2 3
2026-09-24 mauritania central_african_rep 3 1
2026-09-24 namibia congo 1 0
2026-09-24 cameroon comoros 3 1
2026-09-24 libya botswana 2 2
2026-09-24 tunisia uganda 1 1
2026-09-25 tanzania guinea_bissau 0 2
2026-09-25 gambia somalia 2 1
2026-09-25 malawi south_sudan 2 1
2026-09-25 niger lesotho 2 1
2026-09-25 nigeria madagascar 2 1
2026-09-25 rwanda liberia 3 1
2026-09-25 sudan ethiopia 1 0
2026-09-25 togo burundi 1 0
2026-09-25 algeria zambia 3 1
2026-09-25 burkina_faso benin 1 1
2026-09-25 egypt angola 0 0
2026-09-25 mali cape_verde 3 1
2026-09-25 morocco gabon 2 0
2026-09-25 mozambique senegal 1 1
2026-09-26 kenya eritrea 1 1
2026-09-26 south_africa guinea 2 1
2026-09-28 central_african_rep burkina_faso 0 1
2026-09-28 equatorial_guinea sierra_leone 1 0
2026-09-28 zimbabwe dr_congo 1 2
2026-09-28 botswana tunisia 2 2
2026-09-29 comoros namibia 1 0
2026-09-29 burundi algeria 2 2
2026-09-29 ethiopia senegal 0 1
2026-09-29 lesotho morocco 0 2
2026-09-29 madagascar tanzania 1 1
2026-09-29 mozambique sudan 4 1
2026-09-29 south_sudan egypt 0 5
2026-09-29 cape_verde rwanda 1 2
2026-09-29 ghana gambia 2 4
2026-09-29 guinea_bissau nigeria 3 0
2026-09-29 uganda libya 1 0
2026-09-29 zambia togo 2 0
2026-09-29 benin mauritania 2 1
2026-09-29 congo cameroon 1 1
2026-09-29 gabon niger 2 0
2026-09-29 liberia mali 0 1
2026-09-29 somalia ivory_coast 0 2
2026-09-30 eritrea south_africa 0 5
2026-10-01 guinea kenya 1 0
2026-10-06 angola malawi 3 1
2026-11-12 ghana somalia 2 0
2026-11-12 guinea eritrea 2 1
2026-11-12 dr_congo sierra_leone 3 1
2026-11-12 equatorial_guinea zimbabwe 0 0
2026-11-12 madagascar guinea_bissau 1 1
2026-11-12 benin central_african_rep 4 1
2026-11-12 cameroon namibia 2 0
2026-11-12 senegal sudan 4 1
2026-11-12 ivory_coast gambia 2 1
2026-11-13 comoros congo 0 0
2026-11-13 zambia burundi 1 1
2026-11-13 mozambique ethiopia 0 1
2026-11-13 gabon lesotho 2 0
2026-11-13 south_africa kenya 2 2
2026-11-13 burkina_faso mauritania 1 0
2026-11-13 cape_verde liberia 4 2
2026-11-13 nigeria tanzania 3 1
2026-11-13 tunisia libya 0 2
2026-11-13 egypt malawi 5 0
2026-11-13 mali rwanda 3 2
2026-11-13 morocco niger 5 1
2026-11-14 uganda botswana 1 1
2026-11-14 angola south_sudan 2 0
2026-11-14 algeria togo 1 0
2026-11-16 sudan senegal 2 4
2026-11-16 zimbabwe equatorial_guinea 3 0
2026-11-16 namibia cameroon 0 3
2026-11-16 somalia ghana 0 1
2026-11-16 eritrea guinea 1 3
2026-11-16 central_african_rep benin 0 1
2026-11-17 lesotho gabon 2 1
2026-11-17 malawi egypt 0 0
2026-11-17 south_sudan angola 0 1
2026-11-17 burundi zambia 1 1
2026-11-17 ethiopia mozambique 0 1
2026-11-17 tanzania nigeria 0 0
2026-11-17 gambia ivory_coast 2 2
2026-11-17 kenya south_africa 1 2
2026-11-17 sierra_leone dr_congo 1 1
2026-11-17 togo algeria 3 0
2026-11-17 libya tunisia 1 1
2026-11-17 mauritania burkina_faso 1 3
2026-11-17 congo comoros 0 1
2026-11-17 botswana uganda 1 1
2026-11-17 rwanda mali 0 2
2026-11-17 liberia cape_verde 2 0
2026-11-17 guinea_bissau madagascar 2 0
2026-11-17 niger morocco 0 1
`);
// UEFA league-phase scores are stored in official fixture-date order per matchday.
// https://www.uefa.com/uefanationsleague/news/02a2-1fea18abbcbc-456e846509e7-1000--2026-27-uefa-nations-league-all-the-fixtures-and-results/
const windows=[['09-24','09-25','09-26'],['09-27','09-28','09-29'],['10-01','10-02','10-03'],['10-04','10-05','10-06'],['11-12','11-13','11-14'],['11-15','11-16','11-17']];
const counts=[[8,8],[8,8],[8,10],[8,8],[8,10],[8,10]];
const index=[0,0,0,0,0,0];
const unl:Row[]=unl2027Scores.map(([,md,home,away,h,a])=>{
  const i=md-1,n=index[i]++, [x,y]=counts[i];
  return {date:'2026-'+windows[i][n<x?0:n<x+y?1:2],home,away,score:[h,a]};
});
unl.push(...rows(`
2027-03-25 belgium germany
2027-03-25 spain france
2027-03-25 bosnia denmark
2027-03-25 hungary serbia
2027-03-25 cyprus north_macedonia
2027-03-25 belarus israel
2027-03-27 norway england
2027-03-27 netherlands portugal
2027-03-27 ireland croatia
2027-03-27 slovenia wales
2027-03-27 faroe_islands georgia
2027-03-27 estonia romania
2027-03-28 france spain
2027-03-28 germany belgium
2027-03-28 serbia hungary
2027-03-28 denmark bosnia
2027-03-28 north_macedonia cyprus
2027-03-28 israel belarus
2027-03-30 england norway
2027-03-30 portugal netherlands
2027-03-30 croatia ireland
2027-03-30 wales slovenia
2027-03-30 georgia faroe_islands
2027-03-30 romania estonia
`));
// https://www.11v11.com/competitions/afc-asian-cup/2027/qualifying/
// AFC final qualifying round and play-offs. Archived separately
// until the engine supports the actual qualifying pathway.
const asian=rows(`
2024-09-05 sri_lanka cambodia 0 0
2024-09-05 timor_leste mongolia 4 1
2024-09-06 brunei macau 3 0
2024-09-10 cambodia sri_lanka 2 2 p 2 4
2024-09-10 macau brunei 0 1
2024-09-10 mongolia timor_leste 2 0
2025-03-25 tajikistan timor_leste 1 0
2025-03-25 philippines maldives 4 1
2025-06-10 timor_leste maldives 1 0
2025-06-10 philippines tajikistan 2 2
2025-10-09 tajikistan maldives 2 0
2025-10-09 timor_leste philippines 1 4
2025-10-14 maldives tajikistan 0 3
2025-10-14 philippines timor_leste 3 1
2025-11-18 maldives philippines 0 2
2025-11-18 timor_leste tajikistan 0 5
2026-03-31 maldives timor_leste 2 1
2026-03-31 tajikistan philippines 1 1
2025-03-25 bhutan yemen 0 0
2025-03-25 lebanon brunei 5 0
2025-06-10 brunei bhutan 2 1
2025-06-10 yemen lebanon 0 0
2025-10-09 brunei yemen 0 2
2025-10-09 lebanon bhutan 2 0
2025-10-14 bhutan lebanon 0 4
2025-10-14 yemen brunei 9 0
2025-11-18 yemen bhutan 7 1
2025-11-18 brunei lebanon 0 3
2026-03-31 bhutan brunei 2 1
2026-06-04 lebanon yemen 0 2
2025-03-25 india bangladesh 0 0
2025-03-25 singapore hong_kong 0 0
2025-06-10 bangladesh singapore 1 2
2025-06-10 hong_kong india 1 0
2025-10-09 singapore india 1 1
2025-10-09 bangladesh hong_kong 3 4
2025-10-14 india singapore 1 2
2025-10-14 hong_kong bangladesh 1 1
2025-11-18 bangladesh india 1 0
2025-11-18 hong_kong singapore 1 2
2026-03-31 india hong_kong 2 1
2026-03-31 singapore bangladesh 1 0
2025-03-25 chinese_taipei turkmenistan 1 2
2025-03-25 thailand sri_lanka 1 0
2025-06-10 sri_lanka chinese_taipei 3 1
2025-06-10 turkmenistan thailand 3 1
2025-10-09 sri_lanka turkmenistan 1 0
2025-10-09 thailand chinese_taipei 2 0
2025-10-14 chinese_taipei thailand 1 6
2025-10-14 turkmenistan sri_lanka 2 1
2025-11-18 sri_lanka thailand 0 4
2025-11-18 turkmenistan chinese_taipei 3 1
2026-03-31 chinese_taipei sri_lanka 1 3
2026-03-31 thailand turkmenistan 2 1
2025-03-25 myanmar afghanistan 2 1
2025-03-25 syria pakistan 2 0
2025-06-10 myanmar pakistan
2025-06-10 afghanistan syria 0 1
2025-10-09 pakistan afghanistan 0 0
2025-10-09 syria myanmar 5 1
2025-10-14 myanmar syria 0 3
2025-10-14 afghanistan pakistan 1 1
2025-11-18 pakistan syria 0 5
2026-03-26 afghanistan myanmar 1 2
2026-03-31 pakistan myanmar 1 2
2026-03-31 syria afghanistan 5 1
2025-03-25 vietnam laos 5 0
2025-03-25 malaysia nepal 0 3
2025-06-10 laos nepal 2 1
2025-06-10 malaysia vietnam 0 3
2025-10-09 laos malaysia 0 3
2025-10-09 vietnam nepal 3 1
2025-10-14 nepal vietnam 0 1
2025-10-14 malaysia laos 5 1
2025-11-18 nepal malaysia 0 1
2025-11-19 laos vietnam 0 2
2026-03-31 nepal laos 0 1
2026-03-31 vietnam malaysia 3 1
`);
export const records:Record<string,Row[]>={'BALTIC_CUP/2026':baltic,'AFF_CUP/2026':aff,'GULF_CUP/2026':gulf,'AFCON/2027':afcon,'NATIONS_LEAGUE/2027':unl,'ASIAN_CUP/2027':asian};
export function editionRecords(t:Tournament){return records[t.type+'/'+t.year]??[];}
// The source catalogue is fixed. Preserve first-row precedence for neutral
// reversals and distinguish UNL group fixtures from knockout meetings.
const byPair=new Map<string,Map<string,Row>>();
for(const [edition,rows] of Object.entries(records)){
  if(edition.startsWith('ASIAN_CUP/'))continue;
  const index=new Map<string,Row>();
  byPair.set(edition,index);
  for(const r of rows){
    const phase=edition.startsWith('NATIONS_LEAGUE/')&&r.date.startsWith('2026')?'group/':'';
    const key=phase+r.home+'/'+r.away;
    if(!index.has(key))index.set(key,r);
    if(edition.startsWith('BALTIC_CUP/')||edition.startsWith('GULF_CUP/')){
      const reverse=r.away+'/'+r.home;
      if(!index.has(reverse))index.set(reverse,r);
    }
  }
}
function lookup(t:Tournament,m:Match){
  const pairs=byPair.get(t.type+'/'+t.year);
  if(!pairs||!m.homeId||!m.awayId)return;
  const phase=t.type==='NATIONS_LEAGUE'&&m.stage==='GROUP'?'group/':'';
  return pairs.get(phase+m.homeId+'/'+m.awayId);
}
export function publishedPairing(t:Tournament,m:Match){
  return worldCup2026Pairing(t,m)||!!lookup(t,m)||!!cnlPublishedDate(t,m);
}
export function publishedFixtureDate(t:Tournament,m:Match){
  return worldCup2026Date(t,m)??lookup(t,m)?.date??cnlPublishedDate(t,m);
}
export function historicalResult(t:Tournament,m:Match,cutoff:string){
  if(!m.homeId||!m.awayId||m.played)return;
  const wc=worldCup2026Recorded(t,m,cutoff);
  if(wc)return wc;
  const row=lookup(t,m);
  if(!row?.score||row.date>=cutoff)return;
  const orient=(p:Pair):Pair=>row.home===m.homeId?[...p]:[p[1],p[0]];
  return {score:orient(row.score),kicks:row.kicks&&orient(row.kicks)};
}


// Historical-draw reservations have different semantics from restoring the
// historical cutoff: the calendar stays put, and only a matching sourced
// score is available for reservation. In particular alternate knockout
// entrants must not throw (or inherit the original slot's result).
function recordedStage(t:Tournament,row:Row):Match['stage']|undefined{
  switch(t.type){
    case 'BALTIC_CUP':return row.date==='2026-06-06'?'SF':row.home==='estonia'?'FINAL':'THIRD';
    case 'AFF_CUP':return row.date<'2026-07-01'?'QUAL':row.date<'2026-08-15'?'GROUP':row.date<'2026-08-22'?'SF':'FINAL';
    case 'GULF_CUP':return row.date<'2026-10-03'?'GROUP':row.date==='2026-10-03'?'SF':'FINAL';
    case 'AFCON':return 'QUAL';
    case 'NATIONS_LEAGUE':return row.date.startsWith('2026')?'GROUP':undefined;
  }
}
// The existing calibration archive preserves date, competition, phase and
// score for verified FIFA finals. Its GROUP label includes second-stage
// matches. Partition the four two-stage editions by the actual opening date
// of their second stage in the same dated archive (not the save's calendar).
const secondGroupDates:Record<number,string>={1950:'1950-07-09',1974:'1974-06-26',1978:'1978-06-14',1982:'1982-06-28'};
type ArchiveFinal={date:string;home:string;away:string;score:Pair;extra:boolean};
let worldFinals:Map<string,ArchiveFinal[]>|undefined;
const wcAlias=(id:string)=>id==='zaire'?'dr_congo':id;
function wcKey(year:number,phase:string,home:string,away:string){
  return JSON.stringify([year,phase,...[wcAlias(home),wcAlias(away)].sort()]);
}
function worldFinalArchive(){
  if(!worldFinals){
    worldFinals=new Map();
    for(const line of worldCalibration.trim().split('\n')){
      if(!line.includes('World Cup group')&&!line.includes('World Cup knockout'))continue;
      const [date,home,away,,,,competition,stage,h,a,extra]=JSON.parse(line) as [string,string,string,string,string,string,string,Match['stage'],number,number,number];
      if(competition!=='WORLD_CUP')continue;
      const year=Number(date.slice(0,4));
      const phase=stage==='GROUP'&&secondGroupDates[year]&&date>=secondGroupDates[year]?'GROUP2':stage;
      const key=wcKey(year,phase,home,away);
      const entries=worldFinals.get(key)??[];
      entries.push({date,home,away,score:[h,a],extra:!!extra});
      worldFinals.set(key,entries);
    }
  }
  return worldFinals;
}
function archivedWorldFinalResult(t:Tournament,m:Match):FixedResult|undefined{
  if(t.type!=='WORLD_CUP'||t.year>=2026||m.stage==='QUAL'||m.stage==='PLAYOFF'||!m.homeId||!m.awayId)return;
  const second=m.stage==='GROUP'&&!!t.firstStageGroups?.length&&
    !t.firstStageGroups.some(g=>g.matches.some(x=>x.id===m.id));
  const phase=second?'GROUP2':m.stage;
  const entries=worldFinalArchive().get(wcKey(t.year,phase,m.homeId,m.awayId));
  if(!entries?.length)return;
  // Repeated pairings are ambiguous unless the published fixture date identifies
  // the match. The calibration archive has no regulation/penalty breakdown,
  // so extra-time games must not be advertised as a complete historical result.
  const row=entries.length===1?entries[0]:!m.projectedFixtureDate&&m.fixtureDate?
    entries.find(r=>r.date===m.fixtureDate):undefined;
  if(!row||row.extra)return;
  return {score:row.home===wcAlias(m.homeId)?[...row.score]:[row.score[1],row.score[0]]};
}
export function availableHistoricalResult(t:Tournament,m:Match):FixedResult|undefined{
  if(!m.homeId||!m.awayId||m.played)return;
  const zone=m.stage==='QUAL'?t.qualificationZones?.find(z=>z.groups.some(g=>g.matches.some(x=>x.id===m.id))):undefined;
  const round=zone?.currentRound??1;
  const choice=zone?.historicalDraws?.[round]??(round===2?zone?.historicalRound2:undefined);
  if(choice===false)return;
  if(t.drawMode!=='HISTORICAL_DRAW'&&!(m.stage==='QUAL'?choice===true:m.stage!=='PLAYOFF'&&t.useRecordedFinals===true))return;
  if(worldCup2026Pairing(t,m))return worldCup2026Recorded(t,m,'9999-12-31');
  if(t.type==='WORLD_CUP'&&t.year<2026&&m.stage!=='QUAL'&&m.stage!=='PLAYOFF')return archivedWorldFinalResult(t,m);
  const row=lookup(t,m);
  if(!row?.score||recordedStage(t,row)!==m.stage)return recordedQualifyingResult(t,m);
  if(m.stage==='QUAL'){
    if(zone){
      // Preliminary round and qualifying group scores belong to separate rounds.
      if(t.type==='AFCON'&&round!==(row.date<'2026-09-01'?1:2))return;
    }
  }
  const orient=(p:Pair):Pair=>row.home===m.homeId?[...p]:[p[1],p[0]];
  return {score:orient(row.score),kicks:row.kicks&&orient(row.kicks)};
}

export function applyPublishedGroups(t:Tournament):Tournament{
  if(t.status!=='GROUPS')return t;
  if(t.type==='NATIONS_LEAGUE'&&t.year===2027&&t.drawMode==='HISTORICAL_DRAW'){
    const keys=[...new Set(unl2027Scores.map(([g])=>g))].sort();
    const groups=t.groups.map((g,i):TournamentGroup=>{
      const key=keys[i];
      const games=unl2027Scores.filter(([id])=>id===key);
      if(!games.length||g.leagueTier!==key[0])return g;
      const nationIds=[...new Set(games.flatMap(([, ,h,a])=>[h,a]))];
      return {...g,nationIds,matches:games.map(([,md,homeId,awayId]):Match=>({
        id:'unl2027_'+homeId+'_'+awayId,stage:'GROUP',groupName:g.name,matchday:md,matchYear:2026,
        homeId,awayId,played:false,homeScore:null,awayScore:null,
      }))};
    });
    return {...t,groups};
  }
  if(t.type==='AFF_CUP'&&t.year===2026){
    return {...t,groups:t.groups.map(g=>({...g,matches:g.matches.map(m=>{
      const row=aff.find(r=>r.date>='2026-07-24'&&r.date<='2026-08-08'&&
        (r.home===m.homeId&&r.away===m.awayId||r.home===m.awayId&&r.away===m.homeId));
      return row?{...m,homeId:row.home,awayId:row.away}:m;
    })}))};
  }
  return t;
}

// AFP's published draw gives matchdays, not individual March kickoff dates.
// Mozambique hosted the September match (beIN), so the reverse is projected
// in the March return window, rather than incorrectly filing it in November.
// https://www.jacarandafm.com/news/sport/africa-cup-of-nations-2027-qualifying-fixtures/
const afconMarch=[
'gabon morocco;lesotho niger;angola egypt;south_sudan malawi;ghana ivory_coast;somalia gambia;guinea south_africa;eritrea kenya;equatorial_guinea dr_congo;zimbabwe sierra_leone;benin burkina_faso;central_african_rep mauritania;comoros cameroon;congo namibia;uganda tunisia;botswana libya;zambia algeria;burundi togo;senegal mozambique;ethiopia sudan;cape_verde mali;liberia rwanda;madagascar nigeria;guinea_bissau tanzania',
'niger gabon;morocco lesotho;malawi angola;egypt south_sudan;gambia ghana;ivory_coast somalia;kenya guinea;south_africa eritrea;sierra_leone equatorial_guinea;dr_congo zimbabwe;mauritania benin;burkina_faso central_african_rep;namibia comoros;cameroon congo;libya uganda;tunisia botswana;togo zambia;algeria burundi;sudan mozambique;senegal ethiopia;rwanda cape_verde;mali liberia;tanzania madagascar;nigeria guinea_bissau'
].map(s=>new Set(s.split(';')));
export function afconMarchWindow(t:Tournament,m:Match){
  if(t.type!=='AFCON'||t.year!==2027||m.stage!=='QUAL')return;
  const key=m.homeId+' '+m.awayId;
  const i=afconMarch.findIndex(pairs=>pairs.has(key));
  return i<0?undefined:i===0?'2027-03-25':'2027-03-29';
}
