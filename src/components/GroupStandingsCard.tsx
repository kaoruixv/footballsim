import { qualificationHistory } from '../data/qualificationHistory';
import React from 'react';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { CompetitionType, Confederation, Match, Nation, TournamentGroup } from '../types';
import { annulledGroupTeams, computeGroupStandings } from '../engine/simulator';
import { NationFlag } from './NationFlag';

export type RowHighlightKind = 'DIRECT' | 'PLAYOFF' | 'UNL_PLAYOFF' | 'BUBBLE' | 'RELEGATED' | 'NONE';

export interface GroupRowOutcome {
  kind: RowHighlightKind;
  label: string;
}

export interface LegendAnnotation {
  kind: Exclude<RowHighlightKind, 'NONE'>;
  text: string;
}

interface GroupStandingsCardProps {
  title: string;
  ruleHint: string;
  group: TournamentGroup;
  nations: Record<string, Nation>;
  year: number;
  competitionType: CompetitionType;
  confederation?: Confederation;
  usesGoalAvg: boolean;
  getRowOutcome: (nationId: string, idx: number, totalRows: number) => GroupRowOutcome;
  annotations: LegendAnnotation[];
  onClickNation: (nationId: string) => void;
  selectedNationId?: string | null;
  onSelectMatch?: (match: Match) => void;
  selectedMatchId?: string | null;
  colSpanFull?: boolean;
}

const ROW_STYLE: Record<RowHighlightKind, string> = {
  DIRECT: 'bg-emerald-500/[0.09] border-l-2 border-l-emerald-400',
  PLAYOFF: 'bg-sky-500/[0.09] border-l-2 border-l-sky-400',
  UNL_PLAYOFF: 'bg-violet-500/[0.09] border-l-2 border-l-violet-400',
  BUBBLE: 'bg-amber-500/[0.09] border-l-2 border-l-amber-400',
  RELEGATED: 'bg-rose-500/[0.09] border-l-2 border-l-rose-400',
  NONE: '',
};

const QUAL_CELL_TEXT: Record<RowHighlightKind, string> = {
  DIRECT: 'text-emerald-ink',
  PLAYOFF: 'text-sky-ink',
  UNL_PLAYOFF: 'text-accent-ink',
  BUBBLE: 'text-amber-ink',
  RELEGATED: 'text-rose-ink',
  NONE: 'text-muted',
};

const LEGEND_DOT: Record<Exclude<RowHighlightKind, 'NONE'>, string> = {
  DIRECT: 'bg-emerald-400',
  PLAYOFF: 'bg-sky-400',
  UNL_PLAYOFF: 'bg-violet-400',
  BUBBLE: 'bg-amber-400',
  RELEGATED: 'bg-rose-400',
};

export const GroupStandingsCard: React.FC<GroupStandingsCardProps> = ({
  title,
  ruleHint,
  group,
  nations,
  year,
  competitionType,
  confederation,
  usesGoalAvg,
  getRowOutcome,
  annotations,
  onClickNation,
  selectedNationId,
  onSelectMatch,
  selectedMatchId,
  colSpanFull = false,
}) => {
  const standings = computeGroupStandings(group, nations, year, competitionType, confederation);

  // Compute previous matchday standings for position-change ▲/▼ arrows
  const playedMatchdays = group.matches
    .filter((m) => m.played && m.matchday !== undefined)
    .map((m) => m.matchday as number);
  const maxPlayedMd = playedMatchdays.length > 0 ? Math.max(...playedMatchdays) : 0;
  const prevRankMap = new Map<string, number>();
  if (maxPlayedMd >= 2) {
    const prevGroup: TournamentGroup = {
      ...group,
      matches: group.matches.map((m) =>
        (m.matchday ?? 0) >= maxPlayedMd ? { ...m, played: false, homeScore: null, awayScore: null } : m
      ),
    };
    const prevStandings = computeGroupStandings(prevGroup, nations, year, competitionType, confederation);
    prevStandings.forEach((r, idx) => prevRankMap.set(r.nationId, idx));
  }

  // Head-to-head matrix for groups up to 12 teams (includes 10-team CONMEBOL league)
  const showH2HMatrix = standings.length >= 2 && standings.length <= 12;
  const h2hCellLookup = new Map<string, { score: string; match: Match; isReversed?: boolean }>();
  if (showH2HMatrix) {
    for (const m of group.matches) {
      if (!m.homeId || !m.awayId) continue;
      const key = `${m.homeId}|${m.awayId}`;
      const score =
        m.played && m.homeScore !== null && m.awayScore !== null
          ? `${m.homeScore}–${m.awayScore}`
          : '·';
      const existing = h2hCellLookup.get(key);
      h2hCellLookup.set(key, {
        score: existing && existing.score !== '·' && score !== '·' ? `${existing.score}, ${score}` : score,
        match: m,
      });
    }
    const isSingleRoundRobin = group.matches.length <= (standings.length * (standings.length - 1)) / 2;
    if (isSingleRoundRobin) {
      for (const m of group.matches) {
        if (!m.homeId || !m.awayId) continue;
        const revKey = `${m.awayId}|${m.homeId}`;
        if (!h2hCellLookup.has(revKey)) {
          const revScore =
            m.played && m.homeScore !== null && m.awayScore !== null
              ? `${m.awayScore}–${m.homeScore}`
              : '·';
          h2hCellLookup.set(revKey, { score: revScore, match: m, isReversed: true });
        }
      }
    }
  }
  const annulled=annulledGroupTeams(group);
  const dnp=[...new Set([...(group.suspendedIds ?? []),...(group.withdrawnIds ?? []),...annulled])];
  const h2hPad = standings.length >= 9 ? 'px-1 py-1' : 'px-1.5 py-1.5';

  const [expanded,setExpanded]=React.useState(false);
  return (
    <div data-full={expanded}
      className={`standings fm-panel overflow-hidden rounded-lg ${
        colSpanFull ? 'md:col-span-2' : ''
      }`}
    >
      <div className="fm-header-bar flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
        <h3 className="text-xs font-bold text-heading">{title}</h3>
        <span className="text-[10px] font-semibold text-accent-ink">{ruleHint}</span>
        <button className="table-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Compact table':'Full table'}</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead className="border-b border-line bg-inset/80 text-[10px] uppercase text-muted">
            <tr>
              <th className="w-9 px-1.5 py-1.5 text-center">Pos</th>
              <th className="px-2 py-1.5">Team</th>
              <th className="px-1 py-1.5 text-center">Pld</th>
              <th className="px-1 py-1.5 text-center">W</th>
              <th className="px-1 py-1.5 text-center">D</th>
              <th className="px-1 py-1.5 text-center">L</th>
              <th className="px-1 py-1.5 text-center">GF</th>
              <th className="px-1 py-1.5 text-center">GA</th>
              <th className="px-1 py-1.5 text-center">{usesGoalAvg ? 'GR' : 'GD'}</th>
              <th className="px-1.5 py-1.5 text-center">Pts</th>
              <th className="px-2 py-1.5">Qualification</th>
              {showH2HMatrix &&
                standings.map((opp) => {
                  const oppNat = nations[opp.nationId];
                  return (
                    <th
                      key={`h2h_hdr_${opp.nationId}`}
                      className={`border-l border-line ${h2hPad} text-center`}
                      title={oppNat?.name ?? opp.nationId}
                    >
                      <div className="flex justify-center">
                        <NationFlag nation={oppNat} year={year} size="xs" />
                      </div>
                    </th>
                  );
                })}
              {showH2HMatrix && dnp.map(id=><th key={id} className="text-center"><NationFlag nation={nations[id]} year={year} size="xs"/></th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {standings.map((row, idx) => {
              const nat = nations[row.nationId];
              const outcome = getRowOutcome(row.nationId, idx, standings.length);
              const isSelected = selectedNationId === row.nationId;
              const history = competitionType === 'WORLD_CUP' ? qualificationHistory(year, row.nationId) : undefined;
              const prevIdx = prevRankMap.get(row.nationId);
              const rankDelta = prevIdx !== undefined ? prevIdx - idx : 0;

              return (
                <tr
                  data-nation-id={row.nationId}
                  key={row.nationId}
                  className={
                    isSelected
                      ? 'bg-accent/25 ring-1 ring-inset ring-accent'
                      : ROW_STYLE[outcome.kind]
                  }
                >
                  <td className="whitespace-nowrap px-1.5 py-1.5 text-center font-mono-num">
                    <div className="inline-flex items-center gap-0.5">
                      <span className="font-bold text-ink">{idx + 1}</span>
                      {maxPlayedMd >= 2 && (
                        rankDelta > 0 ? (
                          <span title={`Up ${rankDelta}`} className="inline-flex">
                            <ArrowUp className="h-2.5 w-2.5 text-emerald-ink" />
                          </span>
                        ) : rankDelta < 0 ? (
                          <span title={`Down ${Math.abs(rankDelta)}`} className="inline-flex">
                            <ArrowDown className="h-2.5 w-2.5 text-rose-ink" />
                          </span>
                        ) : (
                          <Minus className="h-2 w-2 text-muted" />
                        )
                      )}
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => onClickNation(row.nationId)}
                      className="flex items-center gap-1.5 text-left font-semibold text-heading hover:text-accent-ink"
                    >
                      <NationFlag nation={nat} year={year} size="xs" />
                      <span className="max-w-[125px] truncate">{nat?.name ?? row.nationId}</span>
                    </button>
                    {history && <details className="mt-1 max-w-56 text-[10px] text-ink">
                      <summary className="cursor-pointer">Historical qualification</summary>
                      {history.note} <a href={history.source} target="_blank" rel="noreferrer" className="underline">RSSSF</a>
                    </details>}
                  </td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-ink">{row.played}</td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-muted">{row.won}</td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-muted">{row.drawn}</td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-muted">{row.lost}</td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-muted">{row.gf}</td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center font-mono-num text-muted">{row.ga}</td>
                  <td
                    className={`whitespace-nowrap px-1 py-1.5 text-center font-mono-num ${
                      row.gd > 0 ? 'text-emerald-ink' : row.gd < 0 ? 'text-rose-ink' : 'text-muted'
                    }`}
                  >
                    {usesGoalAvg
                      ? (row.goalAvg ?? 0).toFixed(2)
                      : row.gd > 0
                        ? `+${row.gd}`
                        : row.gd}
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-1.5 text-center font-mono-num font-extrabold text-heading">
                    {row.points}
                  </td>
                  <td className={`px-2 py-1.5 text-[10px] font-semibold ${QUAL_CELL_TEXT[outcome.kind]}`}>
                    {outcome.label || '—'}
                  </td>
                  {showH2HMatrix &&
                    standings.map((opp) => {
                      const isSelf = opp.nationId === row.nationId;
                      const cell = isSelf ? undefined : h2hCellLookup.get(`${row.nationId}|${opp.nationId}`);
                      const score = isSelf ? '—' : cell?.score ?? '·';
                      const isSelected = Boolean(cell && selectedMatchId && cell.match.id === selectedMatchId);
                      const homeId = cell?.match.homeId ?? '';
                      const awayId = cell?.match.awayId ?? '';
                      const homeName = homeId ? nations[homeId]?.name ?? homeId : '';
                      const awayName = awayId ? nations[awayId]?.name ?? awayId : '';
                      const tooltip = cell
                        ? `${homeName} vs ${awayName}${
                            cell.match.played && cell.match.homeScore !== null && cell.match.awayScore !== null
                              ? ` (${cell.match.homeScore}–${cell.match.awayScore})`
                              : ' (Unplayed)'
                          }${cell.match.awardedScore ? " · Awarded fixture" : ""} — Click to view or edit`
                        : undefined;
                      return (
                        <td
                          key={`h2h_${row.nationId}_${opp.nationId}`}
                          className={`whitespace-nowrap border-l border-line text-center font-mono-num text-[10px] ${
                            isSelf
                              ? `bg-canvas ${h2hPad} text-muted`
                              : cell && onSelectMatch
                                ? 'p-0'
                                : `${h2hPad} ${score === '·' ? 'text-muted' : 'font-semibold text-heading'}`
                          }`}
                        >
                          {!isSelf && cell && onSelectMatch ? (
                            <button
                              type="button"
                              onClick={() => onSelectMatch(cell.match)}
                              title={tooltip}
                              className={`block w-full h-full ${h2hPad} transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-accent/30 font-semibold text-heading ring-1 ring-inset ring-accent'
                                  : score === '·'
                                    ? 'text-muted hover:bg-raised hover:text-muted'
                                    : 'font-semibold text-heading hover:bg-raised hover:text-heading'
                              }`}
                            >
                              {score}
                            </button>
                          ) : (
                            score
                          )}
                        </td>
                      );
                    })}
                  {showH2HMatrix && dnp.map(id=><td key={id} className="text-center">{annulled.includes(id)?'Void':'Canc.'}</td>)}
                </tr>
              );
            })}
            {dnp.map((id,i)=><tr key={'dnp_'+id} className="border-t border-line text-muted">
              <td className="text-center">{standings.length+i+1}</td><td className="px-2 py-1.5">{nations[id]?.name ?? id}</td>
              {Array.from({length:8},(_,col)=><td key={col} className="text-center">0</td>)}
              <td>{group.suspendedIds?.includes(id)?'Disqualified':annulled.includes(id)?'Results annulled':'Withdrawn'}</td>
              {showH2HMatrix && [...standings.map(r=>r.nationId),...dnp].map(opp=><td key={opp} className="text-center">{opp===id?'—':annulled.includes(id)?'Void':'Canc.'}</td>)}
            </tr>)}
          </tbody>
        </table>
      </div>

      {annotations.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line bg-inset/60 px-3.5 py-1.5 text-[10px] text-muted">
          {annotations.map((ann) => (
            <span key={`${ann.kind}_${ann.text}`} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${LEGEND_DOT[ann.kind]}`} />
              <span>{ann.text}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
