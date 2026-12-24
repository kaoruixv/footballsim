import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const original=Math.random
try{
  const [s,w,r,v,c,p]=await Promise.all(['engine/simulator','engine/worldBuilder','engine/standings','save/validate','engine/calendarAdvance','data/scenarios'].map(load))
  let seed=37
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const state=w.createCustomYearState(2026)
  const {nations,settings}=state
  const ids=['spain','france','brazil','italy']
  const group={name:'A',nationIds:ids,matches:[[0,1,1,0],[0,2,1,0],[0,3,0,3],[1,2,6,0],[1,3,1,0],[2,3,1,0]]
    .map(([i,j,h,a],k)=>({id:String(k),stage:'GROUP',matchday:1+k%3,homeId:ids[i],awayId:ids[j],played:true,homeScore:h,awayScore:a}))}
  const rank=(g,year=2024,type='EUROS')=>s.computeGroupStandings(g,nations,year,type).map(r=>r.nationId)
  assert.equal(rank(group)[0],'spain')
  assert.equal(rank(group,2026,'WORLD_CUP')[0],'spain')
  assert.equal(rank(group,2022,'WORLD_CUP')[0],'france')
  const draws={...group,matches:group.matches.map(m=>({...m,homeScore:0,awayScore:0}))}
  const order=rank(draws)
  const old=nations.italy.elo
  nations.italy.elo=2500
  assert.deepEqual(rank({...draws,nationIds:ids.slice().reverse()}),order)
  nations.italy.elo=old
  assert(r.compareRatios({gf:201,ga:200},{gf:301,ga:300})<0)
  assert(r.compareRatios({gf:1,ga:0},{gf:2500,ga:1})<0)
  const circular={...group,rankingMode:'H2H_FIRST',matches:[[0,1,2,0],[1,2,3,0],[2,0,2,1],[0,3,1,0],[1,3,1,0],[2,3,1,0]].map(([i,j,h,a],k)=>({...group.matches[k],homeId:ids[i],awayId:ids[j],homeScore:h,awayScore:a}))}
  assert.deepEqual(rank(circular),['spain','france','brazil','italy'])
  assert.deepEqual(rank({...circular,nationIds:ids.slice().reverse(),matches:circular.matches.slice().reverse()}),rank(circular))
  const card=structuredClone(draws)
  card.matches[0].cards=[{teamId:'spain',playerName:'P',minute:20,type:'YELLOW'}]
  assert.equal(rank(card).at(-1),'spain')
  const shoot={...draws,matches:draws.matches.map((m,i)=>({...m,homeScore:[0,1,1,1,1,1][i],matchday:[3,1,2,2,1,3][i]}))}
  const [after]=s.resolveFinalsGroupPlayoffs([shoot],{type:'EUROS',year:2024},nations,settings)
  assert.equal(rank(after)[0],after.rankingShootout.winnerId)
  assert.equal(after.matches.length,6)
  const match=shoot.matches.find(m=>m.id===after.rankingShootout.matchId)
  const lineup=await load('engine/squads')
  const plans=[match.homeId,match.awayId].map((id,i)=>lineup.planLineup(nations[id],2024,'EUROS',i))
  match.stats={lineups:{[match.homeId]:plans[0].appearances,[match.awayId]:plans[1].appearances}}
  const [uneven]=s.resolveFinalsGroupPlayoffs([shoot],{type:'EUROS',year:2024},nations,settings)
  const pools=uneven.rankingShootout.pools
  assert.equal(pools[0].order.length,pools[1].order.length)
  assert(pools[1].order.length<=10)
  for(const [i,pool] of pools.entries())assert(pool.order.every(id=>lineup.onPitch(plans[i],90).some(p=>p.id===id)))
  // A replacement may share a display name with a player in the fresh
  // national pool. Every finisher must retain the recorded fixture ID.
  const changed=structuredClone(shoot)
  const finishers=changed.matches.find(m=>m.id===match.id).stats.lineups[match.homeId].filter(a=>a.off==null)
  const keeper=finishers.find(a=>a.keeperFrom!=null)
  keeper.playerId='recorded-keeper'
  const [replayed]=s.resolveFinalsGroupPlayoffs([changed],{type:'EUROS',year:2024},nations,settings)
  const pool=replayed.rankingShootout.pools[0]
  assert.equal(pool.keeperId,keeper.playerId)
  assert.deepEqual([...pool.order,...pool.excluded].sort(),finishers.map(a=>a.playerId).sort())
  for(const preset of p.SCENARIO_PRESETS.slice(-4)){
    const timeline=s.createInitialState(preset)
    for(const [id,elo] of Object.entries(preset.eloOverrides))assert.equal(timeline.nations[id]?.elo,elo,id)
    const next=c.processEventsUpToYear(timeline,preset.events[0].year)
    assert(next.events.find(e=>e.id===preset.events[0].id)?.triggered)
    v.validateTimeline(JSON.parse(JSON.stringify(timeline)))
  }
  for(const y of [1904,1910,1928,1950,1984]){
    const world=w.createCustomYearState(y)
    assert(c.calendar(world,y).includes('BRITISH_HOME'))
    const t=s.runFullTournamentInstant(y,'BRITISH_HOME',world.nations,world.settings).tournament
    assert.equal(t.groups[0].matches.length,6)
    assert(t.participantIds.includes(y<1922?'ireland_united':'n_ireland'))
  }
  const create=(year,type='WORLD_CUP',disable=false)=>s.createTournament(year,type,w.createCustomYearState(year).nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW',[],[],'ERA_DEFAULT',disable)
  const zone=create(1990).qualificationZones[0]
  const all=zone.groups.flatMap(g=>g.nationIds)
  assert(all.includes('west_germany')&&all.includes('east_germany'))
  for(const g of zone.groups) for(const m of g.matches) {
    const home=g.nationIds.indexOf(m.homeId)<g.nationIds.indexOf(m.awayId)
    const goals=g.nationIds.includes('denmark')?1:3
    Object.assign(m,{homeScore:home?goals:0,awayScore:home?0:goals,played:true})
  }
  const qualifiers=()=>s.extractZoneSlotOutcomes(zone,nations,1990).directIds
  // Exact relative records for small-group runners, then improve Denmark.
  const runners=['denmark','england','west_germany']
  for(const g of zone.groups.filter(g=>g.nationIds.length===4))for(const m of g.matches){
    const i=g.nationIds.indexOf(m.homeId),j=g.nationIds.indexOf(m.awayId)
    const margin=Math.min(i,j)===1?1+runners.indexOf(g.nationIds[1]):1
    Object.assign(m,{homeScore:i<j?margin:0,awayScore:i>j?margin:0})
  }
  assert(!qualifiers().includes('denmark'))
  for(const m of zone.groups[0].matches) if(m.homeId==='denmark'&&m.awayId==='greece') m.homeScore=10
  assert(qualifiers().includes('denmark'))
  assert.equal(qualifiers().length,13)
  for(const disabled of [false,true]){
    const t=create(2024,'EUROS',disabled)
    const result=s.runFixtures(t,nations,settings,{mode:'instant'}).updatedTournament
    assert.equal(result.qualificationRoutes.filter(r=>r.nationId==='germany').length,1)
    assert(!result.qualificationZones.some(z=>z.unlPlayoffIds?.includes('germany')))
  }
  for(const mode of ['HISTORICAL_DRAW','HISTORICAL_POTS']){
    const world=w.createCustomYearState(2024)
    const alt=s.createTournament(2024,'EUROS',world.nations,'AUTO',['england'],true,undefined,[],35,'ERA_AUTO',mode)
    const entrants=alt.qualificationZones.flatMap(z=>z.groups.flatMap(g=>g.nationIds))
    assert(!entrants.includes('england') && entrants.includes('germany'))
    const end=s.runFixtures(alt,world.nations,world.settings,{mode:'instant'}).updatedTournament
    assert.equal(end.qualificationRoutes.filter(r=>r.nationId==='england').length,1)
  }
  // Automatic places must come from the hosts' own confederations even when
  // a 48-team draw has to depart from the fixed 2026 regional formats.
  for(const year of [2030,2034]){
    const world=w.createCustomYearState(year)
    const hosts=year===2030?['spain','portugal','morocco']:['saudi_arabia']
    const t=s.createTournament(year,'WORLD_CUP',world.nations,48,hosts,true)
    const places=Object.fromEntries(t.qualificationZones.map(z=>[z.confederation,z.directSlots]))
    if(year===2030){
      assert.deepEqual(t.autoQualifiedIds.slice().sort(),['argentina','paraguay','uruguay'])
      assert.deepEqual([places.UEFA,places.CAF,places.CONMEBOL],[14,8,3])
    }else assert.equal(places.AFC,7)
    const end=s.runFixtures(t,world.nations,world.settings,{mode:'instant'}).updatedTournament
    assert(end.championId)
    assert.equal(new Set(end.qualificationRoutes.map(r=>r.nationId)).size,48)
  }
  console.log('2030 and 2034 host allocations and generated playoffs passed')
  const template={id:'test',name:'Test cup',shortLabel:'TC',firstYear:2026,cycleYears:null,enabled:true,
    teamCount:4,eligibilityMode:'ALL_FIFA',hostMode:'MANUAL',manualHostIds:['spain'],hasQualifications:false,finalsFormat:'SWISS_LEAGUE'}
  const custom=over=>s.createCustomTournamentFromTemplate(2026,{...template,...over},nations,settings)
  // Stop after the selected group. Starting halfway through preserves played fixtures.
  for(const qualifying of [false,true]){
    const t=qualifying?create(2024,'EUROS'):custom({teamCount:16,finalsFormat:'STANDARD_GROUPS',groupSize:4})
    const groups=t=>qualifying?t.qualificationZones[0].groups:t.groups
    const opts=qualifying?{zone:0}:{}
    const partial=s.runFixtures(t,nations,settings,{mode:'day',...opts})
    const saved=structuredClone(partial.updatedTournament)
    const cmd={mode:'group',group:1,...opts}
    const {updatedTournament:after,updatedNations:teams,playedCount}=s.runFixtures(partial.updatedTournament,partial.updatedNations,settings,cmd)
    assert.deepEqual(saved,partial.updatedTournament)
    assert.equal(saved.status,after.status)
    assert(playedCount>0 && groups(after)[1].matches.every(m=>m.played))
    groups(saved).forEach((g,i)=>{
      if(i!==1) assert.deepEqual(g,groups(after)[i])
      else for(const m of g.matches.filter(m=>m.played))assert.deepEqual(m,groups(after)[i].matches.find(x=>x.id===m.id))
    })
    assert.deepEqual(after.qualificationZones?.slice(1),saved.qualificationZones?.slice(1))
    for(const [id,n] of Object.entries(teams))if(!groups(after)[1].nationIds.includes(id)) assert.deepEqual(n,partial.updatedNations[id])
    const reload=JSON.parse(JSON.stringify(after))
    v.validateTimeline({...state,nations:teams,activeTournament:reload})
    assert.equal(s.runFixtures(reload,teams,settings,cmd).playedCount,0)
    assert.throws(()=>s.runFixtures(reload,teams,settings,{...cmd,group:999}),/current round/)
    assert.throws(()=>s.runFixtures(reload,teams,settings,{...cmd,zone:999}),/current round/)
    assert(s.runFixtures(reload,teams,settings,{mode:'instant'}).updatedTournament.championId)
  }
  console.log('Replacement EURO hosts and partial qualifying and finals groups passed')
  const restricted=custom({eligibilityMode:'CUSTOM_NATIONS',customNationIds:['spain','gibraltar','brazil','france']})
  assert.equal(restricted.groups[0].matches.length,4)
  assert(!restricted.groups[0].matches.some(m=>s.areTeamsDrawRestricted(m.homeId,m.awayId,2026)))
  assert(!custom({hasQualifications:true,confederationSlots:{UEFA:4}}))
  assert(!custom({hasQualifications:true,confederationSlots:{UEFA:1}}))
  assert(!custom({hasQualifications:true,teamCount:24,confederationSlots:{OFC:23}}))
  const quota=custom({hasQualifications:true,manualHostIds:['spain','france'],confederationSlots:{UEFA:2,AFC:0}})
  assert.equal(quota.qualificationZones.length,1)
  assert.equal(quota.qualificationZones[0].directSlots,2)
  const small=custom({hasQualifications:true})
  assert.equal(small.qualificationZones.reduce((n,z)=>n+z.directSlots,0),3)
  const played=s.runFixtures(small,nations,settings,{mode:'all'})
  assert.throws(()=>s.finalizeQualificationsAndDrawFinals({...played.updatedTournament,teamCount:8},played.updatedNations),/routes/)
  assert.throws(()=>s.finalizeQualificationsAndDrawFinals({...played.updatedTournament,autoQualifiedIds:['spain']},played.updatedNations),/Duplicate/)
  let valid=0,rejected=0
  for(const teamCount of [4,8,12,16,24,32,48,64,96,128])for(const finalsFormat of ['STANDARD_GROUPS','SWISS_LEAGUE','STRAIGHT_KNOCKOUT']){
    for(const groupSize of finalsFormat==='STANDARD_GROUPS'?[3,4,6,8].filter(v=>teamCount%v===0):[undefined]){
      const t=custom({teamCount,finalsFormat,groupSize})
      if(!t){
        assert(finalsFormat==='STRAIGHT_KNOCKOUT'&&!Number.isInteger(Math.log2(teamCount)))
        rejected++
        continue
      }
      assert.equal(new Set(t.participantIds).size,teamCount)
      if(finalsFormat==='SWISS_LEAGUE') {
        const games=t.groups[0].matches
        const pairs=new Set()
        for(const m of games){
          assert(!s.areTeamsDrawRestricted(m.homeId,m.awayId,2026))
          pairs.add([m.homeId,m.awayId].sort().join('/'))
        }
        assert.equal(pairs.size,games.length)
        for(const id of t.participantIds){
          const home=games.filter(m=>m.homeId===id),away=games.filter(m=>m.awayId===id)
          assert(Math.abs(home.length-away.length)<=1)
          assert.equal(home.length+away.length,games.length*2/teamCount)
          assert.equal(new Set([...home,...away].map(m=>m.matchday)).size,home.length+away.length)
        }
      }
      const end=s.runFixtures(t,nations,settings,{mode:'instant'}).updatedTournament
      assert(end.championId,JSON.stringify({teamCount,finalsFormat,groupSize}))
      assert(s.getAllTournamentMatches(end).every(m=>m.played&&m.homeId!==m.awayId))
      v.validateTimeline({...state,tournaments:[end]})
      valid++
    }
  }
  assert.equal(valid,42)
  assert.equal(rejected,4)
  console.log({valid,rejected},'custom shapes. Rankings, shootouts, 1990 runners, playoff exclusions, scenarios, BHC and slot failures passed.')
}finally{Math.random=original;await server.close()}
