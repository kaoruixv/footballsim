import {projectedOpeningCode161} from '../engine/club/americas161Codes'
import {resultCount,privateCoverage} from '../engine/club/leagueResults'
import {isFeederOnly} from '../engine/club/domesticExpansion'
import {LeaguePresets} from './LeaguePresets'
import {useEffect, useMemo, useState} from 'react';
import {Plus, X, Check, Globe2, Search, SlidersHorizontal, ArrowRight, ChevronDown, Layers} from 'lucide-react';
import {catalogueForDate, firstStartDate, lastStartDate, starts, type Catalogue, type Entry, type Level, type Settings, type Start} from './contract';
import {generatedEntries, validDate, type ClubDatabase} from './database';
import {hasFormat, opensLater, earlyLeagueAvailable, uefaBundle, resolveSelection} from './bridge';
import {ClubLink,ClubProfileProvider} from './profiles/context';
import {CompetitionLogo} from '../components/CompetitionLogo';
import competitionArtwork from '../data/competitionLogos.json';
import {bundledCrest} from './Crest';
import {NationFlag} from '../components/NationFlag';
import {modernAssociation,modernAssociationLabel} from '../data/nations';
import type {Confederation} from '../types';
import './selection.css';
import {playableClubSave,type Summary} from './saves';

export const label = (start:Start)=>start===starts[0]?'1 January 2026':'1 July 2026';
export const coverage = (e:Entry)=>({
  generated:'Generated draw', retrospective_membership_only:'Membership only', provisional_results:'Provisional results',
  qualifying_draw:'Qualifying draw', published_draw:'Cup draw', league_phase:'League phase',
})[e.status];
export function DetailLevel({entry,value,change,pool}:{pool?:boolean;entry:Entry;value:Level;change:(level:Level)=>void}) {
  if(isFeederOnly(entry.competition))return <span>Database only</span>;
  return <select className="fm-control" aria-label={entry.title+' simulation level'} value={value}
    onChange={e=>change(e.target.value as Level)}>
    {pool&&<option value="database-only">Database only</option>}<option value="background">Lightweight</option><option value="detailed">Detailed</option>
  </select>;
}

function isEuropean(code:string) {
  return uefaBundle.some(member=>member===code);
}

const regions:Record<Confederation | 'FIFA',string>={
  UEFA:'UEFA', AFC:'AFC', CAF:'CAF', CONCACAF:'CCAF', CONMEBOL:'CONM', OFC:'OFC', FIFA:'FIFA',
};
const regionCodes=new Map(Object.entries(regions).map(([name,code])=>[code,name]));
function regionFor(code:string) {
  return modernAssociation(code)?.confederation??regionCodes.get(code);
}
const levelNames:Record<Level,string>={background:'Lightweight',detailed:'Detailed','database-only':'Database only'};
const major=new Set(['ENG.1','ESP.1','GER.1','ITA.1','FRA.1']);
const aliases:Record<string,string>={'UEFA.cl':'UEFA Champions League UCL','UEFA.el':'UEFA Europa League UEL','UEFA.co':'UEFA Conference League UECL'};
function normalize(text:string) {
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}

function Crests({entry,match}:{entry:Entry;match?:string}) {
  const members=entry.members??[];
  const featuredClub=members.find(c=>c.id===match);
  const sample=members.filter(c=>(c.crest||bundledCrest(c))&&c!==featuredClub).slice(0,featuredClub?2:3);
  if(featuredClub)sample.unshift(featuredClub);
  if(!sample.length)return null;
  return <span className="crest-stack">
    {sample.map(c=><ClubLink key={c.id} club={c} size={24} iconOnly/>)}
  </span>;
}

// The state cups share a picker group, not an edition or selection ID.
const stateCupGroup='GER.StateCups';
function pickerGroupKey(entry:Entry) {
  if(entry.competition.startsWith(stateCupGroup+'.'))return stateCupGroup;
  const prefix=entry.competition.split('.')[0]+'.'+entry.tier;
  return entry.tier&&entry.competition.startsWith(prefix+'.')?prefix:entry.competition;
}
const groupTitles:Record<string,string>={
  [stateCupGroup]:'Landespokale',
  'CZE.3':'3. liga (ČFL / MSFL)',
  'CZE.4':'4. liga (Divize)',
};

// Regional leagues and state cups keep independent competition IDs.
export function parallelDivisions<T extends Entry>(items:T[]) {
  const groups=new Map<string,T[]>();
  for(const entry of items){
    const key=pickerGroupKey(entry);
    const group=groups.get(key)??[];
    group.push(entry);
    groups.set(key,group);
  }
  return [...groups.values()];
}

// Only show genuinely shared artwork as the group mark. Where regional
// organisers have different marks, show a labelled sample of division artwork.
export function DivisionArtwork({items}:{items:Entry[]}) {
  const files:Readonly<Record<string,string>>=competitionArtwork;
  const mapped=items.filter(e=>Object.hasOwn(files,e.competition));
  const unique=[...new Map(mapped.map(e=>[files[e.competition],e.competition])).values()];
  const shared=mapped.length===items.length&&unique.length===1;
  const title=shared?'Shared division artwork':unique.length?'Division artwork (sample)':'Group artwork unavailable';
  return <span aria-hidden="true" title={title} className={'division-artwork '+(unique.length>1?'division-artwork-grid':'')}>
    {!unique.length?<Layers size={24}/>:unique.slice(0,4).map(code=><CompetitionLogo key={code} code={code} size={unique.length>1?18:34}/>)}
  </span>;
}

export function divisionTitle(items:Entry[]) {
  const named=groupTitles[pickerGroupKey(items[0])];
  if(named)return named;
  const names=items.map(e=>e.title.split(/ · | [–—] | - (?:Group|Gr\.) /)[0].split(' '));
  const common=[];
  for(const [i,word] of names[0].entries()){
    if(!names.every(name=>name[i]===word))break;
    common.push(word);
  }
  return common.join(' ').replace(/ -$/,'')||'Tier '+items[0].tier;
}

export function Selection({db,saves,open,backup,launch,busy,combined=false}:{db:ClubDatabase;saves:Summary[];
  open:(id:string)=>void; backup:(id:string)=>void; launch:(name:string,start:Start,settings:Settings,date:string,russiaAccess?:'from-2027-v1',experimental?:boolean,enableCnl?:boolean)=>void; busy:boolean; combined?:boolean}) {
  const [date,setDate]=useState<string>(combined?starts[1]:starts[0]);
  const anchor=catalogueForDate(date);
  const dateValid=validDate(date)&&date>=firstStartDate&&date<=lastStartDate;
  const early=dateValid&&date<starts[0]
  const [name,setName]=useState('');
  const [enableCnl,setEnableCnl]=useState(false);
  const [russiaAccess,setRussiaAccess]=useState(false);
  const [experimental,setExperimental]=useState(false);
  const [data,setData]=useState<Catalogue>();
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [query,setQuery]=useState('');
  const [host,setHost]=useState('');
  const [region,setRegion]=useState('');
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [expanded,setExpanded]=useState<Record<string,boolean>>({});
  const [filter,setFilter]=useState('all');
  const [selections,setSelections]=useState<Partial<Record<Start|typeof firstStartDate,Settings>>>({});
  const selectionKey=early?firstStartDate:anchor
  const storedSettings=useMemo(()=>selections[selectionKey]??{},[selections,selectionKey]);
  function setSettings(next:Settings) {
    if(uefaBundle.some(code=>next[code])){
      for(const code of uefaBundle)next[code]??='background';
    }
    setSelections(previous=>({...previous,[selectionKey]:next}));
  }
  useEffect(()=>{
    let live=true;
    setError('');
    setData(undefined);
    db.index(anchor).then(index=>{if(live)setData(index)},e=>{if(live)setError(e.message)});
    return ()=>{live=false};
  },[anchor,retry,db]);

  const entries=useMemo(()=>{
    if(data?.start!==anchor) return [];
    const catalogue:Catalogue["competitions"]=[...data.competitions,...generatedEntries(anchor,true)];
    const available=early?catalogue.filter(entry=>entry.season==='2025-26'&&(entry.results>0&&(entry.tier!==null||isEuropean(entry.competition))||entry.tier!==null&&earlyLeagueAvailable(entry.competition,entry.season,entry.teams,date))):catalogue
    return available.map(entry=>({
      ...entry,
      playable:hasFormat(entry.competition,anchor),
      projectedOpening:anchor==='2026-07-01'&&!entry.results&&projectedOpeningCode161.has(entry.competition)&&!isFeederOnly(entry.competition),
      partial:!entry.ties&&opensLater(anchor,entry.season,entry.results,entry.competition),
    }));
  },[data,anchor,early,date]);
  // Changing a 2025 date may make a membership-only league ineligible.
  // Do not silently launch a hidden selection.
  const settings=useMemo(()=>early?Object.fromEntries(Object.entries(storedSettings).filter(([code])=>entries.some(e=>e.competition===code))):storedSettings,[early,storedSettings,entries]);
  // Some cup-only associations have no league in this anchor's index.
  const associations=useMemo(()=>{
    const labels:Record<string,string>={...data?.associations, UEFA:'UEFA', FIFA:'FIFA global competitions',AFC:'AFC',CAF:'CAF',CCAF:'Concacaf',CONM:'CONMEBOL',OFC:'OFC'}
    for(const code of Object.keys(labels))labels[code]=modernAssociationLabel(code,labels[code])
    for(const entry of entries){
      const code=entry.competition.split('.')[0]
      labels[code]??=modernAssociationLabel(code)
    }
    return labels
  },[data,entries]);
  const selected=useMemo(()=>entries.filter(e=>settings[e.competition]),[entries,settings]);
  // Keep the open list available for picking a replacement after removing
  // its last selected competition.
  function keepOpen(competition:string) {
    const code=competition.split('.')[0];
    setExpanded(previous=>({...previous,[code]:true}));
  }
  function select(code:string, level?:Level) {
    if(!level)keepOpen(code);
    const next={...settings};
    if (level) next[code]=isFeederOnly(code)?'database-only':level;
    else if(isEuropean(code)){
      for(const member of uefaBundle)delete next[member];
    }
    else delete next[code];
    setSettings(next);
  }
  const resolved=useMemo(()=>resolveSelection(settings,anchor),[settings,anchor]);
  // Preserve R3’s initial pack list. The start command loads the remaining resolved competitions.
  const preview=useMemo(()=>{
    const result={...settings}
    for(const code of Object.keys(settings)){
      const [host,tier]=code.split('.')
      for(const other of Object.keys(resolved))if(other.startsWith(host+'.')&&Number(other.split('.')[1])<Number(tier))
        result[other]??=resolved[other]
      result[code]=resolved[code]
    }
    return result
  },[settings,resolved])
  const linked=Object.keys(resolved).filter(code=>!preview[code]);
  const background=linked.filter(code=>resolved[code]==='background');
  const pools=linked.filter(code=>resolved[code]==='database-only');
  const included=Object.keys(preview).filter(code=>!settings[code])
  const poolChoices=useMemo(()=>{
    const choices=new Set<string>()
    for(const e of selected)if(e.playable&&(e.tier??0)>1){
      const code=e.competition
      const host=code.split('.')[0]
      const local=Object.fromEntries(Object.entries(settings).filter(([c])=>c.startsWith(host+'.')))
      if(resolveSelection({...local,[code]:'database-only'},anchor)[code]==='database-only')choices.add(code)
    }
    return choices
  },[selected,settings,anchor])
  const defaultName=combined?'Club + National · '+date:'Clubs · '+(date===anchor?label(anchor):date);
  function inGroup(prefix:string,code:string,tier:number|null) {
    if(prefix==='playable')return true;
    if(prefix==='pyramids')return tier!==null&&tier>0&&major.has(code.split('.')[0]+'.1');
    if(prefix==='first')return tier===1;
    return prefix==='major'?major.has(code):code.startsWith(prefix+'.');
  }
  const regionalEntries=useMemo(()=>region?entries.filter(e=>regionFor(e.competition.split('.')[0])===region):entries,[entries,region]);
  function addGroup(prefix:string) {
    const next={...settings};
    for (const {competition:code,playable,tier} of regionalEntries) {
      if (inGroup(prefix,code,tier) && playable) next[code]??=isFeederOnly(code)?'database-only':major.has(code)?'detailed':'background';
    }
    setSettings(next);
  }
  const search=normalize(query);
  const filtered=!!(search||host||filter!=='all');
  const visible=useMemo(()=>{
    const found=[];
    for(const e of regionalEntries){
      const code=e.competition.split('.')[0];
      if(host&&host!==code)continue;
      if(filter==='automatic'&&(!resolved[e.competition]||settings[e.competition]))continue;
      if(filter==='selected'&&!settings[e.competition])continue;
      if(filter==='playable'&&!e.playable || filter==='scores'&&!e.results ||
        filter==='cups'&&e.tier!==null || filter==='first'&&e.tier!==1)continue;
      const club=search?e.members?.find(c=>normalize(c.name).includes(search)):undefined;
      const labels=[code,associations[code],e.title,e.competition,aliases[e.competition],groupTitles[pickerGroupKey(e)]];
      if(isEuropean(e.competition))labels.push('qualifying qualifiers');
      if(search&&!club&&!normalize(labels.join(' ')).includes(search))continue;
      found.push({...e,club});
    }
    // A hit on any tournament exposes the complete qualifying bundle.
    if(found.some(e=>isEuropean(e.competition))){
      const matches=found.filter(e=>!isEuropean(e.competition));
      for(const code of uefaBundle){
        const match=found.find(e=>e.competition===code);
        const entry=entries.find(e=>e.competition===code);
        if(entry)matches.push(match??{...entry,club:undefined});
      }
      return matches;
    }
    return found;
  },[regionalEntries,entries,host,filter,search,associations,resolved,settings]);
  const sections=useMemo(()=>{
    const rows=new Map<string,typeof visible>();
    for(const entry of visible){
      const code=entry.competition.split('.')[0];
      const group=rows.get(code)??[];
      group.push(entry);
      rows.set(code,group);
    }
    const sorted=[...rows].sort(([a],[b])=>associations[a].localeCompare(associations[b]));
    return Object.entries(regions).flatMap(([name,cupCode])=>{
      const members=sorted.filter(([code])=>regionFor(code)===name)
        .sort(([a],[b])=>Number(b===cupCode)-Number(a===cupCode));
      if(!members.length)return [];
      const countries=members.map(([code,items])=>{
        // A cup follows tier one and precedes every feeder group.
        if(code!=='UEFA')items.sort((a,b)=>(a.tier??1.5)-(b.tier??1.5)||
          a.competition.localeCompare(b.competition,undefined,{numeric:true}));
        return {code,items,nation:modernAssociation(code),count:items.filter(e=>settings[e.competition]).length};
      });
      return [{name,countries}];
    });
  },[visible,associations,settings]);
  const additions=visible.filter(e=>e.playable&&!settings[e.competition]);
  const needsSimulation=combined||date!==anchor
  const hasPlayable=selected.some(e=>e.playable)
  const canStart=dateValid&&selected.length>0&&(!needsSimulation||hasPlayable);
  const groups=[['major','Big five leagues'],['first','All top flights'],['UEFA','UEFA bundle'],['pyramids','Big five pyramids'],['playable','All playable']];
  groups.push(['FIFA','Global club cups']);
  if(host&&!groups.some(([code])=>code===host))groups.push([host,associations[host]]);
  const quickGroups=groups.filter(([key])=>host?key===host:
    regionalEntries.some(e=>inGroup(key,e.competition,e.tier)));
  const reset=()=>{setRegion('');setQuery('');setHost('');setFilter('all')};
  useEffect(()=>setExpanded({}),[search,host,filter,region,anchor]);
  function pick(items:typeof visible) {
    const id=items[0].competition;
    const bundle=isEuropean(id);
    const active=!!settings[id];
    const title=bundle?'UEFA bundle · UCL, UEL and UECL including qualifying rounds':id+' '+items[0].title;
    const details=items.map(entry=>{
      const code=entry.competition;
      const status=isFeederOnly(code)?'Feeder only':!entry.playable?'Records only':entry.projectedOpening?'Projected opening standings':entry.partial?(entry.tier?'Projected fixtures':'Starts next season'):'';
      const automatic=!active&&resolved[code];
      const state=active?'Selected · '+levelNames[resolved[code]]:
        automatic?(preview[code]?'Automatic':'At simulation start')+' · '+levelNames[automatic]:'';
      return {entry,code,status,state};
    });
    const description=details.flatMap(({entry,status,state})=>[entry.club?.name,status,state]).filter(Boolean);
    return <div className="competition-profile-row" key={id}>
      <button type="button" aria-pressed={active}
        aria-label={[(active?'Remove ':'Add ')+title,associations[id.split('.')[0]],...description].join(' · ')}
        className="competition-pick" onClick={()=>select(id,active?undefined:major.has(id)?'detailed':'background')}>
        <span className="competition-lines">
          {details.map(({entry,code,status,state})=><span className="competition-line" data-competition={code} key={code}
            title={isEuropean(entry.competition)&&anchor===starts[0]?'Qualifying rounds, league phase and knockouts':early?(entry.results?entry.results+' dated fixtures':'Projected fixtures; January membership only'):entry.status==='generated'?coverage(entry):entry.results+' results · '+coverage(entry)}>
            <CompetitionLogo code={code} size={42}/>
            <span className="competition-label">
              <strong>{entry.title}</strong>
              <span>{entry.season} · {isEuropean(entry.competition)&&anchor===starts[0]?'Qualifying through final':entry.status==='generated'?coverage(entry):entry.teams+' clubs · '+coverage(entry)}</span>
              {entry.club&&<span className="text-accent-ink">{entry.club.name}</span>}
              {status&&<span className="text-amber-ink">{status}</span>}
              {state&&<b className={active?'text-accent-ink':''}>{state}</b>}
            </span>
          </span>)}
        </span>
        <span className="pick-icon">{active?<Check size={17}/>:<Plus size={17}/>}</span>
      </button>
      <div className="competition-samples">
        {items.map(entry=><Crests key={entry.competition} entry={entry} match={entry.club?.id}/>)}
      </div>
    </div>;
  }
  function divisionRow(items:typeof visible) {
    if(items.length===1)return pick(items);
    const title=divisionTitle(items);
    const noun=pickerGroupKey(items[0])===stateCupGroup?'cups':'divisions';
    const count=items.filter(e=>settings[e.competition]).length;
    const complete=count===items.length;
    function toggleGroup(){
      if(complete)keepOpen(items[0].competition);
      const next={...settings};
      for(const {competition} of items){
        if(complete)delete next[competition];
        else next[competition]??=isFeederOnly(competition)?'database-only':'background';
      }
      setSettings(next);
    }
    return <div className="division-bundle" key={items[0].competition} role="group" aria-label={title}>
      <details open={!!search}>
        <summary>
          <ChevronDown size={16}/>
          <DivisionArtwork items={items}/>
          <span className="division-bundle-label"><strong>{title}</strong>
            <small>{items.length} {noun}{count?' · '+count+' selected':''}</small>
          </span>
        </summary>
        {items.map(entry=>pick([entry]))}
      </details>
      <button type="button" className="fm-btn" onClick={toggleGroup}
        aria-label={(complete?'Remove all ':'Add all ')+title+' '+noun}>
        {complete?'Remove all':'Add all'}
      </button>
    </div>;
  }
  function showPresets(){
    const presets=document.querySelector<HTMLDetailsElement>('#league-presets');
    if(!presets)return;
    presets.open=true;
    presets.querySelector('summary')?.focus({preventScroll:true});
    presets.scrollIntoView({block:'start'});
  }
  function reviewSelection(){
    const review=document.getElementById('selection-review');
    review?.focus({preventScroll:true});
    review?.scrollIntoView({block:'start'});
  }
  return <ClubProfileProvider db={db} start={anchor} openingDate={date} catalogue={data}><div className="club-setup">
    <header className="setup-intro">
      <div>
        <h1>{combined?'Club + National timelines':'Club timelines'}</h1>
        <p>{combined?'Play leagues, cups and international tournaments on one calendar.':'Pick a league or cup to start. Add more to simulate them together.'}</p>
      </div>
      {!!saves.length&&<details className="saved-clubs">
        <summary className="fm-btn">Continue a timeline ({saves.filter(playableClubSave).length}) <ChevronDown size={15}/></summary>
        <div>
        {saves.some(t=>!playableClubSave(t))&&<p className="p-2 text-xs text-muted">Previous club timelines are archived after the Elo correction. Start a new timeline; backups remain available.</p>}
        {saves.map(t=>playableClubSave(t)?<button key={t.id} className="resume-club" disabled={busy} onClick={()=>open(t.id)}>
          <strong className="block break-words text-accent-ink">{t.name}</strong>
          <span className="text-xs text-muted">{t.date} · {Object.keys(t.settings).length} competitions · Save {t.revision}</span>
        </button>:<div key={t.id} className="resume-club"><strong className="block break-words">{t.name}</strong><span className="text-xs text-muted">{t.date} · Archived (old Elo)</span><button className="fm-btn mt-1" disabled={busy} onClick={()=>backup(t.id)}>Download backup</button></div>)}
        </div>
      </details>}
    </header>
    <fieldset disabled={busy} className="setup-fieldset">
      <legend className="sr-only">{combined?'New shared timeline':'New club timeline'}</legend>
      <div className="setup-layout">
      <section className="fm-panel competition-picker">
        <div className="picker-controls">
          <div className="setup-dates">
            <label className="setup-date">Start date <input className="fm-control" type="date"
              value={date} min={firstStartDate} max={lastStartDate} required
              onChange={e=>setDate(e.target.value)}/></label>
            <span>{early?'2025/26 · January 2026 squads and ratings':'Club data from '+label(anchor)}</span>
          </div>
          <div className="competition-regions" role="group" aria-label="Confederation">
            {['',...Object.keys(regions)].map(name=><button type="button" key={name}
              aria-pressed={region===name} onClick={()=>{
                setRegion(name);
                if(host&&name&&regionFor(host)!==name)setHost('');
              }}>{name||'All'}</button>)}
          </div>
          <div className="picker-search">
            <label>
              <Search size={17}/>
              <input type="search" className="fm-control" placeholder="Country, club, league or cup" aria-label="Search competitions" title="Search by club, league, cup, country or code (e.g. UCL)"
                value={query} onChange={e=>setQuery(e.target.value)}/>
            </label>
            <button type="button" className="fm-btn" aria-expanded={filtersOpen} aria-controls="competition-filters"
              onClick={()=>setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16}/>Filters{(host||filter!=='all')?' •':''}</button>
          </div>
          <div className="setup-filters" hidden={!filtersOpen} id="competition-filters">
            <select className="fm-control max-w-full" value={host} aria-label="Association" onChange={e=>setHost(e.target.value)}>
              <option value="">All associations</option>
              {Object.entries(associations).filter(([code])=>!region||regionFor(code)===region).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
            <select className="fm-control" value={filter} aria-label="Coverage" onChange={e=>setFilter(e.target.value)}>
              <option value="all">All competitions</option><option value="selected">Selected</option><option value="automatic">Automatic additions</option><option value="playable">Playable only</option><option value="scores">Recorded results</option>
              <option value="first">Top flights</option><option value="cups">Cups & continental</option>
            </select>
          </div>
          <div className="picker-actions">
            {!search&&filter==='all'&&<details className="quick-add">
              <summary><Plus size={15}/>Quick add<ChevronDown size={14}/></summary>
              <div className="competition-presets" role="group" aria-label="Quick selections">
                {quickGroups.map(([code,title])=><button type="button" key={code} className="fm-btn"
                  title={code==='playable'?'Add all playable leagues and cups':code==='pyramids'?'Add playable league tiers in England, Spain, Germany, Italy and France':code==='first'?'Add playable top divisions':code==='major'?'Top divisions in England, Spain, Germany, Italy and France':'Add playable competitions in '+title}
                  disabled={!regionalEntries.some(e=>e.playable&&!settings[e.competition]&&inGroup(code,e.competition,e.tier))}
                  onClick={()=>addGroup(code)}><Plus size={14}/>{title}</button>)}
              </div>
            </details>}
            {error?<p role="alert">{error} <button type="button" className="fm-btn" onClick={()=>setRetry(retry+1)}>Retry</button></p>:
              !data?<p role="status">Loading competitions…</p>:
              <div className="catalogue-count">
                <span role="status">{visible.length} of {entries.length} competitions</span>
                {(filtered||region)&&<button type="button" onClick={reset}>Clear filters</button>}
                {(filtersOpen||filtered)&&additions.length>0&&<button type="button" onClick={()=>{
                  const next={...settings};
                  for(const entry of additions)next[entry.competition]=major.has(entry.competition)?'detailed':'background';
                  setSettings(next);
                }}>Add playable competitions ({additions.length})</button>}
              </div>}
          </div>
          {host==='LIE'&&<p className="text-xs text-muted">Liechtenstein clubs play in the Swiss pyramid. The cup needs two eligible clubs and a January start.</p>}
          <div className="setup-jumps">
            <button type="button" className="fm-btn" aria-controls="league-presets" onClick={showPresets}>Saved presets</button>
            <button type="button" className="fm-btn" disabled={!selected.length}
              onClick={reviewSelection}>Review ({selected.length}) <ArrowRight size={16}/></button>
          </div>
        </div>
        {!!data&&!visible.length&&<p role="status" className="p-4 text-muted">No competitions found. Try another club or clear the filters.</p>}
        <div className="picker-rows">
          {sections.map(({name,countries})=><section className="competition-region" key={name} aria-label={name}>
            <h2>{name}</h2>
            <div className="association-grid">
              {countries.map(({code,items,nation,count})=>{
                const europe=code==='UEFA';
                const open=expanded[code]??(filtered||count>0);
                return <section className="country-group" key={code} data-association={code}>
                  <button type="button" className="country-heading" aria-expanded={open} aria-controls={'competitions-'+code}
                    onClick={()=>setExpanded(previous=>({...previous,[code]:!open}))}>
                    {nation?<NationFlag nation={nation} size="md"/>:<Globe2 size={18} aria-hidden="true"/>}
                    <strong>{nation?associations[code]:code==='FIFA'?'Global club cups':name+' club competitions'}</strong>
                    <span>{count?count+' selected · ':''}{items.length}</span>
                    <ChevronDown size={16}/>
                  </button>
                  <div hidden={!open} id={'competitions-'+code}>
                    {code==='FIFA'&&<p className="bundle-note">Loads UEFA qualification in the background. Selected continental cups supply their winners. Unselected regions use compact outcomes when available, and unresolved access remains pending.</p>}
                    {europe&&<p className="bundle-note">UCL, UEL and UECL include all qualifying rounds. Select all three together. Domestic leagues run automatically.</p>}
                    {open&&(europe?pick(items):parallelDivisions(items).map(divisionRow))}
                  </div>
                </section>;
              })}
            </div>
          </section>)}
        </div>
      </section>
      <form className="fm-panel setup-summary" onSubmit={e=>{
        e.preventDefault();
        if(canStart&&!busy)launch(name.trim()||defaultName,anchor,preview,date,russiaAccess&&uefaBundle.every(code=>preview[code])?'from-2027-v1':undefined,experimental,enableCnl);
      }}>
        <div className="flex items-center justify-between gap-2">
          <h2 id="selection-review" aria-live="polite" tabIndex={-1} className="font-bold">Selected competitions · {selected.length}</h2>
          {!!selected.length&&<button type="button" className="text-xs text-accent-ink" onClick={()=>setSettings({})}>Clear all</button>}
        </div>
        <LeaguePresets key={anchor} anchor={anchor} settings={settings} codes={entries.map(e=>e.competition)} apply={setSettings}/>
        {!selected.length&&<p className="text-sm text-muted">Tap a competition or add a group of leagues to get started.</p>}
        {!!selected.length&&<>
          <div className="selection-list">
            {selected.map(e=>{
              const summerQualifiers=isEuropean(e.competition)&&anchor===starts[0]
              const countFrom=summerQualifiers?firstStartDate:anchor
              const count=dateValid&&date>countFrom?resultCount(e.competition,e.season,countFrom,date):undefined
              return <div className="selection-row" key={e.competition}>
                <span className="club-side"><CompetitionLogo code={e.competition} size={28}/><span>{e.title}
                  <small className="block text-muted">{e.competition} · {summerQualifiers?'From qualifying':coverage(e)}</small>
                  {count!==undefined&&<small className="block text-muted">{count===0?'No new scores':count+' new result'+(count===1?'':'s')} since {summerQualifiers?'1 July 2025':label(anchor)}</small>}
                </span></span>
                <DetailLevel entry={e} pool={poolChoices.has(e.competition)} value={resolved[e.competition]} change={level=>select(e.competition,level)}/>
                {(!isEuropean(e.competition)||e.competition===uefaBundle[0])&&
                  <button type="button" className="fm-btn" onClick={()=>select(e.competition)}
                    aria-label={isEuropean(e.competition)?'Deselect UEFA bundle':'Deselect '+e.competition}><X size={15}/></button>}
              </div>
            })}
          </div>
          {selected.length>1&&<div className="flex flex-wrap gap-2">
            {(['background','detailed'] as const).map(level=><button type="button" className="fm-btn" key={level}
              disabled={selected.every(e=>settings[e.competition]===level)}
              onClick={()=>setSettings(Object.fromEntries(selected.map(e=>[e.competition,level])))}>All {levelNames[level].toLowerCase()}</button>)}
          </div>}
          <p className="text-xs text-muted"><strong>Lightweight</strong> keeps results, available goalscorers and tables. Both levels calculate tactics. <strong>Detailed</strong> adds full match reports until archive cleanup. <strong>Database only</strong> keeps lower-league clubs for cups and promotion without simulating a league schedule. Linked divisions above your selection stay playable.</p>
        </>}
        {!!included.length&&<div className="automatic-selection">
          <strong>Included above your selection · {included.join(', ')}</strong>
          <p>These divisions join your timeline automatically in lightweight mode.</p>
        </div>}
        {!!linked.length&&<details className="simulation-preview">
          <summary>At simulation start · {background.length} lightweight · {pools.length} database only</summary>
          <p>Background competitions play fixtures. Database-only leagues supply clubs for promotion and cups.</p>
          <div className="simulation-list">{linked.slice().sort().map(code=><div key={code}>
            <strong>{code}</strong> {levelNames[resolved[code]]}
          </div>)}</div>
        </details>}
        <label className="grid gap-1 text-xs">Timeline name<input className="fm-control" maxLength={64}
            placeholder={defaultName} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label className="setup-opt-in text-xs"><input type="checkbox" checked={experimental} onChange={e=>setExperimental(e.target.checked)}/><span>Experimental match dynamics (rebalanced tactics; new saves only).</span></label>
        {combined&&<label className="setup-opt-in text-xs"><input type="checkbox" checked={enableCnl} onChange={e=>setEnableCnl(e.target.checked)}/><span>Enable CONCACAF Nations League (2026/27 onward) and Gold Cup qualification (2027 confirmed; later editions provisional).</span></label>}
        {uefaBundle.every(code=>settings[code])&&<label className="setup-opt-in text-xs"><input type="checkbox" checked={russiaAccess} onChange={e=>setRussiaAccess(e.target.checked)}/><span>Alternate history: reinstate Russian clubs in UEFA from 2027/28. Existing published draws stay unchanged; the Russian Cup is included in the background for qualification.</span></label>}
        {!dateValid&&<p role="alert">Choose a date from {firstStartDate} to {lastStartDate}.</p>}
        <div className="setup-launch">
          <button className="fm-btn fm-btn-primary" type="submit" disabled={!canStart||busy}>
            {busy?'Loading…':combined?'Create Club + National timeline':'Create club timeline'}<ArrowRight size={16}/>
          </button>
        </div>
        <div className="setup-notes">
          {selected.some(e=>e.projectedOpening) && <p className="text-xs text-amber-ink">Missing opening results in selected American leagues use rating-based projections, not historical scores. Season awards and promotion remain playable.</p>}
          {selected.some(e=>e.partial&&e.tier&&!e.projectedOpening) && <p className="text-xs text-amber-ink">Leagues with unknown opening standings can simulate future matches. Season awards require a complete table.</p>}
          {!!selected.length&&!hasPlayable&&<p role="status" className="text-xs text-amber-ink">{needsSimulation?'Add a playable competition to continue.':'Records only · You can explore clubs and edit past results. Add a playable competition to simulate.'}</p>}
          {selected.some(e=>e.status==='generated' && e.competition!=='ENG.FA') && <p className="text-xs text-amber-ink">Generated cups use available divisions. Entry lists, byes and dates are approximate.</p>}
          {!!linked.length&&linked.length<=20&&<p>Starting simulation adds {linked.join(', ')} for cups and promotion.</p>}
          {anchor==='2026-07-01' && settings['ENG.FA'] && <p className="text-xs text-amber-ink">FA Cup rounds without a complete recorded draw depend on the available English divisions.</p>}
          {early&&<p>For 2025 starts, choose a 2025/26 league or the UEFA bundle including qualifiers. Scoreless leagues with a complete supported membership are selectable before their projected opening day. The game uses January 2026 squads and ratings; calendar-year 2025 memberships are not available. You can play matches on your start date.</p>}
          <p>{privateCoverage?'Private results · ':'Public results · '}Only recorded results count before your start date. Missing scores can leave standings incomplete and later rounds on hold.
            {privateCoverage&&<> Scores from <a href="https://football-data.co.uk/data.php">Football-Data</a> and <a href="https://github.com/L1nu-X/open-matchday">open-matchday</a>.</>}
          </p>
        </div>
      </form>
      </div>
    </fieldset>
  </div></ClubProfileProvider>;
}
