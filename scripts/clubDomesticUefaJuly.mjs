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
  const priors=JSON.parse(readFileSync('src/engine/club/uefaOpeningPriors.json'))
  const {openingRatingSettlement}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  let priorsChecked=0
  for(const [league,ids] of Object.entries(priors)){
    const p=expansionPack(jul,league)
    const opening=openingRatingSettlement({start:jul,packs:[p],settings:{[league]:'background'},seed:42,options:{...options,eloPolicy:'half-year-v8'}})
    for(const [id,value] of Object.entries(ids)){
      assert.equal(p.clubs[id].estimate,value)
      assert.equal(p.clubs[id].expansionPrior,'peer-v1')
      assert.equal(opening.changes[id].before,value)
      priorsChecked++
    }
  }
  assert.equal(priorsChecked,63)
  console.log('PASS 63 dated I2 prior-only openings (41 playable, 22 feeder)')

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

  // The three SFZ groups can play, but no future licence, reserve admission
  // or vacancy award has been approved for the simulated winners.
  const slovak=['SVK.3.zapad','SVK.3.stred','SVK.3.vychod']
  const requested=resolveSelection({[slovak[0]]:'detailed'},jul)
  assert.equal(requested[slovak[0]],'detailed')
  assert.equal(requested['SVK.2'],'background')
  const slovakPacks=['SVK.1','SVK.2'].map(readCro).concat(slovak.map(code=>{
    const pack=expansionPack(jul,code)
    assert(validatePack(pack,jul,code))
    assert.equal(expansionPack(jan,code),undefined)
    assert.equal(pack.results.length,0)
    assert.notEqual(requested[code],'database-only')
    assert(requested[code])
    return pack
  }))
  const slovakSettings=Object.fromEntries(slovakPacks.map(p=>[p.competition,requested[p.competition]]))
  const slovakStart=create(slovakPacks,37,slovakSettings,options)
  const slovakEnd=apply(slovakStart,{type:'advance',through:'2029-07-01'})
  for(const [i,code] of slovak.entries()){
    const size=[16,14,14][i]
    const original=Object.keys(expansionPack(jul,code).clubs).sort()
    assert.equal(original.length,size)
    for(const year of ['2026-27','2027-28','2028-29']){
      const group=slovakEnd.editions.find(e=>e.competition===code&&e.season===year)
      assert(group.complete)
      assert.deepEqual(group.table.map(r=>r.club).sort(),original)
      assert(group.table.every(r=>r.played===2*(size-1)))
      assert.equal(group.movements.length,0)
    }
  }
  clubEngine.validate(JSON.parse(JSON.stringify(slovakEnd)),jul,slovakSettings)
  assert.deepEqual(apply(apply(slovakStart,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,slovakEnd.editions)
  console.log('PASS Slovakia 16/14/14, three seasons, admission hold and save replay')

  const {czechGroups,czechRegion}=await server.ssrLoadModule('/src/engine/club/czechJuly.ts')
  const readCze=c=>JSON.parse(readFileSync('club-data/c0-18/'+jul+'/core/'+c+'.json'))
  const czePacks=['CZE.1','CZE.2'].map(readCze).concat(czechGroups.map(code=>{
    const pack=expansionPack(jul,code)
    assert(validatePack(pack,jul,code));assert(!pack.results.length)
    assert(!expansionPack(jan,code));assert(existsSync('public/competition-logos/'+logos[code]))
    return pack
  }))
  assert.deepEqual(czePacks.slice(2).map(p=>Object.keys(p.clubs).length),[16,16,18])
  const selected=resolveSelection({'CZE.3.msfl':'detailed'},jul)
  assert(czechGroups.every(code=>selected[code]!=='database-only'))
  const czeSettings=Object.fromEntries(czePacks.map(p=>[p.competition,'background']))
  assert(czePacks.every(p=>Object.keys(p.clubs).every(id=>czechRegion({packs:czePacks},id))))
  const czeOptions={...options,eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  for(const seed of [21,73]){
    const initial=create(czePacks,seed,czeSettings,czeOptions)
    const end=apply(initial,{type:'advance',through:'2029-07-01'})
    for(const year of [2026,2027,2028]){
      const get=(c,y)=>end.editions.find(e=>e.competition===c&&e.season===y+'-'+String(y+1).slice(-2))
      const groups=czechGroups.map(code=>get(code,year))
      const upper=get('CZE.2',year)
      assert(groups.every(e=>e.complete));assert(upper.complete)
      const ids=groups.flatMap(e=>e.table.map(r=>r.club))
      assert.equal(ids.length,50);assert.equal(new Set([...ids,...upper.table.map(r=>r.club)]).size,66)
      for(const e of groups){
        assert(e.table.every(r=>r.played===2*(e.table.length-1)))
        assert(e.table.every(r=>czechRegion({packs:czePacks},r.club)===(e.competition==='CZE.3.msfl'?'moravia':'bohemia')))
        assert(!e.movements.some(m=>m.kind==='qualification'))
        assert(!e.movements.some(m=>m.kind==='promotion'&&e.clubs[m.club].name==='Slavia Praha C'))
      }
      assert.equal(groups.flatMap(e=>e.fixtures.filter(f=>f.stage==='regional-final')).length,2)
      assert.equal(groups.flatMap(e=>e.movements.filter(m=>m.kind==='promotion')).length,2)
      assert.equal(upper.movements.filter(m=>m.kind==='relegation').length,2)
      for(const m of upper.movements.filter(m=>m.kind==='relegation')){
        assert.equal(czechRegion({packs:czePacks},m.club),m.target==='CZE.3.msfl'?'moravia':'bohemia')
      }
      if(year<2028)for(const e of groups)for(const m of e.movements.filter(m=>m.kind==='promotion')){
        assert(get('CZE.2',year+1).table.some(r=>r.club===m.club))
      }
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),jul,czeSettings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
    console.log('PASS Czechia',seed,'three seasons, regional allocation, shared tie, senior qualification and save replay')
  }

}finally{await server.close()}
