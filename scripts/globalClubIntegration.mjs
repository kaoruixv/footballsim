import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const old=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const continental=process.argv.includes('--continental')
 const {cups}=await server.ssrLoadModule('/src/engine/club/global/catalogue.ts')
 for(const start of ['2026-01-01','2026-07-01']){
  const db=new ClubDatabase()
  const settings={'FIFA.ic':'background','FIFA.cwc':'background'}
  if(continental)for(const code of Object.keys(cups))settings[code]='background'
  const packs=await db.load(start,settings)
  let t=saves.create('Global QA',start,packs,settings,19)
  t=await saves.startSimulation(t,db,false)
  assert(t.snapshot.simulation.state.options.globalPolicy==='global-v1')
  assert(['UEFA.cl','UEFA.el','UEFA.co'].every(c=>t.settings[c]))
  assert(t.snapshot.packs.filter(p=>p.competition.startsWith('FIFA.')).every(p=>p.results.length===0))
  console.log(start,'linked catalogue and save start PASS',t.snapshot.packs.length)
  // Play to the end of 2026 on the actual UEFA-linked timeline, not a
  // fabricated UEFA champion or synthetic test fixture.
  t=saves.change(t,{type:'advance',through:'2026-12-31'})
  const state=t.snapshot.simulation.state
  const edition=state.editions.find(e=>e.competition==='FIFA.ic'&&e.season==='2026')
  assert(edition.complete&&edition.fixtures.length===5&&edition.globalQualification.length===6)
  if(continental){
    assert(!edition.globalOutcomes.length)
    const used=new Set()
    for(const e of state.editions.filter(e=>Object.hasOwn(cups,e.competition)||e.competition==='FIFA.ic')){
      for(const f of e.fixtures)for(const club of [f.home,f.away]){
        assert(!used.has(f.date+club),e.competition+' calendar conflict '+club+' '+f.date)
        used.add(f.date+club)
      }
    }
    for(const [region,code] of Object.entries({AFC:'AFC.elite',CAF:'CAF.cl',CONCACAF:'CCAF.cc',CONMEBOL:'CONM.lib',OFC:'OFC.pro'})){
      const event=state.editions.find(e=>e.competition===code)
      const winner=edition.globalQualification.find(a=>a.confederation===region).club
      if(region==='OFC'&&event.clubs[event.champion].association==='AUS')assert.notEqual(event.clubs[winner].association,'AUS')
      else assert.equal(winner,event.champion,region)
    }
  }else assert(!state.editions.some(e=>/^(AFC|CAF|CONCACAF|CONMEBOL|OFC)\./.test(e.competition)))
  const cwc=state.editions.find(e=>e.competition==='FIFA.cwc'&&e.season==='2029')
  assert(cwc.deferred&&!cwc.fixtures.length)
  saves.validate(t)
  console.log(start,'full annual tournament and save validation PASS')
  db.close()
 }
}finally{globalThis.fetch=old;await server.close()}
