import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const fetchOriginal=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase,validClub}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const db=new ClubDatabase()
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const jan='2026-01-01',jul='2026-07-01'
  const ed=(s,c,season)=>s.editions.find(e=>e.competition===c&&e.season===season)
  const open=async(start,codes,seed=41)=>{
    const settings=resolveSelection(codes,start)
    return create(await db.load(start,settings),seed,settings,opts)
  }
  const validate=s=>clubEngine.validate(JSON.parse(JSON.stringify(s)),s.start,s.settings)
  for(const start of [jan,jul]){
    const s=await open(start,{'CAN.1':'detailed','GHA.1':'background','NGA.1':'background'})
    const first=ed(s,'CAN.1','2026')
    assert.equal(first.fixtures.filter(f=>f.source==='historical').length,start===jul?40:0)
    const end=apply(s,{type:'advance',through:'2028-12-31'})
    const c=ed(end,'CAN.1','2026')
    assert(c.complete&&c.champion)
    assert.equal(c.table.length,8);assert(c.table.every(r=>r.played===28))
    assert.equal(c.fixtures.filter(f=>f.counts&&f.stage==='league').length,112)
    const semis=c.fixtures.filter(f=>f.stage==='title-SF')
    const final=c.fixtures.find(f=>f.stage==='title-final')
    assert.equal(semis.length,4);assert.equal(final.winner,c.champion)
    assert(c.table.findIndex(r=>r.club===final.home)<c.table.findIndex(r=>r.club===final.away))
    assert(c.table.every((r,i,a)=>!i||a[i-1].points>=r.points))
    for(const code of ['GHA.1','NGA.1']){
      const d=ed(end,code,'2026-27')
      assert(d.complete);assert(d.table.every(r=>r.played===(code==='GHA.1'?34:38)))
      assert(!d.movements.some(m=>['promotion','relegation'].includes(m.kind)))
    }
    validate(end)
    console.log('PASS',start,'Canada 112 matches and separate regular title/playoffs; CAF top flights')
  }
  const s=await open(jan,{'ALG.2.ce':'detailed'})
  assert.equal(s.settings['ALG.2.cw'],'background')
  const end=apply(s,{type:'advance',through:'2028-07-01'})
  for(const season of ['2026-27','2027-28']){
    const top=ed(end,'ALG.1',season),a=ed(end,'ALG.2.ce',season),b=ed(end,'ALG.2.cw',season)
    assert(top.complete&&a.complete&&b.complete)
    assert.equal(top.movements.filter(m=>m.kind==='relegation').length,3)
    assert.equal([a,b].flatMap(e=>e.movements.filter(m=>m.kind==='promotion')).length,3)
    const games=[a,b].flatMap(e=>e.fixtures.filter(f=>['regional-SF','regional-final'].includes(f.stage)))
    assert.equal(games.length,3)
    assert(games.every(f=>f.neutral&&f.directKicks))
    assert.equal(new Set([...Object.keys(top.clubs),...Object.keys(a.clubs),...Object.keys(b.clubs)]).size,48)
  }
  validate(end)
  console.log('PASS Algeria neutral cross-group playoff and three-club exchange for two rollovers')
  const jam=await open(jan,{'JAM.1':'detailed'})
  const jamEnd=apply(jam,{type:'advance',through:'2028-07-01'})
  const j=ed(jamEnd,'JAM.1','2026-27')
  assert(j.complete&&j.table.every(r=>r.played===39))
  assert.equal(j.fixtures.filter(f=>f.stage==='title-QF').length,4)
  assert.equal(j.fixtures.filter(f=>f.stage==='title-SF').length,4)
  assert(j.fixtures.filter(f=>f.stage.startsWith('title-')).every(f=>f.neutral))
  assert.equal(j.fixtures.find(f=>f.stage==='title-final').winner,j.champion)
  validate(jamEnd)
  console.log('PASS Jamaica 39-match regular stage and six-team neutral championship')
  const rsa=await open(jan,{'RSA.1':'detailed'})
  assert.equal(rsa.settings['RSA.2'],'background')
  const rsaEnd=apply(rsa,{type:'advance',through:'2028-07-01'})
  for(const season of ['2026-27','2027-28']){
    const top=ed(rsaEnd,'RSA.1',season),lower=ed(rsaEnd,'RSA.2',season)
    assert(top.complete&&lower.complete)
    const games=lower.fixtures.filter(f=>f.stage==='survival-pool')
    assert.equal(games.length,6)
    assert.equal(lower.finalPool.length,3)
    assert(lower.finalPool.every(r=>r.played===4))
    const incumbent=top.table.at(-2).club
    assert(lower.finalPool.some(r=>r.club===incumbent))
    const winner=lower.finalPool[0].club
    const movements=top.movements.filter(m=>m.kind==='relegation')
    assert.equal(movements.length,winner===incumbent?1:2)
    assert.equal(lower.movements.filter(m=>m.kind==='promotion').length,movements.length)
  }
  validate(rsaEnd)
  console.log('PASS South Africa one direct exchange plus three-club survival pool for two rollovers')
  assert(validClub('west-SUI-97b502be13c3a9951564'))
  assert(!validClub('west-SUI-00000000000000000000'))
  const swi=await open(jul,{'SUI.4.1':'detailed'})
  const se=apply(swi,{type:'advance',through:'2028-07-01'})
  const t=ed(se,'SUI.3','2026-27'),groups=[1,2,3].map(i=>ed(se,'SUI.4.'+i,'2026-27'))
  assert(t.complete&&groups.every(e=>e.complete))
  assert(groups.every(e=>e.table.length===16))
  assert.equal(groups.flatMap(e=>e.movements.filter(m=>m.kind==='promotion')).length,2)
  assert.equal(t.movements.filter(m=>m.kind==='relegation').length,2)
  const lie=groups.flatMap(e=>Object.values(e.clubs)).find(c=>c.name==='FC USV Eschen/Mauren')
  assert.equal(lie.association,'LIE')
  validate(se)
  console.log('PASS Swiss July promotion league and three linked fourth-tier groups, cross-border identity')
}finally{globalThis.fetch=fetchOriginal;await server.close()}
