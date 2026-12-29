import {QuickGuide} from './QuickGuide'
import {CompetitionLogo} from './CompetitionLogo';
import {Workshop} from '../workshop/Entry'
import {deferredView} from './deferredView';
import {MatchModel} from './MatchModel';
import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {firstStartDate,lastStartDate,isNationalStartDate} from '../engine/nationalCalendarDate';
import {HelpText} from './FeatureHelp';
import {Brand,PitchArt} from './Brand';
import {ThemeToggle} from './ThemeToggle';
import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trophy,
  Upload,
  Globe2,
  Shield,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { SCENARIO_PRESETS } from '../data/scenarios';
import { UPDATE_LOGS, formatVersionBadge } from '../data/changelog';
import { createCustomYearState } from '../engine/worldBuilder';
import {
  CompetitionType,
  Confederation,
  CustomTiebreakerMode,
  FinalsFormatOverride,
  QualificationFormatMode,
  ScenarioPreset,
  SimSettings,
  TimelineState,
  TournamentSize,
  WorldCupSizeMode,
} from '../types';
import { DEFAULT_CUSTOM_WC_EXPANSION } from '../engine/schedule';

const ClubApp = deferredView(()=>import('../club/ClubApp').then(m=>m.ClubApp));
interface StartPageProps {
  saveButton: React.ReactNode;
  timelineId?: string;
  existingState: TimelineState | null;
  hasSavedSession: boolean;
  onContinueExisting: () => void;
  onLaunchScenario: (preset: ScenarioPreset, settings: SimSettings) => void;
  onLaunchDated: (date:string,settings:SimSettings)=>void;
  onLaunchCustomYear: (
    year: number,
    all211Immediate: boolean,
    settings: SimSettings
  ) => void;
  onImportJson: (file: File) => void;
  onOpenUpdateLogs?: () => void;
  hasUnreadUpdates?: boolean;
  showSummary?: boolean;
  onLater?:()=>void;
  onMarkRead?:()=>void;
  currentVersion?: string;
}

const QUICK_YEARS = [
  1904, 1910, 1930, 1950, 1966, 1974, 1986, 1992, 1998, 2004, 2014, 2018, 2022,
  2024, 2026, 2027,
];

const TOURNAMENT_SIZES: TournamentSize[] = [4, 8, 12, 16, 24, 32, 48, 64];

const NON_WC_COMPS: CompetitionType[] = [
  'EUROS', 'COPA_AMERICA', 'GOLD_CUP', 'AFCON', 'ASIAN_CUP', 'OFC_CUP',
  'NATIONS_LEAGUE', 'CONFED_CUP', 'FINALISSIMA', 'OLYMPICS', 'BRITISH_HOME',
  'ARAB_CUP', 'EAFF_CUP', 'BALTIC_CUP', 'AFF_CUP', 'GULF_CUP', 'COSAFA_CUP', 'CECAFA_CUP',
];
const SECONDARY_ONLY_COMPS: CompetitionType[] = [
  'NATIONS_LEAGUE', 'CONFED_CUP', 'FINALISSIMA', 'OLYMPICS', 'BRITISH_HOME',
  'ARAB_CUP', 'EAFF_CUP', 'BALTIC_CUP', 'AFF_CUP', 'GULF_CUP', 'COSAFA_CUP', 'CECAFA_CUP',
];

const DEFAULT_START_SETTINGS: SimSettings = {
  chaosLevel: 20,
  hostAdvantage: 48,
  goalRateMultiplier: 1.0,
  worldCupSize: 32,
  useHistoricalSize: true,
  worldCupSizeMode: 'HISTORICAL_ERA',
  customWcExpansion: DEFAULT_CUSTOM_WC_EXPANSION,
  disabledCompetitions: [],
  autoSimDisabledToArchive: true,
  autoJoinByFifaYear: true,
  historicalDrift: 35,
  eraDisparityScaling: true,
  qualificationFormatMode: 'ERA_AUTO',
  strictCompetitionCycles: true,
  strengthDriftRate: 60,
  eloMeanReversion: true,
  ignoreWw2Pause: false,
  ignoreHistoricalBans: false,
  tiebreakerOverride: 'ERA_AUTO',
  finalsFormatOverride: 'ERA_DEFAULT',
  disableNationsLeague: false,
  enable64TeamWorldCup2030: false,
};

export const StartPage: React.FC<StartPageProps> = ({
  saveButton,
  timelineId,existingState,
  hasSavedSession,
  onContinueExisting,
  onLaunchScenario,
  onLaunchCustomYear, onLaunchDated,
  onImportJson,
  onOpenUpdateLogs,
  hasUnreadUpdates, showSummary, onLater, onMarkRead,
  currentVersion,
}) => {
  const [workshop,setWorkshop]=useState(false);
  const [initialMode]=useState(()=>{try{return sessionStorage.getItem('chronicle_pitch_launcher_mode')}catch{return null}});
  const [clubs,setClubs]=useState(initialMode==='clubs'||initialMode==='combined');
  const [combined,setCombined]=useState(initialMode==='combined');
  function rememberMode(mode:string){try{sessionStorage.setItem('chronicle_pitch_launcher_mode',mode)}catch{/* storage can be disabled */}}
  const [launchMode, setLaunchMode] = useState<'CUSTOM' | 'PRESET' | 'DATE'>('CUSTOM');
  const [startDate,setStartDate]=useState('2026-07-01');
  const [customYear, setCustomYear] = useState<number>(2026);
  const [all211Immediate, setAll211Immediate] = useState<boolean>(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    SCENARIO_PRESETS[1]?.id ?? SCENARIO_PRESETS[0].id
  );
  const [settings, setSettings] = useState<SimSettings>(DEFAULT_START_SETTINGS);

  const clampedYear = Math.max(1904, Math.min(2027, Math.trunc(customYear) || 2026));
  const effectiveAll211 = clampedYear >= 1993 && all211Immediate;
  const dateValid=isNationalStartDate(startDate);
  const dateYear=dateValid?Number(startDate.slice(0,4)):2026;

  const selectedPreset = useMemo(
    () =>
      SCENARIO_PRESETS.find((p) => p.id === selectedPresetId) ??
      SCENARIO_PRESETS[0],
    [selectedPresetId]
  );

  const launchLabel=launchMode==='DATE'?startDate:launchMode==='PRESET'?selectedPreset.startYear:clampedYear;

  const previewData = useMemo(() => {
    const previewState = createCustomYearState(
      launchMode === 'DATE' ? dateYear : launchMode === 'CUSTOM' ? clampedYear : selectedPreset.startYear,
      {
        all211Immediate:
          launchMode === 'DATE' ? false : launchMode === 'CUSTOM'
            ? effectiveAll211
            : Boolean(selectedPreset.useAllFifaNations),
      }
    );
    const active = Object.values(previewState.nations).filter((n) => n.active);
    const byConf: Record<Confederation, number> = {
      UEFA: 0,
      CONMEBOL: 0,
      CONCACAF: 0,
      CAF: 0,
      AFC: 0,
      OFC: 0,
    };
    for (const n of active) {
      byConf[n.confederation] = (byConf[n.confederation] ?? 0) + 1;
    }
    return { count: active.length, byConf };
  }, [launchMode, clampedYear, all211Immediate, selectedPreset,dateYear]);

  const updateSetting = <K extends keyof SimSettings>(
    key: K,
    value: SimSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectPresetCard = (preset: ScenarioPreset) => {
    setLaunchMode('PRESET');
    setSelectedPresetId(preset.id);
    setSettings((prev) => ({
      ...prev,
      worldCupSize: preset.defaultWorldCupSize,
      autoJoinByFifaYear: preset.autoJoinByFifaYear,
    }));
  };

  const handleLaunch = () => {
    if(launchMode==='DATE'){if(dateValid)onLaunchDated(startDate,settings);return;}
    if (launchMode === 'PRESET') {
      onLaunchScenario(selectedPreset, settings);
    } else {
      onLaunchCustomYear(clampedYear, effectiveAll211, settings);
    }
  };

  const existingActiveCount = existingState
    ? Object.values(existingState.nations).filter((n) => n.active).length
    : 0;

  function chooseClubs(shared:boolean) {
    rememberMode(shared?'combined':'clubs');
    setCombined(shared);
    setClubs(true);
  }
  const clubChoice=<nav aria-label="Game mode" className="mode-switch">
      <button className="fm-btn" aria-pressed={!clubs} onClick={()=>{rememberMode('national');setClubs(false)}}>
        <Globe2 size={16}/>National teams</button>
      <button className="fm-btn" aria-pressed={clubs&&combined} onClick={()=>chooseClubs(true)}>
        <Calendar size={16}/>Club + National</button>
      <button className="fm-btn" aria-pressed={clubs&&!combined} onClick={()=>chooseClubs(false)}>
        <Shield size={16}/>Clubs</button>
    {!clubs&&<button className="fm-btn ml-auto" onClick={()=>setWorkshop(true)}><Trophy size={16}/>Competition Workshop</button>}
  </nav>;

  if(workshop) return <div className="launch-page min-h-screen text-heading">
    <div className="mx-auto max-w-7xl px-3 py-5">
      <header className="start-header"><Brand/><div><ThemeToggle compact/></div></header>
      <Workshop national={hasSavedSession&&existingState?existingState:undefined} timelineId={timelineId} close={()=>setWorkshop(false)}/>
    </div>
  </div>;
  if(clubs) return <div className="launch-page club-launch-page min-h-screen text-heading">
    <div className="club-launch-frame mx-auto max-w-[1536px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="start-header"><Brand/><div><QuickGuide mode={combined?"combined":"clubs"}/><ThemeToggle compact/></div></header>
      <ClubApp modes={clubChoice} key={combined?'combined':'clubs'} combined={combined}
        national={hasSavedSession&&existingState?existingState:undefined} timelineId={timelineId}/>
    </div>
  </div>;

  return (
    <div className="launch-page min-h-screen text-heading">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="start-header">
          <Brand/>
          <div>
            <QuickGuide/><ThemeToggle compact/>
            {onOpenUpdateLogs&&<button className="fm-btn" onClick={onOpenUpdateLogs} aria-label="Update Logs" title="Update Logs">
              <Sparkles size={15}/>Updates · {currentVersion&&formatVersionBadge(currentVersion)}{hasUnreadUpdates&&<i/>}
            </button>}
            {saveButton}
            <label className="fm-btn relative focus-within:outline-2 focus-within:outline-accent">
              <Upload size={15}/> Import save
              <input type="file" accept=".json" className="absolute inset-0 w-full opacity-0 cursor-pointer"
                onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f) onImportJson(f)}}/>
            </label>
          </div>
        </header>
        {showSummary&&<aside aria-label="New update" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs">
          <span className="mr-auto">{UPDATE_LOGS[0].title}</span>
          <button className="fm-btn" onClick={onOpenUpdateLogs}>View updates</button>
          <button className="fm-btn" onClick={onLater}>Later</button>
          <button className="fm-btn" onClick={onMarkRead}>Mark read</button>
        </aside>}
        {clubChoice}
        <section className="start-hero">
          <PitchArt/>
          <div>
            <small>National teams</small>
            <h1 tabIndex={-1}>{launchMode==='PRESET'?selectedPreset.name:'Start an international timeline'}</h1>
            <p>{previewData.count} active nations · {launchLabel}</p>
            <p className="mt-2">Choose a tournament, play individual fixtures or simulate whole seasons.</p>
            <button onClick={handleLaunch} disabled={launchMode==='DATE'&&!dateValid}><Play size={16} fill="currentColor"/>Launch {launchLabel} Simulation</button>
          </div>
        </section>

        {/* Resume Saved Timeline Banner */}
        {hasSavedSession && existingState && (
          <div className="resume-row mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-ink" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-ink">
                    Your timeline
                  </span>
                  <span className="rounded bg-inset px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-ink">
                    {existingState.nationalCalendar?.date??`Year ${existingState.currentYear}`}
                  </span>
                  {existingState.activeTournament && (
                    <span className="rounded bg-accent/25 px-2 py-0.5 text-[10px] font-bold text-accent-ink">
                      <CompetitionLogo code={existingState.activeTournament.type} size={22}/>Live: {existingState.activeTournament.name}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink">
                  {existingState.scenarioName} · {existingActiveCount} active nations ·{' '}
                  {existingState.tournaments.length} completed tournament
                  {existingState.tournaments.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onContinueExisting}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              <span>Continue Saved Timeline</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Setup Grid */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column (7 cols): Launch Date & Scenarios */}
          <div className="space-y-5 lg:col-span-7">
            {/* Mode Tabs */}
            <div className="fm-panel rounded-lg p-4">
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-t-lg px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                  <Calendar className="h-3.5 w-3.5 text-accent-ink" />
                  Starting era
                </div>
                <div className="flex gap-1 rounded bg-canvas p-0.5">
                  <button type="button" aria-pressed={launchMode==='DATE'} onClick={()=>setLaunchMode('DATE')}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${launchMode==='DATE'?'bg-accent text-white':'text-muted hover:text-heading'}`}>
                    Start Date
                  </button>
                  <button
                    type="button"
                    aria-pressed={launchMode==='CUSTOM'} onClick={() => setLaunchMode('CUSTOM')}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                      launchMode === 'CUSTOM'
                        ? 'bg-accent text-white'
                        : 'text-muted hover:text-heading'
                    }`}
                  >
                    Custom Year
                  </button>
                  <button
                    type="button"
                    aria-pressed={launchMode==='PRESET'} onClick={() => setLaunchMode('PRESET')}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                      launchMode === 'PRESET'
                        ? 'bg-accent text-white'
                        : 'text-muted hover:text-heading'
                    }`}
                  >
                    Scenarios ({SCENARIO_PRESETS.length})
                  </button>
                </div>
              </div>

              {launchMode === 'DATE' ? (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-heading">Choose an exact starting date</h3>
                  <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-inset p-3">
                    <label className="text-xs font-bold" htmlFor="national-start-date">Start date</label>
                    <input className="fm-control" id="national-start-date" type="date" min={firstStartDate} max={lastStartDate} required value={startDate} onChange={e=>setStartDate(e.target.value)}/>
                  </div>
                  <p className="text-xs text-muted">Known results before this date are replayed. Missing results remain unresolved and simulation settings apply from the chosen date onward.</p>
                  {!dateValid&&<p role="alert" className="text-sm text-rose-ink">Choose a date from {firstStartDate} to {lastStartDate}.</p>}
                </div>
              ) : launchMode === 'CUSTOM' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-heading">
                        Choose a year from 1904 to 2027
                      </div>
                      <p className="text-xs text-muted">
                        Borders, memberships, ratings, squads and trophies follow the year you choose.
                      </p>
                    </div>
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono-num text-xs font-bold text-emerald-ink">
                      {previewData.count} active in {clampedYear}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-inset p-3">
                    <label htmlFor="launch-year" className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Launch Year
                    </label>
                    <input
                      type="number"
                      id="launch-year" aria-label="Launch Year"
                      min={1904}
                      max={2027}
                      value={customYear}
                      onChange={(e) => setCustomYear(Number(e.target.value))}
                      className="w-24 rounded-md border border-line bg-canvas px-3 py-1.5 font-mono-num text-sm font-bold text-amber-ink focus:border-accent focus:outline-none"
                    />
                    <input
                      type="range"
                      aria-label="Launch Year Slider"
                      min={1904}
                      max={2027}
                      value={clampedYear}
                      onChange={(e) => setCustomYear(Number(e.target.value))}
                      className="min-w-[160px] flex-1 accent-[#7c5cff]"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                      Milestone years
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_YEARS.map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => setCustomYear(y)}
                          className={`rounded border px-2.5 py-1 font-mono-num text-[11px] font-semibold transition ${
                            clampedYear === y
                              ? 'border-accent bg-accent text-white'
                              : 'border-line bg-inset text-muted hover:border-accent/60 hover:text-heading'
                          }`}
                        >
                          {y}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-inset px-3 py-2.5">
                    {clampedYear >= 1993 ? (
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-heading">
                        <input
                          type="checkbox"
                          checked={all211Immediate}
                          onChange={(e) => setAll211Immediate(e.target.checked)}
                          className="accent-[#7c5cff]"
                        />
                        <span>Use All 211 Modern Nations Immediately (Sandbox Borders)</span>
                      </label>
                    ) : (
                      <span className="text-[11px] font-medium text-muted">
                        Historical borders &amp; FIFA affiliations enforced before 1993
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1.5 font-mono-num text-[10px] text-muted">
                      {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map(
                        (conf) => (
                          <span
                            key={conf}
                            className="rounded bg-surface px-1.5 py-0.5"
                          >
                            {conf}: <strong className="text-heading">{previewData.byConf[conf]}</strong>
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid max-h-[420px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {SCENARIO_PRESETS.map((preset) => {
                    const isSelected = selectedPreset.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPresetCard(preset)}
                        className={`flex flex-col items-start rounded-md border p-3 text-left transition ${
                          isSelected
                            ? 'border-accent bg-accent/15 ring-1 ring-accent'
                            : 'border-line bg-inset hover:border-accent/60'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="rounded bg-raised px-2 py-0.5 font-mono-num text-xs font-bold text-accent-ink">
                            {preset.startYear}
                          </span>
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-ink">
                            {preset.badge}
                          </span>
                        </div>
                        <h3 className="mt-2 text-xs font-bold text-heading">
                          {preset.name}
                        </h3>
                        <p className="mt-0.5 text-[11px] font-medium text-ink">
                          {preset.subtitle}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Competition Modes & Formats */}
            <div className="fm-panel rounded-lg p-4">
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-muted">
                <Sparkles className="h-3.5 w-3.5 text-amber-ink" />
                Competitions &amp; formats
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink">
                    Qualification Mode
                  </label>
                  <select
                    aria-label="Qualification Mode"
                    value={(settings.qualificationFormatMode ?? 'ERA_AUTO')}
                    onChange={(e) =>
                      updateSetting(
                        'qualificationFormatMode',
                        e.target.value as QualificationFormatMode
                      )
                    }
                    className="w-full rounded-md border border-line bg-inset px-2.5 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
                  >
                    <option value="ERA_AUTO">Use the rules for this era</option>
                    <option value="KNOCKOUT_TIES">Two-Legged Knockout Ties</option>
                    <option value="MINI_GROUPS">Three-team groups</option>
                    <option value="CLASSIC_DOUBLE_RR">Four teams, home and away</option>
                    <option value="MODERN_PLAYOFFS">Modern Groups + Playoff Path</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink">
                    Finals Structure
                  </label>
                  <select
                    aria-label="Finals Structure"
                    value={settings.finalsFormatOverride ?? 'ERA_DEFAULT'}
                    onChange={(e) =>
                      updateSetting(
                        'finalsFormatOverride',
                        e.target.value as FinalsFormatOverride
                      )
                    }
                    className="w-full rounded-md border border-line bg-inset px-2.5 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
                  >
                    <option value="ERA_DEFAULT">Era Default (Historical Format)</option>
                    <option value="SWISS_LEAGUE">Fixed league phase</option>
                    <option value="STRAIGHT_KNOCKOUT">Straight Knockout Bracket</option>
                    <option value="SECOND_GROUP_STAGE">
                      Two Group Stages (1974–1982 Style)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink">
                    Group Tiebreaker Rule
                  </label>
                  <select
                    aria-label="Group Tiebreaker Rule"
                    value={settings.tiebreakerOverride ?? 'ERA_AUTO'}
                    onChange={(e) =>
                      updateSetting(
                        'tiebreakerOverride',
                        e.target.value as CustomTiebreakerMode
                      )
                    }
                    className="w-full rounded-md border border-line bg-inset px-2.5 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
                  >
                    <option value="ERA_AUTO">Historical by Era (Auto)</option>
                    <option value="GOAL_DIFF">Goal Difference (GD → GF → H2H)</option>
                    <option value="H2H_FIRST">Head-to-Head First</option>
                    <option value="GOAL_AVERAGE">Goal Average (Pre-1970)</option>
                    <option value="PLAYOFF_MATCH">Playoff / Extra Match</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink">
                    World Cup Sizing &amp; Expansion
                  </label>
                  <select
                    aria-label="World Cup Sizing Mode"
                    value={settings.worldCupSizeMode ?? (settings.useHistoricalSize === false ? 'FIXED' : 'HISTORICAL_ERA')}
                    onChange={(e) => {
                      const mode = e.target.value as WorldCupSizeMode;
                      updateSetting('worldCupSizeMode', mode);
                      updateSetting('useHistoricalSize', mode !== 'FIXED');
                    }}
                    className="w-full rounded-md border border-line bg-inset px-2.5 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
                  >
                    <option value="HISTORICAL_ERA">Historical Timeline (8/12 → 16 → 24 → 32 → 48)</option>
                    <option value="DYNAMIC_MEMBERSHIP">Dynamic by Active FIFA Members</option>
                    <option value="CUSTOM_TIMELINE">Custom Expansion Schedule</option>
                    <option value="FIXED">Fixed Size Every Cycle</option>
                  </select>
                  {(settings.worldCupSizeMode ?? (settings.useHistoricalSize === false ? 'FIXED' : 'HISTORICAL_ERA')) === 'FIXED' && (
                    <select
                      aria-label="World Cup Size"
                      value={settings.worldCupSize}
                      onChange={(e) =>
                        updateSetting(
                          'worldCupSize',
                          Number(e.target.value) as TournamentSize
                        )
                      }
                      className="mt-1.5 w-full rounded-md border border-line bg-inset px-2.5 py-1.5 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
                    >
                      {TOURNAMENT_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz} Teams
                        </option>
                      ))}
                    </select>
                  )}
                  {settings.worldCupSizeMode === 'CUSTOM_TIMELINE' && (
                    <div className="mt-1.5 space-y-1 rounded border border-line bg-canvas p-2">
                      {(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION).map((ms, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                          <span className="text-muted">From</span>
                          <input aria-label={'From year '+(idx+1)}
                            type="number"
                            min={1904}
                            max={MAX_TIMELINE_YEAR}
                            value={ms.fromYear}
                            onChange={(e) => {
                              const next = [...(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION)];
                              next[idx] = { ...ms, fromYear: Number(e.target.value) || 1904 };
                              updateSetting('customWcExpansion', next);
                            }}
                            className="w-16 rounded border border-line bg-inset px-1.5 py-0.5 font-mono-num text-heading"
                          />
                          <select aria-label={'Field size '+(idx+1)}
                            value={ms.size}
                            onChange={(e) => {
                              const next = [...(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION)];
                              next[idx] = { ...ms, size: Number(e.target.value) as TournamentSize };
                              updateSetting('customWcExpansion', next);
                            }}
                            className="flex-1 rounded border border-line bg-inset px-1.5 py-0.5 text-heading"
                          >
                            {TOURNAMENT_SIZES.map((sz) => (
                              <option key={sz} value={sz}>
                                {sz} Teams
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="col-span-full border-t border-line pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-ink">
                      Active Calendar Competitions
                    </span>
                    <span className="text-[10px] text-muted">
                      {19 - (settings.disabledCompetitions?.length ?? 0)}/19 Active
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', [])}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === 0
                          ? 'border-accent bg-accent/20 text-heading'
                          : 'border-line bg-inset text-muted'
                      }`}
                    >
                      All Competitions
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', SECONDARY_ONLY_COMPS)}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === SECONDARY_ONLY_COMPS.length
                          ? 'border-accent bg-accent/20 text-heading'
                          : 'border-line bg-inset text-muted'
                      }`}
                    >
                      WC + Major Continentals
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', NON_WC_COMPS)}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === NON_WC_COMPS.length
                          ? 'border-amber-400 bg-amber-500/20 text-amber-ink'
                          : 'border-line bg-inset text-muted'
                      }`}
                    >
                      FIFA World Cup Only
                    </button>
                  </div>
                  <label className="mt-2 flex cursor-pointer items-center gap-2 text-[10px] text-muted">
                    <input
                      type="checkbox"
                      checked={settings.autoSimDisabledToArchive ?? true}
                      onChange={(e) =>
                        updateSetting('autoSimDisabledToArchive', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    Auto-simulate disabled competitions silently to Archive Games
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Alternate History & Engine Parameters */}
          <div className="space-y-5 lg:col-span-5">
            {/* Alternate History & Timeline Rules */}
            <div className="fm-panel rounded-lg p-4">
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-muted">
                <Globe2 className="h-3.5 w-3.5 text-emerald-ink" />
                History &amp; world rules
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-inset p-2.5 hover:border-accent/50">
                  <input
                    type="checkbox"
                    checked={settings.autoJoinByFifaYear}
                    onChange={(e) =>
                      updateSetting('autoJoinByFifaYear', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-heading">
                      Auto-Join by FIFA Affiliation Year
                    </div>
                    <div className="text-[11px] text-muted">
                      Nations enter automatically in the year they joined FIFA.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-inset p-2.5 hover:border-accent/50">
                  <input
                    type="checkbox"
                    checked={settings.strictCompetitionCycles ?? true}
                    onChange={(e) =>
                      updateSetting('strictCompetitionCycles', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-heading">
                      Strict Historical Competition Cycles
                    </div>
                    <div className="text-[11px] text-muted">
                      Only schedule World Cup, Euros, Copa, AFCON, etc. in real cycle years.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-inset p-2.5 hover:border-accent/50">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ignoreWw2Pause)}
                    onChange={(e) =>
                      updateSetting('ignoreWw2Pause', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-heading">
                      Allow wartime tournaments (1940–1946)
                    </div>
                    <div className="text-[11px] text-muted">
                      Alternate history: hold 1942 &amp; 1946 World Cups and wartime Olympics.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-inset p-2.5 hover:border-accent/50">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ignoreHistoricalBans)}
                    onChange={(e) =>
                      updateSetting('ignoreHistoricalBans', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-heading">
                      Ignore historical bans and forfeits
                    </div>
                    <div className="text-[11px] text-muted">
                      Keep banned/withdrawn nations (e.g. Russia, South Africa, Eritrea) active.
                    </div>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-inset p-2.5 text-[11px] font-semibold text-heading hover:border-accent/50">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.disableNationsLeague)}
                      onChange={(e) =>
                        updateSetting('disableNationsLeague', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>Skip Nations League</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-inset p-2.5 text-[11px] font-semibold text-heading hover:border-accent/50">
                    <input type="checkbox" checked={Boolean(settings.enableConcacafNationsLeague)} onChange={e=>updateSetting('enableConcacafNationsLeague',e.target.checked)}/>
                    <span>CONCACAF Nations League (2026/27+)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-inset p-2.5 text-[11px] font-semibold text-heading hover:border-accent/50">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.enable64TeamWorldCup2030)}
                      onChange={(e) =>
                        updateSetting('enable64TeamWorldCup2030', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>64-team World Cup from 2030</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Match Engine & Drift Sliders */}
            <div className="fm-panel rounded-lg p-4">
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center justify-between rounded-t-lg px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                  <Sliders className="h-3.5 w-3.5 text-accent-ink" />
                  Match engine
                </div>
                <button
                  type="button"
                  onClick={() => setSettings(DEFAULT_START_SETTINGS)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-heading"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-ink">
                      <HelpText>Host Historical Drift</HelpText>
                    </span>
                    <span className="font-mono-num font-bold text-amber-ink">
                      {settings.historicalDrift}/100
                    </span>
                  </div>
                  <input
                    type="range" aria-label="Historical host drift"
                    min={0}
                    max={100}
                    value={settings.historicalDrift}
                    onChange={(e) =>
                      updateSetting('historicalDrift', Number(e.target.value))
                    }
                    className="w-full accent-[#7c5cff]"
                  />
                  <div className="flex justify-between text-[10px] text-muted">
                    <span>0 = Historical Hosts</span>
                    <span>100 = Open Vote</span>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-ink">
                      <HelpText>Annual Elo Drift</HelpText>
                    </span>
                    <span className="font-mono-num font-bold text-emerald-ink">
                      {settings.strengthDriftRate ?? 60}%
                    </span>
                  </div>
                  <input
                    type="range" aria-label="Annual rating drift"
                    min={0}
                    max={100}
                    value={settings.strengthDriftRate ?? 60}
                    onChange={(e) =>
                      updateSetting('strengthDriftRate', Number(e.target.value))
                    }
                    className="w-full accent-[#7c5cff]"
                  />
                </div>

                <MatchModel value={settings.matchModel} change={model=>updateSetting('matchModel',model)}/>
                <label className="flex gap-2 text-xs text-ink"><input type="checkbox" checked={settings.matchDynamics==='shared-v1'} onChange={e=>updateSetting('matchDynamics',e.target.checked?'shared-v1':undefined)}/> Experimental match dynamics (morale, congestion and tactical balance)</label>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-ink">
                      <HelpText>Chaos / Upset Factor</HelpText>
                    </span>
                    <span className="font-mono-num font-bold text-accent-ink">
                      {settings.chaosLevel}%
                    </span>
                  </div>
                  <input
                    type="range" aria-label="Upset factor"
                    min={0}
                    max={100}
                    value={settings.chaosLevel}
                    onChange={(e) =>
                      updateSetting('chaosLevel', Number(e.target.value))
                    }
                    className="w-full accent-[#7c5cff]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-ink"><HelpText>Host Boost</HelpText></span>
                      <span className="font-mono-num font-bold text-emerald-ink">
                        +{settings.hostAdvantage}
                      </span>
                    </div>
                    <input
                      type="range" aria-label="Host advantage"
                      min={0}
                      max={150}
                      step={5}
                      value={settings.hostAdvantage}
                      onChange={(e) =>
                        updateSetting('hostAdvantage', Number(e.target.value))
                      }
                      className="w-full accent-[#7c5cff]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-semibold text-ink"><HelpText>Goal Pace</HelpText></span>
                      <span className="font-mono-num font-bold text-sky-ink">
                        {settings.goalRateMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range" aria-label="Scoring rate"
                      min={0.6}
                      max={1.6}
                      step={0.05}
                      value={settings.goalRateMultiplier}
                      onChange={(e) =>
                        updateSetting(
                          'goalRateMultiplier',
                          Number(e.target.value)
                        )
                      }
                      className="w-full accent-[#7c5cff]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-ink">
                    <input
                      type="checkbox"
                      checked={settings.eraDisparityScaling ?? true}
                      onChange={(e) =>
                        updateSetting('eraDisparityScaling', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>Era Score Disparity</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-ink">
                    <input
                      type="checkbox"
                      checked={settings.eloMeanReversion ?? true}
                      onChange={(e) =>
                        updateSetting('eloMeanReversion', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>Anti-Snowball &amp; Era Pullback</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Launch Action Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-accent/40 bg-inset px-5 py-4 shadow-xl">
          <div className="flex items-center gap-3">
            <Shield className="h-5 w-5 text-accent-ink" />
            <div>
              <div className="text-xs font-bold text-heading">
                {launchMode === 'PRESET'
                  ? `${selectedPreset.name} (${selectedPreset.startYear})`
                  : launchMode==='DATE'?`National calendar · ${startDate}`:`Custom ${clampedYear} Timeline${effectiveAll211 ? ' · All 211 Nations' : ''}`}
              </div>
              <div className="text-[11px] text-muted">
                {previewData.count} active nations · {(settings.disabledCompetitions??[]).length} competitions hidden
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            disabled={launchMode==='DATE'&&!dateValid}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-accent-hover"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              Launch{' '}
              {launchLabel}{' '}
              Simulation
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
