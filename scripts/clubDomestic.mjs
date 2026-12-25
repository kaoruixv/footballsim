import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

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
  const {baseline,allocation,associationOrder}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const {projectionJob}=await server.ssrLoadModule('/src/club/projectionJob.ts')
  const db=new ClubDatabase()
  const state=t=>t.snapshot.simulation.state
  const run=(t,action)=>{
    const job=projectionJob(t,action)
    return job.restore(saves.change(job.timeline,job.action))
  }
  const open=async(start,settings,seed)=>{
    const packs=await db.load(start,settings)
    const initial=saves.create('Domestic QA',start,packs,settings,seed,'half-year-v1')
    return saves.startSimulation(initial,db,true)
  }
  const count=list=>new Set(list).size
  const auditAccess=(s,year)=>{
    const awards=api.qualifiedClubs(s,year)
    assert(awards.length)
    assert.equal(count(awards.map(a=>a.club)),awards.length)
    assert.deepEqual(new Set(awards.map(a=>a.association)),new Set([...baseline,'LIE']))
    const known=new Set(s.packs.flatMap(p=>Object.keys(p.clubs)))
    for(const a of awards){
      assert(known.has(a.club),JSON.stringify(a))
      assert.equal(a.competition,'UEFA.'+a.entry.split('.')[0])
      assert.equal(a.stage,'access')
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
    for(const m of summary.movements){
      const next=s.editions.find(e=>e.competition===m.target&&parseInt(e.season)===year+1)
      if(next){
        assert(next.table?.some(r=>r.club===m.club),JSON.stringify(m))
        assert(!s.editions.find(e=>e.competition===m.source&&parseInt(e.season)===year+1)?.table?.some(r=>r.club===m.club),JSON.stringify(m))
        checked++
      }
    }
    return {year,leagues:leagues.length,top:leagues.filter(c=>/^[A-Z]{3}\.1$/.test(c)).length,clubs:clubs.length,
      cups:Object.keys(summary.winners).length,deferred:summary.deferred.length,movements:summary.movements.length,checked}
  }
  const timed=(stats,key,fn)=>{
    const begin=performance.now()
    const value=fn()
    stats[key]=Math.round(performance.now()-begin)
    return value
  }
  // Find a cup final contested by the league champion and an outsider.
  // Switching the result must move the cup berth down the league or back
  // to the cup winner without issuing a second award to the champion.
  const july='2026-07-01'
  let found=false
  for(let seed=1;seed<=64&&!found;seed++){
    const t=await open(july,{'AND.1':'background'},seed)
    const s=api.completeDomesticSeason(state(t),2026)
    const table=api.finalStandings(s,'AND.1',2026)
    const final=api.current(s,'AND.Cup').fixtures.find(f=>f.stage==='final')
    const champion=table[0].club
    const other=final.home===champion?final.away:final.home
    if(![final.home,final.away].includes(champion)||table.slice(0,3).some(r=>r.club===other))continue
    const win=(f,id)=>f.home===id?{hg:3,ag:0}:{hg:0,ag:3}
    const flip=(s,id)=>api.apply(s,{type:'edit',competition:'AND.Cup',season:'2026-27',match:final.id,score:win(final,id)})
    const double=flip(s,champion)
    const outsider=flip(s,other)
    const ids=s=>api.qualifiedClubs(s,2027).map(q=>q.club)
    assert.deepEqual(ids(double),table.slice(0,3).map(r=>r.club))
    assert.deepEqual(ids(outsider),[champion,other,table[1].club])
    assert.deepEqual(api.finalStandings(double,'AND.1',2026),api.finalStandings(outsider,'AND.1',2026))
    const next=api.apply(double,{type:'advance',through:'2027-06-30'})
    const revised=flip(next,other)
    assert.deepEqual(ids(revised),ids(outsider))
    api.clubEngine.validate(JSON.parse(JSON.stringify(revised)),july,revised.settings)
    let edited=double
    const bottom=table.at(-1).club
    for(const f of api.current(double,'AND.1').fixtures.filter(f=>[f.home,f.away].includes(bottom))){
      edited=api.apply(edited,{type:'edit',competition:'AND.1',match:f.id,score:win(f,bottom)})
      if(ids(edited).includes(bottom))break
    }
    assert(ids(edited).includes(bottom))
    assert.notDeepEqual(api.finalStandings(edited,'AND.1',2026),table)
    assert.equal(api.cupWinners(edited,2026)['AND.Cup'],champion)
    found=true
  }
  assert(found)
  requests.length=0
  const mixed=await open(july,{'ENG.1':'detailed'},19)
  assert.deepEqual(requests.filter(p=>p.includes('/slices/')),['c0-18/slices/'+july+'/ENG.1.json'])
  const mixedDone=run(mixed,{type:'completeDomesticSeason',year:2026,backgroundOnly:true})
  assert.equal(api.finalStandings(state(mixedDone),'ENG.1',2026),undefined)
  assert(api.current(state(mixedDone),'ENG.2').fixtures.some(f=>f.score))
  assert(!api.current(state(mixedDone),'ENG.1').fixtures.some(f=>f.score))
  assert.deepEqual(api.qualifiedClubs(state(mixedDone),2027),[])
  const upgrade=await saves.prepareLevel(mixedDone,{type:'level',competition:'ENG.2',level:'detailed'},db)
  assert(requests.at(-1).endsWith('/slices/'+july+'/ENG.2.json'))
  const detailed=run(mixedDone,upgrade)
  assert.deepEqual(api.current(state(detailed),'ENG.2'),api.current(state(mixedDone),'ENG.2'))
  saves.validate(detailed)
  console.log('Cup double, outsider, archived cup edit, league correction, mixed detail and lazy roster upgrade passed')
  for(const start of ['2026-01-01','2026-07-01']){
    const january=start==='2026-01-01'
    const seed=Number(process.env.SEED??19)
    const stats={start,seed}
    requests.length=0
    const before=performance.now()
    const initial=await open(start,{'UEFA.cl':'background'},seed)
    stats.startMs=Math.round(performance.now()-before)
    const {clubFormat}=await server.ssrLoadModule('/src/workshop/copies.ts')
    const {catalog,snapshot}=await server.ssrLoadModule('/src/workshop/sources.ts')
    const {simulate}=await server.ssrLoadModule('/src/workshop/simulate.ts')
    const {importTemplate}=await server.ssrLoadModule('/src/workshop/plan.ts')
    const world={settings:{},nations:{}}
    const {packs,teams}=catalog(world,initial)
    const copySource=JSON.stringify(initial)
    const template=await clubFormat(packs.find(p=>p.code==='ENG.1'),initial)
    const restored=importTemplate(JSON.stringify(template),teams)
    const context=snapshot(restored,world,initial)
    const result=simulate(restored,context)
    assert.equal(result.results[0].games.length,380)
    assert.deepEqual(simulate(template,context),result)
    assert.equal(JSON.stringify(initial),copySource)
    assert(!requests.some(p=>/slices|roster|squad|detail/.test(p)))
    assert.deepEqual(state(initial).options.realRosters,{})
    stats.packs=initial.snapshot.packs.length
    stats.leagues=initial.snapshot.packs.filter(p=>p.tier).length
    assert.equal(stats.leagues,january?231:176)
    const year=january?2025:2026
    const done=timed(stats,'finishMs',()=>run(initial,{type:'completeDomesticSeason',year,backgroundOnly:true}))
    assert.equal(done.date,start)
    const finished=state(done)
    assert.equal(api.completeDomesticSeason(finished,year),finished)
    const scores=(s,c)=>api.current(s,c).fixtures.map(f=>[f.id,f.score]).sort()
    for(const c of ['UEFA.cl','UEFA.el','UEFA.co'])assert.deepEqual(scores(finished,c),scores(state(initial),c))
    stats.finished=auditSeason(finished,year)
    const preview=api.qualifiedClubs(finished,year+1)
    assert.equal(count(preview.map(a=>a.club)),preview.length)
    if(!january){
      const order=associationOrder(finished.options.coefficientHistory,year+1,0)
      assert(order.indexOf('POR')<order.indexOf('NED'))
      for(const [i,host] of order.entries()){
        const plan=allocation(i+1)
        const group=preview.filter(a=>a.association===host)
        assert.equal(group.length,plan.slots.length+1+plan.league.length,host)
        assert.equal(group[0].club,api.finalStandings(finished,host+'.1',year)[0].club,host)
        const cup=api.cupWinners(finished,year)[host==='ENG'?'ENG.FA':host+'.Cup']
        assert(group.some(a=>a.club===cup),host)
      }
      assert.equal(preview.filter(a=>a.association==='LIE').length,1)
    }
    stats.nominations=preview.length
    const copy=structuredClone(saves.storageCopy(done))
    timed(stats,'validateMs',()=>saves.validate(copy))
    const detail=run(copy,{type:'level',competition:'SMR.1',level:'detailed'})
    assert.deepEqual(api.current(state(detail),'SMR.1'),api.current(finished,'SMR.1'))
    if(january){
      const next=run(initial,{type:'advance',through:'2026-06-30'})
      const tie=state(next).editions.find(e=>e.competition==='LIE.Cup'&&e.season==='2025-26').fixtures[0]
      const replacement=tie.winner===tie.home?tie.away:tie.home
      const edited=run(next,{type:'edit',competition:'LIE.Cup',season:'2025-26',match:tie.id,
        score:replacement===tie.home?{hg:4,ag:0}:{hg:0,ag:4}})
      const entrants=t=>api.qualifiedClubs(state(t),2026).filter(a=>a.association==='LIE').map(a=>a.club)
      assert.deepEqual(entrants(next),[tie.winner])
      assert.deepEqual(entrants(edited),[replacement])
      saves.validate(edited)
    }
    const through=process.env.THROUGH??'2028-06-30'
    const advanced=timed(stats,'advanceMs',()=>run(initial,{type:'advance',through}))
    const s=state(advanced)
    Object.assign(stats,auditHistory(s))
    stats.access=[]
    stats.seasons=[]
    for(let y=year+1;y<=Number(through.slice(0,4));y++){
      stats.access.push(auditAccess(s,y))
      stats.seasons.push(auditSeason(s,y-1))
    }
    for(const e of s.editions.filter(e=>e.competition.startsWith('UEFA.')&&parseInt(e.season)<parseInt(through))){
      assert(e.complete&&e.field.length===36,e.competition+' '+e.season)
    }
    stats.editionMB=Math.round(Buffer.byteLength(JSON.stringify(s.editions))/1e5)/10
    timed(stats,'replayMs',()=>saves.validate(advanced))
    console.log(JSON.stringify(stats))
    const cutoff=january?'2026-06-30':'2027-01-01'
    const lateOptions={domesticPolicy:'background-v1',historicalCutoff:cutoff,reserve:s.options.reserve}
    // The pre-linked policy preserved provisional access for delayed starts.
    const late=api.create(s.packs,seed,s.settings,{...lateOptions,uefaPolicy:undefined,coefficientHistory:undefined})
    const linked=api.create(s.packs,seed,s.settings,lateOptions)
    const blocked=api.apply(linked,{type:'advance',through:(year+1)+'-06-30'})
    const cl=api.current(blocked,'UEFA.cl')
    if(!january && cl.entries) auditAccess(blocked,year+1)
    else {
      assert(!cl.entries && !cl.fixtures.length)
      assert(cl.warnings.some(w=>w.includes('Access withheld')))
      const before=JSON.stringify(linked)
      assert.throws(()=>api.apply(linked,{type:'advanceSeason',competition:'UEFA.cl',season:api.current(linked,'UEFA.cl').season}),/Unresolved|UEFA access/)
      assert.equal(JSON.stringify(linked),before)
    }
    const later=api.apply(late,{type:'advance',through:(year+2)+'-06-30'})
    assert(later.editions.some(e=>e.fixtures.some(f=>f.historicalUnknown)))
    for(const e of later.editions)for(const f of e.fixtures){
      if(f.historicalUnknown)assert(!f.score)
      if(f.date<cutoff&&f.score)assert.equal(f.source,'historical')
    }
    auditAccess(later,year+1)
    for(const code of ['UEFA.cl','UEFA.el','UEFA.co']){
      const e=later.editions.find(e=>e.competition===code&&parseInt(e.season)===year+1)
      assert(e.complete&&e.field.length===36)
    }
    console.log(cutoff,'strict historical cutoff and next European season passed')
  }
  db.close()
}finally{
  globalThis.fetch=original
  await server.close()
}
