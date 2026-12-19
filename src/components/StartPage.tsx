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
import { formatVersionBadge } from '../data/changelog';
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

interface StartPageProps {
  existingState: TimelineState | null;
  hasSavedSession: boolean;
  onContinueExisting: () => void;
  onLaunchScenario: (preset: ScenarioPreset, settings: SimSettings) => void;
  onLaunchCustomYear: (
    year: number,
    all211Immediate: boolean,
    settings: SimSettings
  ) => void;
  onImportJson: (file: File) => void;
  onOpenUpdateLogs?: () => void;
  hasUnreadUpdates?: boolean;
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
  strengthDriftRate: 45,
  eloMeanReversion: true,
  ignoreWw2Pause: false,
  ignoreHistoricalBans: false,
  tiebreakerOverride: 'ERA_AUTO',
  finalsFormatOverride: 'ERA_DEFAULT',
  disableNationsLeague: false,
  enable64TeamWorldCup2030: false,
};

export const StartPage: React.FC<StartPageProps> = ({
  existingState,
  hasSavedSession,
  onContinueExisting,
  onLaunchScenario,
  onLaunchCustomYear,
  onImportJson,
  onOpenUpdateLogs,
  hasUnreadUpdates,
  currentVersion,
}) => {
  const [launchMode, setLaunchMode] = useState<'CUSTOM' | 'PRESET'>('CUSTOM');
  const [customYear, setCustomYear] = useState<number>(2026);
  const [all211Immediate, setAll211Immediate] = useState<boolean>(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    SCENARIO_PRESETS[1]?.id ?? SCENARIO_PRESETS[0].id
  );
  const [settings, setSettings] = useState<SimSettings>(DEFAULT_START_SETTINGS);

  const clampedYear = Math.max(1904, Math.min(2027, customYear || 2026));
  const effectiveAll211 = clampedYear >= 1993 && all211Immediate;

  const selectedPreset = useMemo(
    () =>
      SCENARIO_PRESETS.find((p) => p.id === selectedPresetId) ??
      SCENARIO_PRESETS[0],
    [selectedPresetId]
  );

  const previewData = useMemo(() => {
    const previewState = createCustomYearState(
      launchMode === 'CUSTOM' ? clampedYear : selectedPreset.startYear,
      {
        all211Immediate:
          launchMode === 'CUSTOM'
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
  }, [launchMode, clampedYear, all211Immediate, selectedPreset]);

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
    if (launchMode === 'PRESET') {
      onLaunchScenario(selectedPreset, settings);
    } else {
      onLaunchCustomYear(clampedYear, effectiveAll211, settings);
    }
  };

  const existingActiveCount = existingState
    ? Object.values(existingState.nations).filter((n) => n.active).length
    : 0;

  return (
    <div className="min-h-screen bg-[#0f1119] text-[#e6e9f2]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Hero Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#2a3147] pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#7c5cff]/50 bg-[#7c5cff]/15 shadow-lg shadow-[#7c5cff]/10">
              <Trophy className="h-6 w-6 text-[#b39dff]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  Chronicle Pitch
                </h1>
                <span className="rounded border border-[#7c5cff]/40 bg-[#7c5cff]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#c5b8ff]">
                  Alternate Football Simulator
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#8c95b2]">
                Choose your launch year, historical or alternate mode, competition formats, and simulation engine parameters.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenUpdateLogs && (
              <button
                type="button"
                onClick={onOpenUpdateLogs}
                className="flex items-center gap-1.5 rounded-md border border-[#2a3147] bg-[#181c2b] px-3 py-2 text-xs font-semibold text-[#c3cbe0] transition hover:border-[#7c5cff] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9b82ff]" />
                <span>Update Logs{currentVersion ? ` (${formatVersionBadge(currentVersion)})` : ''}</span>
                {hasUnreadUpdates && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-emerald-300">
                    NEW
                  </span>
                )}
              </button>
            )}
            <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#2a3147] bg-[#181c2b] px-3 py-2 text-xs font-semibold text-[#c3cbe0] transition hover:border-[#7c5cff] hover:text-white">
              <Upload className="h-3.5 w-3.5" />
              Import Save (.json)
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                }}
              />
            </label>
          </div>
        </div>

        {/* Resume Saved Timeline Banner */}
        {hasSavedSession && existingState && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Saved Timeline Available
                  </span>
                  <span className="rounded bg-[#141724] px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                    Year {existingState.currentYear}
                  </span>
                  {existingState.activeTournament && (
                    <span className="rounded bg-[#7c5cff]/25 px-2 py-0.5 text-[10px] font-bold text-[#d8ceff]">
                      Live: {existingState.activeTournament.name}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#c3cbe0]">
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
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                  <Calendar className="h-3.5 w-3.5 text-[#9b82ff]" />
                  1. Launch Date &amp; Starting Era
                </div>
                <div className="flex gap-1 rounded bg-[#0f1119] p-0.5">
                  <button
                    type="button"
                    onClick={() => setLaunchMode('CUSTOM')}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                      launchMode === 'CUSTOM'
                        ? 'bg-[#7c5cff] text-white'
                        : 'text-[#8c95b2] hover:text-white'
                    }`}
                  >
                    Custom Year
                  </button>
                  <button
                    type="button"
                    onClick={() => setLaunchMode('PRESET')}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                      launchMode === 'PRESET'
                        ? 'bg-[#7c5cff] text-white'
                        : 'text-[#8c95b2] hover:text-white'
                    }`}
                  >
                    Curated Scenarios ({SCENARIO_PRESETS.length})
                  </button>
                </div>
              </div>

              {launchMode === 'CUSTOM' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        Start in Any FIFA-Era Year (1904–2027)
                      </div>
                      <p className="text-xs text-[#8c95b2]">
                        Historical borders, FIFA memberships, Elo ratings, squads, and past honors calibrate automatically to your chosen year.
                      </p>
                    </div>
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono-num text-xs font-bold text-emerald-300">
                      {previewData.count} active in {clampedYear}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#2a3147] bg-[#141724] p-3">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
                      Launch Year
                    </label>
                    <input
                      type="number"
                      aria-label="Launch Year"
                      min={1904}
                      max={2027}
                      value={customYear}
                      onChange={(e) => setCustomYear(Number(e.target.value))}
                      className="w-24 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 font-mono-num text-sm font-bold text-amber-300 focus:border-[#7c5cff] focus:outline-none"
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
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                      Quick-Jump Milestones
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_YEARS.map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => setCustomYear(y)}
                          className={`rounded border px-2.5 py-1 font-mono-num text-[11px] font-semibold transition ${
                            clampedYear === y
                              ? 'border-[#7c5cff] bg-[#7c5cff] text-white'
                              : 'border-[#2a3147] bg-[#141724] text-[#8c95b2] hover:border-[#7c5cff]/60 hover:text-white'
                          }`}
                        >
                          {y}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2.5">
                    {clampedYear >= 1993 ? (
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#e6e9f2]">
                        <input
                          type="checkbox"
                          checked={all211Immediate}
                          onChange={(e) => setAll211Immediate(e.target.checked)}
                          className="accent-[#7c5cff]"
                        />
                        <span>Use All 211 Modern Nations Immediately (Sandbox Borders)</span>
                      </label>
                    ) : (
                      <span className="text-[11px] font-medium text-[#8c95b2]">
                        Historical borders &amp; FIFA affiliations enforced before 1993
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1.5 font-mono-num text-[10px] text-[#8c95b2]">
                      {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map(
                        (conf) => (
                          <span
                            key={conf}
                            className="rounded bg-[#181c2b] px-1.5 py-0.5"
                          >
                            {conf}: <strong className="text-white">{previewData.byConf[conf]}</strong>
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
                            ? 'border-[#7c5cff] bg-[#7c5cff]/15 ring-1 ring-[#7c5cff]'
                            : 'border-[#2a3147] bg-[#141724] hover:border-[#7c5cff]/60'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="rounded bg-[#20263a] px-2 py-0.5 font-mono-num text-xs font-bold text-[#c5b8ff]">
                            {preset.startYear}
                          </span>
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            {preset.badge}
                          </span>
                        </div>
                        <h3 className="mt-2 text-xs font-bold text-white">
                          {preset.name}
                        </h3>
                        <p className="mt-0.5 text-[11px] font-medium text-[#c3cbe0]">
                          {preset.subtitle}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-[#8c95b2]">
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
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                2. Competition Modes &amp; Format Overrides
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#c3cbe0]">
                    Qualification Mode
                  </label>
                  <select
                    aria-label="Qualification Mode"
                    value={settings.qualificationFormatMode ?? 'ERA_AUTO'}
                    onChange={(e) =>
                      updateSetting(
                        'qualificationFormatMode',
                        e.target.value as QualificationFormatMode
                      )
                    }
                    className="w-full rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                  >
                    <option value="ERA_AUTO">Historical Era Auto</option>
                    <option value="KNOCKOUT_TIES">Two-Legged Knockout Ties</option>
                    <option value="MINI_GROUPS">Early Mini-Groups (3T)</option>
                    <option value="CLASSIC_DOUBLE_RR">Classic Home &amp; Away (4T)</option>
                    <option value="MODERN_PLAYOFFS">Modern Groups + Playoff Path</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#c3cbe0]">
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
                    className="w-full rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                  >
                    <option value="ERA_DEFAULT">Era Default (Historical Format)</option>
                    <option value="SWISS_LEAGUE">Swiss League Phase (UCL-Inspired)</option>
                    <option value="STRAIGHT_KNOCKOUT">Straight Knockout Bracket</option>
                    <option value="SECOND_GROUP_STAGE">
                      Two Group Stages (1974–1982 Style)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#c3cbe0]">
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
                    className="w-full rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                  >
                    <option value="ERA_AUTO">Historical by Era (Auto)</option>
                    <option value="GOAL_DIFF">Goal Difference (GD → GF → H2H)</option>
                    <option value="H2H_FIRST">Head-to-Head First</option>
                    <option value="GOAL_AVERAGE">Goal Average (Pre-1970)</option>
                    <option value="PLAYOFF_MATCH">Playoff / Extra Match</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#c3cbe0]">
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
                    className="w-full rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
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
                      className="mt-1.5 w-full rounded-md border border-[#2a3147] bg-[#141724] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                    >
                      {TOURNAMENT_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz} Teams
                        </option>
                      ))}
                    </select>
                  )}
                  {settings.worldCupSizeMode === 'CUSTOM_TIMELINE' && (
                    <div className="mt-1.5 space-y-1 rounded border border-[#2a3147] bg-[#0f1119] p-2">
                      {(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION).map((ms, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                          <span className="text-[#8c95b2]">From</span>
                          <input
                            type="number"
                            min={1904}
                            max={2100}
                            value={ms.fromYear}
                            onChange={(e) => {
                              const next = [...(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION)];
                              next[idx] = { ...ms, fromYear: Number(e.target.value) || 1904 };
                              updateSetting('customWcExpansion', next);
                            }}
                            className="w-16 rounded border border-[#2a3147] bg-[#141724] px-1.5 py-0.5 font-mono-num text-white"
                          />
                          <select
                            value={ms.size}
                            onChange={(e) => {
                              const next = [...(settings.customWcExpansion ?? DEFAULT_CUSTOM_WC_EXPANSION)];
                              next[idx] = { ...ms, size: Number(e.target.value) as TournamentSize };
                              updateSetting('customWcExpansion', next);
                            }}
                            className="flex-1 rounded border border-[#2a3147] bg-[#141724] px-1.5 py-0.5 text-white"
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

                <div className="col-span-full border-t border-[#23293d] pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#c3cbe0]">
                      Active Calendar Competitions
                    </span>
                    <span className="text-[10px] text-[#8c95b2]">
                      {19 - (settings.disabledCompetitions?.length ?? 0)}/19 Active
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', [])}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === 0
                          ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                          : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                      }`}
                    >
                      All Competitions
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', SECONDARY_ONLY_COMPS)}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === SECONDARY_ONLY_COMPS.length
                          ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                          : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                      }`}
                    >
                      WC + Major Continentals
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSetting('disabledCompetitions', NON_WC_COMPS)}
                      className={`rounded border px-2.5 py-1 text-[10px] font-bold ${
                        (settings.disabledCompetitions?.length ?? 0) === NON_WC_COMPS.length
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                      }`}
                    >
                      FIFA World Cup Only
                    </button>
                  </div>
                  <label className="mt-2 flex cursor-pointer items-center gap-2 text-[10px] text-[#8c95b2]">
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
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                <Globe2 className="h-3.5 w-3.5 text-emerald-400" />
                3. Historical &amp; What-If Rules
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 hover:border-[#7c5cff]/50">
                  <input
                    type="checkbox"
                    checked={settings.autoJoinByFifaYear}
                    onChange={(e) =>
                      updateSetting('autoJoinByFifaYear', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-white">
                      Auto-Join by FIFA Affiliation Year
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      Nations enter automatically in the year they joined FIFA.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 hover:border-[#7c5cff]/50">
                  <input
                    type="checkbox"
                    checked={settings.strictCompetitionCycles ?? true}
                    onChange={(e) =>
                      updateSetting('strictCompetitionCycles', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-white">
                      Strict Historical Competition Cycles
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      Only schedule World Cup, Euros, Copa, AFCON, etc. in real cycle years.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 hover:border-[#7c5cff]/50">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ignoreWw2Pause)}
                    onChange={(e) =>
                      updateSetting('ignoreWw2Pause', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-white">
                      Disable WWII Tournament Pause (1940–1946)
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      Alternate history: hold 1942 &amp; 1946 World Cups and wartime Olympics.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 hover:border-[#7c5cff]/50">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ignoreHistoricalBans)}
                    onChange={(e) =>
                      updateSetting('ignoreHistoricalBans', e.target.checked)
                    }
                    className="mt-0.5 accent-[#7c5cff]"
                  />
                  <div>
                    <div className="font-semibold text-white">
                      Disable Historical Bans &amp; Forfeits
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      Keep banned/withdrawn nations (e.g. Russia, South Africa, Eritrea) active.
                    </div>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 text-[11px] font-semibold text-white hover:border-[#7c5cff]/50">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.disableNationsLeague)}
                      onChange={(e) =>
                        updateSetting('disableNationsLeague', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>No Nations League</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-[#2a3147] bg-[#141724] p-2.5 text-[11px] font-semibold text-white hover:border-[#7c5cff]/50">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.enable64TeamWorldCup2030)}
                      onChange={(e) =>
                        updateSetting('enable64TeamWorldCup2030', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>64-Team WC 2030+</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Match Engine & Drift Sliders */}
            <div className="fm-panel rounded-lg p-4">
              <div className="fm-header-bar -mx-4 -mt-4 mb-4 flex items-center justify-between rounded-t-lg px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
                  <Sliders className="h-3.5 w-3.5 text-[#9b82ff]" />
                  4. Match Engine &amp; Host Drift
                </div>
                <button
                  type="button"
                  onClick={() => setSettings(DEFAULT_START_SETTINGS)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#8c95b2] hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-[#c3cbe0]">
                      Host Historical Drift
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {settings.historicalDrift}/100
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.historicalDrift}
                    onChange={(e) =>
                      updateSetting('historicalDrift', Number(e.target.value))
                    }
                    className="w-full accent-[#7c5cff]"
                  />
                  <div className="flex justify-between text-[10px] text-[#707999]">
                    <span>0 = Historical Hosts</span>
                    <span>100 = Open Vote</span>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-[#c3cbe0]">
                      Annual Elo Drift
                    </span>
                    <span className="font-mono-num font-bold text-emerald-300">
                      {settings.strengthDriftRate ?? 45}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.strengthDriftRate ?? 45}
                    onChange={(e) =>
                      updateSetting('strengthDriftRate', Number(e.target.value))
                    }
                    className="w-full accent-[#7c5cff]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-semibold text-[#c3cbe0]">
                      Chaos / Upset Factor
                    </span>
                    <span className="font-mono-num font-bold text-[#c5b8ff]">
                      {settings.chaosLevel}%
                    </span>
                  </div>
                  <input
                    type="range"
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
                      <span className="font-semibold text-[#c3cbe0]">Host Boost</span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        +{settings.hostAdvantage}
                      </span>
                    </div>
                    <input
                      type="range"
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
                      <span className="font-semibold text-[#c3cbe0]">Goal Pace</span>
                      <span className="font-mono-num font-bold text-sky-300">
                        {settings.goalRateMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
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
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#c3cbe0]">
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
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#c3cbe0]">
                    <input
                      type="checkbox"
                      checked={settings.eloMeanReversion ?? true}
                      onChange={(e) =>
                        updateSetting('eloMeanReversion', e.target.checked)
                      }
                      className="accent-[#7c5cff]"
                    />
                    <span>Anti-Snowball Elo Cap</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Launch Action Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#7c5cff]/40 bg-[#141724] px-5 py-4 shadow-xl">
          <div className="flex items-center gap-3">
            <Shield className="h-5 w-5 text-[#9b82ff]" />
            <div>
              <div className="text-xs font-bold text-white">
                {launchMode === 'PRESET'
                  ? `${selectedPreset.name} (${selectedPreset.startYear})`
                  : `Custom ${clampedYear} Timeline${effectiveAll211 ? ' · All 211 Nations' : ''}`}
              </div>
              <div className="text-[11px] text-[#8c95b2]">
                {previewData.count} active nations · Qualifiers:{' '}
                {settings.qualificationFormatMode ?? 'ERA_AUTO'} · Finals:{' '}
                {settings.finalsFormatOverride ?? 'ERA_DEFAULT'} · Tiebreaker:{' '}
                {settings.tiebreakerOverride ?? 'ERA_AUTO'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className="inline-flex items-center gap-2 rounded-md bg-[#7c5cff] px-6 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#7c5cff]/25 transition hover:bg-[#8d70ff]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              Launch{' '}
              {launchMode === 'PRESET' ? selectedPreset.startYear : clampedYear}{' '}
              Simulation
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
