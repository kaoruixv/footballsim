import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {finalStandings}=await server.ssrLoadModule('/src/engine/club/domesticSeason.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const db=new ClubDatabase(),code='RSA.LeagueCup',jan='2026-01-01',jul='2026-07-01'
  const ed=(s,c,season)=>s.editions.find(e=>e.competition===c&&e.season===season)
  for(const start of [jan,jul]){
    assert(generatedEntries(start,true).some(e=>e.competition===code))
    assert(!generatedEntries(start,false).some(e=>e.competition===code))
    const selection=resolveSelection({'RSA.1':'detailed','ANG.1':'background',...(start===jan?{'TAN.1':'background'}:{})},start)
    assert.equal(selection[code],'background')
    assert(!resolveSelection({'UEFA.cl':'background'},start)[code])
    const packs=await db.load(start,selection)
    const initial=create(packs,73,selection,opts)
    const end=apply(initial,{type:'advance',through:'2029-06-30'})
    const anchors=start===jul?['2026-27','2027-28','2028-29']:['2027-28','2028-29']
    if(start===jan){for(const season of ['2025-26','2026-27']){const e=ed(end,code,season);assert(e.deferred&&!e.champion&&!e.fixtures.length)}}
    for(const season of anchors){
      const e=ed(end,code,season);assert(e.complete&&e.champion)
      const league=ed(end,'RSA.1',season)
      const prevYear=Number(season.slice(0,4))-1,prior=ed(end,'RSA.1',prevYear+'-'+String(prevYear+1).slice(-2))
      const seeds=start===jul&&season==='2026-27' ? ['Orlando Pirates','Mamelodi Sundowns','Kaizer Chiefs','AmaZulu','Sekhukhune United','Golden Arrows','Polokwane City','Durban City'].map(n=>Object.values(league.clubs).find(c=>c.name===n).id):prior.table.slice(0,8).map(r=>r.club)
      const first=e.fixtures.filter(f=>f.stage==='R16');assert.equal(first.length,8)
      assert.equal(new Set(first.flatMap(f=>[f.home,f.away])).size,16)
      assert(first.every(f=>seeds.includes(f.home)!==seeds.includes(f.away)))
      assert(e.fixtures.every(f=>f.leg===1&&f.score&&f.date>=start))
      assert.deepEqual(['QF','SF','final'].map(stage=>e.fixtures.filter(f=>f.stage===stage).length),[4,2,1])
      assert.equal(e.fixtures.find(f=>f.stage==='final').winner,e.champion)
      assert(e.fixtures.find(f=>f.stage==='final').neutral)
    }
    for(const host of start===jan?['ANG','TAN']:['ANG']){
      const e=ed(end,host+'.1','2027-28');assert(e.complete&&e.champion&&e.table.length===16)
      assert(e.table.every(r=>r.played===30));assert(e.fixtures.every(f=>f.source!=='historical'))
      assert(!e.movements.length);assert.deepEqual(finalStandings(end,host+'.1',2027),e.table)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2028-06-30'}),{type:'advance',through:'2029-06-30'}).editions,end.editions)
    console.log('PASS',start,'CAF reviewed fields, cup seeding, rollover, no invented history, qualification standings and save replay')
  }
}finally{globalThis.fetch=original;await server.close()}
