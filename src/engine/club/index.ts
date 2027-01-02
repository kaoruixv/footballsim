import {playableSouthLower} from './americas161Codes'
import {regionalApplications} from './russianRegions'
import {privateCoverage} from './leagueResults'
import {calendarOrigin,firstStartDate} from './calendarOrigin'
import {cafNational160,isCafNational160} from './cafNational160'
import {calendarProgress,type ReportProgress} from '../../club/timelineProgress';
import {regionalPolicy,membershipPolicy,feederPolicy,auditedPolicy,regionalliga,playoffPolicy,revisedFederations,federationPolicy,federationRules} from './federations'
import {redraw} from './geography'
import {czechGroups,czechJulyPyramid} from './czechJuly'
import {recycleOberliga} from './oberliga'
import {openingRatingSettlement,usesCalibratedElo} from './eloCalibration'
import {validRoles} from '../roleAssignment'
import {clubResultPhase} from '../temporal'
import {nextRatingBoundary,ratingLookup,ratedBuilder,settleRatings} from './seasonalElo'
import {usesMatchDynamics} from './match'
import {managedProjection,configure,leagueContext,playLeagueFixtures,editLeagueFixture} from './coaching'
import {compareResults} from '../temporal'
import {beginReplayTransaction,beginReplayPass,endReplayTransaction,setReplayMode,recordProgressEvent} from './replayTelemetry'
import { interzone,latvianFinals } from './regional'
import { specialCup } from './specialCups'
import { julyEntries, julySeeding } from './july'
import { allocation, associationOrder, domesticOrder, domesticAwards, pathways } from './pathways'
import {annexPlan} from './qualification'
import {norwayOpeningCup,settleNorwayTransition,northernIrelandLeagueCup} from './qualificationFeeders'
export {annexRows,annexOrder,annexPlan,resolveSporting,localEvidence,localRegulationReview,localRegulationReviewV3,localSelectorApproved,minimumLeagueCompetition} from './qualification'
import { januaryOpening, startingHistory } from './uefaHistory'
import { clubRanks,seasonScores, type SeasonScores } from './coefficients'
import type { Seeding } from './europe'
import { Calendar, day, editionKey, matchKey, season, validDate, warning } from './calendar'
import {russianA,russianDivisionA,nextRussianAutumn} from './russianDivisionA'
import { cup, definedCup, exchange, league, pilotRules } from './domestic'
import { europe, qualify } from './europe'
import { domesticRules } from './catalogue'
import { verifiedMovementRules } from './movement161'
import {northAmericanCup} from './northAmericanCups'
import { egyptFields, koreaFields, expansionRules } from './domesticExpansion'
import {afcFields} from './afcDomestic'
import {nzChampionship,nzCup,nzRules} from './newZealand'
import {reserveOwner,reserveRulesEnabled} from './reserveRules'
import { allocations, federationPlayoffs, gibraltarPlayoff, splitPlayoffs, continentalPlayoffs, domesticAccess, hasChampionsPlace } from './access'
import { cupDefinition } from './cups'
import {registryCup,registryNationalCup,registryNorwayOpening} from './registryCups'
import {finnishParents} from './finnish160'
import {registerScottishB} from './europeanLeagueCups'
import {juniorParents} from './irishJunior160'
import {intermediateParents} from './irishIntermediate160'
import {europeanShields} from './europeanShields'
import {newDomesticCup,registryAcademies,registryRule} from './registryRules'
import { unique,standings } from './formats'
import { check, playMatch, strength, validateScore, supportedScoringPolicy, shuffle } from './match'
import type { Command, Edition, Fixture, Inputs, Options, Pack, Settings, Start, State , Score} from './types'

import {conferenceRule,refillWales,settleFeeders} from './feeders'
import {settleFranceFeeders,frenchPools} from './franceFeeders161'
import {settleNetherlandsFeeders} from './netherlandsFeeders161'
import {settlePortugalDistricts,portugalDistrictCodes} from './portugalDistrict161'
import {settleSpainFeeders} from './spainFeeders161'
import {settleItalyFeeders} from './italyFeeders161'
import {austriaFields,austriaSouthLeague,austriaExchange} from './austria161'
import {settleCafPools,settleTunisiaPools,settleAlgeriaPools,settleTanzaniaPool,settleSouthAfricaPools} from './cafPools'
import {transitionRegions} from './regionalliga'
import {promotable} from './eligibility'
import {south,southCups} from './southData'
import {southCup} from './southCup'
import {openPool,poolOrder,type RatingAt} from './pools'
import {leagueUpdate} from './leagueUpdate'
import {competitionProgress,sameRound} from './season'
import {globalCompetitions} from './global/competitions'
import {isGlobal} from './global/qualification'
export {competitionProgress}
export {leaguePhases,type LeaguePhase,type LeagueGroup} from './phases'
export {uefaCoefficients} from './coefficients'
export type {Round as CompetitionRound} from './season'
export { domesticRules, cupDefinition, domesticAccess }
export { allocations }
export { cupEntries } from './cups'
export type * from './types'
export { standings, roundRobin, leaguePhase, resolveSlot, europeanOrder } from './formats'
export { playMatch } from './match'
export { pilotRules } from './domestic'

const version = 'club-c45.5'
export const defaultDomesticVersion = 7 as const
export function versionFor(options: Options) {
  check(options.substitutionPolicy===undefined||options.substitutionPolicy==='starter-first-v1','Unsupported club substitution policy')
  check(options.eligibilityPolicy===undefined||options.eligibilityPolicy==='final-parent-v1','Unsupported club eligibility policy')
  if(options.eligibilityPolicy)check(options.domesticVersion===defaultDomesticVersion,'Eligibility policy requires the current domestic engine')
  check(options.gridPolicy===undefined||(options.gridPolicy==='adaptive-v1'&&options.substitutionPolicy&&options.eligibilityPolicy),'Invalid adaptive grid policy')
  check(options.extendedShapes===undefined||(options.extendedShapes===true&&!options.gridPolicy&&options.domesticVersion===defaultDomesticVersion&&options.realRosters!==undefined&&options.naturalPositions===true),'Unsupported club formation recovery policy')
  check(options.suspensionPolicy===undefined||options.suspensionPolicy==='played-fixture-v1','Unsupported club suspension policy')
  if(options.suspensionPolicy)check(options.domesticVersion===defaultDomesticVersion,'Suspension policy requires the current domestic engine')
  // Beta.4/5 and Alpha.8/9 used distinct automatic XIs with the same
  // underlying database. Replay the saved policy, including its omission.
  check(options.uefaPolicy===undefined||options.uefaPolicy==='linked-v1'&&options.domesticVersion===defaultDomesticVersion,'Invalid UEFA policy')
  check(options.qualificationPolicy===undefined||(options.qualificationPolicy==='annex-v1'||options.qualificationPolicy==='annex-v2'||options.qualificationPolicy==='annex-v3')&&options.uefaPolicy==='linked-v1'&&options.domesticVersion===defaultDomesticVersion,'Invalid qualification policy')
  const formationPolicy=options.extendedShapes?'extended-shapes-v1':options.gridPolicy
  check(options.schedulePolicy===undefined||(options.schedulePolicy==='published-2027-v1'||options.schedulePolicy==='published-2027-v2'||options.schedulePolicy==='published-2027-v3')&&options.domesticVersion===defaultDomesticVersion,'Invalid dated schedule policy')
  check(options.fixturePolicy===undefined||options.fixturePolicy==='future-template-v1'&&options.domesticVersion===defaultDomesticVersion,'Invalid fixture policy')
  check(options.domesticPolicy===undefined||['background-v1','selective-v1','selective-v2','selective-v3','selective-v4','selective-v5','selective-v6','selective-v7','selective-v8','selective-v9'].includes(options.domesticPolicy)&&options.domesticVersion===defaultDomesticVersion,'Invalid domestic season policy')
  check(options.scoringPolicy===undefined||supportedScoringPolicy(options.scoringPolicy)&&
    options.domesticVersion===defaultDomesticVersion,'Unsupported club scoring policy')
  check(options.russianCupDraw===undefined||options.russianCupDraw==='opening-field-v1','Invalid Russian Cup draw policy')
  check(options.russiaAccess===undefined||options.russiaAccess==='from-2027-v1'&&options.domesticPolicy==='selective-v9'&&options.uefaPolicy==='linked-v1','Russia access requires a new linked UEFA timeline')
  check(options.globalPolicy===undefined||options.globalPolicy==='global-v1'&&options.domesticVersion===defaultDomesticVersion,'Invalid global club policy')
  check(options.reservePolicy===undefined||['reserves-v1','reserves-v2'].includes(options.reservePolicy)&&options.domesticPolicy==='selective-v9'&&
    (options.eloPolicy==='half-year-v8'||options.eloPolicy==='half-year-v9'||options.eloPolicy==='half-year-v10'||options.eloPolicy==='half-year-v11'||options.eloPolicy==='half-year-v12'||(options.eloPolicy==='half-year-v13'||(options.eloPolicy==='half-year-v14'||(options.eloPolicy==='half-year-v15'||options.eloPolicy==='half-year-v16')))),'Unsupported reserve policy')
  check(options.registryPolicy===undefined||['registry-v1','registry-v2'].includes(options.registryPolicy)&&options.domesticVersion===defaultDomesticVersion,'Invalid competition registry policy')
  check(options.movementPolicy===undefined||options.movementPolicy==='verified-movement-v1'&&options.domesticPolicy==='selective-v9','Invalid movement policy')
  check(options.geographyPolicy===undefined||['geography-v1','geography-v2'].includes(options.geographyPolicy)&&options.domesticPolicy==='selective-v9','Invalid geography policy')
  check(options.rivalryPolicy===undefined||['city-derby-v1','city-derby-v2'].includes(options.rivalryPolicy)&&usesMatchDynamics(options.scoringPolicy),'Invalid city derby policy')
  check(options.survivalPolicy===undefined||options.survivalPolicy==='survival-race-v1'&&usesMatchDynamics(options.scoringPolicy),'Invalid survival race policy')
  const suffix=[options.survivalPolicy,options.russianCupDraw,options.geographyPolicy,options.rivalryPolicy,options.globalPolicy,options.russiaAccess,options.scoringPolicy,options.domesticPolicy,options.reservePolicy,options.uefaPolicy,options.qualificationPolicy,options.substitutionPolicy,options.eligibilityPolicy,formationPolicy,options.suspensionPolicy,options.registryPolicy,options.movementPolicy].filter(Boolean).map(s=>'-'+s).join('')
  if(options.substitutionPolicy)check(options.domesticVersion===defaultDomesticVersion&&options.realRosters!==undefined&&options.naturalPositions===true,'Substitution policy requires strict real rosters')
  if(options.realRosters!==undefined){
    check(options.domesticVersion===defaultDomesticVersion,'Real rosters require the current domestic engine')
    return 'club-c45.5-real1'+suffix
  }
  return options.domesticVersion === undefined ? 'club-c2.1' : options.domesticVersion===1?'club-c3b.1':options.domesticVersion===2?'club-c4.1':
    options.domesticVersion===3?'club-c45.1':options.domesticVersion===4?'club-c45.2':
    options.domesticVersion===5?'club-c45.3':options.domesticVersion===6?'club-c45.4':version+suffix
}
export function leagueRulesFor(start: Start, year: number, options: Options) {
  const c45 = (options.domesticVersion ?? 0) >= 3
  const c4 = c45 || options.domesticVersion === 2
  const rules = { ...pilotRules(year,c4), ...(options.domesticVersion ? domesticRules(start,year,c4,c45) : {}) }
  if(federationPolicy(options.domesticPolicy))federationRules(rules,start,year,revisedFederations(options.domesticPolicy),playoffPolicy(options.domesticPolicy),auditedPolicy(options.domesticPolicy))
  if(feederPolicy(options.domesticPolicy)&&start==='2026-07-01'){
    // FFA round 16 and winter table confirm 14 active clubs. No verified
    // licence pass-down or promotion tie for this edition.
    rules['ARM.2']={calendar:'winter',size:14,legs:2,provisional:true}
  }
  if(feederPolicy(options.domesticPolicy)&&year>=2026&&rules['NIR.3']){
    if(options.domesticPolicy==='selective-v6')delete rules['NIR.3'].promotion
    else rules['NIR.3']=conferenceRule()
  }
  if(regionalPolicy(options.domesticPolicy)){
    if(year===2025&&start==='2026-01-01'){
      rules['ARM.2'].promotion={to:'ARM.1',automatic:2,expansion:2}
    }else if(year>=2026){
      rules['ARM.1'].size=12
      rules['ARM.2']={calendar:'winter',size:14,legs:2,provisional:true,
        promotion:{to:'ARM.1',automatic:1,challenge:true,challengeLegs:1}}
      const code=start==='2026-01-01'?'GRE.2.a':'GRE.2'
      rules[code]={calendar:'winter',size:16,legs:2,provisional:true,championship:'greekTie',
        order:['headPoints','headGd','gd','gf','won','awayGoals','awayWins'],
        promotion:{to:'GRE.1',automatic:2}}
      delete rules['GRE.2.b']
    }
  }
  if(options.domesticPolicy==='selective-v9')Object.assign(rules,expansionRules(start,year))
  if(options.movementPolicy==='verified-movement-v1')verifiedMovementRules(rules,year)
  Object.assign(rules,options.leagues)
  for (const [code,rule] of Object.entries(rules)) {
    const label = rule.calendar === 'summer' ? String(Math.max(2026,year)) : season(year)
    const override = c45 ? options.regulations?.[code+'/'+label]?.league : undefined
    if (override) rules[code] = {...rule,...override}
  }
  return rules
}
function checkSettings(packs: Pack[], settings: Settings) {
  for(const p of packs)if(south[p.competition]&&p.tier===2&&!playableSouthLower.has(p.competition))
    check(settings[p.competition]==='database-only','South American second tiers are feeder pools')
  check(Object.keys(settings).length === packs.length && packs.every(p =>
    (['background', 'detailed'].includes(settings[p.competition]) || settings[p.competition]==='database-only' && (p.tier??0)>1)), 'Settings must cover exactly the selected competitions')
}

function seedPrediction(previous:State|undefined,input:Inputs):Map<string,Fixture>|undefined {
  if(!previous||!usesMatchDynamics(input.options.scoringPolicy))return undefined
  const changed=new Set<string>()
  for(const key of Object.keys(input.edits))if(JSON.stringify(input.edits[key])!==JSON.stringify(previous.edits[key]))changed.add(key)
  for(const key of Object.keys(previous.edits))if(!Object.hasOwn(input.edits,key))changed.add(key)
  for(const key of Object.keys(input.regenerations??{}))if((input.regenerations?.[key]??0)!==(previous.regenerations?.[key]??0))changed.add(key)
  const map=new Map<string,Fixture>()
  for(const e of previous.editions)for(const f of e.fixtures){
    if(!f.score||f.source==='historical')continue
    const key=matchKey(e,f.id)
    if(!changed.has(key))map.set(key,f)
  }
  return map.size?map:undefined
}

function project(input:Inputs,previous?:State,verify?:State['ratingHistory'],finish?:ReadonlySet<string>,report?:ReportProgress):State {
  const trackedReport:ReportProgress|undefined=report?(progress=>{recordProgressEvent();report(progress)}):undefined
  let detailedProgress=false,buildPass=0
  const build=(data:Inputs,play=playMatch,rating?:RatingAt)=>{
    const pass=++buildPass
    const endBuild=beginReplayPass('buildEditions',pass)
    try{
      const notify=trackedReport&&detailedProgress?{report:trackedReport,pass}:undefined
      return buildEditions(data,play,finish,rating,notify)
    }finally{endBuild?.()}
  }
  const run=(builder:typeof build,seed?:Map<string,Fixture>)=>input.options.coaching||usesMatchDynamics(input.options.scoringPolicy)?managedProjection(input,previous,builder,!input.options.eloPolicy,seed,trackedReport):builder(input)
  check(input.options.eloPolicy===undefined||['half-year-v1','half-year-v2','half-year-v3','half-year-v4','half-year-v5','half-year-v6','half-year-v7','half-year-v8','half-year-v9','half-year-v10','half-year-v11','half-year-v12','half-year-v13','half-year-v14','half-year-v15','half-year-v16'].includes(input.options.eloPolicy),'Unsupported club Elo policy')
  if(!input.options.eloPolicy){detailedProgress=true;return run(build)}
  // Competitions are projected in dependency order (not date order).
  // Replay against the settlement ledger until every prior period agrees.
  // A split or single advance must converge to the same result from the seed.
  // Validation uses the candidate only as a prediction. Rebuild every match
  // and independently settle the resulting ledger before accepting it.
  let history=verify??previous?.ratingHistory??(usesCalibratedElo(input.options.eloPolicy)?[openingRatingSettlement(input)]:[])
  // During a long automatic advance, predict only the next missing half-year.
  // Never publish partial results. The final full projection must still agree
  // with every effective settlement, including after a split advance.
  const incremental=previous&&input.date>previous.date&&!input.options.coaching&&
    !input.played.length&&!Object.keys(input.edits).length
  // Carry provisional pairings only between adjacent half-year predictions
  // of this command. The final projection and every validation start cold.
  let prediction:Map<string,Fixture>|undefined
  const maximum=4+2*(Number(input.date.slice(0,4))-Number(input.start.slice(0,4))+1)
  for(let pass=0;pass<maximum;pass++){
    if(incremental){
      const boundary=nextRatingBoundary(history.at(-1)?.date??input.start)
      if(boundary<input.date){
        const partial={...input,date:boundary}
        const builder=ratedBuilder(build,history)
        history=settleRatings(usesMatchDynamics(input.options.scoringPolicy)?managedProjection(partial,previous,builder,true,prediction??=new Map()):builder(partial))
        trackedReport?.(calendarProgress("Projecting club calendar",previous.date,boundary,input.date))
        continue
      }
    }
    const seeded=verify?undefined:(prediction??seedPrediction(previous,input))
    prediction=undefined
    detailedProgress=true
    trackedReport?.({label:"Finalising club results"})
    const endEloPass=beginReplayPass('project',pass)
    const next=(()=>{try{return run(ratedBuilder(build,history),seeded)}finally{endEloPass?.()}})()
    const settled=settleRatings(next)
    // A settlement on the first unplayed day cannot affect any earlier match.
    const applied=settled.at(-1)?.date===input.date?settled.slice(0,-1):settled
    const used=history.at(-1)?.date===input.date?history.slice(0,-1):history
    // Verification also covers the last (not yet effective) boundary.
    // Compare one period at a time, without serializing the ledger twice.
    const expected=verify??used,actual=verify?settled:applied
    if(expected.length===actual.length&&actual.every((p,i)=>JSON.stringify(p)===JSON.stringify(expected[i]))){
      // An intermediate pass can have different knockout entrants. Enforce
      // the saved coaching-log keys only on the final, converged replay.
      if(!previous&&input.options.coaching)
        check(JSON.stringify(next.options.coaching?.log)===JSON.stringify(input.options.coaching.log),'Invalid squad replay key')
      return {...next,ratingHistory:settled}
    }
    check(!verify,'Invalid seasonal club Elo history')
    prediction=seedPrediction(next,input)
    history=settled
  }
  throw new Error('Seasonal club Elo replay did not converge')
}

// No continental calendar in this save. Publish only earned domestic
// movements instead of synthesizing unrelated UEFA entrants and holders.
function localRoutes(cal:Calendar,prior:Map<string,Edition>,year:number){
  const {awards}=domesticAwards(cal,prior,domesticOrder(cal.input.start,cal.input.options,[],year),year,true)
  const routes:Record<string,string[]>={}
  for(const {id,source,slot} of awards){
    (routes[slot]??=[]).push(id)
    source?.movements.push({club:id,kind:'qualification',entry:slot,target:'UEFA.'+slot.split('.')[0]})
  }
  return {routes,scores:{},eps:[]}
}

function buildEditions(input: Inputs,play=playMatch,finish?:ReadonlySet<string>,rating?:RatingAt,progress?:{report:ReportProgress;pass:number}): State {
  // The committed inputs are the replay log. Projecting it again also
  // corrects downstream brackets after edits without trusting cached tables.
  const { start, seed, date, options, settings } = input
  check(options.resultPolicy===undefined||['results-2026-v1','europe-v2','europe-open-v2','europe-v3','europe-open-v3','europe-v4','europe-open-v4','europe-v5','europe-open-v5','europe-v6','europe-v7','europe-v8','europe-open-v8'].includes(options.resultPolicy)&&!!options.historicalCutoff,'Invalid recorded results policy')
  check(options.gapFillPolicy===undefined||['deterministic-v1','deterministic-v2'].includes(options.gapFillPolicy),'Invalid gap fill policy')
  if(options.resultPolicy && !options.resultPolicy.startsWith('europe-open-') && options.historicalCutoff!==start){
    check(privateCoverage,'Open this save in the private edition to replay its recorded scores.')
  }
  if(options.historicalCutoff){validDate(options.historicalCutoff);check(options.historicalCutoff>=start||options.resultPolicy&&start==='2026-01-01'&&options.historicalCutoff>=firstStartDate,'Invalid historical cutoff')}
  const packs = input.packs.slice().sort((a, b) => a.competition < b.competition ? -1 : 1)
  check(start === '2026-01-01' || start === '2026-07-01', 'Unsupported historical start')
  validDate(date)
  check(date >= calendarOrigin(start,options) && date < '9999-01-01', 'Invalid calendar range')
  check(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Expected uint32 seed')
  checkSettings(packs, settings)
  check(packs.some(p=>isGlobal(p.competition))===(options.globalPolicy==='global-v1'),'Global pack/policy mismatch')
  check(packs.length, 'Empty club snapshot')
  const codes = unique(packs.map(p => p.competition), 'competition list')
  const cal = new Calendar({ ...input, packs },play,finish)
  const continental = packs.filter(p => ['UEFA.cl', 'UEFA.el', 'UEFA.co'].includes(p.competition))
  if(options.domesticPolicy?.startsWith('selective-')){
    check(!continental.length||continental.length===3&&options.uefaPolicy,'Select the complete linked UEFA bundle')
    const firstPool=new Map<string,number>()
    for(const p of packs)if(p.tier&&settings[p.competition]==='database-only'){
      const prefix=p.competition.slice(0,4)
      firstPool.set(prefix,Math.min(firstPool.get(prefix)??Infinity,p.tier))
    }
    for(const p of packs)if(p.tier&&settings[p.competition]!=='database-only')
      check(p.tier<(firstPool.get(p.competition.slice(0,4))??Infinity),'A playable division requires its upper and parallel divisions')
  }else check(!Object.values(settings).includes('database-only'),'Pools require selective loading')
  const c4=cal.modern
  const linked=options.uefaPolicy && continental.length===3
  const history:SeasonScores[]=cal.c45 && continental.length===3 ? [...options.coefficientHistory??[]] : []
  for (const [i,s] of history.entries()) {
    check(Number.isInteger(s.year) && s.year < (start==='2026-01-01'?2025:2026) &&
      (!i || s.year===history[i-1].year+1) && [...Object.values(s.clubs),...Object.values(s.associations)]
      .every(n=>Number.isFinite(n)&&n>=0),'Invalid pre-start coefficient series')
  }
  check(c4 || options.domesticVersion === undefined || options.domesticVersion === 1, 'Unsupported domestic rules')
  const initialWinter = start === '2026-01-01' ? 2025 : 2026
  const rulesFor = (year: number) => leagueRulesFor(start,year,options)
  const cupRule = (code: string, year=initialWinter) => {
    const rule=options.cups?.[code] ?? (options.domesticVersion ? cupDefinition(code,start,c4) : undefined)
    const label=rule?.calendar==='summer'?String(Math.max(2026,year)):season(year)
    const override=cal.regulation(code,label)?.cup
    return rule && override ? {...rule,...override} : rule
  }
  const domestic = packs.filter(p => p.competition==='NZL.Cup' || cupRule(p.competition) || ['ENG.FA', 'ENG.EFL'].includes(p.competition))
  // Build the Federation Cup before its same-season first-round recipient.
  const feeder=domestic.findIndex(p=>p.competition==='ESP.FederacionCup')
  const recipient=domestic.findIndex(p=>p.competition==='ESP.Cup')
  if(recipient>=0&&feeder>recipient)domestic.splice(recipient,0,...domestic.splice(feeder,1))
  const opening = rulesFor(initialWinter)
  for(const p of packs)check(!opening[p.competition]?.feederOnly||settings[p.competition]==='database-only','CAF regional tiers are feeder only')
  const fields = new Map<string, string[]>()
  const reserveVacancies = new Set<string>()
  const summers = new Map<number, Map<string, Edition>>()
  let previous = new Map<string, Edition>()
  for (const p of packs) {
    check(!p.drawn || p.drawn <= start, 'Future draw')
    for (const tie of p.ties ?? []) {
      const drawn = (tie as { drawn?: string }).drawn
      check(!drawn || drawn <= start, 'Future tie')
    }
    if(isGlobal(p.competition)){check(p.global?.version==='global-v1','Missing pinned global data');continue}
    const rule = opening[p.competition] ?? cupRule(p.competition)
    if (!rule && !continental.includes(p) && !domestic.includes(p)) {
      const e = cal.open(p.competition, p.title, p.season, Object.keys(p.clubs), p)
      if(options.domesticPolicy?.startsWith('selective-'))e.deferred=true
      warning(e, 'No competition definition. Historical records only.')
    } else {
      check(p.season === (p.competition==='MAR.Cup'?'2024-25':start==='2026-07-01'&&['EGY.Cup','GHA.Cup','ALG.Cup'].includes(p.competition)?'2025-26':p.competition==='NZL.Cup'||rule?.calendar === 'summer' ? '2026' : season(initialWinter)), 'Invalid initial season ' + p.competition)
      fields.set(p.competition, Object.keys(p.clubs).sort())
    }
  }

  const finalYear=Number(date.slice(0,4)),totalYears=finalYear-initialWinter+1
  const seasonProgress=(completed:number)=>progress?.report({label:"Rebuilding club seasons (pass "+progress.pass+")",completed,total:totalYears,unit:"seasons"})
  seasonProgress(0)
  for (let y = initialWinter; y <= finalYear; y++) {
    const rules = rulesFor(y)
    if(regionalPolicy(options.domesticPolicy)&&start==='2026-01-01'&&y>=2026){
      if(fields.get('GRE.2.b')?.length!==0){
        const original=rulesFor(2025)
        for(const code of ['GRE.2.a','GRE.2.b'])rules[code]=original[code]
      }
      if(!fields.has('ARM.2'))rules['ARM.1'].size=fields.get('ARM.1')?.length
    }
    const compass=auditedPolicy(options.domesticPolicy)&&y>=2028
    if(compass&&regionalliga.some(code=>fields.has(code))&&fields.get('GER.4.bayern')?.length!==0){
      // Partial API loads cannot allocate the four complete national groups.
      const fallback=rulesFor(2027)
      for(const code of regionalliga)rules[code]=fallback[code]
    }
    if(playoffPolicy(options.domesticPolicy)&&start==='2026-01-01'&&y>=2026){
      if(auditedPolicy(options.domesticPolicy)){
        for(const [code,ids] of fields){
          if(code.startsWith('BIH.3.fbih-')||code==='BIH.2.fbih'||code==='CRO.3'||code==='NIR.3'||code.startsWith('WAL.2.'))
            rules[code].size=ids.length
          if(code==='NIR.3'&&membershipPolicy(options.domesticPolicy)&&ids.length!==12)
            rules[code]={calendar:'winter',size:ids.length,provisional:true}
        }
      }
      for(const zone of ['ne','nw','se','sw']){
        const code='BUL.3.'+zone
        if(fields.has(code))rules[code].size=fields.get(code)!.length
      }
    }
    if(auditedPolicy(options.domesticPolicy)&&start==='2026-01-01'&&y>=2026){
      // A partial selection or missing licences cannot supply an expansion.
      for(const code of ['CRO.2','NIR.2','WAL.1']){
        if(fields.get(code)?.length!==12||options.leagues?.[code])continue
        const prior=opening[code]
        rules[code]={...rules[code],size:12,legs:prior.legs,split:prior.split}
      }
    }
    if(federationPolicy(options.domesticPolicy)&&start==='2026-01-01'&&y>=2026&&fields.has('ALB.1')){
      const pyramid=['ALB.1','ALB.2','ALB.3.a','ALB.3.b','ALB.4.a','ALB.4.b']
      if(!pyramid.every(code=>fields.has(code)&&settings[code]!=='database-only')||
          (y>=2027&&fields.get('ALB.1')!.length!==12)){
        // Partial API selections cannot fund the transition.
        const fallback=domesticRules(start,y,true,true)
        for(const code of pyramid)rules[code]=fallback[code]
      }
    }
    if (c4 && start==='2026-01-01' && y>=2026 && fields.get('BEL.1')?.length!==18) {
      // The expansion needs both fields. A closed boundary cannot create two clubs.
      rules['BEL.1'].size=16
      rules['BEL.2'].size=17
    }
    if(options.domesticPolicy==='selective-v9'&&!options.leagues?.['EGY.1']&&!options.leagues?.['EGY.2'])
      egyptFields(rules,fields.get('EGY.1')?.length??0,fields.get('EGY.2')?.length??0)
    if(options.domesticPolicy==='selective-v9'&&!options.leagues?.['KOR.1']&&!options.leagues?.['KOR.2'])
      koreaFields(rules,fields.get('KOR.1')?.length??0,fields.get('KOR.2')?.length??0)
    afcFields(rules,fields,options)
    if(options.domesticPolicy==='selective-v9'){nzRules(rules,fields,y);austriaFields(rules,fields)}
    // Série C expands through actual linked D admissions. Missing July
    // results or nonselected pools cannot create four invented entrants.
    if(fields.has('BRA.3')&&settings['BRA.3']!=='database-only'&&rules['BRA.3'])
      rules['BRA.3'].size=fields.get('BRA.3')!.length
    for (const calendar of ['summer', 'winter'] as const) {
      const summer = calendar === 'summer'
      if (summer ? y < 2026 : date < y + '-07-01') continue
      // MLS has both a calendar-year sprint and an autumn edition in 2027.
      if(rules['USA.1']?.championship==='mls'){
        rules['USA.1']={...rules['USA.1'],calendar:summer?'summer':'winter'}
      }
      const first = summer ? y === 2026 : y === initialWinter
      const leagues = new Map<string, Edition>()
      const russianPhases=!summer&&russianA.every(code=>rules[code]&&fields.get(code)?.length&&settings[code]&&settings[code]!=='database-only')
      for (const p of packs) {
        const code = p.competition, rule = rules[code], ids = fields.get(code)
        if(code==='USA.1'&&rule?.championship==='mls'&&(summer?y>=2028:y<2027))continue
        if(!summer&&code==='GRE.2.b'&&ids?.length===0&&regionalPolicy(options.domesticPolicy)){
          const retired=cal.open(code,p.title,season(y),[])
          retired.complete=true
          warning(retired,'Unified Super League 2 continues under GRE.2.a.')
          continue
        }
        if(compass&&!summer&&code==='GER.4.bayern'&&ids?.length===0){
          const retired=cal.open(code,p.title,season(y),[])
          retired.complete=true
          warning(retired,'Former Regionalliga group closed under the 2028 DFB reform. See the four continuing groups.')
          continue
        }
        if(russianPhases&&russianA.some(c=>c===code))continue
        if (code==='NZL.1'||rule?.calendar !== calendar || !ids?.length) continue
        const vacant=reserveRulesEnabled(options)&&!first&&
          (reserveVacancies.has(code)||options.reservePolicy&&/^(?:(?:AUT|BUL|LVA)\.2|(?:ESP|ITA)\.[234])(?:\.|$)/.test(code)||
           code==='GER.3'||code.startsWith('GER.4.')||code==='NED.2'||code==='NED.3'||
           revisedFederations(options.domesticPolicy)&&(code==='GRE.2'||code==='GRE.2.a'&&regionalPolicy(options.domesticPolicy)||code==='KAZ.2'||code.startsWith('KAZ.3.')||code.startsWith('SCO.5.')))&&
          !!rule.size&&ids.length!==rule.size&&ids.length>=2
        const czechRegional=!first&&czechJulyPyramid(input)&&czechGroups.some(group=>group===code)&&!options.leagues?.[code]
        // Winter Silver admissions may fill vacancies in a summer group.
        if(code.startsWith('RUS.4.')&&rule.size!==ids.length){
          rule.size=ids.length
          if(rule.split)rule.split.sizes=[6,ids.length-6]
        }
        const frenchContracted=!first&&code.startsWith('FRA.4.')&&frenchPools.every(c=>fields.has(c))&&ids.length===16
        const portugueseExpansion=!first&&code.startsWith('POR.4.')&&portugalDistrictCodes.every(c=>fields.has(c))&&ids.length===16
        const territorySize=!first&&options.geographyPolicy==='geography-v2'&&(code.startsWith('GER.4.')&&y<2028||/^(SRB\.3|BIH\.2|BIH\.3\.fbih-|BUL\.3|SVK\.3|SVN\.3)/.test(code))
        const format=vacant||rule.feederOnly||czechRegional||frenchContracted||portugueseExpansion||territorySize||!first&&code.startsWith('TUR.3.')?{...rule,size:ids.length}:rule
        const unified=code==='GRE.2.a'&&regionalPolicy(options.domesticPolicy)&&fields.get('GRE.2.b')?.length===0
        const e=settings[code]==='database-only'
          ? openPool(cal,p,ids,y,format,first,rating)
          : code==='AUT.3.sud'?austriaSouthLeague(cal,code,p.title,ids,y,format,first?p:undefined)
          : league(cal,code,code==='NIR.3'&&y>=2026&&membershipPolicy(options.domesticPolicy)&&ids.length===12?
            'National Conference Premier':unified?'Super League 2':p.title,ids,y,format,first?p:undefined)
        if(first&&p.rules?.candidatesOnly)warning(e,'Unconfirmed amateur candidate directory. No fixtures or professional applications.')
        if(first&&start==='2026-01-01'&&code.startsWith('RUS.4.'))warning(e,'Projected prior-year participants. Registrations and professional licences pending.')
        if(regionalPolicy(options.domesticPolicy)&&code==='ARM.2')
          warning(e,y===2025?'Projected expansion by two eligible clubs.':'Projected promotion and neutral playoff. BKMA protected. Licences provisional.')
        else if(regionalPolicy(options.domesticPolicy)&&rule.championship==='greekTie')
          warning(e,'Unified Super League 2. Two eligible promotion places projected pending the proclamation.')
        else if(feederPolicy(options.domesticPolicy)&&start==='2026-07-01'&&code==='ARM.2')
          warning(e,'FFA winter field. Home and away schedule projected. Promotion awaits verified licensing and playoff rules.')
        if(vacant)warning(e,code.startsWith('SCO.5.')?'Adjusted field following the Club 42 regional declaration.':
          'Adjusted league field: reserve replacement unavailable in the database.')
        if(compass&&code.startsWith('GER.4.')&&fields.get('GER.4.bayern')?.length===0)
          warning(e,feederPolicy(options.domesticPolicy)?'DFB four-group format. Geographic assignments are provisional.':
            'DFB four-group format. Geographic assignments are provisional. No Oberliga replacements available.')
        leagues.set(code, e)
      }
      // July has no historical PIL pack. The official Conference list is
      // a background dependency only when the Championship itself is played.
      if(!summer&&start==='2026-07-01'&&cal.feeders['NIR.3']&&!leagues.has('NIR.3')){
        const ids=fields.get('NIR.3')??cal.feeders['NIR.3'][0]
        rules['NIR.3']=conferenceRule()
        leagues.set('NIR.3',league(cal,'NIR.3','National Conference Premier',ids,y,rules['NIR.3']))
      }
      if(russianPhases)for(const e of russianDivisionA(cal,packs,fields,rules,y))leagues.set(e.competition,e)
      const active=new Map([...leagues].filter(([code])=>settings[code]!=='database-only'))
      if (cal.c45 && summer) latvianFinals(cal,active)
      if (c4) interzone(cal,active,rules)
      for (const [code, ids] of exchange(cal, leagues, rules, y)) {
        const source=leagues.get(code)
        if (!source?.deferred) fields.set(code, ids)
        if(source?.pendingReserveAdmissions?.length)reserveVacancies.add(code)
        else if(ids.length===rules[code]?.size)reserveVacancies.delete(code)
      }
      if(summer&&leagues.has('RUS.4.4'))regionalApplications(cal,leagues,fields)
      if(russianPhases)nextRussianAutumn(cal,leagues,fields,y)
      if(feederPolicy(options.domesticPolicy)&&!summer)settleFeeders(cal,leagues,fields,y,rating)
      if(options.domesticPolicy==='selective-v9'&&!summer){austriaExchange(cal,leagues,fields,rules,y);settleFranceFeeders(cal,leagues,fields,y,rating);settleNetherlandsFeeders(cal,leagues,fields,y,rating);settlePortugalDistricts(cal,leagues,fields,y);settleSpainFeeders(cal,leagues,fields,y,rating);settleItalyFeeders(cal,leagues,fields,y,rating)}
      if(options.domesticPolicy==='selective-v9'&&!summer){settleCafPools(cal,leagues,fields,y,rating);settleTunisiaPools(cal,leagues,fields);settleAlgeriaPools(cal,leagues,fields,rating);settleTanzaniaPool(cal,leagues,fields,y,rating);settleSouthAfricaPools(cal,leagues,fields,rating)}
      if(auditedPolicy(options.domesticPolicy)&&!summer&&y===2027)transitionRegions(cal,leagues,fields)
      if(!summer&&y===2025&&options.domesticPolicy==='selective-v9'){
        const red=fields.get('TUR.3.red'),white=fields.get('TUR.3.white')
        // The sourced 2025/26 field has 17 active red and 19 white clubs.
        // Next season uses 18/18; the federation's future actual draw is
        // unknown in a January save, so move only the surplus slot by seed.
        if(red?.length===17&&white?.length===19){
          const id=shuffle(white.slice().sort(),input.seed,'TUR.3/2026/rebalance')[0]
          fields.set('TUR.3.red',[...red,id]);fields.set('TUR.3.white',white.filter(c=>c!==id))
          warning(leagues.get('TUR.3.red')!,'Projected 18/18 group allocation for the next season; official draw not inferred.')
        }
      }
      if(!summer)redraw(cal,leagues,fields,y)
      if(!summer)recycleOberliga(cal,leagues)
      if(playoffPolicy(options.domesticPolicy)&&!summer&&y===2025){
        // No lower-tier scores at this anchor. Never infer an opening
        // champion or playoff. Apply only the two-place net contraction
        // and fill the new field from the seeded, dated membership pool.
        for(const [host,capacity] of [['BUL',18],['SRB',16],['MKD',14]] as const){
          const top=leagues.get(host+'.1'),lower=leagues.get(host+'.2')
          if(!top?.complete||lower&&!lower.deferred)continue
          const down=top.table!.slice(-2).map(r=>r.club)
          fields.set(top.competition,fields.get(top.competition)!.filter(id=>!down.includes(id)))
          for(const club of down)top.movements.push({club,kind:'relegation',target:host+'.2'})
          warning(top,'Only net contraction applied. No recorded opening second-tier results for promotion.')
          if(lower){
            const pool=poolOrder(cal,lower,fields.get(lower.competition)!,rating)
            const keep=pool.filter(id=>!down.includes(reserveOwner(cal,id)??'')).slice(0,capacity-down.length)
            fields.set(lower.competition,[...keep,...down])
            warning(lower,'Next season uses remaining places from the seeded membership pool. No opening table or awards.')
          }
        }
      }
      if(auditedPolicy(options.domesticPolicy)&&!summer&&y===2025){
        // These feeder competitions lack January results. Select the expansion
        // places from eligible dated members without awarding a league table.
        const bosnia=['centar','jug','sjever','zapad'].map(zone=>'BIH.3.fbih-'+zone)
        for(const [target,codes] of [['WAL.1',['WAL.2.cymru-north','WAL.2.cymru-south']],
          ['NIR.2',['NIR.3']],['BIH.2.fbih',bosnia]] as const){
          const upper=leagues.get(target)
          if(!upper||!(upper.complete||upper.deferred)||!codes.every(code=>leagues.get(code)?.deferred))continue
          const current=feederPolicy(options.domesticPolicy)
          const welsh=current&&target==='WAL.1'
          const entrants=codes.map(code=>{
            const e=leagues.get(code)!
            const n=rules[code].promotion!.automatic
            const ordered=poolOrder(cal,e,fields.get(code)!,rating)
            // FAW limits promotion to the first three, even if unlicensed.
            return (welsh?ordered.slice(0,n):ordered).filter(id=>promotable(cal,e,id,target,fields)).slice(0,n)
          })
          const places=entrants.flat().length
          const down=target==='BIH.2.fbih'?poolOrder(cal,upper,fields.get(target)!,rating).slice(-2):
            target==='WAL.1'?upper.table?.slice(-2).slice(welsh?6-places:0).map(r=>r.club)??[]:[]
          if(welsh&&places<6)warning(upper,'Unlicensed top-three places cannot pass down. Reprieves apply in league order.')
          if(fields.get(target)!.length+entrants.flat().length-down.length!==16)continue
          fields.set(target,[...fields.get(target)!.filter(id=>!down.includes(id)),...entrants.flat()])
          const destinations=down.map((club,i)=>{
            const region=current&&options.regions?.[club]
            return region&&codes.some(code=>code===region)?region:codes[i]
          })
          codes.forEach((code,i)=>{
            const group=leagues.get(code)!
            const keep=fields.get(code)!.filter(id=>!entrants[i].includes(id))
            for(const club of down.filter((_,j)=>destinations[j]===code)){
              keep.push(club)
              upper.movements.push({club,kind:'relegation',target:code})
            }
            if(code==='NIR.3'&&cal.feeders[code])keep.push(...cal.feeders[code][0])
            fields.set(code,keep)
            for(const club of entrants[i])group.movements.push({club,kind:'promotion',target})
            warning(group,'Expansion uses seeded eligible members. No opening table or champion inferred.')
          })
          if(welsh&&cal.feeders['WAL.3.north'])refillWales(cal,leagues,fields,rating)
          warning(upper,'Expanded from the known feeder pool. Regional allocation and licensing are provisional.')
        }
      }
      const priorSummer = summers.get(y - 1)
      if(summer&&options.domesticPolicy==='selective-v9'){
        const p=packs.find(p=>p.competition==='NZL.1')
        if(p)nzChampionship(cal,p,y,leagues,fields)
        const cup=packs.find(p=>p.competition==='NZL.Cup')
        if(cup)leagues.set(cup.competition,nzCup(cal,cup,y))
      }
      if (summer) {
        for (const p of domestic) {
          if(southCups.some(c=>c.competition===p.competition)){
            leagues.set(p.competition,southCup(cal,p,y,leagues,priorSummer))
            continue
          }
          const rule = cupRule(p.competition,y)
          if (rule?.calendar === 'summer') leagues.set(p.competition,p.rules?.northAmericanCup?northAmericanCup(cal,p,y,priorSummer?.get(p.competition)):isCafNational160(p.competition,start)?cafNational160(cal,p,y,leagues):registryRule(p.competition,start)?registryCup(cal,p,y,leagues,priorSummer??new Map(),new Set()):definedCup(cal, p, y, leagues, rule, priorSummer))
        }
        summers.set(y, leagues)
        continue
      }

      const sweden = priorSummer?.get('SWE.1')
      const priorEditions = new Map([...previous, ...(priorSummer ?? [])])
      const conferenceInChampions = !!options.domesticVersion &&
        hasChampionsPlace(priorEditions, cal.clubs, previous.get('UEFA.co')?.champion)
      let routes:Record<string,string[]> = c4 ? {} : qualify(previous, sweden, conferenceInChampions)
      const covered = !c4 && options.domesticVersion ? domesticAccess(routes, priorEditions, cal.clubs) : new Set<string>()
      // July packs include only qualifying draws. Never consult another
      // start to infer the missing direct entrants or Swedish finishers.
      const published = new Set(first ? continental.flatMap(p => Object.keys(p.clubs)) : [])
      const provisional = (code: string, slots: string[]) => {
        const pack = packs.find(p => p.competition === code)
        if (!pack || !slots.length) return
        const taken = new Set(Object.values(routes).flat())
        const ranked = Object.values(pack.clubs).filter(c => !taken.has(c.id) && !published.has(c.id) && (!options.domesticVersion || c.association !== 'LIE')).sort((a, b) => strength(cal.clubs[b.id]) - strength(cal.clubs[a.id]) || (a.id < b.id ? -1 : 1))
        slots.forEach((slot, i) => { if (ranked[i]) (routes[slot] ??= []).push(ranked[i].id) })
      }
      // A known, unfinished feeder is different from an absent pack.
      // Never fabricate titleholders, EPS or domestic finishes across a gap.
      let qualificationBlocks:string[]=[]
      let blocked=linked && !first && (history.at(-1)?.year!==y-1 ||
        [...priorEditions].some(([code,e])=>/^[A-Z]{3}\.(1|Cup|FA|EFL)$/.test(code) && (code!=='RUS.Cup'||!!options.russiaAccess) && !e.complete && !e.deferred))
      let seeding:Seeding|undefined
      if (c4) {
        seeding={scores:{},eps:[]}
        if (first && history.length && y===2025) {
          seeding.scores=clubRanks(history,y-1,cal.clubs,previous)
        } else if (first && y===2026 && (continental.length===3 || codes.includes('ENG.EFL'))) {
          routes=julyEntries(cal.clubs,published)
          seeding.scores=history.length>=5?clubRanks(history,y-1,cal.clubs,previous):julySeeding(routes,continental)
          seeding.eps=['ENG','ESP']
          seeding.holder=routes['cl.direct'].find(id=>cal.clubs[id].name.includes('Paris Saint-Germain'))
        } else if (!first && !blocked) {
          const list=options.domesticPolicy && continental.length===0
            ? localRoutes(cal,priorEditions,y)
            : pathways(cal,priorEditions,history,y)
          routes=list.routes
          if('unresolved' in list && list.unresolved?.length){blocked=true;qualificationBlocks=list.unresolved}
          seeding={scores:list.scores,eps:list.eps,holder:previous.get('UEFA.cl')?.champion}
        }
      } else if (continental.length === 3 && y === 2026) {
        if (first) {
          provisional('ENG.1', ['cl.direct', 'cl.direct', 'cl.direct', 'cl.direct', 'el.direct', 'el.direct', 'co.PM'])
          // Only later entry rounds are missing from the published draw.
          if (options.domesticVersion) for (const [host, plan] of Object.entries(allocations)) {
            const slots = [...plan.champions, plan.cup, ...plan.league].filter(slot => !/\.Q[12]/.test(slot))
            provisional(host + '.1', slots)
          }
        } else if (!sweden) provisional('SWE.1', ['cl.Q2C', 'el.Q2', 'co.Q2M', 'co.Q2M'])
      }
      const europeanEntrants=new Set([...Object.values(routes).flat(),...published])
      for (const p of domestic) {
        const rule = cupRule(p.competition,y)
        if (p.competition==='NZL.Cup'||rule?.calendar === 'summer') continue
        const prior = previous.get(p.competition)
        if (!first && !prior?.complete && !prior?.deferred &&
          !(options.domesticPolicy && prior?.fixtures.some(f=>f.historicalUnknown))) continue
        const field = rule?.generated ? new Map([...leagues, ...(summers.get(y) ?? [])]) : leagues
        const native=isCafNational160(p.competition,start)?cafNational160(cal,p,y,field):registryRule(p.competition,start)?registryCup(cal,p,y,field,Object.hasOwn(europeanShields,p.competition)?priorEditions:previous,europeanEntrants):
          p.competition==='NOR.Cup'?registryNorwayOpening(cal,p,y):registryNationalCup(cal,p,y,field)
        const transition=!native&&options.qualificationPolicy==='annex-v3'&&p.competition==='NOR.Cup'?norwayOpeningCup(cal,y,domesticOrder(start,options,history,y+1)):undefined
        const e = native??transition??(rule?.special ? specialCup(cal,p,y,field,previous,europeanEntrants) : rule ? definedCup(cal, p, y, field, rule, previous,europeanEntrants) :
          cup(cal, p.competition, p.title, y, leagues, first ? p : undefined, new Set(Object.values(routes).flat())))
        leagues.set(p.competition, e)
      }
      if(options.qualificationPolicy==='annex-v3'){
        settleNorwayTransition(cal,leagues.get('NOR.Cup'),y,domesticOrder(start,options,history,y+1))
        northernIrelandLeagueCup(cal,leagues,y,europeanEntrants)
      }
      const revisedAccess=playoffPolicy(options.domesticPolicy)
      if (options.domesticVersion && !linked && !revisedAccess) continentalPlayoffs(cal, leagues, y)
      if (c4) {
        const order=revisedAccess?domesticOrder(start,options,history,y+1):
          associationOrder(history,y+1,linked||cal.c45 && start==='2026-07-01'?0:2026)
        if(revisedAccess)federationPlayoffs(cal,leagues,y,order)
        else if(linked) continentalPlayoffs(cal,leagues,y,host=>allocation(order.indexOf(host)+1))
        const quota=(host:string)=>{
          const plan=options.qualificationPolicy?annexPlan(host,order,y+1,options):allocation(order.indexOf(host)+1)
          if(!plan)return 0
          return plan.slots.length+1+plan.league.length
        }
        if(cal.c45) gibraltarPlayoff(cal,leagues,y,quota('GIB'))
        if(!revisedAccess)splitPlayoffs(cal,leagues,y,{AUT:quota('AUT'),BEL:quota('BEL')})
      }
      const before = cal.editions.length
      if(blocked) {
        for(const p of continental) {
          const e=cal.open(p.competition,p.title,season(y),[])
          warning(e,'Access withheld until prior UEFA and domestic results are complete.')
          for(const reason of qualificationBlocks)warning(e,'Qualification unresolved: '+reason)
        }
      } else europe(cal, y, codes, first ? continental : [], routes, covered, seeding)
      for (const e of cal.editions.slice(before)) {
        if (!c4 && y === 2026) warning(e, 'Missing prior-season domestic qualifiers approximated by starting strength.')
        if(options.domesticPolicy&&!first&&!history.length)
          warning(e,'Previous European season incomplete. Provisional performance places follow the baseline association order.')
        leagues.set(e.competition, e)
      }
      const european=cal.editions.slice(before)
      if (c4 && european.length===3 && european.every(e=>e.complete)) {
        const results=seasonScores(y,european,linked && y===2025?januaryOpening:undefined,false,options.qualificationPolicy?{securedBonuses:true}:undefined)
        history.push(results)
        european[0].coefficients=results
      }
      previous = leagues
    }
    seasonProgress(y-initialWinter+1)
  }
  if(progress)progress.report({label:"Finalising club competitions"})
  globalCompetitions(cal,packs)
  for(const e of cal.editions)if(settings[e.competition]==='database-only')delete e.table
  for (const e of cal.editions) e.fixtures.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)
  const invalidated = [...new Set([...input.played, ...Object.keys(input.edits),...Object.keys(input.regenerations??{})])].filter(k => !cal.hasMatch(k))
  const played=[...cal.played].filter(k=>cal.hasMatch(k))
  const ratingAsOf:Record<string,string>={}
  if(options.eloPolicy&&played.length){
    const boundary=nextRatingBoundary(date)
    for(const e of cal.editions)for(const f of e.fixtures){
      const key=matchKey(e,f.id)
      if(!cal.played.has(key))continue
      if(input.ratingAsOf?.[key])ratingAsOf[key]=input.ratingAsOf[key]
      else if(f.date>=boundary)ratingAsOf[key]=date
    }
  }
  const {ratingAsOf:_,kickoffWindows:windowLog,regenerations,...base}=input
  const revisions=Object.fromEntries(Object.entries(regenerations??{}).filter(([k])=>cal.hasMatch(k)))
  return {
    ...base,...(Object.keys(revisions).length?{regenerations:revisions}:{}),...(Object.keys(ratingAsOf).length?{ratingAsOf}:{}), version: versionFor(options), editions: cal.editions, invalidated,
    played,
    edits: Object.fromEntries(Object.entries(input.edits).filter(([k]) => cal.hasMatch(k)))
  }
}

export function create(packs: Pack[], seed: number, settings: Settings, options: Options = {}): State {
  check(packs.length, 'Select competitions')
  if(packs.some(p=>registryRule(p.competition,p.start))){
    options={...options,registryPolicy:packs.some(p=>newDomesticCup(p.competition))?'registry-v2':'registry-v1'}
    if(packs.some(p=>p.competition==='NIR.IntermediateCup')){
      options={...options,reserveParents:{...options.reserveParents,...intermediateParents}}
    }
    const parents={...options.reserveParents}
    for(const pack of packs){
      const links=pack.competition==='NIR.JuniorCup'?juniorParents:
        pack.competition==='FIN.RegionsCup'||pack.competition==='FIN.RootsCup'?finnishParents:undefined
      if(links)for(const id of Object.keys(pack.clubs))if(links[id])parents[id]=links[id]
    }
    if(Object.keys(parents).length)options={...options,reserveParents:parents}
    options=registerScottishB(packs,options)
    const academies=registryAcademies(packs[0].start,packs)
    if(academies.length){
      // Stable, explicitly unrated academy identities; median League Two
      // team strength is a transparent simulation prior, never a real Elo.
      const values=packs.filter(p=>p.competition==='ENG.4').flatMap(p=>Object.values(p.clubs).map(c=>c.elo??c.estimate??p.estimates?.[c.id]).filter((v):v is number=>typeof v==='number')).sort((a,b)=>a-b)
      const estimate=values.length?values[Math.floor(values.length/2)]:1450
      const reserve=[...options.reserve??[]];const parents={...options.reserveParents}
      for(const a of academies){
        check(!packs.some(p=>Object.hasOwn(p.clubs,a.id))&&!reserve.some(c=>c.id===a.id),'Academy identifier collision')
        reserve.push({id:a.id,name:a.name,association:'ENG',elo:null,estimate});parents[a.id]=a.parent
      }
      options={...options,reserve,reserveParents:parents}
    }
  }
  if(packs.some(p=>['CHN.3','KOR.3','KOR.4','JPN.4'].includes(p.competition)))options={afcDomesticPolicy:'afc-pathways-v1',...options}
  if(packs.some(p=>p.competition==='RUS.Cup'))options={...options,russianCupDraw:'opening-field-v1'}
  if(packs.some(p=>isGlobal(p.competition)))options={...options,globalPolicy:'global-v1'}
  if(Object.values(settings).includes('database-only'))options={domesticPolicy:'selective-v1',...options}
  if((options.domesticVersion??defaultDomesticVersion)===defaultDomesticVersion&&packs.every(p=>p.fixtureRevision==='r2-v2'))
    options={fixturePolicy:'future-template-v1',...options}
  // V9 reduces artificial strength compression; keep every previous policy's chaos exactly.
  if((options.eloPolicy==='half-year-v9'||options.eloPolicy==='half-year-v10'||options.eloPolicy==='half-year-v11'||options.eloPolicy==='half-year-v12'||(options.eloPolicy==='half-year-v13'||(options.eloPolicy==='half-year-v14'||(options.eloPolicy==='half-year-v15'||options.eloPolicy==='half-year-v16'))))&&options.chaos===undefined)options={...options,chaos:25}
  // Legacy short-term match variance; persisted with the save.
  if((options.eloPolicy==='half-year-v3'||options.eloPolicy==='half-year-v4'||options.eloPolicy==='half-year-v5'||options.eloPolicy==='half-year-v6'||options.eloPolicy==='half-year-v7'||options.eloPolicy==='half-year-v8')&&options.chaos===undefined)options={...options,chaos:55}
  if((options.domesticVersion??defaultDomesticVersion)===defaultDomesticVersion &&
    ['UEFA.cl','UEFA.el','UEFA.co'].every(code=>settings[code]))
    options={uefaPolicy:'linked-v1',coefficientHistory:startingHistory(packs[0].start),...options}
  // Only new real-roster timelines opt in. Project old snapshots verbatim.
  if(options.realRosters!==undefined)options={...options,naturalPositions:true}
  const input = structuredClone({ packs, seed, settings, options: { domesticVersion: defaultDomesticVersion, restrictReserve: true, ...options }, start: packs[0].start, date: calendarOrigin(packs[0].start,options), played: [], edits: {} })

  return project(input)
}

// A read model only. Commands, validation and serialization always use the
// projection. Re-run the format builders so split tables, transfer slots,
// playoffs and access lists all see the same exclusive date boundary.
// Reuse actual reports (including compact ones), never simulate a second
// outcome or infer a result for a changed pairing.
const effectiveViews=new WeakMap<State,State>()
export function effectiveClubState(state:State):State {
  const cached=effectiveViews.get(state)
  if(cached)return cached
  const {date,packs,start,options,settings,seed,regenerations}=state
  if((!state.played.length&&!Object.keys(state.edits).length)||
    !state.editions.some(e=>e.fixtures.some(f=>clubResultPhase(f,date)==='predetermined')))return state

  const reports=new Map<string,Fixture>()
  const edits:Inputs['edits']={}
  for(const e of state.editions)for(const f of e.fixtures){
    if(clubResultPhase(f,date)!=='realised')continue
    const key=matchKey(e,f.id)
    if(state.edits[key])edits[key]=state.edits[key]
    if(f.source!=='historical')reports.set(key,f)
  }
  const live=buildEditions({date,packs,start,options,settings,seed,regenerations,played:[],edits},
    (f,_clubs,_seed,key)=>{
      const result=reports.get(key)
      return result&&result.home===f.home&&result.away===f.away&&result.date===f.date?result:f
    },undefined,state.ratingHistory?.length?ratingLookup(state.ratingHistory):undefined)
  const view={...state,editions:live.editions}
  effectiveViews.set(state,view)
  effectiveViews.set(view,view)
  return view
}

export function current(state: State, code: string) {
  if(code==='TAN.Cup'){
    const pending=state.editions.find(e=>e.competition===code&&e.calendarEnd&&state.date<e.calendarEnd&&!e.complete&&e.fixtures.some(g=>g.date>=state.date))
    if(pending)return pending
  }
  for (let i=state.editions.length-1;i>=0;i--) {
    const edition=state.editions[i]
    if (edition.competition===code) return edition
  }
  throw new Error('No edition for '+code)
}
export function history(state: State) {
  const latest = new Map(state.editions.map(e => [e.competition, e]))
  return state.editions.filter(e => e.complete && e !== latest.get(e.competition))
}

export function seasonBoundary(e:Pick<Edition,'season'>&Partial<Pick<Edition,'competition'|'calendarEnd'>>) {
  if(['MAR.Cup','TAN.Cup'].includes(e.competition??'')&&e.calendarEnd)return e.calendarEnd
  if(e.competition==='USA.1'&&e.season==='2027')return '2027-07-01'
  return (Number(e.season.slice(0,4))+1)+(e.season.length===4?'-01-01':'-07-01')
}

// Until the last regular fixture, a league only updates its running table.
// Leave draws, phase changes, policy/level changes and corrections to project.
// A result on or after the first unplayed date cannot settle a rating period.
type Matchday = {rules:Map<number,ReturnType<typeof leagueRulesFor>>;context?:ReturnType<typeof leagueContext>}
function regularEdition(state:State,input:Inputs,e:Edition,games:Fixture[],batch:Matchday={rules:new Map()}){
  const {options,settings}=input
  const code=e.competition
  if(!usesMatchDynamics(options.scoringPolicy)||options.domesticPolicy!=='selective-v9'||
    (options.eloPolicy!=='half-year-v8'&&options.eloPolicy!=='half-year-v9'&&options.eloPolicy!=='half-year-v10'&&options.eloPolicy!=='half-year-v11'&&options.eloPolicy!=='half-year-v12'&&(options.eloPolicy!=='half-year-v13'&&(options.eloPolicy!=='half-year-v14'&&(options.eloPolicy!=='half-year-v15'&&options.eloPolicy!=='half-year-v16'))))||!state.ratingHistory?.length||options.coaching||
    options.leagues||options.cups||options.regulations||state.invalidated.length||
    Object.keys(settings).length!==state.packs.length||Object.keys(state.settings).some(c=>settings[c]!==state.settings[c])||
    !e.table||e.complete||e.deferred||e.phaseTables||e.splits||e.periods||
    !input.packs.some(p=>p.competition===code&&p.tier)||
    e.fixtures.some(f=>f.stage!=='league'||f.tie||f.leg)||
    games.some(f=>f.date<state.date||f.source!=='scheduled'||f.historicalUnknown||!f.counts||f.score)||
    e.fixtures.filter(f=>!f.score&&!f.historicalUnknown&&f.counts).length<=games.length)return
  const year=Number(e.season.slice(0,4))
  let rules=batch.rules.get(year)
  if(!rules)batch.rules.set(year,rules=leagueRulesFor(input.start,year,options))
  const rule=rules[code]
  if(!rule||rule.championship==='periods')return
  const results=playLeagueFixtures(state,e,games,batch.context??=leagueContext(state))
  const fixtures=e.fixtures.map(f=>f.score?f:results.get(matchKey(e,f.id))??f)
  const adjustments=Object.fromEntries(e.table.map(r=>[r.club,r.adjustment]))
  const table=standings(e.table.map(r=>r.club),fixtures,adjustments,{...rule,...options.rankings?.[code]},input.seed,editionKey(e))
  return {...e,fixtures,table}
}

function playRegular(state:State,input:Inputs,e:Edition,games:Fixture[]){
  const updated=regularEdition(state,input,e,games)
  if(!updated)return
  const {date}=input
  const code=e.competition
  const editions=state.editions.map(old=>old===e?updated:old)
  const matches=games.map(f=>matchKey(e,f.id))
  const kickoffWindows=[...state.kickoffWindows??[],{date,matches}]
  const boundary=nextRatingBoundary(date)
  // The persisted rating windows are ordered by edition and fixture, not
  // click order. Reindex only when crossing into a future rating period.
  let ratingAsOf=state.ratingAsOf
  if(games.some(f=>f.date>=boundary)){
    ratingAsOf={}
    for(const edition of editions)for(const f of edition.fixtures){
      const key=matchKey(edition,f.id)
      if(state.ratingAsOf?.[key])ratingAsOf[key]=state.ratingAsOf[key]
      else if(edition.competition===code&&edition.season===e.season&&f.date>=boundary&&matches.includes(key))ratingAsOf[key]=date
    }
  }
  return leagueUpdate(state,editions,{date,played:input.played,kickoffWindows,ratingAsOf})
}

// Incremental fast path for editing or predetermining a single regular-season league
// match with zero downstream dependencies (no settled rating boundary after
// the match, no subsequent played serviceable fixture for either club, and no
// splits/periods/playoffs/cup progression affected). Executes with 0 playMatch calls.
function editRegularLeague(state:State,input:Inputs,e:Edition,f:Fixture,score:Score):State|undefined {
  const {options,settings}=input
  const code=e.competition
  if(options.coaching||options.leagues||options.cups||options.regulations||state.invalidated.length||
    Object.keys(settings).length!==state.packs.length||Object.keys(state.settings).some(c=>settings[c]!==state.settings[c])||
    !e.table||e.complete||e.deferred||e.phaseTables||e.splits||e.periods||
    !input.packs.some(p=>p.competition===code&&p.tier)||
    e.fixtures.some(g=>g.stage!=='league'||g.tie||g.leg)||
    !f.counts||f.historicalUnknown||f.stage!=='league'||f.tie||f.leg||f.deciding||
    !f.score&&(f.source!=='scheduled'||f.date<state.date||!usesMatchDynamics(options.scoringPolicy)||
      e.fixtures.filter(g=>!g.score&&!g.historicalUnknown&&g.counts).length<=1))return
  if(options.eloPolicy){
    const settledDate=state.ratingHistory?.at(-1)?.date
    if(settledDate&&f.date<settledDate)return
  }
  const key=matchKey(e,f.id)
  const origin=calendarOrigin(state.start,options)
  if((usesMatchDynamics(options.scoringPolicy)||options.suspensionPolicy==='played-fixture-v1')&&f.date>=origin){
    for(const ed of state.editions){
      if(!Object.hasOwn(ed.clubs,f.home)&&!Object.hasOwn(ed.clubs,f.away))continue
      for(const g of ed.fixtures){
        if(!g.score||!g.counts||g.date<origin||g.source==='historical')continue
        if(g.home!==f.home&&g.away!==f.home&&g.home!==f.away&&g.away!==f.away)continue
        const gKey=matchKey(ed,g.id)
        if(compareResults(f.date,key,g.date,gKey)<0)return
      }
    }
  }
  const year=Number(e.season.slice(0,4))
  const rule=leagueRulesFor(input.start,year,options)[code]
  if(!rule||rule.championship==='periods')return
  if(options.survivalPolicy){
    // The survival ledger activates only after 75% of a balanced regular season.
    // An edit before that point is local unless a later survival-sensitive
    // score already exists (including reserved future results).
    const n=e.table.length, full=(n-1)*(rule.legs??2)
    const games=e.fixtures.filter(g=>g.counts&&g.stage==='league')
    const earliest=games.map(g=>g.date).sort()[Math.ceil(n*Math.ceil(full*.75)/2)-1]
    if(games.length===n*full/2&&(!earliest||f.date>earliest||games.some(g=>g.score&&g.date>earliest)))return
  }
  const updatedFixture=editLeagueFixture(state,e,f,score)
  const fixtures=e.fixtures.map(g=>g===f?updatedFixture:g)
  const adjustments=Object.fromEntries(e.table.map(r=>[r.club,r.adjustment]))
  const table=standings(e.table.map(r=>r.club),fixtures,adjustments,{...rule,...options.rankings?.[code]},input.seed,editionKey(e))
  const updatedEdition={...e,fixtures,table}
  const editions=state.editions.map(old=>old===e?updatedEdition:old)
  return leagueUpdate(state,editions,{date:state.date,played:state.played,kickoffWindows:state.kickoffWindows,ratingAsOf:state.ratingAsOf,edits:input.edits})
}

// Only independent, non-final league games on a single date can share
// the pre-day ledger. Draws, multiple days and settlements need full replay.
function playCalendarDay(state:State,input:Inputs):State|undefined {
  if(input.date<=state.date||input.date>=nextRatingBoundary(state.date)||!state.editions.length)return
  const through=day(input.date,-1)
  const due=new Map<Edition,Fixture[]>()
  const participants=new Set<string>()
  for(const e of state.editions){
    const games:Fixture[]=[]
    for(const f of e.fixtures){
      if(f.date>=input.date)break // projected editions are ordered by date
      if(f.score||f.historicalUnknown)continue
      if(f.date!==through||f.stage!=='league'||participants.has(f.home)||participants.has(f.away))return
      participants.add(f.home)
      participants.add(f.away)
      games.push(f)
    }
    if(games.length)due.set(e,games)
  }
  if(!due.size){
    // Within a rating period a quiet domestic interval has no new inputs.
    // Keep global admissions, pre-anchor deductions, manual results and
    // policy changes on the full projection path.
    const {options,settings}=input
    if(state.date<state.start||options.globalPolicy||options.coaching||options.leagues||options.cups||
      options.regulations||options.domesticPolicy!=='selective-v9'||!usesMatchDynamics(options.scoringPolicy)||
      !state.ratingHistory?.length||state.invalidated.length||state.played.length||state.regenerations||
      Object.keys(state.edits).length||state.kickoffWindows||state.ratingAsOf||
      Object.keys(settings).length!==state.packs.length||
      state.packs.some(p=>settings[p.competition]!==state.settings[p.competition])||
      state.editions.some(e=>e.calendarEnd&&e.calendarEnd>state.date&&e.calendarEnd<=input.date))return
    return leagueUpdate(state,state.editions,input)
  }
  const editions=state.editions.slice()
  const batch:Matchday={rules:new Map()}
  for(const [e,games] of due){
    const updated=regularEdition(state,input,e,games,batch)
    if(!updated)return
    editions[editions.indexOf(e)]=updated
  }
  // Preserve the projection's save layout. Automatic games add no manual
  // kickoff windows, future play markers or rating settlements.
  return leagueUpdate(state,editions,input)
}

export function apply(state: State, command: Command, settings: Settings = state.settings,report?:ReportProgress): State {
  const tx=beginReplayTransaction('apply:'+command.type)
  try{
    return applyTracked(state,command,settings,report)
  }finally{endReplayTransaction(tx)}
}
function applyTracked(state: State, command: Command, settings: Settings = state.settings,report?:ReportProgress): State {
  check(state.version === versionFor(state.options), 'Unsupported engine version')
  const { packs, seed, start, date, options, played, edits } = state
  checkPools(state,settings)
  const input: Inputs = { packs, seed, start, date, options, played, edits, regenerations:state.regenerations, ratingAsOf:state.ratingAsOf,kickoffWindows:state.kickoffWindows, settings: { ...settings } }
  if(command.type==='manage')return configure(state,command)
  if(command.type==='completeDomesticSeason'){
    const editions=state.editions.filter(e=>!e.competition.startsWith('UEFA.') && !isGlobal(e.competition) &&
      Number(e.season.slice(0,4))===command.year && (!command.backgroundOnly||settings[e.competition]==='background'||options.domesticPolicy==='selective-v9'&&e.competition.startsWith('GRE.3.')))
    check(editions.length,'No domestic editions for that year')
    if(!editions.some(e=>competitionProgress(e).ready.length))return state
    // Include blocked editions too. New draws and cross-division playoffs
    // may become playable during this same dependency-ordered projection.
    return project(input,state,undefined,new Set(editions.map(editionKey)),report)
  }
  if (command.type === 'advance') {
    validDate(command.through)
    input.date = day(command.through, 1)
    check(input.date >= date, 'Cannot reverse the calendar')
    const next=playCalendarDay(state,input)
    if(next){setReplayMode('incremental-day');return next}
  } else {
    const e = (command.type === 'edit'||command.type==='regenerate') && command.season ?
      state.editions.find(x => x.competition === command.competition && x.season === command.season) :
      current(state, command.competition)
    check(e, 'Unknown edition')
    if (command.type === 'advanceSeason') {
      check(command.season===e.season,'This season has already advanced')
      const boundary=seasonBoundary(e)
      check(boundary>date && boundary<='9998-12-31','Season boundary unavailable')
      // Use the same dependency-ordered projection as calendar catch-up. Only
      // publish after checking both the outgoing results and incoming fields.
      const next=apply(state,{type:'advance',through:day(boundary,-1)},settings,report)
      const editions=new Map(next.editions.map(x=>[editionKey(x),x]))
      check(!next.invalidated.length,'Season advancement would invalidate played matches')
      for(const old of state.editions){
        const after=editions.get(editionKey(old))
        check(after,'Missing edition '+editionKey(old))
        if(seasonBoundary(old)>date && seasonBoundary(old)<=boundary &&
          !old.warnings?.includes('No competition definition. Historical records only.')){
          check(after.complete||after.deferred,'Unresolved results in '+editionKey(old))
          check(current(next,old.competition).season!==old.season,'Missing next season for '+old.competition)
        }
        const scores=new Map(after.fixtures.map(f=>[f.id,f]))
        for(const f of old.fixtures)if(f.score){
          const kept=scores.get(f.id)
          check(kept?.home===f.home&&kept.away===f.away&&JSON.stringify(kept.score)===JSON.stringify(f.score),
            'Season advancement would change '+matchKey(old,f.id))
        }
      }
      check(current(next,e.competition).season!==e.season,'Next season unavailable')
      for(const code of ['UEFA.cl','UEFA.el','UEFA.co'])if(options.uefaPolicy&&settings[code]){
        const incoming=current(next,code)
        check(incoming.fixtures.length>0,'UEFA access requires completed domestic and European results')
      }
      return next
    }
    if (command.type === 'rollover') {
      input.date = seasonBoundary(e)
      check(input.date > date, 'Competition cannot progress with the available data')
      const next = project(input,state,undefined,undefined,report)
      check(current(next, e.competition).season !== e.season &&
        (e.deferred || history(next).some(old => editionKey(old) === editionKey(e))), 'Incomplete edition or missing next field')
      return next
    }
    if(command.type==='simulateUefa'){
      check(e.season===command.season && e.competition.startsWith('UEFA.'),'Stale or invalid UEFA edition')
      const linked=state.editions.filter(x=>x.season===e.season && x.competition.startsWith('UEFA.'))
      check(linked.length===3,'Missing linked UEFA competition')
      if(!linked.some(x=>competitionProgress(x).ready.length))return state
      return project(input,state,undefined,new Set(linked.map(editionKey)),report)
    }
    if(command.type==='simulateQualifying'){
      check(e.season===command.season && e.competition.startsWith('UEFA.'),'Stale or invalid UEFA edition')
      const linked=state.editions.filter(x=>x.season===e.season && x.competition.startsWith('UEFA.'))
      check(linked.length===3,'Missing linked UEFA competition')
      if(!linked.some(x=>competitionProgress(x).ready.some(f=>/^(Q[123]|PO)/.test(f.stage))))return state
      return project(input,state,undefined,new Set(['UEFA/qualifying/'+e.season]),report)
    }
    if(command.type==='simulateRound'||command.type==='simulateCompetition'){
      check(e.season===command.season,'Stale competition season')
      const {ready}=competitionProgress(e)
      if(command.type==='simulateCompetition'){
        if(!ready.length)return state
        const finish=new Set([editionKey(e)])
        if(options.domesticPolicy==='selective-v9'&&e.competition.startsWith('GRE.2'))
          for(const g of state.editions)if(g.season===e.season&&g.competition.startsWith('GRE.3.'))finish.add(editionKey(g))
        return project(input,state,undefined,finish,report)
      }
      const group=ready.filter(f=>sameRound(f,command.group))
      if(!group.length)return state
      input.played=[...played,...group.map(f=>matchKey(e,f.id))]
      const fast=playRegular(state,input,e,group)
      if(fast){setReplayMode('incremental-play',group.length);return fast}
      return project(input,state,undefined,undefined,report)
    }
    const f = e.fixtures.find(g => g.id === command.match)
    check(f?.counts&&!f.historicalUnknown, 'Unknown, unresolved historical or annulled match')
    check(!f.firstLeg || e.fixtures.some(first => first.id === f.firstLeg && first.score), 'Play the first leg first')
    const key = matchKey(e, f.id)
    if(command.type==='regenerate'){
      check(f.score&&f.source!=='historical'&&f.date>=(options.historicalCutoff??start),'Only simulated post-start results can be regenerated')
      input.regenerations={...state.regenerations,[key]:(state.regenerations?.[key]??0)+1}
      if(!command.score){
        input.edits={...edits};delete input.edits[key]
        if(f.date>=date&&!played.includes(key))input.played=[...played,key]
        // A new first-leg margin can invalidate a fixed second-leg decider.
        if(f.leg===1){
          const second=e.fixtures.find(g=>g.firstLeg===f.id)
          const returnKey=second&&matchKey(e,second.id)
          const fixed=returnKey&&edits[returnKey]
          if(returnKey&&fixed)input.edits[returnKey]={hg:fixed.hg,ag:fixed.ag}
        }
      }
    }
    if (command.type === 'edit'||command.type==='regenerate'&&command.score) {
      const score=command.score!
      validateScore(score)
      if(command.type==='edit'&&f.score&&f.source==='edited'&&JSON.stringify(f.score)===JSON.stringify(score)){
        setReplayMode('noop',0)
        return state
      }
      input.edits = { ...edits, [key]: structuredClone(score) }
      // An upstream edit can invalidate a previously supplied extra-time
      // split or shootout. Keep the return score and re-resolve its decider.
      if (f.leg === 1 && f.score && f.score.hg - f.score.ag !== score.hg - score.ag) {
        const second = e.fixtures.find(g => g.firstLeg === f.id)
        if (second) {
          const returnKey = matchKey(e, second.id)
          const fixed = edits[returnKey]
          if (fixed) input.edits[returnKey] = { hg: fixed.hg, ag: fixed.ag }
        }
      }
      if(command.type==='edit'){
        const incremental=editRegularLeague(state,input,e,f,score)
        if(incremental){
          setReplayMode('incremental-edit',1)
          return incremental
        }
      }
    } else if(command.type!=='regenerate'){
      check(command.type==='simulate','Expected a match command')
      if(f.score){setReplayMode('noop',0);return state}
      input.played = [...played, key]
      const fast=playRegular(state,input,e,[f])
      if(fast){setReplayMode('incremental-play',1);return fast}
      return project(input,state,undefined,undefined,report)
    }
  }
  return project(input,state,undefined,undefined,report)
}

function checkPools(state:State,settings:Settings) {
  for(const code of Object.keys(state.settings))
    check((state.settings[code]==='database-only')===(settings[code]==='database-only'),'Pool membership is fixed at creation')
}

function validate(value: unknown, start: Start, settings: Settings): asserts value is State {
  const state = value as State
  check(state?.options && state.version === versionFor(state.options) && state.start === start, 'Invalid club engine snapshot')
  const { packs, seed, date, options, played, edits } = state
  checkPools(state,settings)
  checkSettings(packs, settings) // C1 can toggle detail between engine commands.
  check(Array.isArray(state.invalidated) && state.invalidated.every(id => typeof id === 'string'), 'Invalid correction list')
  check(Array.isArray(played) && new Set(played).size === played.length, 'Invalid played IDs')
  for (const score of Object.values(edits)) validateScore(score)
  if(state.regenerations)check(Object.values(state.regenerations).every(n=>Number.isSafeInteger(n)&&n>0),'Invalid regeneration revision')
  check(options.afcDomesticPolicy===undefined||options.afcDomesticPolicy==='afc-pathways-v1','Invalid AFC domestic policy')
  check(options.naturalPositions===undefined||(options.naturalPositions===true&&options.realRosters!==undefined),'Invalid position policy')
  check(options.compactReports===undefined||options.compactReports===true&&usesMatchDynamics(options.scoringPolicy),'Invalid compact report policy')
  if(options.compactPinned!==undefined)check(options.compactReports===true&&typeof options.compactPinned==='object'&&!Array.isArray(options.compactPinned)&&Object.values(options.compactPinned).every(n=>n===1),'Invalid pruned fixture history')
  if(options.teamLevelResults!==undefined){
    check(usesMatchDynamics(options.scoringPolicy)&&options.realRosters&&options.teamLevelResults&&
      typeof options.teamLevelResults==='object'&&!Array.isArray(options.teamLevelResults)&&
      Object.values(options.teamLevelResults).every(n=>n===1),'Invalid team-level roster history')
  }
  if(options.realRosters!==undefined){
    check(options.realRosters&&typeof options.realRosters==='object'&&!Array.isArray(options.realRosters),'Invalid real roster index')
    for(const roster of Object.values(options.realRosters))check(Array.isArray(roster)&&roster.every(p=>
      p.isReal===true&&validRoles(p)&&p.source!=='generated'&&p.source!=='placeholder'&&typeof p.id==='string'&&p.id.length&&
      typeof p.name==='string'&&p.name.trim()&&['GK','DF','MF','FW'].includes(p.position)&&
      Number.isFinite(p.rating)&&p.rating>0&&p.rating<=100)&&new Set(roster.map(p=>p.id)).size===roster.length,'Invalid real roster')
  }
  if(options.eloPolicy)check(Array.isArray(state.ratingHistory),'Invalid seasonal club Elo history')
  for(const asOf of Object.values(state.ratingAsOf??{})){
    validDate(asOf)
    check(asOf>=calendarOrigin(start,options)&&asOf<=date,'Invalid play window')
  }
  if(state.kickoffWindows!==undefined){
    check(usesMatchDynamics(options.scoringPolicy)&&Array.isArray(state.kickoffWindows),'Invalid kickoff history')
    const logged=new Set<string>()
    let last:string=calendarOrigin(start,options)
    for(const window of state.kickoffWindows){
      validDate(window.date)
      check(window.date>=last&&window.date<=date&&Array.isArray(window.matches)&&window.matches.length,'Invalid kickoff window')
      last=window.date
      for(const key of window.matches){
        check(typeof key==='string'&&!logged.has(key),'Duplicate kickoff record')
        logged.add(key)
      }
    }
    check(logged.size===played.length&&played.every(k=>logged.has(k)),'Invalid explicit kickoff history')
  }
  const replay = project({ packs, seed, start, date, options, played, edits, regenerations:state.regenerations, ratingAsOf:state.ratingAsOf,kickoffWindows:state.kickoffWindows, settings: state.settings },undefined,state.ratingHistory)
  check(JSON.stringify(replay.ratingAsOf)===JSON.stringify(state.ratingAsOf),'Invalid explicit rating windows')
  if(!options.eloPolicy)check(state.ratingHistory===undefined,'Invalid seasonal club Elo history')
  check(!replay.invalidated.length && Array.isArray(state.editions) && replay.editions.length===state.editions.length &&
    replay.editions.every((edition,i)=>JSON.stringify(edition)===JSON.stringify(state.editions[i])),
    'Inconsistent club results or progression')
}

export function completeDomesticSeason(state:State,year:number,backgroundOnly=false):State {
  return apply(state,{type:'completeDomesticSeason',year,backgroundOnly})
}
export {finalStandings,cupWinners,qualifiedClubs,domesticSeason} from './domesticSeason'
export type {Qualification} from './domesticSeason'

export const clubEngine = { version, create, apply, current, history, date: (state: State) => state.date, validate }
