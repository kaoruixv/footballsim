import {withConcacafAssociations} from './concacafNationsLeague';
import {packHistory} from './archiveStats';
import {simulationId,runSeason,withWorld,continueTimeline} from './simulationContext';
import {reconcilePlayerRatings} from './matchChanges';
import {activateNationalResults,recordEdition} from './timelineCommands';
import {recordRankingYear} from './rankingHistory';
import type {TimelineState,CompetitionType} from '../types';
import {competitionMode} from './competitionFormats';
import {wartimeCancellation} from './wartime';
import {editionKey} from './editionCalendar';
import {getScheduledActivitiesForYear,isCompetitionEnabledInSettings,resolveWorldCupSizeForYear} from './schedule';
import {computeAnnualPlayerRatingUpdates} from './squads';
import {createCustomTournamentFromTemplate,completeEdition,applyGeopoliticalEvent,syncFifaAffiliations,applyAnnualEloDrift,createEdition,competitionSupportsQualifiersInYear} from './simulator';

export const processEventsUpToYear = (draft: TimelineState, targetYear: number): TimelineState => {
  const previousYear = draft.lastDriftYear ?? draft.currentYear;
  const rankingHistory = targetYear > previousYear
    ? recordRankingYear(draft, previousYear)
    : draft.rankingHistory;
  let nations = draft.settings.enableConcacafNationsLeague && targetYear>=2026 ? withConcacafAssociations(draft.nations) : draft.nations;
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
      id: `fifa_join_${targetYear}_${simulationId()}`,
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

  }

  return { ...draft, rankingHistory, nations, events, chronicle, lastDriftYear: targetYear, playerRatingOffsets,ratingBaseline };
};

const automatic=new Set<CompetitionType>(['WORLD_CUP','EUROS','COPA_AMERICA','AFCON','ASIAN_CUP','GOLD_CUP','OFC_CUP','NATIONS_LEAGUE','CONCACAF_NATIONS_LEAGUE','OLYMPICS','BRITISH_HOME']);

export function calendarPlan(cur:TimelineState,y:number,allEnabled=false,background=cur.settings.autoSimDisabledToArchive!==false){
  // Preview and shared-calendar callers only want editions they can create.
  const existing=new Set([...cur.tournaments,...pendingEditions(cur)].map(editionKey));
  return planYear(cur,y,allEnabled,background,existing);
}

function pendingEditions(cur:TimelineState){
  return [...cur.ongoingTournaments??[],...cur.activeTournament?[cur.activeTournament]:[]];
}

function planYear(cur:TimelineState,y:number,allEnabled:boolean,background:boolean,existing:Set<string>){
  const war=cur.events.some(e=>e.type==='WAR_PAUSE' && e.id!=='m_ww2_1940' && e.enabled && y>=e.year && y<=e.year+4);
  const scheduled=getScheduledActivitiesForYear(y,cur.scenarioId,Boolean(cur.settings.disableNationsLeague),{
    startYear:cur.startYear,disableWw2:cur.settings.ignoreWw2Pause,disableWw1:cur.events.some(e=>e.id==='m_ww1_1914'&&!e.enabled),
    customTemplates:cur.customTemplates,enableConcacafNationsLeague:cur.settings.enableConcacafNationsLeague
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

type SeasonProgress=(activity:string,played:number)=>void;

export function advanceSeason(input:TimelineState,progress?:SeasonProgress){
  const y=input.currentYear;
  if(input.activeTournament||input.ongoingTournaments?.length||!input.forward||y>=input.forward.end)
    throw new Error('Cannot advance this timeline.');
  const next=runSeason(input,()=>simulateCalendarYear(input,input.forward?.allEnabled,progress));
  return {...next,forward:next.currentYear===input.forward.end?undefined:input.forward};
}

export function simulateCalendarYear(input:TimelineState, allEnabled=false,progress?:SeasonProgress):TimelineState {
  return continueTimeline(input,prev=>{
    const y=prev.currentYear;
    const cur=processEventsUpToYear(prev,y);
    const next=withWorld(cur,()=>runCalendar(cur,y,allEnabled,false,progress));
    if(prev.nationalDate)return {...next,nationalDate:next.currentYear+'-01-01'};
    return activateNationalResults(next,(next.currentYear+1)+'-01-01');
  });
}

export function simulateBackgroundYears(draft:TimelineState,fromYear:number,toYearInclusive:number){
  let cur=draft;
  for(let y=fromYear;y<=toYearInclusive;y++){
    cur=processEventsUpToYear({...cur,currentYear:y},y);
    cur=activateNationalResults(cur,(y+1)+'-01-01');
    if(cur.settings.autoSimDisabledToArchive!==false)
      cur=withWorld(cur,()=>runCalendar(cur,y,false,true));
  }
  return cur;
}

function runCalendar(cur:TimelineState,y:number,allEnabled:boolean,backgroundOnly=false,progress?:SeasonProgress){

  // A saved draw replaces generation in its finals year. Older saves may
  // already be past that year. Catch up only those draws, never past calendars.
  const pending=new Map(pendingEditions(cur).map(t=>[editionKey(t),t]));
  const archived=new Set(cur.tournaments.map(editionKey));
  const background=backgroundOnly || (cur.forward?.background ?? cur.settings.autoSimDisabledToArchive!==false);
  const overdue=backgroundOnly?[]:[...new Set([...pending.values()].map(t=>t.year).filter(year=>year<y))];
  const activities=[...overdue.sort((a,b)=>a-b),y].flatMap(year=>
    planYear(cur,year,allEnabled,background,archived).filter(a=>year===y||pending.has(a.key)));
  if(cur.settings.enableConcacafNationsLeague&&y>=2027)activities.sort((a,b)=>Number(a.type==='CONCACAF_NATIONS_LEAGUE')*-1+Number(b.type==='CONCACAF_NATIONS_LEAGUE'));
  for(const activity of activities){
    if(activity.reason || backgroundOnly && activity.enabled) continue;
    const saved=pending.get(activity.key);
    if(saved && backgroundOnly) continue;
    const comp=activity.type;
    const recentHosts = cur.tournaments.slice(-4).map((x) => x.hostId);
    const activeCount = Object.values(cur.nations).filter((n) => n.active).length;
    const explicitSz =
      !backgroundOnly && comp === 'WORLD_CUP'
        ? resolveWorldCupSizeForYear(y, activeCount, cur.settings)
        : undefined;
    const template=cur.customTemplates?.find(x=>x.id===activity.customTemplateId);
    const res=withWorld(cur,()=>{
      const t=saved??(comp==='CUSTOM'
        ? template?createCustomTournamentFromTemplate(y,template,cur.nations,cur.settings,cur.tournaments):null
        : createEdition({year:y,type:comp,nations:cur.nations,settings:cur.settings,
          withQualifications:competitionSupportsQualifiersInYear(comp,y),recentHostIds:recentHosts,
          drawMode:competitionMode(cur,comp,y,'SEEDED_POTS'),explicitSize:explicitSz,guestIds:[],
          completedTournaments:cur.tournaments,editionId:activity.editionId}));
      if(!t) return null;
      progress?.(t.name,0);
      return completeEdition(t,cur.nations,cur.settings,cur.tournaments,
        progress?played=>progress(t.name,played):undefined);
    });
    if(!res){
      if(saved) throw new Error('Could not finish '+saved.name+'. Resume the campaign to review it.');
      if(backgroundOnly) continue;
      cur={...cur,chronicle:[...cur.chronicle,{id:'skip_'+activity.key,year:y,kind:'MILESTONE',
        title:(activity.customName??comp)+' skipped',summary:'No complete tournament could be generated with the available field and rules.'}]};
      continue;
    }
    if(saved){
      cur={...cur,activeTournament:cur.activeTournament?.id===saved.id?null:cur.activeTournament,
        ongoingTournaments:cur.ongoingTournaments?.filter(t=>t.id!==saved.id)};
    }
    // completeEdition already credited the title. Move the draw to the archive
    // before annual rankings and player updates read the tournament lists.
    if(!saved)packHistory(res.tournament);
    cur=recordEdition({...cur,customStadiums:res.allCustomStadiums},res.tournament,res.updatedNations,activity.enabled);
    if(saved && cur.ratingBaseline && cur.ratingBaseline.year<y) cur=reconcilePlayerRatings(cur);
  }
  return backgroundOnly?cur:processEventsUpToYear({...cur,currentYear:y+1},y+1);
}
