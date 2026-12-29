import {useEffect,useMemo,useState} from 'react'
import {modernAssociation} from '../../data/nations'
import {NationFlag} from '../../components/NationFlag'
import {CompetitionLogo} from '../../components/CompetitionLogo'
import {view} from '../bridge'
import type {Catalogue} from '../contract'
import {seasonLabel} from '../tableInsights'
import {AssociationLink,ClubLink,CompetitionLink,type EntityTarget,type ProfileScope} from './context'
import {LinkedCompetitionEdition} from '../Competition'

export function EntityDetails({target,scope}:{target:Exclude<EntityTarget,{kind:'club'}>;scope:ProfileScope}){
  if(target.kind==='competition')return <CompetitionDetails target={target} scope={scope}/>
  if(target.kind==='association')return <AssociationDetails code={target.code} scope={scope}/>
  if(target.kind==='player'){
    const roster=scope.timeline?.snapshot.simulation?.state.options.realRosters?.[target.club.id]
    const player=roster?.find(p=>p.id===target.id)
    const title=scope.timeline?.snapshot.packs.find(p=>p.competition===target.competition)?.title??target.competition
    return <div className="grid gap-3 pt-3 text-sm">
      <ClubLink club={target.club}/>
      {player&&<p>Opening squad reference · {player.position}{player.birthDate?' · Born '+player.birthDate:''}</p>}
      <h3 className="font-bold"><CompetitionLink code={target.competition} season={target.season} label={title}/> · {seasonLabel(target.season)}</h3>
      <p className="text-xs text-muted">Recorded individual match reports for this club and edition only.</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Object.entries({Appearances:target.stats.apps,Minutes:target.stats.minutes,Goals:target.stats.goals,Assists:target.stats.assists,'Yellow cards':target.stats.yellow,'Red cards':target.stats.red}).map(([label,value])=><div className="rounded border border-line p-2" key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-bold">{value}</dd></div>)}</dl>
    </div>
  }
  const g=target.ground
  return <div className="grid gap-2 pt-3 text-sm">
    <p>{[g.city??g.listedLocation,g.country].filter(Boolean).join(', ')||'Location unknown'}</p>
    <p>Capacity: {g.capacity?.toLocaleString()??'Unknown'}</p>
    {g.coordinates&&<p>Approx. coordinates: {g.coordinates.join(', ')}</p>}
    {g.referenceLocator&&<p className="text-xs text-muted">Listed reference{g.referenceEdition&&' · '+g.referenceEdition}{g.referenceDate&&' · recorded '+g.referenceDate}; venue use and capacity are not verified for the selected date.</p>}
    <a className="text-accent-ink underline" href={g.source} target="_blank" rel="noreferrer">Venue source ↗</a>
    {g.capacitySource&&<a className="text-accent-ink underline" href={g.capacitySource} target="_blank" rel="noreferrer">Capacity source ↗</a>}
  </div>
}
// Fetch the version-matched catalogue only when exploring beyond loaded packs.
function useCatalogue(scope:ProfileScope,needed:boolean){
  const start=scope.timeline?.start??scope.start,version=scope.timeline?.database;
  const [loaded,setLoaded]=useState<{start:string;version?:string;data:Catalogue}>();
  useEffect(()=>{
    if(!needed||scope.catalogue||!scope.db||!start)return;
    let live=true;
    scope.db.index(start,version).then(data=>{if(live)setLoaded({start,version,data})},()=>{});
    return ()=>{live=false};
  },[needed,scope.catalogue,scope.db,start,version]);
  return scope.catalogue??(loaded?.start===start&&loaded?.version===version?loaded?.data:undefined);
}
function CompetitionDetails({target,scope}:{target:Extract<EntityTarget,{kind:'competition'}>;scope:ProfileScope}){
  const {timeline}=scope
  const pack=timeline?.snapshot.packs.find(p=>p.competition===target.code)
  const catalogue=useCatalogue(scope,!pack)
  const entry=catalogue?.competitions.find(e=>e.competition===target.code)
  const editions=useMemo(()=>timeline?.snapshot.simulation?.state.editions.filter(e=>e.competition===target.code)??(pack&&timeline?[view(timeline.snapshot,pack)]:[]),[timeline,pack,target.code])
  const [selected,setSelected]=useState(target.season)
  const edition=editions.find(e=>e.season===(selected??editions.at(-1)?.season))
  const code=target.code.split('.')[0]
  const association=modernAssociation(code)
  return <div className="grid min-w-0 gap-3 pt-3">
    <div className="flex items-center gap-2"><CompetitionLogo code={target.code} size={32}/><span className="text-muted text-xs">{target.code}</span>{association&&<AssociationLink code={code} label={association.name}/>}</div>
    {editions.length>0&&<label className="flex flex-wrap items-center gap-2">Edition <select className="fm-control" aria-label="Linked competition season" value={selected??editions.at(-1)?.season} onChange={e=>setSelected(e.target.value)}>
      {selected&&!editions.some(e=>e.season===selected)&&<option value={selected}>{seasonLabel(selected)} (unavailable)</option>}
      {editions.slice().reverse().map(e=><option key={e.season} value={e.season}>{seasonLabel(e.season)}</option>)}
    </select></label>}
    {edition&&pack&&timeline?<LinkedCompetitionEdition key={edition.season} edition={edition} pack={pack} timeline={timeline} act={scope.act} busy={scope.busy}/>:entry&&(!selected||selected===entry.season)?<>
      <p className="text-xs text-muted">{seasonLabel(entry.season)} · Snapshot membership; no timeline results loaded.</p>
      <ul className="grid gap-2">{entry.members?.map(c=><li key={c.id}><ClubLink club={c}/></li>)}</ul>
    </>:<p className="text-muted">This competition edition is not loaded in the current timeline.</p>}
  </div>
}
function AssociationDetails({code,scope}:{code:string;scope:ProfileScope}){
  const nation=modernAssociation(code)
  const catalogue=useCatalogue(scope,true)
  const loaded=scope.timeline?.snapshot.packs??[]
  const entries=[...new Map([...(catalogue?.competitions??[]),...loaded].map(e=>[e.competition,e])).values()]
  const domestic=entries.filter(e=>e.competition.startsWith(code+'.'))
  const confederation=!nation&&['UEFA','AFC','CAF','CCAF','CONM','OFC','FIFA'].includes(code)
  return <div className="grid gap-3 pt-3">
    <div className="flex items-center gap-2">{nation&&<NationFlag nation={nation} size="sm" year={Number((scope.timeline?.date??scope.start??'2026').slice(0,4))}/>}<p className="text-sm">{nation?.name??catalogue?.associations[code]??code}{nation&&<> · <AssociationLink code={({CONCACAF:'CCAF',CONMEBOL:'CONM'} as Record<string,string>)[nation.confederation]??nation.confederation} label={nation.confederation}/></>}</p></div>
    <h3 className="font-bold">{confederation?'Continental competitions':'Domestic competitions'}</h3>
    {domestic.length?<ul className="grid gap-2">{domestic.map(e=><li key={e.competition} className="flex items-center gap-2"><CompetitionLogo code={e.competition} size={24}/><CompetitionLink code={e.competition} label={e.title}/></li>)}</ul>:<p className="text-muted text-sm">No competitions available for this association.</p>}
  </div>
}
