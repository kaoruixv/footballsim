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
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  const codeSettings=(requested,start)=>Object.fromEntries(Object.entries(resolveSelection(requested,start)).filter(([c])=>/^AUT\.[1-4](?:\.|$)/.test(c)))
  const packList=(settings,start)=>Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json')),start,c))
  const season=(y)=>y+'-'+String(y+1).slice(-2)
  const edition=(end,code,y)=>end.editions.find(e=>e.competition===code&&e.season===season(y))
  for(const start of ['2026-01-01','2026-07-01']){
    const jan=start==='2026-01-01'
    const added=expansionEntries(start).filter(e=>/^AUT\.[34]\./.test(e.competition)).sort((a,b)=>a.competition.localeCompare(b.competition))
    assert.deepEqual(added.map(e=>e.teams),[...(jan?[]:[15,16,16,16]),...Array(9).fill(3)])
    assert(!generatedEntries(start,true).some(e=>/^AUT\.4\.[^.]+$/.test(e.competition)))
    for(const {competition:c} of added){
      assert.equal(generatedEntries(start,true).filter(e=>e.competition===c).length,1)
      const p=validatePack(expansionPack(start,c),start,c)
      assert.equal(p.status,'retrospective_membership_only')
      assert.equal(p.results.length,0)
      assert(Object.keys(p.clubs).every(id=>states[id]))
    }
    const requested=Object.fromEntries(added.map(e=>[e.competition,'detailed']))
    requested[jan?'AUT.3.mitte':'AUT.3.sud']='background'
    const settings=codeSettings(requested,start)
    const packs=packList(settings,start),poolPacks=packs.filter(p=>p.tier===4)
    assert.equal(poolPacks.length,9);assert.equal(poolPacks.flatMap(p=>Object.keys(p.clubs)).length,27)
    assert(poolPacks.every(p=>settings[p.competition]==='database-only'))
    assert(!Object.keys(settings).some(c=>/^AUT\.4\.[^.]+$/.test(c)))
    const all=packs.flatMap(p=>Object.keys(p.clubs))
    assert.equal(new Set(all).size,all.length)
    const initial=create(packs,73,settings,options),end=apply(initial,{type:'advance',through:'2028-07-01'})
    if(jan)assert(poolPacks.every(p=>edition(end,p.competition,2025).deferred&&!edition(end,p.competition,2025).movements.length))
    const regionMap=jan?{'AUT.3.ost':['burgenland','noe','wien'],'AUT.3.mitte':['ooe','karnten','steiermark'],'AUT.3.west':['salzburg','tirol','vorarlberg']}:
      {'AUT.3.ost':['burgenland','noe','wien'],'AUT.3.nord':['ooe','salzburg'],'AUT.3.sud':['karnten','steiermark'],'AUT.3.west':['tirol','vorarlberg']}
    for(const y of [2026,2027]){
      const groups=Object.keys(regionMap).map(c=>edition(end,c,y))
      const low=poolPacks.map(p=>edition(end,p.competition,y))
      const upper=edition(end,'AUT.2',y)
      const up=groups.flatMap(g=>g.movements.filter(m=>m.kind==='promotion'&&m.target==='AUT.2'))
      const down=upper.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith('AUT.3.'))
      assert.equal(up.length,jan?3:2,JSON.stringify([upper,...groups].map(g=>[g.competition,g.warnings])))
      assert.equal(down.length,up.length)
      for(const m of down)assert(regionMap[m.target].includes(states[m.club]))
      const stateUp=low.flatMap(g=>g.movements.filter(m=>m.kind==='promotion'&&m.target.startsWith('AUT.3.')))
      const stateDown=groups.flatMap(g=>g.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith('AUT.4.pool.')))
      assert(low.every(e=>!e.fixtures.length&&!e.table&&!e.champion))
      if(jan){assert.equal(stateUp.length,9);assert.equal(stateDown.length,9)}
      else{
        const south=edition(end,'AUT.3.sud',y)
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
        const final=groups.flatMap(g=>g.fixtures.filter(f=>f.stage==='regional-final'))
        assert.equal(final.length,4)
        assert.deepEqual(up.map(m=>m.club).sort(),final.filter(f=>f.leg===2).map(f=>f.winner).sort())
        for(const state of ['karnten','steiermark']){
          assert(stateDown.some(m=>m.club===retention.slice().reverse().find(r=>states[r.club]===state).club&&m.target==='AUT.4.pool.'+state))
          assert(stateUp.some(m=>m.target==='AUT.3.sud'&&states[m.club]===state))
        }
        for(const code of ['AUT.3.sud','AUT.3.nord','AUT.3.west']){
          const next=edition(end,code,y+1)
          assert(regionMap[code].every(st=>next.table.filter(r=>states[r.club]===st).length===8),code+' next state quota')
        }
      }
      for(const e of low){
        assert(Object.keys(e.clubs).every(id=>states[id]===e.competition.split('.').at(-1)))
        for(const m of e.movements)assert(regionMap[m.target].includes(states[m.club]))
      }
      for(const m of stateDown)assert.equal(m.target,'AUT.4.pool.'+states[m.club])
      for(const move of [...up,...down,...stateUp,...stateDown])assert(edition(end,move.target,y+1)?.table?.some(r=>r.club===move.club)??!!edition(end,move.target,y+1)?.clubs[move.club],JSON.stringify(move))
      const next=end.editions.filter(e=>Object.hasOwn(settings,e.competition)&&e.season===season(y+1)).flatMap(e=>e.table?.map(r=>r.club)??Object.keys(e.clubs))
      assert.equal(new Set(next).size,next.length,'Duplicate rollover membership '+y)
      assert.deepEqual(next.slice().sort(),all.slice().sort(),'Club identity lost or introduced during rollover '+y)
      console.log('PASS Austria '+start+' '+y+': '+up.length+' professional promotions; '+stateUp.length+' state promotions, '+stateDown.length+' demotions; state-only pools.')
    }
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'}).editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  }
  // Older full state-league saves remain readable, but new inventory excludes them.
  const start='2026-07-01'
  const archived=Object.keys(JSON.parse(readFileSync('src/engine/club/depthWestAustria.json'))[start]).filter(c=>/^AUT\.4\.[^.]+$/.test(c))
  assert.equal(archived.length,9);assert.equal(archived.flatMap(c=>Object.keys(expansionPack(start,c).clubs)).length,142)
  const archivedSettings=codeSettings(Object.fromEntries(archived.map(c=>[c,'background'])),start)
  assert(archived.every(c=>archivedSettings[c]==='background')&&!Object.keys(archivedSettings).some(c=>c.startsWith('AUT.4.pool.')))
  const archivedPacks=packList(archivedSettings,start)
  const aend=apply(create(archivedPacks,73,archivedSettings,options),{type:'advance',through:'2027-07-01'})
  assert(archived.every(c=>edition(aend,c,2026)?.fixtures.length>0))
  console.log('PASS full legacy AUT.4 archived packs remain playable on replay; new launches capped at T3')
}finally{await server.close()}
