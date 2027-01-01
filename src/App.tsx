import {parkSelection,selectEdition} from './engine/calendarSelection';
import {NationalCalendar} from './components/NationalCalendar';
import {nationalFixtureDate} from './engine/nationalFixtureDates';
import {startDatedNational,nextDatedNationalEvent} from './engine/standaloneNational';
import {day} from './engine/dateMath';
import {isCalendarDate,lastNationalDate} from './engine/nationalCalendarDate';
import {prepareSelections} from './data/selectionSource';
import {Workshop} from './workshop/Entry'
import {runSimulation,warmSimulation} from './engine/timelineClient';
import type {Simulation} from './engine/timelineTasks';
import {finishTournament,holdVote,prepareVenues,nextTemplateId} from './engine/timelineCommands';
import {simulationId,runCommand,startTimeline} from './engine/simulationContext';
import { MAX_TIMELINE_YEAR } from './data/timelineYears';
import {emptyTitles} from './data/nations';
import {abandonWithRecord,reconcilePlayerRatings,rollbackTournament,resetPreview} from './engine/matchChanges';
import type {FixedResult} from './engine/resultRules';
import {careerEditions} from './engine/timelineStats';
import {type FixtureCommand, advanceReviewedZone,pendingReview,startRecordedUnlKnockouts,startFinalRounds,restoreDiscipline,getAllTournamentMatches} from './engine/simulator';
import {Modal} from './components/Modal';
import {processEventsUpToYear} from './engine/calendarAdvance';
import {competitionMode} from './engine/competitionFormats';
import { forkRussiaPlayoff, setEligibilityDecision } from './engine/decisionBranch';
import { entryDecisions } from './data/participation';
import React, { useEffect, useState } from 'react';
import { Sidebar, NavScreen } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ScenarioModal } from './components/ScenarioModal';
import { StartPage } from './components/StartPage';
import { UpdateLogModal } from './components/UpdateLogModal';
import {
  CustomTournamentModal,
  loadGlobalCustomTemplates,
} from './components/CustomTournamentModal';
import { CURRENT_APP_VERSION, UPDATE_LOG_STORAGE_KEY } from './data/changelog';
import { SCENARIO_PRESETS } from './data/scenarios';
import {useTimeline} from './save/useTimeline';
import {FastForward} from './components/FastForward';
import {
  CompetitionType,
  Confederation,
  CustomTournamentTemplate,
  DrawMode,
  HostVoteResult,
  ScenarioPreset,
  ScheduledCalendarActivity,
  SimSettings,
  TimelineState,
  Tournament,
  TournamentSize,
} from './types';
import {
  startRecordedStage,
  restoreAfcon2027Draw,
  applyGeopoliticalEvent,
  clampElo,
  COMPETITION_META,
  createCustomTournamentFromTemplate,
  createInitialState,
  createEdition,
  setHistoricalFixtureCancellation,
  drawQualificationPlayoffs,
  exportChronicleMarkdown,
  finalizeQualificationsAndDrawFinals,
  isSingleTableTournament,
  isZoneQualifyingDone,
  needsFinalsSecondGroupStage,
  type QualSwapSlot,
  redrawFinalsGroups,
  redrawQualificationZone,
  swapFinalsGroupTeams,
  swapQualificationZoneTeams,
} from './engine/simulator';
import {
  getScheduledActivitiesForYear,

  resolveWorldCupSizeForYear,
} from './engine/schedule';
import { getHistoricalQualifyingDraw, getHistoricalFinalsDraw } from './data/historicalDraws';
import { createCustomYearState } from './engine/worldBuilder';

import {deferredView} from './components/deferredView';

// These views receive the timeline and callbacks bound to that snapshot.
// Save receipts, progress and toast updates don't change their content.
const TournamentView=React.memo(deferredView(()=>import('./components/TournamentView').then(m=>m.TournamentView)),
  (before,after)=>before.state===after.state);
const HostVotingView=deferredView(()=>import('./components/HostVotingView').then(m=>m.HostVotingView));
const TimelineView=deferredView(()=>import('./components/TimelineView').then(m=>m.TimelineView));
const WorldRankingsView=deferredView(()=>import('./components/WorldRankingsView').then(m=>m.WorldRankingsView));
const NationModal=deferredView(()=>import('./components/NationModal').then(m=>m.NationModal));
const TournamentArchiveModal=deferredView(()=>import('./components/TournamentArchiveModal').then(m=>m.TournamentArchiveModal));
const WorldMapView=React.memo(deferredView(()=>import('./components/WorldMapView').then(m=>m.WorldMapView)),
  (before,after)=>before.state===after.state && before.initialTournamentId===after.initialTournamentId);
const MetricsGuideView=deferredView(()=>import('./components/MetricsGuideView').then(m=>m.MetricsGuideView));
const WorldEditorView=deferredView(()=>import('./components/WorldEditorView').then(m=>m.WorldEditorView));
const ArchiveGamesView=deferredView(()=>import('./components/ArchiveGamesView').then(m=>m.ArchiveGamesView));

function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type NationalSession=Omit<ReturnType<typeof useTimeline>,'summary'> & {summary?:{id?:string;name:string}};
type AppProps={useSession?:(...args:Parameters<typeof useTimeline>)=>NationalSession;
  shared?:{back:()=>void;advance:(year:number)=>void;club?:import('./club/saves').Timeline}};
export default function App({useSession=useTimeline,shared}:AppProps={}) {
  const [showStartPage, setShowStartPage] = useState(!shared);
  const [preview,setPreview]=useState(false);
  const [simulating,setSimulating]=useState(false);
  const timeline=useSession(()=>{
    setSelectedNationId(null);
    setArchiveTournamentId(null);
    setMapFocusTournamentId(null);
    setCustomModalPreselectedIds(undefined);
    setShowCustomModal(false);
    setPreview(false);
    setReviewExit(false);
    setToast(null);
    setScenarioModalOpen(false);
    setLatestHostVote(null);
    setShowStartPage(false);
    setActiveScreen('TOURNAMENT');
  },()=>handleExportMarkdown(),simulating);
  const {state,hasSession:hasSavedSession,restore:handleImportJson}=timeline;
  // Manual edits start a new branch from the last committed year.
  const setState:React.Dispatch<React.SetStateAction<TimelineState>>=action=>timeline.setState(previous=>{
    const next=typeof action==='function'?runCommand(previous,action):action;
    return previous.forward && next!==previous ? {...next,forward:undefined} : next;
  });
  const [activeScreen, setActiveScreen] = useState<NavScreen>('TOURNAMENT');
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [selectedNationId, setSelectedNationId] = useState<string | null>(null);
  const [archiveTournamentId, setArchiveTournamentId] = useState<string | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customModalPreselectedIds, setCustomModalPreselectedIds] = useState<string[] | undefined>(undefined);
  const [mapFocusTournamentId, setMapFocusTournamentId] = useState<string | null>(null);
  const [latestHostVote, setLatestHostVote] = useState<HostVoteResult | null>(null);
  const toastId=React.useRef(0);
  const [toast,setToast]=useState<{id:number;text:string} | null>(null);
  useEffect(()=>{
    if(!toast) return;
    const timer=setTimeout(()=>setToast(active=>active?.id===toast.id?null:active),3200);
    return ()=>clearTimeout(timer);
  },[toast]);
  const feedback=<div role="status" aria-atomic="true">
    {toast && <div key={toast.id} className="pointer-events-none fixed bottom-4 right-4 z-50 max-w-[90vw] rounded-md border border-accent/50 bg-surface px-4 py-2 text-xs font-semibold text-heading shadow-2xl">
      {toast.text}
    </div>}
  </div>;
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(() => {
    try {
      return localStorage.getItem(UPDATE_LOG_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [showUpdateLog,setShowUpdateLog]=useState(false);
  const [updatesLater,setUpdatesLater]=useState(false);
  const hasUnreadUpdates = lastSeenVersion !== CURRENT_APP_VERSION;
  const handleAcknowledgeUpdates = () => {
    try {
      localStorage.setItem(UPDATE_LOG_STORAGE_KEY, CURRENT_APP_VERSION);
    } catch {
      // ignore storage errors
    }
    setLastSeenVersion(CURRENT_APP_VERSION);
    setShowUpdateLog(false);
  };

  const showToast = (msg: string) => {
    setToast({id:++toastId.current,text:msg});
  };

  useEffect(()=>{if(!showStartPage) warmSimulation()},[showStartPage]);
  const inFlight=React.useRef(false);
  async function perform(job:Simulation){
    if(inFlight.current) return;
    if(shared&&('year' in job)&&(job.kind==='advance'||job.kind==='skip')){
      shared.advance(job.year);return;
    }
    if(shared&&state.activeTournament?.historicalIncomplete){
      return showToast('Historical fixtures are incomplete. Unsourced matches remain unknown.');
    }
    inFlight.current=true;
    setSimulating(true);
    try{
      const outcome=await runSimulation(state,shared&&(job.kind==='fixtures'||job.kind==='edit')?{...job,sharedCalendar:{date:shared.club?.date,cutoff:shared.club?.national?.historicalCutoff}}:job);
      // Never publish over a newer state or a timeline switch.
      let applied=false;
      timeline.setState(current=>{
        if(current!==state) return current;
        applied=true;
        return outcome.state;
      });
      if(!applied) return;
      if(outcome.notice) showToast(outcome.notice);
      return outcome;
    }catch(error){
      const prefix=job.kind==='advance'?'Year unchanged. ':'';
      showToast(prefix+(error instanceof Error?error.message:String(error)));
    }finally{
      inFlight.current=false;
      setSimulating(false);
    }
  }

  const handleSelectScenario = async (preset: ScenarioPreset, customSettings?: SimSettings) => {
    const base = startTimeline(()=>createInitialState(preset));
    base.customStadiums??=[];
    base.ongoingTournaments??=[];
    base.customTemplates=state.customTemplates??loadGlobalCustomTemplates();
    if(!await timeline.launch(
      customSettings
        ? { ...base, settings: { ...base.settings, ...customSettings },
            events: base.events.map(e => e.id === 'm_ww2_1940' ? { ...e, enabled: !customSettings.ignoreWw2Pause } : e) }
        : base
    ))return;

    setShowStartPage(false);
    setLatestHostVote(null);
    setActiveScreen('TOURNAMENT');
    showToast(`Loaded scenario: ${preset.name}`);
  };

  const handleStartCustomYear = async (
    year: number,
    all211Immediate: boolean,
    customSettings?: SimSettings
  ) => {
    const clamped = Math.max(1904, Math.min(MAX_TIMELINE_YEAR, year));
    const base = startTimeline(()=>createCustomYearState(clamped, { all211Immediate, disableWw2: customSettings?.ignoreWw2Pause }));
    base.customStadiums??=[];
    base.ongoingTournaments??=[];
    base.customTemplates=state.customTemplates??loadGlobalCustomTemplates();
    if(!await timeline.launch(
      customSettings
        ? { ...base, settings: { ...base.settings, ...customSettings },
            events: base.events.map(e => e.id === 'm_ww2_1940' ? { ...e, enabled: !customSettings.ignoreWw2Pause } : e) }
        : base
    ))return;

    setShowStartPage(false);
    setLatestHostVote(null);
    setActiveScreen('TOURNAMENT');
    showToast(`Started custom timeline in ${clamped}`);
  };

  const handleLaunchDated = async (date:string,settings:SimSettings) => {
    try{
      await prepareSelections();
      const base=startDatedNational(date,settings);
      base.customTemplates=state.customTemplates??loadGlobalCustomTemplates();
      if(!await timeline.launch(base))return;
      setShowStartPage(false);setLatestHostVote(null);setActiveScreen('TOURNAMENT');
      showToast(`Started national calendar on ${date}`);
    }catch(error){showToast(error instanceof Error?error.message:String(error));}
  };
  const handleChangeDate = async (date:string) => {
    const current=state.nationalCalendar?.date;
    if(!current||!isCalendarDate(date)||date<=current||date>lastNationalDate)return;
    await perform({kind:'advance-date',date});
  };

  const handleChangeYear = async (year:number) => {
    if(!Number.isInteger(year)||year<1904||year>MAX_TIMELINE_YEAR||year===state.currentYear) return;
    if(shared){
      if(year>state.currentYear)shared.advance(year);
      else showToast('Branch your shared save before changing its starting date.');
      return;
    }
    if(state.nationalCalendar&&year>state.currentYear){await handleChangeDate(year+'-01-01');return;}
    if(year>state.currentYear){
      if(!window.confirm(`Advance to ${year}? Keep the current world and tournaments. Apply calendar events and annual rating changes. Enabled competitions will be skipped.`)) return;
      await perform({kind:'skip',year});
      return;
    }
    if(timeline.saving||timeline.error) return showToast('Finish saving before rebuilding the timeline.');
    if(!window.confirm(`Start a separate world in ${year}? This keeps your current timeline and copies your settings, custom cups and stadiums. To replay a saved position instead, use Timelines.`)) return;
    const rebuilt=startTimeline(()=>createCustomYearState(year,{
      all211Immediate:state.all211Immediate??(state.scenarioName.includes('All-211')||state.scenarioId==='modern_2026'),
      disableWw2:state.settings.ignoreWw2Pause
    }));
    // Retain custom identities referenced by templates and stadiums without carrying future trophies.
    for(const [id,n] of Object.entries(state.nations)) if(!rebuilt.nations[id])
      rebuilt.nations[id]={...n,workloads:undefined,active:false,titles:emptyTitles(),tempPrestigeBoost:0};
    if(await timeline.launch({...rebuilt,settings:state.settings,customTemplates:state.customTemplates,customStadiums:state.customStadiums}))
      showToast('Started a separate timeline in '+year);
  };

  const handleUpdateSettings = (partial: Partial<SimSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleRecordHostVote = (competition:CompetitionType,bids?:string[]) => {
    let result:HostVoteResult|null=null;
    setState(prev=>{
      const {state:next,vote}=holdVote(prev,competition,bids);
      result=vote;
      if(vote){
        setLatestHostVote(vote);
        showToast(vote.summary);
      }
      return next;
    });
    return result;
  };

  const handleStartTournament = (
    type: CompetitionType,
    hostIdOrIds?: string | string[],
    size?: TournamentSize | 'AUTO',
    withQualifications = false,
    hostVote?: HostVoteResult,
    drawMode: DrawMode = 'SEEDED_POTS',
    guestIds?: string[]
  ) => {
    if(shared||state.nationalCalendar){
      const existing=state.ongoingTournaments?.find(o=>o.type===type&&o.status!=='FINISHED'&&!o.historicalIncomplete);
      if(existing)handleResumeOngoingTournament(existing.id);
      else showToast('Use an open competition from the national calendar. Recorded editions cannot be restarted.');
      return;
    }
    setState((prev) => {
      const withEvents = processEventsUpToYear(prev, prev.currentYear);
      const t=createEdition({year:withEvents.currentYear,type,nations:withEvents.nations,settings:withEvents.settings,
        explicitSize:size,preferredHostIdOrIds:hostIdOrIds,withQualifications,hostVote,drawMode,guestIds,
        completedTournaments:withEvents.tournaments});
      if (!t) {
        showToast('Not enough active nations for this competition.');
        return withEvents;
      }
      const exp = prepareVenues(withEvents,t);
      if (exp.newStadiums.length > 0) {
        showToast(`${exp.newStadiums.length} new host stadium${exp.newStadiums.length > 1 ? 's' : ''} constructed for ${t.year}!`);
      }
      return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: t };
    });
  };

  const handleInstantTournament = (
    type: CompetitionType,
    hostIdOrIds?: string | string[],
    size?: TournamentSize | 'AUTO',
    withQualifications = false,
    hostVote?: HostVoteResult,
    drawMode: DrawMode = 'SEEDED_POTS',
    guestIds?: string[]
  ) => {
    if(shared||state.nationalCalendar){showToast('Open the existing competition and simulate its remaining fixtures.');return;}
    void perform({kind:'instant',type,hosts:hostIdOrIds,size,qualifying:withQualifications,
      vote:hostVote,draw:drawMode,guests:guestIds});
  };

  const handleAdvanceYear = (delta:number) => {
    const nextYear=Math.min(MAX_TIMELINE_YEAR,state.currentYear+delta);
    if(!Number.isInteger(nextYear)||nextYear<=state.currentYear) return;
    void perform({kind:'advance',year:nextYear});
  };

  const handleJumpToNextEvent = async () => {
    if(state.nationalCalendar){
      const next=nextDatedNationalEvent(state);
      if(next)await handleChangeDate(next);else showToast('No future scheduled national event.');
      return;
    }
    const maxSearch = Math.min(MAX_TIMELINE_YEAR, state.currentYear + 20);
    let targetY: number | null = null;
    for (let y = state.currentYear + 1; y <= maxSearch; y++) {
      const acts = getScheduledActivitiesForYear(
        y,
        state.scenarioId,
        Boolean(state.settings.disableNationsLeague),
        {
          startYear: state.startYear,
          disabledCompetitions: state.settings.disabledCompetitions,
                  enableConcacafNationsLeague:state.settings.enableConcacafNationsLeague,
          disableWw2: state.settings.ignoreWw2Pause,
          disableWw1: state.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false),
          customTemplates: state.customTemplates,
        }
      );
      if (acts.length > 0) {
        targetY = y;
        break;
      }
    }
    if (targetY === null) {
      showToast('No enabled scheduled competitions in the next 20 years.');
    } else if(await perform({kind:'skip',year:targetY})) {
      showToast(`Jumped to ${targetY} next scheduled event`);
    }
  };

  const simulate=async(cmd:FixtureCommand)=>{
    const t=state.activeTournament;
    if(!t) return;
    const outcome=await perform({kind:'fixtures',command:cmd});
    if(!outcome) return;
    const {state:next,playedCount}=outcome;
    const updatedTournament=next.activeTournament!;
    if(updatedTournament.qualificationZones?.some(pendingReview))
      showToast('Review UEFA playoff eligibility before advancing.');
    else if((shared||state.nationalDate||state.nationalCalendar)&&playedCount)
      showToast(`${playedCount} fixtures simulated. Future results count after matchday.`);
    else if(cmd.mode==='group'&&cmd.group!==undefined){
      const groups=cmd.zone===undefined?t.groups:t.qualificationZones?.[cmd.zone]?.groups;
      showToast(`${groups?.[cmd.group]?.name} · ${playedCount} fixture${playedCount===1?'':'s'} played`);
    }
    else if(cmd.mode==='window') showToast(`${playedCount} fixtures played through ${state.currentYear}.`);
    else if(!playedCount&&t.status==='GROUPS'&&!t.knockoutMatches.length&&updatedTournament.knockoutMatches.length) showToast('Projected knockout draw ready.');
    else if(!playedCount&&(shared||state.nationalCalendar)) showToast('No remaining ready fixtures. Reserved results count after matchday.');
    else if(cmd.id&&!playedCount) showToast('Complete the preceding fixture first.');
  };
  const handleSimQualMatchday=(zone:number,id?:string,day?:number)=>simulate({mode:'day',zone,id,day});
  const handleSimQualZone=(zone:number)=>simulate({mode:'zone',zone});
  const handleSimAllQualifiers=()=>simulate({mode:'all'});
  const handleSimPlayoffRound=(id?:string)=>simulate({mode:'round',id});
  const handleSimAllPlayoffs=()=>simulate({mode:'playoffs'});
  const handleSimGroupStep=(id?:string,day?:number)=>simulate({mode:'day',id,day});
  const handleSimAllGroups=()=>simulate({mode:'all'});
  const handleSimKnockoutRound=(id?:string)=>simulate({mode:'round',id});
  const handleSimTournamentToEnd=()=>simulate({mode:(state.activeTournament?.projectedPath??state.activeTournament)?.status==='QUALIFYING'?'all':'instant'});
  const handleSimCurrentYearWindow=()=>simulate({mode:'window',maxYear:state.currentYear});
  const handleAdvanceQualZoneRound=(index:number)=>{
    if(state.activeTournament?.projectedPath){void simulate({mode:'zone',zone:index});return;}
    const t=state.activeTournament;
    const zone=t?.qualificationZones?.[index];
    if(!t||t.status!=='QUALIFYING'||!zone) return;
    if(pendingReview(zone)&&!window.confirm(`Russia is ${zone.playoffExclusions?.includes('russia')?'suspended from':'eligible for'} the playoffs. Confirm and advance? Cancel to change eligibility in UEFA.`)) return;
    try {
      setState(prev=>{
        const next=advanceReviewedZone(zone,t,prev.nations,prev.tournaments);
        return {...prev,activeTournament:{...t,qualificationZones:t.qualificationZones?.map(z=>z===zone?next:z)}};
      });
    } catch(error){showToast(String(error))}
  };
  const advanceDraw=(playoffs:boolean)=>{
    if(state.activeTournament?.projectedPath){void simulate({mode:'all'});return;}
    const t=state.activeTournament;
    if(!t||t.status!=='QUALIFYING'||!t.qualificationZones?.every(isZoneQualifyingDone)||t.qualificationZones.some(pendingReview)) return;
    if(t.playoffPhase==='ACTIVE'||playoffs!==(t.playoffPhase==='PENDING')) return;
    const draw=playoffs?drawQualificationPlayoffs:finalizeQualificationsAndDrawFinals;
    try {
      setState(prev=>({...prev,activeTournament:draw(t,prev.nations,prev.tournaments)}));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not complete the draw.');
    }
  };
  const handleDrawQualPlayoffs=()=>advanceDraw(true);
  const handleAdvanceQualToFinals=()=>advanceDraw(false);
  const handleStartKnockout=()=>{
    if(state.activeTournament?.projectedPath||state.activeTournament?.groups.some(g=>g.matches.some(m=>m.predetermined))){void simulate({mode:'round'});return;}
    setState(prev=>prev.activeTournament?{...prev,activeTournament:startFinalRounds(prev.activeTournament,prev.nations)}:prev);
  };

  const handleFinishTournament = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'FINISHED') return prev;

      const recorded=finishTournament(prev);
      showToast(`Recorded ${t.year} ${COMPETITION_META[t.type].shortLabel} to Chronicle`);
      return recorded;
    });
  };

  const [reviewExit,setReviewExit]=useState(false);
  const handleAbandonTournament=()=>setReviewExit(true);

  const handleParkTournament = () => {
    let parkedName = '';
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      parkedName = t.name;
      return parkSelection(prev);
    });
    if (parkedName) showToast(`Saved ${parkedName} progress to International Calendar`);
  };

  const handleResumeOngoingTournament = (tournamentId: string) => {
    setState((prev) => {
      const target = (prev.ongoingTournaments ?? []).find((o) => o.id === tournamentId);
      if (!target) return prev;
      if(prev.nationalCalendar&&target.historicalIncomplete){showToast('This historical competition has unresolved results and is read-only.');return prev;}
      showToast('Resumed '+target.name);
      return selectEdition(prev,target.id,!!(prev.nationalCalendar||shared));
    });
  };

  const handleStartCalendarActivity = (activity: ScheduledCalendarActivity, dMode: DrawMode) => {
    setState((prev) => {
      const existing = (prev.ongoingTournaments ?? []).find(
        (o) =>
          o.type === activity.type &&
          (!activity.editionId || o.editionId===activity.editionId) &&
          o.year === activity.finalsYear &&
          (!activity.customTemplateId || o.customTemplateId === activity.customTemplateId)
      );
      if (existing) {
        if(prev.nationalCalendar&&existing.historicalIncomplete){showToast('This historical competition has unresolved results and is read-only.');return prev;}
        return selectEdition(prev,existing.id,!!(prev.nationalCalendar||shared));
      }
      if(shared&&activity.type!=='CUSTOM'){
        showToast('Advance the shared calendar to open this competition.');
        return prev;
      }
      if(prev.nationalCalendar){showToast('Only open competitions can be resumed on the national calendar.');return prev;}
      const withEvents = processEventsUpToYear(prev, prev.currentYear);

      if (activity.type === 'CUSTOM' && activity.customTemplateId) {
        const tpl = (withEvents.customTemplates ?? []).find((x) => x.id === activity.customTemplateId);
        if (!tpl) {
          showToast('Custom tournament template not found.');
          return withEvents;
        }
        const customCreated = createCustomTournamentFromTemplate(
          activity.finalsYear,
          tpl,
          withEvents.nations,
          withEvents.settings,
          withEvents.tournaments, showToast
        );
        if (!customCreated) {
          return withEvents;
        }
        const exp = prepareVenues(withEvents,customCreated);
        showToast(`Started ${customCreated.name} (${activity.windowLabel})`);
        return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: customCreated };
      }

      if (activity.type === 'WORLD_CUP' && activity.finalsYear === 1918 && !withEvents.events.some(e=>e.id==='m_ww1_1914' && e.enabled === false)) {
        showToast('The 1918 World Cup was cancelled during World War I.');
        return withEvents;
      }
      const withQuals = activity.phase === 'QUALIFYING';
      const activeCount = Object.values(withEvents.nations).filter((n) => n.active).length;
      const wcSize =
        activity.type === 'WORLD_CUP' && dMode !== 'HISTORICAL_DRAW'
          ? resolveWorldCupSizeForYear(activity.finalsYear, activeCount, withEvents.settings)
          : 'AUTO';
      const created=createEdition({year:activity.finalsYear,type:activity.type,nations:withEvents.nations,
        settings:withEvents.settings,explicitSize:wcSize,withQualifications:withQuals,drawMode:dMode,
        completedTournaments:withEvents.tournaments,editionId:activity.editionId});
      if (!created) {
        showToast('Not enough active nations for this competition.');
        return withEvents;
      }
      const exp = prepareVenues(withEvents,created);
      showToast(`Started ${created.name} (${activity.windowLabel})`);
      return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: created };
    });
  };

  const handleLaunchCustomTemplate = (template: CustomTournamentTemplate) => {
    setState((prev) => {
      const withEvents = processEventsUpToYear(prev, prev.currentYear);
      const created = createCustomTournamentFromTemplate(
        withEvents.currentYear,
        template,
        withEvents.nations,
        withEvents.settings,
        withEvents.tournaments, showToast
      );
      if (!created) {
        return withEvents;
      }
      const exp = prepareVenues(withEvents,created);
      showToast(`Launched ${created.name}`);
      return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: created };
    });
  };

  const handleSaveCustomTemplate = (batch: CustomTournamentTemplate[]) => {
    setState(prev=>({...prev,customTemplates:[...prev.customTemplates??[],...batch]}));
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setState((prev) => {
      const next = (prev.customTemplates ?? []).filter((t) => t.id !== templateId);
      return { ...prev, customTemplates: next };
    });
  };

  const handleToggleCustomTemplateEnabled = (templateId: string) => {
    setState((prev) => {
      const next = (prev.customTemplates ?? []).map((t) =>
        t.id === templateId ? { ...t, enabled: !t.enabled } : t
      );
      return { ...prev, customTemplates: next };
    });
  };

  const handleOverrideMatch=async(id:string,result?:FixedResult,regenerate=false)=>{
    const edition=state.activeTournament;
    const fixture=edition&&getAllTournamentMatches(edition).find(m=>m.id===id);
    if((shared||state.nationalCalendar)&&edition&&fixture){
      const cutoff=shared?.club?.national?.historicalCutoff??state.nationalCalendar?.cutoff;
      if(cutoff&&nationalFixtureDate(edition,fixture)<cutoff){
        showToast('Recorded pre-start fixtures are read-only.');return false;
      }
    }
    return !!await perform({kind:'edit',id,result,regenerate});
  };
  const handleResimMatch=(id:string)=>handleOverrideMatch(id);

  const handleToggleEvent = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, enabled: !e.enabled } : e)),
    }));
  };

  const handleTriggerEventNow = (eventId: string) => {
    setState((prev) => {
      const ev = prev.events.find((e) => e.id === eventId);
      if (!ev || ev.triggered) return prev;
      if (
        (ev.type === 'DISSOLVE' || ev.type === 'MERGE' || ev.type === 'ELO_SHIFT' || ev.type === 'BAN_NATION' || ev.type === 'UNBAN_NATION') &&
        ev.targetIds?.length &&
        !ev.targetIds.some((id) => prev.nations[id]?.active)
      ) {
        showToast(`Cannot trigger "${ev.title}": target nation is not active`);
        return prev;
      }
      const res = applyGeopoliticalEvent({ ...ev, year: prev.currentYear }, prev.nations);
      showToast(`Triggered: ${ev.title}`);
      return {
        ...prev,
        nations: res.updatedNations,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, triggered: true } : e)),
        chronicle: [...prev.chronicle, res.chronicleEntry],
      };
    });
  };

  const handleToggleNationActive = (nationId: string) => {
    setState((prev) => {
      const nat = prev.nations[nationId];
      if (!nat) return prev;
      const nextActive = !nat.active;
      const nextNations = {
        ...prev.nations,
        [nationId]: { ...nat, active: nextActive },
      };
      if (nextActive) {
        // Prevent historical parent and constituent successors from coexisting (e.g. Czechoslovakia vs Czechia/Slovakia)
        (nat.constituentIds ?? []).forEach((cid) => {
          if (nextNations[cid]?.active) {
            nextNations[cid] = { ...nextNations[cid], active: false };
          }
        });
        for (const [otherId, other] of Object.entries(nextNations)) {
          if (other.isHistorical && other.active && other.constituentIds?.includes(nationId)) {
            nextNations[otherId] = { ...other, active: false };
          }
        }
      }
      return {
        ...prev,
        nations: nextNations,
      };
    });
  };

  const handleUpdateNationElo = (nationId: string, elo: number) => {
    setState((prev) => {
      const nat = prev.nations[nationId];
      if (!nat) return prev;
      return {
        ...prev,
        nations: {
          ...prev.nations,
          [nationId]: { ...nat, elo: clampElo(elo) },
        },
      };
    });
  };

  const handleUnbanNation = (nationId: string) => {
    setState((prev) => {
      const nat = prev.nations[nationId];
      if (!nat) return prev;
      showToast(`Lifted suspension on ${nat.name}`);
      return {
        ...prev,
        nations: {
          ...prev.nations,
          [nationId]: { ...nat, bannedUntilYear: undefined },
        },
      };
    });
  };

  const handleMergeNations = (
    targetIds: string[],
    name: string,
    code: string,
    colors: [string, string],
    confederation: Confederation
  ) => {
    setState((prev) => {
      const newId = `custom_union_${simulationId()}`;
      const names = targetIds.map((id) => prev.nations[id]?.name).filter(Boolean).join(', ');
      const res = applyGeopoliticalEvent(
        {
          id: `merge_${simulationId()}`,
          year: prev.currentYear,
          title: `Formation of ${name}`,
          description: `${names} unite into a single footballing superstate: ${name}.`,
          type: 'MERGE',
          enabled: true,
          triggered: true,
          targetIds,
          newNation: { id: newId, name, code, colors, confederation },
        },
        prev.nations
      );
      showToast(`Formed [${code}] ${name}`);
      return {
        ...prev,
        nations: res.updatedNations,
        chronicle: [...prev.chronicle, res.chronicleEntry],
      };
    });
  };

  const handleCreateCustomNation = (nation: {
    name: string;
    code: string;
    colors: [string, string];
    confederation: Confederation;
    elo: number;
    attackBias: number;
    defenseBias: number;
  }) => {
    setState((prev) => {
      const newId = `custom_${simulationId()}`;
      const res = applyGeopoliticalEvent(
        {
          id: `create_${simulationId()}`,
          year: prev.currentYear,
          title: `${nation.name} Enters International Football`,
          description: `[${nation.code}] ${nation.name} (${nation.confederation}) joins the global stage with an initial Elo of ${nation.elo}.`,
          type: 'CREATE',
          enabled: true,
          triggered: true,
          newNation: { id: newId, ...nation },
        },
        prev.nations
      );
      showToast(`Created [${nation.code}] ${nation.name}`);
      return {
        ...prev,
        nations: res.updatedNations,
        chronicle: [...prev.chronicle, res.chronicleEntry],
      };
    });
  };

  const handleTriggerQuickWhatIf = (
    type: 'ELO_SHIFT' | 'BAN_NATION',
    targetId: string,
    title: string,
    description: string,
    eloDelta?: number
  ) => {
    setState((prev) => {
      const res = applyGeopoliticalEvent(
        {
          id: `whatif_${simulationId()}`,
          year: prev.currentYear,
          title,
          description,
          type,
          enabled: true,
          triggered: true,
          targetIds: [targetId],
          eloDelta,
          banYears: 4,
        },
        prev.nations
      );
      showToast(title);
      return {
        ...prev,
        nations: res.updatedNations,
        chronicle: [...prev.chronicle, res.chronicleEntry],
      };
    });
  };

  const handleToggleAutoJoinFifa = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        autoJoinByFifaYear: !prev.settings.autoJoinByFifaYear,
      },
    }));
  };

  const handleToggleWw2Effect = () => {
    setState((prev) => {
      const nextIgnore = !prev.settings.ignoreWw2Pause;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          ignoreWw2Pause: nextIgnore,
        },
        events: prev.events.map((e) =>
          e.id === 'm_ww2_1940' ? { ...e, enabled: !nextIgnore } : e
        ),
      };
    });
  };

  const handleActivateAll211 = () => {
    if (state.currentYear < 1993) {
      showToast('All 211 modern nations cannot be activated before 1993 (historical borders enforced).');
      return;
    }
    setState((prev) => {
      const nations = { ...prev.nations };
      for (const [id, nat] of Object.entries(nations)) {
        nations[id] = { ...nat, active: !nat.isHistorical };
      }
      showToast('All 211 FIFA member nations are now active');
      return { ...prev, nations, all211Immediate:true };
    });
  };

  const handleExportMarkdown = () => {
    const md = exportChronicleMarkdown(state);
    downloadText(`chronicle-pitch-${state.scenarioId}-${state.currentYear}.md`, md, 'text/markdown');
    showToast('Downloaded alternate history Markdown script');
  };

  const handleSwapQualTeams = (
    zoneIndex: number,
    slotA: QualSwapSlot,
    slotB: QualSwapSlot
  ) => {
    if(['ACTIVE','DONE'].includes(state.activeTournament?.playoffPhase??'')) return showToast('Qualifying is locked after the playoff draw.');
    const fixtures=state.activeTournament?.qualificationZones?.[zoneIndex]?.groups.filter((_,i)=>[slotA,slotB].some(slot=>slot.kind==='GROUP'&&slot.groupIndex===i))?.flatMap(g=>g.matches)??[];
    if(state.nationalCalendar&&state.activeTournament&&fixtures.some(m=>nationalFixtureDate(state.activeTournament!,m)<state.nationalCalendar!.cutoff)) return showToast('Recorded pre-start fixtures are read-only.');
    if(fixtures.some(m=>m.played)&&!window.confirm(resetPreview(fixtures))) return;
    let swappedMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones?.[zoneIndex]) return prev;
      const zone = t.qualificationZones[zoneIndex];
      const res = swapQualificationZoneTeams(zone, slotA, slotB, prev.nations, t.year, t.type);
      const nA = prev.nations[slotA.nationId]?.name ?? slotA.nationId;
      const nB = prev.nations[slotB.nationId]?.name ?? slotB.nationId;
      swappedMsg = `${zone.name}: Swapped ${nA} and ${nB}`;
      const nextZones = t.qualificationZones.map((z, idx) =>
        idx === zoneIndex ? res.updatedZone : z
      );
      return reconcilePlayerRatings({
        ...prev,
        nations: res.updatedNations,
        activeTournament: restoreDiscipline({ ...t, qualificationZones: nextZones }),
      });
    });
    if (swappedMsg) showToast(swappedMsg);
  };

  const handleRedrawQualZone = (zoneIndex: number) => {
    if(['ACTIVE','DONE'].includes(state.activeTournament?.playoffPhase??'')) return showToast('Qualifying is locked after the playoff draw.');
    const fixtures=state.activeTournament?.qualificationZones?.[zoneIndex]?.groups?.flatMap(g=>g.matches)??[];
    if(state.nationalCalendar&&state.activeTournament&&fixtures.some(m=>nationalFixtureDate(state.activeTournament!,m)<state.nationalCalendar!.cutoff)) return showToast('Recorded pre-start fixtures are read-only.');
    if(fixtures.some(m=>m.played)&&!window.confirm(resetPreview(fixtures))) return;
    let redrawMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones?.[zoneIndex]) return prev;
      const zone = t.qualificationZones[zoneIndex];
      const res = redrawQualificationZone(
        zone,
        prev.nations,
        t.year,
        t.type,
        prev.tournaments,
        t.linkedNationsLeague,
        t.drawMode === 'HISTORICAL_DRAW' || t.drawMode === 'HISTORICAL_POTS'
      );
      redrawMsg = `Redrew ${zone.name} (${zone.roundLabel ?? 'Round 1'})`;
      const nextZones = t.qualificationZones.map((z, idx) =>
        idx === zoneIndex ? res.updatedZone : z
      );
      return reconcilePlayerRatings({
        ...prev,
        nations: res.updatedNations,
        activeTournament: restoreDiscipline({ ...t, qualificationZones: nextZones }),
      });
    });
    if (redrawMsg) showToast(redrawMsg);
  };

  const handleSwapFinalsTeams = (
    groupIdxA: number,
    nationIdA: string,
    groupIdxB: number,
    nationIdB: string
  ) => {
    const fixtures=state.activeTournament?.groups.filter((_,i)=>[groupIdxA,groupIdxB].includes(i))?.flatMap(g=>g.matches)??[];
    if(state.nationalCalendar&&state.activeTournament&&fixtures.some(m=>nationalFixtureDate(state.activeTournament!,m)<state.nationalCalendar!.cutoff)) return showToast('Recorded pre-start fixtures are read-only.');
    if(fixtures.some(m=>m.played)&&!window.confirm(resetPreview(fixtures))) return;
    let swappedMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.groups.length === 0) return prev;
      const res = swapFinalsGroupTeams(t, groupIdxA, nationIdA, groupIdxB, nationIdB, prev.nations);
      const nA = prev.nations[nationIdA]?.name ?? nationIdA;
      const nB = prev.nations[nationIdB]?.name ?? nationIdB;
      swappedMsg = `Swapped ${nA} and ${nB} in Finals Draw`;
      return reconcilePlayerRatings({
        ...prev,
        nations: res.updatedNations,
        activeTournament: res.updatedTournament,
      });
    });
    if (swappedMsg) showToast(swappedMsg);
  };

  const handleRedrawFinalsGroups = () => {
    const fixtures=state.activeTournament?.groups?.flatMap(g=>g.matches)??[];
    if(state.nationalCalendar&&state.activeTournament&&fixtures.some(m=>nationalFixtureDate(state.activeTournament!,m)<state.nationalCalendar!.cutoff)) return showToast('Recorded pre-start fixtures are read-only.');
    if(fixtures.some(m=>m.played)&&!window.confirm(resetPreview(fixtures))) return;
    let redrawMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.groups.length === 0) return prev;
      const res = redrawFinalsGroups(t, prev.nations, prev.tournaments);
      redrawMsg = `Redrew ${t.year} Finals Groups`;
      return reconcilePlayerRatings({
        ...prev,
        nations: res.updatedNations,
        activeTournament: res.updatedTournament,
      });
    });
    if (redrawMsg) showToast(redrawMsg);
  };

  const activeNationsCount = Object.values(state.nations).filter((n) => n.active).length;
  const archiveTournament = archiveTournamentId
    ? state.tournaments.find((t) => t.id === archiveTournamentId) ?? state.abandonedTournaments?.find(t=>t.id===archiveTournamentId) ?? null
    : null;

  let continueAction: (() => void) | undefined;
  let continueLabel: string | undefined;
  if (state.activeTournament) {
    const t = state.activeTournament.projectedPath??state.activeTournament;
    if (t.status === 'QUALIFYING') {
      const zones = t.qualificationZones ?? [];
      const readyToAdvanceIdx = zones.findIndex(
        (z) =>
          (z.currentRound ?? 1) < (z.totalRounds ?? 1) &&
          z.groups.every((g) => g.matches.every((m) => m.played))
      );
      const allQualsDone = zones.every((z) => isZoneQualifyingDone(z));
      if (readyToAdvanceIdx !== -1) {
        continueAction = () => handleAdvanceQualZoneRound(readyToAdvanceIdx);
        continueLabel = pendingReview(zones[readyToAdvanceIdx])?'Review eligibility':'Next qualifying round';
      } else if (allQualsDone && t.playoffPhase === 'PENDING') {
        continueAction = handleDrawQualPlayoffs;
        continueLabel = 'Draw Playoffs';
      } else if (t.playoffPhase === 'ACTIVE') {
        continueAction = handleSimAllPlayoffs;
        continueLabel = 'Play playoffs';
      } else {
        continueAction = allQualsDone ? handleAdvanceQualToFinals : handleSimAllQualifiers;
        continueLabel = allQualsDone ? 'Draw Finals' : 'Sim all qualifiers';
      }
    } else if (t.status === 'GROUPS') {
      const allGrpDone = t.groups.every((g) => g.matches.every((m) => m.played));
      const remaining = t.groups.flatMap(g=>g.matches).filter(m=>!m.played&&!m.predetermined).length;
      if(t.knockoutMatches.length){
        if(t.knockoutMatches.some(m=>!m.played&&!m.predetermined&&m.homeId&&m.awayId)){
          continueAction=handleSimKnockoutRound;
          continueLabel='Play next round';
        }
      }else if(remaining){
        continueAction=handleSimAllGroups;
        continueLabel='Sim all groups ('+remaining+')';
      }else if(allGrpDone){
        continueAction=handleStartKnockout;
        continueLabel=needsFinalsSecondGroupStage(t)
          ? t.finalsFormat==='FINAL_GROUP_STAGE'?'Final Group':'Second Stage'
          : isSingleTableTournament(t)?'Crown Winner':'Knockouts';
      }else if(!isSingleTableTournament(t)||needsFinalsSecondGroupStage(t)){
        continueAction=handleSimKnockoutRound;
        continueLabel='Generate projected knockout bracket';
      }
    } else if (t.status === 'KNOCKOUT') {
      if(t.knockoutMatches.some(m=>!m.played&&!m.predetermined&&m.homeId&&m.awayId)){
        continueAction = handleSimKnockoutRound;
        continueLabel = 'Play next round';
      }
    } else if (t.status === 'FINISHED') {
      continueAction = handleFinishTournament;
      continueLabel = 'Record tournament';
    }
  } else if(state.nationalCalendar&&state.nationalCalendar.date<lastNationalDate){
    continueAction=()=>void handleChangeDate(day(state.nationalCalendar!.date,1));
    continueLabel='Play 1 day';
  } else if(state.currentYear<MAX_TIMELINE_YEAR){
    continueAction = () => handleAdvanceYear(1);
    continueLabel = 'Play 1 year';
  }

  if(!timeline.ready) return <div className="loading-screen" role="status">Opening timeline…</div>;
  if (showStartPage) {
    return (
      <>
        {timeline.controls}
        <StartPage timelineId={timeline.summary?.id} saveButton={timeline.trigger}
          showSummary={hasUnreadUpdates&&!updatesLater&&!timeline.error&&timeline.ready}
          onLater={()=>setUpdatesLater(true)} onMarkRead={handleAcknowledgeUpdates}
          existingState={state}
          hasSavedSession={hasSavedSession}
          onContinueExisting={() => setShowStartPage(false)}
          onLaunchScenario={handleSelectScenario}
          onLaunchCustomYear={handleStartCustomYear}
          onLaunchDated={handleLaunchDated}
          onImportJson={handleImportJson}
          onOpenUpdateLogs={() => setShowUpdateLog(true)}
          hasUnreadUpdates={hasUnreadUpdates}
          currentVersion={CURRENT_APP_VERSION}
        />
        <CustomTournamentModal
        open={showCustomModal}
        currentYear={state.currentYear}
        nations={state.nations}
        savedTemplates={state.customTemplates ?? []}
        nextId={()=>nextTemplateId(state)}
        initialCustomNationIds={customModalPreselectedIds}
        onClose={() => {
          setShowCustomModal(false);
          setCustomModalPreselectedIds(undefined);
        }}
        onLaunchTemplate={handleLaunchCustomTemplate}
        onSaveTemplate={handleSaveCustomTemplate}
        onDeleteTemplate={handleDeleteCustomTemplate}
        onToggleTemplateEnabled={handleToggleCustomTemplateEnabled}
      />

      <UpdateLogModal
          open={showUpdateLog}
          lastSeenVersion={lastSeenVersion}
          onAcknowledge={handleAcknowledgeUpdates}
          onClose={() => {setShowUpdateLog(false);setUpdatesLater(true)}}
        />
        {feedback}
      </>
    );
  }

  return (
    <div key={timeline.summary?.id??'original'} className="flex min-h-screen flex-col bg-canvas text-heading lg:flex-row">
      <Sidebar
        activeScreen={activeScreen}
        setActiveScreen={setActiveScreen}
        hasActiveTournament={Boolean(state.activeTournament)}
        activeNationsCount={activeNationsCount}
        tournamentsCount={state.tournaments.length}
        onOpenUpdateLogs={() => setShowUpdateLog(true)}
        hasUnreadUpdates={hasUnreadUpdates}
        currentVersion={CURRENT_APP_VERSION}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {!shared&&timeline.controls}
        {simulating&&<Modal title="Simulating" className="simulation-progress" onClose={()=>{}}>
          <span role="status">Simulating…</span>
        </Modal>}
        {reviewExit&&state.activeTournament&&<Modal title="Leave tournament" onClose={()=>setReviewExit(false)}>
          <div className="sheet">
            <div className="sheet-title"><h2>Leave {state.activeTournament.name}?</h2></div>
            <div className="sheet-body text-sm">
              <p>{state.nationalCalendar?'Park to resume later. Dated competitions retain their calendar results.':'Park to resume later. Abandon to keep played matches and rating changes in Archive Games without awarding a trophy.'}</p>
              <div className="flex flex-wrap gap-2">
                <button className="fm-btn" onClick={()=>{setReviewExit(false);handleParkTournament()}}>Park to Calendar</button>
                {!state.nationalCalendar&&<button className="fm-btn" onClick={()=>{setReviewExit(false);setState(abandonWithRecord(state))}}>Abandon and keep record</button>}
              </div>
              {!state.nationalCalendar&&<p>{resetPreview(getAllTournamentMatches(state.activeTournament))}</p>}
              <div className="flex flex-wrap gap-2">
                {!state.nationalCalendar&&<button className="fm-btn text-rose-ink" onClick={()=>{setReviewExit(false);setState(rollbackTournament(state));showToast('Tournament rolled back.')}}>Roll back tournament</button>}
                <button data-initial-focus className="fm-btn fm-btn-primary" onClick={()=>setReviewExit(false)}>Keep playing</button>
              </div>
            </div>
          </div>
        </Modal>}
        {preview&&<FastForward state={state} checkpoint={timeline.checkpoint} error={timeline.error} saving={timeline.saving}
          close={notice=>{setPreview(false);if(notice)showToast(notice)}}/>}
        <TopBar timelineName={timeline.summary?.name} embedded={!!shared} embeddedStatus={shared?timeline.controls:undefined}
          state={state}
          activeScreen={activeScreen}
          onOpenStartPage={shared?shared.back:()=>setShowStartPage(true)}
          homeLabel={shared?"Return to club competitions":undefined}
          onOpenScenarios={shared?undefined:()=>setScenarioModalOpen(true)}
          onChangeYear={handleChangeYear}
          onChangeDate={state.nationalCalendar?handleChangeDate:undefined}
          onJumpToNextEvent={handleJumpToNextEvent}
          onSimDecade={()=>shared?shared.advance(Math.min(MAX_TIMELINE_YEAR,state.currentYear+12)):state.nationalCalendar?void handleAdvanceYear(12):setPreview(true)}
          onContinueAction={continueAction}
          continueLabel={continueLabel}
          saveButton={timeline.trigger}
        />

        {state.forward&&!preview&&<div className="recovery-strip">
          Paused at {state.currentYear} · Target {state.forward.end}
          <button className="fm-btn" onClick={()=>setPreview(true)}>Resume fast-forward</button>
          <button className="fm-btn" onClick={()=>setState(prev=>({...prev,forward:undefined}))}>End run here</button>
        </div>}
        <main className="flex-1 pb-12">
          {activeScreen === 'WORKSHOP' && <Workshop national={state} timelineId={timeline.summary?.id} club={shared?.club}/>}
          {!shared&&activeScreen==='TOURNAMENT'&&<NationalCalendar state={state} busy={simulating}
            onAdvance={date=>void perform({kind:'calendar',date})}
            onOpen={id=>{
              if(state.tournaments.some(t=>t.id===id))setArchiveTournamentId(id);
              else if(state.activeTournament?.id!==id)handleResumeOngoingTournament(id);
            }}/>}
          {activeScreen === 'TOURNAMENT' && (
            <TournamentView
              projectedPhase={!!state.activeTournament?.projectedPath}
              officialTournament={state.activeTournament?.projectedPath?state.activeTournament:undefined}
              state={state.activeTournament?.projectedPath?{...state,activeTournament:state.activeTournament.projectedPath}:state}
              sharedCutoff={shared?.club?.national?.historicalCutoff??state.nationalCalendar?.cutoff}
              onStartTournament={handleStartTournament}
              onInstantTournament={handleInstantTournament}
              onAdvanceYear={handleAdvanceYear}
              onConfigurePlayoffs={historical => setState(prev => {
                const cup = prev.activeTournament;
                if (!cup||((cup.projectedPath??cup).playoffPhase!=='PENDING')) return prev;
                return {...prev, activeTournament: {...cup, pendingHistoricalPlayoffs: historical,
                  ...(cup.projectedPath?{projectedPath:{...cup.projectedPath,pendingHistoricalPlayoffs:historical}}:{})}};
              })}
              onConfigureFinals={historical => setState(prev => {
                const cup = prev.activeTournament;
                if (!cup||(cup.projectedPath??cup).status!=='QUALIFYING') return prev;
                return {...prev, activeTournament: {...cup, pendingHistoricalFinals: historical,
                  ...(cup.projectedPath?{projectedPath:{...cup.projectedPath,pendingHistoricalFinals:historical}}:{})}};
              })}
              onConfigureRound={(index,round,historical,start) => {
                if(start&&state.activeTournament?.drawMode==='HISTORICAL_DRAW'){void simulate({mode:'zone',zone:index,historicalRound:round});return;}
                setState(prev=>{
                const cup=prev.activeTournament;
                if (!cup?.qualificationZones) return prev;
                const qualificationZones=cup.qualificationZones.map((z,i)=>{
                  if (i!==index) return z;
                  const configured={...z,historicalRound2:round===2?historical:z.historicalRound2,historicalDraws:{...z.historicalDraws,[round]:historical}};
                  if (historical && round===2 && z.currentRound===2 && cup.type==='AFCON' && cup.year===2027)
                    return restoreAfcon2027Draw(z,prev.nations,cup.year);
                  return start ? startRecordedStage(configured,prev.nations,cup.year,round,cup.type) : configured;
                });
                const projectedPath=cup.projectedPath&&{...cup.projectedPath,qualificationZones:cup.projectedPath.qualificationZones?.map((z,i)=>i===index?{...z,historicalRound2:round===2?historical:z.historicalRound2,historicalDraws:{...z.historicalDraws,[round]:historical}}:z)};
                return {...prev,activeTournament:{...cup,qualificationZones,projectedPath}};
              });}}
              onSimQualMatchday={handleSimQualMatchday}
              onExportDecisionBranch={idx => {
                const fork = forkRussiaPlayoff(state, idx);
                if (!fork) return;
                const {branch, allow} = fork;
                downloadText(`2022-russia-${allow ? 'plays' : 'suspended'}.json`, JSON.stringify(branch), 'application/json');
                showToast('Alternate branch exported. Import it to play the same draw.');
              }}
              onSetFixtureCancellation={(idx,key,cancel) => setState(prev => {
                if (!prev.activeTournament) return prev;
                const activeTournament = setHistoricalFixtureCancellation(prev.activeTournament, idx, key, cancel);
                return activeTournament === prev.activeTournament ? prev : {...prev, activeTournament};
              })}
              onSetPlayoffDecision={(idx,suspend,team) =>
                setState(prev => setEligibilityDecision(prev,idx,suspend,team))}
              onForkEligibility={(idx,suspend,team) => {
                const branch = setEligibilityDecision(state,idx,suspend,team);
                downloadText(`${branch.activeTournament?.year}-${team}-${suspend ? 'excluded' : 'eligible'}.json`,
                  JSON.stringify(branch),'application/json');
                showToast('Alternate eligibility branch exported.');
              }}
              onAdvanceQualZoneRound={handleAdvanceQualZoneRound}
              onSimQualZone={handleSimQualZone}
              onSimAllQualifiers={handleSimAllQualifiers}
              onDrawQualPlayoffs={handleDrawQualPlayoffs}
              onSimPlayoffRound={handleSimPlayoffRound}
              onSimAllPlayoffs={handleSimAllPlayoffs}
              onAdvanceQualToFinals={handleAdvanceQualToFinals}
              onSimGroupStep={handleSimGroupStep}
              onSimGroup={(group,zone)=>simulate({mode:'group',group,zone})}
              onSimAllGroups={handleSimAllGroups}
              onStartRecordedUnl={()=>setState(prev=>prev.activeTournament?{...prev,activeTournament:startRecordedUnlKnockouts(prev.activeTournament)}:prev)}
              onStartKnockout={handleStartKnockout}
              onSimKnockoutRound={handleSimKnockoutRound}
              onSimTournamentToEnd={handleSimTournamentToEnd}
              onFinishTournament={handleFinishTournament}
              onOverrideMatch={handleOverrideMatch}
              onResimMatch={handleResimMatch}
              onAbandonTournament={handleAbandonTournament}
              onParkTournament={handleParkTournament}
              onResumeOngoingTournament={handleResumeOngoingTournament}
              onStartCalendarActivity={handleStartCalendarActivity}
              onSimCurrentYearWindow={handleSimCurrentYearWindow}
              onSwapQualTeams={handleSwapQualTeams}
              onRedrawQualZone={handleRedrawQualZone}
              onSwapFinalsTeams={handleSwapFinalsTeams}
              onRedrawFinalsGroups={handleRedrawFinalsGroups}
              onUpdateSettings={handleUpdateSettings}
              onInspectNation={(id) => setSelectedNationId(id)}
              onInspectTournament={(id) => setArchiveTournamentId(id)}
              onRecordHostVote={handleRecordHostVote}
              onOpenCustomBuilder={() => {
                setCustomModalPreselectedIds(undefined);
                setShowCustomModal(true);
              }}
              onOpenWorldMap={(tid) => {
                setMapFocusTournamentId(tid ?? null);
                setActiveScreen('WORLD_MAP');
              }}
            />
          )}

          {activeScreen === 'HOST_VOTE' && (
            <HostVotingView
              state={state}
              latestVote={latestHostVote}
              onVoteComplete={handleRecordHostVote}
              onUpdateDrift={(d) => handleUpdateSettings({ historicalDrift: d })}
              onLaunchTournamentWithHost={(comp, hostIdOrIds) => {
                setActiveScreen('TOURNAMENT');
                const sz: TournamentSize | 'AUTO' =
                  state.settings.useHistoricalSize !== false ? 'AUTO' : state.settings.worldCupSize;
                handleStartTournament(comp, hostIdOrIds, sz, true, latestHostVote ?? undefined);
              }}
            />
          )}

          {activeScreen === 'ARCHIVE' && (
            <ArchiveGamesView
              state={state}
              onInspectTournament={(id) => setArchiveTournamentId(id)}
              onInspectNation={(id) => setSelectedNationId(id)}
            />
          )}

          {activeScreen === 'TIMELINE' && (
            <TimelineView
              timelineId={timeline.summary?.id}
              state={state}
              onInspectNation={(id) => setSelectedNationId(id)}
              onInspectTournament={(id) => setArchiveTournamentId(id)}
            />
          )}

          {activeScreen === 'RANKINGS' && (
            <WorldRankingsView
              state={state}
              onInspectNation={(id) => setSelectedNationId(id)}
            />
          )}

          {activeScreen === 'EDITOR' && (
            <WorldEditorView
              state={state}
              onToggleEvent={handleToggleEvent}
              onTriggerEventNow={handleTriggerEventNow}
              onToggleNationActive={handleToggleNationActive}
              onUpdateNationElo={handleUpdateNationElo}
              onMergeNations={handleMergeNations}
              onCreateCustomNation={handleCreateCustomNation}
              onTriggerQuickWhatIf={handleTriggerQuickWhatIf}
              onInspectNation={(id) => setSelectedNationId(id)}
              onToggleAutoJoinFifa={handleToggleAutoJoinFifa}
              onToggleWw2Effect={handleToggleWw2Effect}
              onActivateAll211={handleActivateAll211}
              onUnbanNation={handleUnbanNation}
            />
          )}

          {activeScreen === 'WORLD_MAP' && (
            <WorldMapView
              state={state}
              initialTournamentId={mapFocusTournamentId}
              onInspectNation={(id) => setSelectedNationId(id)}
              onMergeNations={handleMergeNations}
              onCreateCustomCupWithNations={(ids) => {
                setCustomModalPreselectedIds(ids);
                setShowCustomModal(true);
              }}
            />
          )}

          {activeScreen === 'METRICS' && <MetricsGuideView settings={state.settings} />}
        </main>
      </div>

      <ScenarioModal
        isOpen={scenarioModalOpen}
        onClose={() => setScenarioModalOpen(false)}
        onSelectScenario={handleSelectScenario}
        onStartCustomYear={handleStartCustomYear}
        onImportJson={handleImportJson}
      />

      {selectedNationId && <NationModal
        active={state.activeTournament}
        management={state.settings.management}
        configure={management=>handleUpdateSettings({management})}
        nation={selectedNationId ? state.nations[selectedNationId] ?? null : null}
        year={state.currentYear}
        allNations={state.nations}
        tournaments={state.tournaments}
        career={selectedNationId ? careerEditions(state) : []}
        customStadiums={state.customStadiums}
        playerRatingOffsets={state.playerRatingOffsets}
        rankingHistory={state.rankingHistory}
        onClose={() => setSelectedNationId(null)}
      />}

      {archiveTournament && <TournamentArchiveModal
        tournament={archiveTournament}
        nations={state.nations}
        onClose={() => setArchiveTournamentId(null)}
        onInspectNation={(id) => setSelectedNationId(id)}
      />}

      <CustomTournamentModal
        open={showCustomModal}
        currentYear={state.currentYear}
        nations={state.nations}
        savedTemplates={state.customTemplates ?? []}
        nextId={()=>nextTemplateId(state)}
        initialCustomNationIds={customModalPreselectedIds}
        onClose={() => {
          setShowCustomModal(false);
          setCustomModalPreselectedIds(undefined);
        }}
        onLaunchTemplate={handleLaunchCustomTemplate}
        onSaveTemplate={handleSaveCustomTemplate}
        onDeleteTemplate={handleDeleteCustomTemplate}
        onToggleTemplateEnabled={handleToggleCustomTemplateEnabled}
      />

      <UpdateLogModal
        open={showUpdateLog}
        lastSeenVersion={lastSeenVersion}
        onAcknowledge={handleAcknowledgeUpdates}
        onClose={() => {setShowUpdateLog(false);setUpdatesLater(true)}}
      />

      {feedback}
    </div>
  );
}
