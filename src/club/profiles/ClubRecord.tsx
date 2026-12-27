import {useColumnSort} from '../../components/ColumnSort'
import {useMemo,useState} from 'react';
import {EditionRecords,type EditionRecord} from '../../components/EditionRecords';
import {positionSnapshots,seasonLabel} from '../tableInsights';
import {preview as previewEdition} from '../bridge';
import {seasonId,type Edition,type Pack} from '../contract';
import type {State} from '../../engine/club';
export function ClubRecord({id,state,current,packs,profileRows}:{profileRows?:EditionRecord[];id:string;state?:State;current:Edition;packs:Pack[]}) {
  const leagueEditions=useMemo(()=>(state?.editions??[current,...packs.filter(p=>p.tier!==null&&p.competition!==current.competition&&p.clubs[id]).map(p=>previewEdition(p,{}))]).filter(e=>e.table?.some(r=>r.club===id)&&packs.some(p=>p.competition===e.competition&&p.tier!==null)).sort((a,b)=>b.season.localeCompare(a.season)),[state,current,packs,id]);
  const [chosen,setChosen]=useState('');
  const selected=leagueEditions.find(e=>seasonId(e.competition,e.season)===chosen)??leagueEditions[0];
  const snapshots=useMemo(()=>selected?positionSnapshots(selected,packs.find(p=>p.competition===selected.competition),state):[],[selected,packs,state]);
  const positions=snapshots.flatMap(s=>s.positions[id]===undefined?[]:[{date:s.date,rank:s.positions[id]}]);
  const title=(code:string)=>packs.find(p=>p.competition===code)?.title??code;
  const rows=useMemo(()=>profileRows??(state?.editions??[current]).filter(e=>e.clubs[id]).map(e=>{
    const record={key:seasonId(e.competition,e.season),name:e.season+' · '+e.competition,played:0,won:0,drawn:0,lost:0,gf:0,ga:0};
    for(const f of e.fixtures){
      if(!f.counts||!f.score||f.historicalUnknown||(f.home!==id&&f.away!==id))continue;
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
  const positionSort=useColumnSort(positions,[p=>p.date,p=>p.rank])
  return <section className="mt-3 rounded-lg bg-inset p-3">
    <h3 className="font-bold">League season results</h3>
    {leagueEditions.length?<div className="overflow-auto"><table className="fm-data w-full text-xs"><thead><tr>{['Season','League','Position','Status'].map((h,i)=>leagueSort.header(h,i,undefined,i===2?'ascending':undefined))}</tr></thead><tbody>{leagueSort.ordered.map(({row:e})=><tr key={seasonId(e.competition,e.season)}><td>{seasonLabel(e.season)}</td><td>{title(e.competition)}</td><td>{e.table!.findIndex(r=>r.club===id)+1}</td><td>{e.complete?'Final':'Provisional'}</td></tr>)}</tbody></table></div>:<p className="text-xs text-muted">No recorded league seasons.</p>}
    <h3 className="mt-4 font-bold">Position history</h3>
    {selected&&<select className="fm-control mt-2 max-w-full" aria-label="Position history season" value={seasonId(selected.competition,selected.season)} onChange={e=>setChosen(e.target.value)}>{leagueEditions.map(e=><option key={seasonId(e.competition,e.season)} value={seasonId(e.competition,e.season)}>{seasonLabel(e.season)} · {title(e.competition)}</option>)}</select>}
    {positions.length>0?<><svg role="img" aria-label="League position by recorded match date" className="mt-2 w-full" viewBox="0 0 320 150"><path d="M28 12 V128 H308" stroke="currentColor" opacity=".35" fill="none"/>{[1,Math.ceil(selected!.table!.length/2),selected!.table!.length].map(n=><g key={n}><text x="4" y={14+(n-1)*112/Math.max(1,selected!.table!.length-1)} fill="currentColor" fontSize="9">{n}</text></g>)}<polyline fill="none" stroke="var(--color-accent)" strokeWidth="2.5" points={positions.map((p,i)=>[28+i*280/Math.max(1,positions.length-1),12+(p.rank-1)*112/Math.max(1,selected!.table!.length-1)].join(',')).join(' ')}/>{positions.map((p,i)=><circle key={p.date} cx={28+i*280/Math.max(1,positions.length-1)} cy={12+(p.rank-1)*112/Math.max(1,selected!.table!.length-1)} r="2.5" fill="var(--color-accent)"><title>{p.date}: {p.rank}</title></circle>)}<text x="28" y="144" fontSize="9" fill="currentColor">{positions[0].date}</text><text x="308" y="144" fontSize="9" textAnchor="end" fill="currentColor">{positions.at(-1)!.date}</text></svg><details className="text-xs"><summary>Recorded positions by date</summary><div className="max-h-52 overflow-auto"><table className="fm-data w-full"><thead><tr>{positionSort.header('Date',0)}{positionSort.header('Position',1,undefined,'ascending')}</tr></thead><tbody>{positionSort.ordered.map(({row:p})=><tr key={p.date}><td>{p.date}</td><td>{p.rank}</td></tr>)}</tbody></table></div></details><p className="mt-2 text-xs text-muted">Reconstructed from recorded results in fixture-date order. Split groups use their carry rules; special period or knockout formats show available regular-phase positions and the authoritative current position.</p></>:<p className="text-xs text-muted">No dated league results available.</p>}
    <h3 className="mt-4 font-bold">Competition record</h3>
    <p className="text-xs text-muted">Recorded and simulated results across loaded competitions. Level scores count as draws, including shootouts.</p>
    <EditionRecords rows={rows}/>
  </section>;
}
