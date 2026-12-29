import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFile} from 'node:fs/promises'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {ClubDatabase,validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const archive=JSON.parse(await readFile('research/conmebol/archive.json','utf8'))
  const known=archive.memberships.filter(m=>m.competition_id==='conmebol_bra3').map(m=>m.club_id).sort()
  assert.equal(known.length,20)
  for(const start of ['2026-01-01','2026-07-01'])for(const level of ['detailed','database-only']){
    const settings=resolveSelection({'BRA.1':'background','BRA.2':level},start)
    assert.equal(settings['BRA.3'],'database-only')
    assert.equal(settings['BRA.2'],level)
    const packs=await db.load(start,settings)
    const c=packs.find(p=>p.competition==='BRA.3')
    assert(validatePack(c,start,'BRA.3'))
    assert.deepEqual(Object.keys(c.clubs).sort(),known)
    assert.equal(c.results.length,0)
    const initial=create(packs,625,settings,opts)
    const end=apply(initial,{type:'advance',through:'2028-12-31'})
    const edition=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===String(y))
    if(start==='2026-07-01'){
      assert(edition('BRA.3',2026).deferred)
      assert.equal(edition('BRA.3',2026).movements.length,0)
      assert.equal(edition('BRA.2',2026).movements.filter(m=>m.target==='BRA.3').length,0)
    }
    const first=start==='2026-01-01'?2026:2027
    for(let y=first;y<=2027;y++){
      const b=edition('BRA.2',y),c=edition('BRA.3',y)
      const nextB=edition('BRA.2',y+1),nextC=edition('BRA.3',y+1),nextA=edition('BRA.1',y+1)
      assert(b.complete&&c.complete)
      assert.equal(c.fixtures.length,0)
      assert.equal(c.table,undefined);assert.equal(c.champion,undefined)
      const up=c.movements.filter(m=>m.kind==='promotion'&&m.target==='BRA.2').map(m=>m.club)
      const down=b.movements.filter(m=>m.kind==='relegation'&&m.target==='BRA.3').map(m=>m.club)
      assert.equal(up.length,4);assert.equal(down.length,4)
      assert(up.every(id=>c.clubs[id]&&nextB.clubs[id]&&!nextC.clubs[id]))
      assert(down.every(id=>b.clubs[id]&&nextC.clubs[id]&&!nextB.clubs[id]))
      const ids=[...Object.keys(nextA.clubs),...Object.keys(nextB.clubs),...Object.keys(nextC.clubs)]
      assert.equal(ids.length,60);assert.equal(new Set(ids).size,60)
      for(const next of [nextA,nextB,nextC])assert.equal(Object.keys(next.clubs).length,20)
      if(level!=='database-only')assert.deepEqual(down.slice().sort(),b.table.slice(-4).map(r=>r.club).sort())
      else assert.equal(b.fixtures.length,0)
    }
    // A rebuild must preserve the same final movements and fields.
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    console.log('PASS Brazil B–C exchange and identity conservation',start,level)
  }
  // Existing saves do not gain an unselected Série C or new movements.
  const start='2026-01-01',settings={'BRA.1':'background','BRA.2':'background'}
  const legacy=create(await db.load(start,settings),625,settings,opts)
  const end=apply(legacy,{type:'advance',through:'2027-12-31'})
  assert(!end.editions.some(e=>e.competition==='BRA.3'||e.movements.some(m=>m.target==='BRA.3')))
  clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  console.log('PASS Brazil pre-feeder pack replay remains closed at B')
}finally{await server.close()}
