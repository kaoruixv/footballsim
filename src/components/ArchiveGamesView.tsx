import {useColumnSort} from './ColumnSort'
import {CompetitionLogo} from './CompetitionLogo';
import {careerEditions,resultScope} from '../engine/timelineStats';
import React, { useMemo, useState } from 'react';
import { Archive, Trophy, Search, Eye, Award, Sparkles, Calendar, Users, Swords } from 'lucide-react';
import { CompetitionType, Match, TimelineState, Tournament } from '../types';
import {
  COMPETITION_META,
  getAllTournamentMatches,
  getTournamentHostIds,
} from '../engine/simulator';
import { getNationDisplayName } from '../data/nations';
import { NationFlag } from './NationFlag';

interface ArchiveGamesViewProps {
  state: TimelineState;
  onInspectTournament: (tournamentId: string) => void;
  onInspectNation: (nationId: string) => void;
}

export const ArchiveGamesView: React.FC<ArchiveGamesViewProps> = ({
  state,
  onInspectTournament,
  onInspectNation,
}) => {
  const [query, setQuery] = useState('');
  const [compFilter, setCompFilter] = useState<'ALL' | CompetitionType>('ALL');
  const [tab, setTab] = useState<'TOURNAMENTS' | 'SCORERS' | 'H2H'>('TOURNAMENTS');
  const [h2hHomeId, setH2hHomeId] = useState<string>('brazil');
  const [h2hAwayId, setH2hAwayId] = useState<string>('argentina');

  const tournaments = useMemo(()=>[...state.tournaments,...state.abandonedTournaments??[]],[state.tournaments,state.abandonedTournaments]);
  const nations = state.nations;

  const [page,setPage]=useState(0);
  const [playerSearch,setPlayerSearch]=useState('');
  const [full,setFull]=useState(false);
  const allSaveTournaments=useMemo(()=>careerEditions(state),[state.tournaments,state.activeTournament,state.abandonedTournaments,state.ongoingTournaments]);

  // Index only the current archive snapshot. A result edit replaces its edition.
  const archive=useMemo(()=>{
    const counts=new Map<Tournament,number>();
    const byTeam=new Map<string,{t:Tournament;m:Match}[]>();
    const played:{t:Tournament;m:Match}[]=[];
    for(const t of allSaveTournaments){
      let count=0;
      for(const m of getAllTournamentMatches(t)){
        if(!m.played) continue;
        count++;
        const entry={t,m};
        played.push(entry);
        for(const id of [m.homeId,m.awayId]){
          if(!id) continue;
          const list=byTeam.get(id)??[];
          list.push(entry);
          byTeam.set(id,list);
        }
      }
      counts.set(t,count);
    }
    return {counts,byTeam,played};
  },[allSaveTournaments]);

  const careerScorers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; nationId: string; goals: number; assists: number; motm: number }
    >();
    const bump = (nationId: string | undefined, name: string | undefined, field: 'goals' | 'assists' | 'motm') => {
      if (!nationId || !name) return;
      const key = `${nationId}::${name.trim().toLowerCase()}`;
      const cur = map.get(key) ?? { name: name.trim(), nationId, goals: 0, assists: 0, motm: 0 };
      cur[field] += 1;
      map.set(key, cur);
    };
    for (const {m} of archive.played) {
      if (m.awardedScore) continue;
      for (const g of m.goals ?? []) {
        if(g.isOwnGoal) continue;
        if(!g.teamOnly)bump(g.teamId, g.scorerName, 'goals');
        if (g.assistName) bump(g.teamId, g.assistName, 'assists');
      }
      if (m.stats?.manOfTheMatch?.teamId && m.stats.manOfTheMatch.name) {
        bump(m.stats.manOfTheMatch.teamId, m.stats.manOfTheMatch.name, 'motm');
      }
    }
    return [...map.values()]
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.motm - a.motm)
      ;
  }, [archive]);

  const term=playerSearch.trim().toLowerCase();
  const players=useMemo(()=>careerScorers.map((p,i)=>({...p,rank:i+1})).filter(p=>
    !term || [p.name,nations[p.nationId]?.name,nations[p.nationId]?.code].some(v=>v?.toLowerCase().includes(term))),[careerScorers,nations,term]);
  const playerSort=useColumnSort(players,[r=>r.rank,r=>r.name,r=>nations[r.nationId]?.name,r=>r.goals,r=>r.assists,r=>r.motm]);
  const pages=Math.max(1,Math.ceil(players.length/50));
  const current=Math.min(page,pages-1);
  const nationList = useMemo(
    () => Object.values(nations).sort((a, b) => a.name.localeCompare(b.name)),
    [nations]
  );

  const h2hData = useMemo(() => {
    if (!h2hHomeId || !h2hAwayId || h2hHomeId === h2hAwayId) {
      return { meetings: [] as { t: Tournament; m: Match }[], wA: 0, d: 0, wB: 0, gfA: 0, gfB: 0 };
    }
    const meetings: { t: Tournament; m: Match }[] = [];
    let wA = 0;
    let d = 0;
    let wB = 0;
    let gfA = 0;
    let gfB = 0;
    for (const {t,m} of archive.byTeam.get(h2hHomeId)??[]) {
      if (!m.played || m.homeScore === null || m.awayScore === null) continue;
      const isDirect = m.homeId === h2hHomeId && m.awayId === h2hAwayId;
      const isFlipped = m.homeId === h2hAwayId && m.awayId === h2hHomeId;
      if (!isDirect && !isFlipped) continue;
      meetings.push({ t, m });
      const sA = isDirect ? m.homeScore : m.awayScore;
      const sB = isDirect ? m.awayScore : m.homeScore;
      gfA += sA;
      gfB += sB;
      if (sA > sB) wA++;
      else if (sB > sA) wB++;
      else d++;
    }
    meetings.sort((a, b) => (b.m.matchYear ?? b.t.year) - (a.m.matchYear ?? a.t.year));
    return { meetings, wA, d, wB, gfA, gfB };
  }, [archive, h2hHomeId, h2hAwayId]);

  const availableTypes = useMemo(() => {
    const set = new Set<CompetitionType>();
    for (const t of tournaments) set.add(t.type);
    return Array.from(set);
  }, [tournaments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...tournaments]
      .reverse()
      .filter((t) => {
        if (compFilter !== 'ALL' && t.type !== compFilter) return false;
        if (!q) return true;
        const champName = t.championId
          ? getNationDisplayName(nations[t.championId], t.year).toLowerCase()
          : '';
        const hostNames = getTournamentHostIds(t)
          .map((hid) => getNationDisplayName(nations[hid], t.year).toLowerCase())
          .join(' ');
        const goldenBootName = [t.goldenBoot,...t.sharedGoldenBoot??[]].map(p=>p?.playerName.toLowerCase()).join(' ');
        return (
          String(t.year).includes(q) ||
          t.name.toLowerCase().includes(q) ||
          champName.includes(q) ||
          hostNames.includes(q) ||
          goldenBootName.includes(q)
        );
      });
  }, [tournaments, compFilter, query, nations]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/40 bg-accent/15">
            <Archive className="h-5 w-5 text-accent-ink" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-heading">Archive Games</h2>
            <p className="text-xs text-muted">
              Revisit tournaments, compare nations and explore scoring records.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['TOURNAMENTS', 'SCORERS', 'H2H'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                tab === k
                  ? 'border-accent bg-accent/20 text-heading'
                  : 'border-line bg-inset text-muted hover:text-heading'
              }`}
            >
              {k === 'TOURNAMENTS' && <Archive className="h-3.5 w-3.5" />}
              {k === 'SCORERS' && <Users className="h-3.5 w-3.5" />}
              {k === 'H2H' && <Swords className="h-3.5 w-3.5" />}
              {k === 'TOURNAMENTS'
                ? `Tournaments (${tournaments.length})`
                : k === 'SCORERS'
                  ? `All-Time Scorers (${careerScorers.length})`
                  : 'Head-to-Head'}
            </button>
          ))}
        </div>
      </div>

      {tab!=='TOURNAMENTS' && <p className="text-xs text-muted">{resultScope} Career player totals group matching names within each association.</p>}
      {tab === 'SCORERS' ? (
        careerScorers.length === 0 ? (
          <div className="fm-panel rounded-lg p-10 text-center text-xs text-muted">
            No goals recorded in this timeline yet. Simulate matches to build career international stats.
          </div>
        ) : (
          <div className="fm-panel career-panel min-w-0 rounded-lg">
            <div className="flex flex-wrap items-center gap-2 p-3 text-xs">
              <input className="min-w-0 max-w-full rounded border border-line bg-canvas p-2" aria-label="Find player or nation" placeholder="Find player or nation" value={playerSearch} onChange={e=>{setPage(0);setPlayerSearch(e.target.value)}}/>
              <button className="fm-btn" onClick={()=>setFull(!full)} aria-expanded={full}>{full?'Compact table':'Full table'}</button>
              <button className="fm-btn" disabled={!current} onClick={()=>setPage(current-1)}>Previous</button>
              <span role="status">{players.length ? (current+1)+' / '+pages : 'No matches'}</span>
              <button className="fm-btn" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next</button>
            </div>
            <div className="career-scroll" data-full={full} tabIndex={0} role="region" aria-label="Career player statistics">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-inset text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  {playerSort.header('#',0,'px-4 py-2.5','ascending')}
                  {playerSort.header('Player',1,'px-4 py-2.5')}
                  {playerSort.header('Nation',2,'px-4 py-2.5')}
                  {playerSort.header('Goals',3,'px-4 py-2.5 text-right')}
                  {playerSort.header('Assists',4,'px-4 py-2.5 text-right')}
                  {playerSort.header('MOTM',5,'px-4 py-2.5 text-right')}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {playerSort.ordered.slice(current*50,current*50+50).map(({row:p,index:idx}) => (
                  <tr key={`${p.nationId}_${p.name}_${idx}`} className="hover:bg-surface">
                    <td className="px-4 py-2 font-mono-num text-muted">{p.rank}</td>
                    <td className="px-4 py-2 font-bold text-heading">{p.name}<small className="player-country">{nations[p.nationId]?.name}</small></td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => onInspectNation(p.nationId)}
                        className="inline-flex items-center gap-1.5 text-ink hover:text-heading"
                      >
                        <NationFlag nation={nations[p.nationId]} year={state.currentYear} size="xs" />
                        <span>{nations[p.nationId]?.name ?? p.nationId}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2 text-right font-mono-num font-extrabold text-emerald-ink">
                      {p.goals}
                    </td>
                    <td className="px-4 py-2 text-right font-mono-num text-muted">{p.assists}</td>
                    <td className="px-4 py-2 text-right font-mono-num text-amber-ink">{p.motm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )
      ) : tab === 'H2H' ? (
        <div className="space-y-4">
          <div className="fm-panel flex flex-wrap items-center gap-3 rounded-lg p-4">
            <select
              aria-label="Head-to-Head Nation A"
              value={h2hHomeId}
              onChange={(e) => setH2hHomeId(e.target.value)}
              className="flex-1 min-w-[180px] rounded-md border border-line bg-inset px-3 py-2 text-xs font-semibold text-heading"
            >
              {nationList.map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
            <span className="text-xs font-bold text-muted">vs</span>
            <select
              aria-label="Head-to-Head Nation B"
              value={h2hAwayId}
              onChange={(e) => setH2hAwayId(e.target.value)}
              className="flex-1 min-w-[180px] rounded-md border border-line bg-inset px-3 py-2 text-xs font-semibold text-heading"
            >
              {nationList.map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
          </div>
          <div className="fm-panel rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-heading">
                <NationFlag nation={nations[h2hHomeId]} year={state.currentYear} size="sm" />
                <span>{nations[h2hHomeId]?.name}</span>
                <span className="font-mono-num text-emerald-ink">{h2hData.wA}</span>
                <span className="text-muted">–</span>
                <span className="font-mono-num text-muted">{h2hData.d}</span>
                <span className="text-muted">–</span>
                <span className="font-mono-num text-sky-ink">{h2hData.wB}</span>
                <span>{nations[h2hAwayId]?.name}</span>
                <NationFlag nation={nations[h2hAwayId]} year={state.currentYear} size="sm" />
              </div>
              <div className="font-mono-num text-xs text-muted">
                {h2hData.meetings.length} Meetings · Goals {h2hData.gfA}–{h2hData.gfB}
              </div>
            </div>
            {h2hData.meetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No competitive meetings recorded between these nations in this save yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-line">
                {h2hData.meetings.map(({ t, m }) => (
                  <div key={`${t.id}_${m.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span className="text-muted">
                      <strong className="text-heading">{m.matchYear ?? t.year}</strong> · {t.name} ({m.stage})
                    </span>
                    <button
                      onClick={() => onInspectTournament(t.id)}
                      className="font-mono-num font-bold text-heading hover:text-accent-ink"
                    >
                      {(m.homeId && nations[m.homeId]?.name) || m.homeId || 'TBD'} {m.homeScore}–{m.awayScore}{' '}
                      {(m.awayId && nations[m.awayId]?.name) || m.awayId || 'TBD'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tournaments.length === 0 ? (
        <div className="fm-panel flex flex-col items-center justify-center rounded-lg p-12 text-center">
          <Archive className="mb-3 h-10 w-10 text-muted" />
          <h3 className="text-sm font-bold text-heading">No Archived Tournaments Yet</h3>
          <p className="mt-1 max-w-md text-xs text-muted">
            Complete a tournament or advance a year on the international timeline to archive fixtures here.
          </p>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" />
              <input aria-label="Search archived tournaments"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by year, tournament, champion, host, or Golden Boot..."
                className="w-full rounded-md border border-line bg-inset py-2 pl-9 pr-3 text-xs text-heading placeholder-[#707999] focus:border-accent focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter Archive by Competition"
              value={compFilter}
              onChange={(e) => setCompFilter(e.target.value as 'ALL' | CompetitionType)}
              className="rounded-md border border-line bg-inset px-3 py-2 text-xs font-semibold text-heading focus:border-accent focus:outline-none"
            >
              <option value="ALL">All Competitions ({tournaments.length})</option>
              {availableTypes.map((ct) => (
                <option key={ct} value={ct}>
                  {COMPETITION_META[ct]?.label ?? ct}
                </option>
              ))}
            </select>
          </div>

          {/* Archive Cards */}
          <div className="grid gap-3.5 md:grid-cols-2">
            {filtered.map((t) => {
              const hostIds = getTournamentHostIds(t);
              const champ = t.championId ? nations[t.championId] : null;
              const runnerUp = t.runnerUpId ? nations[t.runnerUpId] : null;
              const totalMatches = archive.counts.get(t)??0;

              return (
                <div
                  key={t.id}
                  className="fm-panel flex flex-col justify-between rounded-lg p-4 transition hover:border-accent/60"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-accent/20 px-2 py-0.5 font-mono-num text-xs font-bold text-accent-ink">
                          {t.year}
                        </span>
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-ink">
                          {t.status==='FINISHED'?'Done':'Abandoned'}
                        </span>
                        <span className="text-[11px] font-semibold text-muted">
                          {COMPETITION_META[t.type]?.shortLabel ?? t.type}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-muted">
                        <Calendar className="h-3 w-3" />
                        {totalMatches} matches
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-extrabold text-heading"><CompetitionLogo code={t.type} size={22}/>{t.name}</h3>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span>{hostIds.length > 1 ? 'Co-Hosts:' : 'Host:'}</span>
                      {hostIds.map((hid, idx) => (
                        <button
                          key={hid}
                          type="button"
                          onClick={() => onInspectNation(hid)}
                          className="inline-flex items-center gap-1 text-ink hover:text-heading"
                        >
                          {idx > 0 && <span className="text-muted">/</span>}
                          <NationFlag nation={nations[hid]} year={t.year} size="xs" />
                          <span>{getNationDisplayName(nations[hid], t.year)}</span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-line bg-inset px-3 py-2 text-xs">
                      {champ ? (
                        <button
                          type="button"
                          onClick={() => onInspectNation(champ.id)}
                          className="inline-flex items-center gap-1.5 font-bold text-amber-ink hover:text-amber-ink"
                        >
                          <Trophy className="h-3.5 w-3.5 text-amber-ink" />
                          <NationFlag nation={champ} year={t.year} size="xs" />
                          <span>{getNationDisplayName(champ, t.year)}</span>
                        </button>
                      ) : (
                        <span className="text-muted">Completed</span>
                      )}
                      {runnerUp && (
                        <button
                          type="button"
                          onClick={() => onInspectNation(runnerUp.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-heading"
                        >
                          <span>def.</span>
                          <NationFlag nation={runnerUp} year={t.year} size="xs" />
                          <span>{getNationDisplayName(runnerUp, t.year)}</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2 text-[10px]">
                      {t.goldenBoot && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-amber-ink">
                          <Award className="h-3 w-3 text-amber-ink" />
                          {[t.goldenBoot,...t.sharedGoldenBoot??[]].map(p=>p.playerName).join(', ')} ({t.goldenBoot.goals}G)
                        </span>
                      )}
                      {t.goldenBall && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-ink">
                          <Sparkles className="h-3 w-3 text-emerald-ink" />
                          {t.goldenBall.playerName}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectTournament(t.id)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-line bg-raised px-3 py-2 text-xs font-bold text-accent-ink transition hover:border-accent hover:bg-accent hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Fixtures, Tables &amp; Results
                  </button>
                </div>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="fm-panel rounded-lg p-8 text-center text-xs text-muted">
              No archived tournaments match your filter.
            </div>
          )}
        </>
      )}
    </div>
  );
};
