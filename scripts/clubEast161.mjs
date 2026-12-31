import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
execFileSync('python3',['research/domestic150/build.py','--check'],{stdio:'inherit'})
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
  let path=String(url).split('/clubs/')[1]
  path=path?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase,validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {feederCatalogue}=await server.ssrLoadModule('/src/engine/club/feederCatalogue.ts')
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',eligibilityPolicy:'final-parent-v1',geographyPolicy:'geography-v2',fixturePolicy:'future-template-v1'}
  const db=new ClubDatabase()
  const codes={UKR:['UKR.3.a','UKR.3.b'],TUR:['TUR.3.red','TUR.3.white']}
  for(const start of ['2026-01-01','2026-07-01'])for(const [host,groups] of Object.entries(codes)){
    const settings=resolveSelection({[groups[0]]:'detailed'},start)
    assert.equal(settings[groups[0]],'detailed');assert.equal(settings[groups[1]],'background')
    const packs=await db.load(start,settings)
    const groupPacks=groups.map(code=>packs.find(p=>p.competition===code))
    const expected=host==='UKR'?(start.endsWith('01-01')?[10,11]:[9,10]):(start.endsWith('01-01')?[17,19]:[18,18])
    assert.deepEqual(groupPacks.map(p=>Object.keys(p.clubs).length),expected)
    for(const p of groupPacks){assert(validatePack(p,start,p.competition));assert.equal(p.results.length,0);assert(Object.values(p.clubs).every(c=>/^[a-f0-9]{20}$/.test(c.id)))}
    const ids=packs.filter(p=>p.tier!==null).flatMap(p=>Object.keys(p.clubs))
    assert.equal(new Set(ids).size,ids.length,'one division per stable identity')
    const initial=create(packs,1234,settings,options)
    if(host==='TUR'){
      const pool=feederCatalogue(initial)['TUR.4'].flat()
      assert.equal(pool.length,24);assert.equal(new Set(pool.map(c=>c.id)).size,24)
      assert(pool.every(c=>!ids.includes(c.id)))
    }
    const mid=apply(initial,{type:'advance',through:'2027-07-01'})
    const end=apply(mid,{type:'advance',through:'2028-07-01'})
    const direct=apply(initial,{type:'advance',through:'2028-07-01'})
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,end.settings)
    assert.deepEqual(end.editions,direct.editions,'deterministic split advance')
    assert(!end.editions.flatMap(e=>e.fixtures).some(f=>f.source==='simulated'&&f.date<start),'no generated historical scores')
    const year='2026-27', next='2027-28'
    const editions=groups.map(code=>end.editions.find(e=>e.competition===code&&e.season===year))
    const upper=end.editions.find(e=>e.competition===host+'.2'&&e.season===year)
    const upperNext=end.editions.find(e=>e.competition===host+'.2'&&e.season===next)
    assert(editions.every(e=>e.complete&&e.table),'complete T3 groups')
    assert(upper.complete)
    for(const e of editions){
      const after=end.editions.find(x=>x.competition===e.competition&&x.season===next)
      const promoted=e.movements.filter(m=>m.kind==='promotion'&&m.target===host+'.2')
      if(host==='UKR'&&!promoted.some(m=>m.club===e.table[0].club))assert(e.warnings.some(w=>w.includes('Group winner not eligible')))
      else assert(promoted.length>0)
      for(const m of promoted)assert(upperNext.clubs[m.club]&&!after.clubs[m.club])
      for(const m of upper.movements.filter(m=>m.kind==='relegation'&&m.target===e.competition))assert(after.clubs[m.club]&&!upperNext.clubs[m.club])
      if(host==='TUR'){
        assert.equal(promoted.length,2)
        assert.equal(e.table.length,18);assert.equal(Object.keys(after.clubs).length,18)
        assert.equal(e.fixtures.filter(f=>f.stage==='promotion-SF').length,4)
        assert.equal(e.fixtures.filter(f=>f.stage==='promotion-final').length,1)
        assert.equal(e.feederDecision.admitted.length,3)
        assert.equal(e.feederDecision.relegated.length,3)
        for(const id of e.feederDecision.admitted)assert(after.clubs[id]&&!e.clubs[id])
        for(const id of e.feederDecision.relegated)assert(!after.clubs[id])
      }
    }
    if(host==='UKR'){
      const fixtures=editions.flatMap(e=>e.fixtures)
      assert.equal(fixtures.filter(f=>f.stage==='national-third').length,1)
      assert.equal(fixtures.filter(f=>f.stage==='national-final').length,1)
      const directPromotions=editions.filter(e=>e.movements.some(m=>m.kind==='promotion'&&m.club===e.table[0].club)).length
      const survival=fixtures.filter(f=>f.stage==='survival')
      if(directPromotions<2){assert.equal(survival.length,0);assert(editions.some(e=>e.warnings.some(w=>w.includes('Survival ties held'))))}
      else {
        assert.equal(survival.length,4)
        const bronze=fixtures.find(f=>f.stage==='national-third')
        const pair=survival.filter(f=>f.home===bronze.winner||f.away===bronze.winner)
        assert.equal(pair.length,2);assert(pair.every(f=>[f.home,f.away].includes(upper.table[13].club)))
      }
    }
    console.log('PASS',start,host,expected.join('/'),'dated rosters, promotion, replay and save validation')
  }
}finally{globalThis.fetch=original;await server.close()}
