import {recordRankingYear} from './rankingHistory';
import type {TimelineState,CompetitionType} from '../types';
import {competitionMode} from './competitionFormats';
import {wartimeCancellation} from './wartime';
import {getScheduledCompetitionsForYear,isCompetitionEnabledInSettings,resolveWorldCupSizeForYear} from './schedule';
import {computeAnnualPlayerRatingUpdates,setActivePlayerRatingOffsets} from './squads';
import {applyGeopoliticalEvent,syncFifaAffiliations,applyAnnualEloDrift,runFullTournamentInstant,competitionSupportsQualifiersInYear,getTournamentHostIds} from './simulator';

export const processEventsUpToYear = (draft: TimelineState, targetYear: number): TimelineState => {
  const previousYear = draft.lastDriftYear ?? draft.currentYear;
  const rankingHistory = targetYear > previousYear
    ? recordRankingYear(draft, previousYear)
    : draft.rankingHistory;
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
  // Only keep a replay baseline while unfinished fixtures can affect a past season.
  const ratingBaseline=draft.activeTournament||draft.ongoingTournaments?.length
    ?draft.ratingBaseline??{year:startDriftFrom,offsets:playerRatingOffsets}:undefined;
  if (targetYear > startDriftFrom) {
    const yearTournaments = [
      ...draft.tournaments,...draft.abandonedTournaments??[],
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

  return { ...draft, rankingHistory, nations, events, chronicle, lastDriftYear: targetYear, playerRatingOffsets,ratingBaseline };
};

const automatic=new Set<CompetitionType>(['WORLD_CUP','EUROS','COPA_AMERICA','AFCON','ASIAN_CUP','GOLD_CUP','OFC_CUP','NATIONS_LEAGUE','OLYMPICS','BRITISH_HOME']);

export function calendar(cur:TimelineState,y:number,allEnabled=false){
  const war=cur.events.some(e=>e.type==='WAR_PAUSE' && e.id!=='m_ww2_1940' && e.enabled && y>=e.year && y<=e.year+4);
  const existing=[...cur.tournaments,...cur.ongoingTournaments??[],...cur.activeTournament?[cur.activeTournament]:[]];
  const scheduled=getScheduledCompetitionsForYear(y,cur.scenarioId,Boolean(cur.settings.disableNationsLeague),
    cur.startYear,cur.settings.ignoreWw2Pause,cur.events.some(e=>e.id==='m_ww1_1914'&&!e.enabled));
  return [...new Set(scheduled)].filter(c=>
    (!war || (y===1914 && c==='WORLD_CUP')) && !wartimeCancellation(c,y,cur.settings.ignoreWw2Pause) &&
    (isCompetitionEnabledInSettings(c,cur.settings)?(allEnabled||automatic.has(c)):cur.settings.autoSimDisabledToArchive!==false) &&
    !existing.some(t=>t.year===y&&t.type===c));
}

export function advanceSeason(input:TimelineState){
  const y=input.currentYear;
  if(input.activeTournament||input.ongoingTournaments?.length||!input.forward||y>=input.forward.end)
    throw new Error('Cannot advance this timeline.');
  const next=simulateCalendarYear(input);
  return {...next,forward:next.currentYear===input.forward.end?undefined:input.forward};
}

export function simulateCalendarYear(input:TimelineState, allEnabled=false):TimelineState {
  const y=input.currentYear;
  let cur=processEventsUpToYear(input,y);
  for(const comp of calendar(cur,y,allEnabled)){
    const enabledInCal=isCompetitionEnabledInSettings(comp,cur.settings);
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
  return processEventsUpToYear({...cur,currentYear:y+1},y+1);
}
