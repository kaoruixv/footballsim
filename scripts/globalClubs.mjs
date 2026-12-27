import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {globalDatabase:db,globalSnapshot,globalClubs}=await server.ssrLoadModule('/src/engine/club/global/registry.ts')
 const {confirmed,annualQualifiers,cwcAccess,compactPremier}=await server.ssrLoadModule('/src/engine/club/global/qualification.ts')
 const {futureAccess}=await server.ssrLoadModule('/src/engine/club/global/access.ts')
 const {cwcTournament}=await server.ssrLoadModule('/src/engine/club/global/competitions.ts')
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {ClubDatabase,validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {requiredBackground}=await server.ssrLoadModule('/src/club/bridge.ts')
 const api=await server.ssrLoadModule('/src/engine/club/index.ts')
 const ids=new Set(db.clubs.map(c=>c.club_id))
 assert.equal(ids.size,381)
 assert.equal(db.qualifications.length,303)
 assert.equal(db.sources.length,71)
 assert.equal(db.qualifications.filter(q=>q.target_competition_id==='afc_acle'&&q.target_edition==='2026/27').length,32)
 assert(db.clubs.every(c=>/^[a-f0-9]{20}$/.test(c.club_id)&&c.rating_status==='not_sourced'))
 const sources=new Set(db.sources.map(s=>s.source_id))
 const all=[...db.qualifications,...db.memberships,...db.champions,...db.aliases,...db.identityReview]
 for(const r of all){
   for(const k of ['club_id','champion_club_id','related_club_id'])if(r[k])assert(ids.has(r[k]),r[k])
   for(const k of ['source_id','source_ids'])for(const s of (r[k]??'').split(';').filter(Boolean))assert(sources.has(s),s)
 }
 const existing=new Map()
 for(const start of ['2026-01-01','2026-07-01']){
   const dir=new URL('../club-data/c0-18/'+start+'/core/',import.meta.url)
   for(const f of await readdir(dir)){
      const p=JSON.parse(await readFile(new URL(f,dir)))
      for(const c of Object.values(p.clubs))existing.set(c.id,c)
   }
 }
 assert.equal([...ids].filter(id=>existing.has(id)).length,0)
 assert(Object.values(db.uefa).every(id=>existing.has(id)))
 const reserve=Object.values(db.uefa).map(id=>existing.get(id)).map(c=>({...c,eloDate:undefined,eloSource:undefined}))
 // Snapshot dates and rating observations must be independent of later facts.
 const jan=globalSnapshot('2026-01-01'),jul=globalSnapshot('2026-07-01')
 assert.equal(confirmed(jan,'fifa_ic',2026).length,0)
 assert.equal(confirmed(jul,'fifa_ic',2026).length,4)
 assert.equal(confirmed(jan,'fifa_cwc',2029).length,4)
 assert.equal(confirmed(jul,'fifa_cwc',2029).length,6)
 assert.equal(confirmed(jan,'fifa_cwc',2025).length,20)
 assert.deepEqual(Object.keys(requiredBackground({'FIFA.ic':'detailed'})).sort(),['UEFA.cl','UEFA.co','UEFA.el'])
 for(const start of ['2026-01-01','2026-07-01']){
   const snap=globalSnapshot(start),clubs=globalClubs(start)
   assert(Object.values(clubs).every(c=>c.elo===null&&Number.isFinite(c.estimate)&&c.globalRating.status==='estimated'&&c.globalRating.asOf===start))
   const sim=annualQualifiers(snap,2026,'2026-12-01',clubs,12345)
   assert.equal(sim.awards.length,5)
   assert.equal(new Set(sim.awards.map(a=>a.confederation)).size,5)
   assert.deepEqual(sim,annualQualifiers(snap,2026,'2026-12-01',clubs,12345))
   for(const a of sim.awards)assert.equal(snap.confederations[a.club],a.confederation)
   for(const s of sim.summaries)for(const stage of s.stages)assert(stage.advanced.every(id=>stage.entrants.includes(id)))
   assert(!annualQualifiers(snap,2027,'2027-12-01',clubs,12345).awards.length,'Missing access must block')
   const settings={'FIFA.ic':'background','FIFA.cwc':'background'}
   const store=new ClubDatabase()
   const packs=await store.load(start,settings,undefined,false)
   assert(packs.every(p=>validatePack(p,start,p.competition)&&p.results.length===0))
   // Historical FIFA archive and integrated projection; July UCL winner is
   // confirmed, January UEFA remains pending if the UEFA system is not supplied.
   const initial=api.create(packs,12345,settings,{reserve,eloPolicy:'half-year-v8',scoringPolicy:'club-goals-v5',realRosters:{}})
   assert.equal(initial.editions.find(e=>e.competition==='FIFA.cwc'&&e.season==='2025').globalQualification.length,32)
   assert.equal(initial.editions.find(e=>e.competition==='FIFA.ic'&&e.season==='2024').globalQualification.length,6)
   const after=api.apply(initial,{type:'advance',through:'2026-12-31'})
   const ic=after.editions.find(e=>e.competition==='FIFA.ic'&&e.season==='2026')
   assert.equal(ic.globalQualification.length,start==='2026-07-01'?6:5)
   assert.equal(ic.fixtures.length,start==='2026-07-01'?5:4)
   assert.equal(ic.complete,start==='2026-07-01')
   assert(ic.fixtures.every(f=>f.date>=start&&f.score))
   assert(after.editions.every(e=>e.competition.startsWith('FIFA.')))
   assert(!api.current(after,'FIFA.cwc').fixtures.length)
   api.clubEngine.validate(JSON.parse(JSON.stringify(after)),start,settings)
   const direct=api.apply(initial,{type:'advance',through:'2026-12-31'})
   assert.deepEqual(after,direct)
   store.close()
   console.log(start,': anchor cutoffs, compact qualification, FIFA history, deterministic projection, save replay PASS')
 }
 // Licensed OFC participants: South Melbourne may win, never represent OFC.
 const clubs=globalClubs('2026-01-01')
 const entries=jan.qualifications.filter(r=>r.target_competition_id==='ofc_pro').map(r=>({club:r.club_id,stage:r.entry_stage,source:r.source_ids}))
 const aussie=entries.find(e=>clubs[e.club].association==='AUS').club
 clubs[aussie]={...clubs[aussie],estimate:5000}
 for(let seed=0;seed<30;seed++){
   const result=compactPremier({confederation:'OFC',year:2026,entries,clubs,affiliation:jan.confederations,seed})
   assert.notEqual(result.representative,aussie)
 }
 const result=futureAccess({confederation:'OFC',year:2027,ruleSource:'test-plan-only',policy:'explicit-frozen-scenario',expected:8,
   pools:[{id:'licensed',kind:'licensed',members:entries.map(e=>e.club),expected:8,source:'ofcpro',complete:true}],
   slots:entries.map((_,i)=>({pool:'licensed',rank:i+1,stage:'league_stage',source:'test-licence',passDown:false}))},clubs,jan.confederations,22)
 assert(result.complete&&result.entries.length===8)
 assert.throws(()=>futureAccess({confederation:'OFC',year:2027,ruleSource:'test',policy:'verified',expected:1,
   pools:[{id:'bad',kind:'licensed',members:[aussie],expected:8,source:'test',complete:true}],slots:[{pool:'bad',rank:1,stage:'league_stage',source:'test',passDown:false}]},clubs,jan.confederations,22),/Incomplete/)
 assert(!cwcAccess(confirmed(jan,'fifa_cwc',2029),[],undefined,{},false).ready)
 // Exercise full CWC tournament builder on an explicit test-only field
 // consisting of 32 previously-qualified identities (not a 2029 prediction).
 const store=new ClubDatabase()
 const settings={'FIFA.cwc':'background'}
 const packs=await store.load('2026-01-01',settings,undefined,false)
 const input={packs,settings,seed:9,start:'2026-01-01',date:'2029-08-01',played:[],edits:{},options:{reserve,domesticVersion:7}}
 const cal=new Calendar(input)
 const field=[...confirmed(jan,'fifa_cwc',2025),...Object.values(jan.uefa).map(club=>({club,confederation:'UEFA',route:'test field',source:'fifa_groups25',knownBy:'2025-06-02',status:'confirmed'}))]
 // Exercise every access route with an explicit test-only ranking ledger.
 const host=field.find(a=>a.route==='host_sporting_route')
 const title=field.filter(a=>a.route==='champion'||a.route==='champion_ranking'||a.confederation==='UEFA'&&['Real Madrid','Chelsea FC','Manchester City FC'].some(n=>jan.uefa[n]===a.club))
 const rankings=field.filter(a=>a.club!==host.club).map((a,i)=>({club:a.club,confederation:a.confederation,association:cal.clubs[a.club].association,points:100-i,tieBreak:i,source:'test-only ranking ledger'}))
 const association=Object.fromEntries(Object.values(cal.clubs).map(c=>[c.id,c.association]))
 const access=cwcAccess(title,rankings,host,association,true)
 assert(access.ready,JSON.stringify(access.missing))
 assert.equal(new Set(access.awards.map(a=>a.club)).size,32)
 assert.deepEqual(new Set(access.awards.map(a=>a.club)),new Set(field.map(a=>a.club)))
 const e=cal.open('FIFA.cwc','Test-only future CWC','2029',field.map(a=>a.club))
 cwcTournament(cal,e,access.awards,2029)
 assert.equal(e.fixtures.length,63);assert(e.complete&&e.champion)
 assert(e.splits.every(g=>g.length===4&&new Set(g.map(id=>cal.clubs[id].association)).size===4))
 console.log('OFC ineligibility, future access pool checks, unresolved CWC guard, 63-match future tournament format PASS')
 store.close()
}finally{await server.close()}
