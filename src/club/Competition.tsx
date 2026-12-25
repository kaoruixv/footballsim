import {CompetitionLogo} from '../components/CompetitionLogo'
import {EditionRecords} from '../components/EditionRecords'
import {Workshop,WorkshopHistory} from '../workshop/Entry'
import {deferredView} from '../components/deferredView';
import {useEffect, useMemo, useState} from 'react';
import {TeamButton,TeamEditor,MatchSheets} from '../components/TeamEditor'
import {observedPlayers,referencePlayers} from '../engine/club/players'
import {clubHistory} from '../engine/club/coaching'
import type {State} from '../engine/club'
import {ArrowLeft, GitBranch} from 'lucide-react';
import {DetailLevel, coverage, label} from './Selection';
import {engine, hasFormat, requiredBackground, rulesFamily, view} from './bridge';
import {databaseVersion, previousDatabase, evidenceIndex, type ClubDatabase} from './database';
import type {ClubView} from './calendarView';
import type {change, Timeline} from './saves';
import {seasonId, type Club, type Edition, type Evidence, type Squad, type Fixture, type Pack, type Score, type Settings} from './contract';
import {CalendarControls, schedule, type ScheduledGame} from './CalendarControls';
import {Crest,CrestVersion} from './Crest';
import {SeasonTimeline} from './SeasonTimeline';
import {nextRatingBoundary,ratingLookup} from '../engine/club/seasonalElo';

type Action = Parameters<typeof change>[1];
type Act = (action:Action)=>void;
type Props = {modes:React.ReactNode;national?:import('../types').TimelineState;timelineId?:string;timeline:ClubView;loadWorkshop:(show:(source:Timeline)=>void)=>void;db:ClubDatabase;busy:boolean;back:()=>void;fork:(name:string)=>void;act:Act};
const tabs=['Table','Matches','Clubs','History'] as const;
const CombinedNationalView=deferredView(()=>import('./CombinedNationalView').then(module=>module.CombinedNationalView));

export function Competition({modes,national,timelineId,timeline:t,loadWorkshop,db,busy,back,fork,act}:Props) {
  const {packs,simulation}=t.snapshot;
  const family=rulesFamily(simulation);
  const legacy=family==='C4'?'c4':family==='C3B'?'c3b':family==='C2';
  const [code,setCode]=useState(()=>(packs.find(p=>hasFormat(p.competition,p.start,legacy))??packs[0]).competition);
  const [workshop,setWorkshop]=useState<Timeline>()
  type Tab=typeof tabs[number]|'Timeline'|'National';
  const [tab,setTab]=useState<Tab>(simulation?'Timeline':'Table');
  const [game,setGame]=useState<ScheduledGame>();
  const [profile,setProfile]=useState('');
  const [scope,setScope]=useState('all');
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(24);
  const inTimeline=tab==='Timeline';
  const fixtures=useMemo(()=>simulation?schedule(simulation.state,t.calendar,code,inTimeline?scope:'all',
    inTimeline?query:'',inTimeline?limit:1):undefined,[simulation,t.calendar,code,inTimeline,scope,query,limit]);
  function navigate(to:Tab,competition=code,fixture?:ScheduledGame,club='') {
    setGame(fixture);
    setProfile(club);
    setCode(competition);
    setTab(to);
    if(fixture||club)requestAnimationFrame(()=>document.getElementById('competition-detail')?.focus());
  }
  const nationalView=tab==='National';
  const [branchName,setBranchName]=useState('');
  const pack=packs.find(p=>p.competition===code)!;
  const current=useMemo(()=>view(t.snapshot,pack),[t.snapshot,pack]);
  const results=useMemo(()=>current.fixtures.reduce((n,f)=>n+Number(!!f.score),0),[current]);
  const level=t.settings[code];
  const invalidated=simulation?.state.invalidated.length??0;
  const linked=useMemo(()=>simulation?[]:Object.keys(requiredBackground(t.settings,t.start)),[simulation,t.settings,t.start]);
  const nextFixture=fixtures?.nextClub;
  const combined=!!t.calendar;
  if(workshop)return <Workshop national={workshop.national?.world??national} timelineId={t.calendar?undefined:timelineId} club={workshop} close={()=>setWorkshop(undefined)}/>
  return <CrestVersion.Provider value={t.database}><fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-4">
    <div className="timeline-tools flex flex-wrap items-center gap-2">
      <button className="fm-btn" onClick={back}><ArrowLeft size={15}/>{combined?'Shared timelines':'Club timelines'}</button>
      <details className="fm-disclosure">
        <summary>Switch mode</summary>
        <div className="mt-2">{modes}</div>
      </details>
      <button className="fm-btn" onClick={()=>combined?loadWorkshop(setWorkshop):setWorkshop(t)}>Competition Workshop</button>
      <span className="ml-auto text-xs text-muted" role="status">Saved · Revision {t.revision}</span>
      <details className="fm-disclosure">
        <summary>Branch timeline</summary>
        <form className="mt-2 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();if(branchName.trim())fork(branchName.trim())}}>
          <input className="fm-control" required maxLength={64} aria-label="Branch name" placeholder="Branch name" value={branchName} onChange={e=>setBranchName(e.target.value)}/>
          <button className="fm-btn" disabled={!branchName.trim()}><GitBranch size={16}/>Save as new timeline</button>
        </form>
      </details>
    </div>
    <div className="fm-panel calendar-head club-heading flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <span aria-live="polite" className="text-xs font-bold uppercase tracking-wider text-accent-ink">{t.date} · {combined?'Club + National':'Club football'}</span>
        <h1 className="my-1 [overflow-wrap:anywhere] text-2xl font-bold text-heading">{t.name}</h1>
        <p className="text-xs text-muted">Started {t.combinedStart??label(t.start)}{t.parent?' · Branched at save '+t.parent.revision:''}</p>
        {simulation?.state.options.eloPolicy&&<a className="text-xs text-accent-ink hover:underline" href="#elo-checkpoint" onClick={event=>{
          event.preventDefault();navigate('Timeline');requestAnimationFrame(()=>document.getElementById('elo-checkpoint')?.focus());
        }}>Next Elo update · {nextRatingBoundary(t.date)} →</a>}
        {combined&&<p className="text-xs text-muted">Club data snapshot · {label(t.start)}{t.combinedStart!==t.start?(simulation?.state.options.historicalCutoff?' · Verified history only':' · Simulated lead-in'):''}</p>}
      </div>
      {simulation?<nav className="mode-switch" aria-label="Shared calendar views">
        <button className="fm-btn" aria-pressed={tab==='Timeline'} onClick={()=>navigate('Timeline')}>Season timeline</button>
        {combined&&<button className="fm-btn" aria-pressed={nationalView} onClick={()=>navigate('National')}>National competitions</button>}
        {combined&&<button className="fm-btn" aria-pressed={!nationalView&&tab!=='Timeline'} onClick={()=>navigate('Table')}>Club competitions</button>}
      </nav>:packs.some(p=>hasFormat(p.competition,p.start,legacy))?<button className="fm-btn fm-btn-primary" onClick={()=>act({type:'begin'})}>Start simulation</button>:
        <p className="max-w-xs text-xs text-muted">Historical preview · Edit results and explore clubs. No season rules are available for this selection.</p>}
    </div>
    {linked.length>0 && <p className="text-sm text-amber-ink">Start simulation will also load {linked.join(', ')} in the background for cup entry and progression.</p>}
    {invalidated>0 && <p role="status" className="text-amber-ink">The changed result removed {invalidated} dependent match records from this timeline.</p>}
    {legacy && <p className="text-xs text-amber-ink">This save uses {family} rules. Start a new timeline for expanded competitions.</p>}
    {simulation&&<CalendarControls state={simulation.state} first={fixtures?.shown[0]} act={act} combined={combined}
      rollover={hasFormat(code,t.start,legacy)?()=>act({type:'rollover',competition:code}):undefined}/>}
    <div id="competition-detail" className="grid min-w-0 gap-3" tabIndex={-1}>
    {nationalView&&t.calendar?<CombinedNationalView key={game?.id??''} calendar={t.calendar} loadHistory={loadWorkshop} date={t.date} game={game}/>:<>
    {(!combined||tab!=='Timeline')&&<div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-0 flex-1 basis-52 items-center gap-2">
        <CompetitionLogo code={code} size={32}/>
        <select aria-label="Competition" className="fm-control min-w-0 w-0 grow" value={code}
          onChange={e=>{navigate(inTimeline?'Timeline':'Table',e.target.value);setLimit(24)}}>
          {packs.map(p=><option key={p.competition} value={p.competition}>{p.competition} · {p.title}</option>)}
        </select>
      </div>
      <DetailLevel entry={pack} value={level} change={level=>act({type:'level',level,competition:code})}/>
      <nav className="mode-switch" aria-label="Competition views">
        {tabs.map(name=><button key={name} className="fm-btn" aria-pressed={tab===name} onClick={()=>navigate(name)}>{name}</button>)}
      </nav>
    </div>}
    {inTimeline&&simulation&&fixtures?<SeasonTimeline state={simulation.state} fixtures={fixtures} selected={code} combined={combined}
      scope={scope} setScope={setScope} query={query} setQuery={setQuery} limit={limit} setLimit={setLimit}
      open={f=>navigate(f.national?'National':'Matches',f.national?code:f.competition,f)}/>:
    <section className="fm-panel" key={code}>
      <div className="fm-header-bar flex flex-wrap items-center justify-between gap-3 px-4">
        <div><h2 className="flex items-center gap-2 font-bold text-heading"><CompetitionLogo code={pack.competition} size={32}/>{pack.title} · {current.season}</h2>
          <p className="mt-1 text-xs text-muted">{Object.keys(current.clubs).length} clubs · {results} results · {current.season===pack.season?coverage(pack):'Simulated season'}</p>
        </div>
        {nextFixture&&tab!=='Matches'&&<button className="fm-btn" onClick={()=>navigate('Matches',code,nextFixture)}>
          Next · {nextFixture.date} · {nextFixture.home} vs {nextFixture.away} →</button>}
      </div>
      {current.warnings?.map(w=><p className="px-4 pt-2 text-xs text-amber-ink" key={w}>{w}</p>)}
      {tab==='Table' && <Table edition={current} preview={!simulation || !hasFormat(code,t.start,legacy)} openClub={id=>navigate('Clubs',code,undefined,id)}/>}
      {tab==='Matches' && <Matches key={current.season+(game?.id??'')} focus={game?.id} edition={current} detailed={level==='detailed'} act={act} playable={!!simulation} seasonal={!!simulation?.state.options.eloPolicy}/>}
      {tab==='Clubs' && <Clubs profile={profile} edition={current} state={simulation?.state} act={act} key={t.id+pack.competition+level+current.season+profile} db={db} pack={pack} packs={packs} clubs={current.clubs} settings={t.settings} version={(previousDatabase(t.database)||['c0-7','c0-9'].includes(t.database))?t.database:databaseVersion}/>}
      {tab==='History' && <WorkshopHistory kind="club" id={t.id}/>}
      {tab==='History' && <History act={act} detailed={level==='detailed'} editions={simulation?engine.history(simulation.state).filter(e=>e.competition===code):[]}/>}
    </section>}
    </>}
    </div>
  </fieldset></CrestVersion.Provider>;
}

function Table({edition:e,preview=false,openClub}:{edition:Edition;preview?:boolean;openClub?:(id:string)=>void}) {
  const [full,setFull]=useState(false);
  return <>
    {e.finalPool && <details className="p-4">
      <summary>Joint final table{e.poolWinner && ' · '+e.clubs[e.poolWinner].name}</summary>
      <Table edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:[],table:e.finalPool,movements:[]}}/>
    </details>}
    {e.champion && <p className="px-4 pt-4 font-bold text-accent-ink">{e.competition.startsWith('LVA.3.')?'Zone winner':'Champion'} · <Crest club={e.clubs[e.champion]}/> {e.clubs[e.champion]?.name}</p>}
    {!e.fixtures.length && e.competition.endsWith('.Cup') && !e.warnings?.length && <p className="p-4">Generated cup draws use available domestic divisions at the next opening date.</p>}
    {!e.fixtures.length && e.competition==='ENG.FA' && !Object.keys(e.clubs).length && <p className="p-4">The draw will be generated from the selected English divisions when simulation starts.</p>}
    {!!e.performanceSpots?.length && <p className="px-4 pt-2 text-sm">European Performance Spots · {e.performanceSpots.join(' and ')}</p>}
    {e.entries && <details className="px-4 pt-2 text-sm">
      <summary>Entry rounds {e.pots && 'and league draw pots'}</summary>
      {Object.entries(e.entries).filter(([,ids])=>ids.length).map(([slot,ids])=><p className="mt-2" key={slot}>
        <strong>{slot.split('.')[1]}</strong> · {ids.map(id=>e.clubs[id].name).join(', ')}</p>)}
      {e.pots?.map((ids,i)=><p className="mt-2" key={i}><strong>Pot {i+1}</strong> · {ids.map(id=>e.clubs[id].name).join(', ')}</p>)}
    </details>}
    {e.coefficients && <details className="px-4 pt-2 text-sm">
      <summary>Season association coefficients across all three competitions</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(e.coefficients.associations).sort((a,b)=>b[1]-a[1]).map(([host,n])=>
          <span key={host}>{host} · {n.toFixed(3)}</span>)}
      </div>
    </details>}
    {e.continentalWinner && <p className="px-4 pt-2 text-sm">European playoff winner · {e.clubs[e.continentalWinner]?.name}</p>}
    {e.splits && <p className="px-4 pt-2 text-xs text-muted">Split groups · {e.splits.map(group=>group.length).join(' / ')} clubs. Positions stay within each group.</p>}
    {e.periods?.map((rows,i)=><details className="px-4 pt-2" key={i}>
      <summary>{i?'Closing':'Opening'} round standings</summary>
      <Table edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:[],table:rows,movements:[]}}/>
    </details>)}
    {e.table?.length?<div className="overflow-auto">
      <button className="fm-btn m-2 sm:hidden" aria-expanded={full} onClick={()=>setFull(!full)}>{full?'Compact table':'Full table'}</button>
      <table className={'fm-data w-full text-right text-xs sm:text-sm '+(full?'':'max-sm:[&_tr>:nth-child(n+4):nth-child(-n+8)]:hidden')}>
        <caption className="p-3 text-left text-xs text-muted">{preview?'Provisional order by points, goal difference and goals scored.':'Standings'} Point adjustments are included.</caption>
        <thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts'].map((h,i)=><th scope="col" className={i===1?'text-left':''} key={h}>{h}</th>)}</tr></thead>
        <tbody>{e.table.map((row,i)=><tr key={row.club} className={i && e.splits?.some(group=>group.includes(row.club) && !group.includes(e.table![i-1].club))?'border-t-2 border-accent':undefined}>
          <td className="text-muted">{e.competition==='SCO.LeagueCup'?String.fromCharCode(65+Math.floor(i/5))+(1+i%5):i+1}</td><th scope="row" className="min-w-32 text-left"><span className="text-xs font-semibold normal-case text-heading sm:text-sm">
            <span className="flex items-center gap-2">
              <Crest club={e.clubs[row.club]}/>
              {openClub?<button className="min-w-0 text-left hover:underline [overflow-wrap:anywhere]" onClick={()=>openClub(row.club)}>{e.clubs[row.club]?.name}</button>:e.clubs[row.club]?.name}
            </span>
          </span>
          {e.champion===row.club&&<small className="block text-amber-ink">Winner</small>}
          {e.movements.filter(m=>m.club===row.club).map(m=><small key={m.kind+m.target} className={'block normal-case '+(m.kind==='relegation'?'text-red-ink':'text-accent-ink')}>{m.kind} → {m.target}</small>)}</th>
          {[row.played,row.won,row.drawn,row.lost,row.gf,row.ga,row.gd].map((n,j)=><td key={j}>{n}</td>)}
          <td className="font-bold text-accent-ink">{row.points}{row.adjustment!==0 && <small className="ml-1 text-amber-ink">({row.adjustment})</small>}</td>
        </tr>)}</tbody>
      </table>
    </div>:!!Object.keys(e.clubs).length && <p className="p-4">No league table is available for this edition. See Clubs for the recorded participants.</p>}
    {e.transfers?.map(route=><p className="border-t border-line p-3" key={route.club+route.target+route.stage}>
      {e.clubs[route.club]?.name??route.club} → {route.target} · {route.stage}</p>)}
    {e.movements.map(m=><p className="border-t border-line p-3" key={m.club+m.kind+m.target}>
      {e.clubs[m.club]?.name??m.club} · {m.kind} → {m.target}{m.entry && ' · '+m.entry.split('.')[1]}</p>)}
  </>;
}

function History({editions,act,detailed}:{editions:Edition[];act:Act;detailed:boolean}) {
  const [selected,setSelected]=useState('');
  if(!editions.length) return <p className="p-4">Completed seasons will appear here.</p>;
  return <>{editions.map(e=><div key={seasonId(e.competition,e.season)} className="border-b border-line">
    <button className="fm-btn m-3" aria-expanded={selected===e.season} onClick={()=>setSelected(selected===e.season?'':e.season)}>
      <CompetitionLogo code={e.competition} size={20}/>{e.season} {e.champion && <><Crest club={e.clubs[e.champion]}/>{e.clubs[e.champion]?.name}</>}</button>
    {selected===e.season && <>
      <p className="px-4 text-xs text-amber-ink">Editing an earlier season recalculates dependent results and places. Branch first to keep both histories.</p>
      <Table edition={e}/>
      <Matches edition={e} detailed={detailed} playable={false} act={action=>{
        if(action.type==='edit') act({...action,season:e.season});
      }}/>
    </>}
  </div>)}</>;
}

export function ScoreEditor({fixture:f,first,save,cancel}:{fixture:Fixture;first?:Score;save:(s:Score)=>void;cancel:()=>void}) {
  const score=f.score!;
  const [hg,setHome]=useState(String(score.hg));
  const [ag,setAway]=useState(String(score.ag));
  const tied=f.deciding && !f.drawWinner && Number(hg)-Number(ag)+(first?first.ag-first.hg:0)===0;
  const [error,setError]=useState('');
  return <form className="flex flex-wrap justify-center gap-2 py-2" onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const next:Score={hg:Number(hg),ag:Number(ag)};
    const unchanged=next.hg===score.hg && next.ag===score.ag;
    if (unchanged && score.regulation) next.regulation=score.regulation;
    if(tied) {
      const h=data.get('homeKicks'), a=data.get('awayKicks');
      if(h || a){
        if(!h || !a || Number(h)===Number(a)) {
          setError('Enter two different shootout scores or leave both blank.');
          return;
        }
        next.kicks=[Number(h),Number(a)];
      }
    }
    if (unchanged && String(next.kicks)===String(score.kicks)) return cancel();
    save(next);
  }}>
    <input type="number" inputMode="numeric" name="hg" aria-label="Home goals" className="fm-control w-20"
      min={0} max={99} required value={hg} onChange={e=>{setHome(e.target.value);setError('')}}/>
    <input type="number" inputMode="numeric" name="ag" aria-label="Away goals" className="fm-control w-20"
      min={0} max={99} required value={ag} onChange={e=>{setAway(e.target.value);setError('')}}/>
    {tied && <fieldset className="w-full space-x-2">
      <legend className="mb-1 w-full text-xs text-muted">Shootout · Leave both blank to simulate</legend>
      {['homeKicks','awayKicks'].map((name,i)=><input key={name} name={name} type="number"
        aria-label={i?'Away shootout goals':'Home shootout goals'} inputMode="numeric" min={0} max={99}
        className="fm-control w-20" defaultValue={score.kicks?.[i]} onChange={()=>setError('')}/>)}
    </fieldset>}
    {error && <p role="alert" className="w-full text-red-ink">{error}</p>}
    <button className="fm-btn fm-btn-primary">Save score</button>
    <button type="button" className="fm-btn" onClick={cancel}>Cancel</button>
  </form>;
}

export function Matches({edition:e,detailed,act,playable,seasonal=false,focus}:{focus?:string;edition:Edition;detailed:boolean;act?:Act;playable:boolean;seasonal?:boolean}) {
  const [editing,setEditing]=useState('');
  const [filter,setFilter]=useState('all');
  const [limit,setLimit]=useState(40);
  const [team,setTeam]=useState('');
  const [single,setSingle]=useState(focus);
  const legs=useMemo(()=>new Map(e.fixtures.map(g=>[g.id,g])),[e.fixtures]);
  const focused=single&&legs.has(single);
  const matches=e.fixtures.filter(f=>!f.historicalUnknown||f.publishedDate).filter(f=>!focused||f.id===single).filter(f=>!team||f.home===team||f.away===team)
    .filter(f=>filter==='all'||(filter==='upcoming'?!f.score:filter==='played'?f.score:f.source==='edited'))
    .sort((a,b)=>Number(!!a.score)-Number(!!b.score) || (a.date??'').localeCompare(b.date??'')*(a.score?-1:1));
  return <div className="p-3">
    {focused?<button className="fm-btn mb-2" onClick={()=>setSingle(undefined)}>Show all matches</button>:<div className="flex flex-wrap items-baseline gap-2">
    <select className="fm-control" aria-label="Filter by club" value={team} onChange={event=>{setTeam(event.target.value);setLimit(40)}}>
      <option value="">All clubs</option>
      {Object.values(e.clubs).sort((a,b)=>a.name.localeCompare(b.name)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
    <select aria-label="Match filter" className="fm-control mb-2" value={filter} onChange={event=>{setFilter(event.target.value);setLimit(40)}}>
      <option value="all">All matches</option><option value="played">Results</option><option value="upcoming">Upcoming</option><option value="edits">Edited results</option>
    </select>
    <span className="text-xs text-muted" role="status">{matches.length} fixtures</span></div>}
    {e.fixtures.some(f=>f.historicalUnknown)&&<p className="mb-2 text-xs text-muted">Historical fixture information is incomplete. Unsourced pairings and dates are hidden; missing results remain unknown.</p>}
    {seasonal&&playable&&matches.some(m=>!m.score)&&<p className="mb-2 text-xs text-amber-ink">Playing a match advances every competition through that date.</p>}
    {!matches.length && <p className="py-2">No matching fixtures available.</p>}
    {matches.slice(0,limit).map(f=>{
      const first=f.firstLeg?legs.get(f.firstLeg)?.score:undefined;
      const blocked=!!f.firstLeg && !first;
      return <div className="border-t border-line py-3 text-center" key={f.id}>
      <p className="mb-1 text-xs text-muted">{f.date??'Date unknown'}{f.originalDate && ' (moved from '+f.originalDate+')'} · {f.counts?f.source:'Annulled'} {f.stage && '· '+f.stage}{f.leg && (f.leg===2 || !f.deciding) ? ' · Leg '+f.leg : ''}</p>
      <div className="match-pair club-pair">
        <span className="club-side home-side"><span>{e.clubs[f.home]?.name}</span><Crest club={e.clubs[f.home]}/></span>
        <span className="font-bold text-heading">{f.score?f.score.hg+' – '+f.score.ag:f.historicalUnknown?'Unknown':'vs'}{f.score?.kicks && ' ('+f.score.kicks.join('–')+' pens)'}</span>
        <span className="club-side"><Crest club={e.clubs[f.away]}/><span>{e.clubs[f.away]?.name}</span></span>
      </div>
      {f.score?.regulation && <p className="text-xs text-muted">After extra time · 90 min {f.score.regulation.join(' – ')}</p>}
      {first && f.score && <p className="text-xs font-semibold">Aggregate {first.ag+f.score.hg} – {first.hg+f.score.ag}</p>}
      {f.drawWinner && <p className="text-xs text-muted">{e.clubs[f.drawWinner]?.name} advances if level{f.noExtraTime?' on aggregate':' after extra time'}.</p>}
      {f.winner && <p className="text-xs text-accent-ink">Tie winner · {e.clubs[f.winner]?.name}</p>}
      {detailed && f.detail && <p className="mt-1 text-xs text-muted">Possession {f.detail.possession}% · xG {f.detail.xg.join(' – ')}</p>}
      {f.players&&<MatchSheets report={f.players} names={e.clubs}/>}
      {detailed&&f.score&&!f.players&&<p className="text-xs text-muted">Team-level result · No individual match report available.</p>}
      {act && f.counts && !f.historicalUnknown && (f.score?editing===f.id?
        <ScoreEditor fixture={f} first={first} cancel={()=>setEditing('')} save={score=>{act({type:'edit',competition:e.competition,match:f.id,score});setEditing('')}}/>:
        <button className="fm-btn mt-2" onClick={()=>setEditing(f.id)}>Edit result</button>:
        playable && (blocked?<p className="mt-2 text-xs text-muted">Play the first leg before the return match.</p>:<button className="fm-btn mt-2" onClick={()=>act({type:'simulate',competition:e.competition,match:f.id})} title={seasonal?'Advance all competitions through this fixture date':undefined}>Play match</button>))}
    </div>})}
    {limit<matches.length && <button className="fm-btn w-full" onClick={()=>setLimit(limit+40)}>Show more matches</button>}
  </div>;
}

export function rating(c:Club,p:Pack) {
  if(c.elo!==null) return c.elo+' · '+(c.eloSource==='archive_snapshot'?'Archive snapshot · timing uncertain':'ClubElo'+(c.eloMarker?' · provisional':''))+' · '+c.eloDate;
  const info=c.profile;
  if(info?.datedScaleEstimate!=null) return info.datedScaleEstimate+' · calibrated estimate · '+info.elofootballDate;
  if(info?.seasonScaleEstimate!=null) return info.seasonScaleEstimate+' · seasonal estimate';
  if(info?.simulationSeed!=null) return info.simulationSeed+' · low confidence · '+
    (info.seedMethod==='tier_prior_only'?'league prior':'results-adjusted prior');
  if(p.estimates[c.id]!=null) return p.estimates[c.id]+' · C0 estimate';
  return c.estimate!=null?'Missing rating · simulation estimate '+c.estimate:'Missing rating';
}

function SquadLists({data}:{data:Squad}) {
  const senior=data.seniorRegistrations, game=data.gameDatabase;
  const [query,setQuery]=useState('');
  const matches=(p:{player:string})=>p.player.toLowerCase().includes(query.trim().toLowerCase());
  const registrations=senior?.players.filter(matches)??[];
  const reference=game?.players.filter(matches)??[];
  return <div className="mt-3 space-y-2 text-xs">
    <p className="text-muted">Historical sources for {data.start} · Registration at the start is unverified. Lists may overlap.</p>
    <input type="search" aria-label="Search squad lists" placeholder="Find a player" className="fm-control w-full"
      value={query} onChange={e=>setQuery(e.target.value)}/>
    {!registrations.length&&!reference.length&&<p role="status">No matching players.</p>}
    {senior && <>
      <strong>Premier League senior list · {senior.date} · {senior.players.length} players</strong>
      <ul className="grid gap-1 sm:grid-cols-2">{registrations.map((p,i)=>
        <li className="rounded bg-inset p-2" key={i}>{p.player}{p.homegrown?' · Homegrown':''}</li>)}</ul>
    </>}
    {game && <details open={!senior||!!query}>
      <summary className="cursor-pointer font-semibold">FC26 reference · {game.date} · {game.players.length} players</summary>
      <ul className="mt-2 grid gap-1 sm:grid-cols-2">{reference.map(p=>
        <li className="rounded bg-inset p-2" key={p.id}><strong>{p.player}</strong> · {p.positions}
          <span className="block text-muted">{p.nationality} · {p.birthDate}</span></li>)}</ul>
    </details>}
  </div>;
}

function Clubs({db,pack,packs,clubs,settings,state,act,version,profile,edition}:{profile:string;edition:Edition;state?:State;act:Act;db:ClubDatabase;pack:Pack;packs:Pack[];clubs:Record<string,Club>;settings:Settings;version:string}) {
  const [manager,manage]=useState('')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState(profile)
  const [open,setOpen]=useState<{club:Club;kind:'squad'|'observations'}>();
  const [data,setData]=useState<Evidence|Squad>();
  const [error,setError]=useState('');
  const [attempt,retry]=useState(0);
  const detailed=settings[pack.competition]==='detailed';
  const index=useMemo(()=>detailed?evidenceIndex(pack,packs):pack,[pack,packs,detailed]);
  function toggle(club:Club,kind:'squad'|'observations') {
    setData(undefined);setError('');
    setOpen(open?.club.id===club.id && open.kind===kind?undefined:{club,kind});
  }
  useEffect(()=>{
    if(!open || !detailed) return;
    let active=true;
    const request=open.kind==='squad'?db.squad(pack.start,open.club,pack.competition,settings,version):
      db.evidence(index,open.club.id,settings,version);
    request.then(d=>{if(active)setData(d)},e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  },[db,index,open,settings,pack,detailed,attempt,version]);
  const lookup=useMemo(()=>ratingLookup(state?.ratingHistory),[state?.ratingHistory]);
  const sorted=useMemo(()=>Object.values(clubs).sort((a,b)=>a.name.localeCompare(b.name)),[clubs]);
  const clubDetails=useMemo(()=>new Set(index.details),[index]);
  return <div className="p-4">
    <p className="mb-2 text-xs text-muted">Opening ratings · {pack.start} · {detailed?'Observations may overlap across sources, are incomplete and do not verify registration.':'Background mode skips player data. Switch to Detailed to see available squads.'} Crest dates unverified.</p>
    <div className="mb-3 flex flex-wrap gap-2">
      {selected?<button className="fm-btn" onClick={()=>setSelected('')}>All clubs</button>:
      <input className="fm-control grow" type="search" placeholder="Search clubs" aria-label="Search clubs" value={query} onChange={event=>setQuery(event.target.value)}/>}
    </div>
    {!selected&&!sorted.some(c=>c.name.toLowerCase().includes(query.trim().toLowerCase()))&&<p>No clubs found.</p>}
    {sorted.filter(c=>selected?c.id===selected:c.name.toLowerCase().includes(query.trim().toLowerCase())).map(c=><div key={c.id} className="border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2"><Crest club={c} size={36}/><div className="min-w-0 [overflow-wrap:anywhere]"><strong>{c.name}</strong> · {c.association}
          <p className="text-xs text-muted">{rating(c,pack)}</p>
          {state?.options.eloPolicy&&<p className="text-xs font-semibold text-accent-ink">Simulation Elo · {lookup(c,state.date).toFixed(1)}</p>}
          {c.profile?.identityReview && <p className="text-xs">Club identity under review</p>}
          {detailed && <p className="text-xs text-muted">{c.profile?.squad==='senior'?'Dated senior list':
            c.profile?.squad?'Game reference only':'No dated squad available'}</p>}
        </div></div>
        {!selected&&<button className="fm-btn" onClick={()=>{setSelected(c.id);document.getElementById('competition-detail')?.focus()}}>View record</button>}
        {detailed&&state&&<TeamButton open={manager===c.id} toggle={()=>manage(manager===c.id?'':c.id)}/>}
        {detailed && c.profile?.squad && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='squad'} onClick={()=>toggle(c,'squad')}>Squad</button>}
        {detailed && clubDetails.has(c.id) && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='observations'} onClick={()=>toggle(c,'observations')}>Player observations</button>}
      </div>
      {selected===c.id&&<ClubRecord id={c.id} state={state} current={edition}/>}
      {state&&detailed&&manager===c.id&&<ClubEditor index={index} club={c} db={db} state={state} pack={pack} settings={settings} act={act} version={version}/>}
      {open?.club.id===c.id && (error?<div role="alert" className="mt-2 flex flex-wrap items-center gap-2">
        {error}<button className="fm-btn" onClick={()=>{setError('');retry(n=>n+1)}}>Retry player data</button>
      </div>:data?.club===c.id?
        'evidence' in data?<ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">{data.evidence.map((p,i)=><li key={i}>{p.player} · {p.lastSeen} · {p.source}{p.laterMove?' · Move reported':''}</li>)}</ul>:
        <SquadLists data={data}/>:<p role="status">Loading player data…</p>)}
    </div>)}
  </div>;
}

function ClubEditor({index,club,db,state,pack,settings,act,version}:{index:ReturnType<typeof evidenceIndex>;club:Club;db:ClubDatabase;state:State;pack:Pack;settings:Settings;act:Act;version:string}){
  const coach=state.options.coaching
  const selected=coach?.teams[club.id]
  const realOnly=state.options.realRosters!==undefined
  const [data,set]=useState<Squad|Evidence|null>()
  const [error,setError]=useState('')
  const [attempt,retry]=useState(0)
  const available=club.profile?.squad||index.details.includes(club.id)
  useEffect(()=>{
    if(realOnly||selected||!available)return
    let live=true
    const request=club.profile?.squad?db.squad(pack.start,club,pack.competition,settings,version):
      db.evidence(index,club.id,settings,version)
    request.then(v=>{if(live)set(v)},e=>{if(live)setError(e.message)})
    return ()=>{live=false}
  },[club,db,pack,settings,selected,index,available,attempt,version,realOnly])
  const history=useMemo(()=>clubHistory(state,club.id),[state,club.id])
  const roster=useMemo(()=>realOnly?state.options.realRosters![club.id]??[]:selected?.roster??(data&&'evidence' in data?observedPlayers(data):referencePlayers(club.id,data??undefined)),[selected,data,club.id,realOnly,state.options.realRosters])
  if(!realOnly&&!selected&&error)return <div role="alert" className="mt-2 flex flex-wrap items-center gap-2">
    {error}
    <button className="fm-btn" onClick={()=>{setError('');retry(n=>n+1)}}>Retry squad</button>
    <button className="fm-btn" onClick={()=>{setError('');set(null)}}>Use generated players</button>
  </div>
  if(!realOnly&&!selected&&available&&data===undefined)return <p role="status">Loading squad…</p>
  const source=realOnly?'Dated real player identities and recorded positions · rating estimates · registration unverified. No generated players. Missing squads use team-level simulation.':roster.length?'Dated reference players · registration unverified. Ratings and missing positions are estimated.':
    'No usable squad data. Generated players will cover all positions.'
  return <div className="mt-3 max-w-2xl">
    <TeamEditor club extended={!!state.options.extendedShapes} adaptive={state.options.gridPolicy==='adaptive-v1'} naturalOnly={!!state.options.naturalPositions} realOnly={realOnly} id={club.id} name={club.name} roster={roster} year={Number(state.date.slice(0,4))} {...history}
      enabled={!!coach?.enabled} saved={selected?.inactive?undefined:selected?.plan}
      note={source+' Save an automatic or manual team plan to simulate lineups in detailed competitions.'} save={(enabled,plan)=>act({type:'manage',club:club.id,enabled,selection:plan?{plan,roster}:undefined})}/>
  </div>
}

function ClubRecord({id,state,current}:{id:string;state?:State;current:Edition}) {
  const rows=useMemo(()=>(state?.editions??[current]).filter(e=>e.clubs[id]).map(e=>{
    const record={key:seasonId(e.competition,e.season),name:e.season+' · '+e.competition,played:0,won:0,drawn:0,lost:0,gf:0,ga:0};
    for(const f of e.fixtures){
      if(!f.counts||!f.score||(f.home!==id&&f.away!==id))continue;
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
  }).sort((a,b)=>b.name.localeCompare(a.name)),[id,state,current]);
  return <section className="mt-3 rounded-lg bg-inset p-3">
    <h3 className="font-bold">Season record</h3>
    <p className="text-xs text-muted">Recorded and simulated results across loaded competitions. Level scores count as draws, including shootouts.</p>
    <EditionRecords rows={rows}/>
  </section>;
}
