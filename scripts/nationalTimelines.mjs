import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try{
  const [ctx,cmd,sim,world,edits,stats,storage,validation,library,calendar]=await Promise.all([
    'engine/simulationContext','engine/timelineCommands','engine/simulator','engine/worldBuilder','engine/matchChanges',
    'engine/alternateHistory','save/store','save/validate','save/nationalLibrary','engine/calendarAdvance'
  ].map(load))
  const {checkName,readLibrary}=library
  assert.equal(checkName('  Brazil  ',[]),'Brazil')
  for(const name of [' ','x'.repeat(65),' BRAZIL'])assert.throws(()=>checkName(name,[{name:'Brazil'}]))
  for(const malformed of [{schema:3},{schema:1,active:'missing',entries:[]},{kind:'club'}])
    assert.throws(()=>readLibrary(malformed))
  const start=(year,seed)=>ctx.startTimeline(()=>world.createCustomYearState(year),seed)
  const create=(state,type,qual)=>ctx.runCommand(state,s=>({...s,activeTournament:sim.createEdition({
    type,year:s.currentYear,drawMode:'HISTORICAL_DRAW',withQualifications:qual,nations:s.nations,
    settings:s.settings,completedTournaments:s.tournaments})}))
  const instant=s=>cmd.applyFixture(s,{mode:'instant'}).state
  for(const [type,year,qual] of [['WORLD_CUP',1906,false],['WORLD_CUP',1954,false],['EUROS',1968,false],
    ['WORLD_CUP',2022,true],['AFCON',2023,false],['COPA_AMERICA',2024,false],['AFF_CUP',2016,false]]){
    const source=create(start(year,year*17),type,qual)
    const before=JSON.stringify(source)
    const backup=JSON.parse(await (await storage.backup(source,37)).text())
    assert.equal(backup.backupRevision,37)
    delete backup.backupRevision
    delete backup.backupVersion
    const left=instant(source)
    const unrelated=instant(create(start(2022,9),'WORLD_CUP',false))
    assert.ok(unrelated.activeTournament.championId)
    assert.equal(JSON.stringify(source),before)
    const right=instant(backup)
    assert.deepEqual(json(left),json(right),type+' '+year)
    validation.validateTimeline(json(right))
    const target=right.activeTournament.knockoutMatches.find(m=>m.played&&!edits.planChange(right.activeTournament,m).reason)
    if(target){
      const change=s=>edits.changeResult(s,target.id,{score:target.homeScore?[0,3]:[3,0]})
      const changed=change(right)
      assert.deepEqual(json(changed),json(change(json(left))))
      assert.notDeepEqual(changed.simulation,left.simulation)
      validation.validateTimeline(json(changed))
      assert.deepEqual(json(right),json(left))
    }
    console.log('Reproducible',type,year,'with isolated commands, archive and stream')
  }
  const source=start(1906,0)
  const legacy=json(source)
  delete legacy.simulation
  const next=s=>ctx.runCommand(s,x=>calendar.simulateCalendarYear(x,true))
  assert.deepEqual(json(next(legacy)),json(next(json(legacy))))
  assert.deepEqual(json(next(next(source))),json(next(json(next(source)))))
  const baseline=instant(create(start(2022,918),'WORLD_CUP',false))
  const t=baseline.activeTournament
  const field=stats.historical(t)
  assert.equal(field.champion,'argentina')
  assert.equal(field.runner,'france')
  assert.equal(new Set(field.field).size,32)
  assert.equal(stats.historical({...t,year:2090}),undefined)
  const copa={type:'COPA_AMERICA',year:1959}
  assert.equal(stats.historical(copa).champion,'argentina')
  assert.equal(stats.historical({...copa,editionId:'COPA_AMERICA-1959-ECU'}).champion,'uruguay')
  assert.equal(stats.result({...t,status:'QUALIFYING'}).field,undefined)
  assert.deepEqual(stats.fieldDifference(['one','two'],['two','three']),['one'])
  assert.equal(stats.fieldDifference(['one']),undefined)
  const redrawn=structuredClone(t)
  const changed=redrawn.groups[0].matches[0]
  changed.id='new-generated-id'
  changed.homeScore=17
  const pairs=stats.pairedMatches(t,redrawn)
  assert.equal(pairs.length,64)
  assert.equal(pairs.find(r=>r.b===changed).a.id,t.groups[0].matches[0].id)
  changed.homeId='other-side'
  assert.equal(stats.pairedMatches(t,redrawn).length,65)
  const earlier={...baseline,tournaments:[t],ongoingTournaments:[t],abandonedTournaments:[t]}
  assert.equal(stats.editions(earlier).size,1)
  const teams=stats.teamRecords(earlier)
  const sum=k=>[...teams.values()].reduce((n,r)=>n+r[k],0)
  assert.equal(sum('wins'),sum('losses'))
  assert.equal(sum('gf'),sum('ga'))
  assert.equal(sum('played'),128)
  const match={played:true,homeId:'france',awayId:'argentina',homeScore:2,awayScore:1,stage:'FINAL',
    stats:{lineups:{france:[{name:'Alex',playerId:'p1',on:0,off:60},{name:'Alex',playerId:'p2',on:60}]},
      manOfTheMatch:{teamId:'france',playerId:'p1',name:'Alex'}},
    goals:[{teamId:'france',scorerId:'p1',scorerName:'Alex',assistId:'p2',assistName:'Alex'},
      {teamId:'france',scorerName:'Someone',isOwnGoal:true}],
    cards:[{teamId:'france',playerName:'Alex',playerId:'p2',type:'YELLOW'}]}
  const example={...t,championId:'france',groups:[],knockoutMatches:[match,{...match,sharedFrom:'a'},{...match,awardedScore:[3,0]}],
    goldenBoot:undefined,sharedGoldenBoot:undefined,goldenBall:undefined}
  const [one,two]=stats.playerRecords([{...baseline,activeTournament:example},{...baseline,activeTournament:null}])
  assert.equal(one.players.size,2)
  assert.equal(two.players.size,0)
  const [alex,sub]=one.players.values()
  assert.deepEqual([alex.apps,alex.minutes,alex.goals,alex.motm,alex.achievements.length],[1,60,1,1,1])
  assert.deepEqual([sub.minutes,sub.assists,sub.yellow],[30,1,1])
  const awards=stats.playerRecords([earlier])[0]
  assert.equal([...awards.players.values()].reduce((n,p)=>n+p.apps,0),
    sim.getAllTournamentMatches(t).reduce((n,m)=>n+Object.values(m.stats.lineups).flat().length,0))
  assert.ok([...awards.players.values()].some(p=>p.achievements.some(x=>x.includes('Golden Boot'))))
  console.log('Historical evidence, missing coverage, edition identity, Elo table, team records, awards, namesakes and partial records passed')
}finally{await server.close()}
