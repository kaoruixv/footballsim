import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,clubEngine,defaultDomesticVersion,leaguePhases}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const codes=['USA.Cup','CAN.Cup','USA.USLCup']
 const options={domesticPolicy:'selective-v9',domesticVersion:defaultDomesticVersion,fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  // Generated competitions have membership records but no dated roster files.
  const db=new ClubDatabase()
  const fields=generatedEntries(start,true).filter(e=>e.tier).map(e=>e.competition)
  assert.deepEqual(await db.realRosters(start,undefined,[...codes,...fields]),{})
  db.close()
  const cups=Object.fromEntries(codes.map(code=>[code,'background']))
  assert.equal(generatedEntries(start,true).filter(e=>codes.includes(e.competition)).length,3)
  assert(!Object.keys(resolveSelection(cups,start)).some(c=>/[.]([2-9])/.test(c)))
  const settings={...cups,'USA.1':'background','USA.2':'background','USA.3':'background','USA.3.nextpro':'background','CAN.1':'background'}
  const packs=await new ClubDatabase().load(start,settings)
  const initial=create(packs,381,settings,options)
  const end=apply(initial,{type:'advance',through:'2029-01-01'})
  for(const [i,code] of codes.entries()){
   const pack=packs.find(p=>p.competition===code)
   assert.equal(Object.keys(pack.clubs).length,[79,15,42][i])
   assert(Object.values(pack.clubs).every(c=>c.association===code.split('.')[0]))
   const editions=end.editions.filter(e=>e.competition===code&&e.season<'2029')
   assert.equal(editions.length,3)
   for(const e of editions){
    assert(e.complete&&e.champion,code+' '+e.season+' '+JSON.stringify(e.warnings))
    assert.equal(Object.keys(e.clubs).length,[79,15,42][i])
    assert.equal(e.movements.length,0)
    const expected=i===0?{R1:31,R2:16,R32:16,R16:8,QF:4,SF:2,final:1}:i===1?{preliminary:7,QF:8,SF:4,final:1}:{QF:4,SF:2,final:1}
    for(const [stage,n] of Object.entries(expected))assert.equal(e.fixtures.filter(f=>f.stage===stage).length,n,code+' '+stage)
    assert.equal(e.fixtures.length,[78,20,91][i])
    if(i===2){
     assert.equal(leaguePhases(e).completedRounds[0].groups.length,7)
     const groups=Object.values(e.phaseTables)
     assert.equal(groups.flat().length,42)
     assert(groups.flat().every(r=>r.played===4))
     assert.equal(groups.flat().reduce((s,r)=>s+r.points,0),84*3)
     const qf=new Set(e.fixtures.filter(f=>f.stage==='QF').flatMap(f=>[f.home,f.away]))
     assert(groups.every(g=>qf.has(g[0].club)))
     assert.equal(groups.filter(g=>qf.has(g[1].club)).length,1)
     const wildcard=groups.find(g=>qf.has(g[1].club))[1]
     assert(groups.every(g=>g[1].points<wildcard.points||g[1].points===wildcard.points&&g[1].gf<=wildcard.gf))
    }
    if(i===1){const holder=e.season==='2026'?'e5f910c13b23049bb342':editions.find(x=>+x.season===+e.season-1).champion
     assert(!e.fixtures.filter(f=>f.stage==='preliminary').some(f=>[f.home,f.away].includes(holder)))
     assert(e.fixtures.filter(f=>f.stage==='QF').some(f=>[f.home,f.away].includes(holder)))
    }
    if(e.season==='2026'){
     assert.equal(e.fixtures.filter(f=>f.source==='historical').length,start.endsWith('07-01')?[75,7,64][i]:0)
     for(const g of pack.results){const f=e.fixtures.find(f=>f.id===g.id);assert(f);assert.equal(f.score.hg,g.hg);assert.equal(f.score.ag,g.ag);assert.deepEqual(f.score.kicks,g.kicks);assert.equal(f.date,g.date)}
    }
   }
  }
  const dates=new Set()
  for(const e of end.editions)for(const f of e.fixtures)for(const id of [f.home,f.away]){
   const key=id+'/'+f.date;assert(!dates.has(key),'Schedule conflict '+key+' '+e.competition);dates.add(key)
  }
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-01-01'}).editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS',start,'three cups, closed leagues, 3 seasons, scheduling and save replay')
 }
}finally{await server.close()}
