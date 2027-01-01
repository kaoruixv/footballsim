import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
try{
  const {create,apply,current,competitionProgress,playMatch}=await load('index')
  const {currentScoringPolicy,experimentalScoringPolicy}=await load('match')
  const experimental=process.argv.includes('--experimental')
  const {Availability,cautionBan,openingGames}=await load('availability')
  const {confidenceAfter,moraleAt,isRivalry,rivalryWeight,namedRivalry}=await load('confidence')
  const {startingPlan,clubStyle,styles}=await load('styles')
  const {clubHistory}=await load('coaching')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const start='2026-07-01'
  const read=path=>JSON.parse(readFileSync('club-data/c0-18/'+path+'.json'))
  const db=new ClubDatabase()
  db.json=async (date,path)=>read(date+'/'+path)
  const settings={'ENG.1':'detailed','ENG.2':'background','ENG.FA':'background','ENG.EFL':'background'}
  const packs=await db.load(start,settings)
  const {rosters}=read('slices/'+start+'/ENG.1')
  const options={scoringPolicy:experimental?experimentalScoringPolicy:currentScoringPolicy,realRosters:rosters,eloPolicy:'half-year-v6',substitutionPolicy:'starter-first-v1'}
  const initial=create(packs,1404,settings,options)
  const league=current(initial,'ENG.1')
  const f=competitionProgress(league).ready[0]
  const key='ENG.1/'+league.season+'/'+f.id
  const game=s=>current(s,'ENG.1').fixtures.find(m=>m.id===f.id)
  const command={type:'simulate',competition:'ENG.1',match:f.id}
  const auto=apply(initial,command)
  const {clubMatchReport}=await load('report')
  const rng={type:'regenerate',competition:'ENG.1',match:f.id}
  const regenStats=apply(auto,{...rng,score:game(auto).score})
  assert.deepEqual(game(regenStats).score,game(auto).score)
  assert.equal(game(regenStats).regeneration,1)
  assert.notDeepEqual(clubMatchReport(game(regenStats),league,regenStats).stats,clubMatchReport(game(auto),league,auto).stats)
  assert.deepEqual(regenStats,apply(auto,{...rng,score:game(auto).score}))
  const regenFull=apply(regenStats,rng)
  assert.equal(game(regenFull).regeneration,2)
  assert.equal(game(regenFull).source,'simulated')
  assert.notDeepEqual(game(regenFull).detail,game(regenStats).detail)
  assert.deepEqual(regenFull,apply(JSON.parse(JSON.stringify(regenStats)),rng))
  const {clubEngine:regenEngine}=await load('index')
  regenEngine.validate(JSON.parse(JSON.stringify(regenFull)),start,settings)
  const recorded=league.fixtures.find(g=>g.source==='historical'&&g.score)
  if(recorded)assert.throws(()=>apply(auto,{...rng,match:recorded.id}),/Only simulated post-start/)
  const managed=plan=>apply(apply(initial,{type:'manage',enabled:true,club:f.home,selection:{roster:rosters[f.home],plan}}),command)
  const saved=managed({})
  assert(game(auto).players)
  assert.deepEqual(game(auto),game(saved))
  assert.deepEqual(game(auto).kickoff.morale,[0,0])
  assert.deepEqual(game(auto).players.sheets[f.home].tactics,startingPlan(f.home).tactics)
  const override=managed({tactics:{line:1,pressing:1},switchAt:61,late:{line:-1}})
  assert.notDeepEqual(game(override).kickoff.rates,game(auto).kickoff.rates)
  // The compact path must retain the exact managed score, scorers and
  // availability used by the detailed tactical model.
  const {fixtureScorers}=await load('lightweight')
  const compactInitial={...initial,options:{...initial.options,compactReports:true}}
  const compactManaged=apply(compactInitial,{type:'manage',enabled:true,club:f.home,selection:{roster:rosters[f.home],plan:{tactics:{line:1,pressing:1},switchAt:61,late:{line:-1}}}})
  const compactOverride=apply(compactManaged,command,{...settings,'ENG.1':'background'})
  assert.deepEqual(game(compactOverride).score,game(override).score)
  assert.deepEqual(fixtureScorers(game(compactOverride)).map(g=>[g.name,g.id,g.teamId]),fixtureScorers(game(override)).map(g=>[g.name,g.id,g.teamId]))
  assert(game(compactOverride).compact&&!game(compactOverride).players&&!game(compactOverride).kickoff)
  assert.deepEqual(clubHistory(compactOverride,f.home).form,clubHistory(override,f.home).form)
  regenEngine.validate(JSON.parse(JSON.stringify(compactOverride)),start,compactOverride.settings)

  const detailed=playMatch(f,league.clubs,10,key,options,true)
  const quick=playMatch(f,league.clubs,10,key,options,false)
  assert.deepEqual(quick,detailed)
  const missing={...options,realRosters:{}}
  const tactic=line=>playMatch(f,league.clubs,10,key,missing,false,undefined,undefined,{
    day:0,forms:{},teams:{[f.home]:{roster:[],plan:{tactics:{line}}}}
  })
  assert(!tactic(1).players)
  assert.notDeepEqual(tactic(1).kickoff.rates,tactic(-1).kickoff.rates)
  assert.equal(Object.keys(styles).length,6)
  assert(Object.hasOwn(styles,clubStyle(f.home)))
  assert(isRivalry('86a9ae95ecb537448aa5','7675657a08058bfbef22'))
  assert(!isRivalry(f.home,'unknown'))
  const {localDerby,clubLocality}=await load('locality')
  const london=['86a9ae95ecb537448aa5','7675657a08058bfbef22','4c439c8242df8f29eaae']
  for(const id of london)assert.deepEqual(clubLocality(id),{association:'ENG',city:'London',region:'Greater London',regionKind:'administrative'})
  for(let i=0;i<london.length;i++)for(let j=i+1;j<london.length;j++)assert.equal(localDerby(london[i],london[j]),'London')
  assert.equal(localDerby(london[0],london[0]),undefined)
  assert.equal(localDerby(london[0],'6423c1eec3495378ca02'),undefined)
  assert.equal(localDerby('b1f24496de7bb39c9391','caeec4f670606fbedc86'),undefined) // Madrid and Leganés: same region, separate cities
  assert.equal(rivalryWeight(london[0],london[1]),1.5)
  assert.equal(rivalryWeight(london[0],london[2]),1)
  assert.equal(rivalryWeight(london[0],london[2],'city-derby-v1'),1.2)
  assert.equal(rivalryWeight(london[0],london[1],'city-derby-v1'),1.5)
  for(let i=0;i<london.length;i++)for(let j=i+1;j<london.length;j++)
    assert.equal(rivalryWeight(london[i],london[j],'city-derby-v2'),1.5)
  const fulham='3b4a851e7ac0b110625f'
  assert.equal(localDerby(london[2],fulham),'London')
  assert.equal(rivalryWeight(london[2],fulham,'city-derby-v2'),1.3)
  assert.equal(rivalryWeight('6029254832ad22dcaefd','e12c35213950dcf6b6f1','city-derby-v2'),1.2)
  assert.equal(rivalryWeight('0aed9b97f5d194016111','8f2b05acf5a18a0cc8d3','city-derby-v2'),1.5)
  assert.equal(namedRivalry(london[0],london[2],'city-derby-v1'),undefined)
  assert.equal(namedRivalry(london[0],london[2],'city-derby-v2')?.kind,'rivalry')

  assert(Math.abs(confidenceAfter(0,1,.5,1,0,1.2).value-7.2)<1e-9)
  for(const [a,b,weight] of [
    ['8d0ca8006c9e726e1aa0','fe95931df8baa37c6ee1',1.5], // Dortmund–Schalke
    ['6029254832ad22dcaefd','e12c35213950dcf6b6f1',1.3], // Stuttgart–Freiburg
    ['7b0b7343f1da7bd215fd','81ad3af242bfb23d4505',1.5], // AFC Wimbledon–MK Dons
  ]){
    assert(namedRivalry(a,b)?.label)
    assert.equal(rivalryWeight(a,b),1) // legacy save unaffected
    assert.equal(rivalryWeight(a,b,'city-derby-v1'),weight)
    assert.equal(rivalryWeight(b,a,'city-derby-v1'),weight)
  }
  // The new policy is also replay deterministic across advances.
  for(const rivalryPolicy of ['city-derby-v1','city-derby-v2']){
    const derbyInitial=create(packs,1404,settings,{...options,rivalryPolicy})
    const derbyEnd=apply(derbyInitial,{type:'advance',through:'2026-10-31'})
    assert.deepEqual(derbyEnd,apply(JSON.parse(JSON.stringify(apply(derbyInitial,{type:'advance',through:'2026-09-18'}))),{type:'advance',through:'2026-10-31'}))
  }

  const first=confidenceAfter(0,1,.5,1)
  assert.equal(moraleAt(first,15),3)
  assert.equal(confidenceAfter(0,1,.5,1,0,true).value,9)
  assert.equal(confidenceAfter(0,1,.5,-1,0,true).value,-9)
  assert.equal(confidenceAfter(30,1,.5,1).value,30)
  assert.equal(confidenceAfter(0,1,.5,0,-1).value,-1)
  const advance=(s,through)=>apply(s,{type:'advance',through})
  const end='2026-10-31'
  const full=advance(initial,end)
  const split=advance(structuredClone(advance(initial,'2026-09-18')),end)
  assert.deepEqual(full,split)
  const fixtures=current(full,'ENG.1').fixtures.filter(x=>x.score&&x.kickoff)
  assert(fixtures.some(x=>x.kickoff.morale.some(Boolean)))
  if(experimental)assert(fixtures.some(x=>x.kickoff.fatigue.some(Boolean)))
  assert(clubHistory(full,f.home).reports.length>1)
  const managedFull=advance(saved,end)
  assert.deepEqual(current(managedFull,'ENG.1').fixtures,current(full,'ENG.1').fixtures)
  const {clubEngine}=await load('index')
  clubEngine.validate(JSON.parse(JSON.stringify(managedFull)),start,settings)
  // Upgrading a background competition cannot retroactively change scores.
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const preview=saves.create('Roster upgrade',start,packs.filter(p=>p.competition==='ENG.1'),
    {'ENG.1':'background'},1404,saves.currentEloPolicy,undefined,undefined,experimental)
  assert.equal(preview.rivalryPolicy,'city-derby-v2')
  assert.equal(preview.survivalPolicy,'survival-race-v1')
  const begun=saves.change(preview,{type:'begin',realRosters:{}})
  assert.equal(begun.snapshot.simulation.state.options.rivalryPolicy,'city-derby-v2')
  assert.equal(begun.snapshot.simulation.state.options.survivalPolicy,'survival-race-v1')
  const teamOnly=saves.change(begun,command)
  const snapshot=t=>t.snapshot.simulation.state
  const upgraded=saves.change(teamOnly,{type:'level',competition:'ENG.1',level:'detailed',rosters})
  assert.deepEqual(game(snapshot(upgraded)),game(snapshot(teamOnly)))
  assert.equal(snapshot(upgraded).options.teamLevelResults[key],1)
  saves.validate(upgraded)
  const withPlayers=saves.change(upgraded,{type:'advance',through:end})
  assert.deepEqual(game(snapshot(withPlayers)).score,game(snapshot(teamOnly)).score)
  assert(!game(snapshot(withPlayers)).players)
  assert(current(snapshot(withPlayers),'ENG.1').fixtures.some(x=>x.players))
  const lowered=saves.change(withPlayers,{type:'level',competition:'ENG.1',level:'background'})
  const job=projectionJob(lowered,{type:'advance',through:'2026-11-15'})
  assert.deepEqual(job.timeline.snapshot.simulation.state.options.realRosters,rosters)
  saves.validate(job.restore(saves.change(job.timeline,job.action)))
  // Play a future game before the intervening league and cup dates.
  // Filling those earlier dates cannot change the XI or morale seen at kickoff.
  const futureGame=competitionProgress(league).ready.find(g=>g.date>f.date&&g.date<end&&
    (g.home===f.home||g.away===f.home))
  assert(futureGame)
  const ahead=apply(initial,{...command,match:futureGame.id})
  const completed=advance(ahead,end)
  const aheadMatch=s=>current(s,'ENG.1').fixtures.find(g=>g.id===futureGame.id)
  assert.deepEqual(aheadMatch(completed),aheadMatch(ahead))
  assert(completed.kickoffWindows[0].matches.length===1)
  clubEngine.validate(JSON.parse(JSON.stringify(completed)),start,settings)
  const corrupt=structuredClone(completed)
  corrupt.kickoffWindows[0].matches.push('other')
  assert.throws(()=>clubEngine.validate(corrupt,start,settings),/kickoff/)
  const winter=advance(full,'2027-01-20')
  const single=advance(initial,'2027-01-20')
  assert.deepEqual(single,winter)
  clubEngine.validate(JSON.parse(JSON.stringify(winter)),start,settings)
  const edited=apply(full,{type:'edit',competition:'ENG.1',match:f.id,score:{hg:7,ag:1}})
  assert.deepEqual(game(edited).score,{hg:7,ag:1})
  assert.deepEqual(game(edited).kickoff,game(full).kickoff)
  assert.deepEqual(advance(structuredClone(edited),end),edited)
  assert.equal(cautionBan('UEFA.cl',3,7,'2025-26'),1)
  assert.equal(cautionBan('UEFA.cl',3,7,'2026-27'),0)
  assert.equal(cautionBan('UEFA.cl',4,8,'2026-27'),1)
  assert.equal(cautionBan('UEFA.el',3,5,'2026-27','Q3L'),1)
  assert.equal(cautionBan('ENG.2',10,37),2)
  assert.equal(cautionBan('ENG.FA',2,3,'2025-26','QF'),1)
  assert.equal(cautionBan('ENG.FA',2,4,'2025-26','SF'),0)
  assert.equal(cautionBan('ENG.1',5,19),1)
  assert.equal(cautionBan('ENG.1',5,20),0)
  assert.equal(cautionBan('ENG.1',10,32),2)
  assert.equal(cautionBan('ENG.1',10,33),0)
  assert.equal(cautionBan('ENG.1',15,38),3)
  const opening=openingGames([{
    competition:'ENG.1',season:'2025-26',results:Array.from({length:21},(_,i)=>({
      home:f.home,away:f.away,counts:i!==19,date:i===20?'2026-01-01':'2025-12-01'
    }))
  }],'2026-01-01')
  assert.equal(opening.get(f.home+'/ENG.1/2025-26'),19)
  const player=game(auto).players.lineups[f.home][0].playerId
  const book=new Availability()
  let day=20000
  function record(code,card,stage='league',leg=1,season='2026-27'){
    const match={...game(auto),stage,leg}
    if(card)match.players={...match.players,cards:[{teamId:f.home,playerId:player,type:card}]}
    else delete match.players
    book.record(code+'/'+season+'/'+day,day++,f.home,match)
  }
  const ban=code=>book.prepare(code)[player].ban
  for(let n=0;n<4;n++)record('ENG.1','YELLOW')
  assert.equal(book.warnings('ENG.1','2026-27','league')[0].length,1)
  assert.equal(book.warnings('ENG.FA','2026-27','R3').length,0)
  record('ENG.1','YELLOW')
  assert.equal(ban('ENG.1'),1)
  assert.equal(ban('ENG.FA'),0)
  const xi=code=>playMatch(f,league.clubs,10,key,options,true,undefined,undefined,{
    day,forms:{[f.home]:book.prepare(code)},teams:{[f.home]:{roster:rosters[f.home],plan:{starters:[player]}}}
  }).players?.lineups[f.home].map(p=>p.playerId)??[]
  assert(!xi('ENG.1').includes(player))
  assert(xi('ENG.FA').includes(player))
  record('ENG.FA')
  record('UEFA.cl')
  assert.equal(ban('ENG.1'),1)
  record('ENG.1')
  assert.equal(ban('ENG.1'),0)
  for(let n=0;n<5;n++)record('ENG.1','YELLOW')
  assert.equal(ban('ENG.1'),2)
  record('ENG.1')
  assert.equal(ban('ENG.1'),1)
  record('ENG.1')
  record('UEFA.cl','YELLOW')
  record('UEFA.cl','YELLOW')
  record('UEFA.cl','YELLOW')
  assert.equal(ban('UEFA.cl'),0)
  record('UEFA.cl','YELLOW','QF',2)
  assert.equal(ban('ENG.1'),0)
  assert.equal(ban('UEFA.cl'),1)
  record('UEFA.cl',undefined,'SF',1)
  record('UEFA.cl','YELLOW','SF',2)
  assert.equal(ban('UEFA.cl'),0)
  record('ENG.FA','RED')
  assert.equal(ban('ENG.1'),1)
  assert.equal(ban('UEFA.cl'),0)
  record('ENG.EFL')
  assert.equal(ban('ENG.1'),0)
  // An unserved European accumulation ban expires at season end.
  for(let i=0;i<4;i++)record('UEFA.cl','YELLOW','league',1,'2027-28')
  assert.equal(ban('UEFA.cl'),1)
  assert.equal(book.prepare('UEFA.cl','2028-29')[player].ban,0)
  // A late manual edit must reach a later match through the confidence ledger.
  const future=fixtures.find(x=>x.date>f.date&&(x.home===f.home||x.away===f.home))
  const alternate=game(full).score.hg>game(full).score.ag?
    apply(full,{type:'edit',competition:'ENG.1',match:f.id,score:{hg:0,ag:2}}):edited
  const revised=current(alternate,'ENG.1').fixtures.find(x=>x.id===future.id)
  assert.notDeepEqual(future.kickoff.morale,revised.kickoff.morale)
  // A stable pair can move from semi-final 1 to semi-final 2 after
  // chronological replay changes the last league results.
  const playoffSettings={'ENG.1':'background','ENG.2':'detailed','ROU.1':'detailed','ENG.EFL':'detailed'}
  const january=await db.load('2026-01-01',playoffSettings)
  const pre=create(january,36,playoffSettings,{...options,realRosters:{}})
  const code='ENG.2'
  const done=apply(pre,{type:'simulateCompetition',competition:code,season:current(pre,code).season})
  const finals=current(done,code)
  assert(finals.complete)
  const returns=finals.fixtures.filter(m=>m.firstLeg)
  assert(returns.length>=2)
  for(const second of returns){
    const first=finals.fixtures.find(m=>m.id===second.firstLeg)
    assert(first.score&&second.score)
    assert.equal(second.tie,first.tie)
    assert.equal(second.home,first.away)
    assert.equal(second.away,first.home)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(done)),'2026-01-01',playoffSettings)
  console.log('PASS · automatic/managed, real XI, fallback, tactics, morale, split/reload, edits, suspension scope and cutoffs',fixtures.length)
}finally{await server.close()}

if(!process.argv.includes('--experimental'))await import('./clubSurvivalRace.mjs')
