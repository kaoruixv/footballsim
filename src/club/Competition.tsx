import {ClubBracket,knockout,visibleFixture} from './ClubBracket'
import {ROW_STYLE} from '../components/GroupStandingsCard'
import {HeadToHead,rowOutcome,StandingsLegend} from './StandingsPresentation'
import {CompetitionLogo} from '../components/CompetitionLogo'
import {EditionRecords} from '../components/EditionRecords'
import {Workshop,WorkshopHistory} from '../workshop/Entry'
import {deferredView} from '../components/deferredView';
import {useEffect, useMemo, useState} from 'react';
import {TeamButton,TeamEditor} from '../components/TeamEditor'
import {observedPlayers,referencePlayers} from '../engine/club/players'
import {clubHistory} from '../engine/club/coaching'
import {current as currentEdition,leaguePhases,competitionProgress,seasonBoundary,type State} from '../engine/club'
import {ArrowLeft, GitBranch, Trophy, CalendarDays, ChartNoAxesColumnIncreasing, Archive, SlidersHorizontal, Globe2} from 'lucide-react';
import {ClubFixtureCard,ClubMatchCentre} from './ClubMatch';
import {clubMatchStats} from '../engine/club/report';
import {recentForm} from './recentForm';
import {reachableShootout} from '../engine/shootout';
import {playerTotals} from '../engine/management';
import './clubShell.css';
import {DetailLevel, coverage, label} from './Selection';
import {engine, hasFormat, requiredBackground, seasonBackground, rulesFamily, view, preview as previewEdition} from './bridge';
import {databaseVersion, previousDatabase, evidenceIndex, type ClubDatabase} from './database';
import type {ClubView} from './calendarView';
import type {change, Timeline} from './saves';
import {seasonId, type Club, type Edition, type Evidence, type Squad, type Fixture, type Pack, type Score, type Settings} from './contract';
import {CalendarControls, schedule, type ScheduledGame} from './CalendarControls';
import {Crest,CrestVersion} from './Crest';
import {SeasonActions} from './SeasonActions'
import {SeasonTimeline} from './SeasonTimeline';
import {ClubRankings,LeagueAccess} from './Coefficients';
import {ClubSettings} from './ClubSettings';
import {competitionLabel,coefficientView,positionSnapshots,tableMarks,seasonYear,seasonLabel} from './tableInsights';

type Action = Parameters<typeof change>[1];
type Act = (action:Action)=>void;
type Props = {modes:React.ReactNode;national?:import('../types').TimelineState;timelineId?:string;timeline:ClubView;openNational:(edition?:string)=>void;closeNational:()=>void;nationalContent?:React.ReactNode;playNational:(competition:string,match:string)=>void;loadWorkshop:(show:(source:Timeline)=>void)=>void;db:ClubDatabase;busy:boolean;back:()=>void;fork:(name:string)=>void;act:Act};
const tabs=['Overview','Table','Matches','Clubs','Stats','History'] as const;
const CombinedNationalView=deferredView(()=>import('./CombinedNationalView').then(module=>module.CombinedNationalView));

export function Competition({modes,national,timelineId,timeline:t,openNational,closeNational,nationalContent,playNational,loadWorkshop,db,busy,back,fork,act}:Props) {
  const {packs,simulation}=t.snapshot;
  const family=rulesFamily(simulation);
  const legacy=family==='C4'?'c4':family==='C3B'?'c3b':family==='C2';
  const [code,setCode]=useState(()=>(packs.find(p=>hasFormat(p.competition,p.start,legacy))??packs[0]).competition);
  const [workshop,setWorkshop]=useState<Timeline>()
  type Tab=typeof tabs[number]|'Timeline'|'National'|'FullNational'|'Rankings'|'Settings';
  const [returnTab,setReturnTab]=useState<Tab>('Overview');
  const [tab,setTab]=useState<Tab>(simulation&&t.calendar?'Timeline':'Overview');
  const [game,setGame]=useState<ScheduledGame>();
  const [profile,setProfile]=useState('');
  const [scope,setScope]=useState('all');
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(24);
  const inTimeline=tab==='Timeline';
  const fixtures=useMemo(()=>simulation?schedule(simulation.state,t.calendar,code,inTimeline?scope:'all',
    inTimeline?query:'',inTimeline?limit:1):undefined,[simulation,t.calendar,code,inTimeline,scope,query,limit]);
  function navigate(to:Tab,competition=code,fixture?:ScheduledGame,club='') {
    if(nationalContent&&to!=='FullNational')closeNational();
    setGame(fixture);
    setProfile(club);
    setCode(competition);
    setTab(to);
    if(fixture||club)requestAnimationFrame(()=>document.getElementById('competition-detail')?.focus());
  }
  const nationalView=tab==='National';
  const fullNational=tab==='FullNational';
  useEffect(()=>{if(fullNational&&!nationalContent&&!busy)setTab(returnTab)},[fullNational,nationalContent,busy,returnTab]);
  const showNational=(edition?:string)=>{if(fullNational)return;setReturnTab(tab==='National'?'National':'Overview');setTab('FullNational');openNational(edition)};
  const [branchName,setBranchName]=useState('');
  const pack=packs.find(p=>p.competition===code)!;
  const current=useMemo(()=>view(t.snapshot,pack),[t.snapshot,pack]);
  const openFixture=(f:Fixture)=>navigate('Matches',code,{id:f.id,date:f.date??t.date,competition:code,title:pack.title,
    home:current.clubs[f.home]?.name??'',away:current.clubs[f.away]?.name??'',national:false,projected:false})
  const coefficients=useMemo(()=>tab==='Overview'||tab==='Table'||tab==='Clubs'||tab==='History'?coefficientView(packs,simulation?.state):undefined,[packs,simulation,tab]);
  const results=useMemo(()=>current.fixtures.reduce((n,f)=>n+Number(!!f.score),0),[current]);
  const level=t.settings[code];
  const invalidated=simulation?.state.invalidated.length??0;
  const linked=useMemo(()=>simulation?[]:Object.keys((t.database===databaseVersion?seasonBackground:requiredBackground)(t.settings,t.start)),[simulation,t.settings,t.start]);
  const nextFixture=fixtures?.nextClub;
  const nextRound=useMemo(()=>simulation?competitionProgress(currentEdition(simulation.state,code)).rounds[0]:undefined,[simulation,code]);
  const combined=!!t.combinedStart||!!t.calendar;
  if(workshop)return <Workshop national={workshop.national?.world??national} timelineId={combined?undefined:timelineId} club={workshop} close={()=>setWorkshop(undefined)}/>
  const hubView=!['Timeline','National','FullNational','Rankings','Settings'].includes(tab);
  return <CrestVersion.Provider value={t.database}><fieldset disabled={busy} className="club-shell min-w-0">
    <nav className="club-nav" aria-label="Club navigation">
      <div className="club-nav-heading">CLUB FOOTBALL</div>
      <button className="club-nav-item" aria-current={hubView&&tab!=='History'?'page':undefined} onClick={()=>navigate('Overview')}><Trophy size={17}/><span>Club competitions</span></button>
      {simulation&&<button className="club-nav-item" aria-current={inTimeline?'page':undefined} onClick={()=>navigate('Timeline')}><CalendarDays size={17}/><span>Season timeline</span></button>}
      {combined&&<button className="club-nav-item" aria-current={fullNational?'page':undefined} onClick={()=>showNational()}><Globe2 size={17}/><span>National competitions</span></button>}
      {combined&&<button className="club-nav-item" aria-current={nationalView?'page':undefined} onClick={()=>navigate('National')}><Globe2 size={17}/><span>National calendar</span></button>}
      <button className="club-nav-item" aria-current={tab==='Rankings'?'page':undefined} onClick={()=>navigate('Rankings')}><ChartNoAxesColumnIncreasing size={17}/><span>UEFA coefficients</span></button>
      <div className="club-nav-heading">RECORDS & RULES</div>
      <button className="club-nav-item" aria-current={tab==='History'?'page':undefined} onClick={()=>navigate('History')}><Archive size={17}/><span>Archive & trophies</span></button>
      <button className="club-nav-item" aria-current={tab==='Settings'?'page':undefined} onClick={()=>navigate('Settings')}><SlidersHorizontal size={17}/><span>Settings</span></button>
      <button className="club-nav-item" onClick={()=>combined?loadWorkshop(setWorkshop):setWorkshop(t)}><Trophy size={17}/><span>Competition Workshop</span></button>
    </nav>
    <div className="club-main grid min-w-0 gap-3">
    <div className="timeline-tools flex flex-wrap items-center gap-2">
      <button className="fm-btn" onClick={back}><ArrowLeft size={15}/>{combined?'Shared timelines':'Club timelines'}</button>
      <details className="fm-disclosure">
        <summary>Switch mode</summary>
        <div className="mt-2">{modes}</div>
      </details>
      <span className="ml-auto text-xs text-muted" role="status">Saved · Revision {t.revision}</span>
      {tab!=='Settings'&&!fullNational&&<details className="fm-disclosure">
        <summary>Branch timeline</summary>
        <form className="mt-2 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();if(branchName.trim())fork(branchName.trim())}}>
          <input className="fm-control" required maxLength={64} aria-label="Branch name" placeholder="Branch name" value={branchName} onChange={e=>setBranchName(e.target.value)}/>
          <button className="fm-btn" disabled={!branchName.trim()}><GitBranch size={16}/>Save as new timeline</button>
        </form>
      </details>}
    </div>
    <div className="fm-panel calendar-head club-heading flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <span aria-live="polite" className="text-xs font-bold uppercase tracking-wider text-accent-ink">{t.date} · {combined?'Club + National':'Club football'}</span>
        <h1 className="my-1 [overflow-wrap:anywhere] text-2xl font-bold text-heading">{t.name}</h1>
        <p className="text-xs text-muted">Started {t.combinedStart??label(t.start)}{t.parent?' · Branched at save '+t.parent.revision:''}</p>
        {combined&&<p className="text-xs text-muted">Club data snapshot · {label(t.start)}{t.combinedStart!==t.start?(simulation?.state.options.historicalCutoff?' · Verified history only':' · Simulated lead-in'):''}</p>}
      </div>
      {!simulation&&(packs.some(p=>hasFormat(p.competition,p.start,legacy))?<button className="fm-btn fm-btn-primary" onClick={()=>act({type:'begin'})}>Start simulation</button>:
        <p className="max-w-xs text-xs text-muted">Historical preview · Edit results and explore clubs. No season rules are available for this selection.</p>)}
    </div>
    {linked.length>0 && <p className="text-sm text-amber-ink">Start simulation will also load {linked.length>20?linked.length+' competitions':linked.join(', ')} for cup entry and progression, including lower-tier club pools.</p>}
    {invalidated>0 && <p role="status" className="text-amber-ink">The changed result removed {invalidated} dependent match records from this timeline.</p>}
    {legacy && <p className="text-xs text-amber-ink">This save uses {family} rules. Start a new timeline for expanded competitions.</p>}
    {simulation&&tab!=='Settings'&&!fullNational&&<CalendarControls state={simulation.state} first={fixtures?.shown[0]} act={act} combined={combined} seasonBoundary={hasFormat(code,t.start,legacy)?seasonBoundary(current):undefined}
      rollover={hasFormat(code,t.start,legacy)?()=>act({type:'advanceSeason',competition:code,season:current.season}):undefined}/>}
    <div id="competition-detail" className="grid min-w-0 gap-3" tabIndex={-1}>
    {fullNational?nationalContent??<p className="p-4 text-muted">Opening national competitions…</p>:tab==='Rankings'?<ClubRankings packs={packs} state={simulation?.state} open={(competition,club)=>navigate('Clubs',competition,undefined,club)}/>:
    tab==='Settings'?<ClubSettings timeline={t} fork={fork} change={(competition,level)=>act({type:'level',level,competition})}/>:
    nationalView&&t.calendar?<CombinedNationalView key={game?.id??''} calendar={t.calendar} loadHistory={loadWorkshop} date={t.date} game={game} openCompetition={showNational} playMatch={playNational} playThrough={through=>act({type:'advance',through})}/>:<>
    {(!combined||tab!=='Timeline')&&<div className="club-picker flex min-w-0 flex-wrap items-center gap-2">
      {hubView&&<div className="club-shortcuts">{packs.slice(0,6).map(p=><button className="fm-btn" key={p.competition} aria-pressed={code===p.competition} onClick={()=>navigate('Overview',p.competition)}>{p.title}</button>)}</div>}
      <div className="flex min-w-0 flex-1 basis-52 items-center gap-2">
      <CompetitionLogo code={code} size={32}/>
      <select aria-label="Competition" className="fm-control min-w-0 w-0 grow" value={code}
        onChange={e=>{navigate(inTimeline?'Timeline':'Table',e.target.value);setLimit(24)}}>
        {Array.from(new Set(packs.map(p=>p.competition.split('.')[0]))).map(association=><optgroup key={association} label={association}>{packs.filter(p=>p.competition.startsWith(association+'.')).map(p=><option key={p.competition} value={p.competition}>{p.competition} · {p.title}</option>)}</optgroup>)}
      </select>
      </div>
      {code.startsWith('UEFA.')&&<nav aria-label="Linked UEFA competitions" className="flex flex-wrap gap-1">
        {packs.filter(p=>p.competition.startsWith('UEFA.')).map(p=><button key={p.competition} className="fm-btn"
          title={p.title} aria-pressed={code===p.competition} onClick={()=>navigate(tab,p.competition)}>
          <CompetitionLogo code={p.competition} size={20}/>{competitionLabel(p.competition)}
        </button>)}
      </nav>}
      {level==='database-only'?<span className="text-sm">Database only</span>:<DetailLevel entry={pack} value={level} change={level=>act({type:'level',level,competition:code})}/>}
      {!inTimeline&&<nav className="mode-switch club-view-tabs" aria-label="Competition views">
        {tabs.map(name=><button key={name} className="fm-btn" aria-pressed={tab===name} onClick={()=>navigate(name)}>{name}</button>)}
      </nav>}
    </div>}
    {inTimeline&&simulation&&fixtures?<SeasonTimeline state={simulation.state} fixtures={fixtures} selected={code} combined={combined}
      scope={scope} setScope={setScope} query={query} setQuery={setQuery} limit={limit} setLimit={setLimit}
      open={f=>navigate(f.national?'National':'Matches',f.national?code:f.competition,f)}/>:
    <section className="fm-panel" key={code}>
      <div className="fm-header-bar flex flex-wrap items-center justify-between gap-3 px-4">
        <div><h2 className="flex items-center gap-2 font-bold text-heading"><CompetitionLogo code={pack.competition} size={32}/>{pack.title} · {current.season}</h2>
          <p className="mt-1 text-xs text-muted">{Object.keys(current.clubs).length} clubs · {results} results · {current.season===pack.season?coverage(pack):'Simulated season'}</p>
        </div>
        {nextFixture&&tab!=='Matches'&&<div className="flex min-w-0 flex-wrap gap-2"><button className="fm-btn" onClick={()=>navigate('Matches',code,nextFixture)}>Next fixture · {nextFixture.date} →</button>{nextRound&&<button className="fm-btn fm-btn-primary" onClick={()=>act({type:'simulateRound',competition:code,season:current.season,group:nextRound})}>Play next round</button>}</div>}
      </div>
      {current.warnings?.filter(w=>!/Elo|Unrated clubs use separate estimates/i.test(w)).map(w=><p className="px-4 pt-2 text-xs text-amber-ink" key={w}>{w}</p>)}
      {coefficients&&(tab==='Overview'||tab==='Table')&&<LeagueAccess pack={pack} year={seasonYear(current.season)+1} state={simulation?.state} coefficients={coefficients}/>}
      {tab==='Overview'&&<div className="club-overview"><section className="min-w-0"><Table edition={current} pack={pack} packs={packs} state={simulation?.state} coefficients={coefficients} preview={!simulation || !hasFormat(code,t.start,legacy)} openClub={id=>navigate('Clubs',code,undefined,id)} limit={10}/>{current.table&&current.table.length>10&&<button className="fm-btn m-3" onClick={()=>navigate('Table')}>Full table →</button>}</section><section className="club-overview-results min-w-0 p-3"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Recent results</h3><button className="fm-btn" onClick={()=>navigate('Matches')}>All fixtures →</button></div>
        {current.fixtures.filter(f=>f.counts&&f.score&&!f.historicalUnknown).sort((a,b)=>(b.date??'').localeCompare(a.date??'')).slice(0,4).map(f=><ClubFixtureCard key={f.id} fixture={f} clubs={current.clubs} select={()=>openFixture(f)}/>)}
        {!results&&<p className="text-sm text-muted">No recorded results.</p>}</section></div>}
      {tab==='Overview'&&current.fixtures.some(knockout)&&<button className="fm-btn m-3" onClick={()=>navigate('Table')}>View bracket →</button>}
      {tab==='Stats'&&<ClubStats edition={current} state={simulation?.state}/>}
      {tab==='Table' && <Table switchCompetition={target=>navigate('Table',target)} openFixture={openFixture} edition={current} pack={pack} packs={packs} state={simulation?.state} coefficients={coefficients} preview={!simulation || !hasFormat(code,t.start,legacy)} openClub={id=>navigate('Clubs',code,undefined,id)}/>}
      {tab==='Matches'&&simulation&&<SeasonActions edition={currentEdition(simulation.state,code)} act={act}/>}
      {tab==='Matches' && <Matches key={current.season+(game?.id??'')} focus={game?.id} state={simulation?.state} edition={current} detailed={level==='detailed'} act={act} playable={!!simulation} busy={busy}/>}
      {tab==='Clubs' && <Clubs coefficients={coefficients} profile={profile} edition={current} state={simulation?.state} act={act} key={t.id+pack.competition+level+current.season+profile} db={db} pack={pack} packs={packs} clubs={current.clubs} settings={t.settings} version={(previousDatabase(t.database)||['c0-7','c0-9'].includes(t.database))?t.database:databaseVersion}/>}
      {tab==='History' && <WorkshopHistory kind="club" id={t.id}/>}
      {tab==='History' && <History act={act} detailed={level==='detailed'} pack={pack} packs={packs} state={simulation?.state} coefficients={coefficients} editions={simulation?engine.history(simulation.state).filter(e=>e.competition===code):[]}/>}
    </section>}
    </>}
    </div>
    </div>
  </fieldset></CrestVersion.Provider>;
}

function Table({switchCompetition,openFixture,phaseMarks,edition:e,preview=false,openClub,limit,pack,packs=[],state,coefficients}:{switchCompetition?:(target:string)=>void;openFixture?:(f:Fixture)=>void;phaseMarks?:ReturnType<typeof tableMarks>;edition:Edition;preview?:boolean;openClub?:(id:string)=>void;limit?:number;pack?:Pack;packs?:Pack[];state?:State;coefficients?:ReturnType<typeof coefficientView>}) {
  const [full,setFull]=useState(false);
  const phases=useMemo(()=>{
    if(!state||!pack?.tier||limit||state.options.domesticPolicy!=='selective-v1')return []
    const edition=state.editions.find(g=>g.competition===e.competition&&g.season===e.season)
    if(!edition||edition.deferred||state.settings[e.competition]==='database-only')return []
    const {completedRounds,current}=leaguePhases(edition)
    return current?[...completedRounds,current]:[]
  },[state,pack,limit,e])
  const projectedMarks=useMemo(()=>tableMarks(e,pack,packs,coefficients?.history??[],state),[e,pack,packs,coefficients,state]);
  const marks=phaseMarks??projectedMarks
  const previous=useMemo(()=>positionSnapshots(e,pack,state,true).at(-1)?.positions,[e,pack,state]);
  const form=useMemo(()=>recentForm(e.fixtures),[e.fixtures]);
  return <>
    {phases.map(phase=><details key={phase.round} className="border-b border-line p-3 text-sm">
      <summary className="cursor-pointer font-semibold">R{phase.round} · {phase.label}</summary>
      {phase.groups.map(g=>{
        const fixtures=g.fixtures.filter(f=>visibleFixture(f)&&!knockout(f))
        if(!g.table.length&&!fixtures.length)return null
        const currentGroup=phase===phases.at(-1)&&phase.label==='Split'&&!e.periods
        return <section key={g.label} className="mt-3">
          {phase.groups.length>1&&<h4 className="font-semibold">{g.label}</h4>}
          {!!g.table.length&&g.table!==e.table&&<Table edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:g.fixtures,table:g.table,movements:[]}}
            phaseMarks={currentGroup?new Map([...marks].filter(([id])=>g.clubs.includes(id))):undefined} openClub={openClub} openFixture={openFixture}/>}
          {!!fixtures.length&&<details><summary>Results and fixtures ({fixtures.length})</summary>
            <ul className="max-h-60 overflow-auto">{fixtures.map(f=><li key={f.id}>
              <button className="w-full border-b border-line p-2 text-left hover:bg-raised" data-fixture={f.id}
                onClick={()=>openFixture?.(f)}>{f.date} · {e.clubs[f.home]?.name} {f.historicalUnknown?'?':f.score?f.score.hg+'–'+f.score.ag:'v'} {e.clubs[f.away]?.name}</button>
            </li>)}</ul>
          </details>}
        </section>
      })}
      {openFixture&&<ClubBracket edition={e} fixtures={phase.groups.flatMap(g=>g.fixtures.filter(knockout))} open={openFixture}/>}
    </details>)}
    {!phases.length&&pack&&openFixture&&<ClubBracket edition={e} pack={pack} open={openFixture}
      fixtures={e.fixtures.filter(f=>knockout(f)||pack.tier===null&&((!f.stage&&!!pack.ties?.length)||!!f.stage&&f.stage!=='league'&&!f.stage.startsWith('group-')))}/>}
    {e.finalPool && !phases.length && <details className="p-4">
      <summary>Joint final table{e.poolWinner && ' · '+e.clubs[e.poolWinner].name}</summary>
      <Table edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:e.fixtures,table:e.finalPool,movements:[]}}/>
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
    {!phases.length&&e.periods?.map((rows,i)=><details className="px-4 pt-2" key={i}>
      <summary>{i?'Closing':'Opening'} round standings</summary>
      <Table edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:e.fixtures,table:rows,movements:[]}}/>
    </details>)}
    {e.table?.length?<div className="overflow-auto">
      <StandingsLegend marks={marks}/>
      <button className="fm-btn m-2 sm:hidden" aria-expanded={full} onClick={()=>setFull(!full)}>{full?'Compact table':'Full table'}</button>
      <table className={'fm-data club-standings w-full text-right text-xs sm:text-sm '+(full?'':'max-sm:[&_tr>:nth-child(n+5):nth-child(-n+9)]:hidden')}>
        <caption className="p-3 text-left text-xs text-muted">{preview?'Provisional order by points, goal difference and goals scored.':phases.length>1?'Overall standings.':'Standings.'} Point adjustments are included. Form: last five recorded competition results, oldest to latest.</caption>
        <thead><tr>{['#','Club','Route','P','W','D','L','GF','GA','GD','Pts','Form (5)'].map((h,i)=><th scope="col" className={i===1?'text-left':''} key={h}>{h}</th>)}</tr></thead>
        <tbody>{e.table.slice(0,limit??e.table.length).map((row,i)=>{
          const list=marks.get(row.club)
          const outcome=rowOutcome(list)
          return <tr key={row.club} data-zone={outcome.kind} className={ROW_STYLE[outcome.kind]+(i && e.splits?.some(group=>group.includes(row.club) && !group.includes(e.table![i-1].club))?' border-t-2 border-t-accent':'')}>
          <td className="text-muted">{e.competition==='SCO.LeagueCup'?String.fromCharCode(65+Math.floor(i/5))+(1+i%5):i+1}{previous?.[row.club]!==undefined&&<span className={'ml-1 club-position '+(previous[row.club]>i+1?'text-accent-ink':previous[row.club]<i+1?'text-red-ink':'text-muted')} title={'Position change since previous recorded match date: '+(previous[row.club]-(i+1))} aria-label={previous[row.club]>i+1?'Up '+(previous[row.club]-i-1):previous[row.club]<i+1?'Down '+(i+1-previous[row.club]):'Unchanged'}>{previous[row.club]>i+1?'↑':previous[row.club]<i+1?'↓':'–'}</span>}</td><th scope="row" className="club-table-name text-left"><span className="text-xs font-semibold normal-case text-heading sm:text-sm">
            <span className="flex items-center gap-2">
              <Crest club={e.clubs[row.club]}/>
              {openClub?<button className="min-w-0 text-left hover:underline [overflow-wrap:anywhere]" onClick={()=>openClub(row.club)}>{e.clubs[row.club]?.name}</button>:e.clubs[row.club]?.name}
            </span>
          </span>
          </th>
          <td><span className="club-inf" title={outcome.label} aria-label={outcome.label}>
            {list?.map(m=><span key={m.kind} className={'club-mark '+m.kind+(m.provisional?' provisional':'')}>{m.label}{m.provisional?'*':''}</span>)}
          </span></td>
          {[row.played,row.won,row.drawn,row.lost,row.gf,row.ga,row.gd].map((n,j)=><td key={j}>{n}</td>)}
          <td className="font-bold text-accent-ink">{row.points}</td><td><span className="club-form" aria-label={'Recent form: '+(form.get(row.club)?.map(r=>r.result).join(' ')||'unavailable')}>{Array.from({length:5-(form.get(row.club)?.length??0)},(_,i)=><span className="unknown" key={'unknown'+i} title="No recorded result">–</span>)}{form.get(row.club)?.map(r=><span className={r.result} key={r.match.id} title={(r.match.date??'Date unknown')+' · '+(e.clubs[r.opponent]?.name??r.opponent)+' · '+(r.match.home===row.club?r.match.score?.hg+'–'+r.match.score?.ag:r.match.score?.ag+'–'+r.match.score?.hg)}>{r.result}</span>)}</span></td>
        </tr>})}</tbody>
      </table>
    </div>:!!Object.keys(e.clubs).length&&!e.fixtures.some(knockout)&&!pack?.ties?.length && <p className="p-4">No league table is available for this edition. See Clubs for the recorded participants.</p>}
    {openFixture&&<HeadToHead edition={e} open={openFixture}/>}
    {e.transfers?.map(route=><p className="border-t border-line p-3" key={route.club+route.target+route.stage}>
      {e.clubs[route.club]?.name??route.club} → {switchCompetition&&packs.some(p=>p.competition===route.target)?
        <button className="text-accent-ink underline" onClick={()=>switchCompetition(route.target)}>{competitionLabel(route.target)}</button>:route.target} · {route.stage}</p>)}
    {e.movements.map(m=><p className="border-t border-line p-3" key={m.club+m.kind+m.target}>
      {e.clubs[m.club]?.name??m.club} · {m.kind} → {m.target}{m.entry && ' · '+m.entry.split('.')[1]}</p>)}
  </>;
}

function ClubStats({edition:e,state}:{edition:Edition;state?:State}){
  // Resolve background reports only when the competition Stats tab is open.
  const teams=useMemo(()=>{
    const totals=new Map<string,{games:number;possession:number;xg:number;shots:number;target:number;corners:number;yellow:number;red:number}>();
    if(state)for(const f of e.fixtures){
      const stats=clubMatchStats(f,e,state);
      if(!stats)continue;
      for(const [away,id] of [f.home,f.away].entries()){
        const row=totals.get(id)??{games:0,possession:0,xg:0,shots:0,target:0,corners:0,yellow:0,red:0};
        row.games++;
        row.possession+=away?stats.awayPossession:stats.homePossession;
        row.xg+=away?stats.awayXg:stats.homeXg;
        row.shots+=away?stats.awayShots:stats.homeShots;
        row.target+=away?stats.awayShotsOnTarget:stats.homeShotsOnTarget;
        row.corners+=away?stats.awayCorners:stats.homeCorners;
        row.yellow+=away?stats.awayYellows:stats.homeYellows;
        row.red+=away?stats.awayReds:stats.homeReds;
        totals.set(id,row);
      }
    }
    return [...totals].sort((a,b)=>b[1].xg-a[1].xg);
  },[e,state]);
  const reports=useMemo(()=>e.fixtures.flatMap(f=>f.counts&&f.score&&!f.historicalUnknown&&f.players?[f.players]:[]),[e.fixtures]);
  const rows=useMemo(()=>Object.values(e.clubs).flatMap(c=>playerTotals(c.id,reports).map(p=>({...p,club:c}))).sort((a,b)=>b.goals-a.goals||b.assists-a.assists||b.minutes-a.minutes),[e.clubs,reports]);
  return <div className="grid min-w-0 gap-3 p-3">
    {!!teams.length&&<div className="min-w-0 overflow-auto">
      <table aria-label="Simulated team statistics" className="fm-data w-full">
        <caption className="pb-2 text-left text-xs text-muted">Simulated match reports only · Average possession and cumulative totals</caption>
        <thead><tr>{['Club','Matches','Possession','xG','Shots','On target','Corners','Yellow','Red'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{teams.map(([id,r])=><tr key={id}><td>{e.clubs[id].name}</td><td>{r.games}</td>
          <td>{Math.round(r.possession/r.games)}%</td><td>{r.xg.toFixed(2)}</td><td>{r.shots}</td>
          <td>{r.target}</td><td>{r.corners}</td><td>{r.yellow}</td><td>{r.red}</td></tr>)}</tbody>
      </table>
    </div>}
    <p className="text-xs text-muted">{reports.length} matches with available player reports. Top 100 by goals. Unavailable historical data excluded.</p>
    {rows.length?<div className="overflow-auto"><table className="fm-data w-full">
      <thead><tr>{['Player','Club','Apps','Goals','Assists','Yellow','Red'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{rows.slice(0,100).map((r,i)=><tr key={r.club.id+r.name+i}><td>{r.name}</td>
        <td><span className="flex items-center gap-1"><Crest club={r.club}/>{r.club.name}</span></td>
        <td>{r.apps}</td><td>{r.goals}</td><td>{r.assists}</td><td>{r.yellow}</td><td>{r.red}</td></tr>)}</tbody>
    </table></div>:<p className="mt-2 text-sm">Player statistics unavailable.</p>}
  </div>;
}

function History({editions,act,detailed,pack,packs,state,coefficients}:{editions:Edition[];act:Act;detailed:boolean;pack:Pack;packs:Pack[];state?:State;coefficients?:ReturnType<typeof coefficientView>}) {
  const [selected,setSelected]=useState('');
  const [focus,setFocus]=useState<{id:string;request:number}>()
  if(!editions.length) return <p className="p-4">Completed seasons will appear here.</p>;
  return <>{editions.map(e=><div key={seasonId(e.competition,e.season)} className="border-b border-line">
    <button className="fm-btn m-3" aria-expanded={selected===e.season} onClick={()=>{setFocus(undefined);setSelected(selected===e.season?'':e.season)}}>
      <CompetitionLogo code={e.competition} size={20}/>{e.season} {e.champion && <><Crest club={e.clubs[e.champion]}/>{e.clubs[e.champion]?.name}</>}</button>
    {selected===e.season && <>
      <p className="px-4 text-xs text-amber-ink">Editing an earlier season recalculates dependent results and places. Branch first to keep both histories.</p>
      <Table openFixture={f=>setFocus(last=>({id:f.id,request:(last?.request??0)+1}))} edition={e} pack={pack} packs={packs} state={state} coefficients={coefficients}/>
      <Matches state={state} key={focus?.request} focus={focus?.id} edition={e} detailed={detailed} playable={false} act={action=>{
        if(action.type==='edit') act({...action,season:e.season});
      }}/>
    </>}
  </div>)}</>;
}

export function ScoreEditor({fixture:f,first,save,cancel}:{fixture:Fixture;first?:Score;save:(s:Score)=>void;cancel:()=>void}) {
  const score:Score=f.score??{hg:0,ag:0};
  const [hg,setHome]=useState(String(score.hg));
  const [ag,setAway]=useState(String(score.ag));
  const carry=first?first.ag-first.hg:0;
  const tied=f.deciding && !f.drawWinner && Number(hg)-Number(ag)+carry===0;
  const allowExtra=f.deciding&&!f.directKicks&&!f.noExtraTime;
  const [extra,setExtra]=useState(!!score.regulation);
  const [error,setError]=useState('');
  return <form className="flex flex-wrap justify-center gap-2 py-2" onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const next:Score={hg:Number(hg),ag:Number(ag)};
    const unchanged=next.hg===score.hg && next.ag===score.ag;
    if(allowExtra&&extra){
      const home=Number(data.get('home90')),away=Number(data.get('away90'));
      if(home-away+carry!==0||home>next.hg||away>next.ag){
        setError('The tie must be level after 90 minutes. Final goals must include all regulation goals.');
        return;
      }
      next.regulation=[home,away];
    }
    if(tied) {
      const h=data.get('homeKicks'), a=data.get('awayKicks');
      if(h || a){
        if(!h || !a || Number(h)===Number(a)) {
          setError('Enter two different shootout scores or leave both blank.');
          return;
        }
        next.kicks=[Number(h),Number(a)];
        if(!reachableShootout(next.kicks)&&String(next.kicks)!==String(score.kicks)){
          setError('That shootout would have ended earlier. Check the penalty totals.');
          return;
        }
      }
    }
    if (f.score && unchanged && String(next.regulation)===String(score.regulation) && String(next.kicks)===String(score.kicks)) return cancel();
    save(next);
  }}>
    <input type="number" inputMode="numeric" name="hg" aria-label="Home goals" className="fm-control w-20"
      min={0} max={99} required value={hg} onChange={e=>{setHome(e.target.value);setError('')}}/>
    <input type="number" inputMode="numeric" name="ag" aria-label="Away goals" className="fm-control w-20"
      min={0} max={99} required value={ag} onChange={e=>{setAway(e.target.value);setError('')}}/>
    {allowExtra&&<label className="w-full text-xs"><input type="checkbox" checked={extra}
      onChange={e=>{setExtra(e.target.checked);setError('')}}/> After extra time · enter final goals above</label>}
    {allowExtra&&extra&&<fieldset className="w-full space-x-2">
      <legend className="mb-1 text-xs">90 minutes</legend>
      {['home90','away90'].map((name,i)=><input key={name} name={name} type="number" required
        aria-label={i?'Away goals at 90 minutes':'Home goals at 90 minutes'} inputMode="numeric" min={0} max={99}
        defaultValue={score.regulation?.[i]??Math.max(0,i?carry:-carry)} className="fm-control w-20" onChange={()=>setError('')}/>)}
    </fieldset>}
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

export function Matches({edition:e,state,detailed,act,playable,focus,busy}:{state?:State;focus?:string;edition:Edition;detailed:boolean;act?:Act;playable:boolean;busy?:boolean}) {
  const [editing,setEditing]=useState('');
  const [selectedMatch,setSelectedMatch]=useState(focus??'');
  const [filter,setFilter]=useState('all');
  const [limit,setLimit]=useState(40);
  const [team,setTeam]=useState('');
  const [single,setSingle]=useState(focus);
  const legs=useMemo(()=>new Map(e.fixtures.map(g=>[g.id,g])),[e.fixtures]);
  const focused=single&&legs.has(single);
  const matches=e.fixtures.filter(f=>!f.historicalUnknown||f.publishedDate)
    .filter(f=>focused?f.id===single:(!team||f.home===team||f.away===team)&&
      (filter==='all'||(filter==='upcoming'?!f.score&&!f.historicalUnknown:filter==='played'?f.score:f.source==='edited')))
    .sort((a,b)=>Number(!!a.score)-Number(!!b.score) || (a.date??'').localeCompare(b.date??'')*(a.score?-1:1));
  return <div className="p-3">
    {focused?<button className="fm-btn mb-2" onClick={()=>{setSingle(undefined);setSelectedMatch('')}}>Show all matches</button>:<div className="flex flex-wrap items-baseline gap-2">
    <select className="fm-control" aria-label="Filter by club" value={team} onChange={event=>{setTeam(event.target.value);setLimit(40)}}>
      <option value="">All clubs</option>
      {Object.values(e.clubs).sort((a,b)=>a.name.localeCompare(b.name)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
    <select aria-label="Match filter" className="fm-control mb-2" value={filter} onChange={event=>{setFilter(event.target.value);setLimit(40)}}>
      <option value="all">All matches</option><option value="played">Results</option><option value="upcoming">Upcoming</option><option value="edits">Edited results</option>
    </select>
    <span className="text-xs text-muted" role="status">{matches.length} fixtures</span></div>}
    {e.fixtures.some(f=>f.historicalUnknown)&&<p className="mb-2 text-xs text-muted">Historical fixture information is incomplete. Unsourced pairings and dates are hidden; missing results remain unknown.</p>}
    {!matches.length && <p className="py-2">No matching fixtures available.</p>}
    <div className="club-fixture-grid">
    {matches.slice(0,limit).map(f=>{
      const first=f.firstLeg?legs.get(f.firstLeg)?.score:undefined;
      const blocked=!!f.firstLeg&&!first;
      const editable=!!act&&f.counts&&!f.historicalUnknown&&!blocked&&(!!f.score||playable);
      const canPlay=!!act&&playable&&f.counts&&!f.historicalUnknown&&!f.score&&!!f.date;
      return <div className="fm-card rounded-md border p-2" key={f.id}>
        <ClubFixtureCard fixture={f} clubs={e.clubs} select={()=>setSelectedMatch(f.id)}/>
        {first&&f.score&&<p className="px-2 pt-1 text-xs text-muted">Aggregate {first.ag+f.score.hg} – {first.hg+f.score.ag}</p>}
        {f.drawWinner&&<p className="px-2 pt-1 text-xs text-muted">{e.clubs[f.drawWinner]?.name} advances if level{f.noExtraTime?' on aggregate':' after extra time'}.</p>}
        {f.score?.regulation&&<p className="px-2 pt-1 text-xs text-muted">After extra time · 90 min {f.score.regulation.join(' – ')}</p>}
        {f.winner&&<p className="px-2 pt-1 text-xs text-accent-ink">Tie winner · {e.clubs[f.winner]?.name}</p>}
        {editable&&(editing===f.id?<ScoreEditor fixture={f} first={first} cancel={()=>setEditing('')} save={score=>{act!({type:'edit',competition:e.competition,match:f.id,score});setEditing('')}}/>:
          <button className="fm-btn mt-2" onClick={()=>setEditing(f.id)}>{f.score?'Edit result':'Enter result'}</button>)}
        {canPlay&&(blocked?<p className="mt-2 text-xs text-muted">Play the first leg before the return match.</p>:<button className="fm-btn mt-2" onClick={()=>act!({type:'simulate',competition:e.competition,match:f.id})}>Play match</button>)}
        {detailed&&f.score&&!f.players&&<p className="mt-1 text-xs text-muted">Team-level result · No individual match report available.</p>}
      </div>})}
    </div>
    {selectedMatch&&legs.has(selectedMatch)&&(()=>{
      const f=legs.get(selectedMatch)!;
      return <ClubMatchCentre key={f.id} fixture={f} edition={e} busy={busy} state={state} close={()=>setSelectedMatch('')}
        blocked={!!f.firstLeg&&!legs.get(f.firstLeg)?.score}
        edit={act&&f.counts&&f.score&&!f.historicalUnknown?()=>{
          setSelectedMatch('');
          // A newly played match may have left the current filter or page.
          if(!matches.slice(0,limit).includes(f))setSingle(f.id);
          setEditing(f.id);
        }:undefined}
        play={act&&playable&&f.counts&&!f.score&&!f.historicalUnknown&&f.date?()=>act({type:'simulate',competition:e.competition,match:f.id}):undefined}/>;
    })()}
    {limit<matches.length && <button className="fm-btn w-full" onClick={()=>setLimit(limit+40)}>Show more matches</button>}
  </div>;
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

function Clubs({db,pack,packs,clubs,settings,state,act,version,profile,edition,coefficients}:{coefficients?:ReturnType<typeof coefficientView>;profile:string;edition:Edition;state?:State;act:Act;db:ClubDatabase;pack:Pack;packs:Pack[];clubs:Record<string,Club>;settings:Settings;version:string}) {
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
  const sorted=useMemo(()=>Object.values(clubs).sort((a,b)=>a.name.localeCompare(b.name)),[clubs]);
  const clubDetails=useMemo(()=>new Set(index.details),[index]);
  return <div className="p-4">
    <p className="mb-2 text-xs text-muted">{detailed?'Observations may overlap across sources, are incomplete and do not verify registration.':'Background mode skips player data. Switch to Detailed to see available squads.'} Crest dates unverified.</p>
    <div className="mb-3 flex flex-wrap gap-2">
      {selected?<button className="fm-btn" onClick={()=>setSelected('')}>All clubs</button>:
      <input className="fm-control grow" type="search" placeholder="Search clubs" aria-label="Search clubs" value={query} onChange={event=>setQuery(event.target.value)}/>}
    </div>
    {!selected&&!sorted.some(c=>c.name.toLowerCase().includes(query.trim().toLowerCase()))&&<p>No clubs found.</p>}
    {sorted.filter(c=>selected?c.id===selected:c.name.toLowerCase().includes(query.trim().toLowerCase())).map(c=><div key={c.id} className="border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2"><Crest club={c} size={36}/><div className="min-w-0 [overflow-wrap:anywhere]"><strong>{c.name}</strong> · {c.association}
          <p className="text-xs text-muted">UEFA coefficient · {coefficients?.scores[c.id]?.toFixed(3)??'Unknown'}</p>
          {c.profile?.identityReview && <p className="text-xs">Club identity under review</p>}
          {detailed && <p className="text-xs text-muted">{c.profile?.squad==='senior'?'Dated senior list':
            c.profile?.squad?'Game reference only':'No dated squad available'}</p>}
        </div></div>
        {!selected&&<button className="fm-btn" onClick={()=>{setSelected(c.id);document.getElementById('competition-detail')?.focus()}}>View record</button>}
        {detailed&&state&&<TeamButton open={manager===c.id} toggle={()=>manage(manager===c.id?'':c.id)}/>}
        {detailed && c.profile?.squad && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='squad'} onClick={()=>toggle(c,'squad')}>Squad</button>}
        {detailed && clubDetails.has(c.id) && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='observations'} onClick={()=>toggle(c,'observations')}>Player observations</button>}
      </div>
      {selected===c.id&&<ClubRecord id={c.id} state={state} current={edition} packs={packs}/>}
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

function ClubRecord({id,state,current,packs}:{id:string;state?:State;current:Edition;packs:Pack[]}) {
  const leagueEditions=useMemo(()=>(state?.editions??[current,...packs.filter(p=>p.tier!==null&&p.competition!==current.competition&&p.clubs[id]).map(p=>previewEdition(p,{}))]).filter(e=>e.table?.some(r=>r.club===id)&&packs.some(p=>p.competition===e.competition&&p.tier!==null)).sort((a,b)=>b.season.localeCompare(a.season)),[state,current,packs,id]);
  const [chosen,setChosen]=useState('');
  const selected=leagueEditions.find(e=>seasonId(e.competition,e.season)===chosen)??leagueEditions[0];
  const snapshots=useMemo(()=>selected?positionSnapshots(selected,packs.find(p=>p.competition===selected.competition),state):[],[selected,packs,state]);
  const positions=snapshots.flatMap(s=>s.positions[id]===undefined?[]:[{date:s.date,rank:s.positions[id]}]);
  const title=(code:string)=>packs.find(p=>p.competition===code)?.title??code;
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
    <h3 className="font-bold">League season results</h3>
    {leagueEditions.length?<div className="overflow-auto"><table className="fm-data w-full text-xs"><thead><tr><th>Season</th><th>League</th><th>Position</th><th>Status</th></tr></thead><tbody>{leagueEditions.map(e=><tr key={seasonId(e.competition,e.season)}><td>{seasonLabel(e.season)}</td><td>{title(e.competition)}</td><td>{e.table!.findIndex(r=>r.club===id)+1}</td><td>{e.complete?'Final':'Provisional'}</td></tr>)}</tbody></table></div>:<p className="text-xs text-muted">No recorded league seasons.</p>}
    <h3 className="mt-4 font-bold">Position history</h3>
    {selected&&<select className="fm-control mt-2 max-w-full" aria-label="Position history season" value={seasonId(selected.competition,selected.season)} onChange={e=>setChosen(e.target.value)}>{leagueEditions.map(e=><option key={seasonId(e.competition,e.season)} value={seasonId(e.competition,e.season)}>{seasonLabel(e.season)} · {title(e.competition)}</option>)}</select>}
    {positions.length>0?<><svg role="img" aria-label="League position by recorded match date" className="mt-2 w-full" viewBox="0 0 320 150"><path d="M28 12 V128 H308" stroke="currentColor" opacity=".35" fill="none"/>{[1,Math.ceil(selected!.table!.length/2),selected!.table!.length].map(n=><g key={n}><text x="4" y={14+(n-1)*112/Math.max(1,selected!.table!.length-1)} fill="currentColor" fontSize="9">{n}</text></g>)}<polyline fill="none" stroke="var(--color-accent)" strokeWidth="2.5" points={positions.map((p,i)=>[28+i*280/Math.max(1,positions.length-1),12+(p.rank-1)*112/Math.max(1,selected!.table!.length-1)].join(',')).join(' ')}/>{positions.map((p,i)=><circle key={p.date} cx={28+i*280/Math.max(1,positions.length-1)} cy={12+(p.rank-1)*112/Math.max(1,selected!.table!.length-1)} r="2.5" fill="var(--color-accent)"><title>{p.date}: {p.rank}</title></circle>)}<text x="28" y="144" fontSize="9" fill="currentColor">{positions[0].date}</text><text x="308" y="144" fontSize="9" textAnchor="end" fill="currentColor">{positions.at(-1)!.date}</text></svg><details className="text-xs"><summary>Recorded positions by date</summary><div className="max-h-52 overflow-auto"><table className="fm-data w-full"><tbody>{positions.map(p=><tr key={p.date}><td>{p.date}</td><td>{p.rank}</td></tr>)}</tbody></table></div></details><p className="mt-2 text-xs text-muted">Reconstructed from recorded results in fixture-date order. Split groups use their carry rules; special period or knockout formats show available regular-phase positions and the authoritative current position.</p></>:<p className="text-xs text-muted">No dated league results available.</p>}
    <h3 className="mt-4 font-bold">Competition record</h3>
    <p className="text-xs text-muted">Recorded and simulated results across loaded competitions. Level scores count as draws, including shootouts.</p>
    <EditionRecords rows={rows}/>
  </section>;
}
