import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const states=JSON.parse(readFileSync('src/engine/club/austriaStates161.json'))
  const start='2026-07-01'
  const added=expansionEntries(start).filter(e=>/^AUT\.[34]\./.test(e.competition)).sort((a,b)=>a.competition.localeCompare(b.competition))
  assert.equal(added.length,13)
  assert.deepEqual(added.map(e=>e.teams),[15,16,16,16,16,16,16,16,16,16,16,14,16])
  for(const {competition:c} of added){
    assert.equal(generatedEntries(start,true).filter(e=>e.competition===c).length,1)
    assert(!expansionPack('2026-01-01',c))
    const p=validatePack(expansionPack(start,c),start,c)
    assert.equal(p.status,'retrospective_membership_only')
    assert.equal(p.results.length,0)
    assert(Object.keys(p.clubs).every(id=>states[id]))
  }
  const requested=Object.fromEntries(added.map(e=>[e.competition,'background']))
  const settings=Object.fromEntries(Object.entries(resolveSelection(requested,start)).filter(([c])=>/^AUT\.[1-4](?:\.|$)/.test(c)))
  assert(added.every(e=>settings[e.competition]==='background'))
  const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
  const all=packs.flatMap(p=>Object.keys(p.clubs))
  assert.equal(new Set(all).size,all.length)
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  const initial=create(packs,73,settings,options)
  const end=apply(initial,{type:'advance',through:'2028-07-01'})
  const edition=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===`${y}-${String(y+1).slice(-2)}`)
  for(const y of [2026,2027]){
    const south=edition('AUT.3.sud',y)
    assert(south.complete,'Southern season incomplete '+y+' '+south.warnings)
    for(const stage of ['autumn-karnten','autumn-steiermark','championship','retention']){
      assert.equal(south.fixtures.filter(f=>f.stage===stage).length,56,stage+' double round-robin')
      assert.equal(south.phaseTables[stage].length,8)
      assert(south.phaseTables[stage].every(r=>r.played===14))
    }
    const title=south.phaseTables.championship,retention=south.phaseTables.retention
    const autumn=[south.phaseTables['autumn-karnten'],south.phaseTables['autumn-steiermark']]
    assert.deepEqual(title.map(r=>r.club).sort(),autumn.flatMap(rows=>rows.slice(0,4).map(r=>r.club)).sort())
    assert.deepEqual(retention.map(r=>r.club).sort(),autumn.flatMap(rows=>rows.slice(4).map(r=>r.club)).sort())
    assert(title.every(r=>r.points===3*r.won+r.drawn))
    assert(retention.every(r=>r.points===3*r.won+r.drawn+Math.floor(autumn.flat().find(a=>a.club===r.club).points/2)))
    const groups=added.filter(e=>e.competition.startsWith('AUT.3.')).map(e=>edition(e.competition,y))
    const final=groups.flatMap(g=>g.fixtures.filter(f=>f.stage==='regional-final'))
    assert.equal(final.length,4,'Two two-leg regional playoffs')
    const upper=edition('AUT.2',y)
    const up=groups.flatMap(g=>g.movements.filter(m=>m.kind==='promotion'&&m.target==='AUT.2'))
    const down=upper.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith('AUT.3.'))
    assert.equal(up.length,2,JSON.stringify({warnings:[upper,...groups].map(g=>[g.competition,g.warnings]),fields:[upper,...groups].map(g=>[g.competition,g.table?.length])}));assert.equal(down.length,2)
    assert.deepEqual(up.map(m=>m.club).sort(),final.filter(f=>f.leg===2).map(f=>f.winner).sort())
    for(const m of down)assert(({ 'AUT.3.ost':['burgenland','noe','wien'],'AUT.3.nord':['ooe','salzburg'],'AUT.3.sud':['karnten','steiermark'],'AUT.3.west':['tirol','vorarlberg'] })[m.target].includes(states[m.club]))
    const low=added.filter(e=>e.competition.startsWith('AUT.4.')).map(e=>edition(e.competition,y))
    const stateUp=low.flatMap(g=>g.movements.filter(m=>m.kind==='promotion'&&m.target.startsWith('AUT.3.')))
    const stateDown=groups.flatMap(g=>g.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith('AUT.4.')))
    for(const state of ['karnten','steiermark']){
      assert(stateDown.some(m=>m.club===retention.slice().reverse().find(r=>states[r.club]===state).club&&m.target==='AUT.4.'+state))
      assert(stateUp.some(m=>m.target==='AUT.3.sud'&&states[m.club]===state))
    }
    for(const move of [...up,...down,...stateUp,...stateDown])assert(edition(move.target,y+1)?.table?.some(r=>r.club===move.club)??!!edition(move.target,y+1)?.clubs[move.club],JSON.stringify(move))
    const next=end.editions.filter(e=>Object.hasOwn(settings,e.competition)&&e.season===`${y+1}-${String(y+2).slice(-2)}`).flatMap(e=>e.table?.map(r=>r.club)??Object.keys(e.clubs))
    assert.equal(new Set(next).size,next.length,'Duplicate rollover membership '+y)
    console.log('PASS Austria '+y+': '+up.length+' professional promotions; '+stateUp.length+' state promotions; Süd two phases and quota.')
  }
  const replay=apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'})
  assert.deepEqual(replay.editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS 13 restored July fields, 205 reused clubs, deterministic two-season replay')
}finally{await server.close()}
