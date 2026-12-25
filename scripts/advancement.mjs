import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const [s,d,w,c]=await Promise.all(['engine/simulator','data/historicalDraws','engine/worldBuilder','engine/schedule'].map(load))
const types=Object.keys(s.COMPETITION_META).filter(t=>t!=='CUSTOM')
const original=Math.random
let count=0,errors=0,starts=0,italyOut=0,matches=0,draws=0
const seeds=Number(process.argv[2]??1)
assert(Number.isSafeInteger(seeds)&&seeds>0)
const allSeeds=process.env.ALL_SEEDS==='1'
const unique=ids=>assert.equal(new Set(ids).size,ids.length,'Duplicate '+ids.filter((x,i)=>ids.indexOf(x)!==i))
try {
for(let year=1904;year<=2100;year++)for(const [idx,type] of types.entries()){
  const f=d.getHistoricalFinalsDraw(type,year),h=d.getHistoricalQualifyingDraw(type,year)
  if(!c.isCompetitionScheduledInYear(type,year,undefined,false,1904)&&!f&&!h)continue
  if(h) draws++
  for(const qual of [false,true]){
    if(qual&&!h&&!s.competitionSupportsQualifiersInYear(type,year))continue
    const mode=(qual?h:f)?'HISTORICAL_DRAW':year<1930&&type==='WORLD_CUP'?'INVITATIONS':'SEEDED_POTS'
    for (let i=0;i<(allSeeds||qual&&h?seeds:1);i++){
      let seed=year*100+idx*2+Number(qual)+i
      Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
      const {nations,settings}=w.createCustomYearState(year)
      if(process.env.MATCH_MODEL)settings.matchModel=process.env.MATCH_MODEL
      count++
      try{
        const res=s.runFullTournamentInstant(year,type,nations,settings,undefined,qual,[],mode)
        assert(res,'null result')
        const t=res.tournament,m=s.getAllTournamentMatches(t)
        if(process.env.MATCH_MODEL)assert(m.every(match=>!match.strengthBreakdown||match.matchModel===process.env.MATCH_MODEL))
        assert(m.every(v=>(!v.homeId||nations[v.homeId])&&(!v.awayId||nations[v.awayId])),'unknown team')
        assert(t.championId&&t.status==='FINISHED','unfinished')
        const records=m.filter(v=>v.played&&v.homeId&&v.awayId&&v.homeScore!=null&&v.awayScore!=null)
        const {teamStats,topScorers}=s.computeTournamentLeaderboards(t,true)
        const total=key=>teamStats.reduce((n,r)=>n+r[key],0)
        assert.equal(total('played'),records.length*2)
        assert.equal(total('onField'),records.filter(v=>!v.awardedScore).length*2)
        assert.equal(total('gf'),records.reduce((n,v)=>n+v.homeScore+v.awayScore,0))
        assert.equal(total('gf'),total('ga'))
        assert.equal(topScorers.reduce((n,r)=>n+r.goals,0),records.reduce((n,v)=>n+(v.awardedScore?0:v.goals?.filter(g=>!g.teamOnly&&!g.isOwnGoal).length??0),0))
        for(const row of teamStats){
          assert(row.shotSamples<=row.onField && row.possessionSamples<=row.onField && row.xgSamples<=row.onField)
          assert.equal(row.avgPossession==null,row.possessionSamples===0)
        }
        matches+=m.length
        unique(m.map(v=>v.id))
        assert(m.every(v=>(v.played||v.cancelled)&&v.homeId!==v.awayId),'unplayed or self match')
        const final=new Set(s.getAllTournamentMatches(t,false).flatMap(v=>[v.homeId,v.awayId]).filter(Boolean))
        if(t.hasQualifications){
          const ids=t.qualificationRoutes.filter(r=>!r.vacated).map(r=>r.nationId)
          unique(ids)
          assert.equal(ids.length,t.teamCount)
          assert.deepEqual(new Set(ids),final,'finals membership differs')
          if(type==='WORLD_CUP'&&year===1934&&!final.has('italy'))italyOut++
          if(type==='WORLD_CUP'&&year===2022)assert(final.has('qatar'))
          if(type==='AFCON'&&h)assert(final.has(t.hostId),'missing host '+t.hostId)
          if(type==='EUROS'&&year===2024)assert(final.has('germany'))
        }
        if(h&&qual&&!i){
          const init=s.createTournament(year,type,nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO',mode)
          unique(init.qualificationZones.flatMap(z=>[...z.groups.flatMap(g=>g.nationIds),...z.byeTeamIds??[]]))
          for(const z of init.qualificationZones)for(const target of s.stageOptions(z,year)){
            const to=s.startRecordedStage(z,nations,year,target,type)
            unique(to.groups.flatMap(g=>g.nationIds))
            assert.equal(to.currentRound,target)
            const started={...init,qualificationZones:init.qualificationZones.map(zone=>z===zone?to:zone)}
            const run=s.runFixtures(started,nations,settings,{mode:'instant'}).updatedTournament
            assert(run.championId)
            unique(run.qualificationRoutes.map(r=>r.nationId))
            starts++
          }
        }
      }catch(e){errors++;console.log(type,year,qual,i,e.message.slice(0,165),e.stack.split('\n')[1])}
    }
  }
}
console.log({count,types:types.length,draws,starts,matches,seeds,italyOut,errors})
assert.equal(errors,0)
assert.equal(draws,d.getAllCuratedQualifyingDraws().length)
assert(count>=1318 && types.length>=19,'edition coverage dropped')
assert.equal(starts,16)
// Force an upset as its probability can be too low to occur in a 20-seed sample.
const state=w.createCustomYearState(1934)
const italy=s.createTournament(1934,'WORLD_CUP',state.nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')
const fixture=italy.qualificationZones.flatMap(z=>z.groups).flatMap(g=>g.matches).find(m=>m.homeId==='italy')
Object.assign(fixture,{played:true,homeScore:0,awayScore:1,winnerId:'greece'})
const forced=s.runFixtures(italy,state.nations,state.settings,{mode:'instant'}).updatedTournament
assert(!forced.participantIds.includes('italy') && forced.participantIds.includes('greece'))
console.log('1934 Italy eliminated by Greece in a forced upset')
}finally{Math.random=original;await server.close()}
