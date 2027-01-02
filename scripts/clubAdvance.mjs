import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const policy=process.argv[2]??'half-year-v1'
const selective=process.argv[4]==='selective'
const legacySelection=process.argv[6]==='selective-v4'
const russia=process.argv.includes('--reinstate-russia')
const seed=Number(process.argv[5]??19)
const through=process.argv[3]??'2035-07-01'
assert(['half-year-v1','half-year-v2','half-year-v3','half-year-v4','half-year-v5','half-year-v6','half-year-v7','half-year-v8','half-year-v9','half-year-v10','half-year-v11','half-year-v12','half-year-v13','half-year-v14','half-year-v15','half-year-v16'].includes(policy))
assert(/^20\d\d-07-01$/.test(through)&&through>='2028-07-01')
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
const requests=[]
// Exercise ClubDatabase's release validation, generated packs and roster
// slicing. Only replace the HTTP transport with the checked-in catalogue.
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  requests.push(path)
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const api=await server.ssrLoadModule('/src/engine/club/index.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {baseline,allocation}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const {fullBackground}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {feederCatalogue}=await server.ssrLoadModule('/src/engine/club/feederCatalogue.ts')
  const {reserveTeam,reserveTierAllowed,seniorEntrant}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const db=new ClubDatabase()
  const state=t=>t.snapshot.simulation.state
  const run=(t,action)=>{
    const job=projectionJob(t,action)
    return job.restore(saves.change(job.timeline,job.action))
  }
  const open=async(start,settings,seed)=>{
    const packs=await db.load(start,settings,undefined,legacySelection?'r2-v1':true)
    const initial=saves.create('Domestic QA',start,packs,settings,seed,policy,russia?'from-2027-v1':undefined)
    if(legacySelection){delete initial.domesticPolicy;delete initial.reservePolicy}
    return saves.startSimulation(initial,db,true)
  }
  const count=list=>new Set(list).size
  const auditAccess=(s,year)=>{
    const awards=api.qualifiedClubs(s,year)
    assert(awards.length)
    assert.equal(count(awards.map(a=>a.club)),awards.length)
    assert.deepEqual(new Set(awards.map(a=>a.association)),new Set([...baseline,'LIE',...(russia&&year>=2027?['RUS']:[])]))
    if(russia&&year>=2027)assert(awards.filter(a=>a.association==='RUS').length>=2)
    const known=new Set(s.packs.flatMap(p=>Object.keys(p.clubs)))
    for(const club of Object.values(feederCatalogue(s)).flat(2)){
      // A registered feeder may also qualify by winning the domestic cup
      // without ever reaching the top league.
      if(s.editions.some(e=>parseInt(e.season)<year&&e.clubs[club.id]&&(
        e.competition===club.association+'.1'||(e.competition===club.association+'.Cup'&&e.champion===club.id)
      )))known.add(club.id)
    }
    for(const a of awards){
      assert(known.has(a.club),JSON.stringify(a))
      if(s.options.reservePolicy==='reserves-v2'){
        const edition=s.editions.find(e=>e.competition===a.competition&&parseInt(e.season)===year)
        assert(seniorEntrant(edition.clubs[a.club],s.options),JSON.stringify(a))
      }
      assert.equal(a.competition,'UEFA.'+a.entry.split('.')[0])
      assert.equal(a.stage,'access')
    }
    if(['selective-v4','selective-v5','selective-v6','selective-v7','selective-v8','selective-v9'].includes(s.options.domesticPolicy)){
      const prior=s.editions.filter(e=>parseInt(e.season)===year-1&&e.complete&&e.continentalWinner)
      for(const e of prior){
        const winner=e.continentalWinner
        if(reserveTeam(e.clubs[winner],s.options)||e.clubs[winner].name==='San Marino Academy U-22')continue
        assert(awards.some(a=>a.club===winner),e.competition+'/'+e.season+' playoff winner missing at access')
      }
    }
    const byCompetition=['UEFA.cl','UEFA.el','UEFA.co'].map(c=>awards.filter(a=>a.competition===c).length)
    return {year,entrants:awards.length,byCompetition,hosts:count(awards.map(a=>a.association)),sources:awards.filter(a=>a.source).length}
  }
  function auditHistory(s){
    let historical=0,simulated=0
    const source=new Map(s.packs.flatMap(p=>p.results.map(f=>[p.competition+'/'+p.season+'/'+f.id,f])))
    for(const e of s.editions){
      assert(!Object.values(e.clubs).some(c=>c.placeholder))
      for(const f of e.fixtures){
        assert(!f.players&&!f.detail)
        if(f.source==='simulated'){assert(f.date>=s.start);simulated++}
        if(f.source!=='historical')continue
        const key=e.competition+'/'+e.season+'/'+f.id
        const r=source.get(key)
        assert(r,key)
        assert.deepEqual([f.date,f.home,f.away,f.score.hg,f.score.ag,f.counts],[r.date,r.home,r.away,r.hg,r.ag,r.counts])
        historical++
      }
    }
    assert.equal(historical,source.size)
    return {historical,simulated}
  }
  function auditSeason(s,year){
    const summary=api.domesticSeason(s,year)
    assert.deepEqual(summary.pending,[])
    const leagues=Object.keys(summary.standings)
    const clubs=Object.values(summary.standings).flatMap(rows=>rows.map(r=>r.club))
    assert.equal(count(clubs),clubs.length)
    for(const [code,rows] of Object.entries(summary.standings)){
      assert.equal(rows,api.finalStandings(s,code,year))
      for(const r of rows){
        assert.equal(r.played,r.won+r.drawn+r.lost)
        assert.equal(r.gf-r.ga,r.gd)
      }
    }
    let checked=0
    function member(edition,club){
      if(!edition)return false
      if(s.settings[edition.competition]==='database-only'){
        assert(selective&&!edition.table&&!edition.champion)
        assert(edition.fixtures.every(f=>f.source==='historical'))
        return Object.hasOwn(edition.clubs,club)
      }
      return edition.table?.some(r=>r.club===club)
    }
    for(const m of summary.movements){
      const next=s.editions.find(e=>e.competition===m.target&&parseInt(e.season)===year+1)
      if(next){
        assert(member(next,m.club),JSON.stringify(m))
        assert(!member(s.editions.find(e=>e.competition===m.source&&parseInt(e.season)===year+1),m.club),JSON.stringify(m))
        if(selective&&m.kind==='promotion'&&reserveTeam(next.clubs[m.club],s.options))
          assert(reserveTierAllowed(next.clubs[m.club],m.target,s.options),JSON.stringify(m))
        checked++
      }
    }
    return {year,leagues:leagues.length,top:leagues.filter(c=>/^[A-Z]{3}\.1$/.test(c)).length,clubs:clubs.length,
      cups:Object.keys(summary.winners).length,deferred:summary.deferred.length,movements:summary.movements.length,checked}
  }
  for(const start of ['2026-01-01','2026-07-01']){
    const chosen=russia?{'UEFA.cl':'background','UEFA.el':'background','UEFA.co':'background'}:{'UEFA.cl':'background'}
    let t=await open(start,selective?chosen:{...chosen,...fullBackground(chosen,start,['half-year-v6','half-year-v7','half-year-v8','half-year-v9','half-year-v10','half-year-v11','half-year-v12','half-year-v13','half-year-v14','half-year-v15','half-year-v16'].includes(policy),legacySelection?'selective-v4':'selective-v9')},seed)
    assert.equal(state(t).options.fixturePolicy,legacySelection?undefined:'future-template-v1')
    if(!legacySelection&&['half-year-v8','half-year-v9','half-year-v10','half-year-v11','half-year-v12','half-year-v13','half-year-v14','half-year-v15','half-year-v16'].includes(policy))assert.equal(state(t).options.reservePolicy,'reserves-v2')
    if(selective)assert.equal(state(t).options.domesticPolicy,legacySelection?'selective-v4':'selective-v9')
    const pools=Object.values(t.settings).filter(level=>level==='database-only').length
    assert.equal(pools>0,selective)
    console.log(start,policy,seed,pools,'database-only')
    const competition='ENG.1'
    const command=()=>({type:'advanceSeason',competition,season:api.current(state(t),competition).season})
    const first=command()
    const f=api.competitionProgress(api.current(state(t),competition)).ready.at(-1)
    t=run(t,{type:'edit',competition,match:f.id,score:{hg:9,ag:2}})
    t=run(t,{...first,type:'simulateCompetition'})
    t=run(t,{type:'simulateCompetition',competition:'UEFA.co',season:first.season})
    const allocations=new Set()
    while(t.date<through){
      const before=performance.now()
      t=run(t,command())
      const s=state(t),year=parseInt(t.date)
      const elapsed=Math.round(performance.now()-before)
      const access=auditAccess(s,year)
      const season=auditSeason(s,year-1)
      const awards=api.qualifiedClubs(s,year)
      allocations.add(baseline.map(host=>awards.filter(a=>a.association===host).length).join(','))
      const finished=s.editions.filter(e=>e.coefficients)
      assert.equal(finished.length,year-parseInt(first.season))
      assert.equal(s.ratingHistory.length,(year-2026)*2+Number(start.endsWith('01-01'))+Number(policy!=='half-year-v1'))
      assert.equal(count(s.ratingHistory.map(r=>r.date)),s.ratingHistory.length)
      assert.equal(s.editions.find(e=>e.competition===competition&&e.season===first.season).fixtures.find(m=>m.id===f.id).score.hg,9)
      assert.throws(()=>run(t,first),/already advanced/)
      console.log(start,t.date,elapsed,'ms',Math.round(process.memoryUsage().rss/1048576),'MiB',access.entrants,'entries',season.checked,'moves')
      if(year===2027){
        // Regression: v8's January seed 19 produces an EL playoff whose
        // standard return-leg window is blocked by real domestic dates.
        if(policy==='half-year-v8'&&legacySelection&&selective&&seed===19&&start==='2026-01-01'){
          const el=s.editions.find(e=>e.competition==='UEFA.el'&&e.season==='2026-27')
          const match=el.fixtures.find(m=>m.id==='PO::2:774e170cd2d513145bf5:da00341249a5e0f02b21')
          assert(match,'Expected playoff return leg')
          assert.equal(match.date,'2026-08-24')
          const clubs=[match.home,match.away]
          const fixtures=s.editions.flatMap(e=>e.fixtures)
          const firstLeg=el.fixtures.find(m=>m.stage==='PO'&&m.tie===match.tie&&m.leg===1)
          assert(firstLeg&&firstLeg.date<match.date)
          for(const g of fixtures){
            if(g===match||!clubs.some(c=>g.home===c||g.away===c))continue
            assert(Math.abs(Date.parse(g.date)-Date.parse(match.date))>=2*86400000,JSON.stringify(g))
          }
          for(const d of ['2026-08-26','2026-08-30']){
            assert(s.packs.some(p=>p.scheduled?.some(g=>g.date===d&&(g.home===match.away||g.away===match.away))),d)
          }
        }
        const copy=JSON.parse(JSON.stringify(saves.storageCopy(t)))
        saves.validate(copy)
        t=copy
      }
    }
    assert(allocations.size>1)
    console.log(start,allocations.size,'distinct allocations',auditHistory(state(t)))
    saves.validate(t)
  }
  db.close()
}finally{globalThis.fetch=original;await server.close()}
