import {recordRankingYear} from './rankingHistory';
import type {TimelineState,CompetitionType} from '../types';
import {competitionMode} from './competitionFormats';
import {wartimeCancellation} from './wartime';
import {editionKey} from './editionCalendar';
import {getScheduledActivitiesForYear,isCompetitionEnabledInSettings,resolveWorldCupSizeForYear} from './schedule';
import {computeAnnualPlayerRatingUpdates,setActivePlayerRatingOffsets} from './squads';
import {createCustomTournamentFromTemplate,runFixtures,creditTitle,applyGeopoliticalEvent,syncFifaAffiliations,applyAnnualEloDrift,runFullTournamentInstant,competitionSupportsQualifiersInYear,getTournamentHostIds} from './simulator';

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

export function calendarPlan(cur:TimelineState,y:number,allEnabled=false,background=cur.settings.autoSimDisabledToArchive!==false){
  const war=cur.events.some(e=>e.type==='WAR_PAUSE' && e.id!=='m_ww2_1940' && e.enabled && y>=e.year && y<=e.year+4);
  const existing=new Set([...cur.tournaments,...cur.ongoingTournaments??[],...cur.activeTournament?[cur.activeTournament]:[]].map(editionKey));
  const scheduled=getScheduledActivitiesForYear(y,cur.scenarioId,Boolean(cur.settings.disableNationsLeague),{
    startYear:cur.startYear,disableWw2:cur.settings.ignoreWw2Pause,disableWw1:cur.events.some(e=>e.id==='m_ww1_1914'&&!e.enabled),
    customTemplates:cur.customTemplates
  });
  return scheduled.map(activity=>{
    const {type,finalsYear:year}=activity;
    const key=editionKey({...activity,year});
    const enabled=isCompetitionEnabledInSettings(type,cur.settings);
    const reason=existing.has(key)?'already in timeline':
      (war&&!(y===1914&&type==='WORLD_CUP'))||wartimeCancellation(type,y,cur.settings.ignoreWw2Pause)?'suspended':
      !enabled&&!background?'disabled':enabled&&!allEnabled&&!automatic.has(type)?'outside majors':
      activity.phase!=='FINALS'?'included in '+year:'';
    return {...activity,key,enabled,reason};
  });
}
export function calendar(cur:TimelineState,y:number,allEnabled=false){
  return calendarPlan(cur,y,allEnabled).filter(a=>!a.reason).map(a=>a.type);
}

export function advanceSeason(input:TimelineState){
  const y=input.currentYear;
  if(input.activeTournament||input.ongoingTournaments?.length||!input.forward||y>=input.forward.end)
    throw new Error('Cannot advance this timeline.');
  const next=simulateCalendarYear(input,input.forward.allEnabled);
  return {...next,forward:next.currentYear===input.forward.end?undefined:input.forward};
}

export function simulateCalendarYear(input:TimelineState, allEnabled=false):TimelineState {
  const y=input.currentYear;
  let cur=processEventsUpToYear(input,y);
  for(const activity of calendarPlan(cur,y,allEnabled,input.forward?.background)){
    if(activity.reason) continue;
    const comp=activity.type;
    const enabledInCal=isCompetitionEnabledInSettings(comp,cur.settings);
    const recentHosts = cur.tournaments.slice(-4).map((x) => x.hostId);
    const activeCount = Object.values(cur.nations).filter((n) => n.active).length;
    const explicitSz =
      comp === 'WORLD_CUP'
        ? resolveWorldCupSizeForYear(y, activeCount, cur.settings)
        : undefined;
    const template=cur.customTemplates?.find(x=>x.id===activity.customTemplateId);
    function custom(){
      if(!template) return null;
      const t=createCustomTournamentFromTemplate(y,template,cur.nations,cur.settings,cur.tournaments);
      if(!t) return null;
      const {updatedTournament:tournament,updatedNations}=runFixtures(t,cur.nations,cur.settings,{mode:'instant',history:cur.tournaments});
      if(tournament.status!=='FINISHED') return null;
      creditTitle(tournament,updatedNations);
      return {tournament,updatedNations};
    }
    const res = comp==='CUSTOM'?custom():runFullTournamentInstant(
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
      cur.tournaments,activity.editionId
    );
    if(!res){
      cur={...cur,chronicle:[...cur.chronicle,{id:'skip_'+activity.key,year:y,kind:'MILESTONE',
        title:(activity.customName??comp)+' skipped',summary:'No complete tournament could be generated with the available field and rules.'}]};
      continue;
    }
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
  return processEventsUpToYear({...cur,currentYear:y+1},y+1);
}
