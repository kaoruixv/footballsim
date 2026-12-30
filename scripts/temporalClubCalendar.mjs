import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const {current,apply,effectiveClubState:live,domesticSeason}=await load('engine/club/index')
  const {day}=await load('engine/dateMath')
  const advance=(state,through)=>apply(state,{type:'advance',through})
  const finish=(state,competition)=>apply(state,{type:'simulateCompetition',competition,season:current(state,competition).season})
  const start='2026-07-01'
  const {ClubDatabase}=await load('club/database')
  const saves=await load('club/saves')
  const db=new ClubDatabase(),selected={'AND.1':'background'}
  const opened=await saves.startSimulation(saves.create('Calendar',start,await db.load(start,selected),selected,19,'half-year-v9'),db,true)
  const base=opened.snapshot.simulation.state
  const projected=finish(finish(base,'AND.1'),'AND.Cup')
  const final=current(projected,'AND.Cup').fixtures.find(f=>f.stage==='final')
  assert(final.winner)
  assert.equal(projected.date,start)
  const summary=s=>domesticSeason(live(s),2026)
  assert.deepEqual(summary(projected),summary(base))
  assert(!summary(projected).qualified.length)
  const eve=advance(projected,day(final.date,-1))
  assert(!summary(eve).winners['AND.Cup'])
  const finalDay=advance(eve,final.date)
  assert.equal(summary(finalDay).winners['AND.Cup'],final.winner)
  const closed=advance(finalDay,'2027-06-29')
  assert.deepEqual(summary(closed).qualified,domesticSeason(projected,2026).qualified)
  assert(summary(closed).qualified.length)
  console.log('Projected league and cup, dated cup winner and qualification PASS')
}finally{globalThis.fetch=original;await server.close()}
