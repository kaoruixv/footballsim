import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {reserveIdentity}=await server.ssrLoadModule('/src/engine/club/reserveIdentity.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const wings=['BEL.3.ffa','BEL.3.vv'],pool=['BEL.4.ffa','BEL.4.vv-a','BEL.4.vv-b']
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  for(const [id,parent] of Object.entries({'west-BEL-6606b0a0bf5f6d742425':'e6387e79ccb4f43f501f','west-BEL-93e914a87d4bc59777b1':'1a14ae36b2e13d104732','west-BEL-8b239271c69804096802':'01748ee0d43a0ad1446b','west-BEL-fc5d038f25b8f08d434b':'fd358cae8f585a591b88','west-BEL-d51d8b0d32cce11e5e4c':'8a0ec7b1faa99e33a517'}))assert.equal(reserveIdentity(id)?.parent,parent)
  for(const start of ['2026-01-01','2026-07-01']){
    const entries=expansionEntries(start).filter(e=>wings.concat(pool).includes(e.competition));assert.equal(entries.length,5)
    assert.equal(entries.reduce((n,e)=>n+e.teams,0),52)
    const settings=Object.fromEntries(Object.entries(resolveSelection(Object.fromEntries(wings.map(code=>[code,'detailed'])),start)).filter(([c])=>/^BEL\.\d/.test(c)))
    assert(wings.every(c=>settings[c]==='detailed'));assert(pool.every(c=>settings[c]==='database-only'))
    const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
    const ids=packs.flatMap(p=>Object.keys(p.clubs));assert.equal(ids.length,new Set(ids).size)
    const initial=create(packs,17,settings,options)
    if(start==='2026-01-01'){
      assert(wings.every(c=>initial.editions.find(e=>e.competition===c&&e.season==='2025-26')?.deferred))
      assert(pool.every(c=>initial.editions.find(e=>e.competition===c&&e.season==='2025-26')?.deferred))
    }
    const through='2028-07-01', end=apply(initial,{type:'advance',through})
    const at=(state,code,y)=>state.editions.find(e=>e.competition===code&&e.season===`${y}-${String(y+1).slice(-2)}`)
    const memberships=e=>e.table?.map(r=>r.club)??Object.keys(e.clubs)
    const ffa=at(end,wings[0],2026),vv=at(end,wings[1],2026)
    assert.equal(ffa.fixtures.filter(f=>f.stage==='league').length,132)
    assert.equal(ffa.fixtures.filter(f=>f.stage.startsWith('split-')).length,60)
    assert.deepEqual(ffa.splits?.map(g=>g.length),[6,6]);assert.equal(vv.fixtures.length,240)
    assert(ffa.complete&&vv.complete)
    assert(wings.every(c=>at(end,c,2026).movements.length===0),'Unknown licences cannot create promotions')
    assert(pool.every(c=>at(end,c,2026).fixtures.length===0&&at(end,c,2026).movements.length===0),'Candidate pool must not invent fixtures or admissions')
    const replay=apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through});assert.deepEqual(replay.editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    if(start==='2026-07-01') {
      // Test-only confirmed admissions and regional declarations, not real licences.
      const regulations={},regions={}
      for(const c of wings)regulations[c+'/2026-27']={promotionLicensed:memberships(at(end,c,2026)).filter(id=>!reserveIdentity(id))}
      for(const c of pool)regulations[c+'/2026-27']={promotionLicensed:[...Object.keys(at(end,c,2026).clubs)]}
      for(const id of memberships(vv))regions[id]='BEL.4.vv-a'
      regions[vv.table.at(-1).club]='BEL.4.vv-b'
      const last=at(end,'BEL.2',2026).table.slice(-2).map(r=>r.club)
      regions[last[0]]=wings[0];regions[last[1]]=wings[1]
      const licensedStart=create(packs,17,settings,{...options,regulations,regions})
      const licensed=apply(licensedStart,{type:'advance',through:'2027-07-01'})
      for(const code of wings){
        const e=at(licensed,code,2026), moves=e.movements
        assert.equal(moves.filter(m=>m.kind==='promotion'&&m.target==='BEL.2').length,1,code)
        assert.equal(moves.filter(m=>m.kind==='relegation'&&pool.includes(m.target)).length,2,code)
      }
      for(const code of pool)for(const move of at(licensed,code,2026).movements)assert(memberships(at(licensed,move.target,2027)).includes(move.club))
      for(const code of wings)for(const move of at(licensed,code,2026).movements)assert(memberships(at(licensed,move.target,2027)).includes(move.club))
      const next=Object.keys(settings).flatMap(code=>memberships(at(licensed,code,2027)));assert.equal(new Set(next).size,next.length)
      clubEngine.validate(JSON.parse(JSON.stringify(licensed)),start,settings)
      // The cross-wing second place is discretionary, even when a ranked
      // candidate holds a professional licence; require an explicit nomination.
      const singleWing={...regulations,[wings[1]+'/2026-27']:{promotionLicensed:[]}}
      const ffaRanked=memberships(ffa).slice(0,-2).filter(id=>singleWing[wings[0]+'/2026-27'].promotionLicensed.includes(id))
      assert(ffaRanked.length>=2)
      const scenario=regulations=>apply(create(packs,17,settings,{...options,regulations,regions}),{type:'advance',through:'2027-07-01'})
      const proMoves=state=>wings.flatMap(c=>at(state,c,2026).movements.filter(m=>m.kind==='promotion'&&m.target==='BEL.2'))
      assert.equal(proMoves(scenario(singleWing)).length,0)
      const extra=scenario({...singleWing,[wings[0]+'/2026-27']:{...singleWing[wings[0]+'/2026-27'],promotionAdmissions:[ffaRanked[1]]}})
      assert.deepEqual(proMoves(extra).map(m=>m.club),ffaRanked.slice(0,2))
      // An unrelated nomination cannot authorize the actual next candidate.
      assert.equal(proMoves(scenario({...singleWing,[wings[0]+'/2026-27']:{...singleWing[wings[0]+'/2026-27'],promotionAdmissions:[ffaRanked[0]]}})).length,0)
      // Administrative relegation needs a different allocation, and must
      // never be silently treated as the ordinary bottom-of-table exchange.
      const forced=scenario({...regulations,[wings[0]+'/2026-27']:{...regulations[wings[0]+'/2026-27'],forceDown:[ffaRanked[0]]}})
      assert.equal(proMoves(forced).length,0)
      for(const c of [...wings,...pool])assert.equal(at(forced,c,2026).movements.length,0)
      assert(at(forced,wings[0],2026).warnings?.some(w=>w.includes('administrative relegation')))
    }
    console.log('PASS Belgium',start,'FFA split, VV schedule, candidate-only pools, default licence hold, deterministic replay'+(start==='2026-07-01'?', explicit reciprocal admission, discretionary nomination and administrative hold':' and historical opening deferral'))
  }
} finally { await server.close() }
