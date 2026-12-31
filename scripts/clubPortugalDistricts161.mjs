import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {portugalDistrict,portugalDistrictCodes}=await server.ssrLoadModule('/src/engine/club/portugalDistrict161.ts')
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  const upper=['POR.4.a','POR.4.b','POR.4.c','POR.4.d']
  for(const start of ['2026-01-01','2026-07-01']){
    const pools=expansionEntries(start).filter(e=>portugalDistrictCodes.includes(e.competition))
    assert.equal(pools.length,20);assert.equal(pools.reduce((n,e)=>n+e.teams,0),25)
    const settings=Object.fromEntries(Object.entries(resolveSelection({'POR.4.a':'detailed'},start)).filter(([c])=>/^POR\.\d/.test(c)))
    for(const c of portugalDistrictCodes)assert.equal(settings[c],'database-only')
    const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
    const ids=packs.flatMap(p=>Object.keys(p.clubs))
    assert.equal(ids.length,new Set(ids).size)
    assert(ids.every(id=>portugalDistrict(id)),'Every dated playable and candidate ID needs an association district')
    const season='2026-27',next='2027-28'
    const regulation=Object.fromEntries(pools.map(p=>{
      const id=p.members[0].id
      return [p.competition+'/'+season,{feederEntrants:[id],promotionLicensed:[id]}]
    }))
    // All positive nominations below are explicit synthetic QA decisions,
    // NOT actual FPF licences or results. Production defaults contain none.
    const run=regulations=>apply(create(packs,73,settings,{...options,regulations}),{type:'advance',through:'2027-07-01'})
    const get=(state,c,year)=>state.editions.find(e=>e.competition===c&&e.season===year)
    for(const mode of ['none','missing-license','wrong-district']){
      const regs=mode==='none'?{}:structuredClone(regulation)
      if(mode==='missing-license')delete regs['POR.5.acores/'+season].promotionLicensed
      if(mode==='wrong-district')regs['POR.5.acores/'+season]=regs['POR.5.algarve/'+season]
      const held=run(regs)
      assert.equal(upper.flatMap(c=>get(held,c,season).movements).filter(m=>m.target.startsWith('POR.5.')).length,0)
      assert.equal(upper.flatMap(c=>get(held,c,next).table).length,56)
      assert(upper.every(c=>get(held,c,season).warnings.some(w=>w.includes('Portugal district exchange held'))))
    }
    const state=run(regulation)
    const down=upper.flatMap(c=>get(state,c,season).movements.filter(m=>m.target.startsWith('POR.5.')))
    const up=portugalDistrictCodes.flatMap(c=>get(state,c,season).movements.filter(m=>upper.includes(m.target)))
    assert.equal(up.length,20,JSON.stringify(upper.map(c=>get(state,c,season).warnings)))
    assert.equal(down.length,12)
    for(const m of down){
      assert.equal(m.target,'POR.5.'+portugalDistrict(m.club))
      assert(get(state,m.target,next).clubs[m.club])
    }
    for(const m of up)assert(get(state,m.target,next).table.some(r=>r.club===m.club))
    assert(upper.every(c=>get(state,c,next).table.length===16))
    const newIds=Object.keys(settings).flatMap(c=>{
      const e=get(state,c,next);return e?.table?.map(r=>r.club)??Object.keys(e?.clubs??{})
    })
    assert.equal(newIds.length,new Set(newIds).size)
    const replay=apply(apply(create(packs,73,settings,{...options,regulations:regulation}),{type:'advance',through:'2027-01-01'}),{type:'advance',through:'2027-07-01'})
    assert.deepEqual(state.editions,replay.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(state)),start,settings)
    const after=apply(state,{type:'advance',through:'2028-07-01'})
    assert(upper.every(c=>get(after,c,next).table.length===16))
    assert(upper.every(c=>get(after,c,next).movements.length===0))
    console.log('PASS Portugal explicit district admissions',start,'20 nominations, 12 exact-district relegations, 64-field transition; no default licence inference, deterministic replay')
  }
}finally{await server.close()}
