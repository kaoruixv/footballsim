import {reviewNationalHistory} from './nationalIdentities';
import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import type {TimelineState,SimSettings} from '../types';
import {SCENARIO_PRESETS} from '../data/scenarios';
import {loadGlobalCustomTemplates} from '../components/CustomTournamentModal';
import {validateTimeline} from './validate';

export function normalizeTimelineState(raw: TimelineState): TimelineState {
  validateTimeline(raw);
  const {backupRevision,backupVersion,...clean}=raw as TimelineState & {backupRevision?:number;backupVersion?:number};
  if(backupVersion!=null && backupVersion!==6 && backupVersion!==7) throw new Error('Unsupported backup version.');
  const s = raw.settings ?? ({} as Partial<SimSettings>);
  const result:TimelineState={
    ...clean,
    startYear: raw.startYear ?? SCENARIO_PRESETS.find(p=>p.id===raw.scenarioId)?.startYear ?? (raw.scenarioId?.match(/^custom_(\d{4})$/) ? Number(raw.scenarioId.slice(7)) : undefined) ?? Math.max(1904, Math.min(MAX_TIMELINE_YEAR, Math.round(raw.currentYear || 1910))),
    currentYear: Math.max(1904, Math.min(MAX_TIMELINE_YEAR, Math.round(raw.currentYear || 1910))),
    lastDriftYear: raw.lastDriftYear ?? Math.max(1904, Math.min(MAX_TIMELINE_YEAR, Math.round(raw.currentYear || 1910))),
    events: raw.events ?? [],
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
      ...(s.matchModel?{matchModel:s.matchModel}:{}),
      eraDisparityScaling: s.eraDisparityScaling ?? true,
      qualificationFormatMode: s.qualificationFormatMode ?? 'ERA_AUTO',
      strictCompetitionCycles: s.strictCompetitionCycles ?? true,
      strengthDriftRate: typeof s.strengthDriftRate === 'number' ? s.strengthDriftRate : 60,
      eloMeanReversion: s.eloMeanReversion ?? true,
      worldCupSizeMode: s.worldCupSizeMode,
      customWcExpansion: s.customWcExpansion,
      disabledCompetitions: Array.isArray(s.disabledCompetitions) ? s.disabledCompetitions : [],
      autoSimDisabledToArchive: s.autoSimDisabledToArchive ?? true,
    },
  };
  if(!raw.customTemplates&&result.customTemplates?.length) validateTimeline(result);
  return reviewNationalHistory(result);
}
