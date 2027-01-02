// Manual all-playable opening audit, independent of browser and full release QA.
// NODE_ENV=production node scripts/clubOpeningFallbackAudit.mjs checks the public ledger.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try {
  const start='2026-07-01',date='2027-01-01'
  const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {hasFormat,resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {newResultPolicy}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
  assert.equal(newResultPolicy,process.env.NODE_ENV==='production'?'europe-open-v8':'europe-v8')
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const db=new ClubDatabase(),all=[...JSON.parse(await readFile('club-data/c0-18/'+start+'/index.json')).competitions,...generatedEntries(start,true)]
  const settings=resolveSelection(Object.fromEntries(all.filter(e=>hasFormat(e.competition,start)).map(e=>[e.competition,'background'])),start)
  const packs=await db.load(start,settings,undefined,true)
  console.log(newResultPolicy,packs.length,'packs')
  const initial=saves.create('Opening audit',start,packs,settings,42,saves.currentEloPolicy)
  const {timeline,reserve,realRosters}=await saves.prepareSimulation(initial,db,true)
  const t=saves.change(timeline,{type:'begin',startDate:date,reserve,realRosters})
  const es=t.snapshot.simulation.state.editions,fs=es.flatMap(e=>e.fixtures)
  const winter=es.filter(e=>e.season==='2026-27'&&settings[e.competition]==='background'&&packs.find(p=>p.competition===e.competition)?.tier!=null)
  assert.deepEqual(winter.filter(e=>!e.fixtures.some(f=>f.score&&f.date<date)).map(e=>e.competition),[])
  assert(!fs.some(f=>f.historicalUnknown))
  assert(!fs.some(f=>f.score&&f.date>=date))
  assert(fs.filter(f=>f.score&&f.date<date&&f.source!=='historical').every(f=>f.gapFallback))
  const eng3=es.find(e=>e.competition==='ENG.3'&&e.season==='2026-27')
  assert(eng3.table.every(r=>r.played>=18))
  console.log('PASS',winter.length,'winter playable leagues; ENG.3 P range',Math.min(...eng3.table.map(r=>r.played)),Math.max(...eng3.table.map(r=>r.played)),'gap fixtures',fs.filter(f=>f.gapFallback&&f.score).length,'zero unknown or future leakage')
}finally{globalThis.fetch=original;await server.close()}
