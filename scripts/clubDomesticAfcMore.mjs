import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const originalFetch=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try {
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion,leaguePhases}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {expansionPack,expansionRules}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const jan='2026-01-01',jul='2026-07-01'
  const db=new ClubDatabase()
  const open=async(start,codes)=>{
    const settings=resolveSelection(codes,start)
    return create(await db.load(start,settings),41,settings,opts)
  }
  const ed=(s,c,y)=>s.editions.find(e=>e.competition===c&&e.season===y)
  const done=async(start,codes)=>apply(await open(start,codes),{type:'advance',through:'2029-07-01'})
  const first=await done(jan,{'SGP.1':'detailed','HKG.1':'detailed','JOR.1':'detailed','MAS.1':'detailed','VIE.2':'detailed','IDN.2.1':'detailed'})
  for(const [code,n,played] of [['SGP.1',8,21],['HKG.1',10,22],['JOR.1',10,27],['MAS.1',13,24],['VIE.1',14,26],['VIE.2',12,22],['IDN.1',18,34],['IDN.2.1',10,27],['IDN.2.2',10,27]]){
    assert(ed(first,code,'2025-26').deferred,code)
    for(const y of ['2026-27','2027-28','2028-29']){
      const e=ed(first,code,y)
      assert(e.complete&&e.table.length===n&&e.table.every(r=>r.played===played),code+' '+y)
      assert(e.fixtures.every(f=>f.date>=first.start))
    }
  }
  const mas=ed(first,'MAS.1','2026-27')
  assert(Object.values(mas.clubs).some(c=>c.name==='DPMM'&&c.association==='BRU'))
  for(const y of ['2026-27','2027-28']){
    const groups=['IDN.2.1','IDN.2.2'].map(c=>ed(first,c,y))
    assert.equal(groups.flatMap(e=>e.movements).filter(m=>m.target==='IDN.1').length,3)
    assert.equal(groups.flatMap(e=>e.fixtures).filter(f=>f.stage==='afc-regional-promotion').length,1)
    for(const e of groups){
      const phase=e.phaseTables.league
      assert.equal(e.fixtures.filter(f=>f.stage==='third-pass').length,45)
      phase.forEach((r,i)=>assert.equal(e.fixtures.filter(f=>f.stage==='third-pass'&&f.home===r.club).length,i<5?5:4))
    }
    const v=ed(first,'VIE.2',y)
    assert.equal(v.movements.filter(m=>m.target==='VIE.1').length,2)
    assert(v.movements.every(m=>!['Ho Chi Minh City Youth','PVF-CAND B'].includes(v.clubs[m.club].name)))
  }
  clubEngine.validate(JSON.parse(JSON.stringify(first)),first.start,first.settings)
  console.log('PASS January six AFC associations, triple leagues, group promotion, Vietnam eligibility and saves')
  const west=await done(jan,{'IRN.2':'detailed','IRQ.2':'detailed'})
  for(const [code,n] of [['IRN.1',16],['IRN.2',18],['IRQ.1',20],['IRQ.2',20]]){
    assert(ed(west,code,'2025-26').deferred,code)
    for(const year of ['2026-27','2027-28','2028-29']){
      const e=ed(west,code,year)
      assert(e.complete&&e.table.length===n&&e.table.every(r=>r.played===2*(n-1)),code+' '+year)
    }
  }
  for(const y of ['2026-27','2027-28']){
    const ir=ed(west,'IRN.2',y),iq=ed(west,'IRQ.2',y)
    assert.equal(ir.movements.filter(m=>m.target==='IRN.1').length,2)
    const n=iq.movements.filter(m=>m.target==='IRQ.1').length
    assert(n===2||n===3)
    assert.equal(iq.fixtures.filter(f=>f.stage==='ladder-1').length,1)
    assert.equal(iq.fixtures.filter(f=>f.stage==='survival').length,2)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(west)),west.start,west.settings)
  const iraqJuly=await done(jul,{'IRQ.1':'detailed'})
  const iraqOpening=ed(iraqJuly,'IRQ.1','2026-27')
  assert(iraqOpening.complete&&iraqOpening.table.length===20)
  for(const name of ['Karbala','Al-Jolan','Ghaz Al-Shamal']) assert(Object.values(iraqOpening.clubs).some(c=>c.name===name))
  assert(expansionPack(jul,'IRQ.2')&&!expansionPack(jul,'IRN.1'))
  const iraqBoth=await done(jul,{'IRQ.2':'detailed'})
  for(const y of ['2026-27','2027-28','2028-29']){
    const e=ed(iraqBoth,'IRQ.2',y)
    assert(e.complete&&e.table.length===20&&e.table.every(r=>r.played===38))
    const f=e.fixtures.find(f=>f.stage==='ladder-1')
    assert(f.neutral&&f.drawWinner===e.table[2].club&&!f.noExtraTime)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(iraqBoth)),iraqBoth.start,iraqBoth.settings)
  clubEngine.validate(JSON.parse(JSON.stringify(iraqJuly)),iraqJuly.start,iraqJuly.settings)
  console.log('PASS Iran and Iraq league fields, promotion ladder, both-anchor cutoff and saves')

  for(const start of [jan,jul]){
    const state=await done(start,{'KSA.3.1':'detailed'})
    for(const y of ['2026-27','2027-28','2028-29']){
      const groups=['KSA.3.1','KSA.3.2'].map(c=>ed(state,c,y))
      assert(groups.every(e=>e.complete&&e.table.length===16&&e.table.every(r=>r.played===30)))
      const promoted=groups.flatMap(e=>e.movements).filter(m=>m.target==='KSA.2')
      assert.equal(promoted.length,3)
      assert.equal(new Set(promoted.map(m=>m.club)).size,3)
      assert.equal(groups.flatMap(e=>e.fixtures).filter(f=>f.stage==='afc-regional-SF').length,2)
      const upper=ed(state,'KSA.2',y)
      assert.equal(upper.movements.filter(m=>m.target.startsWith('KSA.3')).length,3)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
  }
  console.log('PASS Saudi both-anchor two-group promotion and multi-season balance')
  for(const start of [jan,jul]){
    const s=await done(start,{'KSA.Cup':'detailed'})
    const opening=ed(s,'KSA.Cup',start===jan?'2025-26':'2026-27')
    assert(opening.complete&&opening.champion)
    assert.equal(opening.fixtures.length,start===jan?3:31)
    assert.equal(opening.fixtures.filter(f=>f.publishedPairing).length,start===jan?2:16)
    assert(opening.fixtures.every(f=>f.date>=s.start))
    for(const year of ['2027-28','2028-29']){
      const cup=ed(s,'KSA.Cup',year)
      assert(cup.complete&&cup.champion&&cup.fixtures.length===31)
      const previousYear=year==='2027-28'?'2026-27':'2027-28'
      const a=ed(s,'KSA.1',previousYear).table.map(r=>r.club)
      const b=ed(s,'KSA.2',previousYear).table.map(r=>r.club)
      const top=new Set([...a.slice(0,15),b[0]])
      assert(cup.fixtures.filter(f=>f.stage==='R32').every(f=>!top.has(f.home)&&top.has(f.away)))
    }
    clubEngine.validate(JSON.parse(JSON.stringify(s)),s.start,s.settings)
  }
  console.log('PASS Saudi King Cup both opening draws, pot rule, future rollover and saves')
  for(const start of [jan,jul]){
    const state=await done(start,{'KSA.Supercup':'detailed','KSA.Cup':'background'})
    if(start===jul){
      const first=ed(state,'KSA.Supercup','2026-27')
      assert(first.complete&&first.fixtures.length===3)
      assert.deepEqual(Object.values(first.clubs).map(c=>c.name).sort(),['Al Ahli Saudi FC','Al Hilal SFC','Al Kholood','Al Nassr FC'])
    }
    for(const y of ['2027-28','2028-29']){
      const e=ed(state,'KSA.Supercup',y)
      const prior=y==='2027-28'?'2026-27':'2027-28'
      const league=ed(state,'KSA.1',prior),cup=ed(state,'KSA.Cup',prior)
      if(cup.deferred){assert(e.deferred);continue}
      const final=cup.fixtures.find(f=>f.stage==='final')
      const expected=[...new Set([...league.table.slice(0,2).map(r=>r.club),final.home,final.away,...league.table.map(r=>r.club)])].slice(0,4)
      assert(e.complete&&e.fixtures.length===3)
      assert.deepEqual(Object.keys(e.clubs).sort(),expected.sort())
      assert(e.fixtures.every(f=>f.neutral&&f.directKicks))
    }
    clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
  }
  console.log('PASS Saudi Super Cup four-club qualification, direct penalties and saves')
  {
    const state=await done(jul,{'KOR.Cup':'detailed'})
    const opening=ed(state,'KOR.Cup','2026-27')
    assert(opening.complete&&opening.champion&&Object.keys(opening.clubs).length===63)
    assert.equal(opening.fixtures.length,62)
    assert.equal(opening.fixtures.filter(f=>f.source==='historical').length,4)
    assert.equal(opening.fixtures.filter(f=>f.publishedPairing).length,55)
    assert(!Object.values(opening.clubs).some(c=>c.name==='Jeonbuk Hyundai Motors N'))
    assert(!state.settings['KOR.5'])
    for(const year of ['2027-28','2028-29']){
      const cup=ed(state,'KOR.Cup',year)
      assert(cup.complete&&cup.fixtures.length===62&&Object.keys(cup.clubs).length===63)
      assert(cup.fixtures.every(f=>f.date>=state.start))
    }
    clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
    console.log('PASS Korea senior Cup historical preliminaries, published bracket, K5 cup-only entrants, calendar and saves')
  }
  {
    const state=await done(jul,{'JPN.LeagueCup':'detailed'})
    for(const year of ['2026-27','2027-28','2028-29']){
      const cup=ed(state,'JPN.LeagueCup',year)
      assert(cup.complete&&cup.champion&&cup.fixtures.length===65&&Object.keys(cup.clubs).length===60)
      for(const [stage,n] of [['R1',22],['R2',16],['R3',8],['R4',4],['R4-continental',2],['QF',8],['SF',4],['final',1]])assert.equal(cup.fixtures.filter(f=>f.stage===stage).length,n)
      assert(cup.fixtures.every(f=>f.date>=state.start))
      if(year==='2026-27'){
        assert.equal(cup.fixtures.filter(f=>f.publishedPairing).length,52)
        assert(cup.fixtures.filter(f=>f.stage==='R4-continental').every(f=>f.date<(year.slice(0,4)+'-10-14')))
        const final=cup.fixtures.find(f=>f.stage==='final');assert(final.neutral)
      }
    }
    clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
    console.log('PASS Japan Levain Cup published bracket, six qualifiers, two-leg Prime rounds, future formats and saves')
  }
  const july=await done(jul,{'IDN.1':'detailed','VIE.1':'detailed'})
  for(const code of ['IDN.1','VIE.1'])assert(ed(july,code,'2026-27').complete)
  clubEngine.validate(JSON.parse(JSON.stringify(july)),july.start,july.settings)
  console.log('PASS July Indonesia/Vietnam top-flight starts and save validation')
} finally {await server.close();globalThis.fetch=originalFetch}
