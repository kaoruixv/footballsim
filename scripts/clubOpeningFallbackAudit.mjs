// Manual all-playable opening audit, independent of browser and full release QA.
// NODE_ENV=production node scripts/clubOpeningFallbackAudit.mjs checks the public ledger.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import publishedStages from '../src/engine/club/datedStageScheduleV3.json' with {type:'json'}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try {
  const start='2026-07-01',date=process.argv.find(arg=>arg.startsWith('--date='))?.slice(7)??'2027-01-01'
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
  const {datedStageTemplate}=await server.ssrLoadModule('/src/engine/club/datedLeagueFixtures.ts')
  let sourceFixtures=0,projectedSlots=0
  for(const [key,source] of Object.entries(publishedStages)){
    const [code,season]=key.split('/')
    const e=es.find(e=>e.competition===code&&e.season===season)
    assert(e,key+' missing published edition')
    const template=datedStageTemplate(start,code,season,t.snapshot.simulation.state.options,Object.keys(e.clubs))
    assert(template,key+' missing complete stage template')
    for(const [stage,rows] of Object.entries(template.stages)){
      const games=e.fixtures.filter(f=>f.stage===stage&&f.counts)
      assert.equal(games.length,rows.length,key+'/'+stage)
      for(const row of rows){
        const f=games.find(g=>g.home===row.home&&g.away===row.away&&g.round===row.round)
        assert(f,key+' missing stage fixture '+JSON.stringify(row))
        assert.equal(!!f.publishedPairing,row.published,key+' published flag')
        if(row.published){
          assert(f.date===row.date||f.originalDate===row.date,key+' published date lost')
          if(f.date===row.date)assert.equal(!!f.publishedDate,row.exact,key+' exact date flag')
          sourceFixtures++
        }else {assert(f.projectedMatchday,key+' projected slot unmarked');projectedSlots++}
        if(f.date>=date)assert(!f.score,key+' score leakage')
      }
    }
  }
  console.log('PASS published 2027 phases:',sourceFixtures,'actual pairings,',projectedSlots,'counterfactual slots (projected)')
  const belarus=es.find(e=>e.competition==='BLR.1'&&e.season==='2027')
  assert(belarus&&belarus.fixtures.length>0,'Unpublished Belarusian 2027 season must have playable projected fixtures')
  assert(belarus.fixtures.every(f=>f.date<date||!f.score),'Future Belarusian results must remain unplayed')
  console.log('PASS Belarusian 2027 fallback',belarus.fixtures.length,'fixtures')
  const eng3=es.find(e=>e.competition==='ENG.3'&&e.season==='2026-27')
  assert(eng3.table.every(r=>r.played>=18))
  console.log('PASS',winter.length,'winter playable leagues; ENG.3 P range',Math.min(...eng3.table.map(r=>r.played)),Math.max(...eng3.table.map(r=>r.played)),'gap fixtures',fs.filter(f=>f.gapFallback&&f.score).length,'zero unknown or future leakage')
}finally{globalThis.fetch=original;await server.close()}
