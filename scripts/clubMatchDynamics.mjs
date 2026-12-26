import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
try{
  const {create,apply,current,competitionProgress,playMatch}=await load('index')
  const {currentScoringPolicy}=await load('match')
  const {Availability,cautionBan}=await load('availability')
  const {confidenceAfter,moraleAt,isRivalry}=await load('confidence')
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
  const options={scoringPolicy:currentScoringPolicy,realRosters:rosters,eloPolicy:'half-year-v6',substitutionPolicy:'starter-first-v1'}
  const initial=create(packs,1404,settings,options)
  const league=current(initial,'ENG.1')
  const f=competitionProgress(league).ready[0]
  const key='ENG.1/'+league.season+'/'+f.id
  const game=s=>current(s,'ENG.1').fixtures.find(m=>m.id===f.id)
  const command={type:'simulate',competition:'ENG.1',match:f.id}
  const auto=apply(initial,command)
  const managed=plan=>apply(apply(initial,{type:'manage',enabled:true,club:f.home,selection:{roster:rosters[f.home],plan}}),command)
  const saved=managed({})
  assert(game(auto).players)
  assert.deepEqual(game(auto),game(saved))
  assert.deepEqual(game(auto).kickoff.morale,[0,0])
  assert.deepEqual(game(auto).players.sheets[f.home].tactics,startingPlan(f.home).tactics)
  const override=managed({tactics:{line:1,pressing:1},switchAt:61,late:{line:-1}})
  assert.notDeepEqual(game(override).kickoff.rates,game(auto).kickoff.rates)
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
  assert(clubHistory(full,f.home).reports.length>1)
  const managedFull=advance(saved,end)
  assert.deepEqual(current(managedFull,'ENG.1').fixtures,current(full,'ENG.1').fixtures)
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
  for(let n=0;n<5;n++)record('ENG.1','YELLOW')
  assert.equal(ban('ENG.1'),1)
  assert.equal(ban('ENG.FA'),0)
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
  console.log('PASS · automatic/managed, real XI, fallback, tactics, morale, split/reload, edits, suspension scope and cutoffs',fixtures.length)
}finally{await server.close()}
