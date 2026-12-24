import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const original=Math.random
try{
  const [s,w,ts,m,guide,venues,geo,stadiums,hosts,draws]=await Promise.all([
    'engine/simulator','engine/worldBuilder','engine/timelineStats','engine/metrics','data/metricsGuide',
    'engine/matchVenue','data/geography','data/stadiums','data/historicalHosts','data/historical/continentalDraws'
  ].map(load))
  let seed=719
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const game={homeId:'chad',awayId:'seychelles',played:true,homeScore:1,awayScore:1,stage:'GROUP',id:'test'}
  const goal={teamId:'chad',scorerName:'A',scorerId:'one',isPenalty:true,isReal:true}
  const lines={chad:[{name:'A',on:0}],seychelles:[{name:'B',on:33}]}
  const field={...game,goals:[goal,{teamId:'seychelles',scorerName:'B'}],stats:{homePossession:62,awayPossession:38,homeShots:4,homeXg:0,lineups:lines}}
  const award={...game,homeScore:3,awayScore:0,awardedScore:[3,0],goals:[goal],stats:{homePossession:0,homeShots:0}}
  const cup=matches=>({id:'cup',groups:[{matches}],knockoutMatches:[],year:2022,type:'WORLD_CUP'})
  const all=[award,field,{...game,homeScore:0,awayScore:0},{...game,played:false}]
  const boards=s.computeTournamentLeaderboards(cup(all))
  const a=boards.teamStats.find(t=>t.nationId==='chad')
  assert.deepEqual([a.played,a.onField,a.gf,a.ga,a.avgPossession,a.totalShots,a.totalXg,a.xgSamples],[3,2,4,1,62,4,0,1])
  assert.equal(boards.teamStats.find(t=>t.nationId==='seychelles').totalShots,null)
  assert.deepEqual(ts.matchTotals(all),{official:3,goals:5,played:2,fieldGoals:2,awards:1,perGame:'1.00'})
  assert.equal(ts.matchTotals([award]).perGame,'—')
  assert.equal(boards.topScorers.find(p=>p.playerName==='A').isReal,true)
  const legacy=s.computeTournamentLeaderboards(cup([{...field,goals:[goal,{teamId:'chad',scorerName:'A'}]}]))
  assert.equal(legacy.topScorers[0].goals,2)
  assert.equal(legacy.topScorers[0].isReal,undefined)
  assert.equal(s.goldenBootLeaders(cup([field]))[0].playerName,'B')
  assert.equal(s.goldenBootLeaders({...cup([field]),type:'EUROS',year:2024}).length,2)
  assert.equal(s.goldenBootLeaders(cup(all)).length,2)
  assert.equal(s.goldenBootLeaders({...cup([field]),year:1986}).length,2)
  const active=cup(all)
  const editions=ts.careerEditions({tournaments:[cup([])],activeTournament:active,ongoingTournaments:[{...cup([game]),id:'parked'}],abandonedTournaments:[cup([game])]})
  assert.deepEqual(editions.map(t=>t.id).sort(),['cup','parked'])
  assert.equal(s.computeNationAllTimeRecord('chad',editions,null).played,4)
  assert.equal(s.computeHeadToHead('chad','seychelles',editions,null).draws,3)
  assert.equal(m.possession(200,.5),60)
  assert.equal(m.estimatedXg(2,1.5,.5),2.11)
  assert.equal(m.scoringShare(200,25,1),1/(1+10**(-185/450)))
  const examples=guide.METRICS_GUIDE.flatMap(g=>g.details).join(' ')
  assert(examples.includes((100*m.scoringShare(200,25,1)).toFixed(1)+'%'))
  assert(examples.includes('60% and xG is 2.11'))
  console.log('Awards, missing statistics, career scope, scoring ties and guide examples passed')
  const {nations,settings}=w.createCustomYearState(2026)
  const hostIds=new Set()
  for(let year=1904;year<=2034;year++)for(const type of ['WORLD_CUP','EUROS','AFCON','ASIAN_CUP','GOLD_CUP','OFC_CUP','COPA_AMERICA','OLYMPICS'])
    for(const id of hosts.getHistoricalHostIds(type,year,nations)) hostIds.add(id)
  const grounds=stadiums.getActiveStadiumsForNation
  for(const year of [2026,2027]){
    const active=Object.values(w.createCustomYearState(year).nations).filter(n=>n.active)
    const counts=active.map(n=>{
      const named=grounds(n,year,nations).filter(v=>!v.id.startsWith('nat_ground_')&&!v.id.startsWith('city_'))
      assert.equal(new Set(named.map(v=>v.id)).size,named.length,n.id)
      assert(named.length>=(['england','germany'].includes(n.id)?10:hostIds.has(n.id)?6:1),n.id)
      for(const v of named)assert(v.name&&v.city&&Math.abs(v.lat)<=90&&Math.abs(v.lng)<=180,n.id)
      return named.length
    })
    console.log(year,counts.length,'associations',counts.reduce((a,b)=>a+b),'venue entries',counts.filter(n=>n>=6).length,'with 6+')
  }
  const fixture={...game,played:false,stage:'QUAL'}
  const site=venues.matchVenue(fixture,nations,[],2026,48).stadium
  assert.equal(site.city,"N'Djamena")
  const distance=geo.computeDistanceKm(site,geo.getNationGeography(nations.seychelles))
  assert(distance>4600&&distance<5000)
  assert.equal(venues.matchVenue({...fixture,played:true,venueId:'nat_ground_chad'},nations,[],2026,48).stadium.id,'nat_ground_chad')
  console.log(site.name,Math.round(distance),'km from Seychelles. Legacy fallback preserved.')
  let penalties=0,real=0
  for(let i=0;i<1000;i++){
    const {updatedMatch:x}=s.simulateMatch({id:'test',stage:'GROUP',homeId:'england',awayId:'france'},nations,['england'],2026,settings,false)
    for(const k of x.penalties.filter(k=>k.outcome==='scored')){
      const g=x.goals.find(g=>g.teamId===k.teamId&&g.isPenalty&&g.minute===k.minute)
      assert(k.takerId && g.scorerId===k.takerId && g.scorerName===k.taker && g.isReal===k.isReal)
      penalties++
      if(g.isReal) real++
    }
  }
  assert(real>0)
  console.log({penalties,real})
  const state=w.createCustomYearState(2027)
  const make=()=>s.createTournament(2027,'AFCON',state.nations,'AUTO',['morocco','tunisia'],true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')
  const af=make(), z=af.qualificationZones[0]
  assert.deepEqual(af.hostIds,['kenya','tanzania','uganda'])
  assert.equal(z.groups.length,6)
  assert.equal(z.byeTeamIds.length,42)
  const groups=s.startRecordedStage({...z,historicalDraws:{2:true}},state.nations,2027,2,'AFCON')
  assert.deepEqual(groups.groups.map(g=>g.nationIds),draws.afcon2027Groups)
  assert.equal(groups.groups.flatMap(g=>g.matches).length,144)
  assert.equal(groups.groups.flatMap(g=>g.matches).filter(m=>m.matchYear===2027).length,48)
  for(const g of z.groups) for(const match of g.matches){
    const id=g.nationIds.includes('chad')?'chad':g.nationIds.find(id=>draws.afcon2027Winners.includes(id))
    Object.assign(match,{played:true,homeScore:match.homeId===id?1:0,awayScore:match.awayId===id?1:0,winnerId:id})
  }
  const changed=s.advanceQualificationZoneRound({...z,historicalDraws:{2:true}},state.nations,2027,'AFCON')
  assert.deepEqual(changed.groups[8].nationIds,['algeria','zambia','togo','chad'])
  const seeded=s.advanceQualificationZoneRound({...z,historicalDraws:{2:false}},state.nations,2027,'AFCON')
  assert.notDeepEqual(seeded.groups.map(g=>g.nationIds),draws.afcon2027Groups)
  const end=s.runFixtures(make(),state.nations,state.settings,{mode:'instant'}).updatedTournament
  const q=end.qualificationZones[0]
  for(const group of q.groups){
    const actual=group.nationIds.filter(id=>end.participantIds.includes(id))
    assert.equal(actual.length,2)
    for(const host of group.nationIds.filter(id=>end.hostIds.includes(id)))assert(actual.includes(host))
  }
  console.log('AFCON 2027 starts, upsets, seeded alternative, hosts and quotas passed')
  for(const [type,year] of [['EUROS',2024],['WORLD_CUP',1982]]){
    const st=w.createCustomYearState(year)
    const t=s.runFullTournamentInstant(year,type,st.nations,st.settings,undefined,false,[],'HISTORICAL_DRAW').tournament
    const advanced=t.groups.flatMap(g=>g.nationIds).filter(id=>ts.finalsOutcome(t,false,false,id)?.kind==='DIRECT')
    assert.equal(advanced.length,year===1982?4:16)
    if(year===1982)assert.equal(t.firstStageGroups.flatMap(g=>g.nationIds).filter(id=>ts.finalsOutcome(t,true,false,id).kind==='DIRECT').length,12)
  }
  console.log('EURO best thirds and World Cup second-stage destinations passed')
}finally{Math.random=original;await server.close()}
