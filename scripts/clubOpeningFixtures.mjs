import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const originalFetch=globalThis.fetch
try {
 const {ClubDatabase,validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {fixtureStatus}=await server.ssrLoadModule('/src/club/ClubMatch.tsx')
 for(const start of ['2026-01-01','2026-07-01']){
  const jan=start==='2026-01-01'
  const root=new URL('../club-data/c0-18/'+start+'/',import.meta.url)
  const read=path=>readFile(new URL(path,root),'utf8')
  globalThis.fetch=async url=>new Response(await read(url.split(start+'/')[1]),{headers:{'content-type':'application/json'}})
  const db=new ClubDatabase()
  const codes=(await readdir(new URL('core/',root))).filter(x=>x.endsWith('.json')).map(x=>x.slice(0,-5))
  codes.push(...(jan?['GER.Cup','NED.Cup','ESP.Supercup']:['GER.Supercup','ENG.Shield']))
  const settings=Object.fromEntries(codes.map(c=>[c,'background']))
  const packs=await db.load(start,settings)
  const legacy=await db.load(start,settings,undefined,false)
  const award=packs.flatMap(p=>p.results).filter(r=>r.id==='1f0a4fe3268ae1facdd5')
  assert.deepEqual(award.map(r=>[r.date,r.hg,r.ag]),jan?[['2025-12-05',0,3]]:[])
  assert.deepEqual(packs.flatMap(p=>p.results).filter(r=>!award.includes(r)),legacy.flatMap(p=>p.results))
  assert.equal(packs.flatMap(p=>p.results).length,jan?12072:3546)
  const pick=p=>p.opening||p.ties||p.competition.startsWith('UEFA.')
  const selected=packs.filter(pick)
  const options={reserve:JSON.parse(await read('reserve.json')).clubs,historicalCutoff:start}
  const active=Object.fromEntries(selected.map(p=>[p.competition,'background']))
  const state=create(selected,42,active,options)
  const edition=code=>state.editions.find(e=>e.competition===code)
  const bookings=new Set()
  for(const p of selected){
   const e=edition(p.competition)
   for(const g of p.results){
    const f=e.fixtures.find(f=>f.id===g.id)
    assert.deepEqual([f.source,f.score.hg,f.score.ag,f.date],['historical',g.hg,g.ag,g.date])
   }
   for(const g of p.scheduled??[]){
    const f=e.fixtures.find(f=>f.home===g.home&&f.away===g.away&&g.date===f.date)
    assert(f?.publishedPairing&&!f.score&&f.date>=start,p.competition+' '+JSON.stringify(g))
    assert.equal(!!f.publishedDate,!p.opening?.provisional.includes(g.home+'/'+g.away))
    for(const id of [f.home,f.away]){
     assert(!bookings.has(f.date+id),p.competition+' '+f.date+' '+p.clubs[id].name)
     bookings.add(f.date+id)
    }
   }
   if(p.opening&&p.tier)assert.equal(e.fixtures.length,Object.keys(p.clubs).length*(Object.keys(p.clubs).length-1))
   if(p.opening&&!p.tier)for(const [h,a] of p.ties)assert(e.fixtures.some(f=>f.home===h&&f.away===a&&f.publishedDate))
   if(!jan&&p.ties&&!p.opening)for(const f of e.fixtures)assert(f.publishedPairing&&!f.publishedDate)
  }
  if(jan){
    const g=edition('ESP.1').fixtures.find(f=>f.round===16&&f.publishedPairing)
    assert(g&&!g.publishedDate&&!g.score)
    assert.equal(edition('ESP.1').clubs[g.home].name,'Levante UD')
  }
  if(!jan){
   const draw=apply(state,{type:'simulateQualifying',competition:'UEFA.cl',season:'2026-27'})
   const ties=draw.editions.filter(e=>e.competition.startsWith('UEFA.')).flatMap(e=>e.fixtures.filter(f=>f.publishedPairing))
   for(const p of selected.filter(p=>p.competition.startsWith('UEFA.'))){
     for(const f of ties.filter(f=>f.tie.startsWith(p.competition.slice(5)+'.'))){
       const round=p.ties.find(t=>t.id===f.tie).round
       assert(p.legWindows[(round-1)*2+f.leg-1].includes(f.date))
     }
   }
   assert.equal(ties.length,236)
   assert.equal(ties.filter(f=>f.seededClub).length,224)
   for(const f of ties.filter(f=>f.leg===1)){
    const reverse=ties.find(g=>g.tie===f.tie&&g.leg===2)
    assert.deepEqual([reverse.home,reverse.away,reverse.seededClub],[f.away,f.home,f.seededClub])
    if(f.tie==='cl.Q1.01')assert.equal(f.seededClub,f.away)
    if(f.tie==='co.Q2.34')assert.equal(f.seededClub,f.away)
    if(f.stage==='Q2C'&&f.tie.startsWith('co.'))assert(!f.seededClub)
   }
  }
  const season=apply(state,{type:'advance',through:jan?'2026-06-30':'2027-06-30'})
  for(const p of selected.filter(p=>p.opening&&p.tier)){
    const e=season.editions.find(e=>e.competition===p.competition&&e.season===p.season)
    const end=e.fixtures.filter(f=>f.stage==='league').map(f=>f.date).sort().at(-1)
    for(const f of e.fixtures.filter(f=>f.stage!=='league')){
      assert(!f.publishedPairing&&f.date>end,e.competition+' '+f.stage+' '+f.date+' after '+end)
    }
  }
  const pl=selected.find(p=>p.competition==='ENG.1')
  for(const change of [{date:'2025-12-31'},{hg:1},{round:0}]){
   const bad=structuredClone(pl)
   Object.assign(bad.scheduled[0],change)
   assert.throws(()=>validatePack(bad,start,'ENG.1'))
  }
  const f=edition('ENG.1').fixtures.find(f=>f.publishedPairing&&!f.publishedDate)
  assert.match(fixtureStatus(f),/provisional/)
  const later=jan?'2026-01-15':'2026-07-18'
  const blocked=create(selected,42,active,{...options,historicalCutoff:later})
  assert(blocked.editions.flatMap(e=>e.fixtures).some(f=>f.historicalUnknown&&f.publishedDate&&!f.score))
  const advance=s=>apply(s,{type:'advance',through:jan?'2026-02-05':'2026-08-31'})
  const next=advance(state)
  clubEngine.validate(JSON.parse(JSON.stringify(next)),start,active)
  assert.deepEqual(advance(state).editions,next.editions)
  const old=create(legacy.filter(p=>active[p.competition]),42,active,options)
  clubEngine.validate(JSON.parse(JSON.stringify(old)),start,active)
  assert(!old.editions.some(e=>e.fixtures.some(f=>f.publishedPairing)))
  console.log({start,packs:packs.length,scheduled:bookings.size/2,uefaDraws:packs.filter(p=>p.competition.startsWith('UEFA.')).flatMap(p=>p.ties??[]).length})
  db.close()
 }
}finally{globalThis.fetch=originalFetch;await server.close()}
