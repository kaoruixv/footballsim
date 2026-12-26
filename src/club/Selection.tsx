import {useEffect, useMemo, useState} from 'react';
import {Plus, X, Check, Search, SlidersHorizontal, ArrowRight, ChevronDown} from 'lucide-react';
import {catalogueForDate, lastCombinedDate, starts, type Catalogue, type Entry, type Level, type Settings, type Start} from './contract';
import {generatedEntries, validDate, type ClubDatabase} from './database';
import {hasFormat, opensLater, uefaBundle, resolveSelection} from './bridge';
import {ClubLink,ClubProfileProvider} from './profiles/context';
import {CompetitionLogo} from '../components/CompetitionLogo';
import './selection.css';
import {playableClubSave,type Summary} from './saves';

export const label = (start:Start)=>start===starts[0]?'1 January 2026':'1 July 2026';
export const coverage = (e:Entry)=>({
  generated:'Generated draw', retrospective_membership_only:'Membership only', provisional_results:'Provisional results',
  qualifying_draw:'Qualifying draw', published_draw:'Cup draw', league_phase:'League phase',
})[e.status];
export function DetailLevel({entry,value,change,pool}:{pool?:boolean;entry:Entry;value:Level;change:(level:Level)=>void}) {
  return <select className="fm-control" aria-label={entry.title+' simulation level'} value={value}
    onChange={e=>change(e.target.value as Level)}>
    {pool&&<option value="database-only">Database only</option>}<option value="background">Background</option><option value="detailed">Detailed</option>
  </select>;
}

const featured=['ENG.1','ESP.1','GER.1','ITA.1','FRA.1','UEFA.cl','ENG.2','SWE.1','POR.1','NED.1','UEFA.el','UEFA.co'];
const aliases:Record<string,string>={'UEFA.cl':'UEFA Champions League UCL','UEFA.el':'UEFA Europa League UEL','UEFA.co':'UEFA Conference League UECL'};
const major=new Set(featured.slice(0,5));
function normalize(text:string) {
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}

function Crests({entry,match}:{entry:Entry;match?:string}) {
  const members=entry.members??[];
  const featuredClub=members.find(c=>c.id===match);
  const sample=members.filter(c=>c.crest&&c!==featuredClub).slice(0,featuredClub?2:3);
  if(featuredClub)sample.unshift(featuredClub);
  return <span className="competition-art">
    {!!sample.length&&<span className="flex flex-wrap gap-1">
      {sample.map(c=><ClubLink key={c.id} club={c} size={24} iconOnly={!featuredClub||c.id!==featuredClub.id}/>)}
    </span>}
  </span>;
}

export function Selection({db,saves,open,backup,launch,busy,combined=false}:{db:ClubDatabase;saves:Summary[];
  open:(id:string)=>void; backup:(id:string)=>void; launch:(name:string,start:Start,settings:Settings,date?:string)=>void; busy:boolean; combined?:boolean}) {
  const [start,setStart]=useState<Start>(starts[0]);
  const [date,setDate]=useState<string>(starts[1]);
  const anchor=combined?catalogueForDate(date):start;
  const dateValid=!combined||validDate(date)&&date>=starts[0]&&date<=lastCombinedDate;
  const [name,setName]=useState('');
  const [data,setData]=useState<Catalogue>();
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [query,setQuery]=useState('');
  const [host,setHost]=useState('');
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [limit,setLimit]=useState(14);
  const [filter,setFilter]=useState('all');
  const [selections,setSelections]=useState<Partial<Record<Start,Settings>>>({});
  const settings=useMemo(()=>selections[anchor]??{},[selections,anchor]);
  function setSettings(next:Settings) {
    if(uefaBundle.some(code=>next[code])) for(const code of uefaBundle) next[code]??='background'
    setSelections(previous=>({...previous,[anchor]:next}));
  }
  useEffect(()=>{
    let live=true;
    setError('');
    setData(undefined);
    db.index(anchor).then(index=>{if(live)setData(index)},e=>{if(live)setError(e.message)});
    return ()=>{live=false};
  },[anchor,retry,db]);

  useEffect(()=>setLimit(14),[query,host,filter,anchor]);
  const associations=useMemo(()=>({...data?.associations, UEFA:'UEFA'}) as Record<string,string>,[data]);
  const entries=useMemo(()=>{
    if(data?.start!==anchor) return [];
    const catalogue:Catalogue["competitions"]=[...data.competitions,...generatedEntries(anchor)];
    return catalogue.map(entry=>({
      rank:featured.indexOf(entry.competition)<0?featured.length:featured.indexOf(entry.competition),
      ...entry,
      playable:hasFormat(entry.competition,anchor),
      deferred:opensLater(anchor,entry.season,entry.results,entry.competition),
    })).sort((a,b)=>a.rank-b.rank || Number(b.playable)-Number(a.playable) || Number(!a.results)-Number(!b.results)
      || (a.tier??0)-(b.tier??0) || a.competition.localeCompare(b.competition));
  },[data,anchor,combined]);
  const selected=useMemo(()=>entries.filter(e=>settings[e.competition]),[entries,settings]);
  function select(code:string, level?:Level) {
    const next={...settings};
    if (level) next[code]=level;
    else if(uefaBundle.some(c=>c===code)) for(const c of uefaBundle) delete next[c]
    else delete next[code];
    setSettings(next);
  }
  const resolved=useMemo(()=>resolveSelection(settings,anchor),[settings,anchor]);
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
  const defaultName=combined?'Club + National · '+date:'Clubs · '+label(anchor);
  function inGroup(prefix:string,code:string) {
    return prefix==='major'?major.has(code):code.startsWith(prefix+'.');
  }
  function addGroup(prefix:string) {
    const next={...settings};
    for (const {competition:code,playable} of entries) {
      if (inGroup(prefix,code) && playable) next[code]??='background';
    }
    setSettings(next);
  }
  const search=normalize(query);
  const visible=useMemo(()=>{
    const found=[];
    for(const e of entries){
      const code=e.competition.split('.')[0];
      if(host&&host!==code)continue;
      if(filter==='playable'&&!e.playable || filter==='scores'&&!e.results ||
        filter==='cups'&&e.tier!==null || filter==='first'&&e.tier!==1)continue;
      const club=search?e.members?.find(c=>normalize(c.name).includes(search)):undefined;
      if(!club&&!normalize([code,associations[code],e.title,e.competition,aliases[e.competition]].join(' ')).includes(search))continue;
      found.push({...e,club});
    }
    return found;
  },[entries,host,filter,search,associations]);
  const additions=visible.filter(e=>e.playable&&!settings[e.competition]);
  const canStart=dateValid&&selected.length>0&&(!combined||selected.some(e=>e.playable));
  const filtered=!!(search||host||filter!=='all');
  const groups=[['major','Big five leagues'],['ENG','England'],['SWE','Sweden'],['UEFA','UEFA']];
  if(host&&!groups.some(([code])=>code===host))groups.push([host,associations[host]]);
  const reset=()=>{setQuery('');setHost('');setFilter('all')};
  return <ClubProfileProvider db={db} start={anchor} catalogue={data}><div className="club-setup">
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
    <fieldset disabled={busy} className="setup-layout">
      <legend className="sr-only">{combined?'New shared timeline':'New club timeline'}</legend>
      <section className="fm-panel competition-picker">
        <div className="picker-controls">
          <div className="setup-dates">
            {combined?<label className="setup-date">Start date <input className="fm-control" type="date"
              value={date} min={starts[0]} max={lastCombinedDate} required
              onChange={e=>{
                const next=e.target.value;
                if(catalogueForDate(next)!==anchor)setData(undefined);
                setDate(next);
              }}/></label>:<label className="setup-date">Start date <select className="fm-control" value={start}
              onChange={e=>{setStart(e.target.value as Start);setData(undefined)}}>
              {starts.map(d=><option key={d} value={d}>{label(d)}</option>)}
            </select></label>}
            <span>{combined?'Club data from '+label(anchor):'January starts mid-season in most leagues.'}</span>
          </div>
          <div className="picker-search">
            <label>
              <Search size={17}/>
              <input type="search" className="fm-control" placeholder="Club, league or cup" aria-label="Search competitions" title="Search by club, league, cup, country or code (e.g. UCL)"
                value={query} onChange={e=>setQuery(e.target.value)}/>
            </label>
            <button type="button" className="fm-btn" aria-expanded={filtersOpen} aria-controls="competition-filters"
              onClick={()=>setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16}/>Filters{(host||filter!=='all')?' •':''}</button>
          </div>
          <div className="setup-filters" hidden={!filtersOpen} id="competition-filters">
            <select className="fm-control max-w-full" value={host} aria-label="Association" onChange={e=>setHost(e.target.value)}>
              <option value="">All associations</option>
              {Object.entries(associations).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
            <select className="fm-control" value={filter} aria-label="Coverage" onChange={e=>setFilter(e.target.value)}>
              <option value="all">All competitions</option><option value="playable">Playable only</option><option value="scores">Recorded results</option>
              <option value="first">Top flights</option><option value="cups">Cups & UEFA</option>
            </select>
          </div>
          {!search&&filter==='all'&&<div className="competition-presets">
            {groups.filter(([code])=>!host||code===host).map(([code,title])=><button type="button" key={code} className="fm-btn"
              title={code==='major'?'Top divisions in England, Spain, Germany, Italy and France':'Add playable competitions in '+title}
              disabled={!entries.some(e=>e.playable&&!settings[e.competition]&&inGroup(code,e.competition))}
              onClick={()=>addGroup(code)}><Plus size={14}/>{title}</button>)}
          </div>}
          {error?<p role="alert">{error} <button type="button" className="fm-btn" onClick={()=>setRetry(retry+1)}>Retry</button></p>:
            !data?<p role="status">Loading competitions…</p>:
            <div className="catalogue-count">
              <span role="status">{visible.length} of {entries.length} competitions</span>
              {filtered&&<button type="button" onClick={reset}>Clear filters</button>}
              {(filtersOpen||filtered)&&additions.length>0&&<button type="button" onClick={()=>{
                const next={...settings};
                for(const entry of additions)next[entry.competition]='background';
                setSettings(next);
              }}>Add playable competitions ({additions.length})</button>}
            </div>}
          {host==='LIE'&&<p className="text-xs text-muted">Liechtenstein clubs play in the Swiss pyramid. The cup needs two eligible clubs and a January start.</p>}
        </div>
        {!!data&&!visible.length&&<p role="status" className="p-4 text-muted">No competitions found. Try another club or clear the filters.</p>}
        <div className="picker-rows">
          {visible.slice(0,limit).map(e=>{
            const id=e.competition;
            const active=!!settings[id];
            const association=associations[id.split('.')[0]];
            const status=!e.playable?'Records only':e.deferred?'Starts next season':'';
            return <div key={id} className="competition-profile-row"><button type="button" aria-pressed={active}
              aria-label={(active?'Remove ':'Add ')+id+' '+e.title+' · '+association+(e.club?' · '+e.club.name:'')+(status?' · '+status:'')}
              title={e.status==='generated'?coverage(e):e.results+' results · '+coverage(e)}
              className="competition-pick" onClick={()=>select(id,active?undefined:'background')}>
              <CompetitionLogo code={e.competition} size={42}/>
              <span className="competition-label">
                <strong>{e.title}</strong>
                <span>{association} · {e.season} · {e.status==='generated'?'Generated draw':e.teams+' clubs'}</span>
                {status&&<span className="text-amber-ink">{status}</span>}
              </span>
              <span className="pick-icon">{active?<Check size={17}/>:<Plus size={17}/>}</span>
            </button><div className="px-3 pb-2"><Crests entry={e} match={e.club?.id}/></div></div>;
          })}
        </div>
        {visible.length>limit&&<button type="button" className="fm-btn w-full" onClick={()=>setLimit(limit+30)}>
          Show more competitions ({visible.length-limit}) <ChevronDown size={16}/></button>}
      </section>
      <form className="fm-panel setup-summary" onSubmit={e=>{
        e.preventDefault();
        if(canStart&&!busy)launch(name.trim()||defaultName,anchor,preview,combined?date:undefined);
      }}>
        <div className="flex items-center justify-between gap-2">
          <h2 id="selection-review" aria-live="polite" tabIndex={-1} className="font-bold">Selected competitions · {selected.length}</h2>
          {!!selected.length&&<button type="button" className="text-xs text-accent-ink" onClick={()=>setSettings({})}>Clear all</button>}
        </div>
        {!selected.length&&<p className="text-sm text-muted">Tap a competition or add a group of leagues to get started.</p>}
        {!!selected.length&&<>
          <div className="selection-list">
            {selected.map(e=><div className="selection-row" key={e.competition}>
              <span className="club-side"><CompetitionLogo code={e.competition} size={28}/><span>{e.title}<small className="block text-muted">{e.competition} · {coverage(e)}</small></span></span>
              <DetailLevel entry={e} pool={poolChoices.has(e.competition)} value={resolved[e.competition]} change={level=>select(e.competition,level)}/>
              <button type="button" className="fm-btn" aria-label={'Deselect '+e.competition} onClick={()=>select(e.competition)}><X size={15}/></button>
            </div>)}
          </div>
          {selected.length>1&&<div className="flex flex-wrap gap-2">
            {(['background','detailed'] as const).map(level=><button type="button" className="fm-btn" key={level}
              disabled={selected.every(e=>settings[e.competition]===level)}
              onClick={()=>setSettings(Object.fromEntries(selected.map(e=>[e.competition,level])))}>All {level}</button>)}
          </div>}
          <p className="text-xs text-muted"><strong>Background</strong> tracks results and tables. <strong>Detailed</strong> adds available squads, tactics and match reports. <strong>Database only</strong> keeps lower-league clubs for cups and promotion without simulating a league schedule. Linked divisions above your selection stay playable.</p>
        </>}
        <label className="grid gap-1 text-xs">Timeline name<input className="fm-control" maxLength={64}
            placeholder={defaultName} value={name} onChange={e=>setName(e.target.value)}/></label>
        {!dateValid&&<p role="alert">Choose a date from {starts[0]} to {lastCombinedDate}.</p>}
        <div className="setup-launch">
          <button className="fm-btn setup-review" type="button" disabled={!selected.length} onClick={()=>{
            const review=document.getElementById('selection-review');
            review?.focus({preventScroll:true});
            review?.scrollIntoView({block:'start'});
          }}>Review ({selected.length})</button>
          <button className="fm-btn fm-btn-primary" disabled={!canStart||busy}>
            {busy?'Loading…':combined?'Create Club + National timeline':'Create club timeline'}<ArrowRight size={16}/>
          </button>
        </div>
        <div className="setup-notes">
          {selected.some(e=>e.deferred) && <p className="text-xs text-amber-ink">Some competitions start next season because opening scores or draws are missing.</p>}
          {!!selected.length&&!selected.some(e=>e.playable)&&<p role="status" className="text-xs text-amber-ink">{combined?'Add a playable competition to continue.':'Records only · You can explore clubs and edit past results. Add a playable competition to simulate.'}</p>}
          {!!included.length&&<p className="text-xs text-muted">Included above your selection · {included.join(', ')}</p>}
          {selected.some(e=>e.tier)&&<p className="text-xs text-muted">Higher divisions are included automatically. Domestic cups use available clubs.</p>}
          {selected.some(e=>e.status==='generated' && e.competition!=='ENG.FA') && <p className="text-xs text-amber-ink">Generated cups use available divisions. Entry lists, byes and dates are approximate.</p>}
          {linked.length>0 && <p className="text-xs text-amber-ink">Starting simulation adds {linked.length>20?linked.length+' competitions':linked.join(', ')} for cup entry and progression. {Object.values(resolved).filter(level=>level==='database-only').length} database-only leagues.</p>}
          {anchor==='2026-07-01' && settings['ENG.FA'] && <p className="text-xs text-amber-ink">The July FA Cup uses a simulated draw from the available English divisions.</p>}
          <p>{combined?'Pre-start fixtures and results are recorded only where sourced. Missing history remains unknown; dependent rounds may be paused.':'Some league memberships were confirmed after the start date. Missing results stay unknown.'}</p>
        </div>
      </form>
    </fieldset>
  </div></ClubProfileProvider>;
}
