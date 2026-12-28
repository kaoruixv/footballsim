// Isolated five-season Liga MX load/advance/save benchmark.
// Run from repository: node --expose-gc scripts/clubDomesticMexicoProfile.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const originalFetch=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const db=new ClubDatabase(),start='2026-07-01',through='2031-06-30'
  assert.throws(()=>resolveSelection({'MEX.1':'database-only'},start),/Only lower leagues/)
  for(const mode of ['detailed','background']){
    globalThis.gc?.()
    const settings=resolveSelection({'MEX.1':mode},start)
    const packs=await db.load(start,settings)
    const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
    const t=performance.now(),initial=create(packs,41,settings,options),created=performance.now()
    const end=apply(initial,{type:'advance',through}),advanced=performance.now()
    const saved=JSON.stringify(end)
    clubEngine.validate(JSON.parse(saved),end.start,end.settings)
    const validated=performance.now()
    const editions=end.editions.filter(e=>e.competition==='MEX.1')
    const games=editions.flatMap(e=>e.fixtures)
    assert.equal(editions.filter(e=>e.complete).length,5)
    assert.equal(games.filter(g=>g.score).length,5*(306+28))
    assert(editions.filter(e=>e.complete).every(e=>e.table.every(r=>r.played===34)))
    console.log(JSON.stringify({mode,editions:editions.length,fixtures:games.length,createMs:Math.round(created-t),advanceMs:Math.round(advanced-created),saveValidationMs:Math.round(validated-advanced),saveBytes:Buffer.byteLength(saved),heapMiB:Math.round(process.memoryUsage().heapUsed/1048576),processPeakRssMiB:Math.round(process.resourceUsage().maxRSS/1024)}))
  }
}finally{globalThis.fetch=originalFetch;await server.close()}
