import {useEffect, useMemo, useState} from 'react';
import {Plus, X} from 'lucide-react';
import {catalogueForDate, combinedCompetition, lastCombinedDate, starts, type Catalogue, type Entry, type Level, type Settings, type Start} from './contract';
import {generatedEntries, validDate, type ClubDatabase} from './database';
import {hasFormat, opensLater, requiredBackground} from './bridge';
import {PitchArt} from '../components/Brand';
import type {Summary} from './saves';

export const label = (start:Start)=>start===starts[0]?'1 January 2026':'1 July 2026';
export const coverage = (e:Entry)=>({
  generated:'Generated draw', retrospective_membership_only:'Membership only', provisional_results:'Provisional results',
  qualifying_draw:'Qualifying draw', published_draw:'Cup draw', league_phase:'League phase',
})[e.status];
export function DetailLevel({entry,value,change}:{entry:Entry;value:Level;change:(level:Level)=>void}) {
  return <select className="fm-control" aria-label={entry.title+' simulation level'} value={value}
    onChange={e=>change(e.target.value as Level)}>
    <option value="background">Background</option><option value="detailed">Detailed</option>
  </select>;
}

export function Selection({db,saves,open,launch,busy,combined=false}:{db:ClubDatabase;saves:Summary[];
  open:(id:string)=>void; launch:(name:string,start:Start,settings:Settings,seed:number,date?:string)=>void; busy:boolean; combined?:boolean}) {
  const [start,setStart]=useState<Start>(starts[0]);
  const [date,setDate]=useState<string>(starts[1]);
  const anchor=combined?catalogueForDate(date):start;
  const dateValid=!combined||validDate(date)&&date>=starts[0]&&date<=lastCombinedDate;
  const [name,setName]=useState('');
  const [seed,setSeed]=useState(()=>String(crypto.getRandomValues(new Uint32Array(1))[0]));
  const [data,setData]=useState<Catalogue>();
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [query,setQuery]=useState('');
  const [host,setHost]=useState('');
  const [filter,setFilter]=useState('all');
  const [selections,setSelections]=useState<Partial<Record<Start,Settings>>>({});
  const settings=selections[anchor]??{};
  function setSettings(next:Settings) {
    setSelections(previous=>({...previous,[anchor]:next}));
  }
  useEffect(()=>{
    let live=true;
    setError('');
    setData(undefined);
    db.index(anchor).then(index=>{if(live)setData(index)},e=>{if(live)setError(e.message)});
    return ()=>{live=false};
  },[anchor,retry,db]);

  const associations=useMemo(()=>({...data?.associations, UEFA:'UEFA'}) as Record<string,string>,[data]);
  const entries=useMemo(()=>{
    if(data?.start!==anchor) return [];
    let catalogue=[...data.competitions,...generatedEntries(anchor)];
    if(combined)catalogue=catalogue.filter(combinedCompetition);
    return catalogue.map(entry=>({
      ...entry,
      playable:hasFormat(entry.competition,anchor),
      deferred:opensLater(anchor,entry.season,entry.results,entry.competition),
    })).sort((a,b)=>Number(b.playable)-Number(a.playable) || Number(!a.results)-Number(!b.results)
      || (a.tier??0)-(b.tier??0) || a.competition.localeCompare(b.competition));
  },[data,anchor,combined]);
  const selected=useMemo(()=>entries.filter(e=>settings[e.competition]),[entries,settings]);
  function select(code:string, level?:Level) {
    const next={...settings};
    if (level) next[code]=level;
    else delete next[code];
    setSettings(next);
  }
  const linked=useMemo(()=>Object.keys(requiredBackground(settings,anchor)),[settings,anchor]);
  const defaultName=combined?'Club + National · '+date:'Clubs · '+label(anchor);
  function addGroup(prefix:string) {
    const next={...settings};
    for (const {competition:code,playable} of entries) {
      if (code.startsWith(prefix+'.') && playable) next[code]??='background';
    }
    setSettings(next);
  }
  const visible=useMemo(()=>{
    const search=query.trim().toLowerCase();
    return entries.filter(e=>{
      const code=e.competition.split('.')[0];
      return (!host || host===code) && (filter==='all' || (filter==='playable'?e.playable:filter==='scores'?e.results>0:filter==='cups'?e.tier===null:e.tier===1))
        && [code,associations[code],e.title,e.competition].join(' ').toLowerCase().includes(search);
    });
  },[entries,host,filter,query,associations]);
  const additions=visible.filter(e=>e.playable&&!settings[e.competition]);
  return <>
    <section className="start-hero"><PitchArt/><div>
      <small>European clubs · C0.18</small>
      <h1>{combined?'Club + National timelines':'Club timelines'}</h1>
      <p>{combined?'International tournaments run automatically. Add club competitions to the same calendar and advance both together.':'Choose leagues or cups, review the opening results, then start the simulation.'}</p>
    </div></section>
    {!!saves.length && <section className="mb-5">
      <h2 className="mb-2 font-bold">Continue a timeline</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {saves.map(t=><button key={t.id} className="fm-panel p-4 text-left hover:border-accent" disabled={busy} onClick={()=>open(t.id)}>
          <strong className="block break-words text-accent-ink">{t.name}</strong>
          <span className="text-xs text-muted">{t.date} · {Object.keys(t.settings).length} competitions · Save {t.revision}</span>
        </button>)}
      </div>
    </section>}
    <fieldset disabled={busy} className="min-w-0">
      <legend className="mb-3 text-lg font-bold">{combined?'New shared timeline':'New club timeline'}</legend>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="fm-panel min-w-0">
          <div className="fm-header-bar flex flex-wrap items-center gap-2 px-4">
            {combined?<label className="font-bold">Start date <input className="fm-control ml-1" type="date"
              value={date} min={starts[0]} max={lastCombinedDate} required
              onChange={e=>{
                const next=e.target.value;
                if(catalogueForDate(next)!==anchor)setData(undefined);
                setDate(next);
              }}/></label>:<label className="font-bold">Start date <select className="fm-control ml-1" value={start}
              onChange={e=>{setStart(e.target.value as Start);setData(undefined)}}>
              {starts.map(d=><option key={d} value={d}>{label(d)}</option>)}
            </select></label>}
            <span className="text-xs text-muted">{combined?'Club data snapshot · '+label(anchor):'Each start date has its own selection.'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
            <span className="text-xs text-muted">Quick add · Background</span>
            {['ENG','SWE','UEFA'].map((prefix,i)=><button key={prefix} className="fm-btn" disabled={!data}
              onClick={()=>addGroup(prefix)}><Plus size={14}/>{['England','Sweden','UEFA'][i]}</button>)}
            {host && !['ENG','SWE','UEFA'].includes(host) && <button className="fm-btn" type="button"
              disabled={!entries.some(e=>e.competition.startsWith(host+'.') && e.playable)}
              onClick={()=>addGroup(host)}><Plus size={14}/>{associations[host]}</button>}
          </div>
          <div className="flex flex-wrap gap-2 p-4">
            <input type="search" className="fm-control min-w-0 grow" placeholder="Search leagues or countries" aria-label="Search competitions"
              value={query} onChange={e=>setQuery(e.target.value)}/>
            <select className="fm-control max-w-full" value={host} aria-label="Association" onChange={e=>setHost(e.target.value)}>
              <option value="">All associations</option>
              {Object.entries(associations).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
            <select className="fm-control" value={filter} aria-label="Coverage" onChange={e=>setFilter(e.target.value)}>
              <option value="all">All competitions</option><option value="playable">Playable only</option><option value="scores">Recorded results</option>
              <option value="first">Top flights</option><option value="cups">Cups & UEFA</option>
            </select>
          </div>
          {error?<p role="alert" className="p-4">{error} <button className="fm-btn" onClick={()=>setRetry(retry+1)}>Retry</button></p>:
            !data?<p role="status" className="p-4">Loading competitions…</p>:
            <p className="px-4 pb-3 text-xs text-muted" role="status">{host==='LIE'?'Liechtenstein clubs play in the Swiss pyramid. The partial cup needs two eligible clubs and is available from the January start.':
              visible.length+' of '+entries.length+' competitions · '+Object.keys(data.associations).length+' UEFA associations'}</p>}
          <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
            {(query||host||filter!=='all')&&<button className="fm-btn" onClick={()=>{setQuery('');setHost('');setFilter('all')}}>Clear filters</button>}
            <button type="button" className="fm-btn" disabled={!additions.length} onClick={()=>{
              const next={...settings};
              for(const entry of additions)next[entry.competition]='background';
              setSettings(next);
            }}>Add playable competitions ({additions.length})</button>
            <a className="text-sm text-accent-ink underline" href="#selection-review">Review selection ({selected.length})</a>
          </div>
          {!!data&&!visible.length&&<p className="p-4 text-muted">No competitions match. Clear the filters to browse all leagues and cups.</p>}
          <div className="max-h-[52vh] overflow-y-auto" key={[start,query,host,filter].join('/')}>
            {visible.map(e=>{
              const id=e.competition;
              const active=!!settings[id];
              return <button key={id} aria-pressed={active} aria-label={(active?'Remove ':'Add ')+id+' '+e.title}
                className={'flex w-full items-center gap-3 border-t border-line px-4 py-3 text-left hover:bg-raised '+(active?'bg-accent/15':'')}
                onClick={()=>select(id,active?undefined:'background')}>
                <span className="min-w-0 grow">
                  <small className="block text-xs text-muted">{associations[id.split('.')[0]]} {e.tier?'· Tier '+e.tier:''} · {e.season}
                    <span className={e.playable?'text-accent-ink':''}>{e.playable?e.deferred?' · Simulation next season':' · Partial simulation':' · Records only'}</span>
                  </small>
                  <strong className="block text-sm">{e.title}</strong>
                  <span className="text-xs text-muted">{e.status==='generated'?'Selected domestic divisions':e.teams+' clubs · '+e.elo+' sourced ratings'} · </span>
                  <span className={'text-xs '+(e.results?'text-accent-ink':'text-amber-ink')}>{e.results?e.results+' results':coverage(e)}</span>
                </span>
                {active?<X aria-hidden size={18}/>:<Plus aria-hidden size={18}/>}
              </button>;
            })}
          </div>
        </section>
        <form className="fm-panel grid min-w-0 gap-3 p-4" onSubmit={e=>{
          e.preventDefault();
          if(dateValid&&selected.length&&(!combined||selected.some(entry=>entry.playable)))launch(name.trim()||defaultName,anchor,settings,Number(seed),combined?date:undefined);
        }}>
          <h2 id="selection-review" tabIndex={-1} className="font-bold">Selected competitions · {selected.length}</h2>
          <p className="text-xs text-muted"><strong>Background</strong> tracks results and standings. <strong>Detailed</strong> adds available squads, tactics and match reports. You can change levels later.</p>
          {selected.length>1&&<div className="flex flex-wrap gap-2">
            {(['background','detailed'] as const).map(level=><button type="button" className="fm-btn" key={level}
              disabled={selected.every(e=>settings[e.competition]===level)}
              onClick={()=>setSettings(Object.fromEntries(selected.map(e=>[e.competition,level])))}>All {level}</button>)}
          </div>}
          {selected.some(e=>e.deferred) && <p className="text-xs text-amber-ink">Some competitions start next season because opening scores or draws are missing.</p>}
          {!!selected.length&&!selected.some(e=>e.playable)&&<p role="status" className="text-xs text-amber-ink">{combined?'Add a playable competition to continue.':'Records only · You can explore clubs and edit past results. Add a playable competition to simulate.'}</p>}
          {selected.some(e=>e.tier)&&<p className="text-xs text-muted">Include adjacent divisions for promotion and relegation.</p>}
          {selected.some(e=>e.status==='generated' && e.competition!=='ENG.FA') && <p className="text-xs text-amber-ink">Generated cups use available divisions. Entry lists, byes and dates are approximate.</p>}
          {linked.length>0 && <p className="text-xs text-amber-ink">Starting simulation adds {linked.join(', ')} in the background for cup entry and progression.</p>}
          {anchor==='2026-07-01' && settings['ENG.FA'] && <p className="text-xs text-amber-ink">The July FA Cup uses a simulated draw from the selected English divisions.</p>}
          <div className="max-h-64 overflow-auto">
            {!selected.length && <p className="text-sm">Select a league or cup to begin.</p>}
            {selected.map(e=><div className="selection-row flex flex-wrap items-center gap-2 border-b border-line py-2" key={e.competition}>
              <span className="min-w-24 flex-1 text-xs">{e.competition} · {e.title}</span>
              <DetailLevel entry={e} value={settings[e.competition]} change={level=>select(e.competition,level)}/>
              <button type="button" className="fm-btn" aria-label={'Deselect '+e.competition} onClick={()=>select(e.competition)}><X size={14}/></button>
            </div>)}
          </div>
          <label className="grid gap-1 text-xs">Timeline name<input className="fm-control" maxLength={64}
            placeholder={defaultName} value={name} onChange={e=>setName(e.target.value)}/></label>
          <label className="grid gap-1 text-xs">Simulation seed<input className="fm-control" type="number" min="0" max="4294967295"
            required value={seed} onChange={e=>setSeed(e.target.value)}/></label>
          <p className="text-xs text-muted">Keep the random seed or reuse it to repeat the same setup.</p>
          {!dateValid&&<p role="alert">Choose a date from {starts[0]} to {lastCombinedDate}.</p>}
          <button className="fm-btn fm-btn-primary" disabled={!selected.length || busy || !dateValid || combined&&!selected.some(entry=>entry.playable)}>
            {combined?'Create Club + National timeline':'Create club timeline'}
          </button>
          <p className="text-xs text-muted">{combined?'Recorded club results and available published fixtures come from the selected snapshot. The lead-in, national results and unsourced fixture dates are simulated.':'Membership lists may be retrospective. Missing scores remain unknown.'}</p>
        </form>
      </div>
    </fieldset>
  </>;
}
