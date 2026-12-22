import { lazy, Suspense } from 'react';
import { BranchComparison } from './BranchComparison';
import {entryDecisions,decisionKey} from '../data/participation';
import { MatchTravel } from './MatchTravel';
import { wartimeCancellation } from '../engine/wartime';
import React, { useEffect, useState } from 'react';
import {
  Play,
  FastForward,
  Trophy,
  Sliders,
  CheckCircle2,
  Edit3,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  X,
  Award,
  Search,
  Vote,
  Shield,
  Swords,
  ArrowLeftRight,
  Shuffle,
  UserPlus,
  Calendar,
  Pause,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  CompetitionType,
  Confederation,
  CustomTiebreakerMode,
  DrawMode,
  FinalsFormatOverride,
  HostVoteResult,
  Match,
  Nation,
  QualificationFormatMode,
  ScheduledCalendarActivity,
  SimSettings,
  TimelineState,
  TournamentGroup,
  TournamentSize,
  WorldCupSizeMode,
} from '../types';
import {
  GroupStandingsCard,
  type GroupRowOutcome,
  type LegendAnnotation,
} from './GroupStandingsCard';
import {
  COMPETITION_META,
  competitionSupportsQualifiersInYear,
  computeGroupStandings,
  afcThirdRoundEntrants,
  computeNormalizedPlaceRanking,
  extractZoneSlotOutcomes,
  computeHeadToHead,
  computeNationsLeagueStandings,
  computeTournamentLeaderboards,
  describeQualificationFormat,
  getAllTournamentMatches,
  getEligibleNations,
  getEraCompetitionRules,
  getEraMatchProfile,
  getHistoricalGoldCupGuests,
  getOlympicEligibilityRule,
  getTournamentHostIds,
  getEffectiveConfederation,
  isSingleTableTournament,
  isZoneQualifyingDone,
  needsFinalsSecondGroupStage,
  simulateFriendlyMatch,
  type QualSwapSlot,
} from '../engine/simulator';
import {
  getHistoricalTournamentSize,
  getNextCompetitionYear,
  getScheduledActivitiesForYear,
  isCompetitionEnabledInSettings,
  isCompetitionScheduledInYear,

  fieldSize,

  invitationLimit,
  resolveWorldCupSizeForYear,
} from '../engine/schedule';
import { getHistoricalHostIds } from '../data/historicalHosts';
import { getEraDisciplinaryRules } from '../engine/rules';
import {
  getHistoricalFinalsDraw,
  getHistoricalQualifyingDraw,
  supportsHistoricalMode,
} from '../data/historicalDraws';
import { runHostVote } from '../engine/hostVoting';
import { stageOptions } from '../engine/simulator';
import { rankCards } from '../engine/cardRankings';
import { CompetitionFormatNotice } from './CompetitionFormatNotice';
import { competitionMode, savedFormat } from '../engine/competitionFormats';
import { MatchPlayback } from './MatchPlayback';
import { MatchCard } from './MatchCard';
import { NationFlag } from './NationFlag';
import { KnockoutTiesTable } from './KnockoutTiesTable';

interface TournamentViewProps {
  state: TimelineState;
  onStartTournament: (
    type: CompetitionType,
    hostIdOrIds?: string | string[],
    size?: TournamentSize | 'AUTO',
    withQualifications?: boolean,
    hostVote?: HostVoteResult,
    drawMode?: DrawMode,
    guestIds?: string[]
  ) => void;
  onInstantTournament: (
    type: CompetitionType,
    hostIdOrIds?: string | string[],
    size?: TournamentSize | 'AUTO',
    withQualifications?: boolean,
    hostVote?: HostVoteResult,
    drawMode?: DrawMode,
    guestIds?: string[]
  ) => void;
  onAdvanceYear: (delta: number) => void;
  onSimQualMatchday: (zoneIndex: number,fixtureId?:string,day?:number) => void;
  onForkEligibility: (idx: number, suspend: boolean, team: string) => void;
  onExportDecisionBranch: (zoneIndex: number) => void;
  onSetPlayoffDecision: (zoneIndex:number, suspend:boolean, team?:string)=>void;
  onSetFinalDraw:(enabled:boolean)=>void;
  onConfigureRound:(index:number,round:number,historical:boolean,start:boolean)=>void;
  onAdvanceQualZoneRound: (zoneIndex: number) => void;
  onSimQualZone: (zoneIndex: number) => void;
  onSimAllQualifiers: () => void;
  onDrawQualPlayoffs: () => void;
  onSimPlayoffRound: (fixtureId?:string) => void;
  onSimAllPlayoffs: () => void;
  onAdvanceQualToFinals: () => void;
  onSimGroupStep: (fixtureId?:string,day?:number) => void;
  onSimAllGroups: () => void;
  onStartKnockout: () => void;
  onSimKnockoutRound: (fixtureId?:string) => void;
  onSimTournamentToEnd: () => void;
  onFinishTournament: () => void;
  onOverrideMatch: (
    matchId: string,
    stage: Match['stage'],
    homeScore: number,
    awayScore: number,
    homePen?: number | null,
    awayPen?: number | null
  ) => void;
  onResimMatch: (matchId: string, stage: Match['stage']) => void;
  onAbandonTournament: () => void;
  onSwapQualTeams: (zoneIndex: number, slotA: QualSwapSlot, slotB: QualSwapSlot) => void;
  onRedrawQualZone: (zoneIndex: number) => void;
  onSwapFinalsTeams: (
    groupIdxA: number,
    nationIdA: string,
    groupIdxB: number,
    nationIdB: string
  ) => void;
  onRedrawFinalsGroups: () => void;
  onUpdateSettings: (partial: Partial<SimSettings>) => void;
  onInspectNation: (nationId: string) => void;
  onInspectTournament: (tournamentId: string) => void;
  onRecordHostVote: (vote: HostVoteResult) => void;
  onParkTournament: () => void;
  onResumeOngoingTournament: (tournamentId: string) => void;
  onStartCalendarActivity: (activity: ScheduledCalendarActivity) => void;
  onSimCurrentYearWindow: () => void;
  onOpenCustomBuilder?: () => void;
  onOpenWorldMap?: (tournamentId?: string) => void;
}

interface CrossGroupRankingRow {
  nationId: string;
  groupLabel: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

const ReplayReport = lazy(() => import('./ReplayReport'));

function buildCrossGroupRankingRows(
  groups: TournamentGroup[],
  positionIndex: number,
  nations: Record<string, Nation>,
  year: number,
  competitionType: CompetitionType,
  confederation?: Confederation,
  normalizeUnequalGroups = true
): { rows: CrossGroupRankingRow[]; hasUnequalGroups: boolean; minGroupSize: number } {
  if (groups.length === 0) {
    return { rows: [], hasUnequalGroups: false, minGroupSize: 0 };
  }
  const sizes = groups.map((g) => g.nationIds.length);
  const minGroupSize = Math.min(...sizes);
  const maxGroupSize = Math.max(...sizes);
  const hasUnequalGroups = normalizeUnequalGroups && maxGroupSize > minGroupSize;
  const ptsPerWin = getEraCompetitionRules(competitionType, year, confederation).pointsPerWin;

  const rows: CrossGroupRankingRow[] = [];
  for (const g of groups) {
    const st = computeGroupStandings(g, nations, year, competitionType, confederation);
    const target = st[positionIndex];
    if (!target) continue;
    const groupLabel = g.name.replace(/^(Group|Pool)\s+/i, '').trim() || g.name;

    if (hasUnequalGroups && g.nationIds.length > minGroupSize) {
      const excludedIds = new Set(st.slice(minGroupSize).map((r) => r.nationId));
      let played = 0;
      let won = 0;
      let drawn = 0;
      let lost = 0;
      let gf = 0;
      let ga = 0;
      for (const m of g.matches) {
        if (!m.played || m.homeScore === null || m.awayScore === null) continue;
        if (m.homeId !== target.nationId && m.awayId !== target.nationId) continue;
        const oppId = m.homeId === target.nationId ? m.awayId : m.homeId;
        if (!oppId || excludedIds.has(oppId)) continue;
        const myG = m.homeId === target.nationId ? m.homeScore : m.awayScore;
        const oppG = m.homeId === target.nationId ? m.awayScore : m.homeScore;
        played++;
        gf += myG;
        ga += oppG;
        if (myG > oppG) won++;
        else if (myG === oppG) drawn++;
        else lost++;
      }
      rows.push({
        nationId: target.nationId,
        groupLabel,
        played,
        won,
        drawn,
        lost,
        gf,
        ga,
        gd: gf - ga,
        points: won * ptsPerWin + drawn,
      });
    } else {
      rows.push({
        nationId: target.nationId,
        groupLabel,
        played: target.played,
        won: target.won,
        drawn: target.drawn,
        lost: target.lost,
        gf: target.gf,
        ga: target.ga,
        gd: target.gd,
        points: target.points,
      });
    }
  }

  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.gd - a.gd ||
      b.gf - a.gf ||
      (nations[b.nationId]?.elo ?? 0) - (nations[a.nationId]?.elo ?? 0)
  );
  return { rows, hasUnequalGroups, minGroupSize };
}

interface CrossGroupRankingTableProps {
  title: string;
  subtitle?: string;
  rows: CrossGroupRankingRow[];
  directCutoff: number;
  playoffCutoff: number;
  directLabel: string;
  playoffLabel?: string;
  nations: Record<string, Nation>;
  year: number;
  onInspectNation: (nationId: string) => void;
}

const CrossGroupRankingTable: React.FC<CrossGroupRankingTableProps> = ({
  title,
  subtitle,
  rows,
  directCutoff,
  playoffCutoff,
  directLabel,
  playoffLabel = 'Advance to play-offs',
  nations,
  year,
  onInspectNation,
}) => {
  if (rows.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#2a3147] bg-[#141724] p-3.5 text-xs">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-white">{title}</span>
          {subtitle && <p className="mt-0.5 text-[10px] text-[#8c95b2]">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#9ca5c2]">
          {directCutoff > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {directLabel}
            </span>
          )}
          {playoffCutoff > directCutoff && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              {playoffLabel}
            </span>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr className="border-b border-[#23293d] text-[10px] uppercase tracking-wider text-[#707999]">
              <th className="px-2 py-1.5">Pos</th>
              <th className="px-2 py-1.5">Grp</th>
              <th className="px-2 py-1.5">Team</th>
              <th className="px-2 py-1.5 text-right">Pld</th>
              <th className="px-2 py-1.5 text-right">W</th>
              <th className="px-2 py-1.5 text-right">D</th>
              <th className="px-2 py-1.5 text-right">L</th>
              <th className="px-2 py-1.5 text-right">GF</th>
              <th className="px-2 py-1.5 text-right">GA</th>
              <th className="px-2 py-1.5 text-right">GD</th>
              <th className="px-2 py-1.5 text-right">Pts</th>
              <th className="px-2 py-1.5">Qualification</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const isDirect = idx < directCutoff;
              const isPo = !isDirect && idx < playoffCutoff;
              return (
                <tr
                  key={`${r.groupLabel}_${r.nationId}`}
                  className={`border-b border-[#1c2133] ${
                    isDirect
                      ? 'border-l-2 border-l-emerald-400 bg-emerald-500/12'
                      : isPo
                        ? 'border-l-2 border-l-sky-400 bg-sky-500/12'
                        : ''
                  }`}
                >
                  <td className="px-2 py-1.5 font-mono-num text-[#8c95b2]">{idx + 1}</td>
                  <td className="px-2 py-1.5 font-mono-num font-bold text-[#c5b8ff]">{r.groupLabel}</td>
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectNation(r.nationId)}
                      className="inline-flex items-center gap-1.5 font-semibold text-white hover:underline"
                    >
                      <NationFlag nation={nations[r.nationId]} year={year} size="xs" />
                      <span>{nations[r.nationId]?.name ?? r.nationId}</span>
                    </button>
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.played}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.won}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.drawn}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.lost}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.gf}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">{r.ga}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-[#c3cbe0]">
                    {r.gd > 0 ? `+${r.gd}` : r.gd}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono-num font-extrabold text-white">
                    {r.points}
                  </td>
                  <td className="px-2 py-1.5 text-[10px]">
                    {isDirect ? (
                      <span className="font-semibold text-emerald-300">{directLabel}</span>
                    ) : isPo ? (
                      <span className="font-semibold text-sky-300">{playoffLabel}</span>
                    ) : (
                      <span className="text-[#707999]">Eliminated</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface GroupFixturesPanelProps {
  title: string;
  groups: TournamentGroup[];
  selectedGroup: string;
  onSelectGroup: (name: string) => void;
  matchFilter: 'ALL' | 'UNPLAYED' | 'PLAYED';
  onChangeMatchFilter: (f: 'ALL' | 'UNPLAYED' | 'PLAYED') => void;
  onHide: () => void;
  nations: Record<string, Nation>;
  year: number;
  editingMatchId: string | null;
  onSelectMatch: (m: Match) => void;
}

const GroupFixturesPanel: React.FC<GroupFixturesPanelProps> = ({
  title,
  groups,
  selectedGroup,
  onSelectGroup,
  matchFilter,
  onChangeMatchFilter,
  onHide,
  nations,
  year,
  editingMatchId,
  onSelectMatch,
}) => {
  const activeSelection =
    selectedGroup !== 'ALL' && groups.some((g) => g.name === selectedGroup) ? selectedGroup : 'ALL';
  const targetGroups =
    activeSelection === 'ALL' ? groups : groups.filter((g) => g.name === activeSelection);

  const filterMatches = (matches: Match[]) =>
    matches.filter((m) =>
      matchFilter === 'UNPLAYED' ? !m.played : matchFilter === 'PLAYED' ? m.played : true
    );

  const totalCount = targetGroups.reduce((s, g) => s + g.matches.length, 0);
  const playedCount = targetGroups.reduce(
    (s, g) => s + g.matches.filter((m) => m.played).length,
    0
  );

  return (
    <div className="flex flex-col rounded-lg border border-[#2a3147] bg-[#141724] xl:sticky xl:top-4 xl:max-h-[82vh]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#23293d] px-3 py-2.5">
        <div>
          <div className="text-xs font-extrabold text-white">{title}</div>
          <div className="font-mono-num text-[10px] text-[#707999]">
            {playedCount}/{totalCount} Played
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex gap-1 text-[10px]">
            {(['ALL', 'UNPLAYED', 'PLAYED'] as const).map((flt) => (
              <button
                key={flt}
                type="button"
                onClick={() => onChangeMatchFilter(flt)}
                className={`rounded px-2 py-0.5 font-semibold ${
                  matchFilter === flt
                    ? 'bg-[#7c5cff] text-white'
                    : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
                }`}
              >
                {flt === 'ALL' ? 'All' : flt === 'UNPLAYED' ? 'Unplayed' : 'Played'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onHide}
            title="Hide fixtures panel"
            className="inline-flex items-center gap-1 rounded border border-[#2a3147] bg-[#181c2b] px-2 py-0.5 text-[10px] font-semibold text-[#8c95b2] hover:text-white"
          >
            <EyeOff className="h-3 w-3" />
            Hide
          </button>
        </div>
      </div>

      {groups.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b border-[#23293d] bg-[#111420] px-2.5 py-2 text-[10px]">
          <button
            type="button"
            onClick={() => onSelectGroup('ALL')}
            className={`rounded px-2 py-0.5 font-semibold ${
              activeSelection === 'ALL'
                ? 'bg-[#7c5cff] text-white'
                : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
            }`}
          >
            All ({groups.length})
          </button>
          {groups.map((g) => {
            const short = g.name.replace(/^(Group|Pool)\s+/i, '').trim() || g.name;
            return (
              <button
                key={g.name}
                type="button"
                onClick={() => onSelectGroup(g.name)}
                className={`rounded px-2 py-0.5 font-semibold ${
                  activeSelection === g.name
                    ? 'bg-[#7c5cff] text-white'
                    : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
                }`}
              >
                {short}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto p-2.5">
        {targetGroups.map((g) => {
          const ms = filterMatches(g.matches);
          return (
            <div key={g.name} className="space-y-1.5">
              {activeSelection === 'ALL' && groups.length > 1 && (
                <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-[#9b82ff]">
                  <span>{g.name}</span>
                  <span className="font-mono-num text-[#707999]">
                    {g.matches.filter((m) => m.played).length}/{g.matches.length}
                  </span>
                </div>
              )}
              {ms.length === 0 ? (
                <div className="rounded border border-[#23293d] bg-[#181c2b]/60 px-3 py-2 text-[10px] text-[#707999]">
                  No matches match this filter.
                </div>
              ) : (
                ms.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    nations={nations}
                    year={year}
                    selected={editingMatchId === m.id}
                    onClick={() => onSelectMatch(m)}
                  />
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TournamentView: React.FC<TournamentViewProps> = ({
  state,
  onStartTournament,
  onInstantTournament,
  onAdvanceYear,
  onSimQualMatchday,
  onForkEligibility,
  onExportDecisionBranch,
  onSetPlayoffDecision,
  onSetFinalDraw,
  onConfigureRound,
  onAdvanceQualZoneRound,
  onSimQualZone,
  onSimAllQualifiers,
  onDrawQualPlayoffs,
  onSimPlayoffRound,
  onSimAllPlayoffs,
  onAdvanceQualToFinals,
  onSimGroupStep,
  onSimAllGroups,
  onStartKnockout,
  onSimKnockoutRound,
  onSimTournamentToEnd,
  onFinishTournament,
  onOverrideMatch,
  onResimMatch,
  onAbandonTournament,
  onSwapQualTeams,
  onRedrawQualZone,
  onSwapFinalsTeams,
  onRedrawFinalsGroups,
  onUpdateSettings,
  onInspectNation,
  onInspectTournament,
  onRecordHostVote,
  onParkTournament,
  onResumeOngoingTournament,
  onStartCalendarActivity,
  onSimCurrentYearWindow,
  onOpenCustomBuilder,
  onOpenWorldMap,
}) => {
  const [selectedComp, setSelectedComp] = useState<CompetitionType>('WORLD_CUP');
  const [selectedHosts, setSelectedHosts] = useState<string[]>([]);
  const [coHostToAdd, setCoHostToAdd] = useState<string>('');
  const [selectedGuests, setSelectedGuests] = useState<string[]>([]);
  const [guestToAdd, setGuestToAdd] = useState<string>('');
  const [skipHistoricalYear, setSkipHistoricalYear] = useState<number>();
  const [drawMode, setDrawMode] = useState<DrawMode>('SEEDED_POTS');
  const [inlineVote, setInlineVote] = useState<HostVoteResult | null>(null);
  const [withQualifications, setWithQualifications] = useState<boolean>(true);
  const [subTab, setSubTab] = useState<'QUALS' | 'GROUPS' | 'BRACKET' | 'MATCHES' | 'STATS'>('QUALS');
  const [reportOpen,setReportOpen] = useState(false);
  const [selectedZoneIdx, setSelectedZoneIdx] = useState(0);
  const [inspectRoundIdx, setInspectRoundIdx] = useState<number | null>(null);
  const [showQualPots, setShowQualPots] = useState(false);
  const [showFinalsPots, setShowFinalsPots] = useState(false);
  const [inspectFirstStage, setInspectFirstStage] = useState(false);
  const [matchSearch, setMatchSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'QUAL' | 'GROUP' | 'KO'>('ALL');
  const [cardSort,setCardSort]=useState<'yellow'|'red'|'ban'>('yellow');
  const [statsIncludeQuals, setStatsIncludeQuals] = useState(true);

  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [showFriendlySim, setShowFriendlySim] = useState(false);
  const [friendlyHomeId, setFriendlyHomeId] = useState('');
  const [friendlyAwayId, setFriendlyAwayId] = useState('');
  const [friendlyResult, setFriendlyResult] = useState<Match | null>(null);
  const [editHome, setEditHome] = useState('1');
  const [editAway, setEditAway] = useState('0');
  const [editHomePen, setEditHomePen] = useState('');
  const [editAwayPen, setEditAwayPen] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [qualMatchFilter, setQualMatchFilter] = useState<'ALL' | 'UNPLAYED' | 'PLAYED'>('ALL');
  const [showGroupFixtures, setShowGroupFixtures] = useState(true);
  const [qualFixtureGroup, setQualFixtureGroup] = useState<string>('ALL');
  const [finalsFixtureGroup, setFinalsFixtureGroup] = useState<string>('ALL');
  const [qualSwapMode, setQualSwapMode] = useState(false);
  const [qualSwapSource, setQualSwapSource] = useState<QualSwapSlot | null>(null);
  const [confirmQualRedraw, setConfirmQualRedraw] = useState(false);
  const [finalsSwapMode, setFinalsSwapMode] = useState(false);
  const [finalsSwapSource, setFinalsSwapSource] = useState<{
    groupIdx: number;
    nationId: string;
  } | null>(null);
  const [confirmFinalsRedraw, setConfirmFinalsRedraw] = useState(false);
  const [activeLeagueTier, setActiveLeagueTier] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('A');
  const [doneArchiveQuery, setDoneArchiveQuery] = useState('');

  const t = state.activeTournament;
  const nations = state.nations;
  const supportsGuests =
    selectedComp === 'GOLD_CUP' ||
    selectedComp === 'COPA_AMERICA' ||
    selectedComp === 'BALTIC_CUP';
  const activeGuestIds = supportsGuests ? selectedGuests : [];
  const eligibleForComp = getEligibleNations(
    nations,
    selectedComp,
    state.currentYear,
    activeGuestIds, state.settings.ignoreHistoricalBans, state.settings.ignoreWw2Pause
  );
  const ww1Disabled = state.events.some(e => e.id === 'm_ww1_1914' && e.enabled === false);
  const strictCycles = state.settings.strictCompetitionCycles ?? true;
  const playedThisYear = new Set(
    state.tournaments.filter((tr) => tr.year === state.currentYear).map((tr) => tr.type)
  );

  const isCompPlayable = (comp: CompetitionType) => {
    if (comp === 'WORLD_CUP' && state.currentYear === 1918 && !ww1Disabled) return false;
    const minReq = comp === 'FINALISSIMA' ? 2 : 4;
    if (getEligibleNations(nations, comp, state.currentYear, [], state.settings.ignoreHistoricalBans, state.settings.ignoreWw2Pause).length < minReq) return false;
    if (wartimeCancellation(comp, state.currentYear, state.settings.ignoreWw2Pause)) return false;
    if (!strictCycles) return true;
    return (
      isCompetitionScheduledInYear(comp, state.currentYear, state.scenarioId, false, state.startYear, state.settings.ignoreWw2Pause, ww1Disabled) &&
      !playedThisYear.has(comp)
    );
  };

  useEffect(() => {
    if (t) return;
    if (isCompPlayable(selectedComp)) return;
    const order: CompetitionType[] = [
      'WORLD_CUP',
      'EUROS',
      'COPA_AMERICA',
      'AFCON',
      'ASIAN_CUP',
      'GOLD_CUP',
      'OFC_CUP',
      'OLYMPICS',
      'NATIONS_LEAGUE',
      'CONFED_CUP',
      'FINALISSIMA',
      'BRITISH_HOME',
      'BALTIC_CUP',
      'ARAB_CUP',
      'GULF_CUP',
      'EAFF_CUP',
      'AFF_CUP',
      'COSAFA_CUP',
      'CECAFA_CUP',
    ];
    const first = order.find((c) => isCompPlayable(c));
    if (first && first !== selectedComp) {
      setSelectedComp(first);
      setSelectedHosts([]);
      setCoHostToAdd('');
      setDrawMode('SEEDED_POTS');
      setInlineVote(null);
    }
  }, [state.currentYear, state.tournaments.length, state.settings.strictCompetitionCycles, state.scenarioId, Boolean(t)]);

  useEffect(() => {
    const hasCuratedQual =
      withQualifications &&
      competitionSupportsQualifiersInYear(selectedComp, state.currentYear) &&
      Boolean(getHistoricalQualifyingDraw(selectedComp, state.currentYear));
    const hasCuratedFinals = Boolean(getHistoricalFinalsDraw(selectedComp, state.currentYear));
    setDrawMode(hasCuratedQual || hasCuratedFinals ? 'HISTORICAL_DRAW' : 'SEEDED_POTS');
    setSelectedHosts([]);
    setCoHostToAdd('');
    setSelectedGuests(
      selectedComp === 'GOLD_CUP' ? getHistoricalGoldCupGuests(state.currentYear) : []
    );
    setGuestToAdd('');
    setInlineVote(null);
  }, [state.currentYear, selectedComp, state.scenarioId, withQualifications]);

  useEffect(() => {
    setSelectedZoneIdx(0);
    setInspectRoundIdx(null);
    setShowQualPots(false);
    setShowFinalsPots(false);
    setInspectFirstStage(false);
    setConfirmCancel(false);
    setQualMatchFilter('ALL');
    setEditingMatchId(null);
    setQualSwapMode(false);
    setQualSwapSource(null);
    setConfirmQualRedraw(false);
    setFinalsSwapMode(false);
    setFinalsSwapSource(null);
    setConfirmFinalsRedraw(false);
    setActiveLeagueTier('A');
    if (!t) return;
    if (t.status === 'QUALIFYING') setSubTab('QUALS');
    else if (t.status === 'GROUPS') setSubTab('GROUPS');
    else if (t.status === 'KNOCKOUT') setSubTab('BRACKET');
  }, [t?.id]);

  // Live lookup of currently inspected/edited match so Regen updates the modal immediately in-place
  const liveEditingMatch =
    t && editingMatchId
      ? getAllTournamentMatches(t, true).find((m) => m.id === editingMatchId) ?? null
      : null;

  const fixtureZone=t?.qualificationZones?.findIndex(z=>z.groups.some(g=>g.matches.some(m=>m.id===editingMatchId))) ?? -1;
  const fixtureGroup=t?.groups.some(g=>g.matches.some(m=>m.id===editingMatchId)) && t.status==='GROUPS';
  const runFixture=(remaining:boolean)=>{
    if (!liveEditingMatch) return;
    const id=remaining?undefined:liveEditingMatch.id;
    const day=liveEditingMatch.matchday ?? 1;
    if (fixtureZone>=0) onSimQualMatchday(fixtureZone,id,day);
    else if (fixtureGroup) onSimGroupStep(id,day);
    else if (liveEditingMatch.stage==='PLAYOFF') onSimPlayoffRound(id);
    else if (t?.status==='KNOCKOUT') onSimKnockoutRound(id);
  };
  const usesReplay = Boolean(t && getEraCompetitionRules(t.type, liveEditingMatch?.matchYear ?? t.year).knockoutDecider === 'REPLAY');

  // Keep score input fields synced whenever liveEditingMatch changes (e.g. after Regen Full Result)
  useEffect(() => {
    if (!liveEditingMatch) return;
    setEditHome(String(liveEditingMatch.homeScore ?? 1));
    setEditAway(String(liveEditingMatch.awayScore ?? 0));
    setEditHomePen(
      liveEditingMatch.homePen !== null && liveEditingMatch.homePen !== undefined
        ? String(liveEditingMatch.homePen)
        : ''
    );
    setEditAwayPen(
      liveEditingMatch.awayPen !== null && liveEditingMatch.awayPen !== undefined
        ? String(liveEditingMatch.awayPen)
        : ''
    );
  }, [
    liveEditingMatch?.id,
    liveEditingMatch?.homeScore,
    liveEditingMatch?.awayScore,
    liveEditingMatch?.homePen,
    liveEditingMatch?.awayPen,
  ]);

  const [watching,setWatching]=useState(false);
  const openMatchEditor = (match: Match) => {
    if (!match.homeId || !match.awayId) return;
    setWatching(false);
    setEditingMatchId(match.id);
    setEditHome(String(match.homeScore ?? 1));
    setEditAway(String(match.awayScore ?? 0));
    setEditHomePen(match.homePen !== null && match.homePen !== undefined ? String(match.homePen) : '');
    setEditAwayPen(match.awayPen !== null && match.awayPen !== undefined ? String(match.awayPen) : '');
  };

  const isKnockoutStage = (st: Match['stage']) =>
    st === 'PLAYOFF' ||
    st === 'R128' ||
    st === 'R64' ||
    st === 'R32' ||
    st === 'R16' ||
    st === 'QF' ||
    st === 'SF' ||
    st === 'THIRD' ||
    st === 'FINAL';

  const parseEditScores = (match: Match) => {
    const hs = Math.max(0, parseInt(editHome, 10) || 0);
    const as = Math.max(0, parseInt(editAway, 10) || 0);
    let hp: number | null = null;
    let ap: number | null = null;
    if (!usesReplay && isKnockoutStage(match.stage) && hs === as) {
      hp = parseInt(editHomePen, 10);
      ap = parseInt(editAwayPen, 10);
      if (isNaN(hp) || isNaN(ap) || hp === ap) {
        hp = 5;
        ap = 4;
      }
    }
    return { hs, as, hp, ap };
  };

  const handleRegenFixedScoreInPlace = () => {
    if (!liveEditingMatch) return;
    const { hs, as, hp, ap } = parseEditScores(liveEditingMatch);
    onOverrideMatch(liveEditingMatch.id, liveEditingMatch.stage, hs, as, hp, ap);
  };

  const handleSaveAndClose = () => {
    if (!liveEditingMatch) return;
    const { hs, as, hp, ap } = parseEditScores(liveEditingMatch);
    const scoreChanged =
      !liveEditingMatch.played ||
      liveEditingMatch.homeScore !== hs ||
      liveEditingMatch.awayScore !== as ||
      (liveEditingMatch.homePen ?? null) !== hp ||
      (liveEditingMatch.awayPen ?? null) !== ap;
    if (scoreChanged) {
      onOverrideMatch(liveEditingMatch.id, liveEditingMatch.stage, hs, as, hp, ap);
    }
    setEditingMatchId(null);
  };

  const handleRunInlineHostVote = () => {
    const recentHosts = state.tournaments.slice(-4).map((x) => x.hostId);
    const vote = runHostVote(
      state.currentYear,
      selectedComp,
      nations,
      recentHosts,
      state.settings.historicalDrift, undefined, undefined, state.settings.ignoreWw2Pause
    );
    if (vote) {
      setInlineVote(vote);
      setSelectedHosts(vote.winnerIds ?? [vote.winnerId]);
      onRecordHostVote(vote);
    }
  };

  const upcomingEvents = state.events
    .filter((e) => e.enabled && !e.triggered && e.year >= state.currentYear && e.year <= state.currentYear + 4)
    .sort((a, b) => a.year - b.year);

  // === LAUNCHPAD ===
  if (!t) {
    const compGroups: { title: string; items: CompetitionType[] }[] = [
      { title: 'Global Tournaments', items: ['WORLD_CUP', 'OLYMPICS', 'CONFED_CUP'] },
      {
        title: 'Continental Championships',
        items: ['EUROS', 'COPA_AMERICA', 'GOLD_CUP', 'AFCON', 'ASIAN_CUP', 'OFC_CUP'],
      },
      {
        title: 'Regional, League & Special Cups',
        items: [
          'NATIONS_LEAGUE',
          'FINALISSIMA',
          'BRITISH_HOME',
          'BALTIC_CUP',
          'ARAB_CUP',
          'GULF_CUP',
          'EAFF_CUP',
          'AFF_CUP',
          'COSAFA_CUP',
          'CECAFA_CUP',
        ],
      },
    ];

    const meta = COMPETITION_META[selectedComp];
    const histSize =
      selectedComp === 'WORLD_CUP'
        ? resolveWorldCupSizeForYear(state.currentYear, eligibleForComp.length, state.settings)
        : getHistoricalTournamentSize(
            selectedComp,
            state.currentYear,
            eligibleForComp.length
          );
    const useAutoSize = state.settings.useHistoricalSize !== false;
    const sizeChoices: TournamentSize[] =
      selectedComp === 'WORLD_CUP' ? [4, 8, 12, 16, 24, 32, 48, 64] : [4, 8, 12, 16, 24, 32];
    const manualSize: TournamentSize =
      selectedComp !== 'WORLD_CUP' && state.settings.worldCupSize > 32
        ? 32
        : state.settings.worldCupSize;
    const curatedQual = getHistoricalQualifyingDraw(selectedComp, state.currentYear);
    const curatedFinals = getHistoricalFinalsDraw(selectedComp, state.currentYear);
    const canHistoricalMode = supportsHistoricalMode(selectedComp, state.currentYear);
    const earlyCup = selectedComp === 'WORLD_CUP' && state.currentYear < 1930;
    const choose1930 = selectedComp === 'WORLD_CUP' && state.currentYear === 1930;
    const chooseEdition = selectedComp === 'WORLD_CUP' && state.currentYear >= 1934;
    const entryPicker = (comp: CompetitionType, year: number) => {
      const decisions = entryDecisions.filter(d=>d.competition===comp && d.year===year);
      const banned = Object.values(nations).filter(n=>n.active && (n.bannedUntilYear ?? 0)>year &&
        !decisions.some(d=>d.team===n.id) && (!COMPETITION_META[comp].confederation || getEffectiveConfederation(n,year)===COMPETITION_META[comp].confederation));
      const choices = [...decisions.map(d=>({key:decisionKey(d),team:d.team,label:d.phase==='FINALS_WITHDRAWAL'?'Reverse finals withdrawal':d.phase==='FIXTURE_AWARD'?'Play awarded fixtures':d.phase==='POST_TIE_WITHDRAWAL'?'Reverse post-tie withdrawal':d.phase==='WITHDRAWN'?'Reverse withdrawal':d.phase==='PLAYOFF_SUSPENSION'?'Allow playoff participation':d.phase==='QUALIFYING_SUSPENSION'?'Lift qualifying suspension':'Lift finals suspension'})),
        ...banned.map(n=>({key:[comp,year,n.id].join('/'),team:n.id,label:'Lift suspension for this edition'}))];
      return choices.map(({key,team,label})=>{
        const forced=state.settings.forcedEntries ?? [];
        return <label key={key} className="my-1 flex gap-2 text-xs"><input type="checkbox" checked={Boolean(state.settings.ignoreHistoricalBans)||forced.includes(key)}
          disabled={state.settings.ignoreHistoricalBans} onChange={e=>onUpdateSettings({forcedEntries:e.target.checked?[...forced,key]:forced.filter(k=>k!==key)})}/>
          {label} · {nations[team]?.name}</label>;
      });
    };
    const saveFormat = (type:CompetitionType,year:number,mode:DrawMode) => {
      const rules = state.settings.competitionFormats;
      onUpdateSettings({competitionFormats:{...rules,[type]:{...rules?.[type],[year]:mode}}});
      setSelectedHosts([]); setInlineVote(null);
    };
    const rulesPicker = (type:CompetitionType, year:number, fallback:DrawMode, autoOpen=false) =>
      type !== 'CUSTOM' && !(type === 'WORLD_CUP' && year === 1930) &&
      <CompetitionFormatNotice key={type+year} type={type} year={year} state={state} fallback={fallback}
        autoOpen={autoOpen} onChoose={mode=>saveFormat(type,year,mode)}/>;
    const activeDrawMode = competitionMode(state,selectedComp,state.currentYear,canHistoricalMode ? drawMode : 'SEEDED_POTS');
    const effectiveSize: number = fieldSize(activeDrawMode) ?? (activeDrawMode === 'TIMELINE' ? 16 : choose1930 ? (activeDrawMode === 'HISTORICAL_DRAW' ? 13 : 16) : earlyCup ? invitationLimit(state.currentYear) :
      activeDrawMode === 'HISTORICAL_DRAW' || useAutoSize
        ? histSize
        : Math.min(manualSize, Math.max(4, eligibleForComp.length)));
    const supportsQualsInYear = competitionSupportsQualifiersInYear(
      selectedComp,
      state.currentYear,
      activeDrawMode
    );
    const canRunQuals = supportsQualsInYear && eligibleForComp.length > effectiveSize;
    const canSkipQualifying = curatedQual && curatedFinals && activeDrawMode === 'HISTORICAL_DRAW';
    const useQualsNow = (chooseEdition || withQualifications) && canRunQuals && !(canSkipQualifying && skipHistoricalYear === state.currentYear);
    const activeCuratedSpec =
      activeDrawMode === 'HISTORICAL_DRAW'
        ? useQualsNow
          ? curatedQual
          : curatedFinals
        : null;
    const histHostIds = getHistoricalHostIds(selectedComp, state.currentYear, nations);
    const eraProfile = getEraMatchProfile(state.currentYear);
    const formatPreview = describeQualificationFormat(
      state.currentYear,
      selectedComp,
      eligibleForComp.length,
      effectiveSize,
      state.settings.qualificationFormatMode ?? 'ERA_AUTO'
    );
    const selectedPlayable = isCompPlayable(selectedComp);
    const anyPlayableThisYear = (Object.keys(COMPETITION_META) as CompetitionType[]).some((c) =>
      isCompPlayable(c)
    );

    return (
      <div className="space-y-3.5 p-3.5 lg:p-4">
        <div className="fm-panel flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b82ff]">
              International Calendar · {state.currentYear}
            </div>
            <div className="text-sm font-bold text-white">
              Select a competition and launch the tournament
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenCustomBuilder && (
              <button
                type="button"
                onClick={onOpenCustomBuilder}
                className="flex items-center gap-1.5 rounded border border-[#7c5cff]/50 bg-[#7c5cff]/15 px-3 py-1.5 text-xs font-bold text-[#d8ceff] hover:bg-[#7c5cff]/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Custom Cups (4–128T)
              </button>
            )}
            {[1, 2, 4].map((d) => (
              <button
                key={d}
                onClick={() => onAdvanceYear(d)}
                className="fm-card rounded px-3 py-1.5 font-mono-num text-xs font-semibold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white"
              >
                +{d}Y
              </button>
            ))}
          </div>
        </div>

        {upcomingEvents.length > 0 && (
          <div className="rounded-lg border border-amber-500/35 bg-gradient-to-b from-amber-500/[0.09] to-amber-500/[0.03] p-3 shadow-md">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Upcoming Historical Turning Points
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="fm-card rounded px-3 py-2 text-xs"
                >
                  <span className="font-mono-num font-bold text-amber-300">{ev.year}</span>{' '}
                  <span className="font-semibold text-white">— {ev.title}</span>
                  <p className="mt-0.5 text-[11px] text-[#8c95b2]">{ev.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3.5 xl:grid-cols-12">
          {/* LEFT COLUMN: Competitions + Active Multi-Year Windows */}
          <div className="space-y-3.5 xl:col-span-4">
            <div className="fm-panel space-y-3 rounded-lg p-3.5">
              {compGroups.map((grp) => (
                <div key={grp.title}>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                    {grp.title}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {grp.items.map((comp) => {
                      const m = COMPETITION_META[comp];
                      const count = getEligibleNations(nations, comp, state.currentYear, [], state.settings.ignoreHistoricalBans, state.settings.ignoreWw2Pause).length;
                      const minReq = comp === 'FINALISSIMA' ? 2 : 4;
                      const hasEnoughTeams = count >= minReq;
                      const compEnabled = isCompetitionEnabledInSettings(comp, state.settings);
                      const inCycle =
                        !strictCycles ||
                        isCompetitionScheduledInYear(
                          comp,
                          state.currentYear,
                          state.scenarioId,
                          Boolean(state.settings.disableNationsLeague),
                          state.startYear, state.settings.ignoreWw2Pause, ww1Disabled
                        );
                      const alreadyPlayed = strictCycles && playedThisYear.has(comp);
                      const disabled = wartimeCancellation(comp, state.currentYear, state.settings.ignoreWw2Pause) || !hasEnoughTeams || !inCycle || alreadyPlayed || !compEnabled;
                      const active = selectedComp === comp;
                      const nextYear =
                        !inCycle && strictCycles
                          ? getNextCompetitionYear(comp, state.currentYear, state.scenarioId, state.startYear, state.settings.ignoreWw2Pause, ww1Disabled)
                          : null;
                      return (
                        <button
                          key={comp}
                          disabled={disabled}
                          onClick={() => {
                            setSelectedComp(comp);
                            setSelectedHosts([]);
                            setCoHostToAdd('');
                            setDrawMode('SEEDED_POTS');
                            setInlineVote(null);
                          }}
                          className={`flex items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-left transition ${
                            active
                              ? 'border-[#957aff] bg-gradient-to-b from-[#7c5cff]/35 to-[#7c5cff]/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_12px_rgba(124,92,255,0.25)]'
                              : disabled
                                ? 'cursor-not-allowed border-[#23293d]/70 bg-[#121521]/50 text-[#4e5672]'
                                : 'fm-card text-[#c3cbe0] hover:border-[#49557a] hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <Trophy
                              className={`h-3 w-3 shrink-0 ${
                                active ? 'text-[#c5b8ff]' : 'text-[#707999]'
                              }`}
                            />
                            <span className="truncate text-[11px] font-semibold">{m.shortLabel}</span>
                          </span>
                          {!compEnabled ? (
                            <span className="shrink-0 rounded bg-[#23293d] px-1 py-0.5 font-mono-num text-[9px] text-[#707999]">
                              Off
                            </span>
                          ) : alreadyPlayed ? (
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1 py-0.5 font-mono-num text-[9px] font-bold text-emerald-300">
                              Done
                            </span>
                          ) : !inCycle && strictCycles ? (
                            <span className="shrink-0 font-mono-num text-[9px] text-[#707999]">
                              {nextYear ? `${nextYear}` : 'End'}
                            </span>
                          ) : (
                            <span className="shrink-0 font-mono-num text-[10px] text-[#707999]">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {(() => {
              const ongoingList = state.ongoingTournaments ?? [];
              const calendarActivities = getScheduledActivitiesForYear(
                state.currentYear,
                state.scenarioId,
                Boolean(state.settings.disableNationsLeague),
                {
                  startYear: state.startYear,
                  disabledCompetitions: state.settings.disabledCompetitions,
                  disableWw2: state.settings.ignoreWw2Pause,
                  disableWw1: ww1Disabled,
                  customTemplates: state.customTemplates,
                }
              ).filter((act) => {
                const alreadyOngoing = ongoingList.some(
                  (ot) =>
                    ot.type === act.type &&
                    ot.year === act.finalsYear &&
                    (!act.customTemplateId || ot.customTemplateId === act.customTemplateId)
                );
                const alreadyFinished = state.tournaments.some(
                  (ft) =>
                    ft.type === act.type &&
                    ft.year === act.finalsYear &&
                    (!act.customTemplateId || ft.customTemplateId === act.customTemplateId)
                );
                return !alreadyOngoing && !alreadyFinished;
              });
              const futureMultiYearActivities = calendarActivities.filter(
                (act) => act.phase === 'QUALIFYING' || act.phase === 'LEAGUE_PHASE'
              );

              if (ongoingList.length === 0 && futureMultiYearActivities.length === 0) {
                return null;
              }

              return (
                <div className="fm-panel space-y-2.5 rounded-lg border-[#7c5cff]/40 p-3.5">
                  <div className="flex items-center gap-2 border-b border-[#2a3147] pb-2">
                    <Calendar className="h-3.5 w-3.5 text-[#9b82ff]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9b82ff]">
                      Active in {state.currentYear} · Windows &amp; Campaigns
                    </span>
                  </div>

                  {ongoingList.map((ot) => {
                    const otAll = getAllTournamentMatches(ot, true);
                    const otPlayed = otAll.filter((m) => m.played).length;
                    const yearMatchesLeft = otAll.filter(
                      (m) => !m.played && (m.matchYear ?? ot.year) <= state.currentYear
                    ).length;
                    return (
                      <div key={ot.id} className="fm-card rounded-md border-emerald-500/35 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{ot.name}</span>
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-300">
                            Finals {ot.year}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[#8c95b2]">
                          <span>{ot.status}</span>
                          <span className="font-mono-num">{otPlayed}/{otAll.length} played</span>
                          {yearMatchesLeft > 0 && (
                            <span className="text-amber-300">{yearMatchesLeft} due ≤{state.currentYear}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onResumeOngoingTournament(ot.id)}
                          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          Resume Campaign
                        </button>
                      </div>
                    );
                  })}

                  {futureMultiYearActivities.map((act) => (
                    <div
                      key={`${act.type}_${act.customTemplateId ?? 'std'}_${act.finalsYear}_${act.phase}`}
                      className="fm-card rounded-md p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {act.finalsYear} {act.customName ?? COMPETITION_META[act.type].shortLabel}
                        </span>
                        <span className="rounded bg-[#7c5cff]/20 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#c5b8ff]">
                          {act.phase === 'LEAGUE_PHASE' ? 'UNL' : 'QUALS'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-[#8c95b2]">
                        {act.windowLabel} · {act.spanLabel}
                      </p>
                      {entryPicker(act.type,act.finalsYear)}
                      {rulesPicker(act.type,act.finalsYear,getHistoricalQualifyingDraw(act.type,act.finalsYear)?'HISTORICAL_DRAW':'SEEDED_POTS',true)}
                      <button
                        type="button"
                        onClick={() => onStartCalendarActivity(act)}
                        className="fm-btn-primary mt-2 flex w-full items-center justify-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Start {act.phase === 'LEAGUE_PHASE' ? 'League Phase' : 'Qualifiers'}
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}

            {state.tournaments.length > 0 && (() => {
              const q = doneArchiveQuery.trim().toLowerCase();
              const doneList = [...state.tournaments]
                .reverse()
                .filter((ft) => {
                  if (!q) return true;
                  const champName = ft.championId ? nations[ft.championId]?.name.toLowerCase() ?? '' : '';
                  return (
                    String(ft.year).includes(q) ||
                    ft.name.toLowerCase().includes(q) ||
                    champName.includes(q)
                  );
                });
              return (
                <div className="fm-panel space-y-2.5 rounded-lg p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#2a3147] pb-2">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Done Tournaments ({state.tournaments.length})
                      </span>
                    </div>
                    <span className="text-[10px] text-[#707999]">Fixtures &amp; Results</span>
                  </div>

                  {state.tournaments.length > 4 && (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
                      <input
                        type="text"
                        value={doneArchiveQuery}
                        onChange={(e) => setDoneArchiveQuery(e.target.value)}
                        placeholder="Filter year, tournament, champion..."
                        className="w-full rounded border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-2.5 text-[11px] text-white placeholder-[#707999] focus:border-[#7c5cff] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                    {doneList.map((ft) => {
                      const champ = ft.championId ? nations[ft.championId] : null;
                      const matchCount = getAllTournamentMatches(ft, true).length;
                      return (
                        <div key={ft.id} className="fm-card rounded-md p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">{ft.name}</span>
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-300">
                              DONE · {ft.year}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8c95b2]">
                            {champ ? (
                              <span className="inline-flex items-center gap-1 text-amber-200">
                                <NationFlag nation={champ} year={ft.year} size="xs" />
                                <span className="font-semibold">{champ.name}</span>
                              </span>
                            ) : (
                              <span>Completed</span>
                            )}
                            <span className="font-mono-num">{matchCount} matches</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectTournament(ft.id)}
                            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-[#2a3147] bg-[#181c2b] px-2.5 py-1 text-[11px] font-semibold text-[#c5b8ff] transition hover:border-[#7c5cff] hover:text-white"
                          >
                            <Eye className="h-3 w-3" />
                            View Fixtures &amp; Results
                          </button>
                        </div>
                      );
                    })}
                    {doneList.length === 0 && (
                      <p className="py-2 text-center text-[11px] text-[#707999]">
                        No completed tournaments match &ldquo;{doneArchiveQuery}&rdquo;.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* CENTER COLUMN: Host, Format, Draw Mode, Launch & Friendlies */}
          <div className="fm-panel space-y-3.5 rounded-lg p-4 xl:col-span-5">
            <div className="fm-header-bar -mx-4 -mt-4 mb-1 flex items-center justify-between rounded-t-lg px-4 py-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b82ff]">
                  Competition Setup
                </div>
                <div className="text-sm font-bold text-white">
                  {state.currentYear} {meta.label}
                </div>
              </div>
              <span className="rounded bg-[#0f1119] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#c3cbe0]">
                {eligibleForComp.length} Eligible
              </span>
            </div>

            {!earlyCup && !choose1930 && !chooseEdition && <div className="fm-card rounded-md p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Vote className="h-4 w-4 text-[#9b82ff]" />
                  <span className="text-xs font-bold text-white">Host Selection</span>
                  {histHostIds.length > 0 && (
                    <span className="inline-flex flex-wrap items-center gap-1.5 rounded bg-[#20263a] px-2 py-0.5 text-[10px] text-amber-300">
                      <span>Real {state.currentYear}:</span>
                      {histHostIds.map((hid, idx) => (
                        <span key={hid} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-amber-400/70">/</span>}
                          <NationFlag nation={nations[hid]} year={state.currentYear} size="xs" />
                          <span>{nations[hid]?.name}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={eligibleForComp.length < 2}
                  onClick={handleRunInlineHostVote}
                  className="flex items-center gap-1.5 rounded bg-[#7c5cff] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#8d70ff] disabled:opacity-40"
                >
                  <Vote className="h-3 w-3" />
                  Hold Congress Host Vote
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <select
                    value={selectedHosts[0] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedHosts(val ? [val] : []);
                      setCoHostToAdd('');
                    }}
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-2 text-xs text-white focus:border-[#7c5cff] focus:outline-none"
                  >
                    <option value="">
                      Auto-Vote at Kickoff (Drift {state.settings.historicalDrift}%)
                    </option>
                    {eligibleForComp.map((n) => (
                      <option key={n.id} value={n.id}>
                        [{n.code}] {n.name} (Elo {n.elo})
                      </option>
                    ))}
                  </select>

                  {selectedHosts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedHosts.map((hid) => (
                        <span
                          key={hid}
                          className="inline-flex items-center gap-1 rounded border border-[#7c5cff]/40 bg-[#7c5cff]/15 px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          <NationFlag nation={nations[hid]} year={state.currentYear} size="xs" />
                          <span>{nations[hid]?.code}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedHosts((prev) => prev.filter((id) => id !== hid))
                            }
                            className="ml-0.5 text-[#c3cbe0] hover:text-white"
                            aria-label={`Remove host ${nations[hid]?.name ?? hid}`}
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}
                      {selectedHosts.length < 4 && (
                        <select
                          aria-label="Add Co-Host"
                          value={coHostToAdd}
                          onChange={(e) => {
                            const id = e.target.value;
                            if (id && !selectedHosts.includes(id)) {
                              setSelectedHosts((prev) => [...prev, id].slice(0, 4));
                            }
                            setCoHostToAdd('');
                          }}
                          className="rounded border border-[#2a3147] bg-[#0f1119] px-2 py-0.5 text-[10px] text-[#c3cbe0] focus:border-[#7c5cff] focus:outline-none"
                        >
                          <option value="">+ Add Co-Host</option>
                          {eligibleForComp
                            .filter((n) => !selectedHosts.includes(n.id))
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                [{n.code}] {n.name}
                              </option>
                            ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ useHistoricalSize: true })}
                      className={`rounded-md border px-2 py-1.5 font-mono-num text-[11px] font-bold transition ${
                        useAutoSize
                          ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                          : 'border-[#2a3147] bg-[#0f1119] text-[#8c95b2] hover:text-white'
                      }`}
                    >
                      Era Auto ({histSize}T)
                    </button>
                    {sizeChoices.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        disabled={eligibleForComp.length < sz}
                        onClick={() =>
                          onUpdateSettings({ useHistoricalSize: false, worldCupSize: sz })
                        }
                        className={`rounded-md border px-2 py-1.5 font-mono-num text-[11px] font-bold transition ${
                          !useAutoSize && manualSize === sz
                            ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                            : eligibleForComp.length < sz
                              ? 'cursor-not-allowed border-[#23293d] bg-[#0f1119]/50 text-[#4e5672]'
                              : 'border-[#2a3147] bg-[#0f1119] text-[#8c95b2] hover:text-white'
                        }`}
                      >
                        {sz}T
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {inlineVote && inlineVote.competition === selectedComp && (
                <div className="mt-3 rounded border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs">
                  <div className="font-semibold text-emerald-300">{inlineVote.summary}</div>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-[#c3cbe0]">
                    {inlineVote.rounds[inlineVote.rounds.length - 1]?.votes.map((v) => {
                      const ids = v.nationIds ?? [v.nationId];
                      return (
                        <span
                          key={v.bidId ?? v.nationId}
                          className="inline-flex items-center gap-1.5 rounded bg-[#0f1119] px-2 py-0.5 font-mono-num"
                        >
                          {ids.map((hid) => (
                            <NationFlag
                              key={hid}
                              nation={nations[hid]}
                              year={state.currentYear}
                              size="xs"
                            />
                          ))}
                          <span>
                            {ids.map((id) => nations[id]?.code).filter(Boolean).join('/')}: {v.votes}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>}

            {entryPicker(selectedComp,state.currentYear)}
            {rulesPicker(selectedComp,state.currentYear,drawMode,selectedPlayable)}
            {canSkipQualifying && <label className="block text-sm">
              <input type="checkbox" checked={skipHistoricalYear === state.currentYear}
                onChange={e => setSkipHistoricalYear(e.target.checked ? state.currentYear : undefined)} />
              {' '}Skip qualifying and use the historical finals draw
            </label>}
            {choose1930 && <label className="block text-sm">1930 World Cup format
              <select className="ml-3 rounded bg-[#20263a] p-2" value={activeDrawMode} onChange={e=>{onUpdateSettings({worldCup1930Mode: e.target.value === 'INVITATIONS' ? 'INVITATIONS' : 'HISTORICAL_DRAW'}); setSelectedHosts([]); setInlineVote(null);}}>
                <option value="HISTORICAL_DRAW">Historical Uruguay · 13 invited · winners to semifinals</option>
                <option value="INVITATIONS">Alternate · 16 invitations · open draw · quarterfinals</option>
              </select></label>}
            {earlyCup && <p className="fm-panel p-3">{nations[histHostIds[0]]?.name} {state.currentYear} · {effectiveSize} invitations · open draw. The host qualifies automatically. The highest-ranked guests fill the remaining places after travel and willingness to travel are considered.</p>}
            {canHistoricalMode && !earlyCup && !choose1930 && !chooseEdition && (
              <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/[0.06] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-amber-200">
                        Tournament Draw Mode ({state.currentYear})
                      </span>
                      {(curatedQual || curatedFinals) && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {curatedQual && curatedFinals
                            ? 'Curated Qualifiers & Finals Draw'
                            : curatedQual
                              ? 'Curated Qualifiers Draw'
                              : 'Curated Finals Draw'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      {activeDrawMode === 'HISTORICAL_DRAW'
                        ? activeCuratedSpec
                          ? activeCuratedSpec.description
                          : `Historical ${state.currentYear} setup: real host(s), ${histSize}T era Finals size, and authentic ${state.currentYear} multi-stage qualifying pathways (unplayed).`
                        : activeDrawMode === 'HISTORICAL_POTS'
                          ? 'Use real historical teams & seeding pots, then draw fresh randomized groups.'
                          : 'Draw fresh seeded pots randomly weighted by nation Elo and historical era draw rules.'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex shrink-0 rounded-md border border-[#2a3147] bg-[#0f1119] p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {setDrawMode('SEEDED_POTS'); if (savedFormat(state,selectedComp,state.currentYear)) saveFormat(selectedComp,state.currentYear,'SEEDED_POTS');}}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'SEEDED_POTS'
                            ? 'bg-[#7c5cff] text-white'
                            : 'text-[#8c95b2] hover:text-white'
                        }`}
                      >
                        Random Pots
                      </button>
                      <button
                        type="button"
                        onClick={() => {setDrawMode('HISTORICAL_POTS'); if (savedFormat(state,selectedComp,state.currentYear)) saveFormat(selectedComp,state.currentYear,'HISTORICAL_POTS');}}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'HISTORICAL_POTS'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-[#8c95b2] hover:text-white'
                        }`}
                      >
                        Historical Pots
                      </button>
                      <button
                        type="button"
                        onClick={() => {setDrawMode('HISTORICAL_DRAW'); if (savedFormat(state,selectedComp,state.currentYear)) saveFormat(selectedComp,state.currentYear,'HISTORICAL_DRAW');}}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'HISTORICAL_DRAW'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-[#8c95b2] hover:text-white'
                        }`}
                      >
                        Historical Draw
                      </button>
                    </div>
                    {activeDrawMode === 'HISTORICAL_DRAW' && withQualifications && canRunQuals && (
                      <button
                        type="button"
                        onClick={() => setWithQualifications(false)}
                        className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                        title="Skip qualifying and jump straight to the Finals with historical qualified teams & groups"
                      >
                        Skip Quals → Historical Finals
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Finals Format Variant & UEFA Nations League What-If Toggle */}
            {!earlyCup && !choose1930 && !chooseEdition && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2a3147] bg-[#141724] px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[#c3cbe0]">Finals Format:</span>
                <select
                  aria-label="Finals Format Variant"
                  value={state.settings.finalsFormatOverride ?? 'ERA_DEFAULT'}
                  onChange={(e) =>
                    onUpdateSettings({
                      finalsFormatOverride: e.target.value as FinalsFormatOverride,
                    })
                  }
                  className="rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[11px] font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                >
                  <option value="ERA_DEFAULT">Historical Era Default</option>
                  <option value="SWISS_LEAGUE">UCL / UECL Swiss League (Single Table)</option>
                  <option value="STRAIGHT_KNOCKOUT">Straight Knockout Cup</option>
                  <option value="SECOND_GROUP_STAGE">Double Group Stage (1982 Style)</option>
                </select>
              </div>
              {state.currentYear >= 2018 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      disableNationsLeague: !state.settings.disableNationsLeague,
                    })
                  }
                  className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                    state.settings.disableNationsLeague
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  }`}
                  title="Toggle whether UEFA Nations League exists and awards Euro/WC playoff spots"
                >
                  {state.settings.disableNationsLeague
                    ? 'UEFA Nations League: OFF (What-If)'
                    : 'UEFA Nations League: ON'}
                </button>
              )}
            </div>}

            {meta.supportsQualifiers && !choose1930 && !chooseEdition && !earlyCup && (
              <div className="space-y-2.5 rounded-md border border-[#2a3147] bg-[#141724] px-3.5 py-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Start From Full Qualification Campaign
                    </div>
                    <div className="text-[11px] text-[#8c95b2]">
                      {canRunQuals
                            ? `${eligibleForComp.length} eligible nations compete in regional qualifying for ${effectiveSize} Finals spots.`
                            : 'Eligible pool fits directly into Finals format.'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={useQualsNow}
                    disabled={!canRunQuals}
                    onChange={(e) => setWithQualifications(e.target.checked)}
                    className="h-4 w-4 accent-[#7c5cff]"
                  />
                </label>

                {canRunQuals && useQualsNow && (activeDrawMode === 'SEEDED_POTS' || !curatedQual) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#23293d] pt-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-emerald-300">
                        {formatPreview.formatName}
                      </div>
                      <div className="text-[10px] text-[#8c95b2]">{formatPreview.formatDesc}</div>
                    </div>
                    <select
                      aria-label="Qualification Format Override"
                      value={state.settings.qualificationFormatMode ?? 'ERA_AUTO'}
                      onChange={(e) =>
                        onUpdateSettings({
                          qualificationFormatMode: e.target.value as QualificationFormatMode,
                        })
                      }
                      className="rounded border border-[#2a3147] bg-[#0f1119] px-2.5 py-1 text-[11px] font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                    >
                      <option value="ERA_AUTO">Historical Era Auto ({state.currentYear})</option>
                      <option value="KNOCKOUT_TIES">Two-Legged Knockout Ties</option>
                      <option value="MINI_GROUPS">Early Mini-Groups (3T)</option>
                      <option value="CLASSIC_DOUBLE_RR">Classic Home &amp; Away (4T)</option>
                      <option value="MODERN_PLAYOFFS">Modern Groups + Playoff Path</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {selectedComp === 'OLYMPICS' && (() => {
              const olympicRule = getOlympicEligibilityRule(state.currentYear);
              return (
                <div className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-cyan-200">
                      Olympic Eligibility ({state.currentYear}): {olympicRule.label}
                    </span>
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-100">
                      {olympicRule.shortTag} · Senior Elo ×{olympicRule.eloImpactMult.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-cyan-100/80">
                    {olympicRule.description}
                  </p>
                </div>
              );
            })()}

            {supportsGuests && (() => {
              const basePoolIds = new Set(
                getEligibleNations(nations, selectedComp, state.currentYear).map((n) => n.id)
              );
              const candidateGuests = Object.values(nations)
                .filter(
                  (n) =>
                    n.active &&
                    !basePoolIds.has(n.id) &&
                    !selectedGuests.includes(n.id) &&
                    n.fifaJoinYear <= state.currentYear &&
                    (n.foundedYear ?? 0) <= state.currentYear &&
                    (!n.dissolvedYear || state.currentYear <= n.dissolvedYear)
                )
                .sort((a, b) => a.name.localeCompare(b.name));
              const classicPresets: Record<string, { label: string; ids: string[] }> = {
                GOLD_CUP: {
                  label: 'Invite Classic Gold Cup Guests',
                  ids: ['brazil', 'colombia', 'south_korea', 'qatar', 'saudi_arabia'],
                },
                COPA_AMERICA: {
                  label: 'Invite Classic CONCACAF Guests',
                  ids: ['mexico', 'usa', 'costa_rica', 'jamaica'],
                },
                BALTIC_CUP: {
                  label: 'Invite Nordic Guest (Finland)',
                  ids: ['finland'],
                },
              };
              const preset = classicPresets[selectedComp];
              return (
                <div className="space-y-2 rounded-md border border-[#2a3147] bg-[#101320] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-[#c5b8ff]">
                      <UserPlus className="h-3.5 w-3.5" />
                      Guest Invitees ({selectedGuests.length})
                    </span>
                    {preset && (
                      <button
                        type="button"
                        onClick={() => {
                          const available = preset.ids.filter((id) => {
                            const gn = nations[id];
                            return Boolean(
                              gn &&
                                gn.active &&
                                gn.fifaJoinYear <= state.currentYear &&
                                (gn.foundedYear ?? 0) <= state.currentYear &&
                                (!gn.dissolvedYear || state.currentYear <= gn.dissolvedYear)
                            );
                          });
                          setSelectedGuests((prev) =>
                            Array.from(new Set([...prev, ...available]))
                          );
                        }}
                        className="rounded border border-[#3a4364] bg-[#1d2236] px-2 py-0.5 text-[10px] font-semibold text-[#c5b8ff] hover:bg-[#272e47]"
                      >
                        {preset.label}
                      </button>
                    )}
                  </div>
                  {selectedGuests.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedGuests.map((gid) => (
                        <span
                          key={gid}
                          className="inline-flex items-center gap-1.5 rounded border border-[#2a3147] bg-[#181c2b] px-2 py-0.5 text-[11px] text-white"
                        >
                          <NationFlag nation={nations[gid]} year={state.currentYear} size="xs" />
                          <span>{nations[gid]?.name ?? gid}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedGuests((prev) => prev.filter((id) => id !== gid))
                            }
                            aria-label={`Remove guest ${nations[gid]?.name ?? gid}`}
                            className="text-[#8c95b2] hover:text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#707999]">
                      No external guest nations invited for {state.currentYear}.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Invite guest nation"
                      value={guestToAdd}
                      onChange={(e) => setGuestToAdd(e.target.value)}
                      className="min-w-[180px] flex-1 rounded border border-[#2a3147] bg-[#0f1119] px-2.5 py-1 text-[11px] font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                    >
                      <option value="">Select non-confederation guest...</option>
                      {candidateGuests.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} ({n.confederation})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!guestToAdd}
                      onClick={() => {
                        if (!guestToAdd) return;
                        setSelectedGuests((prev) =>
                          prev.includes(guestToAdd) ? prev : [...prev, guestToAdd]
                        );
                        setGuestToAdd('');
                      }}
                      className="rounded border border-[#7c5cff]/50 bg-[#7c5cff]/20 px-2.5 py-1 text-[11px] font-bold text-[#d8ceff] hover:bg-[#7c5cff]/30 disabled:opacity-40"
                    >
                      + Invite Guest
                    </button>
                  </div>
                </div>
              );
            })()}

            {strictCycles && !anyPlayableThisYear && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                <span className="text-amber-200">
                  All scheduled competitions for {state.currentYear} are complete or off-cycle.
                </span>
                <button
                  type="button"
                  onClick={() => onAdvanceYear(1)}
                  className="rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Advance to {state.currentYear + 1}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                disabled={!selectedPlayable}
                onClick={() => {
                  setSubTab(useQualsNow ? 'QUALS' : 'GROUPS');
                  setSelectedZoneIdx(0);
                  setInspectRoundIdx(null);
                  const launchSize: TournamentSize | 'AUTO' =
                    selectedComp === 'WORLD_CUP' && activeDrawMode !== 'HISTORICAL_DRAW'
                      ? resolveWorldCupSizeForYear(
                          state.currentYear,
                          eligibleForComp.length,
                          state.settings
                        )
                      : activeDrawMode === 'HISTORICAL_DRAW' || useAutoSize
                        ? 'AUTO'
                        : manualSize;
                  onStartTournament(
                    selectedComp,
                    selectedHosts.length > 0 ? selectedHosts : undefined,
                    launchSize,
                    useQualsNow,
                    inlineVote ?? undefined,
                    activeDrawMode,
                    activeGuestIds.length > 0 ? activeGuestIds : undefined
                  );
                }}
                className="fm-btn-primary flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-bold text-white transition disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {useQualsNow
                  ? activeDrawMode === 'HISTORICAL_DRAW'
                    ? `Start ${state.currentYear} Historical Qualifiers`
                    : `Start ${state.currentYear} Qualifiers`
                  : activeDrawMode === 'HISTORICAL_DRAW'
                    ? `Start ${state.currentYear} Historical Finals`
                    : `Start ${state.currentYear} ${meta.shortLabel}`}
              </button>
              <button
                disabled={!selectedPlayable}
                onClick={() => {
                  const launchSize: TournamentSize | 'AUTO' =
                    selectedComp === 'WORLD_CUP' && activeDrawMode !== 'HISTORICAL_DRAW'
                      ? resolveWorldCupSizeForYear(
                          state.currentYear,
                          eligibleForComp.length,
                          state.settings
                        )
                      : activeDrawMode === 'HISTORICAL_DRAW' || useAutoSize
                        ? 'AUTO'
                        : manualSize;
                  onInstantTournament(
                    selectedComp,
                    selectedHosts.length > 0 ? selectedHosts : undefined,
                    launchSize,
                    useQualsNow,
                    inlineVote ?? undefined,
                    activeDrawMode,
                    activeGuestIds.length > 0 ? activeGuestIds : undefined
                  );
                }}
                className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
              >
                <FastForward className="h-3.5 w-3.5" />
                Instant Sim
              </button>
            </div>

            <div className="rounded-md border border-[#2a3147] bg-[#101320] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowFriendlySim((v) => !v)}
                  className="flex items-center gap-1.5 font-bold text-[#c3cbe0] hover:text-white"
                >
                  <Swords className="h-3.5 w-3.5 text-sky-400" />
                  Optional International Friendlies (No Rating/Elo Impact)
                </button>
                <span className="text-[10px] text-[#707999]">
                  {showFriendlySim ? 'Never auto-generated · Sandbox only' : 'Click to expand'}
                </span>
              </div>
              {showFriendlySim && (() => {
                const friendlyPool = Object.values(nations)
                  .filter(
                    (n) =>
                      n.active &&
                      n.fifaJoinYear <= state.currentYear &&
                      (n.foundedYear ?? 0) <= state.currentYear &&
                      (!n.dissolvedYear || state.currentYear <= n.dissolvedYear)
                  )
                  .sort((a, b) => a.name.localeCompare(b.name));
                const homeSel = friendlyHomeId || friendlyPool[0]?.id || '';
                const awaySel = friendlyAwayId || friendlyPool[1]?.id || friendlyPool[0]?.id || '';
                return (
                  <div className="mt-2.5 space-y-2.5 border-t border-[#23293d] pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Friendly Home Nation"
                        value={homeSel}
                        onChange={(e) => setFriendlyHomeId(e.target.value)}
                        className="min-w-[140px] flex-1 rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[11px] font-semibold text-white"
                      >
                        {friendlyPool.map((n) => (
                          <option key={n.id} value={n.id}>{n.name}</option>
                        ))}
                      </select>
                      <span className="text-[10px] font-bold text-[#707999]">vs</span>
                      <select
                        aria-label="Friendly Away Nation"
                        value={awaySel}
                        onChange={(e) => setFriendlyAwayId(e.target.value)}
                        className="min-w-[140px] flex-1 rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[11px] font-semibold text-white"
                      >
                        {friendlyPool.map((n) => (
                          <option key={n.id} value={n.id}>{n.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!homeSel || !awaySel || homeSel === awaySel}
                        onClick={() =>
                          setFriendlyResult(
                            simulateFriendlyMatch(homeSel, awaySel, nations, state.currentYear, state.settings)
                          )
                        }
                        className="rounded border border-sky-500/50 bg-sky-500/20 px-3 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30 disabled:opacity-40"
                      >
                        Simulate Friendly
                      </button>
                    </div>
                    {friendlyResult && (
                      <MatchCard
                        match={friendlyResult}
                        nations={nations}
                        year={state.currentYear}
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="fm-panel space-y-4 rounded-lg p-4 xl:col-span-3">
            <div className="fm-header-bar -mx-4 -mt-4 mb-1 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#8c95b2]">
              <Sliders className="h-3.5 w-3.5 text-[#9b82ff]" />
              Engine Parameters
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c3cbe0]">Historical Host Drift</span>
                <span className="font-mono-num font-bold text-[#9b82ff]">
                  {state.settings.historicalDrift}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={state.settings.historicalDrift}
                onChange={(e) => onUpdateSettings({ historicalDrift: Number(e.target.value) })}
                className="w-full accent-[#7c5cff]"
              />
              <p className="mt-0.5 text-[10px] text-[#707999]">
                0% = real historical hosts · 100% = open Congress vote
              </p>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c3cbe0]">Chaos / Upset Factor</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {state.settings.chaosLevel}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={95}
                value={state.settings.chaosLevel}
                onChange={(e) => onUpdateSettings({ chaosLevel: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c3cbe0]">Host Advantage</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  +{state.settings.hostAdvantage} Elo
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={state.settings.hostAdvantage}
                onChange={(e) => onUpdateSettings({ hostAdvantage: Number(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c3cbe0]">Goal Scoring Rate</span>
                <span className="font-mono-num font-bold text-sky-300">
                  {state.settings.goalRateMultiplier.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={state.settings.goalRateMultiplier}
                onChange={(e) => onUpdateSettings({ goalRateMultiplier: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="rounded-md border border-[#2a3147] bg-[#141724] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-amber-300">{eraProfile.label}</span>
                <span className="font-mono-num text-[#8c95b2]">
                  {eraProfile.baseScoringMult.toFixed(2)}x Goals · {eraProfile.disparityMult.toFixed(2)}x Gap
                </span>
              </div>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-[#23293d] pt-2 text-xs">
                <span className="text-[#c3cbe0]">Era Strength Disparity Scaling</span>
                <input
                  type="checkbox"
                  checked={state.settings.eraDisparityScaling ?? true}
                  onChange={(e) => onUpdateSettings({ eraDisparityScaling: e.target.checked })}
                  className="accent-[#7c5cff]"
                />
              </label>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-[#23293d] pt-2 text-xs">
                <div>
                  <span className="text-[#c3cbe0]">Strict Historical Cycles</span>
                  <div className="text-[10px] text-[#707999]">OFF = Free Sandbox Calendar</div>
                </div>
                <input
                  type="checkbox"
                  checked={strictCycles}
                  onChange={(e) => onUpdateSettings({ strictCompetitionCycles: e.target.checked })}
                  className="accent-[#7c5cff]"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-md border border-[#2a3147] bg-[#141724] p-3">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-emerald-300">Anti-Snowball &amp; Historical Drift</span>
                  <div className="text-[10px] text-[#707999]">
                    Soft Elo ceiling above 1940 + annual dynasty fatigue
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={state.settings.eloMeanReversion ?? true}
                  onChange={(e) => onUpdateSettings({ eloMeanReversion: e.target.checked })}
                  className="accent-emerald-400"
                />
              </label>
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-[#c3cbe0]">Team Strength Drift Rate</span>
                  <span className="font-mono-num font-bold text-emerald-300">
                    {state.settings.strengthDriftRate ?? 45}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={state.settings.eloMeanReversion === false}
                  value={state.settings.strengthDriftRate ?? 45}
                  onChange={(e) => onUpdateSettings({ strengthDriftRate: Number(e.target.value) })}
                  className="w-full accent-emerald-400 disabled:opacity-40"
                />
                <p className="mt-0.5 text-[10px] text-[#707999]">
                  0% = minimal pullback · 100% = rapid generational &amp; era cycles
                </p>
              </div>
            </div>

            <div className="fm-card rounded-md p-3">
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span className="text-[#c3cbe0]">Predicted 64-Team World Cup (2030+)</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.settings.enable64TeamWorldCup2030)}
                  onChange={(e) =>
                    onUpdateSettings({ enable64TeamWorldCup2030: e.target.checked })
                  }
                  className="accent-[#7c5cff]"
                />
              </label>
              <p className="mt-1 text-[10px] text-[#707999]">
                Expands 2030+ World Cups to 64 teams (16×4 groups → R32, 62 direct + 2 IC Playoff).
              </p>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-[#23293d] pt-2 text-xs">
                <span className="text-[#c3cbe0]">Disable Historical Bans &amp; Forfeits</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.settings.ignoreHistoricalBans)}
                  onChange={(e) =>
                    onUpdateSettings({ ignoreHistoricalBans: e.target.checked })
                  }
                  className="accent-rose-400"
                />
              </label>
              <p className="mt-1 text-[10px] text-[#707999]">
                Removes FIFA bans &amp; qualifier withdrawals (Eritrea 2026, Chile 1994, Mexico 1990, Russia 2022+).
              </p>
              <div className="mt-2.5 border-t border-[#23293d] pt-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#c3cbe0]">
                  Group Tiebreaker Rule
                </label>
                <select
                  aria-label="Group Tiebreaker Rule"
                  value={state.settings.tiebreakerOverride ?? 'ERA_AUTO'}
                  onChange={(e) =>
                    onUpdateSettings({
                      tiebreakerOverride: e.target.value as CustomTiebreakerMode,
                    })
                  }
                  className="w-full rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[11px] font-semibold text-white"
                >
                  <option value="ERA_AUTO">Historical Era Auto (Goal Avg &lt;1970, GD 1970+)</option>
                  <option value="H2H_FIRST">Head-to-Head First (UEFA / Euro Style)</option>
                  <option value="GOAL_DIFF">Goal Difference First (FIFA Style)</option>
                  <option value="GOAL_AVERAGE">Goal Average / Ratio (GF ÷ GA)</option>
                  <option value="PLAYOFF_MATCH">Extra Tiebreaker Playoff Match</option>
                </select>
              </div>
              <div className="mt-2.5 border-t border-[#23293d] pt-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#c3cbe0]">
                  World Cup Sizing Mode
                </label>
                <select
                  aria-label="Mid-Save World Cup Sizing Mode"
                  value={state.settings.worldCupSizeMode ?? (state.settings.useHistoricalSize === false ? 'FIXED' : 'HISTORICAL_ERA')}
                  onChange={(e) => {
                    const mode = e.target.value as WorldCupSizeMode;
                    onUpdateSettings({ worldCupSizeMode: mode, useHistoricalSize: mode !== 'FIXED' });
                  }}
                  className="w-full rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[11px] font-semibold text-white"
                >
                  <option value="HISTORICAL_ERA">Historical Timeline (8/12 → 16 → 24 → 32 → 48)</option>
                  <option value="DYNAMIC_MEMBERSHIP">Dynamic by Active FIFA Members</option>
                  <option value="CUSTOM_TIMELINE">Custom Expansion Schedule</option>
                  <option value="FIXED">Fixed Size ({state.settings.worldCupSize}T)</option>
                </select>
              </div>
              <div className="mt-2.5 border-t border-[#23293d] pt-2">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#c3cbe0]">Active Competitions</span>
                  <span className="text-[10px] text-[#707999]">
                    {19 - (state.settings.disabledCompetitions?.length ?? 0)}/19
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ disabledCompetitions: [] })}
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      (state.settings.disabledCompetitions?.length ?? 0) === 0
                        ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                        : 'border-[#2a3147] bg-[#0f1119] text-[#8c95b2]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        disabledCompetitions: [
                          'NATIONS_LEAGUE', 'CONFED_CUP', 'FINALISSIMA', 'OLYMPICS', 'BRITISH_HOME',
                          'ARAB_CUP', 'EAFF_CUP', 'BALTIC_CUP', 'AFF_CUP', 'GULF_CUP', 'COSAFA_CUP', 'CECAFA_CUP',
                        ],
                      })
                    }
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      (state.settings.disabledCompetitions?.length ?? 0) === 12
                        ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                        : 'border-[#2a3147] bg-[#0f1119] text-[#8c95b2]'
                    }`}
                  >
                    WC + Major
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        disabledCompetitions: [
                          'EUROS', 'COPA_AMERICA', 'GOLD_CUP', 'AFCON', 'ASIAN_CUP', 'OFC_CUP',
                          'NATIONS_LEAGUE', 'CONFED_CUP', 'FINALISSIMA', 'OLYMPICS', 'BRITISH_HOME',
                          'ARAB_CUP', 'EAFF_CUP', 'BALTIC_CUP', 'AFF_CUP', 'GULF_CUP', 'COSAFA_CUP', 'CECAFA_CUP',
                        ],
                      })
                    }
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      (state.settings.disabledCompetitions?.length ?? 0) === 18
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-[#2a3147] bg-[#0f1119] text-[#8c95b2]'
                    }`}
                  >
                    WC Only
                  </button>
                </div>
                <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-[10px] text-[#8c95b2]">
                  <input
                    type="checkbox"
                    checked={state.settings.autoSimDisabledToArchive ?? true}
                    onChange={(e) =>
                      onUpdateSettings({ autoSimDisabledToArchive: e.target.checked })
                    }
                    className="accent-[#7c5cff]"
                  />
                  Auto-sim disabled cups silently to Archive
                </label>
              </div>
            </div>

            <div className="rounded-md border border-[#2a3147] bg-[#141724] p-3 text-[11px] text-[#8c95b2]">
              Every flag is rendered as an era-accurate SVG, and editing any match score
              automatically regenerates goalscorers, xG, shots, MOTM, and Elo deltas.
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === ACTIVE TOURNAMENT STUDIO ===
  const hostIds = getTournamentHostIds(t);
  const hostSet = new Set(hostIds);
  const safeZoneIdx =
    t.qualificationZones && selectedZoneIdx < t.qualificationZones.length ? selectedZoneIdx : 0;
  const activeZone = t.qualificationZones?.[safeZoneIdx];
  const activeZoneMatchesDone =
    activeZone ? activeZone.groups.every((g) => g.matches.every((m) => m.played)) : false;
  const canAdvanceActiveZoneRound = Boolean(
    activeZone &&
      activeZoneMatchesDone &&
      (activeZone.currentRound ?? 1) < (activeZone.totalRounds ?? 1)
  );
  const allQualsDone =
    (t.qualificationZones ?? []).length > 0 &&
    (t.qualificationZones ?? []).every((z) => isZoneQualifyingDone(z));
  const allGroupsDone = t.groups.every((g) => g.matches.every((m) => m.played));

  const activeSubTab =
    t.status === 'QUALIFYING' && subTab !== 'MATCHES' && subTab !== 'STATS'
      ? 'QUALS'
      : subTab === 'QUALS' && !t.hasQualifications
        ? t.groups.length > 0
          ? 'GROUPS'
          : 'BRACKET'
        : subTab === 'GROUPS' && t.groups.length === 0 && t.knockoutMatches.length > 0
          ? 'BRACKET'
          : subTab;

  const stagesPresent: Match['stage'][] = (
    ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'FINAL'] as Match['stage'][]
  ).filter((st) => t.knockoutMatches.some((m) => m.stage === st));
  const thirdPlaceMatch = t.knockoutMatches.find((m) => m.stage === 'THIRD');

  const allMatches = getAllTournamentMatches(t, true);
  const playedMatches = allMatches.filter((m) => m.played);
  const hasCurrentYearWindowMatches =
    t.status === 'QUALIFYING'
      ? (t.qualificationZones ?? []).some((z) =>
          z.groups.some((g) =>
            g.matches.some((m) => !m.played && (m.matchYear ?? t.year) <= state.currentYear)
          )
        )
      : t.status === 'GROUPS'
        ? t.groups.some((g) =>
            g.matches.some((m) => !m.played && (m.matchYear ?? t.year) <= state.currentYear)
          )
        : false;
  const showWindowSimBtn =
    hasCurrentYearWindowMatches &&
    (t.year > state.currentYear ||
      allMatches.some((m) => (m.matchYear ?? t.year) !== state.currentYear));
  const needsFutureWaitNotice =
    t.year > state.currentYear &&
    ((t.status === 'QUALIFYING' &&
      allQualsDone &&
      (t.playoffPhase === 'NONE' || t.playoffPhase === 'DONE' || !t.playoffPhase)) ||
      (t.status === 'GROUPS' && t.type === 'NATIONS_LEAGUE' && allGroupsDone));
  const pulseGoals = playedMatches.reduce(
    (s, m) => s + (m.homeScore ?? 0) + (m.awayScore ?? 0),
    0
  );
  const pulseBoards = computeTournamentLeaderboards(t, true);
  const pulseTopScorer = pulseBoards.topScorers[0];

  const filteredAllMatches = allMatches.filter((m) => {
    if (stageFilter === 'QUAL' && m.stage !== 'QUAL' && m.stage !== 'PLAYOFF') return false;
    if (stageFilter === 'GROUP' && m.stage !== 'GROUP') return false;
    if (stageFilter === 'KO' && (m.stage === 'QUAL' || m.stage === 'PLAYOFF' || m.stage === 'GROUP')) return false;
    if (!matchSearch.trim()) return true;
    const q = matchSearch.toLowerCase();
    const hName = m.homeId ? nations[m.homeId]?.name.toLowerCase() ?? '' : '';
    const aName = m.awayId ? nations[m.awayId]?.name.toLowerCase() ?? '' : '';
    const scorers = (m.goals ?? []).map((g) => g.scorerName.toLowerCase()).join(' ');
    return hName.includes(q) || aName.includes(q) || scorers.includes(q);
  });

  const cardRows = activeSubTab==='STATS' ? rankCards(t,statsIncludeQuals,cardSort) : [];
  const leaderboards = computeTournamentLeaderboards(t, statsIncludeQuals);
  const h2h =
    liveEditingMatch?.homeId && liveEditingMatch?.awayId
      ? computeHeadToHead(
          liveEditingMatch.homeId,
          liveEditingMatch.awayId,
          state.tournaments,
          t
        )
      : null;

  return (
    <div className="space-y-4 p-4 lg:p-5">
      {/* Header */}
      <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#8c95b2]">
              <span className="rounded bg-[#7c5cff]/20 px-2 py-0.5 font-mono-num font-bold text-[#c5b8ff]">
                {t.year}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                {hostIds.map((hid, idx) => (
                  <span key={hid} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-[#707999]">/</span>}
                    <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                    <strong className="text-white">{nations[hid]?.name}</strong>
                  </span>
                ))}
                <span>·</span>
                <span>
                  {t.status === 'QUALIFYING'
                    ? 'Qualification Campaign'
                    : `${t.teamCount} Nations in Finals`}
                </span>
              </span>
              {t.drawMode === 'HISTORICAL_DRAW' && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  Historical Draw
                </span>
              )}
              {(t.autoQualifiedIds?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <span>
                    {t.type === 'WORLD_CUP' && t.year === 2030
                      ? 'Centenary Opening Hosts (Auto-Qualified):'
                      : 'Auto-Qualified (Holders):'}
                  </span>
                  {t.autoQualifiedIds!.map((aid) => (
                    <span key={aid} className="inline-flex items-center gap-1 text-white">
                      <NationFlag nation={nations[aid]} year={t.year} size="xs" />
                      <span>{nations[aid]?.name ?? aid}</span>
                    </span>
                  ))}
                </span>
              )}
              {(t.guestIds?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                  <span>Invited Guests:</span>
                  {t.guestIds!.map((gid) => (
                    <span key={gid} className="inline-flex items-center gap-1 text-white">
                      <NationFlag nation={nations[gid]} year={t.year} size="xs" />
                      <span>{nations[gid]?.name ?? gid}</span>
                    </span>
                  ))}
                </span>
              )}
              {t.type === 'OLYMPICS' && (
                <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                  {getOlympicEligibilityRule(t.year).label}
                </span>
              )}
              {t.hostVote && (
                <span className="rounded bg-[#20263a] px-2 py-0.5 text-[10px] text-amber-300">
                  {t.hostVote.wasHistoricalOutcome ? 'Historical Congress Vote' : 'Alt Congress Vote'}
                </span>
              )}
              {(t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel) && (
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                  {t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel}
                </span>
              )}
              <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                {getEraDisciplinaryRules(t.type, t.year, undefined, t.status === 'QUALIFYING').summaryLabel}
              </span>
              {onOpenWorldMap && (
                <button
                  type="button"
                  onClick={() => onOpenWorldMap(t.id)}
                  className="rounded border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  View on Map
                </button>
              )}
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-white">{t.name}</h2>

          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeZone && entryDecisions.filter(d=>d.competition===t.type && d.year===t.year && (
              d.phase==='FINALS_EXCLUSION' && activeZone.groups.some(g=>g.nationIds.includes(d.team)) ||
              d.afterMatches!==undefined && (activeZone.currentRound ?? 1)<(d.round ?? 1) && nations[d.team]?.confederation===activeZone.confederation ||
              d.phase==='QUALIFYING_SUSPENSION' && d.team==='gambia' && activeZone.currentRound===1
            )).map(d => {
              const applied = d.phase === 'FINALS_EXCLUSION' ? activeZone.finalsExcludedIds?.includes(d.team)
                : d.afterMatches !== undefined ? activeZone.lateDecisions?.some(e => e.team === d.team)
                : activeZone.qualifyingSuspensions?.includes(d.team);
              return <div key={d.team} className="flex items-center gap-2 text-xs">
                <label><input type="checkbox" checked={Boolean(applied)}
                  onChange={e => onSetPlayoffDecision(safeZoneIdx,e.target.checked,d.team)}/>
                  Apply historical eligibility decision · {nations[d.team]?.name}</label>
                <button className="fm-btn" onClick={() => onForkEligibility(safeZoneIdx,!applied,d.team)}>
                  Export branch · {applied ? 'allow entry' : 'apply decision'}
                </button>
              </div>;
            })}
            {t.status === 'QUALIFYING' && activeZone?.reviewPlayoffEligibility && activeZone.currentRound === 2 &&
              activeZone.groups.every(g => g.matches.every(m => !m.played)) &&
              activeZone.groups.some(g => g.nationIds.includes('russia') && (g.matches.length === 1 || g.cancelledPlayoffFixture)) &&
              <button className="fm-btn" onClick={() => onExportDecisionBranch(safeZoneIdx)}>
                Export branch · Russia {activeZone.playoffExclusions?.includes('russia') ? 'plays' : 'suspended'}
              </button>}
            {t.drawMode==='HISTORICAL_DRAW' && getHistoricalFinalsDraw(t.type,t.year) && <label className="block fm-panel p-2">
              <input type="checkbox" checked={t.useRecordedFinals ?? (t.type==='WORLD_CUP' && [1934,1938].includes(t.year))}
                onChange={e=>onSetFinalDraw(e.target.checked)}/> Use historical finals draw after qualifying
            </label>}
            {activeZone && t.drawMode==='HISTORICAL_DRAW' && stageOptions(activeZone,t.year).map(round=>{
              const historical=activeZone.historicalDraws?.[round] ?? (activeZone.zoneStageType!=='AFC_WC_32' || round!==3);
              return <div key={round} className="fm-panel p-3">
                {activeZone.zoneStageType!=='CONCACAF_1934' && <label><input type="checkbox" checked={historical}
                  onChange={e=>onConfigureRound(safeZoneIdx,round,e.target.checked,false)}/> Use historical Round {round} draw</label>}
                {!activeZone.completedRounds?.length && activeZone.groups.every(g=>g.matches.every(m=>!m.played)) &&
                  <button className="fm-btn ml-2" onClick={()=>onConfigureRound(safeZoneIdx,round,historical,true)}>Start in Round {round}</button>}
              </div>;
            })}
            {activeZone && <details className="fm-panel p-2 text-xs" onToggle={e => setReportOpen(e.currentTarget.open)}>
              <summary className="cursor-pointer">Historical replay report</summary>
              {reportOpen && <Suspense fallback={<p>Loading historical results…</p>}>
                <ReplayReport tournament={t} zone={activeZone} nations={nations}/>
              </Suspense>}
            </details>}
            {entryDecisions.some(d => d.year === t.year && d.competition === t.type) &&
              <BranchComparison key={t.id} tournament={t} nations={nations}/>}
            {activeZone?.reviewPlayoffEligibility && activeZone.currentRound===1 && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={activeZone.playoffExclusions?.includes('russia') ?? false}
              onChange={e=>onSetPlayoffDecision(safeZoneIdx,e.target.checked)}/>Suspend Russia after the group stage</label>}
            {activeZone?.reviewPlayoffEligibility && activeZone.currentRound===1 && <button className="fm-btn"
              onClick={() => onForkEligibility(safeZoneIdx,!activeZone.playoffExclusions?.includes('russia'),'russia')}>
              Export alternate pre-draw branch
            </button>}
            {t.status === 'QUALIFYING' && !allQualsDone && (
              <>
                {canAdvanceActiveZoneRound ? (
                  <button
                    onClick={() => {
                      setInspectRoundIdx(null);
                      onAdvanceQualZoneRound(safeZoneIdx);
                    }}
                    className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Advance {activeZone?.name} to Round {(activeZone?.currentRound ?? 1) + 1}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => onSimQualMatchday(safeZoneIdx)}
                      disabled={activeZoneMatchesDone}
                      className="flex items-center gap-1.5 rounded-md bg-[#7c5cff] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8d70ff] disabled:opacity-40"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Sim Matchday
                    </button>
                    <button
                      onClick={() => {
                        setInspectRoundIdx(null);
                        onSimQualZone(safeZoneIdx);
                      }}
                      disabled={activeZoneMatchesDone && (activeZone?.currentRound ?? 1) >= (activeZone?.totalRounds ?? 1)}
                      className="rounded-md border border-[#2a3147] bg-[#20263a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2a3147] disabled:opacity-40"
                    >
                      Sim Zone
                    </button>
                  </>
                )}
                {showWindowSimBtn && (
                  <button
                    onClick={() => {
                      setInspectRoundIdx(null);
                      onSimCurrentYearWindow();
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                    title={`Simulate all qualifying matches scheduled on or before ${state.currentYear}`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Sim {state.currentYear} Window
                  </button>
                )}
                <button
                  onClick={() => {
                    setInspectRoundIdx(null);
                    onSimAllQualifiers();
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim All Qualifiers
                </button>
              </>
            )}

            {t.status === 'QUALIFYING' && allQualsDone && t.playoffPhase === 'PENDING' && (
              <button
                onClick={onDrawQualPlayoffs}
                className="flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Swords className="h-4 w-4" />
                Draw Qualification Playoffs ({t.playoffSlots ?? 0} spots)
              </button>
            )}

            {t.status === 'QUALIFYING' && t.playoffPhase === 'ACTIVE' && (
              <>
                <button
                  onClick={()=>onSimPlayoffRound()}
                  className="flex items-center gap-1.5 rounded-md bg-[#7c5cff] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8d70ff]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Sim Playoff Round
                </button>
                <button
                  onClick={onSimAllPlayoffs}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim All Playoffs
                </button>
              </>
            )}

            {t.status === 'QUALIFYING' &&
              allQualsDone &&
              (t.playoffPhase === 'NONE' || t.playoffPhase === 'DONE' || !t.playoffPhase) && (
                <button
                  onClick={() => {
                    onAdvanceQualToFinals();
                    setSubTab('GROUPS');
                  }}
                  className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Trophy className="h-4 w-4" />
                  Draw {t.teamCount}-Team Finals
                </button>
              )}

            {t.status === 'GROUPS' && !allGroupsDone && (
              <>
                <button
                  onClick={()=>onSimGroupStep()}
                  className="flex items-center gap-1.5 rounded-md bg-[#7c5cff] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8d70ff]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Sim Matchday
                </button>
                {showWindowSimBtn && t.type === 'NATIONS_LEAGUE' && (
                  <button
                    onClick={onSimCurrentYearWindow}
                    className="flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                    title={`Simulate all League Phase fixtures scheduled on or before ${state.currentYear}`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Sim {state.currentYear} Window
                  </button>
                )}
                <button
                  onClick={onSimAllGroups}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim All Groups
                </button>
              </>
            )}

            {t.status === 'GROUPS' && allGroupsDone && (() => {
              const needsSecond = needsFinalsSecondGroupStage(t);
              const isTableCrown = isSingleTableTournament(t);
              if (needsSecond) {
                return (
                  <button
                    onClick={() => {
                      setInspectFirstStage(false);
                      onStartKnockout();
                      setSubTab('GROUPS');
                    }}
                    className="flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {t.finalsFormat === 'FINAL_GROUP_STAGE'
                      ? 'Advance to Final Round-Robin Group'
                      : 'Advance to Second Group Stage'}
                  </button>
                );
              }
              if (isTableCrown) {
                return (
                  <button
                    onClick={onStartKnockout}
                    className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Finalize &amp; Crown Champion
                  </button>
                );
              }
              return (
                <button
                  onClick={() => {
                    onStartKnockout();
                    setSubTab('BRACKET');
                  }}
                  className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {t.type === 'NATIONS_LEAGUE' ? 'Launch League A Finals' : 'Generate Knockout Bracket'}
                </button>
              );
            })()}

            {t.status === 'KNOCKOUT' && (
              <>
                <button
                  onClick={()=>onSimKnockoutRound()}
                  className="flex items-center gap-1.5 rounded-md bg-[#7c5cff] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8d70ff]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Sim Next Round
                </button>
                <button
                  onClick={onSimTournamentToEnd}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim To Final
                </button>
              </>
            )}

            {t.status === 'FINISHED' && (
              <button
                onClick={onFinishTournament}
                className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                Record Tournament to Chronicle
              </button>
            )}

            {t.status !== 'FINISHED' && (
              <>
                <button
                  type="button"
                  onClick={onParkTournament}
                  className="flex items-center gap-1.5 rounded-md border border-[#7c5cff]/40 bg-[#7c5cff]/10 px-2.5 py-2 text-xs font-semibold text-[#c5b8ff] hover:bg-[#7c5cff]/20"
                  title="Save progress to the Multi-Year Calendar and return to Launchpad without losing fixtures"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Park to Calendar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmCancel) {
                      setConfirmCancel(false);
                      onAbandonTournament();
                    } else {
                      setConfirmCancel(true);
                    }
                  }}
                  onBlur={() => setConfirmCancel(false)}
                  className={`rounded-md border px-2.5 py-2 text-xs font-semibold transition ${
                    confirmCancel
                      ? 'border-rose-500 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                      : 'border-[#2a3147] bg-[#141724] text-[#8c95b2] hover:border-rose-500/40 hover:text-rose-300'
                  }`}
                  title="Cancel active tournament and return to Launchpad"
                >
                  {confirmCancel ? 'Confirm Cancel' : 'Cancel'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Procedure Banner */}
        {t.procedureNote && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2a3147] bg-[#141724] px-3 py-1.5 text-[11px] text-[#c3cbe0]">
            <span>{t.procedureNote}</span>
            {t.secondStageLabel && (
              <span className="rounded bg-[#7c5cff]/20 px-2 py-0.5 text-[10px] font-bold text-[#c5b8ff]">
                {t.secondStageLabel}
              </span>
            )}
          </div>
        )}

        {/* Future Finals Waiting Notice */}
        {needsFutureWaitNotice && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <span>
              Current calendar year is <strong className="font-mono-num">{state.currentYear}</strong>; Finals take place in{' '}
              <strong className="font-mono-num">{t.year}</strong>. Park this campaign to advance the calendar year or jump straight to Finals now.
            </span>
            <button
              type="button"
              onClick={onParkTournament}
              className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
            >
              <Pause className="h-3 w-3" />
              Park Until {t.year}
            </button>
          </div>
        )}

        {/* Live Tournament Pulse Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#2a3147] pt-2.5 text-[11px] text-[#8c95b2]">
          <span>
            Fixtures:{' '}
            <strong className="font-mono-num text-white">
              {playedMatches.length}/{allMatches.length}
            </strong>
          </span>
          <span>
            Goals:{' '}
            <strong className="font-mono-num text-emerald-300">
              {pulseGoals} (
              {playedMatches.length > 0 ? (pulseGoals / playedMatches.length).toFixed(2) : '0.00'}
              /game)
            </strong>
          </span>
          {pulseTopScorer && (
            <span className="inline-flex items-center gap-1.5">
              <span>Top Scorer:</span>
              <NationFlag
                nation={nations[pulseTopScorer.nationId]}
                year={t.year}
                size="xs"
              />
              <strong className="text-amber-300">
                {pulseTopScorer.playerName} ({pulseTopScorer.goals}G)
              </strong>
            </span>
          )}
        </div>

        {/* Sub-tabs */}
        <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[#2a3147] pt-2.5">
          {t.hasQualifications && (
            <button
              onClick={() => setSubTab('QUALS')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeSubTab === 'QUALS'
                  ? 'bg-[#7c5cff] text-white'
                  : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
              }`}
            >
              Qualifications ({t.qualificationZones?.length ?? 0})
            </button>
          )}
          <button
            disabled={t.groups.length === 0}
            onClick={() => setSubTab('GROUPS')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'GROUPS' && t.groups.length > 0
                ? 'bg-[#7c5cff] text-white'
                : t.groups.length === 0
                  ? 'cursor-not-allowed text-[#4e5672]'
                  : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
            }`}
          >
            Finals Groups ({t.groups.length})
          </button>
          <button
            disabled={t.knockoutMatches.length === 0}
            onClick={() => setSubTab('BRACKET')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'BRACKET' && t.knockoutMatches.length > 0
                ? 'bg-[#7c5cff] text-white'
                : t.knockoutMatches.length === 0
                  ? 'cursor-not-allowed text-[#4e5672]'
                  : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
            }`}
          >
            Knockout Tree
          </button>
          <button
            onClick={() => setSubTab('MATCHES')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'MATCHES'
                ? 'bg-[#7c5cff] text-white'
                : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
            }`}
          >
            All Fixtures ({allMatches.length})
          </button>
          <button
            onClick={() => setSubTab('STATS')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'STATS'
                ? 'bg-[#7c5cff] text-white'
                : 'text-[#8c95b2] hover:bg-[#20263a] hover:text-white'
            }`}
          >
            Player &amp; Team Stats
          </button>
        </div>
      </div>

      {t.invitationRanking && <details className="fm-panel p-3 text-sm">
        <summary className="cursor-pointer">How the {t.teamCount} teams were picked</summary>
        <p className="my-2">{nations[t.hostId]?.name} entered as host. The top {t.invitationRanking.filter(row=>row.invited).length} guests received invitations. Score = Elo − travel cost − travel hesitation. Values below are rounded.</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-xs">
          <thead><tr>{['Rank','Association','Elo','Travel cost','Hesitation','Score','Decision'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{t.invitationRanking.map((r,i)=><tr key={r.id}><td>{i+1}</td><td>{nations[r.id]?.name}</td>
            {[r.elo,r.travel,r.hesitation,r.score].map((n,j)=><td key={j}>{n.toFixed(1)}</td>)}<td>{r.invited?'Invited':'Outside cutoff'}</td></tr>)}</tbody>
        </table></div>
      </details>}
      {/* Champion Banner */}
      {t.status === 'FINISHED' && t.championId && (
        <div className="rounded-lg border border-amber-500/40 bg-[#1c1b29] p-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Champions of {t.year}
              </div>
              <h3 className="flex items-center gap-2.5 text-xl font-extrabold text-white">
                <NationFlag nation={nations[t.championId]} year={t.year} size="lg" />
                <span>{t.headline}</span>
              </h3>
              {(t.goldenBoot || t.goldenBall) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {t.goldenBoot && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200">
                      <Award className="h-3.5 w-3.5 text-amber-400" />
                      Golden Boot: {t.goldenBoot.playerName}
                      <NationFlag
                        nation={nations[t.goldenBoot.nationId]}
                        year={t.year}
                        size="xs"
                      />
                      <span>({t.goldenBoot.goals}G)</span>
                    </span>
                  )}
                  {t.goldenBall && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                      Golden Ball: {t.goldenBall.playerName}
                      <NationFlag
                        nation={nations[t.goldenBall.nationId]}
                        year={t.year}
                        size="xs"
                      />
                    </span>
                  )}
                </div>
              )}
              <ul className="space-y-0.5 pt-1 text-xs text-[#c3cbe0]">
                {t.highlights.map((h, i) => (
                  <li key={i}>• {h}</li>
                ))}
              </ul>
            </div>

            <div className="flex shrink-0 gap-2.5">
              <PodiumCard
                label="Champion"
                nation={nations[t.championId]}
                year={t.year}
                gold
                onClick={() => onInspectNation(t.championId!)}
              />
              {t.runnerUpId && (
                <PodiumCard
                  label="Runner-Up"
                  nation={nations[t.runnerUpId]}
                  year={t.year}
                  onClick={() => onInspectNation(t.runnerUpId!)}
                />
              )}
              {t.thirdPlaceId && (
                <PodiumCard
                  label="3rd Place"
                  nation={nations[t.thirdPlaceId]}
                  year={t.year}
                  onClick={() => onInspectNation(t.thirdPlaceId!)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1. QUALIFICATIONS */}
      {activeSubTab === 'QUALS' && t.qualificationZones && (
        <div className="space-y-4">
          {t.qualificationFormatName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a3147] bg-[#181c2b] px-4 py-2.5 text-xs">
              <div>
                <span className="font-bold text-[#c5b8ff]">{t.qualificationFormatName}</span>
                {t.qualificationFormatDesc && (
                  <span className="ml-2 text-[#8c95b2]">{t.qualificationFormatDesc}</span>
                )}
              </div>
              {t.playoffSlots ? (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                  +{t.playoffSlots} Playoff Finals Spot{t.playoffSlots > 1 ? 's' : ''}
                </span>
              ) : null}
            </div>
          )}

          {(t.playoffMatches ?? []).length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-[#181c2b] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4 text-amber-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Qualification Playoff Bracket ({t.playoffSlots} Finals Spot
                    {(t.playoffSlots ?? 0) > 1 ? 's' : ''})
                  </h3>
                </div>
                <span className="font-mono-num text-[11px] text-[#8c95b2]">
                  {(t.playoffMatches ?? []).filter((m) => m.played).length}/
                  {(t.playoffMatches ?? []).length} Played
                </span>
              </div>

              {(t.playoffMatches ?? []).some((m) => m.id.startsWith('PS_')) && (
                <div className="mb-3">
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                    Playoff Semifinals
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {(t.playoffMatches ?? [])
                      .filter((m) => m.id.startsWith('PS_'))
                      .map((m) => (
                        <MatchCard
                          key={m.id}
                          match={m}
                          nations={nations}
                          year={t.year}
                          selected={editingMatchId === m.id}
                          onClick={() => openMatchEditor(m)}
                        />
                      ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                  Playoff Finals (Winners Advance to {t.year} Finals)
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {(t.playoffMatches ?? [])
                    .filter((m) => m.id.startsWith('PF_'))
                    .map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        nations={nations}
                        year={t.year}
                        selected={editingMatchId === m.id}
                        onClick={() => openMatchEditor(m)}
                      />
                    ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {t.qualificationZones.map((zone, idx) => {
              const zoneDone = isZoneQualifyingDone(zone);
              const directCount = zone.directSlots ?? zone.slots;
              const poBerths = zone.playoffBerths ?? 0;
              const curR = zone.currentRound ?? 1;
              const totR = zone.totalRounds ?? 1;
              return (
                <button
                  key={zone.id}
                  onClick={() => {
                    setSelectedZoneIdx(idx);
                    setInspectRoundIdx(null);
                    setQualFixtureGroup('ALL');
                    setQualSwapMode(false);
                    setQualSwapSource(null);
                    setConfirmQualRedraw(false);
                  }}
                  className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                    safeZoneIdx === idx
                      ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                      : 'border-[#2a3147] bg-[#181c2b] text-[#8c95b2] hover:text-white'
                  }`}
                >
                  {zone.name} · {directCount} direct
                  {poBerths > 0 ? ` + ${poBerths} PO` : ''}
                  {totR > 1 ? ` (R${curR}/${totR})` : ''}
                  {zoneDone ? ' (Done)' : ''}
                </button>
              );
            })}
          </div>

          {t.qualificationZones[safeZoneIdx] && (() => {
            const zone = t.qualificationZones[safeZoneIdx];
            const completedRounds = zone.completedRounds ?? [];
            const activeRoundNum = zone.currentRound ?? 1;
            const totalRoundNum = zone.totalRounds ?? 1;
            const inspectedEntry =
              inspectRoundIdx !== null && completedRounds[inspectRoundIdx]
                ? completedRounds[inspectRoundIdx]
                : null;
            const displayGroups = inspectedEntry ? inspectedEntry.groups : zone.groups;
            const displayPots = inspectedEntry ? inspectedEntry.drawPots : zone.drawPots;
            const displayByes = inspectedEntry ? inspectedEntry.byeTeamIds : zone.byeTeamIds;
            const isTwoLegTiesView =
              displayGroups.length > 0 &&
              displayGroups.every(
                (g) => (g.nationIds.length===1 && (g.withdrawnIds?.length || g.suspendedIds?.length) && zone.isKnockoutTies) || g.nationIds.length === 2 && (g.matches.length === 1 || g.matches.length === 2 || Boolean(g.walkoverWinnerId))
              );

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a3147] bg-[#181c2b] px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#7c5cff]/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#c5b8ff]">
                      Round {inspectedEntry ? inspectedEntry.round : activeRoundNum}/{totalRoundNum}
                    </span>
                    <span className="font-bold text-white">
                      {inspectedEntry ? inspectedEntry.label : zone.roundLabel ?? zone.name}
                    </span>
                    {(displayByes?.length ?? 0) > 0 && (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {displayByes!.length} Top Seeds Bye to Next Round
                      </span>
                    )}
                    {zone.drawMethodLabel && (
                      <span className="text-[11px] text-[#8c95b2]">
                        · {zone.drawMethodLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {completedRounds.length > 0 && (
                      <div className="flex items-center gap-1 rounded border border-[#2a3147] bg-[#0f1119] p-0.5 text-[10px]">
                        {completedRounds.map((cr, crIdx) => (
                          <button
                            key={cr.round}
                            type="button"
                            onClick={() => {
                            setInspectRoundIdx(crIdx);
                            setQualFixtureGroup('ALL');
                          }}
                            className={`rounded px-2 py-0.5 font-semibold ${
                              inspectRoundIdx === crIdx
                                ? 'bg-[#7c5cff] text-white'
                                : 'text-[#8c95b2] hover:text-white'
                            }`}
                          >
                            R{cr.round} (Done)
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setInspectRoundIdx(null)}
                          className={`rounded px-2 py-0.5 font-semibold ${
                            inspectRoundIdx === null
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-[#8c95b2] hover:text-white'
                          }`}
                        >
                          R{activeRoundNum} (Current)
                        </button>
                      </div>
                    )}

                    {(displayPots?.length ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowQualPots((v) => !v)}
                        className="rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white"
                      >
                        {showQualPots ? 'Hide Draw Pots' : `View Draw Pots (${displayPots!.length})`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowGroupFixtures((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                        !showGroupFixtures
                          ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-[#d8ceff]'
                          : 'border-[#2a3147] bg-[#141724] text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white'
                      }`}
                    >
                      {showGroupFixtures ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          Hide Fixtures
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          Show Fixtures
                        </>
                      )}
                    </button>

                    {!inspectedEntry && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setQualSwapMode((v) => !v);
                            setQualSwapSource(null);
                            setConfirmQualRedraw(false);
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                            qualSwapMode
                              ? 'border-[#7c5cff] bg-[#7c5cff] text-white'
                              : 'border-[#2a3147] bg-[#141724] text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white'
                          }`}
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          {qualSwapMode ? 'Done Swapping' : 'Swap Teams'}
                        </button>
                        {confirmQualRedraw ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMatchId(null);
                              setQualSwapMode(false);
                              setQualSwapSource(null);
                              setConfirmQualRedraw(false);
                              onRedrawQualZone(safeZoneIdx);
                            }}
                            onBlur={() => setConfirmQualRedraw(false)}
                            className="inline-flex items-center gap-1 rounded border border-amber-500/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                          >
                            <Shuffle className="h-3 w-3" />
                            Confirm Redraw
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const hasPlayed = zone.groups.some((g) => g.matches.some((m) => m.played));
                              if (hasPlayed) {
                                setConfirmQualRedraw(true);
                                return;
                              }
                              setEditingMatchId(null);
                              setQualSwapMode(false);
                              setQualSwapSource(null);
                              onRedrawQualZone(safeZoneIdx);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:border-amber-400/60 hover:text-amber-200"
                          >
                            <Shuffle className="h-3 w-3" />
                            Redraw
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {qualSwapMode && !inspectedEntry && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#7c5cff]/50 bg-[#7c5cff]/10 px-3.5 py-2 text-xs text-[#e6e9f2]">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="h-3.5 w-3.5 text-[#9b82ff]" />
                      {qualSwapSource ? (
                        <span className="flex items-center gap-1.5">
                          <span>Selected</span>
                          <NationFlag nation={nations[qualSwapSource.nationId]} year={t.year} size="xs" />
                          <strong className="text-white">
                            {nations[qualSwapSource.nationId]?.name ?? qualSwapSource.nationId}
                          </strong>
                          <span className="text-[#c3cbe0]">— click any other team or Bye slot to swap</span>
                        </span>
                      ) : (
                        <span>
                          Swap Mode — click any team (or Bye slot) to pick, then click another to swap &amp; regenerate affected fixtures
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setQualSwapMode(false);
                        setQualSwapSource(null);
                      }}
                      className="rounded border border-[#2a3147] bg-[#181c2b] px-2 py-0.5 text-[11px] font-semibold text-[#c3cbe0] hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {!inspectedEntry && zone.unlPlayoffIds && zone.unlPlayoffIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-indigo-300">
                      Nations League Pathway Entrants ({zone.unlPlayoffIds.length}):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {zone.unlPlayoffIds.map((uid) => (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => onInspectNation(uid)}
                          className="inline-flex items-center gap-1.5 rounded border border-indigo-400/30 bg-[#141724] px-2 py-0.5 text-[11px] font-semibold text-white hover:border-indigo-400"
                        >
                          <NationFlag nation={nations[uid]} year={t.year} size="xs" />
                          <span>{nations[uid]?.name ?? uid}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showQualPots && displayPots && displayPots.length > 0 && (
                  <div className="grid gap-2.5 rounded-lg border border-[#2a3147] bg-[#141724] p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {displayPots.map((pot) => (
                      <div key={pot.potNumber} className="rounded border border-[#23293d] bg-[#181c2b] p-2.5">
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          <span>{pot.label}</span>
                          {pot.seedMetricLabel && (
                            <span className="font-normal text-[9px] text-[#8c95b2]">{pot.seedMetricLabel}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {pot.nationIds.map((nid) => (
                            <span
                              key={nid}
                              className="inline-flex items-center gap-1 rounded bg-[#0f1119] px-1.5 py-0.5 text-[10px] font-medium text-[#e6e9f2]"
                            >
                              <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                              <span>{nations[nid]?.code ?? nid}</span>
                              {pot.seedValues?.[nid] && (
                                <span className="font-mono-num text-[9px] text-[#8c95b2]">
                                  {pot.seedValues[nid]}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {isTwoLegTiesView ? (
                  <KnockoutTiesTable
                    groups={displayGroups}
                    byeTeamIds={displayByes}
                    nations={nations}
                    year={t.year}
                    competitionType={t.type}
                    confederation={zone.confederation}
                    selectedMatchId={editingMatchId}
                    onInspectNation={onInspectNation}
                    onSelectMatch={openMatchEditor}
                    qualifiedIds={!inspectedEntry ? zone.qualifiedIds : undefined}
                    swapMode={qualSwapMode && !inspectedEntry}
                    swapSource={qualSwapSource}
                    onSwapSelect={(slot) => {
                      if (!qualSwapSource) {
                        setQualSwapSource(slot);
                      } else if (qualSwapSource.nationId === slot.nationId) {
                        setQualSwapSource(null);
                      } else {
                        setEditingMatchId(null);
                        onSwapQualTeams(safeZoneIdx, qualSwapSource, slot);
                        setQualSwapSource(null);
                      }
                    }}
                  />
                ) : (() => {
                  const maxQualGroupSize = Math.max(0, ...displayGroups.map((g) => g.nationIds.length));
                  const qualGroupsGridClass = showGroupFixtures
                    ? 'grid grid-cols-1 gap-3.5'
                    : maxQualGroupSize <= 4
                      ? 'grid grid-cols-1 gap-3.5 xl:grid-cols-2'
                      : 'grid grid-cols-1 gap-3.5 min-[1650px]:grid-cols-2';
                  return (
                <div
                  className={
                    showGroupFixtures
                      ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]'
                      : 'space-y-3'
                  }
                >
                <div className="min-w-0 space-y-3">
                <div className={qualGroupsGridClass}>
                  {displayGroups.map((group, groupIdx) => {
                    const standings = computeGroupStandings(
                      group,
                      nations,
                      t.year,
                      t.type,
                      zone.confederation
                    );
                    const usesGoalAvg = getEraCompetitionRules(t.type, t.year, zone.confederation).tiebreaker === 'GOAL_AVERAGE';
                    const qualSet = new Set(zone.qualifiedIds);
                    const directCount = zone.directSlots ?? zone.slots;
                    const poBerths = zone.playoffBerths ?? 0;
                    const gCount = Math.max(1, displayGroups.length);
                    const displayedRound = inspectedEntry ? inspectedEntry.round : activeRoundNum;
                    const stType = zone.zoneStageType ?? 'STANDARD';

                    const legacyAfcFinalGroups = displayedRound === 3 &&
                      ['AFC_2006', 'AFC_2010_14', 'AFC_WC_32'].includes(stType);
                    const afcMixedRound = legacyAfcFinalGroups ||
                      (stType === 'AFC_2026' && [3, 4].includes(displayedRound));
                    const cafRunnerRace = stType === 'CAF_2026' && displayedRound === 1;
                    const concacafRunnerRace = stType === 'CONCACAF_2026' && displayedRound === 3;
                    const playoffDestination = cafRunnerRace ? 'Advance to CAF playoff'
                      : concacafRunnerRace ? 'Advance to intercontinental playoff'
                      : legacyAfcFinalGroups ? 'Advance to AFC Round 4 playoff'
                      : afcMixedRound ? `Advance to AFC Round ${displayedRound + 1}` : 'Advance to play-offs';

                    const afcRunnerUpRace = stType === 'AFC_WC_32' && displayedRound === 2 && gCount === 8;
                    let groupDirectCutoff = 1;
                    let groupPlayoffCutoff = 0;
                    let groupIcCutoff = 0;
                    let isBestRunnerUpFormat = false;
                    let groupRuleHint = 'Winner qualifies';

                    if (displayGroups.some(g => g.directSlots !== undefined) || group.playoffSlots !== undefined || group.interconfedPlayoffSlots !== undefined) {
                      groupDirectCutoff = group.directSlots ?? 1;
                      groupPlayoffCutoff = groupDirectCutoff + (group.playoffSlots ?? 0);
                      groupIcCutoff = groupPlayoffCutoff + (group.interconfedPlayoffSlots ?? 0);
                      groupRuleHint =
                        group.ruleHint ??
                        (groupDirectCutoff >= 2 ? `Top ${groupDirectCutoff} qualify` : 'Winner qualifies');
                    } else if (
                      (stType === 'UEFA_2026' || stType === 'UEFA_WC_32' || stType === 'EURO_PLAYOFF_16') &&
                      displayedRound === 1
                    ) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st direct · 2nd Play-Off';
                    } else if (stType === 'EURO_PLAYOFF_24' && displayedRound === 1) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 3;
                      groupRuleHint = 'Top 2 direct · 3rd/UNL PO';
                    } else if (stType === 'ASIAN_R2_R3' && displayedRound === 1) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st/Top 2nds Direct · Rest R3';
                    } else if (stType === 'ASIAN_MULTI_24' && displayedRound === 2) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 0;
                      groupRuleHint = 'Top Direct · Rest to R3';
                    } else if (stType === 'GOLD_2023_PATHS' && displayedRound === 1) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 3;
                      groupRuleHint = '1st/Top 2nds Direct · Prelims';
                    } else if (stType === 'CAF_2026' && displayedRound === 1) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st direct · Best 2nds PO';
                    } else if (
                      (stType === 'AFC_2010_14' && displayedRound === 2) ||
                      (stType === 'AFC_2026' && displayedRound === 2) ||
                      (stType === 'CONCACAF_2026' && displayedRound === 2) ||
                      (stType === 'OFC_2026' && displayedRound === 3) ||
                      (stType === 'AFC_WC_32' && displayedRound === 2)
                    ) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 0;
                      groupRuleHint = 'Top 2 to Next Round';
                      if (afcRunnerUpRace) {
                        groupDirectCutoff = 1;
                        groupPlayoffCutoff = 2;
                        groupRuleHint = 'Group winners and four best runners-up advance';
                      }
                    } else if (legacyAfcFinalGroups) {
                      groupDirectCutoff = stType === 'AFC_WC_32' ? Math.max(1, Math.floor(directCount / 2)) : 2;
                      groupPlayoffCutoff = groupDirectCutoff + 1;
                      groupRuleHint = `Top ${groupDirectCutoff} qualify for World Cup · Next place to AFC Round 4 playoff`;
                    } else if (stType === 'AFC_2026' && displayedRound === 3) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 4;
                      groupRuleHint = 'Top 2 direct · 3rd–4th R4';
                    } else if (stType === 'AFC_2026' && displayedRound === 4) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st qualifies for World Cup · 2nd to AFC Round 5';
                    } else if (stType === 'CONCACAF_2026' && displayedRound === 3) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st direct · Best 2nds PO';
                    } else if (stType === 'CONMEBOL_1986' && displayedRound === 1) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st direct · 2nd to Play-Off';
                    } else if (stType === 'CONCACAF_1994' && displayedRound === totalRoundNum - 1) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 0;
                      groupRuleHint = 'Top 2 to Final 4 Group';
                    } else if (stType === 'AFC_1994' && displayedRound === 2) {
                      const dSlots = Math.max(1, directCount);
                      groupDirectCutoff = dSlots;
                      groupPlayoffCutoff = poBerths > 0 ? dSlots + poBerths : 0;
                      groupRuleHint = `Top ${dSlots} qualify${poBerths > 0 ? ` + ${poBerths} PO` : ''}`;
                    } else if (
                      (stType === 'CAF_KO_4ROUND' ||
                        stType === 'CAF_KO_FINAL_GROUP' ||
                        (stType === 'CAF_1990' && zone.isKnockoutTies) ||
                        (stType === 'AFC_1986' && displayedRound >= 2)) &&
                      (zone.groups.length > 0 && zone.groups[0].nationIds.length === 2)
                    ) {
                      groupDirectCutoff = 1;
                      groupRuleHint =
                        displayedRound >= totalRoundNum
                          ? 'Two-Legged Final · Winner qualifies'
                          : 'Two-Legged Tie · Winner advances';
                    } else if (isTwoLegTiesView || totalRoundNum > displayedRound) {
                      groupDirectCutoff = 1;
                      groupRuleHint = 'Winner advances';
                    } else {
                      const perGroupDirect = directCount / gCount;
                      groupDirectCutoff = perGroupDirect >= 1 ? Math.floor(perGroupDirect) : 1;
                      const remDirect = directCount > gCount ? directCount % gCount : 0;
                      const hasBestRunnerUpRace = poBerths === 0 && remDirect > 0;
                      isBestRunnerUpFormat = hasBestRunnerUpRace;
                      groupPlayoffCutoff =
                        poBerths > 0 || hasBestRunnerUpRace
                          ? Math.ceil((directCount + poBerths) / gCount)
                          : 0;
                      if (groupDirectCutoff >= 2 && poBerths > 0) {
                        groupRuleHint = `Top ${groupDirectCutoff} qualify · +PO`;
                      } else if (groupDirectCutoff >= 2 && hasBestRunnerUpRace) {
                        groupRuleHint = `Top ${groupDirectCutoff} qualify · +${remDirect} Best RU`;
                      } else if (groupDirectCutoff >= 2) {
                        groupRuleHint = `Top ${groupDirectCutoff} qualify`;
                      } else if (poBerths > 0 && groupPlayoffCutoff >= 2) {
                        groupRuleHint = `1st direct · Play-Off race`;
                      } else if (hasBestRunnerUpRace) {
                        groupRuleHint = `1st direct · ${remDirect} Best Runner-Up${remDirect > 1 ? 's' : ''}`;
                      } else {
                        groupRuleHint = `${directCount} direct${poBerths > 0 ? ` + ${poBerths} PO` : ''}`;
                      }
                    }

                    // Compute UNL playoff qualifiers (outside direct/playoff spots) globally across all UEFA groups once group stage is done
                    const unlPoSet = new Set<string>();
                    const allZoneGroupsDone = displayGroups.every((zg) => zg.matches.every((zm) => zm.played));
                    if (
                      zone.confederation === 'UEFA' &&
                      t.linkedNationsLeague &&
                      !state.settings.disableNationsLeague &&
                      displayedRound === 1 &&
                      allZoneGroupsDone
                    ) {
                      if (zone.unlPlayoffIds && zone.unlPlayoffIds.length > 0) {
                        for (const uid of zone.unlPlayoffIds) unlPoSet.add(uid);
                      } else {
                        const uefaRanked = new Map<string, number>();
                        for (const zg of displayGroups) {
                          const zst = computeGroupStandings(zg, nations, t.year, t.type, zone.confederation);
                          zst.forEach((zr, zIdx) => uefaRanked.set(zr.nationId, zIdx + 1));
                        }
                        const unl = t.linkedNationsLeague;
                        const unlCandidates = [
                          ...(unl.leagueGroupWinners?.A ?? []),
                          ...(unl.leagueGroupWinners?.B ?? []),
                          ...(unl.leagueGroupWinners?.C ?? []),
                          ...(unl.leagueGroupWinners?.D ?? []),
                          ...(unl.overallRanking ?? []),
                        ];
                        const unlQuota =
                          stType === 'EURO_PLAYOFF_24'
                            ? gCount >= 10 && directCount >= 24
                              ? 16
                              : 12
                            : Math.max(gCount <= 12 ? 4 : 0, 16 - gCount);
                        const seen = new Set<string>();
                        for (const uid of unlCandidates) {
                          if (unlPoSet.size >= unlQuota) break;
                          if (seen.has(uid) || !nations[uid]?.active) continue;
                          seen.add(uid);
                          const pos = uefaRanked.get(uid);
                          if (
                            pos !== undefined &&
                            pos > groupDirectCutoff &&
                            (stType === 'EURO_PLAYOFF_24' || pos > groupPlayoffCutoff)
                          ) {
                            unlPoSet.add(uid);
                          }
                        }
                      }
                    }

                    const groupDone = group.matches.every((m) => m.played);
                    const ptsPerWin = getEraCompetitionRules(t.type, t.year, zone.confederation).pointsPerWin;
                    const maxPtsByTeam = new Map<string, number>();
                    for (const row of standings) {
                      const rem = group.matches.filter(
                        (m) => !m.played && (m.homeId === row.nationId || m.awayId === row.nationId)
                      ).length;
                      maxPtsByTeam.set(row.nationId, row.points + rem * ptsPerWin);
                    }
                    const isClinchedForTop = (nationId: string, idx: number, cutoff: number): boolean => {
                      if (idx >= cutoff) return false;
                      if (groupDone) return true;
                      const myPts = standings[idx]?.points ?? 0;
                      const challengers = standings.filter(
                        (o, j) => j !== idx && (maxPtsByTeam.get(o.nationId) ?? 0) >= myPts
                      ).length;
                      return challengers < cutoff;
                    };

                    const bestRunnerUpSlots = isBestRunnerUpFormat ? directCount % gCount : 0;
                    const bestRunnerUpSet = new Set<string>();
                    if (isBestRunnerUpFormat && allZoneGroupsDone) {
                      const ruRows: { nationId: string; points: number; gd: number; gf: number }[] = [];
                      for (const zg of displayGroups) {
                        const zst = computeGroupStandings(zg, nations, t.year, t.type, zone.confederation);
                        const row = zst[groupDirectCutoff];
                        if (row) ruRows.push({ nationId: row.nationId, points: row.points, gd: row.gd, gf: row.gf });
                      }
                      ruRows.sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
                      ruRows.slice(0, bestRunnerUpSlots).forEach((r) => bestRunnerUpSet.add(r.nationId));
                    }

                    const directQualifiesForFinals = afcMixedRound ||
                      displayedRound >= totalRoundNum ||
                      (displayedRound === 1 &&
                        (stType === 'UEFA_2026' ||
                          stType === 'UEFA_WC_32' ||
                          stType === 'EURO_PLAYOFF_16' ||
                          stType === 'EURO_PLAYOFF_24' ||
                          stType === 'CAF_2026'));

                    const qualAnnotations: LegendAnnotation[] = [
                      {
                        kind: 'DIRECT',
                        text: directQualifiesForFinals
                          ? `Qualification for ${t.year} ${COMPETITION_META[t.type].shortLabel}`
                          : 'Advance to Next Round',
                      },
                    ];
                    if (groupPlayoffCutoff > groupDirectCutoff) {
                      if ((cafRunnerRace || concacafRunnerRace) && !allZoneGroupsDone) {
                        qualAnnotations.push({kind: 'BUBBLE', text: 'Best runner-up race'});
                      } else if (afcRunnerUpRace) {
                        qualAnnotations.push({kind: 'BUBBLE', text: 'Four best runners-up advance'});
                      } else if (isBestRunnerUpFormat) {
                        qualAnnotations.push({ kind: 'BUBBLE', text: `Best Runners-Up Race (Top ${bestRunnerUpSlots})` });
                      } else {
                        qualAnnotations.push({ kind: 'PLAYOFF', text: playoffDestination });
                      }
                    }
                    if (unlPoSet.size > 0) {
                      qualAnnotations.push({
                        kind: 'UNL_PLAYOFF',
                        text: 'Advance to Play-offs via Nations League',
                      });
                    }
                    if (groupIcCutoff > groupPlayoffCutoff) {
                      qualAnnotations.push({ kind: 'BUBBLE', text: 'Inter-confederation Play-offs' });
                    }

                    const playoffRunners = allZoneGroupsDone && cafRunnerRace
                      ? new Set(computeNormalizedPlaceRanking(displayGroups, 1, nations, t.year, t.type, zone.confederation).slice(0, 4))
                      : allZoneGroupsDone && concacafRunnerRace
                        ? new Set(extractZoneSlotOutcomes({...zone, groups: displayGroups}, nations, t.year, t.type).icPoIds) : undefined;
                    const afcAdvancers = afcRunnerUpRace && allZoneGroupsDone
                      ? new Set(afcThirdRoundEntrants(displayGroups, nations, t.year, t.type)) : undefined;
                    const getQualOutcome = (nationId: string, idx: number): GroupRowOutcome => {
                      if ((cafRunnerRace || concacafRunnerRace) && idx === 1) {
                        if (playoffRunners) return playoffRunners.has(nationId)
                          ? {kind: 'PLAYOFF', label: playoffDestination} : {kind: 'NONE', label: ''};
                        return {kind: 'BUBBLE', label: 'Best runner-up race'};
                      }
                      if (afcRunnerUpRace && t.year===2022 && nationId==='qatar') return {kind:'NONE',label:'Already qualified as World Cup host'};
                      if (afcRunnerUpRace && idx === 1) {
                        if (afcAdvancers) return afcAdvancers.has(nationId)
                          ? {kind: 'DIRECT', label: 'Advance to AFC Round 3 as best runner-up'}
                          : {kind: 'NONE', label: ''};
                        return {kind: 'BUBBLE', label: 'Best runner-up race'};
                      }
                      if (groupDone && displayedRound===1 && zone.playoffExclusions?.length && zone.zoneStageType==='UEFA_WC_32') {
                        const blocked=zone.playoffExclusions;
                        if(idx===0 && blocked.includes(nationId)) return {kind:'NONE',label:'Suspended before the finals'};
                        if(blocked.includes(standings[0]?.nationId) && idx===1) return {kind:'DIRECT',label:'Qualified in place of suspended group winner'};
                        if(blocked.includes(standings[0]?.nationId) && idx===2) return {kind:'PLAYOFF',label:'Playoff berth passed down after suspension'};
                        if(blocked.includes(nationId) && idx===1) return {kind:'PLAYOFF',label:'Playoff draw · opponent advances by walkover'};
                      }
                      if (zone.finalsExcludedIds?.includes(nationId)) return {kind:'NONE', label:'Suspended from finals'};
                      const excludedAhead = standings.slice(0,idx).filter(r=>zone.finalsExcludedIds?.includes(r.nationId));
                      if (groupDone && idx >= groupDirectCutoff && idx-excludedAhead.length < groupDirectCutoff)
                        return {kind:'DIRECT',label:'Qualified in place of '+excludedAhead.map(r=>nations[r.nationId]?.name).join(', ')+' (finals suspension)'};
                      if (zone.finalsExcludedIds?.length) idx -= standings.slice(0,idx).filter(r=>zone.finalsExcludedIds!.includes(r.nationId)).length;
                      const inQualSpot =
                        !afcMixedRound && !inspectedEntry && qualSet.size > 0
                          ? qualSet.has(nationId)
                          : isClinchedForTop(nationId, idx, groupDirectCutoff);
                      if (inQualSpot) {
                        return {
                          kind: 'DIRECT',
                          label: directQualifiesForFinals
                            ? `Qualification for ${t.year} ${COMPETITION_META[t.type].shortLabel}`
                            : 'Advance to next round',
                        };
                      }
                      if (
                        groupPlayoffCutoff > groupDirectCutoff &&
                        idx >= groupDirectCutoff &&
                        isClinchedForTop(nationId, idx, groupPlayoffCutoff)
                      ) {
                        if (isBestRunnerUpFormat) {
                          if (allZoneGroupsDone) {
                            return bestRunnerUpSet.has(nationId)
                              ? { kind: 'DIRECT', label: `Best Runner-Up (${t.year} ${COMPETITION_META[t.type].shortLabel})` }
                              : { kind: 'NONE', label: '' };
                          }
                          return { kind: 'BUBBLE', label: 'Best runner-up race' };
                        }
                        return { kind: 'PLAYOFF', label: playoffDestination };
                      }
                      if (unlPoSet.has(nationId)) {
                        return {
                          kind: 'UNL_PLAYOFF',
                          label: 'Advance to play-offs via Nations League',
                        };
                      }
                      if (
                        groupIcCutoff > groupPlayoffCutoff &&
                        idx >= groupPlayoffCutoff &&
                        isClinchedForTop(nationId, idx, groupIcCutoff)
                      ) {
                        return { kind: 'BUBBLE', label: 'Inter-confederation play-offs' };
                      }
                      return { kind: 'NONE', label: '' };
                    };

                    return (
                      <div key={group.name} className="space-y-0">
                        {group.nationIds.filter(id=>zone.finalsExcludedIds?.includes(id)).map(id=><p key={id} className="p-2 text-xs text-red-400">{nations[id]?.name} · Suspended from finals. The next eligible finisher takes its place.</p>)}
                        <GroupStandingsCard
                          title={`${zone.name} — ${group.name}`}
                          ruleHint={`${zone.formatLabel ? `${zone.formatLabel} · ` : ''}${groupRuleHint}`}
                          group={group}
                          nations={nations}
                          year={t.year}
                          competitionType={t.type}
                          confederation={zone.confederation}
                          usesGoalAvg={usesGoalAvg}
                          getRowOutcome={(nid, idx) => getQualOutcome(nid, idx)}
                          annotations={qualAnnotations}
                          colSpanFull={displayGroups.length === 1}
                          selectedMatchId={editingMatchId}
                          onSelectMatch={openMatchEditor}
                          selectedNationId={
                            qualSwapMode &&
                            !inspectedEntry &&
                            qualSwapSource?.kind === 'GROUP' &&
                            qualSwapSource.groupIndex === groupIdx
                              ? qualSwapSource.nationId
                              : null
                          }
                          onClickNation={(nationId) => {
                            if (qualSwapMode && !inspectedEntry) {
                              const clicked: QualSwapSlot = {
                                kind: 'GROUP',
                                groupIndex: groupIdx,
                                nationId,
                              };
                              if (!qualSwapSource) {
                                setQualSwapSource(clicked);
                              } else if (qualSwapSource.nationId === clicked.nationId) {
                                setQualSwapSource(null);
                              } else {
                                setEditingMatchId(null);
                                onSwapQualTeams(safeZoneIdx, qualSwapSource, clicked);
                                setQualSwapSource(null);
                              }
                              return;
                            }
                            onInspectNation(nationId);
                          }}
                        />

                        <div className="flex items-center justify-between rounded-b-lg border-x border-b border-[#2a3147] bg-[#141724]/40 px-3 py-1.5 text-[10px]">
                          <span className="font-mono-num text-[#707999]">
                            {group.matches.filter((m) => m.played).length}/{group.matches.length} Played
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQualFixtureGroup(group.name);
                              setShowGroupFixtures(true);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[#9b82ff] hover:text-white"
                          >
                            <Eye className="h-3 w-3" />
                            {showGroupFixtures && qualFixtureGroup === group.name ? 'Viewing Fixtures' : 'Fixtures'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!displayGroups.some(g => g.directSlots !== undefined || g.interconfedPlayoffSlots !== undefined) && !isTwoLegTiesView && displayGroups.length >= 3 && (() => {
                  const stType = zone.zoneStageType ?? 'STANDARD';
                  const directCount = zone.directSlots ?? zone.slots;
                  const poBerths = zone.playoffBerths ?? 0;
                  const gCount = displayGroups.length;
                  const displayedRound = inspectedEntry ? inspectedEntry.round : activeRoundNum;
                  const totalRoundNum = zone.totalRounds ?? 1;

                  let posIdx: number | null = null;
                  let title = '';
                  let directCut = 0;
                  let poCut = 0;
                  let directLbl = `Qualify for ${t.year} ${COMPETITION_META[t.type].shortLabel}`;
                  let poLbl = 'Advance to play-offs';

                  if (stType === 'EURO_PLAYOFF_24' && displayedRound === 1 && gCount === 9 && directCount >= 22) {
                    posIdx = 2;
                    title = 'Ranking of Third-Placed Teams';
                    const remAfterTop2 = Math.max(1, directCount - gCount * 2);
                    directCut = Math.max(0, 2 * remAfterTop2 - gCount);
                    const tieCnt = Math.max(1, directCount - gCount * 2 - directCut);
                    poCut = Math.min(gCount, directCut + tieCnt * 2);
                  } else if (stType === 'EURO_PLAYOFF_16' && displayedRound === 1) {
                    posIdx = 1;
                    title = 'Ranking of Second-Placed Teams';
                    const remAfterWinners = Math.max(1, directCount - gCount);
                    directCut = Math.max(0, 2 * remAfterWinners - gCount);
                    const tieCnt = Math.max(1, directCount - gCount - directCut);
                    poCut = Math.min(gCount, directCut + tieCnt * 2);
                  } else if (stType === 'UEFA_WC_32' && displayedRound === 1) {
                    posIdx = 1;
                    title = 'Ranking of Second-Placed Teams';
                    const remAfterWinners = Math.max(1, directCount - gCount);
                    if (gCount >= 10 && remAfterWinners <= 4) {
                      directCut = 0;
                      poCut = gCount;
                    } else {
                      directCut = Math.max(0, 2 * remAfterWinners - gCount);
                      const tieCnt = Math.max(1, directCount - gCount - directCut);
                      poCut = Math.min(gCount, directCut + tieCnt * 2);
                    }
                  } else if (stType === 'CAF_2026' && displayedRound === 1) {
                    posIdx = 1;
                    title = 'Ranking of Second-Placed Teams';
                    directCut = 0;
                    poCut = 4;
                    poLbl = 'Advance to CAF play-offs';
                  } else if (stType === 'CONCACAF_2026' && displayedRound === 3) {
                    posIdx = 1;
                    title = 'Ranking of Second-Placed Teams';
                    directCut = 0;
                    poCut = 2;
                    poLbl = 'Advance to Inter-Confed play-offs';
                  } else if (stType === 'ASIAN_R2_R3' && displayedRound === 1) {
                    posIdx = 1;
                    title = 'Ranking of Second-Placed Teams';
                    directCut = Math.max(0, directCount - gCount);
                    poCut = gCount;
                    poLbl = 'Advance to Round 3';
                  } else if (
                    displayedRound >= totalRoundNum &&
                    poBerths === 0 &&
                    directCount > gCount &&
                    directCount % gCount > 0 &&
                    stType !== 'UEFA_2026' &&
                    stType !== 'UEFA_WC_32' &&
                    stType !== 'EURO_PLAYOFF_16' &&
                    stType !== 'EURO_PLAYOFF_24'
                  ) {
                    posIdx = Math.floor(directCount / gCount);
                    title = posIdx === 1 ? 'Ranking of Second-Placed Teams' : 'Ranking of Third-Placed Teams';
                    directCut = directCount % gCount;
                    poCut = directCut;
                  }

                  if (posIdx === null) return null;
                  const { rows, hasUnequalGroups, minGroupSize } = buildCrossGroupRankingRows(
                    displayGroups,
                    posIdx,
                    nations,
                    t.year,
                    t.type,
                    zone.confederation,
                    true
                  );
                  if (rows.length === 0) return null;
                  return (
                    <CrossGroupRankingTable
                      title={title}
                      subtitle={
                        hasUnequalGroups
                          ? `Equalized across unequal group sizes: results against teams below #${minGroupSize} are excluded.`
                          : undefined
                      }
                      rows={rows}
                      directCutoff={directCut}
                      playoffCutoff={poCut}
                      directLabel={directLbl}
                      playoffLabel={poLbl}
                      nations={nations}
                      year={t.year}
                      onInspectNation={onInspectNation}
                    />
                  );
                })()}

                {zone.confederation === 'UEFA' &&
                  t.linkedNationsLeague &&
                  !state.settings.disableNationsLeague &&
                  displayGroups.length > 0 && (() => {
                    const unl = t.linkedNationsLeague;
                    const groupRankByTeam = new Map<string, { groupName: string; pos: number; directCut: number; poCut: number }>();
                    for (const grp of displayGroups) {
                      const st = computeGroupStandings(grp, nations, t.year, t.type, zone.confederation);
                      const directTotal = zone.directSlots ?? 0;
                      const dCut = displayGroups.length > 0 && directTotal >= displayGroups.length
                        ? Math.floor(directTotal / displayGroups.length)
                        : 1;
                      const pCut = dCut + 1;
                      st.forEach((row, idx) => {
                        groupRankByTeam.set(row.nationId, {
                          groupName: grp.name.replace(/^Group\s+/i, ''),
                          pos: idx + 1,
                          directCut: dCut,
                          poCut: pCut,
                        });
                      });
                    }
                    const winnerRows: Array<{ league: string; rank: number; id: string }> = [];
                    (['A', 'B', 'C', 'D'] as const).forEach((tier) => {
                      for (const id of unl.leagueGroupWinners[tier] ?? []) {
                        const overallIdx = unl.overallRanking.indexOf(id);
                        winnerRows.push({ league: tier, rank: overallIdx >= 0 ? overallIdx + 1 : winnerRows.length + 1, id });
                      }
                    });
                    if (winnerRows.length === 0) return null;
                    let unlAllocated = 0;
                    const rowMeta = winnerRows.map((w) => {
                      const info = groupRankByTeam.get(w.id);
                      const isDirect = info ? info.pos <= info.directCut : false;
                      const isRunnerUpPo = info ? !isDirect && info.pos <= info.poCut : false;
                      let isUnlPo = false;
                      if (!isDirect && !isRunnerUpPo && unlAllocated < 4) {
                        isUnlPo = true;
                        unlAllocated++;
                      }
                      return { ...w, info, isDirect, isRunnerUpPo, isUnlPo };
                    });
                    return (
                      <div className="rounded-lg border border-indigo-500/30 bg-[#141724] p-3.5 text-xs">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-200">
                            UNL {unl.year} Group Winners Play-Off Pathway
                          </span>
                          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#9ca5c2]">
                            <span><strong className="text-emerald-300">&amp;</strong> Direct qualifier</span>
                            <span><strong className="text-amber-300">&dagger;</strong> Group runner-up play-off</span>
                            <span><strong className="text-sky-300">‡</strong> UNL play-off berth</span>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-[#23293d] text-[10px] uppercase tracking-wider text-[#707999]">
                                <th className="px-2 py-1">UNL</th>
                                <th className="px-2 py-1">Rank</th>
                                <th className="px-2 py-1">Team</th>
                                <th className="px-2 py-1">Qual. Group</th>
                                <th className="px-2 py-1">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rowMeta.map((r) => (
                                <tr
                                  key={r.id}
                                  className={`border-b border-[#1c2133] ${
                                    r.isDirect
                                      ? 'bg-emerald-500/10'
                                      : r.isRunnerUpPo
                                        ? 'bg-amber-500/10'
                                        : r.isUnlPo
                                          ? 'bg-sky-500/15'
                                          : ''
                                  }`}
                                >
                                  <td className="px-2 py-1 font-mono-num font-bold text-[#9ca5c2]">{r.league}</td>
                                  <td className="px-2 py-1 font-mono-num text-[#707999]">{r.rank}</td>
                                  <td className="px-2 py-1">
                                    <button
                                      type="button"
                                      onClick={() => onInspectNation(r.id)}
                                      className="inline-flex items-center gap-1.5 font-semibold text-white hover:underline"
                                    >
                                      <NationFlag nation={nations[r.id]} year={t.year} size="xs" />
                                      <span>{nations[r.id]?.name ?? r.id}</span>
                                      {r.isDirect && <span className="text-emerald-300">&amp;</span>}
                                      {r.isRunnerUpPo && <span className="text-amber-300">&dagger;</span>}
                                      {r.isUnlPo && <span className="text-sky-300">‡</span>}
                                    </button>
                                  </td>
                                  <td className="px-2 py-1 font-mono-num text-[#c3cbe0]">
                                    {r.info ? `${r.info.groupName} (#${r.info.pos})` : '—'}
                                  </td>
                                  <td className="px-2 py-1 text-[10px]">
                                    {r.isDirect ? (
                                      <span className="font-semibold text-emerald-300">Qualified directly</span>
                                    ) : r.isRunnerUpPo ? (
                                      <span className="font-semibold text-amber-300">Runner-up play-off</span>
                                    ) : r.isUnlPo ? (
                                      <span className="font-semibold text-sky-300">UNL Play-off spot</span>
                                    ) : (
                                      <span className="text-[#707999]">Not needed / Eliminated</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {showGroupFixtures && (
                  <GroupFixturesPanel
                    title={`${zone.name} Fixtures`}
                    groups={displayGroups}
                    selectedGroup={qualFixtureGroup}
                    onSelectGroup={setQualFixtureGroup}
                    matchFilter={qualMatchFilter}
                    onChangeMatchFilter={setQualMatchFilter}
                    onHide={() => setShowGroupFixtures(false)}
                    nations={nations}
                    year={t.year}
                    editingMatchId={editingMatchId}
                    onSelectMatch={openMatchEditor}
                  />
                )}
                </div>
                );
                })()}
              </div>
            );
          })()}
        </div>
      )}

      {/* 2. GROUP STAGE */}
      {activeSubTab === 'GROUPS' && t.groups.length > 0 && (() => {
        const hasFirstStage = Boolean(t.firstStageGroups && t.firstStageGroups.length > 0);
        const showingFirstStage = hasFirstStage && inspectFirstStage;
        const displayedGroups = showingFirstStage ? t.firstStageGroups! : t.groups;
        const hasLeagueTiers = displayedGroups.some((g) => Boolean(g.leagueTier));
        const leagueTierCounts: Record<'A' | 'B' | 'C' | 'D', number> = {
          A: displayedGroups.filter((g) => g.leagueTier === 'A').length,
          B: displayedGroups.filter((g) => g.leagueTier === 'B').length,
          C: displayedGroups.filter((g) => g.leagueTier === 'C').length,
          D: displayedGroups.filter((g) => g.leagueTier === 'D').length,
        };
        const indexedGroups = displayedGroups
          .map((group, origIdx) => ({ group, origIdx }))
          .filter(
            ({ group }) =>
              !hasLeagueTiers ||
              activeLeagueTier === 'ALL' ||
              group.leagueTier === activeLeagueTier
          );
        const unlSummary =
          hasLeagueTiers && !showingFirstStage && allGroupsDone
            ? t.nationsLeagueStandings ?? computeNationsLeagueStandings(t, nations)
            : null;
        return (
        <div className="space-y-3">
          {hasFirstStage && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a3147] bg-[#181c2b] px-3.5 py-2 text-xs">
              <span className="font-semibold text-amber-300">
                {t.secondStageLabel ?? 'Second Group Stage'}
              </span>
              <div className="flex rounded border border-[#2a3147] bg-[#0f1119] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInspectFirstStage(true)}
                  className={`rounded px-2.5 py-1 transition ${
                    showingFirstStage ? 'bg-[#7c5cff] text-white' : 'text-[#8c95b2] hover:text-white'
                  }`}
                >
                  First Round Groups ({t.firstStageGroups!.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectFirstStage(false)}
                  className={`rounded px-2.5 py-1 transition ${
                    !showingFirstStage ? 'bg-amber-500 text-slate-950' : 'text-[#8c95b2] hover:text-white'
                  }`}
                >
                  {t.finalsFormat === 'FINAL_GROUP_STAGE' ? 'Final Round-Robin Group' : `Second Stage (${t.groups.length})`}
                </button>
              </div>
            </div>
          )}

          {(t.finalsDrawPots?.length || t.finalsDrawMethodLabel || (!showingFirstStage && t.knockoutMatches.length === 0)) && (
            <div className="space-y-2 rounded-lg border border-[#2a3147] bg-[#181c2b] px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#c3cbe0]">
                  {t.finalsDrawMethodLabel ?? 'Finals Group Draw'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {t.finalsDrawPots && t.finalsDrawPots.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowFinalsPots((v) => !v)}
                      className="rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white"
                    >
                      {showFinalsPots
                        ? 'Hide Finals Pots'
                        : `View Finals Draw Pots (${t.finalsDrawPots.length})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowGroupFixtures((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                      !showGroupFixtures
                        ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-[#d8ceff]'
                        : 'border-[#2a3147] bg-[#141724] text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white'
                    }`}
                  >
                    {showGroupFixtures ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        Hide Fixtures
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        Show Fixtures
                      </>
                    )}
                  </button>
                  {!showingFirstStage && t.knockoutMatches.length === 0 && t.groups.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setFinalsSwapMode((v) => !v);
                          setFinalsSwapSource(null);
                          setConfirmFinalsRedraw(false);
                        }}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                          finalsSwapMode
                            ? 'border-[#7c5cff] bg-[#7c5cff] text-white'
                            : 'border-[#2a3147] bg-[#141724] text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white'
                        }`}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        {finalsSwapMode ? 'Done Swapping' : 'Swap Teams'}
                      </button>
                      {confirmFinalsRedraw ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMatchId(null);
                            setFinalsSwapMode(false);
                            setFinalsSwapSource(null);
                            setConfirmFinalsRedraw(false);
                            onRedrawFinalsGroups();
                          }}
                          onBlur={() => setConfirmFinalsRedraw(false)}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                        >
                          <Shuffle className="h-3 w-3" />
                          Confirm Redraw
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const hasPlayed = t.groups.some((g) => g.matches.some((m) => m.played));
                            if (hasPlayed) {
                              setConfirmFinalsRedraw(true);
                              return;
                            }
                            setEditingMatchId(null);
                            setFinalsSwapMode(false);
                            setFinalsSwapSource(null);
                            onRedrawFinalsGroups();
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:border-amber-400/60 hover:text-amber-200"
                        >
                          <Shuffle className="h-3 w-3" />
                          Redraw Groups
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {finalsSwapMode && !showingFirstStage && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#7c5cff]/50 bg-[#7c5cff]/10 px-3 py-1.5 text-[11px] text-[#e6e9f2]">
                  {finalsSwapSource ? (
                    <span className="flex items-center gap-1.5">
                      <span>Selected</span>
                      <NationFlag nation={nations[finalsSwapSource.nationId]} year={t.year} size="xs" />
                      <strong className="text-white">
                        {nations[finalsSwapSource.nationId]?.name ?? finalsSwapSource.nationId}
                      </strong>
                      <span className="text-[#c3cbe0]">— click any team in another Finals group to swap</span>
                    </span>
                  ) : (
                    <span>
                      Swap Mode — click any team in a Finals group, then click another team to swap them
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFinalsSwapMode(false);
                      setFinalsSwapSource(null);
                    }}
                    className="rounded border border-[#2a3147] bg-[#181c2b] px-2 py-0.5 text-[10px] font-semibold text-[#c3cbe0] hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {showFinalsPots && t.finalsDrawPots && (
                <div className="grid gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
                  {t.finalsDrawPots.map((pot) => (
                    <div key={pot.potNumber} className="rounded border border-[#23293d] bg-[#141724] p-2.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <span>{pot.label}</span>
                        {pot.seedMetricLabel && (
                          <span className="font-normal text-[9px] text-[#8c95b2]">{pot.seedMetricLabel}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {pot.nationIds.map((nid) => (
                          <span
                            key={nid}
                            className="inline-flex items-center gap-1 rounded bg-[#0f1119] px-1.5 py-0.5 text-[10px] font-medium text-[#e6e9f2]"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.code ?? nid}</span>
                            {pot.seedValues?.[nid] && (
                              <span className="font-mono-num text-[9px] text-[#8c95b2]">
                                {pot.seedValues[nid]}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasLeagueTiers && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['A', 'B', 'C', 'D'] as const).map((tier) => {
                  const cnt = leagueTierCounts[tier];
                  if (cnt === 0) return null;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setActiveLeagueTier(tier)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                        activeLeagueTier === tier
                          ? 'border-[#7c5cff] bg-[#7c5cff] text-white'
                          : 'border-[#2a3147] bg-[#181c2b] text-[#c3cbe0] hover:border-[#7c5cff]/60 hover:text-white'
                      }`}
                    >
                      League {tier} ({cnt})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setActiveLeagueTier('ALL')}
                  className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                    activeLeagueTier === 'ALL'
                      ? 'border-[#7c5cff] bg-[#7c5cff] text-white'
                      : 'border-[#2a3147] bg-[#181c2b] text-[#c3cbe0] hover:border-[#7c5cff]/60 hover:text-white'
                  }`}
                >
                  All Leagues ({displayedGroups.length})
                </button>
              </div>

              {unlSummary && (() => {
                const promotedSet = new Set(unlSummary.promotedIds);
                const relegatedSet = new Set(unlSummary.relegatedIds);
                return (
                <div className="space-y-3">
                  <div className="grid gap-3 rounded-lg border border-indigo-500/35 bg-[#151a2e] p-3.5 text-xs md:grid-cols-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        Promoted Next Cycle ({unlSummary.promotedIds.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {unlSummary.promotedIds.map((nid) => (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onInspectNation(nid)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-[#141724] px-2 py-0.5 text-[11px] font-semibold text-emerald-200 hover:border-emerald-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.name ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                        Relegated Next Cycle ({unlSummary.relegatedIds.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {unlSummary.relegatedIds.map((nid) => (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onInspectNation(nid)}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-[#141724] px-2 py-0.5 text-[11px] font-semibold text-rose-200 hover:border-rose-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.name ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                        Group Winners (Euro/WC Play-Off Priority)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ...unlSummary.leagueGroupWinners.A,
                          ...unlSummary.leagueGroupWinners.B,
                          ...unlSummary.leagueGroupWinners.C,
                          ...unlSummary.leagueGroupWinners.D,
                        ].map((nid) => (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onInspectNation(nid)}
                            className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-[#141724] px-2 py-0.5 text-[11px] font-semibold text-indigo-100 hover:border-indigo-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.code ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#2a3147] bg-[#141724] p-3.5 text-xs">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#c3cbe0]">
                      Overall UNL Ranking (Leagues A–D)
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                      {(['A', 'B', 'C', 'D'] as const).map((tier) => {
                        const tierGroupNations = new Set(
                          displayedGroups
                            .filter((g) => g.leagueTier === tier)
                            .flatMap((g) => g.nationIds)
                        );
                        const members = unlSummary.overallRanking.filter((nid) =>
                          tierGroupNations.has(nid)
                        );
                        if (members.length === 0) return null;
                        return (
                          <div key={tier} className="rounded border border-[#23293d] bg-[#101320] p-2">
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                              League {tier}
                            </div>
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-[#23293d] text-[9px] uppercase text-[#707999]">
                                  <th className="py-0.5">Rnk</th>
                                  <th className="py-0.5">Team</th>
                                  <th className="py-0.5 text-right">P/R</th>
                                </tr>
                              </thead>
                              <tbody>
                                {members.map((nid) => {
                                  const overallRank = unlSummary.overallRanking.indexOf(nid) + 1;
                                  const isProm = promotedSet.has(nid);
                                  const isRel = relegatedSet.has(nid);
                                  return (
                                    <tr key={nid} className="border-b border-[#181c2b] last:border-b-0">
                                      <td className="py-0.5 font-mono-num text-[#707999]">{overallRank}</td>
                                      <td className="py-0.5">
                                        <button
                                          type="button"
                                          onClick={() => onInspectNation(nid)}
                                          className="inline-flex items-center gap-1 text-white hover:underline"
                                        >
                                          <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                                          <span className="truncate">{nations[nid]?.name ?? nid}</span>
                                        </button>
                                      </td>
                                      <td className="py-0.5 text-right font-bold">
                                        {isProm ? (
                                          <span className="text-emerald-400">▲</span>
                                        ) : isRel ? (
                                          <span className="text-rose-400">▼</span>
                                        ) : (
                                          <span className="text-[#4a5270]">—</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                );
              })()}
            </div>
          )}

          {(() => {
            const finalsGcnt = displayedGroups.length;
            const finalsFmt = t.finalsFormat ?? 'STANDARD_GROUPS';
            const finalsInSecondStage = hasFirstStage && !showingFirstStage;
            const finalsIsLeagueTier = Boolean(displayedGroups[0]?.leagueTier);
            const finalsThirdQuota =
              !finalsInSecondStage &&
              !finalsIsLeagueTier &&
              finalsFmt !== 'SECOND_GROUP_STAGE_4X3' &&
              finalsFmt !== 'SWISS_LEAGUE'
                ? finalsGcnt === 12
                  ? 8
                  : finalsGcnt === 6
                    ? 4
                    : finalsGcnt === 3
                      ? 2
                      : 0
                : 0;
            const finalsThirdTable =
              finalsThirdQuota > 0
                ? buildCrossGroupRankingRows(displayedGroups, 2, nations, t.year, t.type, undefined, false)
                : { rows: [], hasUnequalGroups: false, minGroupSize: 0 };
            const finalsAllGroupsDone = displayedGroups.every((g) => g.matches.every((m) => m.played));
            const finalsAdvancingThirdIds = new Set(
              finalsThirdTable.rows.slice(0, finalsThirdQuota).map((r) => r.nationId)
            );
            const maxFinalsGroupSize = Math.max(0, ...displayedGroups.map((g) => g.nationIds.length));
            const finalsGroupsGridClass = showGroupFixtures
              ? 'grid grid-cols-1 gap-3.5'
              : maxFinalsGroupSize <= 4
                ? 'grid grid-cols-1 gap-3.5 xl:grid-cols-2'
                : 'grid grid-cols-1 gap-3.5 min-[1650px]:grid-cols-2';
            return (
              <div
                className={
                  showGroupFixtures
                    ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]'
                    : 'space-y-3'
                }
              >
              <div className="min-w-0 space-y-3">
          <div className={finalsGroupsGridClass}>
          {indexedGroups.map(({ group, origIdx: fGroupIdx }) => {
            const standings = computeGroupStandings(group, nations, t.year, t.type);
            const usesGoalAvg = getEraCompetitionRules(t.type, t.year).tiebreaker === 'GOAL_AVERAGE';
            const gCnt = displayedGroups.length;
            const fmt = t.finalsFormat ?? 'STANDARD_GROUPS';
            const inSecondStage = hasFirstStage && !showingFirstStage;
            const hasThirdAdvance = finalsThirdQuota > 0;
            const singleTableCrown = isSingleTableTournament(t);
            const isCopa2x5 =
              t.type === 'COPA_AMERICA' && gCnt === 2 && (group.nationIds.length ?? 0) >= 5;
            const tier = group.leagueTier;
            const isTierRelegationZone = Boolean(
              tier && tier !== 'D' && !singleTableCrown
            );
            const advanceSpots = tier
              ? tier === 'A' && (t.leagueFormatYear ?? t.year) >= 2025
                ? 2
                : 1
              : isCopa2x5
                ? 4
                : singleTableCrown ||
                    fmt === 'WINNERS_ONLY_SF' ||
                    fmt === 'FINAL_GROUP_STAGE' ||
                    (inSecondStage && fmt === 'SECOND_GROUP_STAGE_4X3')
                  ? 1
                  : 2;
            const isUnlModern = Boolean(tier && (t.leagueFormatYear ?? t.year) >= 2025);
            const advLabel = tier
              ? tier === 'A'
                ? isUnlModern
                  ? 'Top 2 to QF · 3rd PO · 4th Rel.'
                  : '1st Finals · Last Rel.'
                : tier === 'B'
                  ? isUnlModern
                    ? '1st Prom. · 2nd/3rd PO · 4th Rel.'
                    : '1st Promoted to A · Last Rel.'
                  : tier === 'C'
                    ? isUnlModern
                      ? '1st Prom. · 2nd PO · 4th Rel./PO'
                      : '1st Promoted to B · Bottom Rel.'
                    : isUnlModern
                      ? '1st Promoted to C · 2nd PO'
                      : '1st Promoted to C'
              : isCopa2x5
                ? 'Top 4 to Quarter-Finals'
                : singleTableCrown
                  ? '1st wins trophy'
                  : inSecondStage && fmt === 'FINAL_GROUP_STAGE'
                    ? '1st wins trophy'
                    : inSecondStage && fmt === 'SECOND_GROUP_STAGE_2X4'
                      ? '1st Final · 2nd 3rd-Place'
                      : inSecondStage && fmt === 'SECOND_GROUP_STAGE_4X3'
                        ? '1st to Semi-Finals'
                        : fmt === 'WINNERS_ONLY_SF'
                          ? '1st to Semi-Finals'
                          : fmt === 'FINAL_GROUP_STAGE'
                            ? '1st to Final Group'
                            : fmt === 'WINNERS_TO_FINAL'
                              ? '1st Final · 2nd 3rd-Place'
                              : gCnt === 32
                                ? 'Top 2 to R64'
                                : gCnt === 24
                                  ? 'Top 2 + 16 best 3rd to R64'
                                  : gCnt === 16 && standings.length >= 6
                                    ? 'Top 4 to R64'
                                    : gCnt === 12
                                      ? 'Top 2 + 8 best 3rd'
                                : gCnt === 6 && !hasFirstStage && fmt !== 'SECOND_GROUP_STAGE_4X3'
                                  ? 'Top 2 + 4 best 3rd'
                                  : gCnt === 3
                                    ? 'Top 2 + 2 best 3rd'
                                    : gCnt === 1
                                      ? 'Top 2 to Final'
                                      : 'Top 2 advance';
            const isSwiss = fmt === 'SWISS_LEAGUE';
            const swissCutoff = isSwiss
              ? standings.length >= 24
                ? 16
                : standings.length >= 12
                  ? 8
                  : 4
              : advanceSpots;
            const effectiveAdvSpots = isSwiss ? swissCutoff : advanceSpots;
            const effectiveAdvLabel = isSwiss ? `Top ${swissCutoff} advance to Knockouts` : advLabel;
            const finalsAnnotations: LegendAnnotation[] = [
              {
                kind: 'DIRECT',
                text: tier
                  ? tier === 'A'
                    ? 'Advance to UNL Finals'
                    : `Promoted to League ${tier === 'B' ? 'A' : tier === 'C' ? 'B' : 'C'}`
                  : singleTableCrown
                    ? 'Tournament Champion'
                    : 'Advance to Knockout Stage',
              },
            ];
            if (isUnlModern && (tier === 'B' || tier === 'C' || tier === 'D')) {
              finalsAnnotations.push({ kind: 'PLAYOFF', text: 'Promotion Play-off' });
            }
            if (isUnlModern && (tier === 'A' || tier === 'B')) {
              finalsAnnotations.push({ kind: 'BUBBLE', text: 'Relegation Play-off' });
            }
            if (hasThirdAdvance) {
              finalsAnnotations.push({ kind: 'BUBBLE', text: 'Best 3rd-Place Contender' });
            }
            if (isTierRelegationZone) {
              finalsAnnotations.push({
                kind: 'RELEGATED',
                text: `Relegated to League ${tier === 'A' ? 'B' : tier === 'B' ? 'C' : 'D'}`,
              });
            }

            return (
              <div key={group.name} className={isSwiss ? 'md:col-span-2' : ''}>
                <GroupStandingsCard
                  title={group.name}
                  ruleHint={effectiveAdvLabel}
                  group={group}
                  nations={nations}
                  year={t.year}
                  competitionType={t.type}
                  confederation={tier ? 'UEFA' : undefined}
                  usesGoalAvg={usesGoalAvg}
                  annotations={finalsAnnotations}
                  colSpanFull={isSwiss}
                  selectedMatchId={editingMatchId}
                  onSelectMatch={openMatchEditor}
                  selectedNationId={
                    finalsSwapMode && !showingFirstStage && finalsSwapSource?.groupIdx === fGroupIdx
                      ? finalsSwapSource.nationId
                      : null
                  }
                  getRowOutcome={(nid, idx, totalRows) => {
                    if (idx < effectiveAdvSpots) {
                      return {
                        kind: 'DIRECT',
                        label: tier
                          ? tier === 'A'
                            ? isUnlModern
                              ? 'Advance to UNL QF'
                              : 'Advance to UNL Finals'
                            : `Promoted to League ${tier === 'B' ? 'A' : tier === 'C' ? 'B' : 'C'}`
                          : singleTableCrown && idx === 0
                            ? 'Champions'
                            : 'Advance to Knockouts',
                      };
                    }
                    if (isUnlModern && tier === 'A' && idx === 2) {
                      return { kind: 'BUBBLE', label: 'Rel. Play-off (vs B 2nd)' };
                    }
                    if (isUnlModern && tier === 'B') {
                      if (idx === 1) return { kind: 'PLAYOFF', label: 'Prom. Play-off (vs A 3rd)' };
                      if (idx === 2) return { kind: 'BUBBLE', label: 'Rel. Play-off (vs C 2nd)' };
                    }
                    if (isUnlModern && tier === 'C' && idx === 1) {
                      return { kind: 'PLAYOFF', label: 'Prom. Play-off (vs B 3rd)' };
                    }
                    if (isUnlModern && tier === 'D' && idx === 1) {
                      return { kind: 'PLAYOFF', label: 'Prom. Play-off (vs C 4th)' };
                    }
                    if (isTierRelegationZone && idx === totalRows - 1) {
                      return {
                        kind: 'RELEGATED',
                        label: `Relegated to League ${tier === 'A' ? 'B' : tier === 'B' ? 'C' : 'D'}`,
                      };
                    }
                    if (hasThirdAdvance && idx === 2) {
                      if (finalsAllGroupsDone) {
                        return finalsAdvancingThirdIds.has(nid)
                          ? { kind: 'DIRECT', label: 'Advance (Best 3rd)' }
                          : { kind: 'NONE', label: '' };
                      }
                      return {
                        kind: 'BUBBLE',
                        label: finalsAdvancingThirdIds.has(nid)
                          ? `In Top ${finalsThirdQuota} (Best 3rd)`
                          : 'Best 3rd-place race',
                      };
                    }
                    return { kind: 'NONE', label: '' };
                  }}
                  onClickNation={(nationId) => {
                    if (finalsSwapMode && !showingFirstStage) {
                      if (!finalsSwapSource) {
                        setFinalsSwapSource({ groupIdx: fGroupIdx, nationId });
                      } else if (finalsSwapSource.nationId === nationId) {
                        setFinalsSwapSource(null);
                      } else {
                        setEditingMatchId(null);
                        onSwapFinalsTeams(
                          finalsSwapSource.groupIdx,
                          finalsSwapSource.nationId,
                          fGroupIdx,
                          nationId
                        );
                        setFinalsSwapSource(null);
                      }
                      return;
                    }
                    onInspectNation(nationId);
                  }}
                />

                <div className="flex items-center justify-between rounded-b-lg border-x border-b border-[#2a3147] bg-[#141724]/40 px-3 py-1.5 text-[10px]">
                  <span className="font-mono-num text-[#707999]">
                    {group.matches.filter((m) => m.played).length}/{group.matches.length} Played
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFinalsFixtureGroup(group.name);
                      setShowGroupFixtures(true);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#9b82ff] hover:text-white"
                  >
                    <Eye className="h-3 w-3" />
                    {showGroupFixtures && finalsFixtureGroup === group.name ? 'Viewing Fixtures' : 'Fixtures'}
                  </button>
                </div>
              </div>
            );
          })}
          </div>
          {finalsThirdQuota > 0 && finalsThirdTable.rows.length > 0 && (
            <CrossGroupRankingTable
              title="Ranking of Third-Placed Teams"
              subtitle={`Top ${finalsThirdQuota} of ${finalsThirdTable.rows.length} third-placed teams advance to the knockout stage.`}
              rows={finalsThirdTable.rows}
              directCutoff={finalsThirdQuota}
              playoffCutoff={finalsThirdQuota}
              directLabel={
                finalsGcnt === 12
                  ? 'Advance to Round of 32'
                  : finalsGcnt === 6
                    ? 'Advance to Round of 16'
                    : 'Advance to Quarter-Finals'
              }
              nations={nations}
              year={t.year}
              onInspectNation={onInspectNation}
            />
          )}
              </div>

              {showGroupFixtures && (
                <GroupFixturesPanel
                  title="Finals Group Fixtures"
                  groups={displayedGroups}
                  selectedGroup={finalsFixtureGroup}
                  onSelectGroup={setFinalsFixtureGroup}
                  matchFilter={qualMatchFilter}
                  onChangeMatchFilter={setQualMatchFilter}
                  onHide={() => setShowGroupFixtures(false)}
                  nations={nations}
                  year={t.year}
                  editingMatchId={editingMatchId}
                  onSelectMatch={openMatchEditor}
                />
              )}
              </div>
            );
          })()}
        </div>
        );
      })()}

      {/* 3. KNOCKOUT BRACKET */}
      {activeSubTab === 'BRACKET' && t.knockoutMatches.length > 0 && (
        <div className="space-y-4">
          <div className="max-h-[78vh] overflow-x-auto overflow-y-auto rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
            <div className="flex min-w-[780px] gap-4">
              {stagesPresent.map((stage) => {
                const stageMatches = t.knockoutMatches.filter((m) => m.stage === stage);
                const label =
                  stage === 'R128'
                    ? 'Round of 128'
                    : stage === 'R64'
                      ? 'Round of 64'
                      : stage === 'R32'
                        ? 'Round of 32'
                        : stage === 'R16'
                          ? 'Round of 16'
                          : stage === 'QF'
                            ? 'Quarter-Finals'
                            : stage === 'SF'
                              ? 'Semi-Finals'
                              : 'Final';
                return (
                  <div key={stage} className="flex min-w-[180px] flex-1 flex-col">
                    <div className="mb-2.5 border-b border-[#2a3147] pb-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
                      {label}
                    </div>
                    <div className="flex flex-1 flex-col justify-around gap-2.5">
                      {stageMatches.map((m) => (
                        <BracketMatchCard
                          key={m.id}
                          match={m}
                          nations={nations}
                          year={t.year}
                          isFinal={stage === 'FINAL'}
                          onClick={() => openMatchEditor(m)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {thirdPlaceMatch && (
            <div className="mx-auto max-w-sm rounded-lg border border-[#2a3147] bg-[#181c2b] p-3">
              <div className="mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
                Third Place Play-Off
              </div>
              <BracketMatchCard
                match={thirdPlaceMatch}
                nations={nations}
                year={t.year}
                onClick={() => openMatchEditor(thirdPlaceMatch)}
              />
            </div>
          )}
        </div>
      )}

      {/* 4. ALL FIXTURES */}
      {activeSubTab === 'MATCHES' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a3147] bg-[#181c2b] p-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'All Fixtures'],
                  ['QUAL', 'Qualifiers'],
                  ['GROUP', 'Finals Groups'],
                  ['KO', 'Knockout'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setStageFilter(k)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    stageFilter === k
                      ? 'bg-[#7c5cff] text-white'
                      : 'bg-[#141724] text-[#8c95b2] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
              <input
                type="text"
                placeholder="Search nation or scorer..."
                value={matchSearch}
                onChange={(e) => setMatchSearch(e.target.value)}
                className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-3 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid gap-2.5 md:grid-cols-2">
            {filteredAllMatches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                nations={nations}
                year={t.year}
                selected={editingMatchId === m.id}
                onClick={() => openMatchEditor(m)}
              />
            ))}
          </div>
        </div>
      )}

      {/* 5. PLAYER & TEAM STATS */}
      {activeSubTab === 'STATS' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-[#2a3147] bg-[#181c2b] px-4 py-2.5">
            <span className="text-xs font-bold text-white">Tournament Leaderboards</span>
            {t.hasQualifications && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#c3cbe0]">
                <input
                  type="checkbox"
                  checked={statsIncludeQuals}
                  onChange={(e) => setStatsIncludeQuals(e.target.checked)}
                  className="accent-[#7c5cff]"
                />
                Include Qualification Matches
              </label>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                Top Scorers
              </h3>
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {leaderboards.topScorers.slice(0, 25).map((s, idx) => (
                  <div
                    key={`${s.nationId}_${s.playerName}`}
                    className="flex items-center justify-between rounded bg-[#141724] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-5 font-mono-num text-[#707999]">{idx + 1}</span>
                      <NationFlag nation={nations[s.nationId]} year={t.year} size="xs" />
                      <span className="truncate font-semibold text-white">{s.playerName}</span>
                    </div>
                    <span className="ml-2 font-mono-num font-bold text-amber-300">{s.goals}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                Top Assisters
              </h3>
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {leaderboards.topAssisters.slice(0, 25).map((a, idx) => (
                  <div
                    key={`${a.nationId}_${a.playerName}`}
                    className="flex items-center justify-between rounded bg-[#141724] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-5 font-mono-num text-[#707999]">{idx + 1}</span>
                      <NationFlag nation={nations[a.nationId]} year={t.year} size="xs" />
                      <span className="truncate font-semibold text-white">{a.playerName}</span>
                    </div>
                    <span className="ml-2 font-mono-num font-bold text-sky-300">{a.assists}</span>
                  </div>
                ))}
              </div>
            </div>

            <section className="fm-panel p-3 text-xs">
              <h3 className="mb-2 font-bold">Discipline · {t.name}</h3>
              <label>Rank by <select className="bg-[#20263a] p-1" value={cardSort} onChange={e=>setCardSort(e.target.value as typeof cardSort)}>
                <option value="yellow">Yellow cards</option><option value="red">Red cards</option><option value="ban">Matches suspended</option></select></label>
              {cardRows.length ? <div className="max-h-96 overflow-auto"><table className="mt-2 w-full text-left"><thead><tr>
                <th>Player</th><th>Nation</th><th>Yellow</th><th>Red</th><th>Current ban</th>
              </tr></thead><tbody>{cardRows.map(r=><tr key={r.key}><td>{r.name}</td><td>{nations[r.team]?.code}</td><td>{r.yellow}</td>
                <td>{r.red}</td><td>{r.ban ? r.ban+' match'+(r.ban===1?'':'es') : '—'}</td></tr>)}</tbody></table></div> : <p className="mt-2">No recorded cards or active bans.</p>}
            </section>
            <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                Team Metrics
              </h3>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2a3147] text-[10px] text-[#707999]">
                    <tr>
                      <th className="py-1.5">Team</th>
                      <th className="py-1.5 text-center">GF</th>
                      <th className="py-1.5 text-center">xG</th>
                      <th className="py-1.5 text-right">Poss</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#23293d]">
                    {leaderboards.teamStats.slice(0, 25).map((ts) => (
                      <tr key={ts.nationId}>
                        <td className="py-1.5 font-semibold text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <NationFlag nation={nations[ts.nationId]} year={t.year} size="xs" />
                            <span>{nations[ts.nationId]?.code}</span>
                          </span>
                        </td>
                        <td className="py-1.5 text-center font-mono-num text-emerald-300">{ts.gf}</td>
                        <td className="py-1.5 text-center font-mono-num text-[#c3cbe0]">
                          {ts.totalXg.toFixed(1)}
                        </td>
                        <td className="py-1.5 text-right font-mono-num text-[#8c95b2]">
                          {ts.avgPossession}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIVE MATCH REPORT & GOD MODE MODAL */}
      {watching && liveEditingMatch?.played && <MatchPlayback match={liveEditingMatch} nations={nations}
        close={()=>setWatching(false)} remaining={fixtureZone>=0 || fixtureGroup || t?.status==='KNOCKOUT' || liveEditingMatch.stage==='PLAYOFF' ? ()=>runFixture(true) : undefined}/>}
      {!(watching && liveEditingMatch?.played) && liveEditingMatch && liveEditingMatch.homeId && liveEditingMatch.awayId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#2a3147] bg-[#181c2b] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#2a3147] pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-[#9b82ff]" />
                <h3 className="text-sm font-bold text-white">
                  Match Report &amp; Score Editor
                </h3>
              </div>
              <button
                onClick={() => setEditingMatchId(null)}
                className="rounded p-1 text-[#8c95b2] hover:bg-[#20263a] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="sticky top-0 z-10 flex flex-wrap gap-2 bg-[#181c2b] py-2">
              <button className="fm-btn" onClick={()=>{if (!liveEditingMatch.played) runFixture(false);setWatching(true)}}>Watch fixture</button>
              {!liveEditingMatch.played && <button className="fm-btn" onClick={()=>runFixture(false)}>Simulate fixture</button>}
              {(fixtureZone>=0 || fixtureGroup || t.status==='KNOCKOUT' || liveEditingMatch.stage==='PLAYOFF') && <button className="fm-btn" onClick={()=>runFixture(true)}>Sim remaining matchday</button>}
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-[#2a3147] bg-[#141724] p-3 text-center">
                  <button
                    onClick={() => onInspectNation(liveEditingMatch.homeId!)}
                    className="inline-flex flex-col items-center hover:opacity-80"
                  >
                    <NationFlag
                      nation={nations[liveEditingMatch.homeId]}
                      year={t.year}
                      size="lg"
                    />
                    <div className="mt-1.5 text-xs font-bold text-white hover:underline">
                      {nations[liveEditingMatch.homeId]?.name}
                    </div>
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    aria-label="Home Score"
                    value={editHome}
                    onChange={(e) => setEditHome(e.target.value)}
                    className="mt-2 w-20 rounded border border-[#2a3147] bg-[#0f1119] py-1 text-center font-mono-num text-lg font-bold text-white focus:border-[#7c5cff] focus:outline-none"
                  />
                </div>

                <div className="rounded-md border border-[#2a3147] bg-[#141724] p-3 text-center">
                  <button
                    onClick={() => onInspectNation(liveEditingMatch.awayId!)}
                    className="inline-flex flex-col items-center hover:opacity-80"
                  >
                    <NationFlag
                      nation={nations[liveEditingMatch.awayId]}
                      year={t.year}
                      size="lg"
                    />
                    <div className="mt-1.5 text-xs font-bold text-white hover:underline">
                      {nations[liveEditingMatch.awayId]?.name}
                    </div>
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    aria-label="Away Score"
                    value={editAway}
                    onChange={(e) => setEditAway(e.target.value)}
                    className="mt-2 w-20 rounded border border-[#2a3147] bg-[#0f1119] py-1 text-center font-mono-num text-lg font-bold text-white focus:border-[#7c5cff] focus:outline-none"
                  />
                </div>
              </div>

              <MatchTravel match={liveEditingMatch} year={liveEditingMatch.matchYear ?? t.year} hosts={hostIds} nations={nations} strength={state.settings.hostAdvantage} />
              {/* Head-to-Head Strip */}
              {h2h && h2h.played > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2a3147] bg-[#141724] px-3 py-2 text-[11px] text-[#8c95b2]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#c3cbe0]">
                    <Swords className="h-3.5 w-3.5 text-[#9b82ff]" />
                    All-Time H2H ({h2h.played} matches)
                  </span>
                  <span className="font-mono-num">
                    {nations[liveEditingMatch.homeId]?.code} {h2h.aWins}W · {h2h.draws}D ·{' '}
                    {h2h.bWins}W {nations[liveEditingMatch.awayId]?.code} (Goals {h2h.aGoals}-
                    {h2h.bGoals})
                  </span>
                </div>
              )}

              {/* Goals & Assists */}
              {liveEditingMatch.played && (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-[#2a3147] bg-[#141724] p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                    Goals &amp; Assists
                  </div>
                  {liveEditingMatch.goals && liveEditingMatch.goals.length > 0 ? (
                    liveEditingMatch.goals.map((g, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-1.5 text-xs ${
                          g.teamId === liveEditingMatch.homeId
                            ? 'justify-start text-emerald-300'
                            : 'justify-end text-sky-300'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] text-[#707999]">
                          {g.minute}&apos;
                        </span>
                        <span className="font-semibold">{g.scorerName}</span>
                        {g.isPenalty && <span className="text-[10px] text-amber-300">(P)</span>}
                        {g.assistName && (
                          <span className="text-[10px] text-[#8c95b2]">
                            (ast. {g.assistName})
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-xs text-[#707999]">0 - 0 Goalless Draw</div>
                  )}
                </div>
              )}

              {/* Match Statistics */}
              {liveEditingMatch.played && liveEditingMatch.stats && (
                <div className="space-y-2 rounded-md border border-[#2a3147] bg-[#141724] p-3 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#707999]">
                    <span>Match Statistics</span>
                    <span>Att: {liveEditingMatch.stats.attendance.toLocaleString()}</span>
                  </div>
                  <StatCompareRow
                    label="Possession"
                    left={`${liveEditingMatch.stats.homePossession}%`}
                    right={`${liveEditingMatch.stats.awayPossession}%`}
                    pct={liveEditingMatch.stats.homePossession}
                  />
                  <StatCompareRow
                    label="Expected Goals (xG)"
                    left={liveEditingMatch.stats.homeXg.toFixed(2)}
                    right={liveEditingMatch.stats.awayXg.toFixed(2)}
                    pct={
                      (liveEditingMatch.stats.homeXg /
                        Math.max(
                          0.1,
                          liveEditingMatch.stats.homeXg + liveEditingMatch.stats.awayXg
                        )) *
                      100
                    }
                  />
                  <StatCompareRow
                    label="Shots (On Target)"
                    left={`${liveEditingMatch.stats.homeShots} (${liveEditingMatch.stats.homeShotsOnTarget})`}
                    right={`${liveEditingMatch.stats.awayShots} (${liveEditingMatch.stats.awayShotsOnTarget})`}
                    pct={
                      (liveEditingMatch.stats.homeShots /
                        Math.max(
                          1,
                          liveEditingMatch.stats.homeShots + liveEditingMatch.stats.awayShots
                        )) *
                      100
                    }
                  />
                  <StatCompareRow
                    label="Corners / Cards"
                    left={`${liveEditingMatch.stats.homeCorners}C · ${liveEditingMatch.stats.homeYellows}Y ${liveEditingMatch.stats.homeReds}R`}
                    right={`${liveEditingMatch.stats.awayCorners}C · ${liveEditingMatch.stats.awayYellows}Y ${liveEditingMatch.stats.awayReds}R`}
                    pct={50}
                  />
                  {liveEditingMatch.stats.manOfTheMatch && (
                    <div className="border-t border-[#2a3147] pt-1.5 text-center text-[11px] font-semibold text-amber-300">
                      MOTM: {liveEditingMatch.stats.manOfTheMatch.name} (
                      {nations[liveEditingMatch.stats.manOfTheMatch.teamId]?.code}) —{' '}
                      {liveEditingMatch.stats.manOfTheMatch.rating} · {liveEditingMatch.stats.manOfTheMatch.reason}
                    </div>
                  )}
                </div>
              )}

              {[['Penalties',liveEditingMatch.penalties],['Shootout',liveEditingMatch.shootout]].map(([label,kicks]) =>
                Array.isArray(kicks) && kicks.length>0 && <section key={String(label)}><h4>{String(label)}</h4>
                  {kicks.map((kick,i)=><p key={i}>{kick.minute ? kick.minute+"′" : i+1} · {kick.taker} vs {kick.keeper} · {kick.outcome}</p>)}</section>)}
              {usesReplay && isKnockoutStage(liveEditingMatch.stage) && editHome === editAway && (
                <p className="text-xs text-amber-300">Level after extra time · {liveEditingMatch.replayScore ? `Replay ${liveEditingMatch.replayScore}` : 'Replay simulated when saved'}</p>
              )}
              {!usesReplay && isKnockoutStage(liveEditingMatch.stage) && editHome === editAway && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="mb-2 text-center text-xs font-semibold text-amber-300">
                    Knockout Draw — Penalty Shootout
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      placeholder="5"
                      value={editHomePen}
                      onChange={(e) => setEditHomePen(e.target.value)}
                      className="w-16 rounded border border-[#2a3147] bg-[#0f1119] py-1 text-center font-mono-num text-sm font-bold text-white"
                    />
                    <span className="text-xs text-[#8c95b2]">pen</span>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      placeholder="4"
                      value={editAwayPen}
                      onChange={(e) => setEditAwayPen(e.target.value)}
                      className="w-16 rounded border border-[#2a3147] bg-[#0f1119] py-1 text-center font-mono-num text-sm font-bold text-white"
                    />
                  </div>
                </div>
              )}

              {/* Explicit Regeneration & Save Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a3147] pt-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResimMatch(liveEditingMatch.id, liveEditingMatch.stage)}
                    className="flex items-center gap-1.5 rounded-md border border-[#2a3147] bg-[#20263a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2a3147]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regen Full Result
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenFixedScoreInPlace}
                    className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Regen Stats for Score
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveAndClose}
                  className="rounded-md bg-[#7c5cff] px-4 py-2 text-xs font-bold text-white hover:bg-[#8d70ff]"
                >
                  Save Score &amp; Stats
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const FormDots: React.FC<{ form: ('W' | 'D' | 'L')[] }> = ({ form }) => {
  if (!form || form.length === 0) return <span className="text-[10px] text-[#4e5672]">–</span>;
  return (
    <div className="flex items-center justify-center gap-0.5">
      {form.map((res, idx) => (
        <span
          key={idx}
          className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm font-mono-num text-[9px] font-bold ${
            res === 'W'
              ? 'bg-emerald-500/25 text-emerald-300'
              : res === 'D'
                ? 'bg-slate-600/40 text-slate-300'
                : 'bg-rose-500/25 text-rose-300'
          }`}
        >
          {res}
        </span>
      ))}
    </div>
  );
};

const StatCompareRow: React.FC<{ label: string; left: string; right: string; pct: number }> = ({
  label,
  left,
  right,
  pct,
}) => (
  <div>
    <div className="mb-1 flex items-center justify-between text-[11px]">
      <span className="font-mono-num font-bold text-emerald-300">{left}</span>
      <span className="text-[#8c95b2]">{label}</span>
      <span className="font-mono-num font-bold text-sky-300">{right}</span>
    </div>
    <div className="flex h-1.5 overflow-hidden rounded-sm bg-[#0f1119]">
      <div className="bg-emerald-500" style={{ width: `${Math.max(5, Math.min(95, pct))}%` }} />
      <div className="flex-1 bg-sky-500" />
    </div>
  </div>
);

const PodiumCard: React.FC<{
  label: string;
  nation?: Nation;
  year: number;
  gold?: boolean;
  onClick?: () => void;
}> = ({ label, nation, year, gold, onClick }) => {
  if (!nation) return null;
  return (
    <button
      onClick={onClick}
      className={`flex min-w-[100px] flex-col items-center rounded-md border px-3 py-2.5 text-center transition hover:border-[#7c5cff] ${
        gold ? 'border-amber-400/60 bg-amber-400/10' : 'border-[#2a3147] bg-[#141724]'
      }`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8c95b2]">{label}</span>
      <div className="mt-1.5">
        <NationFlag nation={nation} year={year} size="md" />
      </div>
      <span className="mt-1.5 text-xs font-bold text-white">{nation.name}</span>
    </button>
  );
};

const BracketMatchCard: React.FC<{
  match: Match;
  nations: Record<string, Nation>;
  year: number;
  isFinal?: boolean;
  onClick: () => void;
}> = ({ match, nations, year, isFinal, onClick }) => {
  const h = match.homeId ? nations[match.homeId] : null;
  const a = match.awayId ? nations[match.awayId] : null;
  const homeWon = match.played && match.winnerId === match.homeId;
  const awayWon = match.played && match.winnerId === match.awayId;

  return (
    <button
      onClick={onClick}
      disabled={!h || !a}
      className={`w-full overflow-hidden rounded-md border text-left transition ${
        isFinal
          ? 'border-amber-500/60 bg-[#1c1b29] hover:border-amber-400'
          : match.isUpset
            ? 'border-amber-500/40 bg-[#141724] hover:border-amber-400'
            : 'border-[#2a3147] bg-[#141724] hover:border-[#7c5cff]'
      } disabled:cursor-default disabled:opacity-60`}
    >
      <div
        className={`flex items-center justify-between border-b border-[#23293d] px-2.5 py-1.5 text-xs ${
          homeWon ? 'bg-emerald-500/10 font-bold text-white' : 'text-[#c3cbe0]'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <NationFlag nation={h} year={year} size="xs" />
          <span className="truncate">{h?.name ?? 'TBD'}</span>
        </span>
        <span className="ml-2 font-mono-num font-bold">
          {match.played ? match.homeScore : '–'}
          {match.homePen !== null && match.homePen !== undefined && (
            <span className="ml-1 text-[10px] text-amber-300">({match.homePen})</span>
          )}
        </span>
      </div>
      <div
        className={`flex items-center justify-between px-2.5 py-1.5 text-xs ${
          awayWon ? 'bg-emerald-500/10 font-bold text-white' : 'text-[#c3cbe0]'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <NationFlag nation={a} year={year} size="xs" />
          <span className="truncate">{a?.name ?? 'TBD'}</span>
        </span>
        <span className="ml-2 font-mono-num font-bold">
          {match.played ? match.awayScore : '–'}
          {match.awayPen !== null && match.awayPen !== undefined && (
            <span className="ml-1 text-[10px] text-amber-300">({match.awayPen})</span>
          )}
        </span>
      </div>
      {match.played && match.decidedBy && match.decidedBy !== 'REGULAR' && (
        <div className="px-2.5 py-1 text-[10px] text-amber-300">
          {match.decidedBy === 'REPLAY' ? `AET · Replay ${match.replayScore ?? ''}` : match.decidedBy.replace(/_/g, ' ')}
        </div>
      )}
      {match.played && match.goals && match.goals.length > 0 && (
        <div className="border-t border-[#23293d] bg-[#0f1119] px-2 py-1 text-[9px] text-[#707999]">
          {match.goals
            .slice(0, 3)
            .map((g) => `${g.minute}' ${g.scorerName}`)
            .join(' · ')}
          {match.goals.length > 3 ? ` +${match.goals.length - 3}` : ''}
        </div>
      )}
    </button>
  );
};
