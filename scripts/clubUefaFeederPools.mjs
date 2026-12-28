import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {create,apply,defaultDomesticVersion,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {expansionPack,isFeederOnly}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const start='2026-07-01'
  for(const [upper,codes] of [['MDA.2.a',['MDA.3']],['CZE.3.a',['CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f']]]){
    const settings=resolveSelection({[upper]:'detailed',...Object.fromEntries(codes.map(c=>[c,'detailed']))},start)
    for(const code of codes){
      assert(isFeederOnly(code))
      assert.equal(settings[code],'database-only')
      assert.equal(Object.keys(expansionPack(start,code).clubs).length,16)
      assert.equal(expansionPack('2026-01-01',code),undefined)
    }
    for(const code of Object.keys(settings))if(!/^\w{3}\.\d/.test(code))delete settings[code]
    const packs=Object.keys(settings).map(code=>expansionPack(start,code)??JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+code+'.json')))
    assert(packs.every(p=>validatePack(p,start,p.competition)))
    if(codes.includes('MDA.3'))assert(packs.find(p=>p.competition==='MDA.3').clubs['5d81be83dd034791ba9d'])
    const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
    const initial=create(packs,73,settings,options)
    const end=apply(initial,{type:'advance',through:'2029-07-01'})
    for(const c of codes){
      const editions=end.editions.filter(e=>e.competition===c)
      assert(editions.length>=3)
      for(const e of editions){
        assert.equal(Object.keys(e.clubs).length,16)
        assert.equal(e.fixtures.length,0)
        assert(!e.champion)
        assert.equal(e.movements.length,0)
      }
    }
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    console.log('PASS',upper,'verified database-only fields, no fabricated promotion, three-season save replay')
  }
}finally{await server.close()}
