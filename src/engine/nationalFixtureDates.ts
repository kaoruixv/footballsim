import type {CompetitionType,Match,Tournament} from '../types';
import {ecuador59} from './editionCalendar';
import {day} from './dateMath';
import {finalsYear} from './editionRules';
import {afconMarchWindow,publishedFixtureDate} from '../data/historical/combinedFixtureRecords';

const finalsStart:Partial<Record<CompetitionType,string>>={
  WORLD_CUP:'06-11',EUROS:'06-14',COPA_AMERICA:'06-20',GOLD_CUP:'06-14',
  AFCON:'01-13',ASIAN_CUP:'01-12',OLYMPICS:'07-24',NATIONS_LEAGUE:'06-04',
  EAFF_CUP:'07-08',AFF_CUP:'12-08',ARAB_CUP:'12-01',GULF_CUP:'12-21',
  OFC_CUP:'06-15',
};
const rounds:Partial<Record<Match['stage'],number>>={R128:12,R64:15,R32:18,R16:22,QF:26,SF:30,THIRD:33,FINAL:34};
const qualificationWindows=['03-23','03-27','06-08','06-12','09-22','09-26','10-03','10-06','11-12','11-16'];
const autumn=['09-24','09-27','10-01','10-04','11-12','11-15'];
const afconQualifiers=['2026-09-24','2026-09-28','2026-11-12','2026-11-16','2027-03-25','2027-03-29'];
// Dated edition windows. Pairings and dates within the windows can diverge.
const publishedFinals:Record<string,{opening:string; stages:Partial<Record<Match['stage'],number>>}>={
  // FIFA World Cup 26: 11 June to 19 July 2026.
  'WORLD_CUP/2026':{opening:'2026-06-11',stages:{R32:17,R16:23,QF:28,SF:33,THIRD:37,FINAL:38}},
  // CAF PAMOJA 2027 qualifiers and finals: 19 June to 17 July 2027.
  'AFCON/2027':{opening:'2027-06-19',stages:{R16:14,QF:19,SF:24,THIRD:27,FINAL:28}},
  // AFC rescheduled the 2027 edition to 23 December 2027 to 21 January 2028.
  'ASIAN_CUP/2027':{opening:'2027-12-23',stages:{R16:14,QF:19,SF:24,FINAL:29}},
  // UEFA 2026/27 Nations League finals window: 9 to 13 June 2027.
  'NATIONS_LEAGUE/2027':{opening:'2027-06-09',stages:{SF:0,THIRD:4,FINAL:4}},
};

export function nationalFixtureDate(t:Tournament,m:Match) {
  if(m.played&&m.fixtureDate)return m.fixtureDate;
  if(t.projectedPath&&![...t.groups,...t.firstStageGroups??[],...(t.qualificationZones??[]).flatMap(z=>[...z.groups,...(z.completedRounds??[]).flatMap(r=>r.groups)])].some(g=>g.matches.some(x=>x.id===m.id))&&
    ![...t.playoffMatches??[],...t.knockoutMatches].some(x=>x.id===m.id))return nationalFixtureDate(t.projectedPath,m);
  const official=publishedFixtureDate(t,m);
  if(official)return official;
  const marchWindow=afconMarchWindow(t,m);
  if(marchWindow)return marchWindow;
  if(m.fixtureDate)return m.fixtureDate;
  const matchday=Math.max(0,(m.matchday??1)-1);
  if(m.stage==='QUAL'){
    if(t.type==='AFCON'&&t.year===2027) return afconQualifiers[Math.min(matchday,afconQualifiers.length-1)];
    const year=m.matchYear??t.year-1;
    const window=qualificationWindows[Math.min(matchday,qualificationWindows.length-1)];
    return day(year+'-'+window,3*Math.max(0,matchday-qualificationWindows.length+1));
  }
  if(t.cnlGoldCup){
    return day(t.year+'-06-17',m.stage==='GROUP'?4*matchday:m.stage==='QF'?17:m.stage==='SF'?20:24);
  }
  if(t.type==='CONCACAF_NATIONS_LEAGUE'){
    if(m.stage==='GROUP'&&m.fixtureDate)return m.fixtureDate;
    if(m.stage==='GROUP') return (t.year-1)+'-'+(m.matchday!<=4?['09-23','09-27','10-01','10-05'][matchday]:['11-11','11-15'][matchday-4]);
    if(m.stage==='QF') return (t.year-1)+'-'+(m.leg===2?'11-16':'11-12');
    return t.year+'-03-'+(m.stage==='SF'?'25':'28');
  }
  if(m.stage==='GROUP'&&t.type==='NATIONS_LEAGUE'){
    return (m.matchYear??t.year-1)+'-'+autumn[Math.min(matchday,autumn.length-1)];
  }
  const year=m.matchYear??finalsYear(t.type,t.year);
  if(m.stage==='PLAYOFF'&&t.status==='QUALIFYING') return day(year+'-03-24',matchday*5);
  if(t.type==='NATIONS_LEAGUE'&&(m.stage==='QF'||m.stage==='PLAYOFF')) return day(year+'-03-25',matchday*4);
  const published=publishedFinals[t.type+'/'+t.year];
  // Two separate windows in the edition catalogue. Only the month is known
  // here, so use projected matchdays unless a dated fixture took precedence.
  if(t.type==='COPA_AMERICA'&&t.year===1959&&m.stage==='GROUP')
    return day(t.editionId===ecuador59?'1959-12-01':'1959-03-01',4*matchday);
  const start=published?.opening??year+'-'+(finalsStart[t.type]??'06-15');
  const offset=m.stage==='GROUP'?4*matchday+(t.firstStageGroups?.length&&!t.firstStageGroups.some(g=>g.matches.some(x=>x.id===m.id))?12:0):
    m.stage==='PLAYOFF'?13:published?.stages[m.stage]??rounds[m.stage]??0;
  return day(start,offset+(m.leg===2?4:0));
}


// A campaign opened after its nominal start has no simulated past. Show and
// reserve its outstanding matches at the same floor as the daily runner.
export function calendarFixtureDate(t:Tournament,m:Match,cursor?:string){
  const date=nationalFixtureDate(t,m);
  return cursor&&!m.played&&date<cursor?cursor:date;
}
