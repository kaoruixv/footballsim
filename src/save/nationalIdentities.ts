import {seniorName} from '../data/players'
import {supplementalName} from '../data/selections'
import type {Match,TimelineState,Tournament} from '../types'
import {getAllTournamentMatches} from '../engine/simulator'
import {fixtureYear,FIRST_GENERATED_YEAR,type TeamPlan} from '../engine/management'
import {datedRoster,canonicalPlayerId,fixtureAssociation} from '../engine/nationalRoster'
import {getOlympicEligibilityRule} from '../engine/rules'
import type {ActivePlayer} from '../types'

// Never trust a save's flags, even on a previously upgraded timeline. Work on
// detached copies so archive keys, backups and older branch points stay intact.
export function reviewNationalHistory(state:TimelineState):TimelineState {
  if(state.nationalPolicy!=null&&state.nationalPolicy!==1&&state.nationalPolicy!==2)throw Error('Unsupported national selection policy')
  const cache=new Map<string,Map<string,ActivePlayer>>()
  function pool(id:string,y:number,type?:Tournament['type'],opponent?:string){
    const nation=state.nations[id]
    const team=nation&&opponent?fixtureAssociation(nation,state.nations[opponent]):nation
    const key=JSON.stringify([id,y,type,team?.constituentIds])
    let map=cache.get(key)
    if(!map){
      map=new Map(team?datedRoster(team,y,type).map(p=>[p.id,p]):[])
      if(cache.size>=1024)cache.clear()
      cache.set(key,map)
    }
    return map
  }
  const dirty=new Set<string>()
  const awardLines=new Map<string,Set<string>>()
  const awardText=(line:string)=>/^\s*Golden (Boot|Ball)\b/i.test(line)
  const person=(a:{playerName:string;nationId:string})=>
    a.playerName+' ('+(state.nations[a.nationId]?.name??a.nationId)+')'
  const removedLoads=new Set<string>()
  const notice='Legacy player details unavailable. Team results retained.'
  // Read packed archives in place. Restart on a detached copy before any repair.
  function review(original:Tournament,t:Tournament=original):Tournament{
    const repair=()=>review(original,structuredClone(original))
    let changed=false
    const participants=new Set<string>(),scorers=new Set<string>()
    const futurePlayers=new Set<string>(),futureScorers=new Set<string>()
    const matches=getAllTournamentMatches(t)
    const groups=[...t.groups,...t.firstStageGroups??[],...t.qualificationZones?.flatMap(z=>[
      ...z.groups,...z.completedRounds?.flatMap(r=>r.groups)??[]])??[]]
    for(const g of groups)if(g.cancelledPlayoffFixture)matches.push(g.cancelledPlayoffFixture)
    const tracked=new Set(matches.map(m=>m.id))
    for(const g of groups){
      const shot=g.rankingShootout
      if(shot&&!tracked.has(shot.matchId)&&(shot.kicks||shot.pools)){
        if(t===original)return repair()
        delete shot.kicks;delete shot.pools;changed=true
      }
    }
    // Queued reports need the same player identity review on import, but
    // cannot provide evidence for an award or a discipline record.
    const liveCount=matches.length
    for(let i=0;i<liveCount;i++){
      const report=matches[i].predetermined
      if(report){
        matches.push(report)
        if(report.replay)matches.push(report.replay)
      }
    }
    const protectedYears=new Set<number>()
    for(const [index,m] of matches.entries()){
      const queued=index>=liveCount
      const year=fixtureYear(m,t.year)
      if(year>=FIRST_GENERATED_YEAR){
        if(queued)continue
        // An edition may include protected qualifiers and future finals.
        for(const [id,list] of Object.entries(m.stats?.lineups??{}))
          for(const a of list)futurePlayers.add(id+'::'+a.name)
        for(const g of m.goals??[])if(!g.teamOnly&&!g.isOwnGoal)futureScorers.add(g.teamId+'::'+g.scorerName)
        continue
      }
      if(!queued)protectedYears.add(year)
      const sides=[m.homeId!,m.awayId!]
      const other=(id:string)=>id===m.homeId?m.awayId!:m.homeId!
      const lineups=m.stats?.lineups
      const teamOnly=m.stats?.teamOnly||m.legacyDetailsUnavailable
      const eligible=(team:string,id?:string,name?:string)=>!!id&&sides.includes(team)&&
        pool(team,year,t.type,other(team)).has(id)&&(name===undefined||pool(team,year,t.type,other(team)).get(id)?.name===name)
      const appeared=(team:string,id?:string,name?:string)=>!teamOnly&&!!id&&
        lineups?.[team]?.some(a=>a.playerId===id&&(name===undefined||a.name===name))
      const known=(team:string,id?:string,name?:string)=>!!name&&appeared(team,id,name)
      const seen=new Set<string>()
      const invalidLineup=(team:string)=>{
        const list=lineups?.[team]
        if(!list||list.filter(a=>a.on===0).length!==11)return true
        let overAge=0
        for(const a of list){
          if(!a.playerId||!a.name||a.generated||!eligible(team,a.playerId,a.name))return true
          const identity=canonicalPlayerId(a.playerId)
          if(seen.has(identity))return true
          seen.add(identity)
          if(pool(team,year,t.type,other(team)).get(a.playerId)?.overAge)overAge++
        }
        return t.type==='OLYMPICS'&&overAge>getOlympicEligibilityRule(year).maxSeniorStars
      }
      const listed=(team:string,name?:string)=>!name||m.stats?.lineups?.[team]?.some(a=>a.name===name)
      const kicks=(list:Match['shootout'])=>list?.every(k=>k.isReal!==false&&known(k.teamId,k.takerId,k.taker)&&known(other(k.teamId),k.keeperId,k.keeper))??true
      const orders=(list:Match['shootoutPools'])=>list?.every(o=>[o.keeperId,...o.order,...o.excluded].every(id=>appeared(o.teamId,id)))??true
      const star=m.stats?.manOfTheMatch
      const bad=!!lineups&&(teamOnly||Object.keys(lineups).length!==2||sides.some(invalidLineup))||
        m.goals?.some(g=>g.teamOnly?!!(g.scorerId||g.scorerName||g.assistId||g.assistName):(g.isReal===false||!known(g.responsibleTeamId??g.teamId,g.scorerId,g.scorerName)||
          !!(g.assistName||g.assistId)&&!known(g.teamId,g.assistId,g.assistName)))||
        m.cards?.some(c=>!known(c.teamId,c.playerId,c.playerName)||!listed(c.teamId,c.emergencyKeeper))||
        m.stats?.incidents?.some(e=>!known(e.teamId,e.playerId,e.player)||!listed(e.teamId,e.emergencyKeeper)||
          !!(e.replacement||e.replacementId)&&!known(e.teamId,e.replacementId,e.replacement))||
        m.stats?.savedShots?.some(e=>!known(e.teamId,e.playerId,e.player)||
          !!(e.keeper||e.keeperId)&&!known(other(e.teamId),e.keeperId,e.keeper))||
        star&&!known(star.teamId,star.playerId,star.name)||!kicks(m.shootout)||!kicks(m.penalties)||!orders(m.shootoutPools)||
        Object.entries(m.sheets??{}).some(([id,s])=>!appeared(id,s.captain)||
          'penaltyTaker' in s&&typeof s.penaltyTaker==='string'&&!eligible(id,s.penaltyTaker))
      for(const group of groups){
        const shot=group.rankingShootout
        if(shot?.matchId===m.id&&(shot.kicks||shot.pools)&&(bad||!kicks(shot.kicks)||!orders(shot.pools))){
          if(t===original)return repair()
          delete shot.kicks;delete shot.pools;changed=true
        }
      }
      if(bad){
        if(t===original)return repair()
        if(m.workloadKey)removedLoads.add(m.workloadKey)
        m.legacyDetailsUnavailable=true
        delete m.sheets;delete m.formations;delete m.shootoutPools
        m.cards=[];m.penalties=[];m.shootout=[]
        m.goals=m.goals?.map(({teamId,minute})=>({teamId,minute,scorerName:'',teamOnly:true}))
        if(m.stats){
          m.stats.teamOnly=true
          delete m.stats.lineups;delete m.stats.manOfTheMatch;delete m.stats.incidents;delete m.stats.savedShots
        }
        changed=true
      }else if(!queued){
        for(const [id,list] of Object.entries(m.stats?.lineups??{}))
          for(const a of list)participants.add(id+'::'+a.name)
        for(const g of m.goals??[])if(!g.teamOnly&&!g.isOwnGoal)scorers.add(g.teamId+'::'+g.scorerName)
      }
    }
    if(t.year<FIRST_GENERATED_YEAR||protectedYears.size||changed){
      for(const award of [t.goldenBoot,...t.sharedGoldenBoot??[]])if(award&&!futureScorers.has(award.nationId+'::'+award.playerName)&&(award.isReal===false||!scorers.has(award.nationId+'::'+award.playerName))){
        if(t===original)return repair()
        delete t.goldenBoot;delete t.sharedGoldenBoot;changed=true
      }
      if(t.goldenBall&&!futurePlayers.has(t.goldenBall.nationId+'::'+t.goldenBall.playerName)&&(!t.goldenBall.isReal||!participants.has(t.goldenBall.nationId+'::'+t.goldenBall.playerName))){
        if(t===original)return repair()
        delete t.goldenBall;changed=true
      }
      for(const ledger of [t.yellowCardCounts,t.suspendedPlayerKeys,t.initialDiscipline?.yellowCardCounts,t.initialDiscipline?.suspendedPlayerKeys]){
        if(!ledger)continue
        for(const key of Object.keys(ledger)){
          if(participants.has(key)||futurePlayers.has(key))continue
          const [id,name]=key.split('::')
          if(key!==id+'::'+name||![...protectedYears,t.year].some(y=>
            Array.from(pool(id,y,t.type).values()).some(p=>p.name===name))){
            if(t===original)return repair()
            delete ledger[key];changed=true
          }
        }
      }
      // A text-only award can outlive the structured record on old exports.
      // Validate both copies, even when no other field needed correction.
      const lines=new Set<string>()
      if(t.goldenBall)lines.add('Golden Ball: '+person(t.goldenBall))
      if(t.goldenBoot){
        const names=[t.goldenBoot,...t.sharedGoldenBoot??[]].map(person).join(', ')
        lines.add('Golden Boot: '+names+' — '+t.goldenBoot.goals+' goal'+(t.goldenBoot.goals>1?'s':''))
      }
      awardLines.set(t.id,lines)
      if(t.highlights?.some(line=>awardText(line)&&!lines.has(line)))changed=true
    }
    if(!changed)return original
    if(t===original)return repair()
    dirty.add(t.id)
    t.highlights=[...(t.highlights??[]).filter(s=>!awardText(s)&&s!==notice),notice]
    return t
  }
  const next:TimelineState={...state,nationalPolicy:2,tournaments:state.tournaments.map(t=>review(t)),
    activeTournament:state.activeTournament?review(state.activeTournament):null,
  }
  // IndexedDB preserves undefined own keys. Revalidate only collections
  // present in the source without adding absent optional archive fields.
  if(state.ongoingTournaments)next.ongoingTournaments=state.ongoingTournaments.map(t=>review(t))
  if(state.abandonedTournaments)next.abandonedTournaments=state.abandonedTournaments.map(t=>review(t))
  next.chronicle=state.chronicle.map(c=>{
    const validated=c.tournamentId?awardLines.get(c.tournamentId):undefined
    const unsupported=(validated||c.year<FIRST_GENERATED_YEAR)&&
      c.highlights?.some(line=>awardText(line)&&!validated?.has(line))
    if(!unsupported&&(!c.tournamentId||!dirty.has(c.tournamentId)))return c
    return {...c,highlights:[...(c.highlights??[]).filter(line=>!awardText(line)&&line!==notice),notice]}
  })
  // The retired annual accumulator is never read. Keep only offsets tied
  // to a catalogue identity, including in the baseline used for regeneration.
  delete next.yearlyPlayerPerf
  const offsets=(entries:Record<string,number>)=>Object.fromEntries(Object.entries(entries)
    .filter(([id,value])=>Number.isFinite(value)&&(seniorName(id)||supplementalName(id))))
  if(state.playerRatingOffsets)next.playerRatingOffsets=offsets(state.playerRatingOffsets)
  if(state.ratingBaseline)next.ratingBaseline={...state.ratingBaseline,offsets:offsets(state.ratingBaseline.offsets)}
  const management=state.settings.management
  if(management){
    const teams:Record<string,TeamPlan>={}
    for(const [id,plan] of Object.entries(management.teams)){
      const t=next.activeTournament
      const fixture=t&&getAllTournamentMatches(t).find(m=>!m.played&&(m.homeId===id||m.awayId===id))
      const year=fixtureYear(fixture??{},state.currentYear)
      const allowed=pool(id,year,t?.type)
      // Old generated slots can recur under the same eight-year epoch in 2031.
      const valid=(key:string)=>allowed.has(key)&&(!!state.nationalPolicy||allowed.get(key)?.isReal)
      const sub=plan.substitution
      teams[id]={...plan,starters:plan.starters?.map(key=>valid(key)?key:''),bench:plan.bench?.filter(valid),
        omitted:plan.omitted?.filter(valid),captain:plan.captain&&valid(plan.captain)?plan.captain:undefined,
        penaltyTaker:plan.penaltyTaker&&valid(plan.penaltyTaker)?plan.penaltyTaker:undefined,
        substitution:sub&&valid(sub.in)&&valid(sub.out)?sub:undefined}
    }
    next.settings={...state.settings,management:{...management,teams}}
  }
  next.nations={...state.nations}
  for(const n of Object.values(state.nations))if(n.workloads?.length){
    next.nations[n.id]={...n,workloads:n.workloads.filter(w=>!removedLoads.has(w.key)).map(w=>{
      const year=new Date(w.day*86400000).getUTCFullYear()
      if(year>=FIRST_GENERATED_YEAR&&!!state.nationalPolicy)return w
      return {...w,players:w.players.filter(([id])=>[undefined,'WORLD_CUP','OLYMPICS'].some(type=>pool(n.id,year,type as Tournament['type']).get(id)?.isReal))}
    })}
  }
  return next
}
