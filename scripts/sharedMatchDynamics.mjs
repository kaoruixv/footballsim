import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
try {
  const {nationalContext,preparationMultiplier,nationalRivalry}=await load('engine/matchDynamics')
  const {formFrom,dateDay}=await load('engine/management')
  const {simulateMatch,createTournament,getAllTournamentMatches}=await load('engine/simulator')
  const {recordWorkload}=await load('engine/fixtures')
  const {createCustomYearState}=await load('engine/worldBuilder')
  const {startTimeline,runCommand}=await load('engine/simulationContext')
  const {validateTimeline}=await load('save/validate')
  const {applyFixture}=await load('engine/timelineCommands')
  const {changeResult}=await load('engine/matchChanges')
  const {manpowerPossessionShift}=await load('engine/matchStats')
  const {playMatch,currentScoringPolicy,experimentalScoringPolicy}=await load('engine/club/match')
  const {styles}=await load('engine/club/styles')
  assert.equal(manpowerPossessionShift([{type:'RED',teamId:'a',minute:45}], 'a',90),-5)
  assert.equal(manpowerPossessionShift([{type:'RED',teamId:'a',minute:90}], 'a',90),0)
  const day=dateDay('2026-06-01')
  const entry=(expected,goals,d=day)=>({key:String(d),day:d,players:[],duration:90,confidence:{expected,goals,shootout:0,rivalry:false,progression:false}})
  const surprise=nationalContext([entry(.15,1)],day)
  assert(surprise.morale>nationalContext([entry(.85,1)],day).morale)
  assert(nationalContext([entry(.85,-1)],day).morale<0)
  assert(nationalRivalry('brazil','argentina'))
  assert.equal(nationalContext([entry(.15,1)],day+14).morale,surprise.morale/2)
  assert.equal(nationalContext([entry(.15,1)],day+6).fatigue,0)
  assert.equal(nationalContext([entry(.15,1,day+1)],day).morale,0)
  assert(preparationMultiplier(100,-1)<=1.03&&preparationMultiplier(-100,100)>=.925-1e-12)
  assert.equal(nationalContext(Array.from({length:100},(_,i)=>entry(.1,1,day-i)),day).morale,30)
  assert.deepEqual(Object.keys(formFrom([entry(.1,1)])),[])
  const world=startTimeline(()=>createCustomYearState(2026),1506)
  const fixture={id:'test',stage:'GROUP',homeId:'england',awayId:'france',fixtureDate:'2026-06-01',played:false,homeScore:null,awayScore:null}
  const enabled={...world.settings,matchDynamics:'shared-v1'}
  const play=(state,settings=enabled,m=fixture)=>{
    let result
    runCommand(state,()=>{result=simulateMatch(m,state.nations,[],2026,settings,false).updatedMatch;return state})
    return result
  }
  const initial=play(world)
  assert.deepEqual(initial,play(world))
  assert.deepEqual(initial.kickoffDynamics.morale,[0,0])
  assert(initial.sheets||initial.stats.teamOnly)
  assert.equal(initial.stats.homePossession+initial.stats.awayPossession,100)
  for(const [i,id] of [initial.homeId,initial.awayId].entries()){
    const prefix=i?'away':'home',score=i?initial.awayScore:initial.homeScore
    const own=initial.goals.filter(g=>g.teamId===id&&g.isOwnGoal).length
    const saves=initial.stats.savedShots.filter(g=>g.teamId===id).length
    const penaltySaves=initial.penalties.filter(k=>k.teamId===id&&k.outcome==='saved').length
    assert.equal(initial.stats[prefix+'ShotsOnTarget'],score-own+saves+penaltySaves)
    assert(initial.stats[prefix+'Shots']>=initial.stats[prefix+'ShotsOnTarget'])
  }
  assert(!play(world,world.settings).kickoffDynamics)
  const next=structuredClone(world)
  recordWorkload({id:'t',year:2026},initial,next.nations)
  assert.equal(next.nations.england.workloads.at(-1).confidence.goals,initial.homeScore-initial.awayScore)
  const after=play(next,enabled,{...fixture,id:'next',fixtureDate:'2026-06-03'})
  assert(after.kickoffDynamics.fatigue[0]>0)
  assert.deepEqual(after,play(JSON.parse(JSON.stringify(next)),enabled,{...fixture,id:'next',fixtureDate:'2026-06-03'}))
  const rested=play(next,enabled,{...fixture,fixtureDate:'2026-09-01'})
  assert.equal(rested.kickoffDynamics.fatigue[0],0)
  assert(Math.abs(rested.kickoffDynamics.morale[0])<Math.abs(after.kickoffDynamics.morale[0])||after.kickoffDynamics.morale[0]===0)
  validateTimeline(next)
  const draw=runCommand({...world,settings:enabled},prev=>({...prev,activeTournament:createTournament(2026,'WORLD_CUP',prev.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')}))
  const played=applyFixture(draw,{mode:'day'}).state
  validateTimeline(played)
  const playedMatch=getAllTournamentMatches(played.activeTournament).find(m=>m.kickoffDynamics&&m.played&&!m.awardedScore)
  assert(playedMatch,'expected a newly simulated match with kickoff dynamics')
  {
    const edited=runCommand(played,state=>changeResult(state,playedMatch.id,{score:[2,1]}))
    validateTimeline(edited)
    const report=getAllTournamentMatches(edited.activeTournament).find(m=>m.id===playedMatch.id)
    assert.deepEqual(report.kickoffDynamics,playedMatch.kickoffDynamics)
    for(const id of [report.homeId,report.awayId]){
      const journal=edited.nations[id].workloads.filter(w=>w.key===report.workloadKey)
      assert.equal(journal.length,1)
      assert.equal(journal[0].confidence.goals,id===report.homeId?1:-1)
    }
  }
  assert.deepEqual(applyFixture(played,{mode:'day'}).state,applyFixture(structuredClone(played),{mode:'day'}).state)
  const plans={...styles,'All aggressive':{mentality:1,pressing:1,line:1,width:1,tempo:1,possession:1,counter:1},'All passive':{mentality:-1,pressing:-1,line:-1,width:-1,tempo:-1,possession:-1,counter:-1}}
  const names=Object.keys(plans), clubs={a:{id:'a',elo:1750},b:{id:'b',elo:1750}}, f={id:'fixture',home:'a',away:'b',date:'2026-07-01',stage:'league',neutral:true}
  // Paired neutral matchups against equal opponents, no roster invention.
  const trial=(policy,n=320)=>{
    const scores=[];let results=Object.fromEntries(names.map(k=>[k,{points:0,n:0}]))
    for(const h of names)for(const a of names)for(let seed=0;seed<n;seed++){
      const p={teams:{a:{plan:{tactics:plans[h]},roster:[]},b:{plan:{tactics:plans[a]},roster:[]}},day,forms:{},teamOnly:true}
      const m=playMatch(f,clubs,seed,'pair',{scoringPolicy:policy},false,undefined,undefined,p)
      const {hg,ag}=m.score
      scores.push([hg,ag]);results[h].points+=hg>ag?3:hg===ag?1:0;results[h].n++
      results[a].points+=ag>hg?3:hg===ag?1:0;results[a].n++
      if(seed===0)assert.deepEqual(playMatch(f,clubs,seed,'pair',{scoringPolicy:policy},true,undefined,undefined,p).score,m.score)
    }
    return {digest:digest(scores),n:scores.length,goals:scores.reduce((s,[h,a])=>s+h+a,0)/scores.length,draw:scores.filter(([h,a])=>h===a).length/scores.length,points:Object.fromEntries(names.map(k=>[k,+(results[k].points/results[k].n).toFixed(3)]))}
  }
  trial(currentScoringPolicy,5);trial(experimentalScoringPolicy,5)
  for(const policy of [currentScoringPolicy,experimentalScoringPolicy]){
    const times=[];let result
    for(let i=0;i<3;i++){const t=performance.now(),r=trial(policy);times.push(Math.round(performance.now()-t));if(result)assert.deepEqual(r,result);result=r}
    console.log(policy,JSON.stringify({...result,medianMs:times.sort((a,b)=>a-b)[1]}))
    assert(Object.values(result.points).every(p=>p>0.8&&p<2))
  }
  // Underdog and home/neutral direction checks with identical seeds.
  const winRates=[]
  for(const gap of [-400,-200,0,200,400]){
    let wins=0,homeWins=0
    for(let i=0;i<2000;i++){
      const ratings={a:{id:'a',elo:1750+gap},b:clubs.b}
      const options={scoringPolicy:experimentalScoringPolicy}
      const neutral=playMatch(f,ratings,i,'gap',options).score
      const home=playMatch({...f,neutral:false},ratings,i,'gap',options).score
      wins+=Number(neutral.hg>neutral.ag);homeWins+=Number(home.hg>home.ag)
    }
    winRates.push(wins/2000)
    assert(homeWins>=wins-40)
  }
  assert(winRates.every((r,i)=>!i||r>winRates[i-1]))
  console.log('neutral home-win rate by Elo gap -400 to +400',winRates)
  console.log('PASS national confidence, dates, recovery, journal, saved continuation and club tactical matrix')
} finally {await server.close()}
