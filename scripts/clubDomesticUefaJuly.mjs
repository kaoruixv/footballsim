import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack,validClub,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {feederCatalogue}=await server.ssrLoadModule('/src/engine/club/feederCatalogue.ts')
  const {finalStandings}=await server.ssrLoadModule('/src/engine/club/domesticSeason.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const code='NIR.3',jul='2026-07-01',jan='2026-01-01'
  const pack=expansionPack(jul,code)
  assert(validatePack(pack,jul,code));assert.equal(Object.keys(pack.clubs).length,12)
  assert(!expansionPack(jan,code))
  assert.equal(generatedEntries(jul,true).filter(e=>e.competition===code).length,1)
  assert(!generatedEntries(jan,true).some(e=>e.competition===code))
  assert(!validClub('r3-NIR.3-invented'))
  assert(!pack.results.length)
  const logos=JSON.parse(readFileSync('src/data/competitionLogos.json'))
  assert(existsSync('public/competition-logos/'+logos[code]))
  for(const start of [jan,jul]){
    const read=c=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json'))
    const packs=['NIR.1','NIR.2'].map(read).concat(start===jul?pack:read(code))
    const settings=Object.fromEntries(packs.map(p=>[p.competition,p.competition===code?'detailed':'background']))
    const selection=resolveSelection({[code]:'detailed'},start)
    assert.equal(selection[code],'detailed');assert.equal(selection['NIR.2'],'background')
    if(start===jul)assert.equal(resolveSelection({'NIR.2':'detailed'},start)[code],'background')
    const initial=create(packs,51,settings,options)
    if(start===jul)assert(!feederCatalogue(initial)[code])
    const end=apply(initial,{type:'advance',through:'2029-07-01'})
    for(const year of [2026,2027,2028]){
      const get=(c,y)=>end.editions.find(e=>e.competition===c&&e.season===y+'-'+String(y+1).slice(-2))
      const e=get(code,year), upper=get('NIR.2',year), next=get(code,year+1), nextUpper=get('NIR.2',year+1)
      assert(e.complete&&upper.complete);assert.equal(e.table.length,12)
      assert(e.table.every(r=>r.played===32))
      assert.equal(e.fixtures.filter(f=>f.stage==='survival').length,2)
      assert.deepEqual(finalStandings(end,code,year),e.table)
      assert.equal(new Set([...e.table.map(r=>r.club),...upper.table.map(r=>r.club)]).size,e.table.length+upper.table.length)
      assert(!e.movements.some(m=>m.kind==='qualification'))
      if(next&&nextUpper)for(const m of e.movements.filter(m=>m.kind==='promotion')){
        assert(nextUpper.table.some(r=>r.club===m.club)&&!next.table.some(r=>r.club===m.club))
      }
    }
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    // Existing July saves with no explicit pack still use their old feeder IDs.
    if(start===jul){
      const legacy= create(packs.slice(0,2),51,{'NIR.1':'background','NIR.2':'background'},options)
      assert.equal(feederCatalogue(legacy)[code][0].length,12)
      assert.equal(Object.keys(legacy.editions.find(e=>e.competition===code).clubs).length,12)
      clubEngine.validate(JSON.parse(JSON.stringify(legacy)),start,legacy.settings)
    }
    console.log('PASS',start,'Conference rollover, qualification isolation, deterministic replay and serialized save')
  }
  const cro='CRO.3',croPack=expansionPack(jul,cro)
  assert(validatePack(croPack,jul,cro));assert.equal(Object.keys(croPack.clubs).length,16)
  assert(!expansionPack(jan,cro));assert(!croPack.results.length)
  assert(existsSync('public/competition-logos/'+logos[cro]))
  const readCro=c=>JSON.parse(readFileSync('club-data/c0-18/'+jul+'/core/'+c+'.json'))
  const croPacks=['CRO.1','CRO.2'].map(readCro).concat(croPack)
  const croSettings=Object.fromEntries(croPacks.map(p=>[p.competition,'background']))
  assert.equal(resolveSelection({[cro]:'detailed'},jul)['CRO.2'],'background')
  const croInitial=create(croPacks,72,croSettings,options)
  const croEnd=apply(croInitial,{type:'advance',through:'2029-07-01'})
  for(const y of [2026,2027,2028]){
    const get=(c,year)=>croEnd.editions.find(e=>e.competition===c&&e.season===year+'-'+String(year+1).slice(-2))
    const e=get(cro,y),upper=get('CRO.2',y),next=get(cro,y+1),nextUpper=get('CRO.2',y+1)
    assert(e.complete&&upper.complete)
    assert.equal(e.table.length,16);assert(e.table.every(r=>r.played===30))
    assert.equal(new Set([...e.table.map(r=>r.club),...upper.table.map(r=>r.club)]).size,32)
    assert.equal(e.fixtures.filter(f=>f.stage==='survival').length,y===2026?0:2)
    assert(e.movements.some(m=>m.kind==='promotion'&&m.club===e.table[0].club))
    assert(!e.movements.some(m=>m.kind==='qualification'))
    if(next&&nextUpper)for(const m of e.movements.filter(m=>m.kind==='promotion')){
      assert(nextUpper.table.some(r=>r.club===m.club)&&!next.table.some(r=>r.club===m.club))
    }
  }
  clubEngine.validate(JSON.parse(JSON.stringify(croEnd)),jul,croSettings)
  assert.deepEqual(apply(apply(croInitial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,croEnd.editions)
  console.log('PASS July Croatia, 3 rollovers, promotion, qualification isolation and save replay')

}finally{await server.close()}
