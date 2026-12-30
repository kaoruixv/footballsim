import {effectiveClubState} from '../../engine/club'
import {realisedScore} from '../realised'
import type {ClubView} from '../calendarView';
import type {Edition,Fixture} from '../contract';
import {view} from '../bridge';
import {coefficientView} from '../tableInsights';
export function clubProfileRecord(timeline:ClubView|undefined,id:string){
  const packs=timeline?.snapshot.packs??[];
  const state=timeline?.snapshot.simulation?.state;
  const all:Edition[]=state?.editions??(timeline?packs.filter(p=>p.clubs[id]).map(p=>view(timeline.snapshot,p)):[]);
  // One edition per competition/season. No duplicate counts from appearances
  // in cups or table representations. Only real recorded/played result rows.
  const editions=[...new Map(all.filter(e=>e.clubs[id]).map(e=>[e.competition+'/'+e.season,e])).values()];
  const latest=new Map(all.map(e=>[e.competition,e.season]));
  const title=(code:string)=>packs.find(p=>p.competition===code)?.title??code;
  const played:{edition:Edition;fixture:Fixture}[]=[],upcoming:typeof played=[];
  const rows=editions.map(e=>{
    const row={key:e.competition+'/'+e.season,name:e.season+' · '+title(e.competition),played:0,won:0,drawn:0,lost:0,gf:0,ga:0};
    for(const f of e.fixtures){
      if(!f.counts||f.historicalUnknown||(f.home!==id&&f.away!==id))continue;
      if(!realisedScore(f,state?.date)){if(latest.get(e.competition)===e.season)upcoming.push({edition:e,fixture:f});continue}
      played.push({edition:e,fixture:f});
      const [gf,ga]=f.home===id?[f.score.hg,f.score.ag]:[f.score.ag,f.score.hg];
      row.played++;row.gf+=gf;row.ga+=ga;row[gf>ga?'won':gf<ga?'lost':'drawn']++;
    }
    return row;
  }).reverse();
  played.sort((a,b)=>(b.fixture.date??'').localeCompare(a.fixture.date??'')||b.fixture.id.localeCompare(a.fixture.id));
  upcoming.sort((a,b)=>(a.fixture.date??'9999').localeCompare(b.fixture.date??'9999')||a.fixture.id.localeCompare(b.fixture.id));
  const leagues=editions.filter(e=>packs.some(p=>p.competition===e.competition&&p.tier!==null));
  const current=leagues.filter(e=>latest.get(e.competition)===e.season);
  const live=state&&effectiveClubState(state)
  const honours=(live?.editions??editions).flatMap<Edition & {period?:string}>(e=>e.periodChampions?Object.entries(e.periodChampions).filter(([,winner])=>winner===id).map(([period])=>({...e,period})):e.competition==='USA.1'?[...(e.complete&&e.champion===id?[{...e,period:'MLS Cup'}]:[]),...(e.supportersShield===id?[{...e,period:'Supporters’ Shield'}]:[])]:e.complete&&e.champion===id?[{...e,period:undefined}]:[]);
  const coefficients=timeline?coefficientView(packs,live):undefined;
  return {editions,latest,title,played,upcoming,rows,leagues,current,honours,coefficients,state,live,packs};
}
