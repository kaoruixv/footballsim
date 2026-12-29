import {realisedScore} from '../realised'
import {CompetitionLink} from './context'
import {useColumnSort} from '../../components/ColumnSort'
import {useMemo,useState} from 'react';
import {EditionRecords,type EditionRecord} from '../../components/EditionRecords';
import {LeagueHistory} from './LeagueHistory'
import {seasonLabel} from '../tableInsights';
import {preview as previewEdition} from '../bridge';
import {seasonId,type Edition,type Pack} from '../contract';
import type {State} from '../../engine/club';
export function ClubRecord({id,state,current,packs,profileRows}:{profileRows?:EditionRecord[];id:string;state?:State;current:Edition;packs:Pack[]}) {
  const leagueEditions=useMemo(()=>(state?.editions??[current,...packs.filter(p=>p.tier!==null&&p.competition!==current.competition&&p.clubs[id]).map(p=>previewEdition(p,{}))]).filter(e=>e.table?.some(r=>r.club===id)&&packs.some(p=>p.competition===e.competition&&p.tier!==null)).sort((a,b)=>b.season.localeCompare(a.season)),[state,current,packs,id]);
  const [chosen,setChosen]=useState('');
  const selected=leagueEditions.find(e=>seasonId(e.competition,e.season)===chosen)??leagueEditions[0];
  const title=(code:string)=>packs.find(p=>p.competition===code)?.title??code;
  const rows=useMemo(()=>profileRows??(state?.editions??[current]).filter(e=>e.clubs[id]).map(e=>{
    const record={key:seasonId(e.competition,e.season),name:e.season+' · '+e.competition,played:0,won:0,drawn:0,lost:0,gf:0,ga:0};
    for(const f of e.fixtures){
      if(!f.counts||!realisedScore(f,state?.date)||f.historicalUnknown||(f.home!==id&&f.away!==id))continue;
      const {hg,ag}=f.score;
      const [gf,ga]=f.home===id?[hg,ag]:[ag,hg];
      record.played++;
      record.gf+=gf;
      record.ga+=ga;
      if(gf>ga)record.won++;
      else if(gf<ga)record.lost++;
      else record.drawn++;
    }
    return record;
  }).sort((a,b)=>b.name.localeCompare(a.name)),[id,state,current,profileRows]);
  const leagueSort=useColumnSort(leagueEditions,[e=>e.season,e=>title(e.competition),e=>e.table!.findIndex(r=>r.club===id)+1,e=>e.complete?'Final':'Provisional'])

  return <section className="mt-3 rounded-lg bg-inset p-3">
    <h3 className="font-bold">League season results</h3>
    {leagueEditions.length?<div className="overflow-auto"><table className="fm-data w-full text-xs"><thead><tr>{['Season','League','Position','Status'].map((h,i)=>leagueSort.header(h,i,undefined,i===2?'ascending':undefined))}</tr></thead><tbody>{leagueSort.ordered.map(({row:e})=><tr key={seasonId(e.competition,e.season)}><td>{seasonLabel(e.season)}</td><td><CompetitionLink code={e.competition} season={e.season} label={title(e.competition)}/></td><td>{e.table!.findIndex(r=>r.club===id)+1}</td><td>{e.complete?'Final':'Provisional'}</td></tr>)}</tbody></table></div>:<p className="text-xs text-muted">No recorded league seasons.</p>}
    <h3 className="mt-4 font-bold">Position history</h3>
    {selected&&<select className="fm-control mt-2 max-w-full" aria-label="Position history season" value={seasonId(selected.competition,selected.season)} onChange={e=>setChosen(e.target.value)}>{leagueEditions.map(e=><option key={seasonId(e.competition,e.season)} value={seasonId(e.competition,e.season)}>{seasonLabel(e.season)} · {title(e.competition)}</option>)}</select>}
    {selected&&<LeagueHistory key={seasonId(selected.competition,selected.season)} edition={selected} id={id} packs={packs} state={state}/>}
    <h3 className="mt-4 font-bold">Competition record</h3>
    <p className="text-xs text-muted">Recorded and simulated results across loaded competitions. Level scores count as draws, including shootouts.</p>
    <EditionRecords rows={rows} renderName={r=>{const [code,season]=r.key.split('/');return <CompetitionLink code={code} season={season} label={r.name}/>}}/>
  </section>;
}
