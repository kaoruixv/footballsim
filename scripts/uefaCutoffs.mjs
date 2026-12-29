import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import ledger from '../src/engine/club/uefaResults.json' with {type:'json'}
import summer from '../src/engine/club/uefaQualifying2025.json' with {type:'json'}
import tables from './uefaStandings.json' with {type:'json'}

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  const load=path=>server.ssrLoadModule('/src/club/'+path+'.ts')
  const {create,change,validate,storageCopy,currentEloPolicy,prepareSimulation}=await load('saves')
  const {ClubDatabase}=await load('database')
  const {catalogueForDate}=await load('contract')
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const db=new ClubDatabase(),codes=['UEFA.cl','UEFA.el','UEFA.co']
  const settings=Object.fromEntries([...codes,'ENG.1','ENG.FA'].map(k=>[k,'background']))
  const cache=new Map()
  const {resultCount}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
  for(const [key,stages] of Object.entries(summer))Object.assign(ledger[key],stages)
  const firstSeason=Object.entries(ledger).filter(([key])=>key.endsWith('/2025-26')).flatMap(([,rounds])=>Object.values(rounds).flat())
  assert.equal(firstSeason.length,961)
  assert.equal(new Set(firstSeason.map(row=>row.slice(0,3).join('/'))).size,961)
  assert.equal(Object.values(summer).flatMap(stages=>Object.values(stages).flat()).length,430)
  const totals=Object.values(ledger).flatMap(r=>Object.values(r).flat()).filter(r=>r[0].startsWith('2026'))
  assert.equal(totals.length,959)
  assert.equal(new Set(totals.map(r=>r.slice(0,3).join('/'))).size,959)
  assert.equal(resultCount('UEFA.cl','2025-26','2025-07-01','2025-09-01'),92)
  assert.equal(resultCount('UEFA.el','2025-26','2025-07-01','2025-09-01'),82)
  assert.equal(resultCount('UEFA.co','2025-26','2025-07-01','2025-09-01'),256)
  assert.equal(resultCount('UEFA.cl','2026-27','2026-07-01','2027-01-01'),198)
  assert.equal(resultCount('UEFA.el','2026-27','2026-07-01','2027-01-01'),188)
  assert.equal(resultCount('UEFA.co','2026-27','2026-07-01','2027-01-01'),366)
  for(const date of process.argv.length>2?process.argv.slice(2):['2025-07-01','2025-07-08','2025-07-12','2025-07-16','2025-07-18','2025-07-24','2025-08-01','2025-08-07','2025-08-15','2025-08-22','2025-08-29','2025-09-17','2025-12-25','2026-01-21','2026-01-29','2026-02-19','2026-03-13','2026-04-20','2026-05-30','2026-06-11','2026-07-01','2026-07-07','2026-07-14','2026-07-25','2026-08-13','2026-08-24','2026-08-28','2026-09-10','2026-12-10','2026-12-17','2026-12-25','2027-01-01']){
    const start=catalogueForDate(date)
    if(!cache.has(start)){
      const clubs=await db.load(start,settings)
      cache.set(start,await prepareSimulation(create('Europe',start,clubs,settings,23,currentEloPolicy),db))
    }
    const {timeline,reserve}=cache.get(start)
    const t=change(timeline,{type:'begin',reserve,startDate:date})
    assert.equal(t.date,date)
    for(const code of codes){
      const e=t.snapshot.simulation.state.editions.find(e=>e.competition===code)
      const key=code+'/'+e.season
      const expected=Object.entries(ledger[key]).flatMap(([stage,matches])=>matches.filter(r=>r[0]<date).map(r=>[stage,...r]))
      const done=e.fixtures.filter(f=>f.date<date&&f.source==='historical')
      const blocked=e.fixtures.filter(f=>f.historicalUnknown)
      const order=tables[key]
      assert.equal(blocked.length,0,key+' '+date)
      for(const [stage,d,home,away,...res] of expected){
        const f=done.find(g=>g.stage===stage&&g.home===home&&g.away===away)
        const info=[key,stage,d,home,away].join(' ')
        assert(f,info)
        const [hg,ag,details]=stage==='league'?res.slice(1):res
        assert.equal(f.date,d,info)
        assert.deepEqual(f.score,{hg,ag,...details},info)
      }
      assert.equal(done.length,expected.length)
      for(const row of Object.values(ledger[key]).flat().filter(g=>g[0]===date)){
        const today=e.fixtures.find(f=>f.home===row[1]&&f.away===row[2]&&f.date===date)
        assert(today&&!today.score&&!today.historicalUnknown,key+' kickoff '+date)
      }
      assert(e.fixtures.every(f=>f.date<date||!f.score))
      assert(!blocked.length)
      if(e.table&&date>ledger[key].league.filter(g=>g.length===6).map(g=>g[0]).sort().at(-1)){
        assert.deepEqual(e.table.map(r=>[r.club,r.played,r.won,r.drawn,r.lost,r.gf,r.ga,r.points]),order,key+' standings')
      }
    }
    if(date==='2025-07-01'){
      const fixtures=t.snapshot.simulation.state.editions.filter(e=>codes.includes(e.competition)).flatMap(e=>e.fixtures)
      assert.equal(fixtures.length,92)
      assert(fixtures.every(f=>f.stage==='Q1'&&!f.score))
      // Existing saves keep their league-phase opening format.
      const legacy=t.snapshot.simulation.state
      const {create:open}=await server.ssrLoadModule('/src/engine/club/index.ts')
      const previous=open(legacy.packs,legacy.seed,legacy.settings,{...legacy.options,resultPolicy:'europe-v2'})
      for(const competition of codes){
        const season=previous.editions.find(e=>e.competition===competition)
        assert(season.fixtures.every(f=>f.stage==='league'),competition+' v2 opening')
      }
      const simulated=change(t,{type:'advance',through:'2025-09-01'})
      for(const competition of codes){
        const season=simulated.snapshot.simulation.state.editions.find(e=>e.competition===competition)
        assert.equal(season.field?.length,36,competition+' simulated access')
        assert(season.fixtures.every(f=>f.source!=='historical'),competition+' future result leak')
      }
    }
    if(date==='2025-08-29'){
      for(const competition of codes){
        const season=t.snapshot.simulation.state.editions.find(e=>e.competition===competition)
        const pack=timeline.snapshot.packs.find(p=>p.competition===competition)
        assert.deepEqual(season.field,Object.keys(pack.clubs).sort(),competition+' league entrants')
      }
    }
    validate(JSON.parse(JSON.stringify(storageCopy(t))))
    console.log('PASS',date,'all three UEFA competitions, fixture dates, scores, field and save replay')
  }
}finally{globalThis.fetch=original;await server.close()}
