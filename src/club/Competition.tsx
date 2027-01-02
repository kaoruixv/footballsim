import {realisedScore} from './realised'
import {matchControls} from './matchControls'
import {movementFixture} from './playoffOutcomes'
import {continental,cups} from '../engine/club/global/catalogue'
import {useColumnSort} from '../components/ColumnSort'
import {ClubBracket,knockout,visibleFixture} from './ClubBracket'
import {missingRelegationNotice} from './relegationZones'
import {HeadToHead,rowOutcome,StandingsLegend} from './StandingsPresentation'
import {CompetitionLogo} from '../components/CompetitionLogo'
import {CompetitionPins,defaultPins,preferredClubCodes,pinOptions,useCompetitionPins} from './CompetitionPins'
import {ClubRecord} from './profiles/ClubRecord'
import {AssociationLink,ClubLink,ClubProfileProvider,CompetitionLink,EntityLink} from './profiles/context'
import {Workshop,WorkshopHistory} from '../workshop/Entry'
import {deferredView} from '../components/deferredView';
import {memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {clearEditResume,writeEditResume,type EditResume} from './editResume';
import {TeamButton,TeamEditor} from '../components/TeamEditor'
import {observedPlayers,referencePlayers} from '../engine/club/players'
import {clubHistory} from '../engine/club/coaching'
import {effectiveClubState,current as currentEdition,leaguePhases,competitionProgress,seasonBoundary,type State} from '../engine/club'
import {ArrowLeft, GitBranch, Trophy, CalendarDays, ChartNoAxesColumnIncreasing, Archive, SlidersHorizontal, Globe2} from 'lucide-react';
import {ClubFixtureCard,ClubMatchCentre} from './ClubMatch';
import {fixtureScorers} from '../engine/club/lightweight';
import {clubMatchStats} from '../engine/club/report';
import {recentForm} from './recentForm';
import {playerTotals} from '../engine/management';
import './clubShell.css';
import {DetailLevel, coverage, label} from './Selection';
import {engine, hasFormat, requiredBackground, seasonBackground, rulesFamily, view} from './bridge';
import {databaseVersion, previousDatabase, evidenceIndex, type ClubDatabase} from './database';
import type {ClubView} from './calendarView';
import type {change, Timeline} from './saves';
import {seasonId, type Club, type Edition, type Evidence, type Squad, type Fixture, type Pack, type Settings} from './contract';
import {CalendarControls, schedule, type ScheduledGame} from './CalendarControls';
import {CrestVersion} from './Crest';
import {SeasonActions} from './SeasonActions'
import {SeasonTimeline} from './SeasonTimeline';
import {ClubRankings,LeagueAccess} from './Coefficients';
import {ClubSettings} from './ClubSettings';
import {competitionLabel,coefficientView,positionSnapshots,tableMarks,seasonYear} from './tableInsights';

type Action = Parameters<typeof change>[1];
type Act = (action:Action)=>void;
type Props = {editResume?:EditResume;modes:React.ReactNode;national?:import('../types').TimelineState;timelineId?:string;timeline:ClubView;openNational:(edition?:string)=>void;closeNational:()=>void;nationalContent?:React.ReactNode;playNational:(competition:string,match:string)=>void;loadWorkshop:(show:(source:Timeline)=>void)=>void;db:ClubDatabase;busy:boolean;back:()=>void;fork:(name:string)=>void;act:Act};
const tabs=['Overview','Table','Matches','Clubs','Stats','History'] as const;
const CombinedNationalView=deferredView(()=>import('./CombinedNationalView').then(module=>module.CombinedNationalView));

export function Competition(props:Props){return <CrestVersion.Provider value={props.timeline.database}><ClubProfileProvider act={props.act} busy={props.busy} db={props.db} timeline={props.timeline}><CompetitionWorkspace {...props}/></ClubProfileProvider></CrestVersion.Provider>}

// Keep the editable fixture tree intact. Only table readers and live records
// need the calendar projection, including its phase tables and dependencies.
function useStandings(edition:Edition,state:State|undefined,showTable:boolean,liveRecords=false){
  const [selection,select]=useState<string>()
  const key=seasonId(edition.competition,edition.season)+'/'+state?.date
  const live=useMemo(()=>state&&(showTable||liveRecords)?effectiveClubState(state):state,[state,showTable,liveRecords])
  const selectable=showTable&&live!==state
  const projected=selectable&&selection===key
  const tableState=projected?state:live
  const displayed=useMemo<Edition>(()=>{
    if(!tableState||tableState===state||!showTable)return edition
    const {competition,season}=edition
    // The bridge overlays sourced opening totals for historical-only
    // formats. These have no engine table to replace when another league
    // has a reservation.
    const sameEdition=(e:Edition)=>e.competition===competition&&e.season===season
    if(edition.table&&!state?.editions.find(sameEdition)?.table)return edition
    return tableState.editions.find(sameEdition)??
      {competition,season,clubs:{},fixtures:[],movements:[],deferred:true,warnings:['Awaiting qualification.']}
  },[edition,showTable,tableState,state])
  const controls=selectable&&<div className="flex flex-wrap items-center gap-2 p-3" role="group" aria-label="Standings view">
    <button className="fm-btn" aria-pressed={!projected} onClick={()=>select(undefined)}>Current</button>
    <button className="fm-btn" aria-pressed={projected} onClick={()=>select(key)}>Projected</button>
    <span className="text-xs text-muted">{projected?'Includes predetermined results. Form and player statistics follow the calendar.':'Results before '+live?.date}</span>
  </div>
  return {displayed,tableState,controls}
}

function CompetitionWorkspace({editResume,modes,national,timelineId,timeline:t,openNational,closeNational,nationalContent,playNational,loadWorkshop,db,busy,back,fork,act}:Props) {
  const {packs,simulation}=t.snapshot;
  const family=rulesFamily(simulation);
  const legacy=family==='C4'?'c4':family==='C3B'?'c3b':family==='C2';
  const [recovery]=useState(()=>editResume&&packs.some(p=>p.competition===editResume.competition)?editResume:undefined);
  const pinState=useCompetitionPins(t.id,()=>defaultPins(packs,t.settings,t.calendar));
  const options=useMemo(()=>pinOptions(packs,t.calendar),[packs,t.calendar]);
  const [code,setCode]=useState(()=>recovery?.competition??[...pinState.pins,...preferredClubCodes(packs,t.settings)].find(c=>packs.some(p=>p.competition===c&&hasFormat(c,p.start,legacy)))??packs[0].competition);
  const [workshop,setWorkshop]=useState<Timeline>()
  type Tab=typeof tabs[number]|'Timeline'|'National'|'FullNational'|'Rankings'|'Settings';
  const [returnTab,setReturnTab]=useState<Tab>('Overview');
  const [tab,setTab]=useState<Tab>(recovery?'Matches':simulation&&t.calendar?'Timeline':'Overview');
  const [game,setGame]=useState<ScheduledGame>();
  const [profile,setProfile]=useState('');
  const [scope,setScope]=useState('all');
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(24);
  const inTimeline=tab==='Timeline';
  const fixtures=useMemo(()=>simulation?schedule(simulation.state,t.calendar,code,inTimeline?scope:'all',
    inTimeline?query:'',inTimeline?limit:1,!inTimeline,pinState.pins):undefined,[simulation,t.calendar,code,inTimeline,scope,query,limit,pinState.pins]);
  const [recovering,setRecovering]=useState(!!recovery);
  const [navigation,setNavigation]=useState(0);
  const combined=!!t.combinedStart||!!t.calendar;
  const kickoff=t.combinedStart??simulation?.state.options.historicalCutoff
  function navigate(to:Tab,competition=code,fixture?:ScheduledGame,club='') {
    clearEditResume(combined);setRecovering(false);setNavigation(n=>n+1);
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
  const showNational=(edition?:string)=>{if(fullNational)return;clearEditResume(combined);setRecovering(false);setNavigation(n=>n+1);setReturnTab(tab==='National'?'National':'Overview');setTab('FullNational');openNational(edition)};
  const [branchName,setBranchName]=useState('');
  const pack=packs.find(p=>p.competition===code)!;
  const scheduled=useMemo(()=>view(t.snapshot,pack),[t.snapshot,pack]);
  const {displayed:current,tableState,controls}=useStandings(scheduled,simulation?.state,tab==='Overview'||tab==='Table',tab==='History'||tab==='Rankings'||tab==='Clubs');
  const openFixture=(f:Fixture)=>navigate('Matches',code,{id:f.id,date:f.date??t.date,competition:code,title:pack.title,
    home:current.clubs[f.home]?.name??'',away:current.clubs[f.away]?.name??'',national:false,projected:false})
  const coefficients=useMemo(()=>tab==='Overview'||tab==='Table'||tab==='Clubs'||tab==='History'?coefficientView(packs,tableState):undefined,[packs,tableState,tab]);
  const results=useMemo(()=>current.fixtures.reduce((n,f)=>n+Number(realisedScore(f,simulation?.state.date)),0),[current,simulation?.state.date]);
  const level=t.settings[code];
  const invalidated=simulation?.state.invalidated.length??0;
  const linked=useMemo(()=>simulation?[]:Object.keys((t.database===databaseVersion?seasonBackground:requiredBackground)(t.settings,t.start)),[simulation,t.settings,t.start]);
  const nextFixture=fixtures?.nextClub;
  const nextRound=useMemo(()=>simulation?competitionProgress(currentEdition(simulation.state,code)).rounds[0]:undefined,[simulation,code]);
  const version=(previousDatabase(t.database)||['c0-7','c0-9'].includes(t.database))?t.database:databaseVersion;
  if(workshop)return <Workshop national={workshop.national?.world??national} timelineId={combined?undefined:timelineId} club={workshop} close={()=>setWorkshop(undefined)}/>
  const hubView=!['Timeline','National','FullNational','Rankings','Settings'].includes(tab);
  return <fieldset disabled={busy} className={"club-shell min-w-0"+(fullNational?" club-shell-embedded":"")}>
    <aside className="side-rail club-rail" data-open="true"><nav className="club-nav" aria-label="Club navigation">
      <small>Competition</small>
      <button className="club-nav-item" aria-current={hubView&&tab!=='History'?'page':undefined} onClick={()=>navigate('Overview')}><Trophy size={17}/>Club competitions</button>
      {simulation&&<button className="club-nav-item" aria-current={inTimeline?'page':undefined} onClick={()=>navigate('Timeline')}><CalendarDays size={17}/>Season timeline</button>}
      {combined&&<button className="club-nav-item" aria-current={fullNational?'page':undefined} onClick={()=>showNational()}><Globe2 size={17}/>National competitions</button>}
      {combined&&<button className="club-nav-item" aria-current={nationalView?'page':undefined} onClick={()=>navigate('National')}><Globe2 size={17}/>National calendar</button>}
      <button className="club-nav-item" aria-current={tab==='Rankings'?'page':undefined} onClick={()=>navigate('Rankings')}><ChartNoAxesColumnIncreasing size={17}/>Coefficients</button>
      <small>Records & rules</small>
      <button className="club-nav-item" aria-current={tab==='History'?'page':undefined} onClick={()=>navigate('History')}><Archive size={17}/>Archive & trophies</button>
      <button className="club-nav-item" aria-current={tab==='Settings'?'page':undefined} onClick={()=>navigate('Settings')}><SlidersHorizontal size={17}/>Settings</button>
      <button className="club-nav-item" onClick={()=>{clearEditResume(combined);setRecovering(false);setNavigation(n=>n+1);combined?loadWorkshop(setWorkshop):setWorkshop(t)}}><Trophy size={17}/>Competition Workshop</button>
    </nav></aside>
    <div className="club-main grid min-w-0 gap-3">
    <header className="command-bar club-command">
      <div className="page-name"><p title={t.name}>{t.name} · {combined?'Club + National':'Club football'}</p><h1 tabIndex={-1}>{tab==='History'?'Archive & trophies':hubView?'Club competitions':inTimeline?'Season timeline':nationalView?'National calendar':fullNational?'National competitions':tab==='Rankings'?'Continental coefficients':'Settings'}</h1></div>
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
    <div className="club-session-context">
      <div className="min-w-0">
        <span aria-live="polite" className="text-xs font-bold text-accent-ink">{t.date} · {combined?'Club + National':'Club football'}</span>
        <p className="text-xs text-muted">Started {kickoff??label(t.start)}{t.parent?' · Branched at save '+t.parent.revision:''}</p>
        {(combined||kickoff)&&<p className="text-xs text-muted">Club data snapshot · {label(t.start)}{kickoff!==t.start?(simulation?.state.options.gapFillPolicy?' · Verified history + simulated gaps':simulation?.state.options.historicalCutoff?' · Verified history only':' · Simulated lead-in'):''}</p>}
      </div>
      {!simulation&&(packs.some(p=>hasFormat(p.competition,p.start,legacy))?<button className="fm-btn fm-btn-primary" onClick={()=>act({type:'begin'})}>Start simulation</button>:
        <p className="max-w-xs text-xs text-muted">Historical preview · Edit results and explore clubs. No season rules are available for this selection.</p>)}
    </div>
    </header>
    {linked.length>0 && <p className="text-sm text-amber-ink">Start simulation will also load {linked.length>20?linked.length+' competitions':linked.join(', ')} for cup entry and progression, including lower-tier club pools.</p>}
    {invalidated>0 && <p role="status" className="text-amber-ink">The changed result removed {invalidated} dependent match records from this timeline.</p>}
    {legacy && <p className="text-xs text-amber-ink">This save uses {family} rules. Start a new timeline for expanded competitions.</p>}
    {simulation&&tab!=='Settings'&&!fullNational&&<CalendarControls state={simulation.state} first={fixtures?.shown[0]} nextPinned={fixtures?.nextPinned} act={act} combined={combined} seasonBoundary={hasFormat(code,t.start,legacy)?seasonBoundary(scheduled):undefined}
      rollover={hasFormat(code,t.start,legacy)?()=>act({type:'advanceSeason',competition:code,season:scheduled.season}):undefined}/>}
    <div id="competition-detail" className="grid min-w-0 gap-3" tabIndex={-1}>
    {fullNational?nationalContent??<p className="p-4 text-muted">Opening national competitions…</p>:tab==='Rankings'?<ClubRankings packs={packs} state={tableState} open={(competition,club)=>navigate('Clubs',competition,undefined,club)}/>:
    tab==='Settings'?<ClubSettings timeline={t} fork={fork} change={(competition,level)=>act({type:'level',level,competition})}/>:
    nationalView&&t.calendar?<CombinedNationalView key={game?.id??''} calendar={t.calendar} loadHistory={loadWorkshop} date={t.date} game={game} openCompetition={showNational} playMatch={playNational} playThrough={through=>act({type:'advance',through})}/>:<>
    {inTimeline&&combined&&<CompetitionPins {...pinState} options={options} selected={scope.startsWith('national:')?scope:code} open={c=>{if(c.startsWith('national:')){setScope(c);setLimit(24)}else{navigate('Timeline',c);setScope(c);setLimit(24)}}}/> }
    {(!combined||tab!=='Timeline')&&<div className="club-picker flex min-w-0 flex-wrap items-center gap-2">
      {(hubView||inTimeline)&&<CompetitionPins {...pinState} options={options} selected={code} initiallyExpanded={recovering&&recovery?.pinsOpen} open={c=>{if(c.startsWith('national:')){const edition=options.find(p=>p.competition===c)?.edition;if(edition)showNational(edition);else {navigate('Timeline');setScope(c);setLimit(24)}}else navigate(tab,c)}}/>}
      <div className="flex min-w-0 flex-1 basis-52 items-center gap-2">
      <CompetitionLogo code={code} size={32}/>
      <select aria-label="Competition" className="fm-control min-w-0 w-0 grow" value={code}
        onChange={e=>{navigate(inTimeline?'Timeline':'Table',e.target.value);setLimit(24)}}>
        {Array.from(new Set(packs.map(p=>p.competition.split('.')[0]))).map(association=><optgroup key={association} label={association}>{packs.filter(p=>p.competition.startsWith(association+'.')).map(p=><option key={p.competition} value={p.competition}>{p.competition} · {p.title}</option>)}</optgroup>)}
      </select>
      </div>
      {(code.startsWith('UEFA.')||continental(code))&&<nav aria-label={continental(code)?'Linked continental competitions':'Linked UEFA competitions'} className="flex flex-wrap gap-1">
        {packs.filter(p=>p.competition.split('.')[0]===code.split('.')[0]).map(p=><button key={p.competition} className="fm-btn"
          title={p.title} aria-pressed={code===p.competition} onClick={()=>navigate(tab,p.competition)}>
          <CompetitionLogo code={p.competition} size={20}/>{continental(p.competition)?cups[p.competition][0]:competitionLabel(p.competition)}
        </button>)}
      </nav>}
      {level==='database-only'?<span className="text-sm">Database only</span>:<DetailLevel entry={pack} value={level} change={level=>act({type:'level',level,competition:code})}/>}

    </div>}
    {inTimeline&&simulation&&fixtures?<SeasonTimeline loadHistory={combined?loadWorkshop:undefined} state={simulation.state} fixtures={fixtures} selected={code} combined={combined}
      scope={scope} setScope={setScope} query={query} setQuery={setQuery} limit={limit} setLimit={setLimit}
      open={f=>navigate(f.national?'National':'Matches',f.national?code:f.competition,f)}/>:
    <section className="fm-panel" key={code}>
      <div className="cup-header club-cup-header flex flex-wrap items-center justify-between gap-3 px-4">
        <div><h2 className="flex items-center gap-2 font-bold text-heading"><CompetitionLogo code={pack.competition} size={32}/>{pack.title} · {current.season}</h2>
          <p className="mt-1 text-xs text-muted">{Object.keys(current.clubs).length} clubs · {results} results · {current.globalQualification?'Qualification ledger':continental(current.competition)?current.deferred?'Awaiting qualification':current.complete?'Complete':'Continental competition':current.season===pack.season?(pack.status==='retrospective_membership_only'&&current.fixtures.some(f=>f.score&&(f.source==='simulated'||f.source==='edited'))?'Simulated results · historical coverage: membership only':coverage(pack)):'Simulated season'}</p>
        </div>
        {nextFixture&&tab!=='Matches'&&<div className="flex min-w-0 flex-wrap gap-2"><button className="fm-btn" onClick={()=>navigate('Matches',code,nextFixture)}>Next fixture · {nextFixture.date} →</button>{nextRound&&<button className="fm-btn fm-btn-primary" onClick={()=>act({type:'simulateRound',competition:code,season:scheduled.season,group:nextRound})}>Play next round</button>}</div>}
      </div>
      <nav className="club-view-tabs" aria-label="Competition views">
        {tabs.map(name=><button key={name} aria-pressed={tab===name} onClick={()=>navigate(name)}>{name}</button>)}
      </nav>
      {controls}
      {!current.table&&current.season===pack.season&&[...new Set(pack.deductions?.map(d=>d.club))].map(id=>
        <p className="px-4 pt-2 text-xs text-amber-ink" key={id}>{pack.clubs[id].name} · {pack.deductions!.filter(d=>d.club===id).reduce((n,d)=>n+d.delta,0)} points for {pack.season}</p>)}
      {current.warnings?.filter(w=>!/Elo|Unrated clubs use separate estimates/i.test(w)).map(w=><p className="px-4 pt-2 text-xs text-amber-ink" key={w}>{w}</p>)}
      {current.globalQualification&&(tab==='Overview'||tab==='Table')&&<section className="p-4 border-b border-line">
        <h3 className="font-bold">Qualification</h3>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left">Confederation</th><th className="text-left">Club</th><th className="text-left">Route</th><th className="text-left">Status</th></tr></thead>
          <tbody>{current.globalQualification.map(a=><tr key={a.club}><td><AssociationLink code={({CONCACAF:'CCAF',CONMEBOL:'CONM'} as Record<string,string>)[a.confederation]??a.confederation} label={a.confederation}/></td><td><ClubLink club={current.clubs[a.club]}/></td><td>{a.route.replaceAll('_',' ')}</td><td>{a.status}</td></tr>)}</tbody></table></div>
        {!current.globalQualification.length&&<p className="text-muted text-sm">Awaiting verified or simulated sporting qualification.</p>}
      </section>}
      {coefficients&&(tab==='Overview'||tab==='Table')&&<LeagueAccess pack={pack} year={seasonYear(current.season)+1} state={tableState} coefficients={coefficients}/>}
      {tab==='Overview'&&<div className="club-overview"><section className="min-w-0"><OverviewTable edition={current} pack={pack} packs={packs} state={tableState} coefficients={coefficients} preview={!simulation || !hasFormat(code,t.start,legacy)} overview/></section><section className="club-overview-results min-w-0 p-3"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Recent results</h3><button className="fm-btn" onClick={()=>navigate('Matches')}>All fixtures →</button></div>
        {current.fixtures.filter(f=>f.counts&&realisedScore(f,simulation?.state.date)&&!f.historicalUnknown).sort((a,b)=>(b.date??'').localeCompare(a.date??'')).slice(0,4).map(f=><ClubFixtureCard key={f.id} fixture={f} clubs={current.clubs} select={()=>openFixture(f)}/>)}
        {!results&&<p className="text-sm text-muted">No recorded results.</p>}</section></div>}
      {tab==='Overview'&&current.fixtures.some(knockout)&&<button className="fm-btn m-3" onClick={()=>navigate('Table')}>View knockout stages →</button>}
      {tab==='Stats'&&<ClubStats edition={current} state={simulation?.state}/>}
      {tab==='Table' && <Table switchCompetition={target=>navigate('Table',target)} openFixture={openFixture} edition={current} pack={pack} packs={packs} state={tableState} coefficients={coefficients} preview={!simulation || !hasFormat(code,t.start,legacy)}/>}
      {tab==='Matches'&&simulation&&<SeasonActions firstUnplayed={simulation.state.date} edition={currentEdition(simulation.state,code)} act={act}/>}
      {tab==='Matches' && <Matches key={current.season+(game?.id??'')} recovery={recovering&&recovery?.season===current.season?recovery:undefined} checkpoint={{id:t.id,combined,navigation}} focus={game?.id} state={simulation?.state} edition={current} detailed={level==='detailed'} act={act} playable={!!simulation} busy={busy}
        editor={simulation&&(level==='detailed'||simulation.state.options.compactReports&&level==='background')?club=><ClubEditor key={club.id} index={evidenceIndex(pack,packs)}
          club={club} db={db} state={simulation.state} pack={pack} settings={t.settings} act={act} version={version}/>:undefined}/>}
      {tab==='Clubs' && <Clubs coefficients={coefficients} profile={profile} edition={current} state={tableState} act={act} key={t.id+pack.competition+level+current.season+profile} db={db} pack={pack} packs={packs} clubs={current.clubs} settings={t.settings} version={version}/>}
      {tab==='History' && <WorkshopHistory kind="club" id={t.id}/>}
      {tab==='History' && <History act={act} detailed={level==='detailed'} pack={pack} packs={packs} state={tableState} coefficients={coefficients} editions={tableState?engine.history(tableState).filter(e=>e.competition===code):[]}/>}
    </section>}
    </>}
    </div>
    </div>
  </fieldset>;
}

// Open an exact edition without navigating away from the originating view.
export function LinkedCompetitionEdition({edition,pack,timeline,act,busy}:{edition:Edition;pack:Pack;timeline:ClubView;act?:Act;busy?:boolean}){
  const [tab,setTab]=useState<'Table'|'Matches'|'Clubs'>('Table');
  const [focus,setFocus]=useState<string>();
  const state=timeline.snapshot.simulation?.state;
  const packs=timeline.snapshot.packs;
  const {displayed,tableState,controls}=useStandings(edition,state,tab==='Table')
  const coefficients=useMemo(()=>coefficientView(packs,tableState),[packs,tableState]);
  const active=!!state&&state.editions.filter(e=>e.competition===edition.competition).at(-1)?.season===edition.season&&!edition.deferred&&timeline.settings[edition.competition]!=='database-only';
  return <><nav className="flex flex-wrap gap-2" aria-label="Linked competition views">{(['Table','Matches','Clubs'] as const).map(name=><button type="button" key={name} className="fm-btn" aria-pressed={tab===name} onClick={()=>{setFocus(undefined);setTab(name)}}>{name}</button>)}</nav>
    {controls}
    {tab==='Table'&&<Table edition={displayed} pack={pack} packs={packs} state={tableState} coefficients={coefficients} preview={!state} openFixture={f=>{setFocus(f.id);setTab('Matches')}}/>}
    {tab==='Matches'&&<Matches edition={edition} state={state} focus={focus} detailed={timeline.settings[edition.competition]==='detailed'} act={active?act:undefined} playable={active} busy={busy}/>}
    {tab==='Clubs'&&<ul className="grid gap-2">{Object.values(edition.clubs).map(c=><li key={c.id}><ClubLink club={c}/></li>)}</ul>}
  </>;
}

const OverviewTable=memo(Table);

function Table({switchCompetition,openFixture,phaseMarks,edition:e,preview=false,overview=false,pack,packs=[],state,coefficients,firstUnplayed=state?.date}:{firstUnplayed?:string;switchCompetition?:(target:string)=>void;openFixture?:(f:Fixture)=>void;phaseMarks?:ReturnType<typeof tableMarks>;edition:Edition;preview?:boolean;overview?:boolean;pack?:Pack;packs?:Pack[];state?:State;coefficients?:ReturnType<typeof coefficientView>}) {
  const [full,setFull]=useState(false);
  const phases=useMemo(()=>{
    if(!state||(!pack?.tier&&pack?.competition!=='USA.USLCup')||overview||!state.options.domesticPolicy?.startsWith('selective-'))return []
    const edition=state.editions.find(g=>g.competition===e.competition&&g.season===e.season)
    if(!edition||edition.deferred||state.settings[e.competition]==='database-only')return []
    const {completedRounds,current}=leaguePhases(edition)
    return current?[...completedRounds,current]:[]
  },[state,pack,overview,e])
  const projectedMarks=useMemo(()=>tableMarks(e,pack,packs,coefficients?.history??[],state),[e,pack,packs,coefficients,state]);
  const marks=phaseMarks??projectedMarks
  const previous=useMemo(()=>positionSnapshots(e,pack,state,true).at(-1)?.positions,[e,pack,state]);
  const form=useMemo(()=>recentForm(pack?.tier?e.fixtures.filter(f=>!movementFixture(f)):e.fixtures,firstUnplayed),[e.fixtures,pack,firstUnplayed])
  const saved=state?.editions.find(g=>g.competition===e.competition&&g.season===e.season)?.phaseTables
  const before=saved?.[e.splits?'split':'league']
  const rows=before&&e.fixtures.some(movementFixture)?before:e.table
  const tableSort=useColumnSort(rows??[],[(r,i)=>i,r=>rowOutcome(marks.get(r.club)).primary?.label,r=>e.clubs[r.club]?.name,r=>r.played,r=>r.won,r=>r.drawn,r=>r.lost,r=>r.gf,r=>r.ga,r=>r.gd,r=>r.points,r=>form.get(r.club)?.reduce((n,f)=>n+(f.result==='W'?3:f.result==='D'?1:0),0)]);
  return <>
    {phases.map(phase=><details key={phase.round} className="border-b border-line p-3 text-sm">
      <summary className="cursor-pointer font-semibold">R{phase.round} · {phase.label}</summary>
      {phase.groups.map(g=>{
        const fixtures=g.fixtures.filter(f=>visibleFixture(f)&&!knockout(f))
        if(!g.table.length&&!fixtures.length)return null
        const currentGroup=!e.periods&&(phase.label==='Split'||phase.label==='Regular season'&&!e.splits)
        return <section key={g.label} className="mt-3">
          {phase.groups.length>1&&<h4 className="font-semibold">{g.label}</h4>}
          {!!g.table.length&&g.table!==e.table&&<Table firstUnplayed={firstUnplayed} edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:g.fixtures,table:g.table,movements:[]}}
            phaseMarks={currentGroup?new Map([...marks].filter(([id])=>g.clubs.includes(id))):undefined} openFixture={openFixture}/>}
          {!!fixtures.length&&<details><summary>Results and fixtures ({fixtures.length})</summary>
            <ul className="max-h-60 overflow-auto">{fixtures.map(f=><li key={f.id}>
              <ClubLink club={e.clubs[f.home]} crest={false}/>
              <button className="fm-btn mx-1" data-fixture={f.id} onClick={()=>openFixture?.(f)}>
                {f.historicalUnknown&&!f.publishedDate?'Date unknown':f.date}{f.publishedPairing&&!f.publishedDate&&!f.historicalUnknown?' (provisional)':''} · {f.historicalUnknown?'?':f.score?f.score.hg+'–'+f.score.ag:'v'}
              </button>
              <ClubLink club={e.clubs[f.away]} crest={false}/>
            </li>)}</ul>
          </details>}
        </section>
      })}
      {openFixture&&<ClubBracket edition={e} fixtures={phase.groups.flatMap(g=>g.fixtures.filter(knockout))} open={openFixture}/>}
    </details>)}
    {!phases.length&&pack&&openFixture&&<ClubBracket edition={e} pack={pack} open={openFixture}
      fixtures={e.fixtures.filter(f=>knockout(f)||pack.tier===null&&((!f.stage&&!!pack.ties?.length)||!!f.stage&&f.stage!=='league'&&!f.stage.startsWith('group-')))}/>}
    {e.finalPool && !phases.length && <details className="p-4">
      <summary>Joint final table</summary>{e.poolWinner&&<p>Pool winner · <ClubLink club={e.clubs[e.poolWinner]}/></p>}
      <Table firstUnplayed={firstUnplayed} edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:e.fixtures,table:e.finalPool,movements:[]}}/>
    </details>}
    {e.periodChampions&&Object.entries(e.periodChampions).map(([period,id])=>id&&<p key={period} className="px-4 pt-4 font-bold text-accent-ink">{period==='opening'?'Apertura':e.competition==='COL.1'?'Finalización':'Clausura'} champion · <ClubLink club={e.clubs[id]}/></p>)}
    {e.regularSeasonWinner&&<p className="px-4 pt-4 font-bold text-accent-ink">Regular season winner · <ClubLink club={e.clubs[e.regularSeasonWinner]}/></p>}
    {e.supportersShield&&<p className="px-4 pt-4 font-bold text-accent-ink">Supporters' Shield · <ClubLink club={e.clubs[e.supportersShield]}/></p>}
    {(!e.periodChampions || /^(ARG|VEN|URU|PER)\.1$/.test(e.competition)) && e.champion && <p className="px-4 pt-4 font-bold text-accent-ink">{e.competition.startsWith('LVA.3.')?'Zone winner':e.competition==='USA.1'?'MLS Cup':'Champion'} · <ClubLink club={e.clubs[e.champion]}/></p>}
    {!e.fixtures.length && e.competition.endsWith('.Cup') && !e.warnings?.length && <p className="p-4">Generated cup draws use available domestic divisions at the next opening date.</p>}
    {!e.fixtures.length && e.competition==='ENG.FA' && !Object.keys(e.clubs).length && <p className="p-4">The draw will be generated from the selected English divisions when simulation starts.</p>}
    {!!e.performanceSpots?.length && <p className="px-4 pt-2 text-sm">European Performance Spots · {e.performanceSpots.join(' and ')}</p>}
    {e.entries && <details className="px-4 pt-2 text-sm">
      <summary>Entry rounds {e.pots && 'and league draw pots'}</summary>
      {Object.entries(e.entries).filter(([,ids])=>ids.length).map(([slot,ids])=><p className="mt-2" key={slot}>
        <strong>{slot.split('.')[1]}</strong> · {ids.map((id,i)=><span key={id}>{i?', ':''}<ClubLink club={e.clubs[id]} crest={false}/></span>)}</p>)}
      {e.pots?.map((ids,i)=><p className="mt-2" key={i}><strong>Pot {i+1}</strong> · {ids.map((id,i)=><span key={id}>{i?', ':''}<ClubLink club={e.clubs[id]} crest={false}/></span>)}</p>)}
    </details>}
    {e.coefficients && <details className="px-4 pt-2 text-sm">
      <summary>Season association coefficients across all three competitions</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(e.coefficients.associations).sort((a,b)=>b[1]-a[1]).map(([host,n])=>
          <span key={host}>{host} · {n.toFixed(3)}</span>)}
      </div>
    </details>}
    {e.continentalWinner && <p className="px-4 pt-2 text-sm">European playoff winner · <ClubLink club={e.clubs[e.continentalWinner]}/></p>}
    {e.splits && <p className="px-4 pt-2 text-xs text-muted">Split groups · {e.splits.map(group=>group.length).join(' / ')} clubs. Positions stay within each group.</p>}
    {!phases.length&&e.periods?.map((rows,i)=><details className="px-4 pt-2" key={i}>
      <summary>{i?'Closing':'Opening'} round standings</summary>
      <Table firstUnplayed={firstUnplayed} edition={{competition:e.competition,season:e.season,clubs:e.clubs,fixtures:e.fixtures,table:rows,movements:[]}}/>
    </details>)}
    {e.table?.length?<div className="club-table-panel">
      <StandingsLegend marks={marks} note={pack?.tier&&!e.deferred&&state?.settings[e.competition]!=='database-only'&&!Array.from(marks.values()).some(list=>list.some(m=>m.kind==='down'||m.kind==='survival'))?missingRelegationNotice(e.competition):undefined}/>
      <button className="fm-btn m-2 sm:hidden" aria-expanded={full} onClick={()=>setFull(!full)}>{full?'Compact table':'Full table'}</button>
      <div className="club-table-scroll" tabIndex={0} role="region" aria-label="Competition standings"><table className={'fm-data club-standings w-full text-right text-xs sm:text-sm '+(full?'':'max-sm:[&_tr>:nth-child(n+5):nth-child(-n+9)]:hidden')}>
        <caption className="p-3 text-left text-xs text-muted">{preview?'Provisional order by points, goal difference and goals scored.':phases.length>1?'Overall standings.':'Standings.'} Point adjustments are included. Form shows the last five completed matches, oldest to newest.</caption>
        <thead><tr>{['#','INF','Club','P','W','D','L','GF','GA','GD','Pts','Form (5)'].map((h,i)=>(tableSort.header(h,i,i===2?'text-left':'',i===0?'ascending':undefined)))}</tr></thead>
        <tbody>{tableSort.ordered.map(({row,index:i})=>{
          const list=marks.get(row.club)
          const outcome=rowOutcome(list)
          return <tr key={row.club} data-zone={outcome.kind} className={!tableSort.active && i && e.splits?.some(group=>group.includes(row.club) && !group.includes(rows![i-1].club))?'border-t-2 border-t-accent':''}>
          <td className="text-muted">{e.competition==='SCO.LeagueCup'?String.fromCharCode(65+Math.floor(i/5))+(1+i%5):e.competition==='RUS.Cup'?String.fromCharCode(65+Math.floor(i/4))+(1+i%4):i+1}{previous?.[row.club]!==undefined&&<span className={'ml-1 club-position '+(previous[row.club]>i+1?'text-emerald-ink':previous[row.club]<i+1?'text-red-ink':'text-muted')} title={'Position change since previous recorded match date: '+(previous[row.club]-(i+1))} aria-label={previous[row.club]>i+1?'Up '+(previous[row.club]-i-1):previous[row.club]<i+1?'Down '+(i+1-previous[row.club]):'Unchanged'}>{previous[row.club]>i+1?'↑':previous[row.club]<i+1?'↓':'–'}</span>}</td>
          <td><span className="club-inf" title={outcome.label||undefined} aria-label={outcome.label||'No confirmed outcome'}>
            {outcome.primary&&(<span className={'club-mark '+outcome.primary.kind}>{outcome.primary.label}</span>)}
          </span></td>
          <th scope="row" className="club-table-name text-left"><span className="text-xs font-semibold normal-case text-heading sm:text-sm">
            <span className="flex items-center gap-2">
              <ClubLink club={e.clubs[row.club]}/>
            </span>
          </span>
          </th>
          {[row.played,row.won,row.drawn,row.lost,row.gf,row.ga,row.gd].map((n,j)=><td key={j}>{n}</td>)}
          <td className="font-bold text-accent-ink">{row.points}{!!row.adjustment&&<small className="ml-1 text-muted" title="Points adjustment">({row.adjustment>0?'+':''}{row.adjustment})</small>}</td><td><span className="club-form" aria-label={'Recent form: '+(form.get(row.club)?.map(r=>r.result).join(' ')||'unavailable')}>{Array.from({length:5-(form.get(row.club)?.length??0)},(_,i)=><span className="unknown" key={'unknown'+i} title="No recorded result">–</span>)}{form.get(row.club)?.map(r=><span className={r.result} key={r.match.id} title={(r.match.date??'Date unknown')+' · '+(e.clubs[r.opponent]?.name??r.opponent)+' · '+(r.match.home===row.club?r.match.score?.hg+'–'+r.match.score?.ag:r.match.score?.ag+'–'+r.match.score?.hg)+(r.match.score?.kicks?' · Pens '+(r.match.home===row.club?r.match.score.kicks.join('–'):[...r.match.score.kicks].reverse().join('–')):'')}>{r.result}</span>)}</span></td>
        </tr>})}</tbody>
      </table></div>
    </div>:!!Object.keys(e.clubs).length&&!e.fixtures.some(knockout)&&!phases.length&&!pack?.ties?.length && <p className="p-4">{e.deferred&&e.warnings?.some(w=>w.includes('Opening standings unknown'))?'Verified historical opening results are missing, so standings and awards are deferred. Lightweight mode is not the cause. See Clubs for the recorded participants.':e.deferred?'This edition is deferred because the required sporting data or rules are not settled. See Clubs for the recorded participants.':'No league table is available for this edition. See Clubs for the recorded participants.'}</p>}
    {openFixture&&<HeadToHead edition={e} open={openFixture}/>}
    {e.transfers?.map(route=><p className="border-t border-line p-3" key={route.club+route.target+route.stage}>
      <ClubLink club={e.clubs[route.club]} name={route.club}/> → {switchCompetition&&packs.some(p=>p.competition===route.target)?
        <button className="text-accent-ink underline" onClick={()=>switchCompetition(route.target)}>{competitionLabel(route.target)}</button>:<CompetitionLink code={route.target} label={packs.find(p=>p.competition===route.target)?.title??route.target}/>} · {route.stage}</p>)}
    {e.movements.map(m=><p className="border-t border-line p-3" key={m.club+m.kind+m.target}>
      <ClubLink club={e.clubs[m.club]} name={m.club}/> · {m.kind} → <CompetitionLink code={m.target} label={packs.find(p=>p.competition===m.target)?.title??m.target}/>{m.entry && ' · '+m.entry.split('.')[1]}</p>)}
  </>;
}

function ScorerHistory({edition:e,firstUnplayed}:{edition:Edition;firstUnplayed?:string}){
  const rows=useMemo(()=>{
    const totals=new Map<string,{name:string;club:string;goals:number}>();
    for(const f of e.fixtures)if(f.counts&&realisedScore(f,firstUnplayed)&&!f.historicalUnknown)for(const g of fixtureScorers(f))if(!g.ownGoal){
      const key=g.teamId+'/'+(g.id??g.name),row=totals.get(key)??{name:g.name,club:g.teamId,goals:0};row.goals++;totals.set(key,row);
    }
    return [...totals.values()].sort((a,b)=>b.goals-a.goals||a.name.localeCompare(b.name)).slice(0,100);
  },[e.fixtures,firstUnplayed]);
  return <section className="p-3"><h3 className="font-bold">Top scorers</h3><p className="text-xs text-muted">Recorded scorers only; includes lightweight and archived results. Unknown scorers are excluded.</p>{rows.length?<div className="overflow-auto"><table className="fm-data w-full"><thead><tr><th>Player</th><th>Club</th><th>Goals</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.name}</td><td><ClubLink club={e.clubs[r.club]}/></td><td>{r.goals}</td></tr>)}</tbody></table></div>:<p className="text-sm text-muted">Scorers unavailable.</p>}</section>
}
export function ClubStats({edition:e,state}:{edition:Edition;state?:State}){
  // Resolve background reports only when the competition Stats tab is open.
  const teams=useMemo(()=>{
    const totals=new Map<string,{games:number;possession:number;xg:number;shots:number;target:number;corners:number;yellow:number;red:number}>();
    if(state)for(const f of e.fixtures){
      if(!realisedScore(f,state.date))continue;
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
  const reports=useMemo(()=>e.fixtures.flatMap(f=>f.counts&&realisedScore(f,state?.date)&&!f.historicalUnknown&&f.players?[f.players]:[]),[e.fixtures,state?.date]);
  const rows=useMemo(()=>{
    // Only link identities that are unambiguous within this club's reports.
    // Old name-only appearances remain displayable without guessing an ID.
    const names=new Map<string,Set<string|undefined>>();
    for(const r of reports)for(const [club,appearances] of Object.entries(r.lineups))for(const a of appearances){
      const key=club+'/'+a.name,ids=names.get(key)??new Set<string|undefined>();
      ids.add(a.playerId);names.set(key,ids);
    }
    return Object.values(e.clubs).flatMap(c=>playerTotals(c.id,reports).map(p=>{
      const ids=names.get(c.id+'/'+p.name);
      return {...p,club:c,playerId:ids?.size===1?[...ids][0]:undefined};
    })).sort((a,b)=>b.goals-a.goals||b.assists-a.assists||b.minutes-a.minutes)
  },[e.clubs,reports]);
  const teamSort=useColumnSort(teams,[([id])=>e.clubs[id]?.name,([,r])=>r.games,([,r])=>r.possession/r.games,([,r])=>r.xg,([,r])=>r.shots,([,r])=>r.target,([,r])=>r.corners,([,r])=>r.yellow,([,r])=>r.red]);
  const playerSort=useColumnSort(rows,[r=>r.name,r=>r.club.name,r=>r.apps,r=>r.goals,r=>r.assists,r=>r.yellow,r=>r.red]);
  return <div className="grid min-w-0 gap-3 p-3">
    {e.fixtures.some(f=>f.compact&&realisedScore(f,state?.date))&&<ScorerHistory edition={e} firstUnplayed={state?.date}/>}
    {!!teams.length&&<div className="min-w-0 overflow-auto">
      <table aria-label="Simulated team statistics" className="fm-data w-full">
        <caption className="pb-2 text-left text-xs text-muted">Simulated match reports only · Average possession and cumulative totals</caption>
        <thead><tr>{['Club','Matches','Possession','xG','Shots','On target','Corners','Yellow','Red'].map((t,i)=>teamSort.header(t,i))}</tr></thead>
        <tbody>{teamSort.ordered.map(({row:[id,r]})=><tr key={id}><td><ClubLink club={e.clubs[id]}/></td><td>{r.games}</td>
          <td>{Math.round(r.possession/r.games)}%</td><td>{r.xg.toFixed(2)}</td><td>{r.shots}</td>
          <td>{r.target}</td><td>{r.corners}</td><td>{r.yellow}</td><td>{r.red}</td></tr>)}</tbody>
      </table>
    </div>}
    <p className="text-xs text-muted">{reports.length} matches with available player reports. Top 100 by selected column (default: goals). Unavailable historical data excluded.</p>
    {rows.length?<div className="overflow-auto"><table className="fm-data w-full">
      <thead><tr>{['Player','Club','Apps','Goals','Assists','Yellow','Red'].map((t,i)=>playerSort.header(t,i))}</tr></thead>
      <tbody>{playerSort.ordered.slice(0,100).map(({row:r,index:i})=><tr key={r.club.id+r.name+i}><td><EntityLink target={r.playerId?{kind:'player',id:r.playerId,label:r.name,club:r.club,competition:e.competition,season:e.season,stats:r}:undefined}>{r.name}</EntityLink></td>
        <td><ClubLink club={r.club}/></td>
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
      <CompetitionLogo code={e.competition} size={20}/>{e.season}</button>{e.periodChampions&&Object.entries(e.periodChampions).map(([period,id])=>id&&<span key={period} className="mr-3 inline-flex items-center gap-1 text-sm">{period==='opening'?'Apertura':e.competition==='COL.1'?'Finalización':'Clausura'} · <ClubLink club={e.clubs[id]}/></span>)}{(!e.periodChampions||/^(ARG|VEN|URU|PER)\.1$/.test(e.competition))&&e.champion&&<ClubLink club={e.clubs[e.champion]}/>} {e.supportersShield&&<span className="mr-3 inline-flex items-center gap-1 text-sm">Supporters' Shield · <ClubLink club={e.clubs[e.supportersShield]}/></span>}
    {selected===e.season && <>
      <p className="px-4 text-xs text-amber-ink">Editing an earlier season recalculates dependent results and places. Branch first to keep both histories.</p>
      <Table openFixture={f=>setFocus(last=>({id:f.id,request:(last?.request??0)+1}))} edition={e} pack={pack} packs={packs} state={state} coefficients={coefficients}/>
      <ScorerHistory edition={e} firstUnplayed={state?.date}/>
      <Matches state={state} key={focus?.request} focus={focus?.id} edition={e} detailed={detailed} playable={false} act={action=>{
        if(action.type==='edit'||action.type==='regenerate') act({...action,season:e.season});
      }}/>
    </>}
  </div>)}</>;
}

const MatchCard=memo(function MatchCard({fixture,clubs,select}:{fixture:Fixture;clubs:Edition['clubs'];select:(id:string)=>void}){
  return <ClubFixtureCard fixture={fixture} clubs={clubs} select={()=>select(fixture.id)}/>
});

export function Matches({edition:e,state,detailed,act,playable,focus,busy,editor,recovery,checkpoint}:{recovery?:EditResume;checkpoint?:{id:string;combined:boolean;navigation:number};editor?:(club:Club)=>React.ReactNode;state?:State;focus?:string;edition:Edition;detailed:boolean;act?:Act;playable:boolean;busy?:boolean}) {
  const [selectedMatch,setSelectedMatch]=useState(recovery?.selected??focus??'');
  const [openingMode,setOpeningMode]=useState<'report'|'edit'|'watch'>('report');
  const openMatch=useCallback((id:string,mode:'report'|'edit'|'watch'='report')=>{setOpeningMode(mode);setSelectedMatch(id)},[]);
  const [filter,setFilter]=useState(recovery?.filter??'all');
  const [limit,setLimit]=useState(recovery?.limit??40);
  const [team,setTeam]=useState(recovery?.team??'');
  const [single,setSingle]=useState(recovery?.single??focus);
  const checkpointEnabled=useRef(!!recovery);
  const lastScroll=useRef(recovery?.scroll);
  const navigation=useRef(checkpoint?.navigation);
  useLayoutEffect(()=>{
    if(navigation.current!==checkpoint?.navigation){
      checkpointEnabled.current=false;
      navigation.current=checkpoint?.navigation;
    }
  },[checkpoint?.navigation]);
  const capture=useCallback(()=>{
    if(!checkpoint||!checkpointEnabled.current)return;
    writeEditResume(checkpoint.combined,{id:checkpoint.id,competition:e.competition,season:e.season,
      selected:selectedMatch,single,filter,team,limit,scroll:lastScroll.current??window.scrollY,
      pinsOpen:!!document.querySelector<HTMLDetailsElement>('.club-pin-manager')?.open});
  },[checkpoint?.id,checkpoint?.combined,checkpoint?.navigation,e.competition,e.season,selectedMatch,single,filter,team,limit]);
  useLayoutEffect(()=>{
    if(recovery)window.scrollTo(0,recovery.scroll);
  },[]);
  useEffect(()=>{
    if(!checkpoint)return;
    capture();
    let timer:number|undefined;
    const scrolled=()=>{
      lastScroll.current=window.scrollY;
      if(checkpointEnabled.current){clearTimeout(timer);timer=window.setTimeout(capture,120)}
    };
    const persist=()=>capture();
    window.addEventListener('scroll',scrolled,{passive:true});
    window.addEventListener('pagehide',persist);
    return ()=>{clearTimeout(timer);window.removeEventListener('scroll',scrolled);window.removeEventListener('pagehide',persist)};
  },[capture]);
  const matchAct:Act|undefined=act&&((action)=>{
    if(action.type==='edit'&&checkpoint){
      checkpointEnabled.current=true;
      lastScroll.current=window.scrollY;
      capture();
    }
    act(action);
  });
  const legs=useMemo(()=>new Map(e.fixtures.map(g=>[g.id,g])),[e.fixtures]);
  const focused=single&&legs.has(single);
  const matches=useMemo(()=>e.fixtures.filter(visibleFixture)
    .filter(f=>focused?f.id===single:(!team||f.home===team||f.away===team)&&
      (filter==='all'||(filter==='upcoming'?!realisedScore(f,state?.date)&&!f.historicalUnknown:filter==='played'?realisedScore(f,state?.date):f.source==='edited')))
    .sort((a,b)=>{
      const played=realisedScore(a,state?.date);
      return Number(played)-Number(realisedScore(b,state?.date)) || (a.date??'').localeCompare(b.date??'')*(played?-1:1);
    }),[e.fixtures,focused,single,team,filter,state?.date]);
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
        <MatchCard fixture={f} clubs={e.clubs} select={openMatch}/>
        {f.score&&!realisedScore(f,state?.date)&&<p className="px-2 pt-1 text-xs text-muted">Predetermined · Counts when the calendar passes this date.</p>}
        {first&&f.score&&<p className="px-2 pt-1 text-xs text-muted">Aggregate {first.ag+f.score.hg} – {first.hg+f.score.ag}</p>}
        {f.awayGoalsRule&&<p className="px-2 pt-1 text-xs text-muted">Away goals decide a level aggregate; penalties if still tied.</p>}
        {f.drawWinner&&<p className="px-2 pt-1 text-xs text-muted"><ClubLink club={e.clubs[f.drawWinner]}/> advances if level{f.noExtraTime?' on aggregate':' after extra time'}.</p>}
        {f.score?.regulation&&<p className="px-2 pt-1 text-xs text-muted">After extra time · 90 min {f.score.regulation.join(' – ')}</p>}
        {f.winner&&<p className="px-2 pt-1 text-xs text-accent-ink">Tie winner · <ClubLink club={e.clubs[f.winner]}/></p>}
        {(editable||canPlay)&&<div className="mt-2 flex flex-wrap gap-2">
          {editable&&<button className="fm-btn" disabled={busy} onClick={()=>openMatch(f.id,'edit')}>{f.score?'Edit result':'Enter result'}</button>}
          {canPlay&&(blocked?<p className="text-xs text-muted">Simulate the first leg before the return match.</p>:<>
            {state&&!(state.options.compactReports&&state.settings[e.competition]==='background')&&<button className="fm-btn fm-btn-primary" disabled={busy} onClick={()=>{openMatch(f.id,'watch');act!({type:'simulate',competition:e.competition,match:f.id})}}>Watch Match</button>}
            <button className="fm-btn" disabled={busy} onClick={()=>act!({type:'simulate',competition:e.competition,match:f.id})}>Sim Match</button>
          </>)}
        </div>}
        {detailed&&f.score&&!f.players&&!f.compact&&<p className="mt-1 text-xs text-muted">Team-level result · No individual match report available.</p>}
      </div>})}
    </div>
    {selectedMatch&&legs.has(selectedMatch)&&(()=>{
      const f=legs.get(selectedMatch)!;
      return <ClubMatchCentre editor={editor} key={f.id} fixture={f} edition={e} busy={busy} state={state} close={()=>setSelectedMatch('')}
        initialEditing={openingMode==='edit'} initialWatch={openingMode==='watch'} {...matchControls(e,f,state,matchAct,playable)}/>;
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
  const canManage=detailed||!!state?.options?.compactReports&&settings[pack.competition]==='background';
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
        <div className="flex min-w-0 items-center gap-2"><div className="min-w-0 [overflow-wrap:anywhere]"><strong><ClubLink club={c} size={36}/></strong> · <AssociationLink code={c.association} label={c.association}/>
          <p className="text-xs text-muted">UEFA coefficient · {coefficients?.scores[c.id]?.toFixed(3)??'Unknown'}</p>
          {c.profile?.identityReview && <p className="text-xs">Club identity under review</p>}
          {detailed && <p className="text-xs text-muted">{c.profile?.squad==='senior'?'Dated senior list':
            c.profile?.squad?'Game reference only':'No dated squad available'}</p>}
        </div></div>
        {!selected&&<button className="fm-btn" onClick={()=>{setSelected(c.id);document.getElementById('competition-detail')?.focus()}}>View record</button>}
        {canManage&&state&&<TeamButton open={manager===c.id} toggle={()=>manage(manager===c.id?'':c.id)}/>}
        {detailed && c.profile?.squad && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='squad'} onClick={()=>toggle(c,'squad')}>Squad</button>}
        {detailed && clubDetails.has(c.id) && <button className="fm-btn" aria-expanded={open?.club.id===c.id && open.kind==='observations'} onClick={()=>toggle(c,'observations')}>Player observations</button>}
      </div>
      {selected===c.id&&<ClubRecord id={c.id} state={state} current={edition} packs={packs}/>}
      {state&&canManage&&manager===c.id&&<ClubEditor index={index} club={c} db={db} state={state} pack={pack} settings={settings} act={act} version={version}/>}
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
    {history.morale!==undefined&&<p className="p-2 text-sm">Morale · {Math.round(history.morale)}</p>}
    {history.suspensions?.length?<section className="p-2 text-sm">
      <strong>Suspensions{history.nextCompetition?' · Next fixture '+history.nextCompetition:''}</strong>
      {history.suspensions.map(({id,scope,remaining,reason},i)=><p key={id+i}>
        {roster.find(p=>p.id===id)?.name??id} · {scope} · {remaining} {remaining===1?'match':'matches'} left · {reason}
      </p>)}
    </section>:null}
    {history.warnings?.length?<section className="p-2 text-sm">
      <strong>One booking from suspension · {history.nextCompetition}</strong>
      {history.warnings.map(({id,total,length})=><p key={id}>{roster.find(p=>p.id===id)?.name??id} · {total} yellows · {length} {length===1?'match':'matches'} at risk</p>)}
    </section>:null}
    <TeamEditor club modernClub={(state.options.scoringPolicy==='club-goals-v5'||state.options.scoringPolicy==='club-goals-v6')} extended={!!state.options.extendedShapes} adaptive={state.options.gridPolicy==='adaptive-v1'} naturalOnly={!!state.options.naturalPositions} realOnly={realOnly} id={club.id} name={club.name} roster={roster} year={Number(state.date.slice(0,4))} {...history}
      enabled={!!coach?.enabled} saved={selected?.inactive?undefined:selected?.plan}
      note={source+' Save an automatic or manual team plan to influence match calculations in either simulation level.'} save={(enabled,plan)=>act({type:'manage',club:club.id,enabled,selection:plan?{plan,roster}:undefined})}/>
  </div>
}
