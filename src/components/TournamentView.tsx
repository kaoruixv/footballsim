import {nationalFixtureDate} from '../engine/nationalFixtureDates';
import {CompetitionLogo} from './CompetitionLogo';
import { recordedPathHosts, recordedPlayoffRoutes } from '../data/historical/qualifyingStages';
import {MatchModel} from './MatchModel';
import {exceptions,cancellation,editionKey,ecuador59} from '../engine/editionCalendar';
import {recordedField} from '../engine/competitionFormats';
import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {careerEditions,matchTotals,finalsOutcome} from '../engine/timelineStats';
import {HelpText} from './FeatureHelp';
import {QualificationRoutes} from './QualificationRoutes';
import {leagueCutoff} from '../engine/fixedLeague';
import {planChange} from '../engine/matchChanges';
import {scoreLimit,type FixedResult,type Pair} from '../engine/resultRules';
import {Modal} from './Modal';
import {MatchNumbers,MatchFeed} from './MatchPlayback';
import {PotGrid} from './PotGrid';
import { lazy, Suspense } from 'react';
import { BranchComparison } from './BranchComparison';
import {entryDecisions,decisionKey,historicalFixtureCancellations,fixtureCancellationKey} from '../data/participation';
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
  groupClinchCheck,
  afcThirdRoundEntrants, placeRows, is1990RunnerComparison,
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
  tournamentFixture,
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
import { getHistoricalHostIds, awardedHostIds } from '../data/historicalHosts';
import { getEraDisciplinaryRules } from '../engine/rules';
import {
  getHistoricalFinalsDraw,
  getHistoricalQualifyingDraw,
  supportsHistoricalMode,
} from '../data/historicalDraws';
import { qualifiesHostBid } from '../engine/hostVoting';
import { recordedFinalsOption, stageOptions, roundDrawOptions, wantsRecordedRound } from '../engine/simulator';
import { rankCards } from '../engine/cardRankings';
import { CompetitionFormatNotice } from './CompetitionFormatNotice';
import { competitionMode, savedFormat } from '../engine/competitionFormats';
import { MatchPlayback } from './MatchPlayback';
import { MatchCard } from './MatchCard';
import { QualifiedTeams } from './QualifiedTeams';
import { NationFlag } from './NationFlag';
import { KnockoutTiesTable } from './KnockoutTiesTable';

function GroupActions({group, simulate, viewing, open}:{
  group:TournamentGroup; simulate?:()=>void; viewing:boolean; open:()=>void;
}) {
  const played=group.matches.filter(m=>m.played).length;
  const pending=played<group.matches.length;
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-b-lg border-x border-b border-line bg-inset/40 px-3 py-1 text-xs">
    <span className="mr-auto font-mono-num text-muted">{played}/{group.matches.length} Played</span>
    {simulate && pending && <button type="button" onClick={simulate} aria-label={`Sim ${group.name}`}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 font-semibold text-amber-ink hover:bg-amber-500/20">
      <FastForward size={14}/>Sim Group
    </button>}
    <button type="button" onClick={open} className="inline-flex min-h-8 items-center gap-1 font-semibold text-accent-ink hover:text-heading">
      <Eye size={14}/>{viewing?'Viewing Fixtures':'Fixtures'}
    </button>
  </div>;
}

interface TournamentViewProps {
  sharedFixtures?:boolean;
  sharedCutoff?:string;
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
  onSetFixtureCancellation: (zoneIndex: number, key: string, cancel: boolean) => void;
  onSetPlayoffDecision: (zoneIndex:number, suspend:boolean, team?:string)=>void;
  onConfigurePlayoffs: (historical: boolean) => void;
  onConfigureFinals: (historical: boolean) => void;
  onConfigureRound:(index:number,round:number,historical:boolean,start:boolean)=>void;
  onAdvanceQualZoneRound: (zoneIndex: number) => void;
  onSimQualZone: (zoneIndex: number) => void;
  onSimAllQualifiers: () => void;
  onDrawQualPlayoffs: () => void;
  onSimPlayoffRound: (fixtureId?:string) => void;
  onSimAllPlayoffs: () => void;
  onAdvanceQualToFinals: () => void;
  onSimGroupStep: (fixtureId?:string,day?:number) => void;
  onSimGroup: (group: number, zone?: number) => void;
  onSimAllGroups: () => void;
  onStartRecordedUnl: () => void;
  onStartKnockout: () => void;
  onSimKnockoutRound: (fixtureId?:string) => void;
  onSimTournamentToEnd: () => void;
  onFinishTournament: () => void;
  onOverrideMatch:(id:string,result:FixedResult,regenerate?:boolean)=>Promise<boolean>;
  onResimMatch:(id:string)=>Promise<boolean>;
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
  onRecordHostVote: (competition:CompetitionType,bids?:string[]) => HostVoteResult|null;
  onParkTournament: () => void;
  onResumeOngoingTournament: (tournamentId: string) => void;
  onStartCalendarActivity: (activity: ScheduledCalendarActivity, mode: DrawMode) => void;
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
  const rows=placeRows(groups,positionIndex,nations,year,competitionType,confederation,normalizeUnequalGroups);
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
    <div className="rounded-lg border border-line bg-inset p-3.5 text-xs">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-heading">{title}</span>
          {subtitle && <p className="mt-0.5 text-[10px] text-muted">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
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
            <tr className="border-b border-line text-[10px] uppercase tracking-wider text-muted">
              <th className="px-2 py-1.5"><HelpText>Pos</HelpText></th>
              <th className="px-2 py-1.5">Grp</th>
              <th className="px-2 py-1.5"><HelpText>Team</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>Pld</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>W</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>D</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>L</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>GF</HelpText></th>
              <th className="px-2 py-1.5 text-right"><HelpText>GA</HelpText></th>
              <th className="px-2 py-1.5 text-right">GD</th>
              <th className="px-2 py-1.5 text-right"><HelpText>Pts</HelpText></th>
              <th className="px-2 py-1.5"><HelpText>Qualification</HelpText></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const isDirect = idx < directCutoff;
              const isPo = !isDirect && idx < playoffCutoff;
              return (
                <tr
                  key={`${r.groupLabel}_${r.nationId}`}
                  className={`border-b border-line ${
                    isDirect
                      ? 'border-l-2 border-l-emerald-400 bg-emerald-500/12'
                      : isPo
                        ? 'border-l-2 border-l-sky-400 bg-sky-500/12'
                        : ''
                  }`}
                >
                  <td className="px-2 py-1.5 font-mono-num text-muted">{idx + 1}</td>
                  <td className="px-2 py-1.5 font-mono-num font-bold text-accent-ink">{r.groupLabel}</td>
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectNation(r.nationId)}
                      className="inline-flex items-center gap-1.5 font-semibold text-heading hover:underline"
                    >
                      <NationFlag nation={nations[r.nationId]} year={year} size="xs" />
                      <span>{nations[r.nationId]?.name ?? r.nationId}</span>
                    </button>
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.played}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.won}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.drawn}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.lost}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.gf}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">{r.ga}</td>
                  <td className="px-2 py-1.5 text-right font-mono-num text-ink">
                    {r.gd > 0 ? `+${r.gd}` : r.gd}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono-num font-extrabold text-heading">
                    {r.points}
                  </td>
                  <td className="px-2 py-1.5 text-[10px]">
                    {isDirect ? (
                      <span className="font-semibold text-emerald-ink">{directLabel}</span>
                    ) : isPo ? (
                      <span className="font-semibold text-sky-ink">{playoffLabel}</span>
                    ) : (
                      <span className="text-muted">Eliminated</span>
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
    <div className="flex flex-col rounded-lg border border-line bg-inset xl:sticky xl:top-4 xl:max-h-[82vh]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div>
          <div className="text-xs font-extrabold text-heading">{title}</div>
          <div className="font-mono-num text-[10px] text-muted">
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
                    ? 'bg-accent text-white'
                    : 'bg-surface text-muted hover:text-heading'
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
            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted hover:text-heading"
          >
            <EyeOff className="h-3 w-3" />
            Hide
          </button>
        </div>
      </div>

      {groups.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b border-line bg-canvas px-2.5 py-2 text-[10px]">
          <button
            type="button"
            onClick={() => onSelectGroup('ALL')}
            className={`rounded px-2 py-0.5 font-semibold ${
              activeSelection === 'ALL'
                ? 'bg-accent text-white'
                : 'bg-surface text-muted hover:text-heading'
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
                    ? 'bg-accent text-white'
                    : 'bg-surface text-muted hover:text-heading'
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
                <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
                  <span>{g.name}</span>
                  <span className="font-mono-num text-muted">
                    {g.matches.filter((m) => m.played).length}/{g.matches.length}
                  </span>
                </div>
              )}
              {ms.length === 0 ? (
                <div className="rounded border border-line bg-surface/60 px-3 py-2 text-[10px] text-muted">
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
  onSetFixtureCancellation,
  onSetPlayoffDecision,
  onConfigurePlayoffs,
  onConfigureFinals,
  onConfigureRound,
  onAdvanceQualZoneRound,
  onSimQualZone,
  onSimAllQualifiers,
  onDrawQualPlayoffs,
  onSimPlayoffRound,
  onSimAllPlayoffs,
  onAdvanceQualToFinals,
  onSimGroupStep,
  onSimGroup,
  onSimAllGroups,
  onStartRecordedUnl,
  onStartKnockout,
  onSimKnockoutRound,
  onSimTournamentToEnd,
  onFinishTournament,
  onOverrideMatch,
  onResimMatch,
  sharedFixtures,
  sharedCutoff,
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
  const [launchChoices, setLaunchChoices] = useState<Record<string, DrawMode>>({});
  const [inlineVote, setInlineVote] = useState<HostVoteResult | null>(null);
  const [withQualifications, setWithQualifications] = useState<boolean>(true);
  const [subTab, setSubTab] = useState<'QUALS' | 'GROUPS' | 'BRACKET' | 'MATCHES' | 'STATS'>('QUALS');
  const [reportOpen,setReportOpen] = useState(false);
  const [selectedZoneIdx, setSelectedZoneIdx] = useState(0);
  const [inspectRoundIdx, setInspectRoundIdx] = useState<number | null>(null);
  const [showQualPots, setShowQualPots] = useState(false);
  const [showFinalsPots, setShowFinalsPots] = useState(false);
  const [inspectFirstStage, setInspectFirstStage] = useState(false);
  const [fixtureStatus,setFixtureStatus]=useState('all');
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
    if (!isCompetitionEnabledInSettings(comp,state.settings)) return false;
    if (comp === 'WORLD_CUP' && state.currentYear === 1918 && !ww1Disabled) return false;
    const minReq = comp === 'FINALISSIMA' ? 2 : comp === 'BALTIC_CUP' ? 3 : 4;
    if (getEligibleNations(nations, comp, state.currentYear, [], state.settings.ignoreHistoricalBans, state.settings.ignoreWw2Pause).length < minReq) return false;
    if (wartimeCancellation(comp, state.currentYear, state.settings.ignoreWw2Pause)) return false;
    if (!strictCycles) return true;
    if(comp==='COPA_AMERICA'&&state.currentYear===1959)
      return ![...state.tournaments,...state.ongoingTournaments??[]].some(x=>editionKey(x)==='COPA_AMERICA-1959');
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
      setInlineVote(null);
    }
  }, [state.currentYear, state.tournaments.length, state.settings.strictCompetitionCycles, state.scenarioId, Boolean(t)]);

  useEffect(() => {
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
  const fixtures=React.useMemo(()=>{
    const matches=t?getAllTournamentMatches(t,true):[];
    return {matches,byId:new Map(matches.map(m=>[m.id,m]))};
  },[t]);
  const liveEditingMatch=editingMatchId?fixtures.byId.get(editingMatchId)??null:null;
  const historicalLocked=!!(sharedCutoff&&t&&liveEditingMatch&&nationalFixtureDate(t,liveEditingMatch)<sharedCutoff);

  const fixtureZone=t?.qualificationZones?.findIndex(z=>z.groups.some(g=>g.matches.some(m=>m.id===editingMatchId))) ?? -1;
  const fixtureGroup=t?.groups.some(g=>g.matches.some(m=>m.id===editingMatchId)) && t.status==='GROUPS';
  const runFixture=(remaining:boolean)=>{
    if (!liveEditingMatch) return;
    const id=remaining?undefined:liveEditingMatch.id;
    const day=liveEditingMatch.matchday ?? 1;
    if (fixtureZone>=0) onSimQualMatchday(fixtureZone,id,day);
    else if (fixtureGroup) onSimGroupStep(id,day);
    else if (liveEditingMatch.stage==='PLAYOFF' && t?.status!=='KNOCKOUT') onSimPlayoffRound(id);
    else if (t?.status==='KNOCKOUT') onSimKnockoutRound(id);
  };
  const [commandError,setCommandError]=useState('');
  const [statsRefreshes,setStatsRefreshes]=useState(0);
  const [extra,setExtra]=useState(false);
  const [regHome,setRegHome]=useState('');
  const [regAway,setRegAway]=useState('');
  const [lots,setLots]=useState('');
  const plan=t&&liveEditingMatch?planChange(t,liveEditingMatch):undefined;
  const groupDecider=plan?.finalGroup?.rankingShootout;
  const rankingKicks=groupDecider&&groupDecider.matchId===editingMatchId?groupDecider:undefined;
  const shootout=rankingKicks?.kicks??liveEditingMatch?.shootout;
  const shootoutHome=rankingKicks?.home??liveEditingMatch?.homePen;
  const shootoutAway=rankingKicks?.away??liveEditingMatch?.awayPen;
  const locked=!!plan?.reason;
  const dependent=(plan?.affected.size??1)-1;
  const [dirtyScore,setDirtyScore]=useState(false);
  const closeEditor=()=>{
    if(!dirtyScore||window.confirm('Discard unsaved score changes?')) setEditingMatchId(null);
  };
  // Keep score input fields synced whenever liveEditingMatch changes (e.g. after Regen Full Result)
  useEffect(() => {
    if (!liveEditingMatch) return;
    setDirtyScore(false);
    setCommandError('');
    setExtra(!!liveEditingMatch.wentToExtraTime&&!!liveEditingMatch.regulation);
    setRegHome(String(liveEditingMatch.regulation?.[0]??''));
    setRegAway(String(liveEditingMatch.regulation?.[1]??''));
    setLots(liveEditingMatch.lotWinnerId??(liveEditingMatch.replayScore?.includes('lots')?liveEditingMatch.tieWinnerId??liveEditingMatch.winnerId??'':''));
    setEditHome(String(liveEditingMatch.homeScore ?? 1));
    setEditAway(String(liveEditingMatch.awayScore ?? 0));
    if(liveEditingMatch.replayScore){
      const [a,b]=liveEditingMatch.replayScore.split(" ")[0].split("-");
      setEditHomePen(a);setEditAwayPen(b);return;
    }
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
    liveEditingMatch?.replayScore, liveEditingMatch?.effects?.order,
    liveEditingMatch?.homePen,
    liveEditingMatch?.awayPen,
  ]);

  const [watching,setWatching]=useState(false);
  const [manualEditor,setManualEditor]=useState(false);
  const openMatchEditor = (match: Match) => {
    if (!match.homeId || !match.awayId) return;
    setManualEditor(false);
    setStatsRefreshes(0);
    setWatching(false);
    setEditingMatchId(match.id);
    setEditHome(String(match.homeScore ?? 1));
    setEditAway(String(match.awayScore ?? 0));
    setEditHomePen(match.homePen !== null && match.homePen !== undefined ? String(match.homePen) : '');
    setEditAwayPen(match.awayPen !== null && match.awayPen !== undefined ? String(match.awayPen) : '');
  };

  const number=(v:string)=>/^\d+$/.test(v)?Number(v):NaN;
  const score:Pair=[number(editHome),number(editAway)];
  const need=plan?.rules.required(...score);
  const decider:Pair=[number(editHomePen),number(editAwayPen)];
  const drawnReplay=need==='Lots'||need==='Replay'&&decider[0]===decider[1];
  const fixed:FixedResult={score,
    regulation:extra?[number(regHome),number(regAway)]:undefined,
    kicks:need==='Shootout'?decider:undefined,replay:need==='Replay'?decider:undefined,
    lots:drawnReplay?lots:undefined};
  let editError=plan?.reason;
  if(!editError) try{plan?.rules.validate(fixed)}catch(e){editError=(e as Error).message}
  async function submitEdit(action:'save'|'stats'|'full'){
    if(!liveEditingMatch||locked||historicalLocked||sharedFixtures&&liveEditingMatch.played&&action!=='save'||action!=='full'&&editError) return;
    const ok=await (action==='full'?onResimMatch(liveEditingMatch.id):onOverrideMatch(liveEditingMatch.id,fixed,action==='stats'));
    setCommandError(ok?'':'Could not change this fixture. If lineup details are missing, use full regeneration.');
    setStatsRefreshes(count=>ok&&action==='stats'?count+1:0);
    if(ok) setDirtyScore(false);
    if(ok&&action==='save') setEditingMatchId(null);
  }
  const pairInputs=(label:string,h:string,a:string,home:(v:string)=>void,away:(v:string)=>void)=>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <strong className="mr-auto">{label}</strong>
      <input type="number" min={0} max={scoreLimit} value={h} onChange={e=>home(e.target.value)}
        aria-label={label+' home'} className="w-16 rounded bg-inset p-2 text-center text-heading"/>–
      <input type="number" min={0} max={scoreLimit} value={a} onChange={e=>away(e.target.value)}
        aria-label={label+' away'} className="w-16 rounded bg-inset p-2 text-center text-heading"/>
    </div>;

  const handleRunInlineHostVote = () => {
    const vote=onRecordHostVote(selectedComp);
    if (vote) {
      setInlineVote(vote);
      setSelectedHosts(vote.winnerIds ?? [vote.winnerId]);
    } else {
      setInlineVote(null);
      setCommandError("No qualified host bids for this edition.");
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
      const banned = comp === 'BRITISH_HOME' ? [] : Object.values(nations).filter(n=>n.active && (n.bannedUntilYear ?? 0)>year &&
        !decisions.some(d=>d.team===n.id) && (!COMPETITION_META[comp].confederation || getEffectiveConfederation(n,year)===COMPETITION_META[comp].confederation));
      const choices = [...decisions.map(d=>({key:decisionKey(d),team:d.team,label:d.phase==='FINALS_WITHDRAWAL'?'Reverse finals withdrawal':d.phase==='FIXTURE_AWARD'?'Play awarded fixtures':d.phase==='POST_TIE_WITHDRAWAL'?'Reverse post-tie withdrawal':d.phase==='WITHDRAWN'?'Reverse withdrawal':d.phase==='PLAYOFF_SUSPENSION'?'Allow playoff participation':d.phase==='QUALIFYING_SUSPENSION'?'Lift qualifying suspension':'Lift finals suspension'})),
        ...banned.map(n=>({key:[comp,year,n.id].join('/'),team:n.id,label:'Lift suspension for this edition'}))];
      return [...choices.map(({key,team,label})=>{
        const forced=state.settings.forcedEntries ?? [];
        return <label key={key} className="my-1 flex gap-2 text-xs"><input type="checkbox" checked={Boolean(state.settings.ignoreHistoricalBans)||forced.includes(key)}
          disabled={state.settings.ignoreHistoricalBans} onChange={e=>onUpdateSettings({forcedEntries:e.target.checked?[...forced,key]:forced.filter(k=>k!==key)})}/>
          {label} · {nations[team]?.name}</label>;
      }), ...historicalFixtureCancellations.filter(d => d.competition === comp && d.year === year).map(d => {
        const key = fixtureCancellationKey(d);
        const selected = state.settings.cancelledFixtureKeys ?? [];
        return <label key={key} className="my-1 flex gap-2 text-xs">
          <input type="checkbox" checked={!state.settings.ignoreHistoricalBans && selected.includes(key)}
            disabled={state.settings.ignoreHistoricalBans}
            onChange={e => onUpdateSettings({cancelledFixtureKeys: e.target.checked ? [...selected,key] : selected.filter(k=>k!==key)})}/>
          Cancel {nations[d.home]?.name ?? d.home} vs {nations[d.away]?.name ?? d.away} (historical; applies to historical draw)
        </label>;
      })];
    };
    const saveFormat = (type:CompetitionType,year:number,mode:DrawMode) => {
      const rules = state.settings.competitionFormats;
      onUpdateSettings({competitionFormats:{...rules,[type]:{...rules?.[type],[year]:mode}}});
      setSelectedHosts([]); setInlineVote(null);
    };
    const rulesPicker = (type:CompetitionType, year:number, fallback:DrawMode, autoOpen=false) =>
      type !== 'CUSTOM' && !(type === 'WORLD_CUP' && year === 1930) &&
      <CompetitionFormatNotice key={type+year} type={type} year={year} state={state} fallback={fallback}
        autoOpen={autoOpen&&!state.forward&&!(type==='COPA_AMERICA'&&year===1959)} onChoose={mode=>{
          saveFormat(type,year,mode);
          setLaunchChoices(prev => {
            const choices = {...prev};
            delete choices[type + year];
            return choices;
          });
        }}/>;
    // Format preferences can span editions. Draw choices belong to one launch.
    const launchMode = (type: CompetitionType, year: number, fallback: DrawMode = 'SEEDED_POTS') => {
      const mode = competitionMode(state, type, year, fallback);
      const choice = launchChoices[type + year];
      if (choice) return choice;
      if (mode === 'HISTORICAL_DRAW' && !(type === 'AFCON' && year === 2027 && awardedHostIds(type,year,state.startYear,nations).length) && !(type === 'WORLD_CUP' && year === 1930) &&
          (getHistoricalQualifyingDraw(type, year) || getHistoricalFinalsDraw(type, year))) return 'SEEDED_POTS';
      return mode;
    };
    const chooseDraw = (type: CompetitionType, year: number, mode: DrawMode) => {
      setLaunchChoices(prev => ({...prev, [type + year]: mode}));
      if (selectedComp === type && year === state.currentYear) {
        setSelectedHosts([]);
        setInlineVote(null);
      }
    };
    const calendarDrawChoice = (act: ScheduledCalendarActivity) => {
      if (act.phase === 'FINALS' || act.type==='COPA_AMERICA' && act.finalsYear===1959) return;
      const recorded = act.phase === 'QUALIFYING' ? getHistoricalQualifyingDraw(act.type, act.finalsYear)
        : getHistoricalFinalsDraw(act.type, act.finalsYear);
      if (!recorded) return;
      const mode = launchMode(act.type, act.finalsYear);
      return <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs">
        <input type="checkbox" checked={mode === 'HISTORICAL_DRAW'}
          onChange={e => chooseDraw(act.type, act.finalsYear, e.target.checked ? 'HISTORICAL_DRAW' : 'SEEDED_POTS')}/>
        Use historical {act.finalsYear} {act.phase === 'QUALIFYING' ? 'qualifying' : 'league'} draw
      </label>;
    };
    const activeDrawMode = launchMode(selectedComp, state.currentYear);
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
    const fixedAfconHosts = selectedComp==='AFCON' && state.currentYear===2027 &&
      (awardedHostIds(selectedComp,state.currentYear,state.startYear,nations).length>0 ||
      useQualsNow && (activeDrawMode==='HISTORICAL_DRAW'||activeDrawMode==='HISTORICAL_POTS'));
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
    const hostPlaces=useQualsNow && curatedQual && ['HISTORICAL_DRAW','HISTORICAL_POTS'].includes(activeDrawMode)
      && selectedComp==='EUROS' && state.currentYear>=1980 && state.currentYear!==2020 ? curatedQual.hostIds.length : 0;
    const wrongHostCount=hostPlaces>0 && selectedHosts.length>0 && selectedHosts.length!==hostPlaces;
    const hostQualified = !selectedHosts.length ||
      qualifiesHostBid(selectedHosts,selectedComp,state.currentYear,nations,effectiveSize,state.customStadiums??[]);
    const selectedPlayable = isCompPlayable(selectedComp) && !wrongHostCount && hostQualified;
    const anyPlayableThisYear = (Object.keys(COMPETITION_META) as CompetitionType[]).some((c) =>
      isCompPlayable(c)
    );

    return (
      <div className="space-y-3.5 p-3.5 lg:p-4">
        <div className="calendar-head fm-panel flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-accent-ink">
              Season {state.currentYear}
            </div>
            <div className="text-sm font-bold text-heading">
              Choose a competition
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenCustomBuilder && (
              <button
                type="button"
                onClick={onOpenCustomBuilder}
                className="flex items-center gap-1.5 rounded border border-accent/50 bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent-ink hover:bg-accent/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Custom Cups
              </button>
            )}
            {[2, 4].map((d) => (
              <button
                key={d}
                disabled={state.currentYear+d>MAX_TIMELINE_YEAR} onClick={() => onAdvanceYear(d)}
                className="fm-btn"
              >
                Play {d} years
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-muted">Start or resume a competition to play its fixtures. Advancing the year simulates remaining scheduled matches, including paused campaigns.</p>
        <nav aria-label="International timeline sections" className="flex flex-wrap gap-2">
          {!!state.ongoingTournaments?.length&&<a className="fm-btn fm-btn-primary" href="#campaigns">Paused campaigns ({state.ongoingTournaments.length})</a>}
          <a className="fm-btn" href="#competition-setup">Set up {meta.label}</a>
          {!!state.tournaments.length&&<a className="fm-btn" href="#completed-tournaments">Completed tournaments ({state.tournaments.length})</a>}
        </nav>
        {upcomingEvents.length > 0 && (
          <div className="rounded-lg border border-amber-500/35 bg-gradient-to-b from-amber-500/[0.09] to-amber-500/[0.03] p-3 shadow-md">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-ink">
              <AlertTriangle className="h-3.5 w-3.5" />
              Upcoming events
            </div>
            <div className="upcoming grid gap-2">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="text-xs"
                >
                  <span className="font-mono-num font-bold text-amber-ink">{ev.year}</span>{' '}
                  <span className="font-semibold text-heading">— {ev.title}</span>
                  <p className="mt-0.5 text-[11px] text-muted">{ev.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="season-grid grid gap-3.5 xl:grid-cols-12">
          {/* LEFT COLUMN: Competitions + Active Multi-Year Windows */}
          <div className="space-y-3.5 xl:col-span-4">
            <div className="competition-list fm-panel space-y-3 rounded-lg p-3.5">
              <p className="text-xs text-muted">Select a competition to change the setup. Years show the next scheduled edition.</p>
              {compGroups.map((grp) => (
                <div key={grp.title}>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    {grp.title}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {grp.items.map((comp) => {
                      const m = COMPETITION_META[comp];
                      const count = getEligibleNations(nations, comp, state.currentYear, [], state.settings.ignoreHistoricalBans, state.settings.ignoreWw2Pause).length;
                      const minReq = comp === 'FINALISSIMA' ? 2 : comp === 'BALTIC_CUP' ? 3 : 4;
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
                          aria-pressed={active}
                          title={m.label}
                          aria-label={m.label}
                          disabled={disabled}
                          onClick={() => {
                            setSelectedComp(comp);
                            setSelectedHosts([]);
                            setCoHostToAdd('');
                                                  setInlineVote(null);
                          }}
                          className={`flex items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-left transition ${
                            active
                              ? 'border-accent bg-gradient-to-b from-accent/35 to-accent/15 text-heading shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_12px_rgba(124,92,255,0.25)]'
                              : disabled
                                ? 'cursor-not-allowed border-line/70 bg-canvas/50 text-muted'
                                : 'fm-card text-ink hover:border-line hover:text-heading'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <CompetitionLogo code={comp} size={22}/>
                            <span className="text-[11px] font-semibold [overflow-wrap:anywhere]">{m.label}</span>
                          </span>
                          {!compEnabled ? (
                            <span className="shrink-0 rounded bg-raised px-1 py-0.5 font-mono-num text-[9px] text-muted">
                              Off
                            </span>
                          ) : alreadyPlayed ? (
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1 py-0.5 font-mono-num text-[9px] font-bold text-emerald-ink">
                              Done
                            </span>
                          ) : !inCycle && strictCycles ? (
                            <span className="shrink-0 font-mono-num text-[9px] text-muted">
                              {nextYear ? `${nextYear}` : 'Off cycle'}
                            </span>
                          ) : (
                            <span className="shrink-0 font-mono-num text-[10px] text-muted">
                              {disabled?'Unavailable':count+' teams'}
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
              const year=state.currentYear;
              const alternate:ScheduledCalendarActivity[]=exceptions.filter(x=>x.year===year&&isCompetitionEnabledInSettings(x.type,state.settings))
                .map(({type})=>({type,phase:'FINALS',finalsYear:year,spanLabel:'Fictional edition',windowLabel:cancellation(type,year)!}));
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
              ).concat(alternate).filter((act) => {
                const alreadyOngoing = ongoingList.some(
                  (ot) =>
                    editionKey(ot)===editionKey({...act,year:act.finalsYear}) &&
                    ot.year === act.finalsYear &&
                    (!act.customTemplateId || ot.customTemplateId === act.customTemplateId)
                );
                const alreadyFinished = state.tournaments.some(
                  (ft) =>
                    editionKey(ft)===editionKey({...act,year:act.finalsYear}) &&
                    ft.year === act.finalsYear &&
                    (!act.customTemplateId || ft.customTemplateId === act.customTemplateId)
                );
                return !alreadyOngoing && !alreadyFinished;
              });
              const futureMultiYearActivities = calendarActivities.filter(
                (act) => act.phase !== 'FINALS'||!!cancellation(act.type,year)||act.type==='COPA_AMERICA'&&year===1959
              );

              if (ongoingList.length === 0 && futureMultiYearActivities.length === 0) {
                return null;
              }

              return (
                <div id="campaigns" tabIndex={-1} className="fm-panel space-y-2.5 rounded-lg border-accent/40 p-3.5">
                  <div className="flex items-center gap-2 border-b border-line pb-2">
                    <Calendar className="h-3.5 w-3.5 text-accent-ink" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent-ink">
                      Campaigns in {state.currentYear}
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
                          <span className="text-xs font-bold text-heading"><CompetitionLogo code={ot.type} size={21}/>{ot.name}</span>
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-ink">
                            Finals {ot.year}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                          <span>{ot.status}</span>
                          <span className="font-mono-num">{otPlayed}/{otAll.length} played</span>
                          {yearMatchesLeft > 0 && (
                            <span className="text-amber-ink">{yearMatchesLeft} due ≤{state.currentYear}</span>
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
                      key={`${act.type}_${act.customTemplateId ?? act.editionId ?? 'std'}_${act.finalsYear}_${act.phase}`}
                      className="fm-card rounded-md p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-heading">
                          {act.finalsYear} {act.customName ?? COMPETITION_META[act.type].shortLabel}
                        </span>
                        <span className="rounded bg-accent/20 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-accent-ink">
                          {act.phase === 'FINALS'?'FINALS':act.phase === 'LEAGUE_PHASE' ? 'UNL' : 'QUALS'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {act.phase==='FINALS'&&act.type==='COPA_AMERICA'&&!act.editionId?'March–April · Argentina':act.windowLabel} · {act.spanLabel}
                      </p>
                      {act.phase!=='FINALS'&&entryPicker(act.type,act.finalsYear)}
                      {act.phase!=='FINALS'&&rulesPicker(act.type,act.finalsYear,getHistoricalQualifyingDraw(act.type,act.finalsYear)?'HISTORICAL_DRAW':'SEEDED_POTS',true)}
                      {calendarDrawChoice(act)}
                      <button
                        type="button"
                        onClick={() => onStartCalendarActivity(act, launchMode(act.type, act.finalsYear))}
                        className="fm-btn-primary mt-2 flex w-full items-center justify-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Start {act.phase==='FINALS'?act.editionId===ecuador59?'Ecuador finals':cancellation(act.type,year)?'fictional edition':'Argentina finals':act.phase === 'LEAGUE_PHASE' ? 'League Phase' : 'Qualifiers'}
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
                <div id="completed-tournaments" tabIndex={-1} className="fm-panel space-y-2.5 rounded-lg p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-3.5 w-3.5 text-amber-ink" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-ink">
                        Completed tournaments ({state.tournaments.length})
                      </span>
                    </div>
                    <span className="text-[10px] text-muted">Fixtures &amp; Results</span>
                  </div>

                  {state.tournaments.length > 4 && (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                      <input aria-label="Search completed competitions"
                        type="text"
                        value={doneArchiveQuery}
                        onChange={(e) => setDoneArchiveQuery(e.target.value)}
                        placeholder="Filter year, tournament, champion..."
                        className="w-full rounded border border-line bg-canvas py-1.5 pl-8 pr-2.5 text-[11px] text-heading placeholder-[#707999] focus:border-accent focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                    {doneList.map((ft) => {
                      const champ = ft.championId ? nations[ft.championId] : null;
                      const matchCount = getAllTournamentMatches(ft, true).filter(m=>!m.resolution).length;
                      return (
                        <div key={ft.id} className="fm-card rounded-md p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-heading">{ft.name}</span>
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-ink">
                              DONE · {ft.year}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
                            {champ ? (
                              <span className="inline-flex items-center gap-1 text-amber-ink">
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
                            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-accent-ink transition hover:border-accent hover:text-heading"
                          >
                            <Eye className="h-3 w-3" />
                            View Fixtures &amp; Results
                          </button>
                        </div>
                      );
                    })}
                    {doneList.length === 0 && (
                      <p className="py-2 text-center text-[11px] text-muted">
                        No completed tournaments match &ldquo;{doneArchiveQuery}&rdquo;.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* CENTER COLUMN: Host, Format, Draw Mode, Launch & Friendlies */}
          <div id="competition-setup" tabIndex={-1} className="fm-panel space-y-3.5 rounded-lg p-4 xl:col-span-5">
            <div className="fm-header-bar -mx-4 -mt-4 mb-1 flex items-center justify-between rounded-t-lg px-4 py-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-accent-ink">
                  Competition Setup
                </div>
                <div className="text-sm font-bold text-heading">
                  <CompetitionLogo code={selectedComp} size={26}/>{state.currentYear} {meta.label}
                </div>
              </div>
              <span className="rounded bg-canvas px-2 py-0.5 font-mono-num text-[11px] font-semibold text-ink">
                {eligibleForComp.length} Eligible
              </span>
            </div>

            {fixedAfconHosts && <p className="text-sm">Recorded hosts · Kenya, Tanzania and Uganda. Host selection is independent of the qualifying draw.</p>}
            {!fixedAfconHosts && !earlyCup && !choose1930 && !chooseEdition && <div className="fm-card rounded-md p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Vote className="h-4 w-4 text-accent-ink" />
                  <span className="text-xs font-bold text-heading">Host Selection</span>
                  {histHostIds.length > 0 && (
                    <span className="inline-flex flex-wrap items-center gap-1.5 rounded bg-raised px-2 py-0.5 text-[10px] text-amber-ink">
                      <span>Real {state.currentYear}:</span>
                      {histHostIds.map((hid, idx) => (
                        <span key={hid} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-amber-ink/70">/</span>}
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
                  className="flex items-center gap-1.5 rounded bg-accent px-3 py-1 text-[11px] font-bold text-white hover:bg-accent-hover disabled:opacity-40"
                >
                  <Vote className="h-3 w-3" />
                  Hold Congress Host Vote
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <select aria-label="Select host"
                    value={selectedHosts[0] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInlineVote(null);
                      setSelectedHosts(val ? [val] : []);
                      setCoHostToAdd('');
                    }}
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-xs text-heading focus:border-accent focus:outline-none"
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

                  {!hostQualified && <p className="text-xs text-red-ink">This bid does not meet the hosting requirements.</p>}
                  {hostPlaces>0 && <p className={wrongHostCount?'text-xs text-red-ink':'text-xs text-muted'}>
                    Keep the recorded hosts or choose exactly {hostPlaces}. Each replaced host takes the new host’s qualifying place.
                  </p>}
                  {selectedHosts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedHosts.map((hid) => (
                        <span
                          key={hid}
                          className="inline-flex items-center gap-1 rounded border border-accent/40 bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-heading"
                        >
                          <NationFlag nation={nations[hid]} year={state.currentYear} size="xs" />
                          <span>{nations[hid]?.code}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineVote(null);
                              setSelectedHosts((prev) => prev.filter((id) => id !== hid));
                            }}
                            className="ml-0.5 text-ink hover:text-heading"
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
                              setInlineVote(null);
                              setSelectedHosts((prev) => [...prev, id].slice(0, 4));
                            }
                            setCoHostToAdd('');
                          }}
                          className="rounded border border-line bg-canvas px-2 py-0.5 text-[10px] text-ink focus:border-accent focus:outline-none"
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
                          ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-ink'
                          : 'border-line bg-canvas text-muted hover:text-heading'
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
                            ? 'border-accent bg-accent/20 text-heading'
                            : eligibleForComp.length < sz
                              ? 'cursor-not-allowed border-line bg-canvas/50 text-muted'
                              : 'border-line bg-canvas text-muted hover:text-heading'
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
                  <div className="font-semibold text-emerald-ink">{inlineVote.summary}</div>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-ink">
                    {inlineVote.rounds[inlineVote.rounds.length - 1]?.votes.map((v) => {
                      const ids = v.nationIds ?? [v.nationId];
                      return (
                        <span
                          key={v.bidId ?? v.nationId}
                          className="inline-flex items-center gap-1.5 rounded bg-canvas px-2 py-0.5 font-mono-num"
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
            {rulesPicker(selectedComp,state.currentYear,'SEEDED_POTS',selectedPlayable)}
            {canSkipQualifying && <label className="block text-sm">
              <input type="checkbox" checked={skipHistoricalYear === state.currentYear}
                onChange={e => setSkipHistoricalYear(e.target.checked ? state.currentYear : undefined)} />
              {' '}Skip qualifying and use the historical finals draw
            </label>}
            {choose1930 && <label className="block text-sm">1930 World Cup format
              <select className="ml-3 rounded bg-raised p-2" value={activeDrawMode} onChange={e=>{onUpdateSettings({worldCup1930Mode: e.target.value === 'INVITATIONS' ? 'INVITATIONS' : 'HISTORICAL_DRAW'}); setSelectedHosts([]); setInlineVote(null);}}>
                <option value="HISTORICAL_DRAW">Historical Uruguay · 13 invited · winners to semifinals</option>
                <option value="INVITATIONS">Alternate · 16 invitations · open draw · quarterfinals</option>
              </select></label>}
            {(earlyCup||choose1930&&activeDrawMode==='INVITATIONS')&&<div className="rounded-md border border-line bg-inset p-3 text-sm">
              <label className="flex flex-wrap items-center gap-3 font-semibold">Invitation host
                <select className="rounded bg-raised p-2" value={selectedHosts[0]??''}
                  onChange={e=>{setSelectedHosts(e.target.value?[e.target.value]:[]);setInlineVote(null)}}>
                  <option value="">Random eligible host</option>
                  {eligibleForComp.filter(n=>qualifiesHostBid([n.id],selectedComp,state.currentYear,nations,effectiveSize,state.customStadiums??[])).sort((a,b)=>a.name.localeCompare(b.name)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </label>
              <p className="mt-2 text-xs text-muted">The host gets one of {effectiveSize} places. Only qualified hosts enter the draw. It skips the previous World Cup host when possible. Guest invitations depend on willingness and travel. Elo has no effect.</p>
            </div>}
            {canHistoricalMode && !earlyCup && !choose1930 && !chooseEdition && (
              <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/[0.06] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-amber-ink">
                        Tournament Draw Mode ({state.currentYear})
                      </span>
                      {(curatedQual || curatedFinals) && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-ink">
                          {curatedQual && curatedFinals
                            ? 'Curated Qualifiers & Finals Draw'
                            : curatedQual
                              ? 'Curated Qualifiers Draw'
                              : 'Curated Finals Draw'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted">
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
                    <div className="flex shrink-0 rounded-md border border-line bg-canvas p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => chooseDraw(selectedComp,state.currentYear,'SEEDED_POTS')}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'SEEDED_POTS'
                            ? 'bg-accent text-white'
                            : 'text-muted hover:text-heading'
                        }`}
                      >
                        Random Pots
                      </button>
                      <button
                        type="button"
                        onClick={() => chooseDraw(selectedComp,state.currentYear,'HISTORICAL_POTS')}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'HISTORICAL_POTS'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-muted hover:text-heading'
                        }`}
                      >
                        Historical Pots
                      </button>
                      <button
                        type="button"
                        onClick={() => chooseDraw(selectedComp,state.currentYear,'HISTORICAL_DRAW')}
                        className={`rounded px-2 py-1 transition ${
                          activeDrawMode === 'HISTORICAL_DRAW'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-muted hover:text-heading'
                        }`}
                      >
                        Historical Draw
                      </button>
                    </div>
                    {curatedFinals && activeDrawMode === 'HISTORICAL_DRAW' && withQualifications && canRunQuals && (
                      <button
                        type="button"
                        onClick={() => setWithQualifications(false)}
                        className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-ink hover:bg-amber-500/25"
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
            {!earlyCup && !choose1930 && !chooseEdition && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-inset px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-ink">Finals Format:</span>
                <select
                  aria-label="Finals Format Variant"
                  value={state.settings.finalsFormatOverride ?? 'ERA_DEFAULT'}
                  onChange={(e) =>
                    onUpdateSettings({
                      finalsFormatOverride: e.target.value as FinalsFormatOverride,
                    })
                  }
                  className="rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-heading focus:border-accent focus:outline-none"
                >
                  <option value="ERA_DEFAULT">Historical Era Default</option>
                  <option value="SWISS_LEAGUE">Fixed league phase (Single Table)</option>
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
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-ink'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-ink'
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
              <div className="space-y-2.5 rounded-md border border-line bg-inset px-3.5 py-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-heading">
                      Start From Full Qualification Campaign
                    </div>
                    <div className="text-[11px] text-muted">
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
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-emerald-ink">
                        {formatPreview.formatName}
                      </div>
                      <div className="text-[10px] text-muted">{formatPreview.formatDesc}</div>
                    </div>
                    <select
                      aria-label="Qualification Format Override"
                      value={state.settings.qualificationFormatMode ?? 'ERA_AUTO'}
                      onChange={(e) =>
                        onUpdateSettings({
                          qualificationFormatMode: e.target.value as QualificationFormatMode,
                        })
                      }
                      className="rounded border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-heading focus:border-accent focus:outline-none"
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
                    <span className="font-bold text-cyan-ink">
                      Olympic Eligibility ({state.currentYear}): {olympicRule.label}
                    </span>
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-ink">
                      {olympicRule.shortTag} · Senior Elo ×{olympicRule.eloImpactMult.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-cyan-ink/80">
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
                <div className="space-y-2 rounded-md border border-line bg-canvas p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-accent-ink">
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
                        className="rounded border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-accent-ink hover:bg-raised"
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
                          className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-heading"
                        >
                          <NationFlag nation={nations[gid]} year={state.currentYear} size="xs" />
                          <span>{nations[gid]?.name ?? gid}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedGuests((prev) => prev.filter((id) => id !== gid))
                            }
                            aria-label={`Remove guest ${nations[gid]?.name ?? gid}`}
                            className="text-muted hover:text-heading"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted">
                      No external guest nations invited for {state.currentYear}.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Invite guest nation"
                      value={guestToAdd}
                      onChange={(e) => setGuestToAdd(e.target.value)}
                      className="min-w-[180px] flex-1 rounded border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-heading focus:border-accent focus:outline-none"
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
                      className="rounded border border-accent/50 bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-accent-ink hover:bg-accent/30 disabled:opacity-40"
                    >
                      + Invite Guest
                    </button>
                  </div>
                </div>
              );
            })()}

            {strictCycles && !anyPlayableThisYear && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                <span className="text-amber-ink">
                  All scheduled competitions for {state.currentYear} are complete or off-cycle.
                </span>
                <button
                  type="button"
                  disabled={state.currentYear>=MAX_TIMELINE_YEAR} onClick={() => onAdvanceYear(1)}
                  className="rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {state.currentYear===MAX_TIMELINE_YEAR?'Calendar complete':'Advance to '+(state.currentYear+1)}
                </button>
              </div>
            )}

            {canHistoricalMode && (curatedQual || curatedFinals) && !choose1930 && (
              <label className="fm-control flex flex-wrap items-center gap-2">
                <input type="checkbox" checked={activeDrawMode==='HISTORICAL_DRAW'} onChange={e=>{
                  chooseDraw(selectedComp, state.currentYear, e.target.checked ? 'HISTORICAL_DRAW' : 'SEEDED_POTS');
                  if(e.target.checked && curatedQual){setWithQualifications(true);setSkipHistoricalYear(undefined);}
                }}/>
                {useQualsNow ? 'Use historical draws for qualifying' : 'Use historical draws'}
                {useQualsNow && <span className="text-xs text-muted">
                  {curatedFinals && curatedFinals.teamCount === effectiveSize
                    ? 'Choose the finals draw after qualifying.' : 'Finals use fresh seeding.'}
                </span>}
              </label>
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
                    fixedAfconHosts ? curatedQual?.hostIds : selectedHosts.length > 0 ? selectedHosts : undefined,
                    launchSize,
                    useQualsNow,
                    fixedAfconHosts ? undefined : inlineVote ?? undefined,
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
                    fixedAfconHosts ? curatedQual?.hostIds : selectedHosts.length > 0 ? selectedHosts : undefined,
                    launchSize,
                    useQualsNow,
                    fixedAfconHosts ? undefined : inlineVote ?? undefined,
                    activeDrawMode,
                    activeGuestIds.length > 0 ? activeGuestIds : undefined
                  );
                }}
                className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-ink transition hover:bg-amber-500/20 disabled:opacity-40"
              >
                <FastForward className="h-3.5 w-3.5" />
                Instant Sim
              </button>
            </div>

            <div className="rounded-md border border-line bg-canvas p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowFriendlySim((v) => !v)}
                  className="flex items-center gap-1.5 font-bold text-ink hover:text-heading"
                >
                  <Swords className="h-3.5 w-3.5 text-sky-ink" />
                  Optional International Friendlies (No Rating/Elo Impact)
                </button>
                <span className="text-[10px] text-muted">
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
                  <div className="mt-2.5 space-y-2.5 border-t border-line pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Friendly Home Nation"
                        value={homeSel}
                        onChange={(e) => setFriendlyHomeId(e.target.value)}
                        className="min-w-[140px] flex-1 rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-heading"
                      >
                        {friendlyPool.map((n) => (
                          <option key={n.id} value={n.id}>{n.name}</option>
                        ))}
                      </select>
                      <span className="text-[10px] font-bold text-muted">vs</span>
                      <select
                        aria-label="Friendly Away Nation"
                        value={awaySel}
                        onChange={(e) => setFriendlyAwayId(e.target.value)}
                        className="min-w-[140px] flex-1 rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-heading"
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
                        className="rounded border border-sky-500/50 bg-sky-500/20 px-3 py-1 text-[11px] font-bold text-sky-ink hover:bg-sky-500/30 disabled:opacity-40"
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
            <div className="fm-header-bar -mx-4 -mt-4 mb-1 flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-muted">
              <Sliders className="h-3.5 w-3.5 text-accent-ink" />
              Engine Parameters
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink"><HelpText>Historical Host Drift</HelpText></span>
                <span className="font-mono-num font-bold text-accent-ink">
                  {state.settings.historicalDrift}%
                </span>
              </div>
              <input
                type="range" aria-label="Historical host drift"
                min={0}
                max={100}
                value={state.settings.historicalDrift}
                onChange={(e) => onUpdateSettings({ historicalDrift: Number(e.target.value) })}
                className="w-full accent-[#7c5cff]"
              />
              <p className="mt-0.5 text-[10px] text-muted">
                0% = real historical hosts · 100% = open Congress vote
              </p>
            </div>

            <MatchModel value={state.settings.matchModel} change={matchModel=>onUpdateSettings({matchModel})}/>
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink"><HelpText>Chaos / Upset Factor</HelpText></span>
                <span className="font-mono-num font-bold text-amber-ink">
                  {state.settings.chaosLevel}%
                </span>
              </div>
              <input
                type="range" aria-label="Upset factor"
                min={0}
                max={95}
                value={state.settings.chaosLevel}
                onChange={(e) => onUpdateSettings({ chaosLevel: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink"><HelpText>Host Advantage</HelpText></span>
                <span className="font-mono-num font-bold text-emerald-ink">
                  +{state.settings.hostAdvantage} Elo
                </span>
              </div>
              <input
                type="range" aria-label="Host advantage"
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
                <span className="text-ink"><HelpText>Goal Scoring Rate</HelpText></span>
                <span className="font-mono-num font-bold text-sky-ink">
                  {state.settings.goalRateMultiplier.toFixed(2)}x
                </span>
              </div>
              <input
                type="range" aria-label="Scoring rate"
                min={0.7}
                max={1.5}
                step={0.05}
                value={state.settings.goalRateMultiplier}
                onChange={(e) => onUpdateSettings({ goalRateMultiplier: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="rounded-md border border-line bg-inset p-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-amber-ink">{eraProfile.label}</span>
                <span className="font-mono-num text-muted">
                  {eraProfile.baseScoringMult.toFixed(2)}x Goals · {eraProfile.disparityMult.toFixed(2)}x Gap
                </span>
              </div>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-line pt-2 text-xs">
                <span className="text-ink"><HelpText>Era Strength Disparity Scaling</HelpText></span>
                <input
                  type="checkbox"
                  checked={state.settings.eraDisparityScaling ?? true}
                  onChange={(e) => onUpdateSettings({ eraDisparityScaling: e.target.checked })}
                  className="accent-[#7c5cff]"
                />
              </label>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-line pt-2 text-xs">
                <div>
                  <span className="text-ink">Strict Historical Cycles</span>
                  <div className="text-[10px] text-muted">OFF = Free Sandbox Calendar</div>
                </div>
                <input
                  type="checkbox"
                  checked={strictCycles}
                  onChange={(e) => onUpdateSettings({ strictCompetitionCycles: e.target.checked })}
                  className="accent-[#7c5cff]"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-md border border-line bg-inset p-3">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-emerald-ink">Anti-Snowball &amp; Historical Drift</span>
                  <div className="text-[10px] text-muted">
                    Soft ceiling + ongoing pullback for teams far from era strength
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
                  <span className="text-ink"><HelpText>Team Strength Drift Rate</HelpText></span>
                  <span className="font-mono-num font-bold text-emerald-ink">
                    {state.settings.strengthDriftRate ?? 60}%
                  </span>
                </div>
                <input
                  type="range" aria-label="Team strength drift"
                  min={0}
                  max={100}
                  disabled={state.settings.eloMeanReversion === false}
                  value={state.settings.strengthDriftRate ?? 60}
                  onChange={(e) => onUpdateSettings({ strengthDriftRate: Number(e.target.value) })}
                  className="w-full accent-emerald-400 disabled:opacity-40"
                />
                <p className="mt-0.5 text-[10px] text-muted">
                  0% = no annual pullback · 100% = stronger generational &amp; era cycles
                </p>
              </div>
            </div>

            <div className="fm-card rounded-md p-3">
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span className="text-ink">Predicted 64-Team World Cup (2030+)</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.settings.enable64TeamWorldCup2030)}
                  onChange={(e) =>
                    onUpdateSettings({ enable64TeamWorldCup2030: e.target.checked })
                  }
                  className="accent-[#7c5cff]"
                />
              </label>
              <p className="mt-1 text-[10px] text-muted">
                Expands 2030+ World Cups to 64 teams (16×4 groups → R32, 62 direct + 2 IC Playoff).
              </p>
              <label className="mt-2 flex cursor-pointer items-center justify-between border-t border-line pt-2 text-xs">
                <span className="text-ink">Disable Historical Bans, Withdrawals &amp; Cancellations</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.settings.ignoreHistoricalBans)}
                  onChange={(e) =>
                    onUpdateSettings({ ignoreHistoricalBans: e.target.checked })
                  }
                  className="accent-rose-400"
                />
              </label>
              <p className="mt-1 text-[10px] text-muted">
                Overrides historical bans, withdrawals, forfeits and optional fixture cancellations for new tournaments.
              </p>
              <div className="mt-2.5 border-t border-line pt-2">
                <label className="mb-1 block text-[11px] font-semibold text-ink">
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
                  className="w-full rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-heading"
                >
                  <option value="ERA_AUTO">Edition rules (including head-to-head)</option>
                  <option value="H2H_FIRST">Head-to-Head First (UEFA / Euro Style)</option>
                  <option value="GOAL_DIFF">Goal Difference First</option>
                  <option value="GOAL_AVERAGE">Goal Average / Ratio (GF ÷ GA)</option>
                  <option value="PLAYOFF_MATCH">Extra Tiebreaker Playoff Match</option>
                </select>
              </div>
              <div className="mt-2.5 border-t border-line pt-2">
                <label className="mb-1 block text-[11px] font-semibold text-ink">
                  World Cup Sizing Mode
                </label>
                <select
                  aria-label="Mid-Save World Cup Sizing Mode"
                  value={state.settings.worldCupSizeMode ?? (state.settings.useHistoricalSize === false ? 'FIXED' : 'HISTORICAL_ERA')}
                  onChange={(e) => {
                    const mode = e.target.value as WorldCupSizeMode;
                    onUpdateSettings({ worldCupSizeMode: mode, useHistoricalSize: mode !== 'FIXED' });
                  }}
                  className="w-full rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-heading"
                >
                  <option value="HISTORICAL_ERA">Historical Timeline (8/12 → 16 → 24 → 32 → 48)</option>
                  <option value="DYNAMIC_MEMBERSHIP">Dynamic by Active FIFA Members</option>
                  <option value="CUSTOM_TIMELINE">Custom Expansion Schedule</option>
                  <option value="FIXED">Fixed Size ({state.settings.worldCupSize}T)</option>
                </select>
              </div>
              <div className="mt-2.5 border-t border-line pt-2">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-ink">Active Competitions</span>
                  <span className="text-[10px] text-muted">
                    {19 - (state.settings.disabledCompetitions?.length ?? 0)}/19
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ disabledCompetitions: [] })}
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      (state.settings.disabledCompetitions?.length ?? 0) === 0
                        ? 'border-accent bg-accent/20 text-heading'
                        : 'border-line bg-canvas text-muted'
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
                        ? 'border-accent bg-accent/20 text-heading'
                        : 'border-line bg-canvas text-muted'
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
                        ? 'border-amber-400 bg-amber-500/20 text-amber-ink'
                        : 'border-line bg-canvas text-muted'
                    }`}
                  >
                    WC Only
                  </button>
                </div>
                <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-[10px] text-muted">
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

            <div className="rounded-md border border-line bg-inset p-3 text-[11px] text-muted">
              Edit results before the next draw. The editor previews affected fixtures and marks generated details.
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
  const nextRound = (activeZone?.currentRound ?? 1) + 1;
  const roundOptions = t.status === 'QUALIFYING' && activeZone
    ? roundDrawOptions(activeZone, t.year, t.type) : [];
  const advancingRound = canAdvanceActiveZoneRound ? nextRound : undefined;
  const roundChoice = (round: number) => {
    if (!activeZone) return null;
    const canSkip = stageOptions(activeZone,t.year).includes(round) && t.drawMode === 'HISTORICAL_DRAW' && !activeZone.completedRounds?.length &&
      activeZone.groups.every(g => g.matches.every(m => !m.played));
    const canChoose = activeZone.zoneStageType !== 'CONCACAF_1934' &&
      !(activeZone.zoneStageType === 'AFRO_ASIA_1958' && round === 4);
    if (!canSkip && !canChoose) return null;
    const historical = wantsRecordedRound(activeZone, round);
    return <div key={round} className="fm-control flex-wrap">
      {canChoose && <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={historical} onChange={e => onConfigureRound(safeZoneIdx, round, e.target.checked, false)}/>
        Use historical Round {round} {recordedPathHosts(t.type,t.year,activeZone) ? 'host draw' : 'draw'}
      </label>}
      {canSkip && <button className="fm-btn" onClick={() => onConfigureRound(safeZoneIdx, round, historical, true)}>
        Start in Round {round}
      </button>}
    </div>;
  };
  const allQualsDone =
    (t.qualificationZones ?? []).length > 0 &&
    (t.qualificationZones ?? []).every((z) => isZoneQualifyingDone(z));
  const pendingGroups=t.status==='QUALIFYING' ? activeZone?.groups : t.status==='GROUPS' ? t.groups : undefined;
  const upcomingFixtures=pendingGroups?.flatMap(g=>g.matches).filter(m=>!m.played && m.homeId && m.awayId)
    .sort((a,b)=>(a.matchday ?? 1)-(b.matchday ?? 1))??[];
  const nextFixture=upcomingFixtures[0];
  const dayCount=upcomingFixtures.filter(m=>(m.matchday??1)===(nextFixture?.matchday??1)).length;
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

  const allMatches = fixtures.matches.filter(m=>!m.resolution);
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
  const totals=matchTotals(playedMatches);
  const pulseBoards = computeTournamentLeaderboards(t, true);
  const pulseTopScorer = pulseBoards.topScorers[0];
  const tiedScorers=pulseBoards.topScorers.filter(s=>s!==pulseTopScorer && s.goals===pulseTopScorer.goals).length;

  const filteredAllMatches = allMatches.filter((m) => {
    if(fixtureStatus==='played'&&!m.played||fixtureStatus==='upcoming'&&m.played)return false;
    if (stageFilter === 'QUAL' && m.stage !== 'QUAL' && m.stage !== 'PLAYOFF') return false;
    if (stageFilter === 'GROUP' && m.stage !== 'GROUP') return false;
    if (stageFilter === 'KO' && (m.stage === 'QUAL' || m.stage === 'PLAYOFF' || m.stage === 'GROUP')) return false;
    if (!matchSearch.trim()) return true;
    const q = matchSearch.trim().toLowerCase();
    const hName = m.homeId ? nations[m.homeId]?.name.toLowerCase() ?? '' : '';
    const aName = m.awayId ? nations[m.awayId]?.name.toLowerCase() ?? '' : '';
    const scorers = (m.goals ?? []).map((g) => g.scorerName.toLowerCase()).join(' ');
    return hName.includes(q) || aName.includes(q) || scorers.includes(q);
  });

  const cardRows = activeSubTab==='STATS' ? rankCards(t,statsIncludeQuals,cardSort) : [];
  const leaderboards = statsIncludeQuals || activeSubTab!=='STATS' ? pulseBoards : computeTournamentLeaderboards(t,false);
  const h2h =
    liveEditingMatch?.homeId && liveEditingMatch?.awayId
      ? computeHeadToHead(
          liveEditingMatch.homeId,
          liveEditingMatch.awayId,
          careerEditions(state),
          null
        )
      : null;

  return (
    <div className="space-y-4 p-4 lg:p-5">
      {/* Header */}
      <div className="cup-header rounded-lg border border-line bg-surface p-4" data-phase={t.status}>
        <div className="cup-overview flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <h2 className="mb-2 text-xl font-extrabold text-heading"><CompetitionLogo code={t.type} size={32}/>{t.name}</h2>
            {t.editionNote&&<p className="mb-1 text-xs text-muted">{t.editionNote}</p>}
            {t.drawMode==='HISTORICAL_DRAW'&&!t.hasQualifications&&t.editionId!==ecuador59&&
              <p className="mb-1 text-xs text-muted">Recorded field · {recordedField(t.type,t.year)?.note??t.teamCount+' teams'}</p>}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {!t.name.includes(String(t.year))&&<span className="rounded bg-accent/20 px-2 py-0.5 font-mono-num font-bold text-accent-ink">
                {t.year}
              </span>}
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                {hostIds.map((hid, idx) => (
                  <span key={hid} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-muted">/</span>}
                    <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                    <strong className="text-heading">{nations[hid]?.name}</strong>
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
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-ink">
                  {t.hasQualifications ? 'Historical qualifying draw' : 'Historical Draw'}
                </span>
              )}
              {t.hasQualifications && t.status !== 'QUALIFYING' && t.useRecordedFinals &&
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-ink">Historical finals draw</span>}
              {(t.autoQualifiedIds?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-ink">
                  <span>
                    {t.type === 'WORLD_CUP' && t.year === 2030
                      ? 'Centenary Opening Hosts (Auto-Qualified):'
                      : 'Auto-Qualified (Holders):'}
                  </span>
                  {t.autoQualifiedIds!.map((aid) => (
                    <span key={aid} className="inline-flex items-center gap-1 text-heading">
                      <NationFlag nation={nations[aid]} year={t.year} size="xs" />
                      <span>{nations[aid]?.name ?? aid}</span>
                    </span>
                  ))}
                </span>
              )}
              {(t.guestIds?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
                  <span>Invited Guests:</span>
                  {t.guestIds!.map((gid) => (
                    <span key={gid} className="inline-flex items-center gap-1 text-heading">
                      <NationFlag nation={nations[gid]} year={t.year} size="xs" />
                      <span>{nations[gid]?.name ?? gid}</span>
                    </span>
                  ))}
                </span>
              )}
              {t.type === 'OLYMPICS' && (
                <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-ink">
                  {getOlympicEligibilityRule(t.year).label}
                </span>
              )}
              {t.hostVote && (
                <span className="rounded bg-raised px-2 py-0.5 text-[10px] text-amber-ink">
                  {t.hostVote.wasHistoricalOutcome ? 'Historical Congress Vote' : 'Alt Congress Vote'}
                </span>
              )}
              {(t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel) && (
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-ink">
                  {t.rulesetSummary ?? getEraCompetitionRules(t.type, t.year).summaryLabel}
                </span>
              )}
              <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-ink">
                {getEraDisciplinaryRules(t.type, t.year, undefined, t.status === 'QUALIFYING').summaryLabel}
              </span>
              {onOpenWorldMap && (
                <button
                  type="button"
                  onClick={() => onOpenWorldMap(t.id)}
                  className="rounded border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-ink hover:bg-sky-500/25"
                >
                  View on Map
                </button>
              )}
            </div>

          </div>

          <div className="cup-actions flex flex-wrap items-center gap-2">
            {nextFixture && <div id="next-matchday" role="status" className="w-full text-xs font-semibold text-muted">
              {activeZone&&t.status==='QUALIFYING'&&activeZone.name+' · '}Matchday {nextFixture.matchday??1} · {dayCount} scheduled fixture{dayCount===1?'':'s'}
            </div>}
            {nextFixture && <button className="fm-btn" onClick={()=>{
              openMatchEditor(nextFixture);
              setWatching(true);
              if(t.status==='QUALIFYING') onSimQualMatchday(safeZoneIdx,nextFixture.id,nextFixture.matchday);
              else onSimGroupStep(nextFixture.id,nextFixture.matchday);
            }}><Play size={14}/>Watch next fixture</button>}
            {t.status === 'QUALIFYING' && !allQualsDone && (
              <>
                {advancingRound && roundOptions.includes(advancingRound) && roundChoice(advancingRound)}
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
                      aria-describedby={nextFixture?"next-matchday":undefined} onClick={() => onSimQualMatchday(safeZoneIdx)}
                      disabled={activeZoneMatchesDone}
                      className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-hover disabled:opacity-40"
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
                      className="rounded-md border border-line bg-raised px-3 py-2 text-xs font-semibold text-heading hover:bg-raised disabled:opacity-40"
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
                    className="flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-ink hover:bg-sky-500/25"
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
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-ink hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim All Qualifiers
                </button>
              </>
            )}

            {t.status === 'QUALIFYING' && allQualsDone && t.playoffPhase === 'PENDING' && (
              <>
                {recordedPlayoffRoutes(t) && (
                  <label className="fm-control cursor-pointer gap-2">
                    <input type="checkbox" aria-label="Use historical intercontinental playoff draw" checked={t.pendingHistoricalPlayoffs === true}
                      onChange={e => onConfigurePlayoffs(e.target.checked)}/>
                    <span>Use historical intercontinental playoff draw
                      <span className="block text-[11px] font-normal text-muted">
                        {t.pendingHistoricalPlayoffs ? 'Use the recorded paths with your qualifiers.' : 'Seed the playoff teams by ranking.'}
                      </span>
                    </span>
                  </label>
                )}
                <button
                  onClick={onDrawQualPlayoffs}
                  className="flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Swords className="h-4 w-4" />
                  Draw Qualification Playoffs ({t.playoffSlots ?? 0} spots)
                </button>
              </>
            )}

            {t.status === 'QUALIFYING' && t.playoffPhase === 'ACTIVE' && (
              <>
                <button
                  onClick={()=>onSimPlayoffRound()}
                  className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Sim Playoff Round
                </button>
                <button
                  onClick={onSimAllPlayoffs}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-ink hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim All Playoffs
                </button>
              </>
            )}

            {t.status === 'QUALIFYING' &&
              allQualsDone &&
              (t.playoffPhase === 'NONE' || t.playoffPhase === 'DONE' || !t.playoffPhase) && (
                <>
                  {recordedFinalsOption(t) && (
                    <label className="fm-control cursor-pointer gap-2">
                      <input type="checkbox" aria-label="Use historical finals draw" checked={t.pendingHistoricalFinals === true}
                        onChange={e => onConfigureFinals(e.target.checked)}/>
                      <span>Use historical finals draw
                        <span className="block text-[11px] font-normal text-muted">
                          {t.pendingHistoricalFinals ? 'New qualifiers fill vacant places where possible.' : 'Seed all qualified teams from scratch.'}
                        </span>
                      </span>
                    </label>
                  )}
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
                </>
              )}

            {t.status === 'GROUPS' && !allGroupsDone && (
              <>
                {t.type==='NATIONS_LEAGUE' && t.year===2027 && t.drawMode==='HISTORICAL_DRAW' &&
                  t.groups.every(g=>g.matches.every(m=>!m.played)) &&
                  <button className="fm-btn" onClick={onStartRecordedUnl}>Use real results · Start at knockouts</button>}
                <button
                  aria-describedby={nextFixture?"next-matchday":undefined} onClick={()=>onSimGroupStep()}
                  className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Sim Matchday
                </button>
                {showWindowSimBtn && t.type === 'NATIONS_LEAGUE' && (
                  <button
                    onClick={onSimCurrentYearWindow}
                    className="flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-ink hover:bg-sky-500/25"
                    title={`Simulate all League Phase fixtures scheduled on or before ${state.currentYear}`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Sim {state.currentYear} Window
                  </button>
                )}
                <button
                  onClick={onSimAllGroups}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-ink hover:bg-amber-500/20"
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
                  className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Play next round
                </button>
                <button
                  onClick={onSimTournamentToEnd}
                  className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-ink hover:bg-amber-500/20"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Simulate to final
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
                  className="flex items-center gap-1.5 rounded-md border border-accent/40 bg-accent/10 px-2.5 py-2 text-xs font-semibold text-accent-ink hover:bg-accent/20"
                  title="Pause this competition and return to the international timeline"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause<span className="pause-detail"> and return to timeline</span></span>
                </button>
                <button
                  type="button"
                  onClick={onAbandonTournament}
                  className="fm-btn text-rose-ink"
                  title="Review tournament rollback"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-start gap-2 empty:hidden">
            {t.status === 'QUALIFYING' && t.drawMode === 'HISTORICAL_DRAW' && activeZone && (activeZone.currentRound ?? 1) === 1 &&
              historicalFixtureCancellations.filter(d => d.competition === t.type && d.year === t.year &&
                activeZone.groups.some(g => g.nationIds.includes(d.home) && g.nationIds.includes(d.away))).map(d => {
                const fixture = activeZone.groups.flatMap(g => g.matches).find(m => m.homeId === d.home && m.awayId === d.away);
                return <label key={fixtureCancellationKey(d)} className="fm-control">
                  <input type="checkbox" checked={Boolean(fixture)} disabled={fixture?.played}
                    onChange={e => onSetFixtureCancellation(safeZoneIdx, fixtureCancellationKey(d), !e.target.checked)}/>
                  Play {nations[d.home]?.name ?? d.home} vs {nations[d.away]?.name ?? d.away}
                  {!fixture ? ' · historically cancelled (restore match)' : fixture.played ? ' · played' : ' · scheduled'}
                </label>;
              })}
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
            {roundOptions.filter(round => round !== advancingRound).map(roundChoice)}
            {activeZone && <details className="fm-disclosure" onToggle={e => setReportOpen(e.currentTarget.open)}>
              <summary className="cursor-pointer">Historical replay report</summary>
              {reportOpen && <Suspense fallback={<p>Loading historical results…</p>}>
                <ReplayReport tournament={t} zone={activeZone} nations={nations} onInspect={id=>{
                  const match=fixtures.byId.get(id);
                  if(match) openMatchEditor(match);
                }}/>
              </Suspense>}
            </details>}
            {entryDecisions.some(d => d.year === t.year && d.competition === t.type) &&
              <BranchComparison key={JSON.stringify([t.id,t.year,t.type])} tournament={t} nations={nations}/>}
            {activeZone?.reviewPlayoffEligibility && activeZone.currentRound===1 && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={activeZone.playoffExclusions?.includes('russia') ?? false}
              onChange={e=>onSetPlayoffDecision(safeZoneIdx,e.target.checked)}/>Suspend Russia after the group stage</label>}
            {activeZone?.reviewPlayoffEligibility && activeZone.currentRound===1 && <button className="fm-btn"
              onClick={() => onForkEligibility(safeZoneIdx,!activeZone.playoffExclusions?.includes('russia'),'russia')}>
              Export alternate pre-draw branch
            </button>}
        </div>

        {/* Procedure Banner */}
        {t.procedureNote && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-inset px-3 py-1.5 text-[11px] text-ink">
            <span>{t.procedureNote}</span>
            {t.secondStageLabel && (
              <span className="rounded bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-accent-ink">
                {t.secondStageLabel}
              </span>
            )}
          </div>
        )}

        {/* Future Finals Waiting Notice */}
        {needsFutureWaitNotice && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-ink">
            <span>
              Current calendar year is <strong className="font-mono-num">{state.currentYear}</strong>; Finals take place in{' '}
              <strong className="font-mono-num">{t.year}</strong>. Pause this campaign before advancing the year, or jump straight to the finals.
            </span>
            <button
              type="button"
              onClick={onParkTournament}
              className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
            >
              <Pause className="h-3 w-3" />
              Pause campaign
            </button>
          </div>
        )}

        {t.hasQualifications && <QualifiedTeams key={t.id} tournament={t} state={state} onInspectNation={onInspectNation} />}

        {/* Live Tournament Pulse Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-2.5 text-[11px] text-muted">
          <span>
            Fixtures:{' '}
            <strong className="font-mono-num text-heading">
              {playedMatches.length}/{allMatches.length}
            </strong>
          </span>
          <span>
            Goals:{' '}
            <strong className="font-mono-num text-emerald-ink">
              {totals.goals} ({totals.perGame}/game{totals.awards>0 && ` on field · ${totals.awards} awarded`})
            </strong>
          </span>
          {pulseTopScorer && (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span>Top Scorer:</span>
              <NationFlag
                nation={nations[pulseTopScorer.nationId]}
                year={t.year}
                size="xs"
              />
              <strong className="text-amber-ink">
                {pulseTopScorer.playerName} ({pulseTopScorer.goals}G){tiedScorers>0 && ' · '+tiedScorers+' more level'}
              </strong>
            </span>
          )}
        </div>

        {/* Sub-tabs */}
        <div className="mt-2.5 flex flex-wrap gap-1 border-t border-line pt-2.5">
          {t.hasQualifications && (
            <button
              onClick={() => setSubTab('QUALS')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeSubTab === 'QUALS'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-raised hover:text-heading'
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
                ? 'bg-accent text-white'
                : t.groups.length === 0
                  ? 'cursor-not-allowed text-muted'
                  : 'text-muted hover:bg-raised hover:text-heading'
            }`}
          >
            Finals Groups ({t.groups.length})
          </button>
          <button
            disabled={t.knockoutMatches.length === 0}
            onClick={() => setSubTab('BRACKET')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'BRACKET' && t.knockoutMatches.length > 0
                ? 'bg-accent text-white'
                : t.knockoutMatches.length === 0
                  ? 'cursor-not-allowed text-muted'
                  : 'text-muted hover:bg-raised hover:text-heading'
            }`}
          >
            Knockout Tree
          </button>
          <button
            onClick={() => setSubTab('MATCHES')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'MATCHES'
                ? 'bg-accent text-white'
                : 'text-muted hover:bg-raised hover:text-heading'
            }`}
          >
            All Fixtures ({allMatches.length})
          </button>
          <button
            onClick={() => setSubTab('STATS')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === 'STATS'
                ? 'bg-accent text-white'
                : 'text-muted hover:bg-raised hover:text-heading'
            }`}
          >
            Player &amp; Team Stats
          </button>
        </div>
      </div>

      {t.invitationRanking && <details className="fm-disclosure fm-data">
        <summary className="cursor-pointer">How the {t.teamCount} teams were picked</summary>
        <p className="my-2 text-xs leading-relaxed">{hostIds.map(id=>nations[id]?.name??id).join(' / ')} · {t.invitationHostMode==='DRAW'?'Random host draw':t.invitationHostMode==='VOTE'?'Congress vote':'Host'}.
          {t.invitationHostMode
            ? ' Each guest is drawn once at most. Higher willingness and shorter trips improve the odds. Ocean crossings reduce them. Weights are relative, and Elo plays no part.'
            : ' This saved edition used the previous Elo ranking with travel and hesitation deductions.'}</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-xs">
          <thead><tr>{(t.invitationHostMode?['Pick','Association','Est. trip','Willingness','Weight','Decision']:
            ['Rank','Association','Elo','Travel cost','Hesitation','Score','Decision']).map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{t.invitationRanking.map((r,i)=><tr key={r.id}>
            <td>{r.invited||!t.invitationHostMode?i+1:'—'}</td><td>{nations[r.id]?.name}</td>
            {'weight' in r?<><td>{r.distanceKm.toLocaleString()} km{r.overseas?' · overseas':''}</td>
              <td>{Math.round(r.willingness*100)}%</td><td>{r.weight.toFixed(3)}</td></>:
              [r.elo,r.travel,r.hesitation,r.score].map((n,j)=><td key={j}>{n.toFixed(1)}</td>)}
            <td className={r.invited?'text-emerald-ink':'text-muted'}>{r.invited?'Invited':t.invitationHostMode?'Not drawn':'Outside cutoff'}</td></tr>)}</tbody>
        </table></div>
      </details>}
      <QualificationRoutes t={t} nations={nations}/>
      {/* Champion Banner */}
      {t.status === 'FINISHED' && t.championId && (
        <div className="rounded-lg border border-amber-500/40 bg-surface p-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-ink">
                Champions of {t.year}
              </div>
              <h3 className="flex items-center gap-2.5 text-xl font-extrabold text-heading">
                <NationFlag nation={nations[t.championId]} year={t.year} size="lg" />
                <span>{t.headline}</span>
              </h3>
              {(t.goldenBoot || t.goldenBall) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {t.goldenBoot && (
                    <span className="inline-flex flex-wrap items-center gap-1.5 rounded bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-ink">
                      <Award className="h-3.5 w-3.5 text-amber-ink" />
                      Golden Boot: {t.goldenBoot.playerName}
                      <NationFlag
                        nation={nations[t.goldenBoot.nationId]}
                        year={t.year}
                        size="xs"
                      />
                      <span>({t.goldenBoot.goals}G)</span>
                      {t.sharedGoldenBoot?.map((s,i)=><span key={i}>· {s.playerName} ({nations[s.nationId]?.code})</span>)}
                    </span>
                  )}
                  {t.goldenBall && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-ink">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-ink" />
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
              <ul className="space-y-0.5 pt-1 text-xs text-ink">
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-xs">
              <div>
                <span className="font-bold text-accent-ink">{t.qualificationFormatName}</span>
                {t.qualificationFormatDesc && (
                  <span className="ml-2 text-muted">{t.qualificationFormatDesc}</span>
                )}
              </div>
              {t.playoffSlots ? (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-ink">
                  +{t.playoffSlots} Playoff Finals Spot{t.playoffSlots > 1 ? 's' : ''}
                </span>
              ) : null}
            </div>
          )}

          {(t.playoffMatches ?? []).length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-surface p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4 text-amber-ink" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-ink">
                    {t.usedHistoricalPlayoffs && <span className="text-amber-ink">Historical paths · </span>}
                    Qualification Playoff Bracket ({t.playoffSlots} Finals Spot
                    {(t.playoffSlots ?? 0) > 1 ? 's' : ''})
                  </h3>
                </div>
                <span className="font-mono-num text-[11px] text-muted">
                  {(t.playoffMatches ?? []).filter((m) => m.played).length}/
                  {(t.playoffMatches ?? []).length} Played
                </span>
              </div>

              {(t.playoffMatches ?? []).some((m) => m.id.startsWith('PS_')) && (
                <div className="mb-3">
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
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
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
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
                      ? 'border-accent bg-accent/20 text-heading'
                      : 'border-line bg-surface text-muted hover:text-heading'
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
            const archivedZone = getHistoricalQualifyingDraw(t.type,t.year)?.zones.find(z=>z.id===zone.id && z.currentRound===activeRoundNum);
            const simulatedRedraw = t.drawMode==='HISTORICAL_DRAW' && !archivedZone?.pots && !zone.drawPots?.length && zone.groups.length>1;
            const displayPots = inspectedEntry ? inspectedEntry.drawPots : zone.drawPots;
            const displayByes = inspectedEntry ? inspectedEntry.byeTeamIds : zone.byeTeamIds;
            const isTwoLegTiesView =
              displayGroups.length > 0 &&
              displayGroups.every(
                (g) => (g.nationIds.length===1 && (g.withdrawnIds?.length || g.suspendedIds?.length) && zone.isKnockoutTies) || g.nationIds.length === 2 && (g.matches.length === 1 || g.matches.length === 2 || Boolean(g.walkoverWinnerId))
              );

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-accent/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-accent-ink">
                      Round {inspectedEntry ? inspectedEntry.round : activeRoundNum}/{totalRoundNum}
                    </span>
                    <span className="font-bold text-heading">
                      {inspectedEntry ? inspectedEntry.label : zone.roundLabel ?? zone.name}
                    </span>
                    {(displayByes?.length ?? 0) > 0 && (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-ink">
                        {displayByes!.length} {zone.zoneStageType === 'CONCACAF_HEX' ? 'teams enter later' : 'Top Seeds Bye to Next Round'}
                      </span>
                    )}
                    {!inspectedEntry && zone.drawMethodLabel && (
                      <span className="text-[11px] text-muted">
                        · {zone.drawMethodLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {completedRounds.length > 0 && (
                      <div className="flex max-w-full flex-wrap items-center gap-1 rounded border border-line bg-canvas p-0.5 text-[10px]">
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
                                ? 'bg-accent text-white'
                                : 'text-muted hover:text-heading'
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
                              : 'text-muted hover:text-heading'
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
                        className="rounded border border-line bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent hover:text-heading"
                      >
                        {showQualPots ? 'Hide Draw Pots' : `View Draw Pots (${displayPots!.length})`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowGroupFixtures((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                        !showGroupFixtures
                          ? 'border-accent bg-accent/20 text-accent-ink'
                          : 'border-line bg-inset text-ink hover:border-accent hover:text-heading'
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
                        {t.type==='AFCON' && t.year===2027 && zone.zoneStageType==='AFCON_2027' &&
                          zone.currentRound===2 && !zone.groups.some(g=>g.matches.some(m=>m.played)) &&
                          <button type="button" className="fm-btn" onClick={()=>onConfigureRound(safeZoneIdx,2,true,false)}>
                            Historical Draw
                          </button>}
                        <button
                          type="button"
                          onClick={() => {
                            setQualSwapMode((v) => !v);
                            setQualSwapSource(null);
                            setConfirmQualRedraw(false);
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                            qualSwapMode
                              ? 'border-accent bg-accent text-white'
                              : 'border-line bg-inset text-ink hover:border-accent hover:text-heading'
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
                            className="inline-flex items-center gap-1 rounded border border-amber-500/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-ink hover:bg-amber-500/30"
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
                            className="inline-flex items-center gap-1 rounded border border-line bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-amber-400/60 hover:text-amber-ink"
                          >
                            <Shuffle className="h-3 w-3" />
                            {simulatedRedraw ? 'Redraw with simulated pots' : 'Redraw'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {qualSwapMode && !inspectedEntry && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/50 bg-accent/10 px-3.5 py-2 text-xs text-heading">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="h-3.5 w-3.5 text-accent-ink" />
                      {qualSwapSource ? (
                        <span className="flex items-center gap-1.5">
                          <span>Selected</span>
                          <NationFlag nation={nations[qualSwapSource.nationId]} year={t.year} size="xs" />
                          <strong className="text-heading">
                            {nations[qualSwapSource.nationId]?.name ?? qualSwapSource.nationId}
                          </strong>
                          <span className="text-ink">— click any other team or Bye slot to swap</span>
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
                      className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink hover:text-heading"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {!inspectedEntry && zone.unlPlayoffIds && zone.unlPlayoffIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-accent-ink">
                      Nations League Pathway Entrants ({zone.unlPlayoffIds.length}):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {zone.unlPlayoffIds.map((uid) => (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => onInspectNation(uid)}
                          className="inline-flex items-center gap-1.5 rounded border border-indigo-400/30 bg-inset px-2 py-0.5 text-[11px] font-semibold text-heading hover:border-indigo-400"
                        >
                          <NationFlag nation={nations[uid]} year={t.year} size="xs" />
                          <span>{nations[uid]?.name ?? uid}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showQualPots && displayPots && displayPots.length > 0 && (
                  <PotGrid method={inspectedEntry?undefined:zone.drawMethodLabel}
                    original={getHistoricalQualifyingDraw(t.type,t.year)?.zones.find(z=>z.id===zone.id && (z.currentRound??1)===(inspectedEntry?.round??activeRoundNum))?.pots}
                    pots={displayPots} state={state} year={t.year}/>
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

                    const regionalAfc = stType === 'REGIONAL_PATH' && t.type === 'WORLD_CUP' &&
                      zone.confederation === 'AFC' && [2010, 2014].includes(t.year);
                    const legacyAfcFinalGroups = regionalAfc ? displayedRound === 4 : displayedRound === 3 &&
                      ['AFC_2006', 'AFC_2010_14', 'AFC_WC_32'].includes(stType);
                    const afcMixedRound = legacyAfcFinalGroups ||
                      (stType === 'AFC_2026' && [3, 4].includes(displayedRound));
                    const cafRunnerRace = stType === 'CAF_2026' && displayedRound === 1;
                    const concacafRunnerRace = stType === 'CONCACAF_2026' && displayedRound === 3;
                    const playoffDestination = cafRunnerRace ? 'Advance to CAF playoff'
                      : concacafRunnerRace ? 'Advance to intercontinental playoff'
                      : legacyAfcFinalGroups ? `Advance to AFC Round ${displayedRound + 1} playoff`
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
                      (regionalAfc && displayedRound === 3) ||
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
                      groupRuleHint = `Top ${groupDirectCutoff} qualify for World Cup · Next place to AFC Round ${displayedRound + 1} playoff`;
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
                    } else if (stType === 'CONCACAF_HEX' && t.year === 2014 && displayedRound === 2) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 0;
                      groupRuleHint = 'Group winner advances to the semifinals';
                    } else if (stType === 'CONCACAF_HEX' && displayedRound === totalRoundNum-1) {
                      groupDirectCutoff = 2;
                      groupPlayoffCutoff = 0;
                      groupRuleHint = 'Top two advance to the Hexagonal';
                    } else if (stType === 'CONCACAF_HEX' && t.year === 2002 && displayedRound === 1 && group.nationIds.length === 3) {
                      groupDirectCutoff = 1;
                      groupPlayoffCutoff = 2;
                      groupRuleHint = '1st to semifinals · 2nd to interzonal playoffs';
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
                    const belfastGroups = t.type==='EUROS' && t.year===2028 && displayedRound===1 && gCount===12;
                    if(zone.zoneStageType==='AFCON_2027' && displayedRound===2){
                      const hosts=group.nationIds.filter(id=>t.hostIds?.includes(id)).length;
                      groupDirectCutoff=2;
                      groupPlayoffCutoff=0;
                      isBestRunnerUpFormat=false;
                      groupRuleHint=hosts ? 'Hosts qualify automatically · '+(2-hosts)+' non-host place' : 'Top two qualify';
                    }
                    if(stType==='REGIONAL_PATH' && displayedRound<totalRoundNum){
                      if(t.type==='ASIAN_CUP' && displayedRound===2){
                        groupDirectCutoff=1;
                        groupPlayoffCutoff=2;
                        groupRuleHint='Winners and best runners-up qualify · other teams enter groups or playoffs';
                      } else if(t.type==='ASIAN_CUP' && t.year===2019 && displayedRound===3){
                        groupRuleHint='Winner joins final groups · loser enters playoff II';
                      } else if(zone.confederation==='OFC'){
                        if(t.year===1998 && displayedRound===1 && displayGroups[0]===group){
                          groupDirectCutoff=1;
                          groupPlayoffCutoff=2;
                          groupRuleHint='Winner advances · second enters island playoff';
                        }
                        if(t.year===2010 && displayedRound<=3){
                          const bronze=displayedRound===3 && displayGroups[1]===group;
                          groupDirectCutoff=bronze?1:2;
                          groupRuleHint=bronze?'Winner advances':displayedRound===1?'Top two reach semifinals':
                            displayedRound===2?'Winner plays for gold · loser plays for bronze':'Both finalists advance';
                        }
                        if(t.year===2022 && displayedRound===2){
                          groupDirectCutoff=2;
                          groupRuleHint='Top two reach semifinals';
                        }
                      } else if(zone.confederation==='AFC' && !regionalAfc){
                        const index=displayGroups.indexOf(group);
                        if([1974,1982].includes(t.year) && displayedRound===1){
                          groupDirectCutoff=2;
                          groupRuleHint='Result assigns both teams to groups';
                        } else if(displayedRound===2 && ((t.year===1974 && index<2) || (t.year===1982 && index>=3))){
                          groupDirectCutoff=2;
                          groupRuleHint='Top two reach semifinals';
                        } else if(t.year===1978 && displayedRound===1 && index===0){
                          groupDirectCutoff=2;
                          groupRuleHint='Top two play for the final group place';
                        }
                      }
                    }
                    if(belfastGroups) groupRuleHint='Winner and eight best runners-up qualify directly';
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
                      } else if (!belfastGroups) {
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
                    const isClinchedForTop = groupClinchCheck(group, standings, ptsPerWin);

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
                      if(zone.zoneStageType==='AFCON_2027' && displayedRound===2){
                        if(t.hostIds?.includes(nationId)) return {kind:'DIRECT',label:'Qualified as host'};
                        const places=2-group.nationIds.filter(id=>t.hostIds?.includes(id)).length;
                        const inPlace=standings.filter(r=>!t.hostIds?.includes(r.nationId)).slice(0,places).some(r=>r.nationId===nationId);
                        if(!standings.some(r=>r.played)) return {kind:'NONE',label:''};
                        return inPlace ? {kind:'DIRECT',label:groupDone?'Qualified':'In qualifying place'} : {kind:'NONE',label:groupDone?'Eliminated':''};
                      }
                      if (t.type==='AFCON' && group.nationIds.some(id=>t.hostIds?.includes(id)) && t.year>=2019) {
                        if(t.hostIds?.includes(nationId)) return {kind:'DIRECT',label:'Qualified as host'};
                        const best=standings.find(r=>!t.hostIds?.includes(r.nationId));
                        return best?.nationId===nationId?{kind:'DIRECT',label:'Best non-host'}:{kind:'NONE',label:''};
                      }
                      if(zone.id==='zone_custom_open' && displayGroups.length>directCount){
                        if(idx>0)return {kind:'NONE',label:''};
                        if(!allZoneGroupsDone) return {kind:'BUBBLE',label:'Best group winners'};
                        return extractZoneSlotOutcomes(zone,nations,t.year,t.type).directIds.includes(nationId)
                          ? {kind:'DIRECT',label:'Qualified'}:{kind:'NONE',label:'Eliminated'};
                      }
                      if (idx===1 && group.nationIds.length===4 && is1990RunnerComparison(zone,t.year,t.type)) {
                        if(!allZoneGroupsDone) return {kind:'BUBBLE',label:'Two best runners-up qualify'};
                        return extractZoneSlotOutcomes(zone,nations,t.year,t.type).directIds.includes(nationId)
                          ? {kind:'DIRECT',label:'Qualified as best runner-up'} : {kind:'NONE',label:'Eliminated'};
                      }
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
                      if(belfastGroups && zone.lockedQualifiedIds?.includes(nationId)) return {kind:'DIRECT',label:'Qualified for EURO 2028'};
                      if(belfastGroups && idx===1){
                        if(!allZoneGroupsDone) return {kind:'BUBBLE',label:'Best runners-up race'};
                        const best=computeNormalizedPlaceRanking(displayGroups,1,nations,t.year,t.type,'UEFA').slice(0,8);
                        return best.includes(nationId)?{kind:'DIRECT',label:'Best runner-up'}:{kind:'PLAYOFF',label:'Play-off or reserved host place'};
                      }
                      const inQualSpot =
                        !afcMixedRound && !inspectedEntry && qualSet.size > 0
                          ? qualSet.has(nationId)
                          : isClinchedForTop(idx, groupDirectCutoff);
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
                        isClinchedForTop(idx, groupPlayoffCutoff)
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
                        isClinchedForTop(idx, groupIcCutoff)
                      ) {
                        return { kind: 'BUBBLE', label: 'Inter-confederation play-offs' };
                      }
                      return { kind: 'NONE', label: '' };
                    };

                    return (
                      <div key={group.name} className="space-y-0">
                        {group.nationIds.filter(id=>zone.finalsExcludedIds?.includes(id)).map(id=><p key={id} className="p-2 text-xs text-red-ink">{nations[id]?.name} · Suspended from finals. The next eligible finisher takes its place.</p>)}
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

                        <GroupActions group={group}
                          simulate={t.status==='QUALIFYING' && !inspectedEntry && !qualSwapMode ? ()=>onSimGroup(groupIdx,safeZoneIdx) : undefined}
                          viewing={showGroupFixtures && qualFixtureGroup === group.name}
                          open={()=>{setQualFixtureGroup(group.name);setShowGroupFixtures(true)}}
                        />
                      </div>
                    );
                  })}
                </div>

                {is1990RunnerComparison(zone,t.year,t.type) && <CrossGroupRankingTable title="Runners-up · Groups 1, 2 and 4"
                  rows={placeRows(displayGroups.filter(g=>g.nationIds.length===4),1,nations,t.year,t.type,'UEFA')}
                  directCutoff={2} playoffCutoff={2} directLabel="Qualifies" nations={nations} year={t.year} onInspectNation={onInspectNation}/>}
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

                  if (stType === 'EURO_PLAYOFF_24' && t.year===2028 && displayedRound===1 && gCount===12) {
                    posIdx=1;
                    title='Ranking of runners-up';
                    directCut=8;
                    poCut=12;
                    poLbl='Play-off or reserved host place';
                  } else if (stType === 'EURO_PLAYOFF_24' && displayedRound === 1 && gCount === 9 && directCount >= 22) {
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
                    const belfast=t.year===2028 && t.type==='EUROS' && (zone.completedRounds?.[0]?.groups ?? zone.groups).length===12;
                    const leagueGroups=zone.completedRounds?.[0]?.groups ?? zone.groups;
                    const runners=belfast?computeNormalizedPlaceRanking(leagueGroups,1,nations,t.year,t.type,'UEFA'):[];
                    if(belfast && zone.completedRounds?.length){
                      groupRankByTeam.clear();
                      leagueGroups.forEach(g=>computeGroupStandings(g,nations,t.year,t.type,'UEFA').forEach((r,i)=>
                        groupRankByTeam.set(r.nationId,{groupName:g.name.replace('Group ',''),pos:i+1,directCut:1,poCut:2})));
                    }
                    let unlAllocated = 0;
                    const rowMeta = winnerRows.map((w) => {
                      const info = groupRankByTeam.get(w.id);
                      const groupPhaseDone=leagueGroups.every(g=>g.matches.every(m=>m.played));
                      const isDirect = belfast ? groupPhaseDone && (zone.lockedQualifiedIds?.includes(w.id) || info?.pos===1 || runners.slice(0,8).includes(w.id)) : info ? info.pos <= info.directCut : false;
                      const isRunnerUpPo = belfast ? groupPhaseDone && !isDirect && runners.slice(8).includes(w.id) : info ? !isDirect && info.pos <= info.poCut : false;
                      let isUnlPo = false;
                      if (belfast ? zone.unlPlayoffIds?.includes(w.id) : !isDirect && !isRunnerUpPo && unlAllocated < 4) {
                        isUnlPo = true;
                        unlAllocated++;
                      }
                      return { ...w, info, isDirect, isRunnerUpPo, isUnlPo };
                    });
                    return (
                      <div className="rounded-lg border border-indigo-500/30 bg-inset p-3.5 text-xs">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-accent-ink">
                            UNL {unl.year} Group Winners Play-Off Pathway
                          </span>
                          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
                            <span><strong className="text-emerald-ink">&amp;</strong> Direct qualifier</span>
                            <span><strong className="text-amber-ink">&dagger;</strong> Group runner-up play-off</span>
                            <span><strong className="text-sky-ink">‡</strong> UNL play-off berth</span>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-muted">
                                <th className="px-2 py-1">UNL</th>
                                <th className="px-2 py-1">Rank</th>
                                <th className="px-2 py-1"><HelpText>Team</HelpText></th>
                                <th className="px-2 py-1">Qual. Group</th>
                                <th className="px-2 py-1">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rowMeta.map((r) => (
                                <tr
                                  key={r.id}
                                  className={`border-b border-line ${
                                    r.isDirect
                                      ? 'bg-emerald-500/10'
                                      : r.isRunnerUpPo
                                        ? 'bg-amber-500/10'
                                        : r.isUnlPo
                                          ? 'bg-sky-500/15'
                                          : ''
                                  }`}
                                >
                                  <td className="px-2 py-1 font-mono-num font-bold text-muted">{r.league}</td>
                                  <td className="px-2 py-1 font-mono-num text-muted">{r.rank}</td>
                                  <td className="px-2 py-1">
                                    <button
                                      type="button"
                                      onClick={() => onInspectNation(r.id)}
                                      className="inline-flex items-center gap-1.5 font-semibold text-heading hover:underline"
                                    >
                                      <NationFlag nation={nations[r.id]} year={t.year} size="xs" />
                                      <span>{nations[r.id]?.name ?? r.id}</span>
                                      {r.isDirect && <span className="text-emerald-ink">&amp;</span>}
                                      {r.isRunnerUpPo && <span className="text-amber-ink">&dagger;</span>}
                                      {r.isUnlPo && <span className="text-sky-ink">‡</span>}
                                    </button>
                                  </td>
                                  <td className="px-2 py-1 font-mono-num text-ink">
                                    {r.info ? `${r.info.groupName} (#${r.info.pos})` : '—'}
                                  </td>
                                  <td className="px-2 py-1 text-[10px]">
                                    {r.isDirect ? (
                                      <span className="font-semibold text-emerald-ink">Qualified directly</span>
                                    ) : r.isRunnerUpPo ? (
                                      <span className="font-semibold text-amber-ink">Runner-up play-off</span>
                                    ) : r.isUnlPo ? (
                                      <span className="font-semibold text-sky-ink">UNL Play-off spot</span>
                                    ) : (
                                      <span className="text-muted">{belfast && !leagueGroups.every(g=>g.matches.every(m=>m.played)) ? 'Qualifying in progress' : 'Not needed / Eliminated'}</span>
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs">
              <span className="font-semibold text-amber-ink">
                {t.secondStageLabel ?? 'Second Group Stage'}
              </span>
              <div className="flex rounded border border-line bg-canvas p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInspectFirstStage(true)}
                  className={`rounded px-2.5 py-1 transition ${
                    showingFirstStage ? 'bg-accent text-white' : 'text-muted hover:text-white'
                  }`}
                >
                  First Round Groups ({t.firstStageGroups!.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectFirstStage(false)}
                  className={`rounded px-2.5 py-1 transition ${
                    !showingFirstStage ? 'bg-amber-500 text-slate-950' : 'text-muted hover:text-white'
                  }`}
                >
                  {t.finalsFormat === 'FINAL_GROUP_STAGE' ? 'Final Round-Robin Group' : `Second Stage (${t.groups.length})`}
                </button>
              </div>
            </div>
          )}

          {(t.finalsDrawPots?.length || t.finalsDrawMethodLabel || (!showingFirstStage && t.knockoutMatches.length === 0)) && (
            <div className="space-y-2 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">
                  {t.finalsDrawMethodLabel ?? 'Finals Group Draw'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {t.finalsDrawPots && t.finalsDrawPots.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowFinalsPots((v) => !v)}
                      className="rounded border border-line bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent hover:text-heading"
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
                        ? 'border-accent bg-accent/20 text-accent-ink'
                        : 'border-line bg-inset text-ink hover:border-accent hover:text-heading'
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
                            ? 'border-accent bg-accent text-white'
                            : 'border-line bg-inset text-ink hover:border-accent hover:text-heading'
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
                          className="inline-flex items-center gap-1 rounded border border-amber-500/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-ink hover:bg-amber-500/30"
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
                          className="inline-flex items-center gap-1 rounded border border-line bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-amber-400/60 hover:text-amber-ink"
                        >
                          <Shuffle className="h-3 w-3" />
                          {t.drawMode==='HISTORICAL_DRAW' && !getHistoricalFinalsDraw(t.type,t.year)?.pots && !t.finalsDrawPots?.length && t.year>1930 && t.type!=='NATIONS_LEAGUE' ? 'Redraw with simulated pots' : 'Redraw Groups'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {finalsSwapMode && !showingFirstStage && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-accent/50 bg-accent/10 px-3 py-1.5 text-[11px] text-heading">
                  {finalsSwapSource ? (
                    <span className="flex items-center gap-1.5">
                      <span>Selected</span>
                      <NationFlag nation={nations[finalsSwapSource.nationId]} year={t.year} size="xs" />
                      <strong className="text-heading">
                        {nations[finalsSwapSource.nationId]?.name ?? finalsSwapSource.nationId}
                      </strong>
                      <span className="text-ink">— click any team in another Finals group to swap</span>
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
                    className="rounded border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:text-heading"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {showFinalsPots && t.finalsDrawPots && (
                <PotGrid method={t.finalsDrawMethodLabel} original={t.hasQualifications ? undefined : getHistoricalFinalsDraw(t.type,t.year)?.pots} pots={t.finalsDrawPots} state={state} year={t.year}/>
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
                          ? 'border-accent bg-accent text-white'
                          : 'border-line bg-surface text-ink hover:border-accent/60 hover:text-heading'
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
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-surface text-ink hover:border-accent/60 hover:text-heading'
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
                  <div className="grid gap-3 rounded-lg border border-indigo-500/35 bg-inset p-3.5 text-xs md:grid-cols-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-ink">
                        Promoted Next Cycle ({unlSummary.promotedIds.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {unlSummary.promotedIds.map((nid) => (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onInspectNation(nid)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-inset px-2 py-0.5 text-[11px] font-semibold text-emerald-ink hover:border-emerald-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.name ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-ink">
                        Relegated Next Cycle ({unlSummary.relegatedIds.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {unlSummary.relegatedIds.map((nid) => (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onInspectNation(nid)}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-inset px-2 py-0.5 text-[11px] font-semibold text-rose-ink hover:border-rose-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.name ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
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
                            className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-inset px-2 py-0.5 text-[11px] font-semibold text-accent-ink hover:border-indigo-400"
                          >
                            <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                            <span>{nations[nid]?.code ?? nid}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-line bg-inset p-3.5 text-xs">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink">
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
                          <div key={tier} className="rounded border border-line bg-canvas p-2">
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
                              League {tier}
                            </div>
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-line text-[9px] uppercase text-muted">
                                  <th className="py-0.5">Rnk</th>
                                  <th className="py-0.5"><HelpText>Team</HelpText></th>
                                  <th className="py-0.5 text-right">P/R</th>
                                </tr>
                              </thead>
                              <tbody>
                                {members.map((nid) => {
                                  const overallRank = unlSummary.overallRanking.indexOf(nid) + 1;
                                  const isProm = promotedSet.has(nid);
                                  const isRel = relegatedSet.has(nid);
                                  return (
                                    <tr key={nid} className={`border-b border-line last:border-b-0 ${isRel ? "bg-rose-500/15 border-l-2 border-l-rose-400" : isProm ? "bg-emerald-500/15" : ""}`}>
                                      <td className="py-0.5 font-mono-num text-muted">{overallRank}</td>
                                      <td className="py-0.5">
                                        <button
                                          type="button"
                                          onClick={() => onInspectNation(nid)}
                                          className="inline-flex items-center gap-1 text-heading hover:underline"
                                        >
                                          <NationFlag nation={nations[nid]} year={t.year} size="xs" />
                                          <span className="truncate">{nations[nid]?.name ?? nid}</span>
                                        </button>
                                      </td>
                                      <td className="py-0.5 text-right font-bold">
                                        {isProm ? (
                                          <span className="text-emerald-ink">▲</span>
                                        ) : isRel ? (
                                          <span className="text-rose-ink">▼</span>
                                        ) : (
                                          <span className="text-muted">—</span>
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
                ? finalsGcnt === 24 ? 16 : finalsGcnt === 12
                  ? 8
                  : finalsGcnt === 6
                    ? 4
                    : finalsGcnt === 3
                      ? 2
                      : 0
                : 0;
            const finalsThirdTable =
              finalsThirdQuota > 0
                ? buildCrossGroupRankingRows(displayedGroups, 2, nations, t.year, t.type, undefined, true)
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
              : isCopa2x5 || (gCnt===16 && standings.length>=6)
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
            const swissCutoff = leagueCutoff(standings.length);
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
                    if(!tier){
                      const outcome=finalsOutcome(t,showingFirstStage,singleTableCrown,nid);
                      if(outcome) return outcome;
                    }
                    if(unlSummary?.relegatedIds.includes(nid)) return {kind:'RELEGATED',label:'Relegated'};
                    if(unlSummary?.promotedIds.includes(nid)) return {kind:'DIRECT',label:'Promoted'};
                    if(tier && t.knockoutMatches.some(m=>m.stage==='PLAYOFF'&&m.matchday===2&&m.played&&(m.homeId===nid||m.awayId===nid))) return {kind:'NONE',label:'Stays in league'};
                    if(tier && (t.leagueFormatYear ?? t.year)===2027) {
                      const leg=t.knockoutMatches.find(m=>m.stage==='PLAYOFF'&&m.matchday===2&&(m.homeId===nid||m.awayId===nid));
                      if(leg) return leg.homeId===nid?{kind:'BUBBLE',label:'Relegation play-off'}:{kind:'PLAYOFF',label:'Promotion play-off'};
                      if(tier==='D') return {kind:'DIRECT',label:'Moves to League C'};
                      if(tier==='A' && idx<2) return {kind:'DIRECT',label:'Advance to UNL QF'};
                      if(tier!=='A' && idx===0) return {kind:'DIRECT',label:'Promoted'};
                      if(!unlSummary && (tier==='B'||tier==='C') && idx===1) return {kind:'PLAYOFF',label:'Promotion play-off'};
                      if(!unlSummary && tier==='B' && idx===3) return {kind:'BUBBLE',label:'Relegation play-off'};
                      return {kind:'NONE',label:''};
                    }
                    if(isUnlModern && tier==='C' && idx===totalRows-1) return {kind:'BUBBLE',label:unlSummary?'Relegation play-off':'Relegation / play-off'};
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

                <GroupActions group={group}
                  simulate={t.status==='GROUPS' && !showingFirstStage && !finalsSwapMode ? ()=>onSimGroup(fGroupIdx) : undefined}
                  viewing={showGroupFixtures && finalsFixtureGroup === group.name}
                  open={()=>{setFinalsFixtureGroup(group.name);setShowGroupFixtures(true)}}
                />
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

      {activeSubTab==='BRACKET' && t.movementBaseline && <section className="rounded-lg border border-line bg-surface p-4">
        <h3 className="mb-3 font-bold text-heading">Promotion and relegation play-offs</h3>
        <div className="grid gap-3 sm:grid-cols-2">{t.knockoutMatches.filter(m=>m.stage==='PLAYOFF'&&m.matchday===1).map(first=>{
          const second=t.knockoutMatches.find(m=>m.id===first.id.replace(/_1$/,'_2'));
          if(!second) return null;
          return <div key={first.id} className="rounded border border-line p-2">
            {[first,second].map(m=><button key={m.id} onClick={()=>openMatchEditor(m)} className="block w-full rounded p-2 text-left text-xs hover:bg-raised">Leg {m.matchday} · {nations[m.homeId!]?.name} {m.played?m.homeScore+'–'+m.awayScore:'vs'} {nations[m.awayId!]?.name}</button>)}
            {second.tieWinnerId&&<strong className="text-xs text-emerald-ink">{nations[second.tieWinnerId]?.name} win the tie</strong>}
          </div>;
        })}</div></section>}
      {/* 3. KNOCKOUT BRACKET */}
      {activeSubTab === 'BRACKET' && t.knockoutMatches.length > 0 && (
        <div className="space-y-4">
          <div className="bracket-panel max-h-[78vh] overflow-auto rounded-lg border border-line bg-surface p-3">
            <div className="bracket-rounds">
              {stagesPresent.map((stage) => {
                const stageMatches = t.knockoutMatches.filter((m) => m.stage === stage);
                const returnLegs = new Map(stageMatches.filter(m => m.firstLegId).map(m => [m.firstLegId, m]));
                const ties = stageMatches.filter(m => !m.firstLegId || !fixtures.byId.has(m.firstLegId));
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
                  <div key={stage} className="bracket-round">
                    <div className="mb-2.5 border-b border-line pb-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-muted">
                      {label}
                    </div>
                    <div className="flex flex-1 flex-col justify-around gap-3">
                      {ties.map(m => {
                        const second = returnLegs.get(m.id);
                        return second ? (
                          <BracketTie key={m.id} first={m} second={second} nations={nations}
                            year={t.year} onOpen={openMatchEditor}/>
                        ) : (
                          <BracketMatchCard key={m.id} match={m} nations={nations} year={t.year}
                            isFinal={stage === 'FINAL'} onClick={() => openMatchEditor(m)}/>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {thirdPlaceMatch && (
            <div className="mx-auto max-w-sm rounded-lg border border-line bg-surface p-3">
              <div className="mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-muted">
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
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
                  aria-pressed={stageFilter===k} onClick={() => setStageFilter(k)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    stageFilter === k
                      ? 'bg-accent text-white'
                      : 'bg-inset text-muted hover:text-heading'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select className="fm-control" value={fixtureStatus} aria-label="Fixture status" onChange={event=>setFixtureStatus(event.target.value)}>
              <option value="all">All matches</option><option value="upcoming">Upcoming</option><option value="played">Results</option>
            </select>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
              <input aria-label="Search nation or scorer"
                type="text"
                placeholder="Search nation or scorer..."
                value={matchSearch}
                onChange={(e) => setMatchSearch(e.target.value)}
                className="w-full rounded-md border border-line bg-canvas py-1.5 pl-8 pr-3 text-xs text-heading"
              />
            </div>
          </div>

          <div className="grid gap-2.5 md:grid-cols-2">
            {!filteredAllMatches.length&&<button className="fm-btn" onClick={()=>{setMatchSearch('');setFixtureStatus('all');setStageFilter('ALL')}}>No matching fixtures · Clear filters</button>}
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
          <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-2.5">
            <span className="text-xs font-bold text-heading">Tournament Leaderboards</span>
            {t.hasQualifications && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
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
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-ink">
                Top Scorers
              </h3>
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {leaderboards.topScorers.map((s, idx) => (
                  <div
                    key={`${s.nationId}_${s.playerName}_${idx}`}
                    className="flex items-center justify-between rounded bg-inset px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-5 font-mono-num text-muted">{idx + 1}</span>
                      <NationFlag nation={nations[s.nationId]} year={t.year} size="xs" />
                      <span className="truncate font-semibold text-heading">{s.playerName}</span>
                    </div>
                    <span className="ml-2 font-mono-num font-bold text-amber-ink">{s.goals}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-sky-ink">
                Top Assisters
              </h3>
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {leaderboards.topAssisters.map((a, idx) => (
                  <div
                    key={`${a.nationId}_${a.playerName}`}
                    className="flex items-center justify-between rounded bg-inset px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-5 font-mono-num text-muted">{idx + 1}</span>
                      <NationFlag nation={nations[a.nationId]} year={t.year} size="xs" />
                      <span className="truncate font-semibold text-heading">{a.playerName}</span>
                    </div>
                    <span className="ml-2 font-mono-num font-bold text-sky-ink">{a.assists}</span>
                  </div>
                ))}
              </div>
            </div>

            <section className="fm-panel fm-data rounded-lg p-3.5 text-xs">
              <h3 className="fm-section-title mb-2">Discipline</h3>
              <label>Rank by <select className="ml-2 rounded border border-line bg-raised px-2 py-1" value={cardSort} onChange={e=>setCardSort(e.target.value as typeof cardSort)}>
                <option value="yellow">Yellow cards</option><option value="red">Red cards</option><option value="ban">Matches suspended</option></select></label>
              {cardRows.length ? <div className="max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="Player discipline"><table className="mt-2 w-full text-left"><thead><tr>
                <th>Player</th><th>Nation</th><th>Yellow</th><th>Red</th><th>Current ban</th>
              </tr></thead><tbody>{cardRows.map(r=><tr key={r.key}><td>{r.name}</td><td>{nations[r.team]?.code}</td><td>{r.yellow}</td>
                <td>{r.red}</td><td>{r.ban ? r.ban+' match'+(r.ban===1?'':'es') : '—'}</td></tr>)}</tbody></table></div> : <p className="mt-2">No recorded cards or active bans.</p>}
            </section>
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-ink">
                Team Metrics
              </h3>
              <p className="mb-2 text-xs text-muted">GF includes awards. Field counts games played on the pitch. Each metric shows its sample count in brackets.</p>
              <div className="max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="Team metrics">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line text-[10px] text-muted">
                    <tr>
                      <th className="py-1.5"><HelpText>Team</HelpText></th>
                      <th className="py-1.5 text-center"><HelpText>GF</HelpText></th>
                      <th className="py-1.5 text-center"><HelpText>xG</HelpText></th>
                      <th>Field</th><th>Shots</th><th className="py-1.5 text-right">Poss</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {leaderboards.teamStats.map((ts) => (
                      <tr key={ts.nationId}>
                        <td className="py-1.5 font-semibold text-heading">
                          <span className="inline-flex items-center gap-1.5">
                            <NationFlag nation={nations[ts.nationId]} year={t.year} size="xs" />
                            <span>{nations[ts.nationId]?.code}</span>
                          </span>
                        </td>
                        <td className="py-1.5 text-center font-mono-num text-emerald-ink">{ts.gf}</td>
                        <td className="py-1.5 text-center font-mono-num text-ink">
                          {ts.totalXg?.toFixed(1)??'—'} {ts.xgSamples>0&&`(${ts.xgSamples})`}
                        </td>
                        <td className="text-center">{ts.onField}/{ts.played}</td>
                        <td className="text-center">{ts.totalShots??'—'} {ts.shotSamples>0&&`(${ts.shotSamples})`}</td>
                        <td className="py-1.5 text-right font-mono-num text-muted">
                          {ts.avgPossession==null?'—':ts.avgPossession+'%'} {ts.possessionSamples>0&&`(${ts.possessionSamples})`}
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
      {watching && liveEditingMatch?.played && <MatchPlayback match={liveEditingMatch} nations={nations} competition={t.name} year={liveEditingMatch.matchYear ?? t.year}
        close={()=>setWatching(false)} remaining={fixtureZone>=0 || fixtureGroup || t?.status==='KNOCKOUT' || liveEditingMatch.stage==='PLAYOFF' ? ()=>{runFixture(true);setWatching(false);setEditingMatchId(null)} : undefined}/>}
      {!(watching && liveEditingMatch?.played) && liveEditingMatch && liveEditingMatch.homeId && liveEditingMatch.awayId && (
        <Modal title="Match centre" onClose={closeEditor}>
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-line bg-surface p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-accent-ink" />
                <h3 className="text-sm font-bold text-heading">
                  {historicalLocked?'Historical match report':liveEditingMatch.played || manualEditor ? 'Match Report & Score Editor' : 'Matchday fixture'}
                </h3>
              </div>
              <button
                aria-label="Close fixture" onClick={closeEditor}
                className="rounded p-1 text-muted hover:bg-raised hover:text-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {plan?.rules.directKicks&&<p className="text-xs">Tied after 90 minutes · straight to penalties</p>}
            {liveEditingMatch.fixtureDate&&<p className="text-xs">{liveEditingMatch.fixtureDate} · {liveEditingMatch.groupName??liveEditingMatch.stage}</p>}
            <div className="sticky top-0 z-10 flex flex-wrap gap-2 bg-surface py-2">
              <button className="fm-btn fm-btn-primary" disabled={locked&&!liveEditingMatch.played} onClick={()=>{if (!liveEditingMatch.played) runFixture(false);setWatching(true)}}><Play size={14}/>{liveEditingMatch.played ? 'Replay fixture' : 'Watch fixture'}</button>
              {!liveEditingMatch.played && <button className="fm-btn" disabled={locked} onClick={()=>runFixture(false)}>Simulate fixture</button>}
              {(fixtureZone>=0 || fixtureGroup || t.status==='KNOCKOUT' || liveEditingMatch.stage==='PLAYOFF') && <button className="fm-btn" onClick={()=>runFixture(true)}><FastForward size={14}/>Sim remaining matchday</button>}
            </div>
              <MatchTravel world={state} match={tournamentFixture(t,liveEditingMatch)} year={liveEditingMatch.matchYear ?? t.year} hosts={hostIds} nations={nations} strength={state.settings.hostAdvantage} />
            {!liveEditingMatch.played&&!manualEditor&&locked&&<p role="alert">{plan?.reason}</p>}
            {!liveEditingMatch.played && !manualEditor ? <div className="space-y-3 border-t border-line pt-3">
              <p className="text-xs text-muted">{t.name} · {liveEditingMatch.groupName ?? liveEditingMatch.stage}</p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center font-bold">
                <span>{nations[liveEditingMatch.homeId]?.name}</span><span className="text-muted">vs</span><span>{nations[liveEditingMatch.awayId]?.name}</span>
              </div>
              <button className="fm-btn" onClick={()=>setManualEditor(true)}>Enter a score manually</button>
            </div> : <div className="space-y-4" onChangeCapture={e=>{
              setStatsRefreshes(0);
              if((e.target as HTMLElement).id!=='reset-preference') setDirtyScore(true);
            }}>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center rounded-md border border-line bg-inset p-3 text-center">
                  <button
                    onClick={() => onInspectNation(liveEditingMatch.homeId!)}
                    className="inline-flex flex-col items-center hover:opacity-80"
                  >
                    <NationFlag
                      nation={nations[liveEditingMatch.homeId]}
                      year={t.year}
                      size="lg"
                    />
                    <div className="mt-1.5 text-xs font-bold text-heading hover:underline">
                      {nations[liveEditingMatch.homeId]?.name}
                    </div>
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={scoreLimit} disabled={locked}
                    aria-label="Home Score"
                    value={editHome}
                    onChange={(e) => setEditHome(e.target.value)}
                    className="mt-2 w-20 rounded border border-line bg-canvas py-1 text-center font-mono-num text-lg font-bold text-heading focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="flex flex-col items-center rounded-md border border-line bg-inset p-3 text-center">
                  <button
                    onClick={() => onInspectNation(liveEditingMatch.awayId!)}
                    className="inline-flex flex-col items-center hover:opacity-80"
                  >
                    <NationFlag
                      nation={nations[liveEditingMatch.awayId]}
                      year={t.year}
                      size="lg"
                    />
                    <div className="mt-1.5 text-xs font-bold text-heading hover:underline">
                      {nations[liveEditingMatch.awayId]?.name}
                    </div>
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={scoreLimit} disabled={locked}
                    aria-label="Away Score"
                    value={editAway}
                    onChange={(e) => setEditAway(e.target.value)}
                    className="mt-2 w-20 rounded border border-line bg-canvas py-1 text-center font-mono-num text-lg font-bold text-heading focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {plan?.tie.first&&<p className="text-xs">First leg · {nations[plan.tie.first.homeId!]?.code} {plan.tie.first.homeScore}–{plan.tie.first.awayScore} {nations[plan.tie.first.awayId!]?.code} · {plan.rules.rules.awayGoalsRule?'Away goals apply':'No away goals'}</p>}
              {liveEditingMatch.tieWinnerId&&<p className="text-xs">{liveEditingMatch.narrative}</p>}
              {liveEditingMatch.lotWinnerId&&<p className="text-xs">{nations[liveEditingMatch.lotWinnerId]?.name} won the draw of lots.</p>}
              {liveEditingMatch.replayScore&&!liveEditingMatch.replay&&<p className="text-xs">This save contains only the replay score.</p>}
              {liveEditingMatch.synthetic&&<p className="text-xs text-muted">Edited result · generated match details</p>}
              {!locked&&<>
                {((plan?.knockout&&!plan.rules.directKicks)||plan?.rules.groupExtra)&&<label className="flex gap-2 text-xs"><input type="checkbox" checked={extra} onChange={e=>setExtra(e.target.checked)}/> Enter the 90-minute score separately</label>}
                {extra&&pairInputs('At 90 minutes',regHome,regAway,setRegHome,setRegAway)}
                {need&&need!=='Lots'&&pairInputs(need,editHomePen,editAwayPen,setEditHomePen,setEditAwayPen)}
                {drawnReplay&&<select className="bg-inset p-2 text-sm" aria-label="Winner by lots" value={lots} onChange={e=>setLots(e.target.value)}>
                  <option value="">Select winner by lots</option>
                  {[liveEditingMatch.homeId,liveEditingMatch.awayId].map(id=><option key={id} value={id}>{nations[id]?.name}</option>)}
                </select>}
                {!locked && dependent>0 && <p className="text-xs text-muted">
                  Standings and ratings update automatically. Later scores stay in place unless the teams or tie-break change.
                </p>}
              </>}
              {editError&&<p role="alert" className="text-sm text-amber-ink">{editError}</p>}

              {/* Head-to-Head Strip */}
              {h2h && h2h.played > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-inset px-3 py-2 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Swords className="h-3.5 w-3.5 text-accent-ink" />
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
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-line bg-inset p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                    Goals &amp; Assists
                  </div>
                  {liveEditingMatch.goals && liveEditingMatch.goals.length > 0 ? (
                    liveEditingMatch.goals.map((g, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-1.5 text-xs ${
                          g.teamId === liveEditingMatch.homeId
                            ? 'justify-start text-emerald-ink'
                            : 'justify-end text-sky-ink'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] text-muted">
                          {g.minute}&apos;
                        </span>
                        <span className="font-semibold">{g.teamOnly?'Team goal':g.scorerName}{g.isOwnGoal?' (OG)':''}</span>
                        {g.isPenalty && <span className="text-[10px] text-amber-ink">(P)</span>}
                        {g.assistName && (
                          <span className="text-[10px] text-muted">
                            (ast. {g.assistName})
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-xs text-muted">0 - 0 Goalless Draw</div>
                  )}
                </div>
              )}

              {liveEditingMatch.played && <details className="rounded-md border border-line bg-inset p-3 text-xs">
                <summary className="cursor-pointer font-bold">Match events</summary>
                <div className="mt-2 max-h-64 overflow-auto">
                  <MatchFeed match={liveEditingMatch} nations={nations} year={liveEditingMatch.matchYear??t.year}/>
                </div>
              </details>}
              {liveEditingMatch.played && liveEditingMatch.stats &&
                <MatchNumbers match={liveEditingMatch} nations={nations}/>}

              {(rankingKicks?.pools??liveEditingMatch.shootoutPools)?.map(pool=>{
                const name=(id:string)=>liveEditingMatch.stats?.lineups?.[pool.teamId]?.find(a=>a.playerId===id)?.name??id;
                return <details key={pool.teamId} className="text-xs text-ink">
                  <summary className="cursor-pointer font-semibold">{nations[pool.teamId]?.name} · {pool.order.length} eligible kickers</summary>
                  <p className="my-1">Keeper · {name(pool.keeperId)}</p>
                  {!!pool.excluded.length&&<p>Excluded to equalise numbers · {pool.excluded.map(name).join(', ')}</p>}
                  <p className="mt-1">{pool.order.map(name).join(' → ')}</p>
                </details>;
              })}
              {([['Penalties', liveEditingMatch.penalties], ['Shootout', shootout]] as const).map(([label,kicks]) =>
                kicks && kicks.length > 0 && <section key={label} className="fm-card rounded-md p-3">
                  <h4 className="fm-section-title">{label}{label==='Shootout'&&` · ${shootoutHome}–${shootoutAway}`}</h4>
                  <ul className="mt-1 divide-y divide-line">
                    {kicks.map((kick,i)=><li key={i} className="flex items-center gap-2 py-1.5 text-xs">
                      <span className="font-mono-num text-muted">{kick.minute ? kick.minute+'′' : '#'+(i+1)+' · '+nations[kick.teamId]?.code}</span>
                      <span className="min-w-0 flex-1"><strong>{kick.taker}</strong> <span className="text-muted">vs {kick.keeper}</span></span>
                      <span className={'rounded px-2 py-1 font-semibold capitalize '+(kick.outcome==='scored'?'bg-emerald-500/10 text-emerald-ink':'bg-amber-500/10 text-amber-ink')}>{kick.outcome}</span>
                    </li>)}
                  </ul>
                </section>)}
              {commandError&&<p role="alert" className="text-sm text-amber-ink">{commandError}</p>}
              {statsRefreshes>0&&liveEditingMatch.stats&&<p role="status" className="text-xs font-semibold text-emerald-ink">
                Stats regenerated for {liveEditingMatch.homeScore}–{liveEditingMatch.awayScore} · Shots {liveEditingMatch.stats.homeShots}–{liveEditingMatch.stats.awayShots} · xG {liveEditingMatch.stats.homeXg.toFixed(2)}–{liveEditingMatch.stats.awayXg.toFixed(2)}
                {' · '}Cards {liveEditingMatch.cards?.length??0} · Penalties {liveEditingMatch.penalties?.length??0}
                {shootoutHome!=null&&` · Shootout ${shootoutHome}–${shootoutAway} (${shootout?.length?shootout.length+' kicks':'score only'})`}
                {statsRefreshes>1&&` (×${statsRefreshes})`}
              </p>}
              {/* Explicit Regeneration & Save Controls */}
              {historicalLocked&&<p className="text-muted text-xs">Recorded before the shared start date · read-only.</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={locked||historicalLocked||!!sharedFixtures&&liveEditingMatch.played} onClick={()=>submitEdit('full')}
                    className="flex items-center gap-1.5 rounded-md border border-line bg-raised px-3 py-2 text-xs font-semibold text-heading hover:bg-raised"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regen Full Result
                  </button>
                  <button
                    type="button"
                    disabled={!!editError||historicalLocked||!!sharedFixtures&&liveEditingMatch.played} onClick={()=>submitEdit('stats')}
                    className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-ink hover:bg-amber-500/20"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Regen Stats for Score
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!!editError||historicalLocked} onClick={()=>submitEdit('save')}
                  className="rounded-md bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  Save Score &amp; Stats
                </button>
              </div>
            </div>}
          </div>
        </Modal>
      )}
    </div>
  );
};

const FormDots: React.FC<{ form: ('W' | 'D' | 'L')[] }> = ({ form }) => {
  if (!form || form.length === 0) return <span className="text-[10px] text-muted">–</span>;
  return (
    <div className="flex items-center justify-center gap-0.5">
      {form.map((res, idx) => (
        <span
          key={idx}
          className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm font-mono-num text-[9px] font-bold ${
            res === 'W'
              ? 'bg-emerald-500/25 text-emerald-ink'
              : res === 'D'
                ? 'bg-slate-600/40 text-ink'
                : 'bg-rose-500/25 text-rose-ink'
          }`}
        >
          {res}
        </span>
      ))}
    </div>
  );
};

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
      className={`flex min-w-[100px] flex-col items-center rounded-md border px-3 py-2.5 text-center transition hover:border-accent ${
        gold ? 'border-amber-400/60 bg-amber-400/10' : 'border-line bg-inset'
      }`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{label}</span>
      <div className="mt-1.5">
        <NationFlag nation={nation} year={year} size="md" />
      </div>
      <span className="mt-1.5 text-xs font-bold text-heading">{nation.name}</span>
    </button>
  );
};

function BracketTie({ first, second, nations, year, onOpen }: {
  first: Match;
  second: Match;
  nations: Record<string, Nation>;
  year: number;
  onOpen: (match: Match) => void;
}) {
  const winner = second.tieWinnerId && nations[second.tieWinnerId];
  const homeTotal = (second.homeScore ?? 0) + (first.awayScore ?? 0);
  const awayTotal = (second.awayScore ?? 0) + (first.homeScore ?? 0);
  const winnerAtHome = second.tieWinnerId === second.homeId;
  const result = second.decidedBy === 'PENS' ? 'on penalties'
    : second.decidedBy === 'REPLAY' ? 'after a replay'
    : second.decidedBy === 'LOTS' ? 'by lot'
    : homeTotal === awayTotal ? 'on away goals' : 'on aggregate';

  return (
    <div className={`overflow-hidden rounded-md border bg-inset ${second.stage === 'FINAL' ? 'border-amber-500/60' : 'border-line'}`}>
      {first.played && second.played && winner && (
        <div className="flex flex-wrap items-center gap-x-2 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-ink">
          <NationFlag nation={winner} year={year} size="xs"/>
          <span>{winner.name} {second.stage === 'FINAL' ? 'win' : 'advance'} {result}</span>
          <span className="ml-auto">
            {winnerAtHome ? homeTotal : awayTotal}–{winnerAtHome ? awayTotal : homeTotal} agg.
          </span>
        </div>
      )}
      {[first, second].map(leg => (
        <button key={leg.id} disabled={!leg.homeId || !leg.awayId} onClick={() => onOpen(leg)}
          className="block w-full border-line px-3 py-2 text-left text-xs not-first:border-t enabled:hover:bg-raised focus-visible:-outline-offset-2 disabled:cursor-default disabled:opacity-60">
          <span className="mb-1 flex justify-between text-[11px] text-muted">
            <span>Leg {leg.leg}</span>
            {leg.fixtureDate}
          </span>
          <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-heading">
            {[leg.homeId, leg.awayId].map((id, index) => (
              <React.Fragment key={index}>
                {index === 1 && <strong className="min-w-12 text-center text-sm tabular-nums">
                  {leg.played ? `${leg.homeScore}–${leg.awayScore}` : 'vs'}
                </strong>}
                <span className={`flex items-center gap-1.5 wrap-anywhere ${index ? 'flex-row-reverse text-right' : ''}`}>
                  <NationFlag nation={id ? nations[id] : null} year={year} size="xs"/>
                  {id ? nations[id]?.name : 'TBD'}
                </span>
              </React.Fragment>
            ))}
          </span>
          {leg.played && leg.decidedBy && leg.decidedBy !== 'REGULAR' && (
            <span className="mt-1 block text-center text-[11px] text-amber-ink">
              {leg.decidedBy === 'PENS' ? `Penalties ${leg.homePen}–${leg.awayPen}` : leg.decidedBy.replace(/_/g, ' ')} {leg.replayScore}
            </span>
          )}
          <BracketGoals match={leg}/>
        </button>
      ))}
    </div>
  );
}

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
          ? 'border-amber-500/60 bg-surface hover:border-amber-400'
          : match.isUpset
            ? 'border-amber-500/40 bg-inset hover:border-amber-400'
            : 'border-line bg-inset hover:border-accent'
      } disabled:cursor-default disabled:opacity-60`}
    >
      {(match.fixtureDate||match.leg||match.resolution)&&<div className="px-2.5 py-1 text-[10px] text-muted">
        {[match.fixtureDate,match.leg&&'Leg '+match.leg,match.resolution].filter(Boolean).join(' · ')}
      </div>}
      <div
        className={`flex items-center justify-between border-b border-line px-2.5 py-1.5 text-xs ${
          homeWon ? 'bg-emerald-500/10 font-bold text-heading' : 'text-ink'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <NationFlag nation={h} year={year} size="xs" />
          <span className="truncate">{h?.name ?? 'TBD'}</span>
        </span>
        <span className="ml-2 font-mono-num font-bold">
          {match.played ? match.homeScore : '–'}
          {match.homePen !== null && match.homePen !== undefined && (
            <span className="ml-1 text-[10px] text-amber-ink">({match.homePen})</span>
          )}
        </span>
      </div>
      <div
        className={`flex items-center justify-between px-2.5 py-1.5 text-xs ${
          awayWon ? 'bg-emerald-500/10 font-bold text-heading' : 'text-ink'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <NationFlag nation={a} year={year} size="xs" />
          <span className="truncate">{a?.name ?? 'TBD'}</span>
        </span>
        <span className="ml-2 font-mono-num font-bold">
          {match.played ? match.awayScore : '–'}
          {match.awayPen !== null && match.awayPen !== undefined && (
            <span className="ml-1 text-[10px] text-amber-ink">({match.awayPen})</span>
          )}
        </span>
      </div>
      {match.played && match.decidedBy && match.decidedBy !== 'REGULAR' && (
        <div className="px-2.5 py-1 text-[10px] text-amber-ink">
          {match.decidedBy === 'REPLAY' ? `AET · Replay ${match.replayScore ?? ''}${match.replay?'':' · score only'}` : match.decidedBy.replace(/_/g, ' ')}
        </div>
      )}
      <BracketGoals match={match} className="border-t border-line bg-canvas px-2 py-1"/>
    </button>
  );
};

function BracketGoals({ match, className = 'mt-1' }: { match: Match; className?: string }) {
  if (!match.played || !match.goals?.length) return null;
  return (
    <span className={`block text-[11px] text-muted ${className}`}>
      {match.goals.slice(0, 3)
        .map(g => `${g.minute}' ${g.teamOnly ? 'Team goal' : g.scorerName}${g.isOwnGoal ? ' (OG)' : ''}`)
        .join(' · ')}
      {match.goals.length > 3 ? ` +${match.goals.length - 3}` : ''}
    </span>
  );
}
