import {validNationalDate} from '../engine/nationalCalendar';
import {validPlan,shapes,gridRole} from '../engine/management'
import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import type {CustomTournamentTemplate as Template, TimelineState, Tournament, Match, TournamentGroup} from '../types';
import {COMPETITION_META,getEffectiveConfederation} from '../engine/simulator';
import {day} from '../engine/dateMath';
import {phaseMatches} from '../engine/phaseForecast';
import {forecastMatchKey} from '../engine/fixtures';
import {isCalendarDate,isNationalStartDate,lastNationalDate} from '../engine/nationalCalendarDate';

const confs=['UEFA','AFC','CONCACAF','CONMEBOL','CAF','OFC'];
const fields=[4,8,12,16,24,32,48,64,96,128];
const object=(v:unknown)=>v!=null && typeof v==='object' && !Array.isArray(v);
const text=(v:unknown)=>typeof v==='string' && v.trim().length>0;
const count=(v:number)=>Number.isSafeInteger(v)&&v>=0;
const unique=(list:unknown[])=>Array.isArray(list)&&new Set(list).size===list.length;
const year=(v:number)=>Number.isInteger(v)&&v>=1904&&v<=MAX_TIMELINE_YEAR;
function check(ok:unknown,label:string):asserts ok {
  if(!ok) throw new Error('Invalid '+label+'.');
}

export function validateTemplate(t:Template,nations:TimelineState['nations'],strict=true,atYear=t.firstYear){
  check(object(t)&&text(t.id)&&text(t.name)&&text(t.shortLabel),'template identity');
  check(fields.includes(t.teamCount)&&['STANDARD_GROUPS','STRAIGHT_KNOCKOUT','SWISS_LEAGUE'].includes(t.finalsFormat),'field or format');
  check(t.cycleYears===null||[2,3,4].includes(t.cycleYears),'recurrence');
  check(year(t.firstYear)&&typeof t.enabled==='boolean'&&typeof t.hasQualifications==='boolean'&&
    (t.affectRatings===undefined||typeof t.affectRatings==='boolean'),'template settings');
  check(['ALL_FIFA','CONFEDERATIONS','CUSTOM_NATIONS'].includes(t.eligibilityMode)&&['MANUAL','AUTO_VOTE'].includes(t.hostMode),'eligibility or hosts');
  const ids=t.customNationIds??[], hosts=t.manualHostIds??[], allowed=t.allowedConfederations??[];
  check(unique(ids)&&unique(hosts)&&unique(allowed)&&allowed.every(c=>confs.includes(c))&&
    [...ids,...hosts].every(id=>text(id)&&Object.hasOwn(nations,id)),'teams or confederations');
  if(t.confederationSlots!==undefined) check(object(t.confederationSlots)&&Object.entries(t.confederationSlots).every(([c,n])=>confs.includes(c)&&count(n)),'slot allocation');
  // Existing timelines can contain dormant templates from a different era.
  if(!strict) return;
  const group=t.groupSize??4;
  if(t.finalsFormat==='STANDARD_GROUPS') check([3,4,6,8].includes(group)&&t.teamCount%group===0,'group size');
  if(t.finalsFormat==='STRAIGHT_KNOCKOUT') check(Number.isInteger(Math.log2(t.teamCount)),'knockout size');
  const pool=Object.values(nations).filter(n=>n.active&&n.id!=='great_britain'&&(!n.bannedUntilYear||n.bannedUntilYear<=atYear)&&
    (t.eligibilityMode==='ALL_FIFA'||(t.eligibilityMode==='CUSTOM_NATIONS'?ids.includes(n.id):allowed.includes(getEffectiveConfederation(n,atYear)))));
  check(pool.length>=t.teamCount,'eligible field ('+pool.length+' available)');
  if(t.hostMode==='MANUAL') check(hosts.length>0&&hosts.length<t.teamCount&&hosts.every(id=>pool.some(n=>n.id===id)),'manual host');
  else check(!hosts.length,'automatic host list');
  if(t.confederationSlots){
    const slots=Object.entries(t.confederationSlots);
    check(t.hasQualifications&&t.eligibilityMode!=='CUSTOM_NATIONS'&&pool.length>t.teamCount&&
      slots.every(([c,n])=>n<=pool.filter(p=>getEffectiveConfederation(p,atYear)===c&&!hosts.includes(p.id)).length)&&
      slots.reduce((s,[,n])=>s+n,0)===t.teamCount-(hosts.length||1),'slots (exclude hosts)');
  }
}

function drawMode(mode:string){
  if(!text(mode)) return false;
  if(['SEEDED_POTS','HISTORICAL_POTS','HISTORICAL_DRAW','INVITATIONS','TIMELINE','LEAGUE_2019','LEAGUE_2021','LEAGUE_2023','LEAGUE_2025','LEAGUE_2027','LEAGUE_2029'].includes(mode)) return true;
  const match=/^FIELD_(\d+)(?:\/(STANDARD_GROUPS|SWISS_LEAGUE|STRAIGHT_KNOCKOUT|FINAL_GROUP_STAGE|SEEDED_GROUPS_1954|SECOND_GROUP_STAGE_2X4|SECOND_GROUP_STAGE_4X3|WINNERS_ONLY_SF|WINNERS_TO_FINAL))?$/.exec(mode);
  return !!match&&Number(match[1])>=2&&Number(match[1])<=128;
}

export function validateTimeline(s:TimelineState,known:(t:Tournament)=>boolean=()=>false){
  check(object(s)&&text(s.scenarioId)&&text(s.scenarioName)&&year(s.currentYear),'scenario or year');
  if(s.calendarSlot!==undefined)check(object(s.calendarSlot)&&text(s.calendarSlot.id)&&count(s.calendarSlot.index),'calendar selection');
  if(s.nationalDate!==undefined)check(s.nationalCalendar===undefined&&validNationalDate(s.nationalDate)&&s.nationalDate.startsWith(s.currentYear+'-'),'national calendar date');
  check((s.startYear==null||year(s.startYear))&&(s.lastDriftYear==null||year(s.lastDriftYear)),'start or drift year');
  if(s.nationalCalendar!==undefined){
    const c=s.nationalCalendar;
    check(object(c)&&isNationalStartDate(c.cutoff)&&isCalendarDate(c.date)&&c.date>=c.cutoff&&c.date<=lastNationalDate&&
      c.calendarYear===s.currentYear&&Number(c.date.slice(0,4))===s.currentYear,'national calendar cursor');
  }
  check(object(s.nations)&&Object.keys(s.nations).length,'nation list');
  const team=(id:string)=>text(id)&&Object.hasOwn(s.nations,id);
  const teams=(ids:string[])=>Array.isArray(ids)&&ids.every(team);
  for(const [id,n] of Object.entries(s.nations)){
    if(n?.workloads!==undefined)check(Array.isArray(n.workloads)&&n.workloads.every(w=>text(w?.key)&&Number.isInteger(w.day)&&
      (w.confidenceDay===undefined||Number.isInteger(w.confidenceDay))&&
      (w.confidence===undefined||Number.isFinite(w.confidence.expected)&&w.confidence.expected>=0&&w.confidence.expected<=1&&Number.isInteger(w.confidence.goals)&&Number.isInteger(w.confidence.shootout)&&typeof w.confidence.rivalry==='boolean'&&typeof w.confidence.progression==='boolean'&&Number.isInteger(w.duration)&&w.duration!>=90&&w.duration!<=120)&&
      Array.isArray(w.players)&&w.players.every(p=>Array.isArray(p)&&p.length===6&&text(p[0])&&p.slice(1).every(v=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=120))),'player workloads')
    check(n?.id===id&&text(n.name)&&text(n.code)&&typeof n.active==='boolean'&&confs.includes(n.confederation)&&
      [n.elo,n.attackBias,n.defenseBias,n.fifaJoinYear].every(Number.isFinite)&&object(n.titles)&&
      Object.values(n.titles).every(count)&&Array.isArray(n.colors)&&n.colors.length===2&&
      (!n.constituentIds||teams(n.constituentIds)),'nation '+id);
  }
  for(const list of [s.events,s.chronicle,s.tournaments,s.abandonedTournaments,s.ongoingTournaments,s.customTemplates,s.customStadiums]){
    if(list!==undefined) check(Array.isArray(list)&&list.every(object),'timeline list');
  }
  check((s.events??[]).every(e=>text(e.id)&&Number.isInteger(e.year)&&text(e.title)&&typeof e.enabled==='boolean'&&
    (!e.targetIds||Array.isArray(e.targetIds))&&(!e.spawnIds||Array.isArray(e.spawnIds))),'event');
  check((s.chronicle??[]).every(c=>text(c.id)&&Number.isInteger(c.year)&&text(c.title)&&(!c.highlights||Array.isArray(c.highlights))),'chronicle');
  check((s.customStadiums??[]).every(v=>text(v.id)&&text(v.name)&&team(v.nationId)&&Number.isFinite(v.capacity)),'stadium');
  if(s.rankingHistory!==undefined) check(Array.isArray(s.rankingHistory)&&s.rankingHistory.length<=197&&
    s.rankingHistory.every((r,i)=>object(r)&&year(r.year)&&r.year<=s.currentYear&&
      (!i||s.rankingHistory![i-1].year<r.year)&&object(r.ranks)&&
      Object.values(r.ranks).every(v=>Number.isSafeInteger(v)&&v>0)&&unique(Object.values(r.ranks))), 'ranking history');
  if(s.ratingBaseline!==undefined) check(object(s.ratingBaseline)&&year(s.ratingBaseline.year)&&s.ratingBaseline.year<=s.currentYear&&
    object(s.ratingBaseline.offsets)&&Object.values(s.ratingBaseline.offsets).every(Number.isFinite),'rating baseline');
  if(s.playerRatingOffsets!==undefined) check(object(s.playerRatingOffsets)&&Object.values(s.playerRatingOffsets).every(Number.isFinite),'player ratings');
  const cfg=s.settings;
  if(cfg!==undefined){
    check(object(cfg),'settings');
    if(cfg.management!==undefined)check(object(cfg.management)&&typeof cfg.management.enabled==='boolean'&&
      object(cfg.management.teams)&&Object.values(cfg.management.teams).every(validPlan),'team plans');
    if(cfg.matchDynamics!==undefined)check(cfg.matchDynamics==='shared-v1','match dynamics policy');
    if(cfg.matchModel!==undefined)check(['classic','calibrated','neutral'].includes(cfg.matchModel),'match model');
    const rules=(r:Record<number,string>)=>object(r)&&Object.entries(r).every(([y,m])=>year(Number(y))&&drawMode(m));
    if(cfg.competitionFormats!==undefined) check(object(cfg.competitionFormats)&&Object.entries(cfg.competitionFormats).every(([c,r])=>Object.hasOwn(COMPETITION_META,c)&&rules(r)),'competition formats');
    if(cfg.editionRules!==undefined) check(rules(cfg.editionRules),'edition rules');
    for(const flag of [cfg.ignoreHistoricalBans,cfg.strictCompetitionCycles,cfg.ignoreWw2Pause,cfg.autoJoinByFifaYear,cfg.useHistoricalSize,cfg.eraDisparityScaling,cfg.disableNationsLeague,cfg.enableConcacafNationsLeague,cfg.eloMeanReversion,cfg.autoSimDisabledToArchive])
      if(flag!==undefined) check(typeof flag==='boolean','timeline switch');
    if(cfg.worldCupSizeMode!==undefined) check(['FIXED','CUSTOM_TIMELINE','HISTORICAL_ERA','DYNAMIC_MEMBERSHIP'].includes(cfg.worldCupSizeMode),'field size rule');
    if(cfg.qualificationFormatMode!==undefined) check(['ERA_AUTO','KNOCKOUT_TIES','MINI_GROUPS','CLASSIC_DOUBLE_RR','MODERN_PLAYOFFS'].includes(cfg.qualificationFormatMode),'qualification rule');
    if(cfg.tiebreakerOverride!==undefined) check(['ERA_AUTO','H2H_FIRST','GOAL_DIFF','GOAL_AVERAGE','PLAYOFF_MATCH'].includes(cfg.tiebreakerOverride),'tiebreaker');
    for(const v of [cfg.chaosLevel,cfg.historicalDrift,cfg.strengthDriftRate]) if(v!==undefined) check(Number.isFinite(v)&&v>=0&&v<=100,'percentage');
    if(cfg.hostAdvantage!==undefined) check(Number.isFinite(cfg.hostAdvantage)&&cfg.hostAdvantage>=0&&cfg.hostAdvantage<=150,'home advantage');
    if(cfg.goalRateMultiplier!==undefined) check(Number.isFinite(cfg.goalRateMultiplier)&&cfg.goalRateMultiplier>0&&cfg.goalRateMultiplier<=10,'goal rate');
    if(cfg.worldCupSize!==undefined) check(fields.includes(cfg.worldCupSize),'World Cup size');
    if(cfg.disabledCompetitions!==undefined) check(Array.isArray(cfg.disabledCompetitions)&&cfg.disabledCompetitions.every(c=>Object.hasOwn(COMPETITION_META,c)),'competition list');
    if(cfg.customWcExpansion!==undefined) check(Array.isArray(cfg.customWcExpansion)&&cfg.customWcExpansion.every(e=>year(e.fromYear)&&fields.includes(e.size)),'expansion rules');
    if(cfg.cancelledFixtureKeys!==undefined) check(Array.isArray(cfg.cancelledFixtureKeys)&&cfg.cancelledFixtureKeys.every(text),'fixture cancellations');
    if(cfg.forcedEntries!==undefined) check(Array.isArray(cfg.forcedEntries)&&cfg.forcedEntries.every(text),'entries');
  }
  if(s.simulation!==undefined){
    const value=s.simulation;
    check(object(value) && value.version===1 && [value.seed,value.cursor].every(x=>count(x)&&x<=0xffffffff)
      && count(value.sequence) && Number.isSafeInteger(value.seed*1000000+value.sequence+1),'simulation stream');
  }
  if(s.forward!==undefined) check(object(s.forward)&&year(s.forward.start)&&year(s.forward.end)&&s.forward.start<=s.currentYear&&
    s.currentYear<s.forward.end&&s.forward.end-s.forward.start<=12&&count(s.forward.seed)&&
    [s.forward.allEnabled,s.forward.background].every(x=>x===undefined||typeof x==='boolean'),'fast-forward checkpoint');
  for(const t of s.customTemplates??[]) validateTemplate(t,s.nations,false);
  function shootout(m:Match,pools:Match['shootoutPools'],kicks:Match['shootout']){
    if(pools===undefined)return; // Older saves have totals or kicks only.
    check(Array.isArray(pools)&&pools.length===2&&Array.isArray(kicks),'shootout record');
    for(const [i,p] of pools.entries()){
      check(p?.teamId===(i?m.awayId:m.homeId)&&Array.isArray(p.order)&&Array.isArray(p.excluded)&&
        p.order.length>0&&p.order.length<=11&&p.order.length===pools[0].order.length&&p.order.includes(p.keeperId)&&
        [...p.order,...p.excluded].every(text)&&unique([...p.order,...p.excluded]),'shootout pool');
      const final=m.stats?.lineups?.[p.teamId]?.filter(a=>a.off==null);
      if(final?.length&&final.every(a=>a.playerId)){
        check(final.length===p.order.length+p.excluded.length&&final.every(a=>p.order.includes(a.playerId!)||p.excluded.includes(a.playerId!)),'shootout eligibility');
      }
    }
    const first=kicks![0]?.teamId===m.awayId?1:0;
    check(kicks!.every((k,i)=>{
      const side=(first+i)%2;
      return k?.teamId===pools[side].teamId&&k.keeperId===pools[1-side].keeperId&&
        k.takerId===pools[side].order[Math.floor(i/2)%pools[side].order.length]&&['scored','saved','missed'].includes(k.outcome);
    }),'shootout order');
  }
  function fixture(m:Match){
    check(object(m)&&text(m.id)&&typeof m.played==='boolean'&&['QUAL','PLAYOFF','GROUP','R128','R64','R32','R16','QF','SF','THIRD','FINAL'].includes(m.stage),'fixture');
    check([m.homeId,m.awayId,m.winnerId].every(id=>id==null||team(id)),'fixture team '+m.id);
    // Older played fixtures are already committed, even without an effects journal.
    // A queued report is separate from the live fixture and owns no applied effects.
    const queued=m.predetermined;
    if(m.predictionRevision!==undefined)check(queued&&count(m.predictionRevision)&&m.predictionRevision>0,'prediction revision '+m.id);
    if(queued!==undefined){
      const date=m.fixtureDate;
      if(s.nationalCalendar&&date!==undefined)check(date>=s.nationalCalendar.cutoff,'pre-start reservation '+m.id);
      check(!m.played&&m.homeId&&m.awayId&&m.homeScore===null&&m.awayScore===null&&m.winnerId==null&&
        m.homePen==null&&m.awayPen==null&&m.tieWinnerId==null&&!m.stats&&!m.effects&&!m.workloadKey&&!m.replay&&!m.replayOf&&
        !m.goals?.length&&!m.cards?.length&&!m.eloDeltaHome&&!m.eloDeltaAway&&!m.ratingContext&&!m.kickoffDynamics&&
        object(queued)&&queued.played&&queued.predetermined===undefined&&queued.id===m.id&&queued.stage===m.stage&&
        queued.homeId===m.homeId&&queued.awayId===m.awayId&&queued.fixtureDate===date&&
        (date===undefined||/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&day(date)===date)&&
        !queued.effects&&!queued.workloadKey&&!queued.replayOf&&!queued.replay?.effects&&!queued.replay?.workloadKey,
        'predetermined fixture '+m.id);
      fixture(queued);
    }
    if(m.centralVenueNationId!==undefined)check(team(m.centralVenueNationId)&&m.centralVenue===true,'central venue association');
    if(m.played && m.homeId && m.awayId) check(count(m.homeScore!)&&count(m.awayScore!),'score '+m.id);
    const participants=[m.homeId,m.awayId].filter((id):id is string=>!!id)
    const covered=participants.filter(id=>!m.stats?.teamOnly||m.stats.lineups?.[id]?.length)
    if(m.formations!==undefined)check(object(m.formations)&&covered.length>0&&Object.keys(m.formations).length===covered.length&&
      covered.every(id=>Object.hasOwn(shapes,m.formations![id])),'match formations')
    if(m.sheets!==undefined)check(object(m.sheets)&&covered.length>0&&Object.keys(m.sheets).length===covered.length&&covered.every(id=>{
      const sheet=id&&m.sheets?.[id]
      const xi=id?m.stats?.lineups?.[id]?.filter(a=>!a.on):undefined
      return id&&sheet&&validPlan(sheet)&&text(sheet.captain)&&xi?.some(a=>a.playerId===sheet.captain)&&
        (!sheet.grid||xi.length===11&&xi.every((a,i)=>a.role===gridRole(sheet.grid![i])))
    }),'match team sheets')
    if(m.kickoffDynamics!==undefined){
      const d=m.kickoffDynamics;
      check([d.morale,d.fatigue,d.day].every(v=>Array.isArray(v)&&v.length===2)&&d.morale.every(v=>Number.isFinite(v)&&Math.abs(v)<=30)&&d.fatigue.every(v=>Number.isFinite(v)&&v>=0&&v<=.045)&&d.day.every(Number.isInteger),'kickoff dynamics');
    }
    if(m.matchModel!=null)check(['classic','neutral','calibrated'].includes(m.matchModel),'fixture model');
    if(m.strengthBreakdown!==undefined)check(Array.isArray(m.strengthBreakdown)&&m.strengthBreakdown.length===2&&
      m.strengthBreakdown.every((r,i)=>r?.teamId===(i?m.awayId:m.homeId)&&[r.anchor,r.squad,r.venue,r.effective,r.intensity].every(Number.isFinite)),'match strength');
    shootout(m,m.shootoutPools,m.shootout);
    if(m.lotWinnerId!=null) check([m.homeId,m.awayId].includes(m.lotWinnerId),'lot winner');
    if(m.replay!=null){
      const r=m.replay;
      check(!m.replayOf&&m.played&&m.decidedBy==='REPLAY'&&!r.replay&&r.played&&r.replayOf===m.id&&r.id===m.id+'__replay'&&
        r.homeId===m.homeId&&r.awayId===m.awayId&&r.stage===m.stage&&
        m.replayScore===r.homeScore+'-'+r.awayScore+(r.homeScore===r.awayScore?' (lots)':'')&&
        (r.homeScore!==r.awayScore||!!r.lotWinnerId&&r.lotWinnerId===(m.tieWinnerId??m.winnerId)),'replay');
      fixture(r);
    }
    if(m.effects!=null) check(object(m.effects)&&count(m.effects.order)&&
      [m.effects.home,m.effects.away,m.effects.homePrestige,m.effects.awayPrestige].every(Number.isFinite),'match effects');
    if(m.ratingContext!=null) check(object(m.ratingContext)&&typeof m.ratingContext.reversion==='boolean'&&
      [m.ratingContext.home,m.ratingContext.away,m.ratingContext.effectiveHome,m.ratingContext.effectiveAway,m.ratingContext.multiplier].every(Number.isFinite)&&
      (m.ratingContext.liveGapCorrection==null||Number.isFinite(m.ratingContext.liveGapCorrection)),'rating context');
    if(m.tieWinnerId!=null) check([m.homeId,m.awayId].includes(m.tieWinnerId),'tie winner');
    if(m.regulation!=null) check(Array.isArray(m.regulation)&&m.regulation.length===2&&m.regulation.every(count)&&
      m.regulation[0]<=m.homeScore!&&m.regulation[1]<=m.awayScore!,'regulation score');
    if(m.stats!=null) check(object(m.stats)&&[m.stats.homePossession,m.stats.awayPossession,m.stats.homeShots,m.stats.awayShots,
      m.stats.homeShotsOnTarget,m.stats.awayShotsOnTarget,m.stats.homeXg,m.stats.awayXg,m.stats.attendance].every(n=>n==null||Number.isFinite(n))&&(!m.stats.possessionSequence||typeof m.stats.possessionSequence==='string')&&
      (!m.stats.lineups||Object.values(m.stats.lineups).every(Array.isArray)),'match statistics');
    if(m.goals!=null) check(Array.isArray(m.goals)&&m.goals.every(g=>(g?.teamOnly===true?g.scorerName===''&&!g.scorerId&&!g.assistName&&!g.assistId:text(g?.scorerName))&&count(g.minute)),'goal');
    if(m.cards!=null) check(Array.isArray(m.cards)&&m.cards.every(c=>text(c?.playerName)&&['RED','YELLOW'].includes(c.type)&&count(c.minute)&&(c.banLength==null||[1,2].includes(c.banLength))),'card');
    for(const list of [m.goals,m.cards,m.penalties,m.shootout,m.stats?.incidents,m.stats?.savedShots]){
      if(list!=null) check(Array.isArray(list)&&list.every(e=>object(e)&&team(e.teamId)&&(e.minute==null||count(e.minute))),'match events '+m.id);
    }
  }
  function groups(list:TournamentGroup[]){
    check(Array.isArray(list),'groups');
    for(const g of list){
      check(text(g?.name)&&teams(g.nationIds)&&Array.isArray(g.matches),'group');
      g.matches.forEach(fixture);
      if(g.officialTable) check(Array.isArray(g.officialTable)&&unique(g.officialTable.map(r=>r.nationId))&&
        g.officialTable.every(r=>g.nationIds.includes(r.nationId)&&[r.played,r.won,r.drawn,r.lost,r.gf,r.ga,r.points].every(count)&&
          r.gd===r.gf-r.ga&&r.played===r.won+r.drawn+r.lost&&Array.isArray(r.form)),'archived standings');
      if(g.rankingShootout){
        const shoot=g.rankingShootout,m=g.matches.find(x=>x.id===shoot.matchId);
        check(m?.played&&count(shoot.home)&&count(shoot.away)&&shoot.home!==shoot.away&&
          shoot.winnerId===(shoot.home>shoot.away?m.homeId:m.awayId),'group shootout');
        if(m)shootout(m,shoot.pools,shoot.kicks);
      }
      if(g.cancelledPlayoffFixture) fixture(g.cancelledPlayoffFixture);
      if(g.walkoverWinnerId) check(team(g.walkoverWinnerId),'walkover team');
      for(const ids of [g.withdrawnIds,g.suspendedIds,g.lotOrder]) if(ids!=null) check(teams(ids),'group team');
    }
  }
  const ids=new Set<string>();
  function tournament(t:Tournament,archive=false,projection=false){
    check(object(t)&&text(t.id)&&(projection||!ids.has(t.id))&&text(t.name)&&Number.isInteger(t.year)&&Object.hasOwn(COMPETITION_META,t.type),'tournament identity');
    ids.add(t.id);
    if(archive&&known(t)) return;
    if(t.cnlGoldCup!==undefined)check(t.cnlGoldCup===true&&t.type==='GOLD_CUP'&&t.year>=2027,'CNL-linked Gold Cup');
    if(t.resultSequence!==undefined) check(count(t.resultSequence),'fixture sequence');
    for(const ledger of [t.initialDiscipline?.yellowCardCounts,t.initialDiscipline?.suspendedPlayerKeys,t.suspendedPlayerKeys,t.yellowCardCounts])
      if(ledger!=null) check(object(ledger)&&Object.values(ledger).every(count),'discipline ledger');
    if(t.drawMode!=null) check(drawMode(t.drawMode),'draw mode');
    for(const list of [t.hostIds,t.autoQualifiedIds,t.guestIds]) if(list!=null) check(teams(list),'edition team');
    if(t.automaticHostIds) check(teams(t.automaticHostIds),'automatic hosts');
    if(t.qualificationRoutes) check(Array.isArray(t.qualificationRoutes)&&teams(t.qualificationRoutes.map(r=>r.nationId))&&
      unique(t.qualificationRoutes.map(r=>r.nationId))&&
      t.qualificationRoutes.every(r=>['Host','Automatic','British Home Championship','Direct','Playoff'].includes(r.kind))&&
      t.qualificationRoutes.filter(r=>!r.vacated).length===t.teamCount,'qualification routes');
    if(t.playoffPhase!=null) check(['NONE','PENDING','ACTIVE','DONE'].includes(t.playoffPhase),'playoff phase');
    if(t.finalsDrawPots!=null) check(Array.isArray(t.finalsDrawPots)&&t.finalsDrawPots.every(p=>teams(p.nationIds)),'draw pots');
    check(teams(t.participantIds)&&team(t.hostId)&&[t.championId,t.runnerUpId,t.thirdPlaceId].every(id=>id==null||team(id)),'participants '+t.name);
    check(['QUALIFYING','GROUPS','KNOCKOUT','FINISHED'].includes(t.status)&&(!archive||t.status==='FINISHED')&&
      (t.status!=='QUALIFYING'||t.qualificationZones?.length)&&(t.status!=='GROUPS'||t.groups?.length)&&
      (t.status!=='KNOCKOUT'||t.knockoutMatches?.length),'phase '+t.name);
    groups(t.groups);
    if(t.firstStageGroups!=null) groups(t.firstStageGroups);
    check(Array.isArray(t.knockoutMatches)&&Array.isArray(t.playoffMatches??[])&&Array.isArray(t.qualificationZones??[])&&Array.isArray(t.highlights),'rounds '+t.name);
    t.knockoutMatches.forEach(fixture);
    if(t.status==='GROUPS'&&t.knockoutMatches.some(m=>m.predetermined))
      check(t.groups.every(g=>g.matches.every(m=>m.played||m.predetermined))&&
        t.knockoutMatches.every(m=>!m.played),'projected finals depend on resolved group slots');
    t.playoffMatches?.forEach(fixture);
    for(const zone of t.qualificationZones??[]){
      if(zone.cancelledFixtureKeys!==undefined) check(Array.isArray(zone.cancelledFixtureKeys)&&zone.cancelledFixtureKeys.every(text),'zone fixture cancellations');
      if(zone?.eligibilityResolution!==undefined) check(['CONFIRMED','AUTOMATIC'].includes(zone.eligibilityResolution),'eligibility resolution');
      check(text(zone?.id)&&teams(zone.qualifiedIds)&&Array.isArray(zone.completedRounds??[]),'qualifying zone');
      for(const list of [zone.withdrawnIds,zone.playoffExclusions,zone.byeTeamIds,zone.lockedQualifiedIds,zone.lockedPlayoffIds,zone.qualifyingSuspensions]) if(list!=null) check(teams(list),'qualifying team');
      for(const list of [zone.roundWithdrawals,zone.lateDecisions]) if(list!=null) check(Array.isArray(list)&&list.every(d=>team(d.team)&&count(d.round)),'pending decision');
      groups(zone.groups);
      zone.completedRounds?.forEach(r=>groups(r.groups));
    }
    if(t.projectedPath){
      const path=t.projectedPath;
      check(!archive&&!projection&&!path.projectedPath&&path.id===t.id&&path.type===t.type&&path.year===t.year&&path.status!=='FINISHED'&&!path.championId,'projected phase identity');
      const played=new Map(phaseMatches(t).filter(m=>m.played).map(m=>[forecastMatchKey(m),m]));
      check(phaseMatches(path).every(m=>!m.played||played.get(forecastMatchKey(m))?.homeScore===m.homeScore&&played.get(forecastMatchKey(m))?.awayScore===m.awayScore),'projected phase contains no new realised results');
      tournament(path,false,true);
    }
  }
  for(const t of s.tournaments??[]) tournament(t,true);
  for(const t of s.abandonedTournaments??[]) tournament(t);
  for(const t of s.ongoingTournaments??[]) tournament(t);
  if(s.activeTournament!=null) tournament(s.activeTournament);
}
