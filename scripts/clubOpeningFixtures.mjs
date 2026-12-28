import {auditCatalogue} from './r2Catalogue.mjs'
import assert from 'node:assert/strict'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const originalFetch=globalThis.fetch
try {
 const {ClubDatabase,validatePack,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,clubEngine,leagueRulesFor}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {fixtureStatus}=await server.ssrLoadModule('/src/club/ClubMatch.tsx')
 const {hasFormat}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {international}=await server.ssrLoadModule('/src/engine/club/windows.ts')
 const {isGlobal}=await server.ssrLoadModule('/src/engine/club/global/qualification.ts')
 const catalogueRows=[]
 for(const start of ['2026-01-01','2026-07-01']){
  const jan=start==='2026-01-01'
  const root=new URL('../club-data/c0-18/'+start+'/',import.meta.url)
  const read=path=>readFile(new URL(path,root),'utf8')
  globalThis.fetch=async url=>new Response(await read(url.split(start+'/')[1]),{headers:{'content-type':'application/json'}})
  const db=new ClubDatabase()
  const codes=(await readdir(new URL('core/',root))).filter(x=>x.endsWith('.json')).map(x=>x.slice(0,-5))
  // This suite audits the existing domestic/UEFA opening fixture catalogue.
  // Global continental and FIFA snapshots have dedicated global-clubs and
  // continental gates; keep the historical R2 comparison on its original scope.
  const templates=generatedEntries(start).filter(e=>!isGlobal(e.competition))
  for(const e of templates)if(!codes.includes(e.competition))codes.push(e.competition)
  const settings=Object.fromEntries(codes.map(c=>[c,'background']))
  const packs=await db.load(start,settings)
  const legacy=await db.load(start,settings,undefined,false)
  const {withOpeningDeductions}=await server.ssrLoadModule('/src/club/opening.ts')
  const ledger=JSON.parse(await readFile(new URL('../src/club/openingDeductions.json',import.meta.url),'utf8'))
  const decisions=ledger.filter(d=>d.start===start)
  const affected=packs.filter(p=>decisions.some(d=>d.competition===p.competition))
  assert.equal(new Set(decisions.map(d=>d.competition)).size,affected.length)
  const adjusted=create(affected,42,Object.fromEntries(affected.map(p=>[p.competition,'background'])),{historicalCutoff:start})
  for(const p of affected){
    validatePack(p,start,p.competition)
    assert.equal(withOpeningDeductions(p),p,'repeated supplement')
    const raw=legacy.find(q=>q.competition===p.competition)
    const changes=decisions.filter(d=>d.competition===p.competition)
    assert.equal(p.deductions.length,(raw.deductions?.length??0)+changes.length)
    for(const d of changes){
      assert(d.delta<0&&d.sources.length&&d.sources.every(x=>x.startsWith('https://')))
      assert.equal(d.season,p.season)
      assert(d.knownBy<start&&p.clubs[d.club])
    }
    const e=adjusted.editions.find(g=>g.competition===p.competition&&g.season===p.season)
    for(const id of new Set(p.deductions.map(d=>d.club))){
      const expected=p.deductions.filter(d=>d.club===id).reduce((n,d)=>n+d.delta,0)
      if(jan&&!p.standings){
        assert(e&&!e.table&&e.warnings.some(w=>/unknown|unavailable/i.test(w)),p.competition)
        assert.deepEqual(adjusted.packs.find(x=>x.competition===p.competition).deductions,p.deductions)
        continue
      }
      assert(e?.table,p.competition+" "+JSON.stringify(e?.warnings))
      const row=e.table.find(r=>r.club===id)
      assert.equal(row.adjustment,expected,p.competition+' '+id)
      assert.equal(row.points,3*row.won+row.drawn+expected)
      if(p.standings)assert.equal(p.standings[id].points,row.points)
    }
  }
  console.log('Opening deductions checked',start,decisions.length,affected.length)
  const previous=await db.load(start,{'ENG.1':'background','POR.1':'background','CZE.Cup':'background'},undefined,'r2-v1')
  assert(previous.every(p=>p.fixtureRevision==='r2-v1'))
  assert(packs.every(p=>p.fixtureRevision==='r2-v2'))
  const english=previous.find(p=>p.competition==='ENG.1')
  assert(english.scheduled.filter(g=>g.round===38).every(g=>english.opening.provisional.includes(g.home+'/'+g.away)))
  if(jan)assert(previous.filter(p=>p.competition!=='ENG.1').every(p=>!p.opening))
  const award=packs.flatMap(p=>p.results).filter(r=>r.id==='1f0a4fe3268ae1facdd5')
  assert.deepEqual(award.map(r=>[r.date,r.hg,r.ag]),jan?[['2025-12-05',0,3]]:[])
  assert.deepEqual(packs.flatMap(p=>p.results).filter(r=>!award.includes(r)),legacy.flatMap(p=>p.results))
  assert.equal(packs.flatMap(p=>p.results).length,jan?12132:3546)
  assert.equal(packs.find(p=>p.competition==='RUS.Cup').results.length,jan?60:0);
  const domestic=packs.filter(p=>!p.competition.startsWith('UEFA.'))
  const coverage=domestic.map(p=>{
    const slots=p.scheduled?.length??0
    const provisional=p.opening?.provisional.length??0
    return {start,competition:p.competition,season:p.season,type:p.tier?'league':'cup',
      results:p.results.length,individual:slots-provisional,provisional,
      postponed:p.opening?.postponed?1:0,draw:p.ties?.length??0,
      coverage:p.opening?'release':p.ties?.length?'draw-only':'no imported schedule'}
  })
  if(process.argv.includes('--coverage'))for(const row of coverage)console.log(JSON.stringify(row))
  assert.equal(coverage.filter(r=>r.type==='league'&&r.coverage==='release').length,jan?21:17)
  assert.equal(coverage.reduce((n,r)=>n+r.individual,0),jan?1318:1157)
  assert.equal(coverage.reduce((n,r)=>n+r.provisional,0),jan?2386:3031)
  if(process.argv.includes('--catalogue')){
    const rows=auditCatalogue({packs,start,reserve:JSON.parse(await read('reserve.json')).clubs,create,apply,hasFormat,leagueRulesFor,international,fixtureStatus,coverage})
    catalogueRows.push(...rows)
  }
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
   if(p.opening&&p.tier){
    const size=Object.keys(p.clubs).length
    assert.equal(e.fixtures.length,size*(size-1)*(p.competition.startsWith('IRL.')?2:1))
    const rounds=new Set()
    for(const g of p.scheduled)for(const id of [g.home,g.away]){
      assert(!rounds.has(g.round+id),p.competition+' duplicate club in round '+g.round)
      rounds.add(g.round+id)
    }
   }
   if(p.opening&&!p.tier)for(const [h,a] of p.ties)assert(e.fixtures.some(f=>f.home===h&&f.away===a&&f.publishedPairing&&!!f.publishedDate===(!['POL.Cup','CZE.Cup'].includes(p.competition))))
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
  const ireland=edition('IRL.1')
  const galway=ireland.fixtures.filter(f=>ireland.clubs[f.home].name==='Galway United FC'&&
    ireland.clubs[f.away].name==='Shelbourne FC')
  assert.deepEqual(galway.map(f=>f.date).sort(),jan?['2026-04-10','2026-08-28']:['2026-08-28','2026-09-25'])
  if(jan){
    const cup=season.editions.find(e=>e.competition==='BEL.Cup'&&e.season==='2025-26')
    const winners=['Sporting Charleroi','FCV Dender EH','RSC Anderlecht','Royal Antwerp FC']
      .map(name=>cup.fixtures.find(f=>f.stage==='round-1'&&cup.clubs[f.home].name===name).winner)
    const semifinals=cup.fixtures.filter(f=>f.stage==='round-2'&&f.leg===1)
    assert.equal(semifinals.length,2)
    for(const i of [0,2]){
      assert(semifinals.some(f=>f.home===winners[i]&&f.away===winners[i+1]))
    }
  }
  const duplicate=structuredClone(selected.find(p=>p.competition==='IRL.1'))
  const [first]=duplicate.scheduled
  duplicate.scheduled.find(g=>g.round!==first.round&&(g.home===first.home||g.away===first.home)).round=first.round
  assert.throws(()=>validatePack(duplicate,start,'IRL.1'),/Duplicate opening round/)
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
 if(catalogueRows.length){
   const columns=Object.keys(catalogueRows[0])
   const csv=[columns.join(','),...catalogueRows.map(r=>columns.map(c=>r[c]).join(','))].join('\n')+'\n'
   if(process.argv.includes('--write-coverage'))await writeFile(new URL('../R2-COVERAGE.csv',import.meta.url),csv)
   else assert.equal(csv,await readFile(new URL('../R2-COVERAGE.csv',import.meta.url),'utf8'),'R2 coverage ledger differs from simulation')
   console.log('Verified '+catalogueRows.length+' R2 catalogue rows against both shared-calendar projections.')
 }
}finally{globalThis.fetch=originalFetch;await server.close()}
