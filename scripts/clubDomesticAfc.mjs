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
  for(const code of ['CHN.3','KOR.3','KOR.4','JPN.4'])assert.equal(expansionPack(jan,code),undefined)
  const open=async (codes,extra={})=>{
    const settings=resolveSelection(codes,jul)
    return create(await db.load(jul,settings),41,settings,{...opts,...extra})
  }
  const ed=(s,c,y)=>s.editions.find(e=>e.competition===c&&e.season===y)
  const china=await open({'CHN.3':'detailed'})
  const first=ed(china,'CHN.3','2026')
  assert(first.deferred&&!first.champion&&!first.movements.length)
  assert(first.fixtures.every(f=>f.date>=jul&&f.source!=='historical'&&['north','south'].includes(f.stage)))
  const end=apply(china,{type:'advance',through:'2028-12-31'})
  const initialRegions=expansionRules(jul)['CHN.3'].regionalGroups
  for(const y of ['2027','2028']){
    const e=ed(end,'CHN.3',y)
    assert(e.complete&&e.champion&&e.table.length===24)
    assert.equal(e.fixtures.filter(f=>f.stage!=='afc-survival').length,360);assert(e.table.every(r=>r.played===30))
    assert.equal(e.fixtures.filter(f=>f.stage==='north').length,132)
    assert.equal(e.fixtures.filter(f=>f.stage==='south').length,132)
    const regions=['north','south'].map(stage=>e.phaseTables[stage].map(r=>r.club))
    if(y==='2027')assert.deepEqual(regions.map(g=>g.slice().sort()),initialRegions.map(g=>g.slice().sort()))
    for(const stage of ['championship','retention-a','retention-b']){
      assert.equal(e.fixtures.filter(f=>f.stage===stage).length,32)
      assert(e.fixtures.filter(f=>f.stage===stage).every(f=>regions[0].includes(f.home)!==regions[0].includes(f.away)))
      const rows=e.phaseTables[stage]
      assert.equal(rows.length,8)
      assert(rows.every(r=>r.played===30))
    }
    assert.deepEqual(e.splits.map(g=>g.length),[8,8,8])
    assert.equal(new Set(e.splits.flat()).size,24)
    assert.equal(e.champion,e.phaseTables.championship[0].club)
    assert(e.movements.filter(m=>m.kind==='promotion').length<=3)
    assert(e.movements.every(m=>m.target==='CHN.2'))
    const upper=ed(end,'CHN.2',y)
    assert.equal(e.movements.length,upper.movements.filter(m=>m.target==='CHN.3').length)
    const next=ed(end,'CHN.3',String(Number(y)+1))
    if(next){
      const expected=e.table.map(r=>r.club).filter(id=>!e.movements.some(m=>m.club===id))
      expected.push(...upper.movements.filter(m=>m.target==='CHN.3').map(m=>m.club))
      assert.deepEqual(next.table.map(r=>r.club).sort(),expected.sort())
    }
    assert.equal(leaguePhases(e).completedRounds[0].groups.length,2)
    assert.equal([...leaguePhases(e).completedRounds,leaguePhases(e).current].find(r=>r.label==='Final phase').groups.length,3)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  assert.deepEqual(apply(apply(china,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,end.editions)
  const cmal=[
    {id:'0107a820eb04ac92023c',name:'青岛追风少年',association:'CHN',elo:null},
    {id:'0c67666c346b9c7e8ffa',name:'北京勇士',association:'CHN',elo:null},
    {id:'0cbcf45edee2811e6de3',name:'遂宁舍得干',association:'CHN',elo:null},
    {id:'0e99c1690280a5098533',name:'梅州强民',association:'CHN',elo:null}
  ]
  // Test-only approval list: real I1 IDs, not actual CMAL promotion claims.
  const blocked=apply(await open({'CHN.3':'detailed'},{reserve:cmal,
    regions:Object.fromEntries(cmal.map((c,i)=>[c.id,i<2?'CHN.3.north':'CHN.3.south'])),
    regulations:{'CHN.3/2027':{feederEntrants:cmal.map(c=>c.id),promotionLicensed:cmal.slice(1).map(c=>c.id)}}
  }),{type:'advance',through:'2027-12-31'})
  assert.equal(ed(blocked,'CHN.3','2027').feederDecision,undefined)
  assert(!ed(blocked,'CHN.3','2027').movements.some(m=>m.target==='CHN.CMAL'))
  const cf=apply(await open({'CHN.3':'detailed'},{reserve:cmal,
    regions:Object.fromEntries(cmal.map((c,i)=>[c.id,i<2?'CHN.3.north':'CHN.3.south'])),
    regulations:{'CHN.3/2027':{feederEntrants:cmal.map(c=>c.id)}}
  }),{type:'advance',through:'2028-12-31'})
  const cfe=ed(cf,'CHN.3','2027')
  assert.equal(cfe.feederDecision.relegated.length,4)
  assert.equal(cfe.feederDecision.admitted.length,4)
  assert(cmal.every(c=>ed(cf,'CHN.3','2028').table.some(r=>r.club===c.id)))
  assert(cfe.movements.filter(m=>['CHN.CMAL','CHN.U21'].includes(m.target)).length===4)
  clubEngine.validate(JSON.parse(JSON.stringify(cf)),cf.start,cf.settings)
  console.log('PASS China regional games, carried points, three final pools, opening cutoff, feeder admission and save replay')
  const korea=await open({'KOR.4':'detailed','KOR.K34Championship':'detailed'})
  const k=apply(korea,{type:'advance',through:'2029-12-31'})
  for(const tier of [3,4]){
    const c='KOR.'+tier
    assert(ed(korea,c,'2026').deferred)
    for(const year of ['2027','2028']){
      const e=ed(k,c,year)
      assert(e.complete&&e.table.length===(tier===3?14:13))
      assert(e.table.every(r=>r.played===(tier===3?26:24)))
      assert(!e.movements.length)
    }
  }
  assert(ed(korea,'KOR.K34Championship','2026').deferred)
  for(const y of ['2027','2028']){
    const cup=ed(k,'KOR.K34Championship',y)
    assert(cup.complete&&cup.champion&&Object.keys(cup.clubs).length===27)
    assert.equal(cup.fixtures.length,26)
    for(const [stage,count] of [['R1',11],['R16',8],['QF',4],['SF',2],['final',1]])
      assert.equal(cup.fixtures.filter(f=>f.stage===stage).length,count)
    assert.equal(cup.movements.length,0)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(k)),k.start,k.settings)
  const j=apply(await open({'JPN.4':'detailed'}),{type:'advance',through:'2029-07-01'})
  for(const y of ['2026-27','2027-28','2028-29']){
    const e=ed(j,'JPN.4',y)
    assert(e.complete&&e.table.length===16&&e.table.every(r=>r.played===30))
    assert(!e.movements.length)
  }
  clubEngine.validate(JSON.parse(JSON.stringify(j)),j.start,j.settings)
  console.log('PASS K3/K4 and JFL full seasons, licence holds and save validation')
  const k3=ed(k,'KOR.3','2027'),k4=ed(k,'KOR.4','2027')
  const denied=apply(await open({'KOR.4':'detailed','KOR.K34Championship':'detailed'},{
    regulations:{'KOR.3/2027':{promotionLicensed:[]},'KOR.4/2027':{promotionAdmissions:[k4.champion]}}
  }),{type:'advance',through:'2027-12-31'})
  assert(!ed(denied,'KOR.4','2027').movements.some(m=>m.target==='KOR.3'))
  const admitted=await open({'KOR.4':'detailed','KOR.K34Championship':'detailed'},{
    regulations:{'KOR.3/2027':{promotionAdmissions:[k3.champion]},'KOR.4/2027':{promotionAdmissions:[k4.champion]}}
  })
  const ka=apply(admitted,{type:'advance',through:'2028-12-31'})
  assert.equal(ed(ka,'KOR.3','2027').fixtures.filter(f=>f.stage==='afc-k2-survival').length,1)
  assert(ed(ka,'KOR.4','2027').movements.some(m=>m.club===k4.champion&&m.target==='KOR.3'))
  assert.equal(ed(ka,'KOR.3','2028').table.length,15)
  assert.equal(ed(ka,'KOR.4','2028').table.length,12)
  assert.equal(Object.keys(ed(ka,'KOR.K34Championship','2028').clubs).length,27)
  clubEngine.validate(JSON.parse(JSON.stringify(ka)),ka.start,ka.settings)
  const jf=ed(j,'JPN.4','2026-27')
  const ja=apply(await open({'JPN.4':'detailed'},{regulations:{'JPN.4/2026-27':{promotionAdmissions:jf.table.slice(0,2).map(r=>r.club)}}}),{type:'advance',through:'2028-07-01'})
  assert(ed(ja,'JPN.4','2026-27').movements.some(m=>m.club===jf.champion&&m.target==='JPN.3'))
  assert.equal(ed(ja,'JPN.4','2026-27').fixtures.filter(f=>f.stage==='afc-j3-survival').length,2)
  assert.equal(ed(ja,'JPN.4','2027-28').table.length,16)
  clubEngine.validate(JSON.parse(JSON.stringify(ja)),ja.start,ja.settings)
  const regional=[
    {id:'44af724dbda21a3af502',name:'Veroskronos Tsuno',association:'JPN',elo:null},
    {id:'f3d4f45201a6949d7c39',name:'Aries Toshima FC',association:'JPN',elo:null}
  ]
  const expanded=apply(await open({'JPN.4':'detailed'},{reserve:regional,regulations:{
    'JPN.4/2026-27':{feederExpansion:true,feederEntrants:regional.map(c=>c.id)}
  }}),{type:'advance',through:'2028-07-01'})
  const nextJfl=ed(expanded,'JPN.4','2027-28')
  assert.equal(nextJfl.table.length,18)
  assert(nextJfl.table.every(r=>r.played===34))
  assert(regional.every(c=>nextJfl.table.some(r=>r.club===c.id)))
  clubEngine.validate(JSON.parse(JSON.stringify(expanded)),expanded.start,expanded.settings)
  console.log('PASS season-specific Korean and Japanese admission gates, regional rollover and saves')
  for(const start of [jan,jul]){
    const settings=resolveSelection({'UAE.LeagueCup':'detailed'},start)
    const initial=create(await db.load(start,settings),41,settings,opts)
    if(start===jan)assert(ed(initial,'UAE.LeagueCup','2025-26').deferred)
    const ae=apply(initial,{type:'advance',through:'2028-07-01'})
    for(const y of ['2026-27','2027-28']){
      const cup=ed(ae,'UAE.LeagueCup',y)
      assert(cup.complete&&cup.champion&&cup.table.length===14)
      assert.equal(cup.fixtures.length,49)
      const phase=cup.fixtures.filter(f=>f.stage==='league')
      assert.equal(phase.length,42)
      for(const row of cup.table){
        assert.equal(row.played,6)
        const games=phase.filter(f=>f.home===row.club||f.away===row.club)
        assert.equal(games.filter(f=>f.home===row.club).length,3)
        assert.equal(new Set(games.map(f=>f.home===row.club?f.away:f.home)).size,6)
      }
      assert(cup.table.slice(0,4).every((r,i)=>cup.fixtures.some(f=>f.stage==='QF'&&f.home===r.club&&f.away===cup.table[7-i].club&&f.directKicks)))
      assert(cup.fixtures.filter(f=>f.stage==='SF').every(f=>cup.table.findIndex(r=>r.club===f.home)<cup.table.findIndex(r=>r.club===f.away)))
      assert(cup.fixtures.find(f=>f.stage==='final').neutral)
      assert(!cup.movements.length)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(ae)),ae.start,ae.settings)
  }
  console.log('PASS UAE ADIB Cup format, balanced opponents, seeded knockout, both anchors and save validation')

} finally{globalThis.fetch=originalFetch;await server.close()}
