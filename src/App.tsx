import {competitionMode} from './engine/competitionFormats';
import { forkRussiaPlayoff, setEligibilityDecision } from './engine/decisionBranch';
import { entryDecisions } from './data/participation';
import { wartimeCancellation } from './engine/wartime';
import React, { useEffect, useState } from 'react';
import { Sidebar, NavScreen } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TournamentView } from './components/TournamentView';
import { HostVotingView } from './components/HostVotingView';
import { TimelineView } from './components/TimelineView';
import { WorldRankingsView } from './components/WorldRankingsView';
import { WorldEditorView } from './components/WorldEditorView';
import { MetricsGuideView } from './components/MetricsGuideView';
import { ScenarioModal } from './components/ScenarioModal';
import { StartPage } from './components/StartPage';
import { NationModal } from './components/NationModal';
import { TournamentArchiveModal } from './components/TournamentArchiveModal';
import { ArchiveGamesView } from './components/ArchiveGamesView';
import { UpdateLogModal } from './components/UpdateLogModal';
import { WorldMapView } from './components/WorldMapView';
import { ensureHostExpansionStadiums, setActiveCustomStadiums } from './data/stadiums';
import {
  CustomTournamentModal,
  loadGlobalCustomTemplates,
  saveGlobalCustomTemplates,
} from './components/CustomTournamentModal';
import { CURRENT_APP_VERSION, UPDATE_LOG_STORAGE_KEY } from './data/changelog';
import { SCENARIO_PRESETS } from './data/scenarios';
import { applyStartSaveEloSwing } from './data/historicalStrengths';
import {
  computeAnnualPlayerRatingUpdates,
  setActivePlayerRatingOffsets,
} from './engine/squads';
import {
  CompetitionType,
  Confederation,
  CustomTournamentTemplate,
  DrawMode,
  HostVoteResult,
  Match,
  ScenarioPreset,
  ScheduledCalendarActivity,
  SimSettings,
  TimelineState,
  Tournament,
  TournamentSize,
} from './types';
import {
  advanceFinalsSecondGroupStage,
  advanceQualificationZoneRound,
  startRecordedStage,
  applyAnnualEloDrift,
  applyDisciplinaryCardUpdates,
  applyGeopoliticalEvent,
  applyMatchPrestigeBoost,
  applyStageTransitionCardAmnesty,
  buildKnockoutBracket,
  calibrateNationsForYear,
  clampElo,
  COMPETITION_META,
  competitionSupportsQualifiersInYear,
  computeNationsLeagueStandings,
  createCustomTournamentFromTemplate,
  tournamentFixture,
  createInitialState,
  resolveFinalsGroupPlayoffs,
  createTournament,
  drawQualificationPlayoffs,
  exportChronicleMarkdown,
  finalizeQualificationsAndDrawFinals,
  finalizeTournamentSummary,
  getTournamentHostIds,
  isSingleTableTournament,
  isZoneQualifyingDone,
  needsFinalsSecondGroupStage,
  setActiveTiebreakerOverride,
  populateHistoricalTitlesBeforeYear,
  propagateKnockoutWinners,
  propagateQualificationPlayoffs,
  type QualSwapSlot,
  redrawFinalsGroups,
  redrawQualificationZone,
  regenerateMatchForFixedScore,
  runFullTournamentInstant,
  simulateMatch,
  simulateQualificationGroupMatch,
  simulateTournamentMatchesUpToYear,
  swapFinalsGroupTeams,
  swapQualificationZoneTeams,
  syncFifaAffiliations,
} from './engine/simulator';
import {
  getScheduledActivitiesForYear,
  getScheduledCompetitionsForYear,

  isCompetitionEnabledInSettings,
  resolveWorldCupSizeForYear,
} from './engine/schedule';
import { getHistoricalQualifyingDraw, getHistoricalFinalsDraw } from './data/historicalDraws';
import { createCustomYearState } from './engine/worldBuilder';

const STORAGE_KEY = 'chronicle_pitch_state_v6';

function normalizeTimelineState(raw: TimelineState): TimelineState {
  if (raw.nations?.china) raw.nations.china = {...raw.nations.china, name:raw.currentYear < 1949 ? 'China' : 'China PR'};
  const s = raw.settings ?? ({} as Partial<SimSettings>);
  return {
    ...raw,
    nations: Object.fromEntries(Object.entries(raw.nations).map(([id,n]) =>
      [id, ((id==='eritrea' && n.bannedUntilYear===2027) || (id==='north_korea' && n.bannedUntilYear===2023)) ? {...n,bannedUntilYear:undefined} : n])) ,
    startYear: raw.startYear ?? SCENARIO_PRESETS.find(p=>p.id===raw.scenarioId)?.startYear ?? (raw.scenarioId?.match(/^custom_(\d{4})$/) ? Number(raw.scenarioId.slice(7)) : undefined) ?? Math.max(1904, Math.min(2100, Math.round(raw.currentYear || 1910))),
    currentYear: Math.max(1904, Math.min(2100, Math.round(raw.currentYear || 1910))),
    lastDriftYear: raw.lastDriftYear ?? Math.max(1904, Math.min(2100, Math.round(raw.currentYear || 1910))),
    events: (raw.events ?? []).filter(e=>!['m_eritrea_forfeit_2023','m_north_korea_forfeit_2021'].includes(e.id)),
    tournaments: Array.isArray(raw.tournaments) ? raw.tournaments : [],
    ongoingTournaments: Array.isArray(raw.ongoingTournaments) ? raw.ongoingTournaments : [],
    chronicle: Array.isArray(raw.chronicle) ? raw.chronicle : [],
    activeTournament: raw.activeTournament ?? null,
    customTemplates: Array.isArray(raw.customTemplates) ? raw.customTemplates : loadGlobalCustomTemplates(),
    customStadiums: Array.isArray(raw.customStadiums) ? raw.customStadiums : [],
    settings: {
      ...s,
      chaosLevel: typeof s.chaosLevel === 'number' ? s.chaosLevel : 20,
      hostAdvantage: typeof s.hostAdvantage === 'number' ? s.hostAdvantage : 48,
      goalRateMultiplier: typeof s.goalRateMultiplier === 'number' ? s.goalRateMultiplier : 1.0,
      worldCupSize:
        s.worldCupSize === 4 ||
        s.worldCupSize === 8 ||
        s.worldCupSize === 12 ||
        s.worldCupSize === 16 ||
        s.worldCupSize === 24 ||
        s.worldCupSize === 32 ||
        s.worldCupSize === 48 ||
        s.worldCupSize === 64 ||
        s.worldCupSize === 96 ||
        s.worldCupSize === 128
          ? s.worldCupSize
          : 16,
      useHistoricalSize: s.useHistoricalSize ?? true,
      autoJoinByFifaYear: s.autoJoinByFifaYear ?? true,
      historicalDrift: typeof s.historicalDrift === 'number' ? s.historicalDrift : 35,
      eraDisparityScaling: s.eraDisparityScaling ?? true,
      qualificationFormatMode: s.qualificationFormatMode ?? 'ERA_AUTO',
      strictCompetitionCycles: s.strictCompetitionCycles ?? true,
      strengthDriftRate: typeof s.strengthDriftRate === 'number' ? s.strengthDriftRate : 45,
      eloMeanReversion: s.eloMeanReversion ?? true,
      worldCupSizeMode: s.worldCupSizeMode,
      customWcExpansion: s.customWcExpansion,
      disabledCompetitions: Array.isArray(s.disabledCompetitions) ? s.disabledCompetitions : [],
      autoSimDisabledToArchive: s.autoSimDisabledToArchive ?? true,
    },
  };
}

function loadInitialState(): TimelineState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TimelineState;
      if (parsed && parsed.nations && parsed.currentYear) {
        return normalizeTimelineState(parsed);
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createInitialState(SCENARIO_PRESETS[1]);
}

function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [state, setState] = useState<TimelineState>(loadInitialState);
  const [showStartPage, setShowStartPage] = useState<boolean>(true);
  const [hasSavedSession, setHasSavedSession] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [activeScreen, setActiveScreen] = useState<NavScreen>('TOURNAMENT');
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [selectedNationId, setSelectedNationId] = useState<string | null>(null);
  const [archiveTournamentId, setArchiveTournamentId] = useState<string | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customModalPreselectedIds, setCustomModalPreselectedIds] = useState<string[] | undefined>(undefined);
  const [mapFocusTournamentId, setMapFocusTournamentId] = useState<string | null>(null);
  const [latestHostVote, setLatestHostVote] = useState<HostVoteResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(() => {
    try {
      return localStorage.getItem(UPDATE_LOG_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [showUpdateLog, setShowUpdateLog] = useState<boolean>(() => {
    try {
      const hasSave = Boolean(localStorage.getItem(STORAGE_KEY));
      const seen = localStorage.getItem(UPDATE_LOG_STORAGE_KEY);
      return hasSave && seen !== CURRENT_APP_VERSION;
    } catch {
      return false;
    }
  });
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

  useEffect(() => {
    setActivePlayerRatingOffsets(state.playerRatingOffsets ?? {});
  }, [state.playerRatingOffsets]);

  useEffect(() => {
    setActiveCustomStadiums(state.customStadiums ?? []);
  }, [state.customStadiums]);

  useEffect(() => {
    setActiveTiebreakerOverride(state.settings.tiebreakerOverride ?? 'ERA_AUTO');
  }, [state.settings.tiebreakerOverride]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      try {
        const trimmed: TimelineState = {
          ...state,
          tournaments: state.tournaments.slice(-8),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // ignore quota errors
      }
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const cloneNations = (src: TimelineState['nations']) => {
    const out: TimelineState['nations'] = {};
    for (const k of Object.keys(src)) {
      out[k] = {
        ...src[k],
        titles: { ...src[k].titles },
        constituentIds: src[k].constituentIds ? [...src[k].constituentIds] : undefined,
      };
    }
    return out;
  };

  const processEventsUpToYear = (draft: TimelineState, targetYear: number): TimelineState => {
    let nations = draft.nations;
    const chronicle = [...draft.chronicle];
    const events = draft.events.map((ev) => {
      if (['m_ww2_1940','m_postww2_ban_1950','m_baltic_annex_1940','m_anschluss_1938'].includes(ev.id) && draft.settings.ignoreWw2Pause && !(ev.id === 'm_baltic_annex_1940' && targetYear >= 1945)) return ev;
      if (ev.enabled && !ev.triggered && ev.year <= targetYear) {
        const event = draft.settings.ignoreWw2Pause && ev.id === 'm_baltic_annex_1940'
          ? {...ev,year:1945,title:'Baltic settlement',description:'The fictional 1945 settlement transfers the Baltic associations into the Soviet federation.'} : ev;
        const res = applyGeopoliticalEvent(event, nations);
        nations = res.updatedNations;
        chronicle.push(res.chronicleEntry);
        return { ...ev, triggered: true };
      }
      return ev;
    });

    if ((draft.startYear ?? draft.currentYear) <= 1918 && targetYear >= 1918 &&
        events.some(e => e.id === 'm_ww1_1914' && e.enabled) &&
        !chronicle.some(entry => entry.id === 'wc_1918_cancelled')) {
      chronicle.push({id:'wc_1918_cancelled',year:1918,kind:'MILESTONE',title:'1918 World Cup cancelled',summary:'World War I interrupted the four-year tournament cycle.'});
    }
    if (draft.settings.ignoreWw2Pause && targetYear >= 1945 && (draft.startYear ?? draft.currentYear) <= 1949 && !chronicle.some(c=>c.id==='revolution_1945')) {
      chronicle.push({id:'revolution_1945',year:1945,kind:'MILESTONE',title:'German revolution',summary:'A provisional government takes office. The national team suspends play pending the 1949 settlement.'});
    }
    if (targetYear >= 1945 && targetYear < 1949 && nations.germany?.active) {
      nations = {...nations, germany: {...nations.germany, active:false}};
    }
    const synced = syncFifaAffiliations(nations, targetYear, draft.settings.autoJoinByFifaYear, undefined, draft.settings.ignoreWw2Pause);
    nations = synced.updatedNations;
    if (synced.newlyJoined.length > 0) {
      const sample = synced.newlyJoined
        .slice(0, 6)
        .map((n) => `[${n.code}] ${n.name}`)
        .join(', ');
      const extra =
        synced.newlyJoined.length > 6 ? ` +${synced.newlyJoined.length - 6} more` : '';
      chronicle.push({
        id: `fifa_join_${targetYear}_${Date.now()}`,
        year: targetYear,
        kind: 'MILESTONE',
        title: `${synced.newlyJoined.length} Nation${synced.newlyJoined.length > 1 ? 's' : ''} Join FIFA`,
        summary: `New FIFA affiliations up to ${targetYear}: ${sample}${extra}.`,
      });
    }

    const startDriftFrom = draft.lastDriftYear ?? targetYear;
    let playerRatingOffsets = draft.playerRatingOffsets ?? {};
    if (targetYear > startDriftFrom) {
      const yearTournaments = [
        ...draft.tournaments,
        ...(draft.ongoingTournaments ?? []),
        ...(draft.activeTournament ? [draft.activeTournament] : []),
      ].filter(t=>t.type!=='CUSTOM' || t.customConfig?.affectRatings!==false);
      for (let y = startDriftFrom + 1; y <= targetYear; y++) {
        const saveStartYear = draft.startYear ?? draft.tournaments[0]?.year ?? startDriftFrom;
        const drifted = applyAnnualEloDrift(nations, y, draft.settings, saveStartYear);
        nations = drifted.updatedNations;
        playerRatingOffsets = computeAnnualPlayerRatingUpdates(
          yearTournaments,
          y - 1,
          playerRatingOffsets
        );
      }
      setActivePlayerRatingOffsets(playerRatingOffsets);
    }

    return { ...draft, nations, events, chronicle, lastDriftYear: targetYear, playerRatingOffsets };
  };

  const handleSelectScenario = (preset: ScenarioPreset, customSettings?: SimSettings) => {
    const base = createInitialState(preset);
    setState(
      customSettings
        ? { ...base, settings: { ...base.settings, ...customSettings },
            events: base.events.map(e => e.id === 'm_ww2_1940' ? { ...e, enabled: !customSettings.ignoreWw2Pause } : e) }
        : base
    );
    setHasSavedSession(true);
    setShowStartPage(false);
    setLatestHostVote(null);
    setActiveScreen('TOURNAMENT');
    showToast(`Loaded scenario: ${preset.name}`);
  };

  const handleStartCustomYear = (
    year: number,
    all211Immediate: boolean,
    customSettings?: SimSettings
  ) => {
    const clamped = Math.max(1904, Math.min(2100, year));
    const base = createCustomYearState(clamped, { all211Immediate, disableWw2: customSettings?.ignoreWw2Pause });
    setState(
      customSettings
        ? { ...base, settings: { ...base.settings, ...customSettings },
            events: base.events.map(e => e.id === 'm_ww2_1940' ? { ...e, enabled: !customSettings.ignoreWw2Pause } : e) }
        : base
    );
    setHasSavedSession(true);
    setShowStartPage(false);
    setLatestHostVote(null);
    setActiveScreen('TOURNAMENT');
    showToast(`Started custom timeline in ${clamped}`);
  };

  const handleChangeYear = (newYear: number) => {
    const clamped = Math.max(1904, Math.min(2100, newYear));
    setState((prev) => {
      if (prev.tournaments.length === 0 && (prev.ongoingTournaments?.length ?? 0) === 0 && !prev.activeTournament) {
        if (prev.scenarioId !== 'no_dissolution_1992') {
          const all211 = prev.scenarioId === 'modern_2026' && clamped >= 2020;
          const rebuilt = createCustomYearState(clamped, { all211Immediate: all211 });
          showToast(
            `Timeline year set to ${clamped} (historical borders, rankings & titles calibrated)`
          );
          return {
            ...rebuilt,
            scenarioId: prev.scenarioId,
            scenarioName: prev.scenarioName,
            settings: prev.settings,
          };
        }
        const recalibrated = cloneNations(prev.nations);
        calibrateNationsForYear(recalibrated, clamped);
        populateHistoricalTitlesBeforeYear(recalibrated, clamped);
        const updated = processEventsUpToYear(
          { ...prev, nations: recalibrated, startYear: clamped, currentYear: clamped, lastDriftYear: clamped },
          clamped
        );
        showToast(`Timeline year set to ${clamped} (rankings & titles calibrated for ${clamped})`);
        return updated;
      }
      const withBg =
        clamped > prev.currentYear && clamped - prev.currentYear <= 30
          ? autoSimDisabledCompetitionsForYears(prev, prev.currentYear, clamped - 1)
          : prev;
      const updated = processEventsUpToYear({ ...withBg, currentYear: clamped }, clamped);
      showToast(`Timeline year set to ${clamped}`);
      return updated;
    });
  };

  const handleUpdateSettings = (partial: Partial<SimSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleRecordHostVote = (vote: HostVoteResult) => {
    setLatestHostVote(vote);
    setState((prev) => ({
      ...prev,
      chronicle: [
        ...prev.chronicle,
        {
          id: `vote_${vote.year}_${vote.competition}_${Date.now()}`,
          year: vote.year,
          kind: 'HOST_VOTE',
          title: `${vote.year} ${COMPETITION_META[vote.competition].shortLabel} Host Ballot`,
          summary: vote.summary,
          hostId: vote.winnerId,
          hostIds: vote.winnerIds ?? [vote.winnerId],
        },
      ],
    }));
    showToast(vote.summary);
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
    setState((prev) => {
      const withEvents = processEventsUpToYear(prev, prev.currentYear);
      const recentHosts = withEvents.tournaments.slice(-4).map((x) => x.hostId);
      const effectiveDesired: TournamentSize | 'AUTO' =
        size ??
        (drawMode === 'HISTORICAL_DRAW' || withEvents.settings.useHistoricalSize !== false
          ? 'AUTO'
          : withEvents.settings.worldCupSize);
      const t = createTournament(
        withEvents.currentYear,
        type,
        withEvents.nations,
        effectiveDesired,
        hostIdOrIds,
        withQualifications,
        hostVote,
        recentHosts,
        withEvents.settings.historicalDrift,
        withEvents.settings.qualificationFormatMode ?? 'ERA_AUTO',
        drawMode,
        guestIds,
        withEvents.tournaments,
        withEvents.settings.finalsFormatOverride ?? 'ERA_DEFAULT',
        Boolean(withEvents.settings.disableNationsLeague),
        Boolean(withEvents.settings.ignoreHistoricalBans),
        Boolean(withEvents.settings.ignoreWw2Pause), withEvents.settings.forcedEntries
      );
      if (!t) {
        showToast('Not enough active nations for this competition.');
        return withEvents;
      }
      const exp = ensureHostExpansionStadiums(
        getTournamentHostIds(t),
        t.type,
        t.year,
        t.teamCount,
        withEvents.nations,
        withEvents.customStadiums ?? []
      );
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
    _hostVote?: HostVoteResult,
    drawMode: DrawMode = 'SEEDED_POTS',
    guestIds?: string[]
  ) => {
    setState((prev) => {
      const withEvents = processEventsUpToYear(prev, prev.currentYear);
      const recentHosts = withEvents.tournaments.slice(-4).map((x) => x.hostId);
      const explicitSize: TournamentSize | 'AUTO' | undefined = size;
      const res = runFullTournamentInstant(
        withEvents.currentYear,
        type,
        withEvents.nations,
        withEvents.settings,
        hostIdOrIds,
        withQualifications,
        recentHosts,
        drawMode,
        explicitSize,
        guestIds,
        withEvents.tournaments
      );
      if (!res) {
        showToast('Not enough active nations for this competition.');
        return withEvents;
      }
      const { tournament, updatedNations } = res;
      const exp = ensureHostExpansionStadiums(
        getTournamentHostIds(tournament),
        tournament.type,
        tournament.year,
        tournament.teamCount,
        updatedNations,
        withEvents.customStadiums ?? []
      );
      const recordedState: TimelineState = {
        ...withEvents,
        customStadiums: exp.allCustomStadiums,
        nations: updatedNations,
        tournaments: [...withEvents.tournaments, tournament],
        activeTournament: null,
        chronicle: [
          ...withEvents.chronicle,
          {
            id: `t_log_${tournament.id}`,
            year: tournament.year,
            kind: 'TOURNAMENT',
            title: tournament.name,
            summary: tournament.headline,
            tournamentId: tournament.id,
            competitionType: tournament.type,
            championId: tournament.championId ?? undefined,
            runnerUpId: tournament.runnerUpId ?? undefined,
            hostId: tournament.hostId,
            hostIds: getTournamentHostIds(tournament),
            highlights: tournament.highlights,
          },
        ],
      };
      showToast(`${tournament.year}: ${tournament.headline}`);
      return recordedState;
    });
  };

  const autoSimDisabledCompetitionsForYears = (
    draft: TimelineState,
    fromYear: number,
    toYearInclusive: number
  ): TimelineState => {
    if (draft.settings.autoSimDisabledToArchive === false || toYearInclusive < fromYear) {
      return draft;
    }
    let cur = draft;
    for (let y = fromYear; y <= toYearInclusive; y++) {
      cur = processEventsUpToYear({ ...cur, currentYear: y }, y);
      const warActive = cur.events.some(
          (e) => e.type === 'WAR_PAUSE' && e.id !== 'm_ww2_1940' && e.enabled && y >= e.year && y <= e.year + 4
        );
      if (warActive && y !== 1914) continue;
      
      const scheduled = getScheduledCompetitionsForYear(
        y,
        cur.scenarioId,
        Boolean(cur.settings.disableNationsLeague),
        cur.startYear, cur.settings.ignoreWw2Pause, cur.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false)
      ).filter(
        (c) =>
          !isCompetitionEnabledInSettings(c, cur.settings) &&
          !wartimeCancellation(c, y, cur.settings.ignoreWw2Pause)
      );

      for (const comp of scheduled) {
          if (warActive && comp !== 'WORLD_CUP') continue;
        if (
          cur.tournaments.some((tr) => tr.year === y && tr.type === comp) ||
          (cur.ongoingTournaments ?? []).some((tr) => tr.year === y && tr.type === comp) ||
          (cur.activeTournament?.year === y && cur.activeTournament?.type === comp)
        ) {
          continue;
        }
        const recentHosts = cur.tournaments.slice(-4).map((x) => x.hostId);
        const res = runFullTournamentInstant(
          y,
          comp,
          cur.nations,
          cur.settings,
          undefined,
          competitionSupportsQualifiersInYear(comp, y),
          recentHosts,
          competitionMode(cur,comp,y,'SEEDED_POTS'),
          undefined,
          [],
          cur.tournaments
        );
        if (res) {
          cur = {
            ...cur,
            nations: res.updatedNations,
            tournaments: [...cur.tournaments, res.tournament],
          };
        }
      }
    }
    return cur;
  };

  const handleAdvanceYear = (delta: number) => {
    setState((prev) => {
      const nextYear = prev.currentYear + delta;
      const simmed =
        delta > 0
          ? autoSimDisabledCompetitionsForYears(prev, prev.currentYear, nextYear - 1)
          : prev;
      return processEventsUpToYear({ ...simmed, currentYear: nextYear }, nextYear);
    });
  };

  const handleJumpToNextEvent = () => {
    let landedYear: number | null = null;
    setState((prev) => {
      const maxSearch = Math.min(2100, prev.currentYear + 20);
      let targetY: number | null = null;
      for (let y = prev.currentYear + 1; y <= maxSearch; y++) {
        const acts = getScheduledActivitiesForYear(
          y,
          prev.scenarioId,
          Boolean(prev.settings.disableNationsLeague),
          {
            startYear: prev.startYear,
            disabledCompetitions: prev.settings.disabledCompetitions,
            disableWw2: prev.settings.ignoreWw2Pause,
            disableWw1: prev.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false),
            customTemplates: prev.customTemplates,
          }
        );
        if (acts.length > 0) {
          targetY = y;
          break;
        }
      }
      if (targetY === null) return prev;
      landedYear = targetY;
      const simmed = autoSimDisabledCompetitionsForYears(prev, prev.currentYear, targetY - 1);
      return processEventsUpToYear({ ...simmed, currentYear: targetY }, targetY);
    });
    if (landedYear !== null) {
      showToast(`Jumped to ${landedYear} next scheduled event`);
    } else {
      showToast('No enabled scheduled competitions in the next 20 years.');
    }
  };

  const handleSimDecade = () => {
    setState((prev) => {
      let cur: TimelineState = { ...prev, activeTournament: null };
      const endYear = cur.currentYear + 12;
      let count = 0;
      const autoCycleComps = new Set<CompetitionType>([
        'WORLD_CUP',
        'EUROS',
        'COPA_AMERICA',
        'AFCON',
        'ASIAN_CUP',
        'GOLD_CUP',
        'OFC_CUP',
        'NATIONS_LEAGUE',
        'OLYMPICS',
      ]);

      for (let y = cur.currentYear; y < endYear; y++) {
        cur = processEventsUpToYear({ ...cur, currentYear: y }, y);

        const warActive = cur.events.some(
            (e) => e.type === 'WAR_PAUSE' && e.id !== 'm_ww2_1940' && e.enabled && y >= e.year && y <= e.year + 4
          );
        if (warActive && y !== 1914) continue;

        
        const scheduled = getScheduledCompetitionsForYear(
          y,
          cur.scenarioId,
          Boolean(cur.settings.disableNationsLeague),
          cur.startYear, cur.settings.ignoreWw2Pause, cur.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false)
        ).filter((c) => !wartimeCancellation(c, y, cur.settings.ignoreWw2Pause));
        for (const comp of scheduled) {
          if (warActive && comp !== 'WORLD_CUP') continue;
          const enabledInCal = isCompetitionEnabledInSettings(comp, cur.settings);
          if (!enabledInCal && cur.settings.autoSimDisabledToArchive === false) continue;
          if (enabledInCal && !autoCycleComps.has(comp)) continue;
          if (cur.tournaments.some((tr) => tr.year === y && tr.type === comp)) continue;
          const recentHosts = cur.tournaments.slice(-4).map((x) => x.hostId);
          const activeCount = Object.values(cur.nations).filter((n) => n.active).length;
          const explicitSz =
            comp === 'WORLD_CUP'
              ? resolveWorldCupSizeForYear(y, activeCount, cur.settings)
              : undefined;
          const res = runFullTournamentInstant(
            y,
            comp,
            cur.nations,
            cur.settings,
            undefined,
            competitionSupportsQualifiersInYear(comp, y),
            recentHosts,
            competitionMode(cur,comp,y,'SEEDED_POTS'),
            explicitSz,
            [],
            cur.tournaments
          );
          if (res) {
            count++;
            cur = {
              ...cur,
              nations: res.updatedNations,
              tournaments: [...cur.tournaments, res.tournament],
              chronicle: enabledInCal
                ? [
                    ...cur.chronicle,
                    {
                      id: `t_log_${res.tournament.id}`,
                      year: res.tournament.year,
                      kind: 'TOURNAMENT',
                      title: res.tournament.name,
                      summary: res.tournament.headline,
                      tournamentId: res.tournament.id,
                      competitionType: res.tournament.type,
                      championId: res.tournament.championId ?? undefined,
                      runnerUpId: res.tournament.runnerUpId ?? undefined,
                      hostId: res.tournament.hostId,
                      hostIds: getTournamentHostIds(res.tournament),
                      highlights: res.tournament.highlights,
                    },
                  ]
                : cur.chronicle,
            };
          }
        }
      }

      cur = processEventsUpToYear({ ...cur, currentYear: endYear }, endYear);
      showToast(`Fast-forwarded to ${endYear} (${count} scheduled tournaments simulated)`);
      return cur;
    });
  };

  const handleSimQualMatchday = (zoneIndex: number, fixtureId?:string, day?:number) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);

      let nextT = t;
      const updatedZones = t.qualificationZones.map((zone, zIdx) => {
        if (zIdx !== zoneIndex) return zone;
        const unplayedMds = zone.groups
          .flatMap((g) => g.matches.filter((m) => !m.played).map((m) => m.matchday ?? 1));
        if (unplayedMds.length === 0) return zone;
        const targetMd = day ?? Math.min(...unplayedMds);

        return {
          ...zone,
          groups: zone.groups.map((g) => {
            const updatedMatches: Match[] = [];
            for (const m of g.matches) {
              if (!m.played && (fixtureId ? m.id===fixtureId : (m.matchday ?? 1) === targetMd)) {
                const curG = { ...g, matches: [...updatedMatches, ...g.matches.slice(updatedMatches.length)] };
                const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
                const res = simulateQualificationGroupMatch(
                  curG,
                  tournamentFixture(t,m),
                  nations,
                  hostIds,
                  t.year,
                  prev.settings,
                  t.type,
                  zone.confederation,
                  nextT.strengthSnapshot,
                  suspendedSet
                );
                if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
                if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
                nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch, { confederation: zone.confederation });
                updatedMatches.push(res.updatedMatch);
              } else {
                updatedMatches.push(m);
              }
            }
            return { ...g, matches: updatedMatches };
          }),
        };
      });

      return { ...prev, nations, activeTournament: { ...nextT, qualificationZones: updatedZones } };
    });
  };

  const handleAdvanceQualZoneRound = (zoneIndex: number) => {
    let advancedLabel: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones) return prev;
      const updatedZones = t.qualificationZones.map((zone, zIdx) => {
        if (zIdx !== zoneIndex) return zone;
        const nextZone = advanceQualificationZoneRound(
          zone,
          prev.nations,
          t.year,
          t.type,
          t.linkedNationsLeague,
          prev.tournaments
        );
        if ((nextZone.currentRound ?? 1) > (zone.currentRound ?? 1)) {
          advancedLabel = `${zone.name}: ${nextZone.roundLabel ?? `Round ${nextZone.currentRound}`}`;
        }
        return nextZone;
      });
      return { ...prev, activeTournament: { ...t, qualificationZones: updatedZones } };
    });
    if (advancedLabel) showToast(advancedLabel);
  };

  const handleSimQualZone = (zoneIndex: number) => {
    let advancedLabel: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);

      let nextT = t;
      const updatedZones = t.qualificationZones.map((zone, zIdx) => {
        if (zIdx !== zoneIndex) return zone;
        const simulated = {
          ...zone,
          groups: zone.groups.map((g) => {
            const updatedMatches: Match[] = [];
            for (const m of g.matches) {
              if (m.played) {
                updatedMatches.push(m);
                continue;
              }
              const curG = { ...g, matches: [...updatedMatches, ...g.matches.slice(updatedMatches.length)] };
              const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
              const res = simulateQualificationGroupMatch(
                curG,
                tournamentFixture(t,m),
                nations,
                hostIds,
                t.year,
                prev.settings,
                t.type,
                zone.confederation,
                nextT.strengthSnapshot,
                suspendedSet
              );
              if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
              if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
              nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch, { confederation: zone.confederation });
              updatedMatches.push(res.updatedMatch);
            }
            return { ...g, matches: updatedMatches };
          }),
        };
        if (!(simulated.reviewPlayoffEligibility && simulated.currentRound===1) && (simulated.currentRound ?? 1) < (simulated.totalRounds ?? 1)) {
          const nextZone = advanceQualificationZoneRound(
            simulated,
            nations,
            t.year,
            t.type,
            t.linkedNationsLeague,
            prev.tournaments
          );
          advancedLabel = `${zone.name} advanced to ${nextZone.roundLabel ?? `Round ${nextZone.currentRound}`}`;
          return nextZone;
        }
        return simulated;
      });

      return { ...prev, nations, activeTournament: { ...nextT, qualificationZones: updatedZones } };
    });
    if (advancedLabel) showToast(advancedLabel);
  };

  const handleSimAllQualifiers = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.qualificationZones) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);

      let nextT = t;
      let updatedZones = t.qualificationZones;
      for (let roundGuard = 0; roundGuard < 7; roundGuard++) {
        updatedZones = updatedZones.map((zone) => {
          const simulated = {
            ...zone,
            groups: zone.groups.map((g) => {
              const updatedMatches: Match[] = [];
              for (const m of g.matches) {
                if (m.played) {
                  updatedMatches.push(m);
                  continue;
                }
                const curG = { ...g, matches: [...updatedMatches, ...g.matches.slice(updatedMatches.length)] };
                const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
                const res = simulateQualificationGroupMatch(
                  curG,
                  tournamentFixture(t,m),
                  nations,
                  hostIds,
                  t.year,
                  prev.settings,
                  t.type,
                  zone.confederation,
                  nextT.strengthSnapshot,
                  suspendedSet
                );
                if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
                if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
                nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch, { confederation: zone.confederation });
                updatedMatches.push(res.updatedMatch);
              }
              return { ...g, matches: updatedMatches };
            }),
          };
          if (!(simulated.reviewPlayoffEligibility && simulated.currentRound===1) && (simulated.currentRound ?? 1) < (simulated.totalRounds ?? 1)) {
            return advanceQualificationZoneRound(
              simulated,
              nations,
              t.year,
              t.type,
              t.linkedNationsLeague,
              prev.tournaments
            );
          }
          return simulated;
        });
        if (updatedZones.every((z) => isZoneQualifyingDone(z))) break;
      }

      return { ...prev, nations, activeTournament: { ...nextT, qualificationZones: updatedZones } };
    });
  };

  const handleDrawQualPlayoffs = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING') return prev;
      const nextT = drawQualificationPlayoffs(t, prev.nations, prev.tournaments);
      showToast(`Drew ${nextT.playoffMatches?.length ?? 0} Qualification Playoff ties`);
      return { ...prev, activeTournament: nextT };
    });
  };

  const handleSimPlayoffRound = (fixtureId?:string) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.playoffMatches) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);
      let nextT = t;
      let po = propagateQualificationPlayoffs(t.playoffMatches);
      const hasUnplayedSemis = po.some(
        (m) => m.id.startsWith('PS_') && !m.played && m.homeId && m.awayId
      );
      const targetPrefix = hasUnplayedSemis ? 'PS_' : 'PF_';
      po = po.map((m) => {
        if ((fixtureId && m.id!==fixtureId) || !m.id.startsWith(targetPrefix) || m.played || !m.homeId || !m.awayId) return m;
        const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
        const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, true, t.type, suspendedSet, t.strengthSnapshot);
        if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
        if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
        nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch);
        return res.updatedMatch;
      });
      po = propagateQualificationPlayoffs(po);
      const allDone = po.length > 0 && po.every((m) => m.played);
      return {
        ...prev,
        nations,
        activeTournament: {
          ...nextT,
          playoffMatches: po,
          playoffPhase: allDone ? 'DONE' : 'ACTIVE',
        },
      };
    });
  };

  const handleSimAllPlayoffs = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING' || !t.playoffMatches) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);
      let po = t.playoffMatches.map((m) => ({ ...m }));
      for (const prefix of ['PS_', 'PF_']) {
        po = propagateQualificationPlayoffs(po);
        po = po.map((m) => {
          if (!m.id.startsWith(prefix) || m.played || !m.homeId || !m.awayId) return m;
          const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, true, t.type, undefined, t.strengthSnapshot);
          if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
          if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
          return res.updatedMatch;
        });
      }
      po = propagateQualificationPlayoffs(po);
      return {
        ...prev,
        nations,
        activeTournament: {
          ...t,
          playoffMatches: po,
          playoffPhase: 'DONE',
        },
      };
    });
  };

  const handleAdvanceQualToFinals = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'QUALIFYING') return prev;
      const nextT = finalizeQualificationsAndDrawFinals(t, prev.nations, prev.tournaments);
      showToast(`${nextT.teamCount} nations qualified for the ${nextT.name} Finals`);
      return { ...prev, activeTournament: nextT };
    });
  };

  const handleSimGroupStep = (fixtureId?:string, day?:number) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'GROUPS') return prev;
      const nations = cloneNations(prev.nations);

      const hostIds = getTournamentHostIds(t);
      let nextT = t;
      const updatedGroups = t.groups.map((g) => {
        const unplayedMds = g.matches.filter((m) => !m.played).map((m) => m.matchday ?? 1);
        if (unplayedMds.length === 0) return g;
        const targetMd = day ?? Math.min(...unplayedMds);
        const matches = g.matches.map((m) => {
          if (!m.played && (fixtureId ? m.id===fixtureId : (m.matchday ?? 1) === targetMd)) {
            const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
            const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, false, t.type, suspendedSet, t.strengthSnapshot);
            if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
            if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
            applyMatchPrestigeBoost(nations, res.updatedMatch, t.year);
            nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch);
            return res.updatedMatch;
          }
          return m;
        });
        return { ...g, matches };
      });

      return { ...prev, nations, activeTournament: { ...nextT, groups: resolveFinalsGroupPlayoffs(updatedGroups, t, nations, prev.settings) } };
    });
  };

  const handleSimAllGroups = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'GROUPS') return prev;
      const nations = cloneNations(prev.nations);

      const hostIds = getTournamentHostIds(t);
      let nextT = t;
      const updatedGroups = t.groups.map((g) => ({
        ...g,
        matches: g.matches.map((m) => {
          if (m.played) return m;
          const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
          const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, false, t.type, suspendedSet, t.strengthSnapshot);
          if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
          if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
          applyMatchPrestigeBoost(nations, res.updatedMatch, t.year);
          nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch);
          return res.updatedMatch;
        }),
      }));

      return { ...prev, nations, activeTournament: { ...nextT, groups: resolveFinalsGroupPlayoffs(updatedGroups, t, nations, prev.settings) } };
    });
  };

  const handleStartKnockout = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      if (needsFinalsSecondGroupStage(t)) {
        const next = advanceFinalsSecondGroupStage(t, prev.nations);
        showToast(`Advanced to ${next.secondStageLabel ?? 'Second Group Stage'}`);
        return { ...prev, activeTournament: next };
      }
      if (isSingleTableTournament(t)) {
        const finalized = finalizeTournamentSummary(t, prev.nations);
        return { ...prev, activeTournament: finalized };
      }
      const unlStandings =
        t.type === 'NATIONS_LEAGUE'
          ? computeNationsLeagueStandings(t, prev.nations)
          : t.nationsLeagueStandings;
      const ko = buildKnockoutBracket(t, prev.nations);
      const nextWithAmnesty = applyStageTransitionCardAmnesty(
        {
          ...t,
          nationsLeagueStandings: unlStandings,
          status: 'KNOCKOUT',
          knockoutMatches: ko,
        },
        'GROUPS_TO_KO'
      );
      return {
        ...prev,
        activeTournament: nextWithAmnesty,
      };
    });
  };

  const handleSimKnockoutRound = (fixtureId?:string) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'KNOCKOUT') return prev;
      const nations = cloneNations(prev.nations);

      let ko = propagateKnockoutWinners(t.knockoutMatches);
      const stageOrder: Match['stage'][] = ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'THIRD', 'FINAL'];
      const nextStage = stageOrder.find((st) =>
        ko.some((m) => m.stage === st && !m.played && m.homeId && m.awayId)
      );
      if (!nextStage) return prev;

      const stagesToPlay = nextStage === 'THIRD' ? ['THIRD', 'FINAL'] : [nextStage];

      const hostIds = getTournamentHostIds(t);
      let nextT = t;
      ko = ko.map((m) => {
        if ((!fixtureId || fixtureId===m.id) && stagesToPlay.includes(m.stage) && !m.played && m.homeId && m.awayId) {
          const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
          const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, true, t.type, suspendedSet, t.strengthSnapshot);
          if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
          if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
          applyMatchPrestigeBoost(nations, res.updatedMatch, t.year);
          nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch);
          return res.updatedMatch;
        }
        return m;
      });

      ko = propagateKnockoutWinners(ko);
      nextT = { ...nextT, knockoutMatches: ko };
      if (stagesToPlay.includes('QF') && ko.filter(m=>m.stage==='QF').every(m=>m.played)) {
        nextT = applyStageTransitionCardAmnesty(nextT, 'AFTER_QF');
      }
      const finalM = ko.find((m) => m.stage === 'FINAL');
      if (finalM?.played) {
        nextT = finalizeTournamentSummary(nextT, nations);
      }

      return { ...prev, nations, activeTournament: nextT };
    });
  };

  const handleSimTournamentToEnd = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      const nations = cloneNations(prev.nations);

      const hostIds = getTournamentHostIds(t);
      let nextT = t;
      let ko = propagateKnockoutWinners(t.knockoutMatches);
      const stages: Match['stage'][] = ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'THIRD', 'FINAL'];
      for (const st of stages) {
        ko = propagateKnockoutWinners(ko);
        ko = ko.map((m) => {
          if (m.stage === st && !m.played && m.homeId && m.awayId) {
            const suspendedSet = new Set(Object.keys(nextT.suspendedPlayerKeys ?? {}));
            const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, true, t.type, suspendedSet, t.strengthSnapshot);
            if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
            if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
            applyMatchPrestigeBoost(nations, res.updatedMatch, t.year);
            nextT = applyDisciplinaryCardUpdates(nextT, res.updatedMatch);
            return res.updatedMatch;
          }
          return m;
        });
        if (st === 'QF') {
          nextT = applyStageTransitionCardAmnesty(nextT, 'AFTER_QF');
        }
      }
      nextT = finalizeTournamentSummary({ ...nextT, knockoutMatches: ko }, nations);
      return { ...prev, nations, activeTournament: nextT };
    });
  };

  const handleFinishTournament = () => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.status !== 'FINISHED') return prev;

      const nations = { ...prev.nations };
      if ((t.type !== 'CUSTOM' || t.customConfig?.affectRatings !== false) && t.championId && nations[t.championId]) {
        nations[t.championId] = {
          ...nations[t.championId],
          titles: {
            ...nations[t.championId].titles,
            [t.type]: (nations[t.championId].titles[t.type] ?? 0) + 1,
          },
        };
      }

      const recorded: TimelineState = {
        ...prev,
        nations,
        activeTournament: null,
        ongoingTournaments: (prev.ongoingTournaments ?? []).filter((o) => o.id !== t.id),
        tournaments: [...prev.tournaments, t],
        chronicle: [
          ...prev.chronicle,
          {
            id: `t_log_${t.id}`,
            year: t.year,
            kind: 'TOURNAMENT',
            title: t.name,
            summary: t.headline,
            tournamentId: t.id,
            competitionType: t.type,
            championId: t.championId ?? undefined,
            runnerUpId: t.runnerUpId ?? undefined,
            hostId: t.hostId,
            hostIds: getTournamentHostIds(t),
            highlights: t.highlights,
          },
        ],
      };
      showToast(`Recorded ${t.year} ${COMPETITION_META[t.type].shortLabel} to Chronicle`);
      return recorded;
    });
  };

  const handleAbandonTournament = () => {
    setState((prev) => ({
      ...prev,
      activeTournament: null,
      ongoingTournaments: prev.activeTournament
        ? (prev.ongoingTournaments ?? []).filter((o) => o.id !== prev.activeTournament!.id)
        : prev.ongoingTournaments,
    }));
    showToast('Returned to International Calendar');
  };

  const handleParkTournament = () => {
    let parkedName = '';
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      parkedName = t.name;
      const others = (prev.ongoingTournaments ?? []).filter((o) => o.id !== t.id);
      return {
        ...prev,
        activeTournament: null,
        ongoingTournaments: [...others, t],
      };
    });
    if (parkedName) showToast(`Saved ${parkedName} progress to International Calendar`);
  };

  const handleResumeOngoingTournament = (tournamentId: string) => {
    setState((prev) => {
      const target = (prev.ongoingTournaments ?? []).find((o) => o.id === tournamentId);
      if (!target) return prev;
      const remaining = (prev.ongoingTournaments ?? []).filter((o) => o.id !== tournamentId);
      const parkedActive = prev.activeTournament
        ? [...remaining.filter((o) => o.id !== prev.activeTournament!.id), prev.activeTournament]
        : remaining;
      return {
        ...prev,
        activeTournament: target,
        ongoingTournaments: parkedActive,
      };
    });
  };

  const handleStartCalendarActivity = (activity: ScheduledCalendarActivity) => {
    setState((prev) => {
      const existing = (prev.ongoingTournaments ?? []).find(
        (o) =>
          o.type === activity.type &&
          o.year === activity.finalsYear &&
          (!activity.customTemplateId || o.customTemplateId === activity.customTemplateId)
      );
      if (existing) {
        const remaining = (prev.ongoingTournaments ?? []).filter((o) => o.id !== existing.id);
        return {
          ...prev,
          activeTournament: existing,
          ongoingTournaments: prev.activeTournament ? [...remaining, prev.activeTournament] : remaining,
        };
      }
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
          withEvents.tournaments
        );
        if (!customCreated) {
          showToast('Not enough active nations for this custom tournament.');
          return withEvents;
        }
        const exp = ensureHostExpansionStadiums(
          getTournamentHostIds(customCreated),
          customCreated.type,
          customCreated.year,
          customCreated.teamCount,
          withEvents.nations,
          withEvents.customStadiums ?? []
        );
        showToast(`Started ${customCreated.name} (${activity.windowLabel})`);
        return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: customCreated };
      }

      const recentHosts = withEvents.tournaments.slice(-4).map((x) => x.hostId);
      if (activity.type === 'WORLD_CUP' && activity.finalsYear === 1918 && !withEvents.events.some(e=>e.id==='m_ww1_1914' && e.enabled === false)) {
        showToast('The 1918 World Cup was cancelled during World War I.');
        return withEvents;
      }
      const withQuals = activity.phase === 'QUALIFYING';
      const hasHistorical = withQuals
        ? Boolean(getHistoricalQualifyingDraw(activity.type, activity.finalsYear))
        : Boolean(getHistoricalFinalsDraw(activity.type, activity.finalsYear));
      const dMode: DrawMode = competitionMode(withEvents,activity.type,activity.finalsYear,hasHistorical ? 'HISTORICAL_DRAW' : 'SEEDED_POTS');
      const activeCount = Object.values(withEvents.nations).filter((n) => n.active).length;
      const wcSize =
        activity.type === 'WORLD_CUP' && dMode !== 'HISTORICAL_DRAW'
          ? resolveWorldCupSizeForYear(activity.finalsYear, activeCount, withEvents.settings)
          : 'AUTO';
      const created = createTournament(
        activity.finalsYear,
        activity.type,
        withEvents.nations,
        wcSize,
        undefined,
        withQuals,
        undefined,
        recentHosts,
        withEvents.settings.historicalDrift,
        withEvents.settings.qualificationFormatMode ?? 'ERA_AUTO',
        dMode,
        [],
        withEvents.tournaments,
        withEvents.settings.finalsFormatOverride ?? 'ERA_DEFAULT',
        Boolean(withEvents.settings.disableNationsLeague),
        Boolean(withEvents.settings.ignoreHistoricalBans),
        Boolean(withEvents.settings.ignoreWw2Pause), withEvents.settings.forcedEntries
      );
      if (!created) {
        showToast('Not enough active nations for this competition.');
        return withEvents;
      }
      const exp = ensureHostExpansionStadiums(
        getTournamentHostIds(created),
        created.type,
        created.year,
        created.teamCount,
        withEvents.nations,
        withEvents.customStadiums ?? []
      );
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
        withEvents.tournaments
      );
      if (!created) {
        showToast('Not enough eligible active nations for this custom tournament.');
        return withEvents;
      }
      const exp = ensureHostExpansionStadiums(
        getTournamentHostIds(created),
        created.type,
        created.year,
        created.teamCount,
        withEvents.nations,
        withEvents.customStadiums ?? []
      );
      showToast(`Launched ${created.name}`);
      return { ...withEvents, customStadiums: exp.allCustomStadiums, activeTournament: created };
    });
  };

  const handleSaveCustomTemplate = (template: CustomTournamentTemplate) => {
    setState((prev) => {
      const existing = prev.customTemplates ?? [];
      const next = existing.some((t) => t.id === template.id)
        ? existing.map((t) => (t.id === template.id ? template : t))
        : [...existing, template];
      saveGlobalCustomTemplates(next);
      return { ...prev, customTemplates: next };
    });
    showToast(`Saved template "${template.name}"`);
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setState((prev) => {
      const next = (prev.customTemplates ?? []).filter((t) => t.id !== templateId);
      saveGlobalCustomTemplates(next);
      return { ...prev, customTemplates: next };
    });
  };

  const handleToggleCustomTemplateEnabled = (templateId: string) => {
    setState((prev) => {
      const next = (prev.customTemplates ?? []).map((t) =>
        t.id === templateId ? { ...t, enabled: !t.enabled } : t
      );
      saveGlobalCustomTemplates(next);
      return { ...prev, customTemplates: next };
    });
  };

  const handleSimCurrentYearWindow = () => {
    let msg = '';
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      const res = simulateTournamentMatchesUpToYear(t, prev.currentYear, prev.nations, prev.settings);
      if (res.playedCount === 0) {
        msg = `No remaining ${prev.currentYear} fixtures — park to calendar & advance year when ready.`;
        return prev;
      }
      msg = `Simulated ${res.playedCount} match${res.playedCount > 1 ? 'es' : ''} in ${prev.currentYear} window`;
      return {
        ...prev,
        nations: res.updatedNations,
        activeTournament: res.updatedTournament,
      };
    });
    if (msg) showToast(msg);
  };

  // Fixed-score regeneration: regenerates goals, assists, xG, shots, MOTM, and reverts/applies Elo
  const handleOverrideMatch = (
    matchId: string,
    stage: Match['stage'],
    homeScore: number,
    awayScore: number,
    homePen?: number | null,
    awayPen?: number | null
  ) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);

      const overrideQualMatch = (m: Match): Match => {
        if (m.id !== matchId) return m;
        const res = regenerateMatchForFixedScore(
          tournamentFixture(t,m),
          homeScore,
          awayScore,
          null,
          null,
          nations,
          hostIds,
          t.year,
          prev.settings,
          false
        );
        if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.netEloHome);
        if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.netEloAway);
        return res.updatedMatch;
      };

      if (stage === 'QUAL' && t.qualificationZones) {
        const qualificationZones = t.qualificationZones.map((z) => ({
          ...z,
          completedRounds: z.completedRounds?.map((cr) => ({
            ...cr,
            groups: cr.groups.map((g) => ({
              ...g,
              matches: g.matches.map(overrideQualMatch),
            })),
          })),
          groups: z.groups.map((g) => ({
            ...g,
            matches: g.matches.map(overrideQualMatch),
          })),
        }));
        return { ...prev, nations, activeTournament: { ...t, qualificationZones } };
      }

      if (stage === 'PLAYOFF' && t.playoffMatches) {
        let po = t.playoffMatches.map((m) => {
          if (m.id !== matchId) return m;
          const res = regenerateMatchForFixedScore(
            tournamentFixture(t,m),
            homeScore,
            awayScore,
            homePen ?? null,
            awayPen ?? null,
            nations,
            hostIds,
            t.year,
            prev.settings,
            true
          );
          if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.netEloHome);
          if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.netEloAway);
          return res.updatedMatch;
        });
        po = propagateQualificationPlayoffs(po);
        const allDone = po.length > 0 && po.every((m) => m.played);
        return {
          ...prev,
          nations,
          activeTournament: {
            ...t,
            playoffMatches: po,
            playoffPhase: allDone ? 'DONE' : 'ACTIVE',
          },
        };
      }

      if (stage === 'GROUP') {
        const mapGroupMatch = (m: Match): Match => {
          if (m.id !== matchId) return m;
          const res = regenerateMatchForFixedScore(
            tournamentFixture(t,m),
            homeScore,
            awayScore,
            null,
            null,
            nations,
            hostIds,
            t.year,
            prev.settings,
            false
          );
          if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.netEloHome);
          if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.netEloAway);
          return res.updatedMatch;
        };
        const groups = t.groups.map((g) => ({ ...g, matches: g.matches.map(mapGroupMatch) }));
        const firstStageGroups = t.firstStageGroups?.map((g) => ({
          ...g,
          matches: g.matches.map(mapGroupMatch),
        }));
        let nextT: typeof t = { ...t, groups, firstStageGroups };
        if (nextT.status === 'FINISHED') {
          nextT = finalizeTournamentSummary(nextT, nations);
        }
        return { ...prev, nations, activeTournament: nextT };
      }

      let ko = t.knockoutMatches.map((m) => {
        if (m.id !== matchId) return m;
        const res = regenerateMatchForFixedScore(
          tournamentFixture(t,m),
          homeScore,
          awayScore,
          homePen ?? null,
          awayPen ?? null,
          nations,
          hostIds,
          t.year,
          prev.settings,
          true
        );
        if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.netEloHome);
        if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.netEloAway);
        return res.updatedMatch;
      });
      ko = propagateKnockoutWinners(ko);
      let nextT = { ...t, knockoutMatches: ko };
      if (ko.find((m) => m.stage === 'FINAL')?.played) {
        nextT = finalizeTournamentSummary(nextT, nations);
      }
      return { ...prev, nations, activeTournament: nextT };
    });
  };

  // Full match re-simulation: reverts old Elo delta, re-simulates score + all stats, updates brackets/awards
  const handleResimMatch = (matchId: string, stage: Match['stage']) => {
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t) return prev;
      const nations = cloneNations(prev.nations);
      const hostIds = getTournamentHostIds(t);

      const resimOne = (m: Match, isKo: boolean): Match => {
        if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo - (m.eloDeltaHome ?? 0));
        if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo - (m.eloDeltaAway ?? 0));
        const res = simulateMatch(tournamentFixture(t,m), nations, hostIds, t.year, prev.settings, isKo, t.type, undefined, t.strengthSnapshot);
        if (m.homeId && nations[m.homeId]) nations[m.homeId].elo = clampElo(nations[m.homeId].elo + res.eloDeltaHome);
        if (m.awayId && nations[m.awayId]) nations[m.awayId].elo = clampElo(nations[m.awayId].elo + res.eloDeltaAway);
        return res.updatedMatch;
      };

      if (stage === 'QUAL' && t.qualificationZones) {
        const qualificationZones = t.qualificationZones.map((z) => ({
          ...z,
          completedRounds: z.completedRounds?.map((cr) => ({
            ...cr,
            groups: cr.groups.map((g) => ({
              ...g,
              matches: g.matches.map((m) => (m.id === matchId ? resimOne(m, false) : m)),
            })),
          })),
          groups: z.groups.map((g) => ({
            ...g,
            matches: g.matches.map((m) => (m.id === matchId ? resimOne(m, false) : m)),
          })),
        }));
        return { ...prev, nations, activeTournament: { ...t, qualificationZones } };
      }

      if (stage === 'PLAYOFF' && t.playoffMatches) {
        let po = t.playoffMatches.map((m) => (m.id === matchId ? resimOne(m, true) : m));
        po = propagateQualificationPlayoffs(po);
        const allDone = po.length > 0 && po.every((m) => m.played);
        return {
          ...prev,
          nations,
          activeTournament: {
            ...t,
            playoffMatches: po,
            playoffPhase: allDone ? 'DONE' : 'ACTIVE',
          },
        };
      }

      if (stage === 'GROUP') {
        const groups = t.groups.map((g) => ({
          ...g,
          matches: g.matches.map((m) => (m.id === matchId ? resimOne(m, false) : m)),
        }));
        const firstStageGroups = t.firstStageGroups?.map((g) => ({
          ...g,
          matches: g.matches.map((m) => (m.id === matchId ? resimOne(m, false) : m)),
        }));
        let nextT: typeof t = { ...t, groups, firstStageGroups };
        if (nextT.status === 'FINISHED') {
          nextT = finalizeTournamentSummary(nextT, nations);
        }
        return { ...prev, nations, activeTournament: nextT };
      }

      let ko = t.knockoutMatches.map((m) => (m.id === matchId ? resimOne(m, true) : m));
      ko = propagateKnockoutWinners(ko);
      let nextT = { ...t, knockoutMatches: ko };
      if (ko.find((m) => m.stage === 'FINAL')?.played) {
        nextT = finalizeTournamentSummary(nextT, nations);
      }
      return { ...prev, nations, activeTournament: nextT };
    });
  };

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
      const newId = `custom_union_${Date.now()}`;
      const names = targetIds.map((id) => prev.nations[id]?.name).filter(Boolean).join(', ');
      const res = applyGeopoliticalEvent(
        {
          id: `merge_${Date.now()}`,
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
      const newId = `custom_${Date.now()}`;
      const res = applyGeopoliticalEvent(
        {
          id: `create_${Date.now()}`,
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
          id: `whatif_${Date.now()}`,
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
      return { ...prev, nations };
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
      return {
        ...prev,
        nations: res.updatedNations,
        activeTournament: { ...t, qualificationZones: nextZones },
      };
    });
    if (swappedMsg) showToast(swappedMsg);
  };

  const handleRedrawQualZone = (zoneIndex: number) => {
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
      return {
        ...prev,
        nations: res.updatedNations,
        activeTournament: { ...t, qualificationZones: nextZones },
      };
    });
    if (redrawMsg) showToast(redrawMsg);
  };

  const handleSwapFinalsTeams = (
    groupIdxA: number,
    nationIdA: string,
    groupIdxB: number,
    nationIdB: string
  ) => {
    let swappedMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.groups.length === 0) return prev;
      const res = swapFinalsGroupTeams(t, groupIdxA, nationIdA, groupIdxB, nationIdB, prev.nations);
      const nA = prev.nations[nationIdA]?.name ?? nationIdA;
      const nB = prev.nations[nationIdB]?.name ?? nationIdB;
      swappedMsg = `Swapped ${nA} and ${nB} in Finals Draw`;
      return {
        ...prev,
        nations: res.updatedNations,
        activeTournament: res.updatedTournament,
      };
    });
    if (swappedMsg) showToast(swappedMsg);
  };

  const handleRedrawFinalsGroups = () => {
    let redrawMsg: string | null = null;
    setState((prev) => {
      const t = prev.activeTournament;
      if (!t || t.groups.length === 0) return prev;
      const res = redrawFinalsGroups(t, prev.nations, prev.tournaments);
      redrawMsg = `Redrew ${t.year} Finals Groups`;
      return {
        ...prev,
        nations: res.updatedNations,
        activeTournament: res.updatedTournament,
      };
    });
    if (redrawMsg) showToast(redrawMsg);
  };

  const handleExportJson = () => {
    downloadText(
      `chronicle-pitch-${state.scenarioId}-${state.currentYear}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    showToast('Saved timeline JSON backup');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TimelineState;
        if (parsed && parsed.nations && parsed.currentYear) {
          const normalized = normalizeTimelineState(parsed);
          // Import restores the saved ratings for reproducible decision branches.
          setState(normalized);
          setHasSavedSession(true);
          setShowStartPage(false);
          showToast(`Imported timeline: ${normalized.scenarioName} (${normalized.currentYear})`);
        }
      } catch {
        showToast('Invalid JSON save file.');
      }
    };
    reader.readAsText(file);
  };

  const activeNationsCount = Object.values(state.nations).filter((n) => n.active).length;
  const archiveTournament = archiveTournamentId
    ? state.tournaments.find((t) => t.id === archiveTournamentId) ?? null
    : null;

  let continueAction: (() => void) | undefined;
  let continueLabel: string | undefined;
  if (state.activeTournament) {
    const t = state.activeTournament;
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
        continueLabel = 'Next Qual Round';
      } else if (allQualsDone && t.playoffPhase === 'PENDING') {
        continueAction = handleDrawQualPlayoffs;
        continueLabel = 'Draw Playoffs';
      } else if (t.playoffPhase === 'ACTIVE') {
        continueAction = handleSimAllPlayoffs;
        continueLabel = 'Sim Playoffs';
      } else {
        continueAction = allQualsDone ? handleAdvanceQualToFinals : handleSimAllQualifiers;
        continueLabel = allQualsDone ? 'Draw Finals' : 'Sim Quals';
      }
    } else if (t.status === 'GROUPS') {
      const allGrpDone = t.groups.every((g) => g.matches.every((m) => m.played));
      continueAction = allGrpDone ? handleStartKnockout : handleSimAllGroups;
      continueLabel = allGrpDone
        ? needsFinalsSecondGroupStage(t)
          ? t.finalsFormat === 'FINAL_GROUP_STAGE'
            ? 'Final Group'
            : 'Second Stage'
          : isSingleTableTournament(t)
            ? 'Crown Winner'
            : 'Knockouts'
        : 'Sim Groups';
    } else if (t.status === 'KNOCKOUT') {
      continueAction = handleSimKnockoutRound;
      continueLabel = 'Sim Round';
    } else if (t.status === 'FINISHED') {
      continueAction = handleFinishTournament;
      continueLabel = 'Continue';
    }
  } else {
    continueAction = () => handleAdvanceYear(1);
    continueLabel = 'Next Year (+1Y)';
  }

  if (showStartPage) {
    return (
      <>
        <StartPage
          existingState={state}
          hasSavedSession={hasSavedSession}
          onContinueExisting={() => {
            setState((prev) => {
              const nations = cloneNations(prev.nations);
              applyStartSaveEloSwing(nations, 6);
              return { ...prev, nations };
            });
            setShowStartPage(false);
          }}
          onLaunchScenario={handleSelectScenario}
          onLaunchCustomYear={handleStartCustomYear}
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
          onClose={() => setShowUpdateLog(false)}
        />
        {toast && (
          <div className="fixed bottom-4 right-4 z-50 rounded-md border border-accent/50 bg-surface px-4 py-2 text-xs font-semibold text-heading shadow-2xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-heading lg:flex-row">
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
        <TopBar
          state={state}
          activeScreen={activeScreen}
          onOpenStartPage={() => {
            setHasSavedSession(true);
            setShowStartPage(true);
          }}
          onOpenScenarios={() => setScenarioModalOpen(true)}
          onChangeYear={handleChangeYear}
          onJumpToNextEvent={handleJumpToNextEvent}
          onSimDecade={handleSimDecade}
          onContinueAction={continueAction}
          continueLabel={continueLabel}
          onExportMarkdown={handleExportMarkdown}
          onExportJson={handleExportJson}
        />

        <main className="flex-1 pb-12">
          {activeScreen === 'TOURNAMENT' && (
            <TournamentView
              state={state}
              onStartTournament={handleStartTournament}
              onInstantTournament={handleInstantTournament}
              onAdvanceYear={handleAdvanceYear}
              onSetFinalDraw={enabled=>setState(prev=>prev.activeTournament ? {...prev,activeTournament:{...prev.activeTournament,useRecordedFinals:enabled}} : prev)}
              onConfigureRound={(index,round,historical,start) => setState(prev=>{
                const cup=prev.activeTournament;
                if (!cup?.qualificationZones) return prev;
                const qualificationZones=cup.qualificationZones.map((z,i)=>{
                  if (i!==index) return z;
                  const configured={...z,historicalRound2:round===2?historical:z.historicalRound2,historicalDraws:{...z.historicalDraws,[round]:historical}};
                  return start ? startRecordedStage(configured,prev.nations,cup.year,round,cup.type) : configured;
                });
                return {...prev,activeTournament:{...cup,qualificationZones}};
              })}
              onSimQualMatchday={handleSimQualMatchday}
              onExportDecisionBranch={idx => {
                const fork = forkRussiaPlayoff(state, idx);
                if (!fork) return;
                const {branch, allow} = fork;
                downloadText(`2022-russia-${allow ? 'plays' : 'suspended'}.json`, JSON.stringify(branch), 'application/json');
                showToast('Alternate branch exported. Import it to play the same draw.');
              }}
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
              onSimAllGroups={handleSimAllGroups}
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

      <NationModal
        nation={selectedNationId ? state.nations[selectedNationId] ?? null : null}
        year={state.currentYear}
        allNations={state.nations}
        tournaments={state.tournaments}
        activeTournament={state.activeTournament}
        playerRatingOffsets={state.playerRatingOffsets}
        onClose={() => setSelectedNationId(null)}
      />

      <TournamentArchiveModal
        tournament={archiveTournament}
        nations={state.nations}
        onClose={() => setArchiveTournamentId(null)}
        onInspectNation={(id) => setSelectedNationId(id)}
      />

      <CustomTournamentModal
        open={showCustomModal}
        currentYear={state.currentYear}
        nations={state.nations}
        savedTemplates={state.customTemplates ?? []}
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
        onClose={() => setShowUpdateLog(false)}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-md border border-accent/50 bg-surface px-4 py-2 text-xs font-semibold text-heading shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
