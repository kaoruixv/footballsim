import type {Match,TimelineState,Tournament} from '../types'
import {FIRST_GENERATED_YEAR,fixtureYear,syntheticId} from '../engine/management'
import {getAllTournamentMatches} from '../engine/simulator'

function containsCover(m:Match){
  return Object.values(m.stats?.lineups??{}).some(side=>side.some(a=>a.generated||syntheticId(a.playerId)))||
    m.goals?.some(g=>g.isReal===false||syntheticId(g.scorerId)||syntheticId(g.assistId))||
    m.cards?.some(c=>syntheticId(c.playerId))||
    [m.penalties,m.shootout].some(list=>list?.some(k=>k.isReal===false||syntheticId(k.takerId)||syntheticId(k.keeperId)))
}

// Keep the score, result and match clock. Never reassign a fictional player's
// actions to a real person who did not play in that simulation.
function restoreEdition(input:Tournament){
  const affected=(m:Match)=>fixtureYear(m,input.year)<FIRST_GENERATED_YEAR&&containsCover(m)
  const awards=[input.goldenBoot,input.goldenBall,...input.sharedGoldenBoot??[]]
  const fictionalAward=input.year<FIRST_GENERATED_YEAR&&awards.some(p=>p?.isReal===false)
  if(!fictionalAward&&!getAllTournamentMatches(input).some(affected))return input
  const edition=structuredClone(input)
  for(const m of getAllTournamentMatches(edition)){
    if(!affected(m))continue
    const cover=new Set(Object.values(m.stats?.lineups??{}).flat().filter(a=>a.generated).map(a=>a.playerId).filter(Boolean))
    m.goals=m.goals?.map(g=>{
      if(g.isReal===false||syntheticId(g.scorerId)||g.scorerId&&cover.has(g.scorerId))
        return {teamOnly:true,teamId:g.teamId,minute:g.minute,scorerName:''}
      if(syntheticId(g.assistId)||g.assistId&&cover.has(g.assistId))
        return {...g,assistName:undefined,assistId:undefined}
      return g
    })
    m.sheets=undefined
    m.cards=m.cards?.filter(c=>!syntheticId(c.playerId)&&!cover.has(c.playerId))
    m.penalties=undefined
    m.shootout=undefined
    m.shootoutPools=undefined
    if(m.stats){
      m.stats.teamOnly=true
      m.stats.lineups=undefined
      m.stats.savedShots=undefined
      m.stats.incidents=undefined
      m.stats.manOfTheMatch=undefined
    }
  }
  for(const g of [...edition.groups,...edition.firstStageGroups??[],...edition.qualificationZones?.flatMap(z=>
      [...z.groups,...z.completedRounds?.flatMap(r=>r.groups)??[]])??[]]){
    const shoot=g.rankingShootout
    if(shoot&&g.matches.some(m=>m.id===shoot.matchId&&m.stats?.teamOnly)){
      shoot.kicks=undefined
      shoot.pools=undefined
    }
  }
  if(fictionalAward){
    if(edition.goldenBoot?.isReal===false)edition.goldenBoot=undefined
    if(edition.goldenBall?.isReal===false)edition.goldenBall=undefined
    edition.sharedGoldenBoot=edition.sharedGoldenBoot?.filter(p=>p.isReal!==false)
    edition.highlights=edition.highlights?.filter(s=>!awards
      .some(p=>p?.isReal===false&&s.includes(p.playerName)))
  }
  return edition
}

export function restoreRealPlayers(state:TimelineState){
  state.tournaments=state.tournaments.map(restoreEdition)
  state.abandonedTournaments=state.abandonedTournaments?.map(restoreEdition)
  state.ongoingTournaments=state.ongoingTournaments?.map(restoreEdition)
  if(state.activeTournament)state.activeTournament=restoreEdition(state.activeTournament)
  const management=state.settings.management
  if(!management||state.currentYear>=FIRST_GENERATED_YEAR)return
  const teams=structuredClone(management.teams)
  for(const plan of Object.values(teams)){
    if(plan.starters?.some(syntheticId))delete plan.starters
    if(plan.bench)plan.bench=plan.bench.filter(id=>!syntheticId(id))
    if(plan.omitted)plan.omitted=plan.omitted.filter(id=>!syntheticId(id))
    if(syntheticId(plan.captain))delete plan.captain
    if(syntheticId(plan.penaltyTaker))delete plan.penaltyTaker
    if(plan.substitution&&(syntheticId(plan.substitution.out)||syntheticId(plan.substitution.in)))delete plan.substitution
  }
  state.settings.management={...management,teams}
}
