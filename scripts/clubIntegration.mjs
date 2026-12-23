// Exercise the integrated application boundary with prepared same-start packs.
// No listener, external network requests or real browser storage are required.
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({
  optimizeDeps:{noDiscovery:true}, server:{middlewareMode:true,hmr:false,ws:false}, appType:'custom'
})
const original = globalThis.fetch
const requests = []
globalThis.fetch = async (url,{signal}) => {
  signal.throwIfAborted()
  const path = new URL(url,'https://local.invalid/').pathname
  assert(path.startsWith('/clubs/'+release.version+'/'))
  requests.push(path)
  return new Response(readFileSync('public'+path),{headers:{'content-type':'application/json'}})
}
const levels = codes => Object.fromEntries(codes.map(code=>[code,'background']))
const copy = value => JSON.parse(JSON.stringify(value))
const rounds = ['UEFA.cl','UEFA.el','UEFA.co']
const divisions = ['ENG.1','ENG.2','ENG.3','ENG.4','ENG.5']
const pilot = [...divisions,'ENG.FA','ENG.EFL','SWE.1','SWE.2',...rounds]

function checkCalendar(previous, next, through) {
  const used = new Set()
  for (const edition of next.editions) {
    const key = e => e.competition+'/'+e.season
    const old = previous.editions.find(e=>key(e)===key(edition))
    const fixtures = new Map(edition.fixtures.map(f=>[f.id,f]))
    for (const f of old?.fixtures??[]) {
      if(f.score) assert.deepEqual(fixtures.get(f.id),f,'Result changed '+key(edition)+' '+f.id)
    }
    for (const f of edition.fixtures) {
      if(f.date<=through) assert(f.score,'Unplayed '+key(edition)+' '+f.id)
      for (const club of [f.home,f.away]) {
        const slot = f.date+'/'+club
        assert(!used.has(slot),'Double booking '+slot)
        used.add(slot)
      }
    }
  }
}

async function longRun(db, engine, start) {
  const settings = levels(pilot)
  const packs = await db.load(start,settings)
  const reserve = await db.reserve(start,settings)
  const end = '2036-06-30'
  for(const seed of [0,42,405,729,4294967295]) {
    const initial = engine.create(packs,seed,settings,{reserve})
    let prior = initial
    for(const through of ['2026-09-10','2027-05-15','2031-06-30',end]) {
      const next = engine.apply(prior,{type:'advance',through},settings)
      checkCalendar(prior,next,through)
      prior = next
    }
    const archived = engine.history(prior)
    assert.equal(archived.length,start==='2026-01-01'?130:120)
    assert(archived.every(e=>e.champion))
    assert.deepEqual(engine.apply(initial,{type:'advance',through:end},settings),prior)
    engine.validate(copy(prior),start,settings)
    console.log(start,seed,archived.length,'editions',archived.reduce((n,x)=>n+x.fixtures.length,0),'fixtures through',end)
  }
}
try {
  const load = name => server.ssrLoadModule('/src/club/'+name)
  const { ClubDatabase, evidenceIndex } = await load('database.ts')
  const { create, change, validate, startSimulation, branch } = await load('saves.ts')
  const { engine, requiredBackground, hasFormat, view } = await load('bridge.ts')
  const { Competition, Matches, ScoreEditor } = await load('Competition.tsx')
  const db = new ClubDatabase()
  const state = t => t.snapshot.simulation.state
  const get = (t,c) => engine.current(state(t),c)
  const archive = (t,c) => engine.history(state(t)).filter(e=>e.competition===c)
  const advance = (t,through) => change(t,{type:'advance',through})
  const renderMatches = edition => render(h(Matches,{edition,detailed:true,act:()=>{},playable:true}))
  for(const start of ['2026-01-01','2026-07-01']){
    if(process.argv.includes('--long')) {
      await longRun(db,engine,start)
      continue
    }
    requests.length=0
    const catalogue = await db.index(start)
    const allCodes = catalogue.competitions.map(p=>p.competition)
    if(start==='2026-07-01') allCodes.push('ENG.FA')
    const all = await db.load(start,levels(allCodes))
    const pool = new Map(all.map(p=>[p.competition,p]))
    const timeline = (codes,seed=306) => create('Test',start,codes.map(code=>pool.get(code)),levels(codes),seed)
    assert.equal(pool.get('ENG.FA').status,start==='2026-01-01'?'published_draw':'generated')
    if(start==='2026-07-01') assert(!requests.some(r=>r.endsWith('core/ENG.FA.json')))
    const seasonEnd = '2028-06-30'

    function checkCup(next,competition) {
      const cups=archive(next,competition)
      assert.equal(cups.length,start==='2026-01-01'?3:2)
      for(const e of cups){
        assert(e.champion && e.fixtures.every(f=>f.score))
        const eliminated=new Set()
        for(const f of e.fixtures){
          assert(!eliminated.has(f.home)&&!eliminated.has(f.away),'Eliminated team re-entered '+competition)
          if(f.winner) eliminated.add(f.home===f.winner?f.away:f.home)
        }
        assert.equal(eliminated.size,Object.keys(e.clubs).length-1)
        assert(!eliminated.has(e.champion))
      }
    }

    // All possible subsets are selectable. Missing cup dependencies should
    // be loaded once, without changing deliberately selected detail levels.
    for(let mask=0;mask<32;mask++){
      const selected=divisions.filter((_,i)=>mask & (1<<i))
      const code=mask%2?'ENG.FA':'ENG.EFL'
      const source=change(timeline([...selected,'ENG.FA','ENG.EFL'],100+mask),{type:'level',competition:code,level:'detailed'})
      const missing=requiredBackground(source.settings)
      const before=requests.length
      const t=await startSimulation(source,db)
      assert.equal(requests.length-before,Object.keys(missing).length)
      assert(!source.snapshot.simulation)
      assert(t.settings['ENG.1'])
      assert.equal(t.settings[code],'detailed')
      const next=advance(t,seasonEnd)
      for(const competition of ['ENG.FA','ENG.EFL']) checkCup(next,competition)
      // EFL always pulls in ENG.1. Also test the FA draw without any
      // top division, where there are fewer entrants with byes.
      if(mask && !selected.includes('ENG.1')) {
        const fa=await startSimulation(timeline([...selected,'ENG.FA'],mask),db)
        assert(!fa.settings['ENG.1'])
        checkCup(advance(fa,seasonEnd),'ENG.FA')
      }
      if(mask===0||mask===31) validate(copy(next))
    }
    console.log(start,'32 English division combinations completed both cups without duplicate entrants.')

    // European byes can only be awarded to clubs still in the draw.
    const shortField=timeline(['ENG.1','ENG.2','ENG.3','ENG.EFL',...rounds])
    checkCup(advance(await startSimulation(shortField,db),seasonEnd),'ENG.EFL')
    for(const code of [...rounds,'ENG.FA','ENG.EFL']){
      const solo=timeline([code])
      const html=render(h(Competition,{timeline:solo,db,busy:false}))
      assert.match(html,/will also load/)
      const before=requests.length
      const t=await startSimulation(solo,db)
      const after=requests.length
      assert.equal(after-before,code.startsWith('UEFA.')?(start==='2026-01-01'?6:7):1)
      assert.deepEqual(Object.keys(solo.settings),[code])
      assert.equal(view(t.snapshot,solo.snapshot.packs[0]).competition,code)
      const next=advance(t,seasonEnd)
      assert(archive(next,code).every(e=>e.champion))
      assert.equal(get(next,code).season,'2028-29')
      validate(copy(next))
      assert.equal(requests.length,after)
    }
    const candidate=timeline(['UEFA.el'])
    await assert.rejects(startSimulation(candidate,{load:async()=>{throw Error('offline')},reserve:async()=>[]}),/offline/)
    assert(!candidate.snapshot.simulation)
    assert.throws(()=>change(candidate,{type:'begin'}),/linked competitions/)
    validate(candidate)

    const full=advance(await startSimulation(timeline(allCodes),db),seasonEnd)
    const records=allCodes.filter(code=>!hasFormat(code,start))
    assert(records.length)
    const isolated=advance(await startSimulation(timeline([...pilot,...records]),db),seasonEnd)
    const sample=advance(await startSimulation(timeline(pilot),db),seasonEnd)
    for(const code of pilot) {
      const byCode=t=>state(t).editions.filter(e=>e.competition===code)
      assert.deepEqual(byCode(isolated),byCode(sample),'Records-only selection affected '+code)
    }
    validate(copy(full))
    const invalid=copy(sample)
    const p=invalid.snapshot.packs.find(p=>p.results.some(f=>f.counts))
    const game=p.results.find(f=>f.counts)
    invalid.snapshot.edits[p.competition+'/'+p.season+'/'+game.id]={hg:1,ag:0}
    assert.throws(()=>validate(invalid),/Unexpected preview edits/)
    const recorded=pool.get(start==='2026-01-01'?'ESP.1':'LTU.1')
    const row=recorded.results.find(g=>g.counts)
    const revised=change(branch(full,'Correct'),{type:'edit',competition:recorded.competition,season:recorded.season,match:row.id,score:{hg:9,ag:0}})
    const table=t=>archive(t,recorded.competition)[0].table.find(r=>r.club===row.home)
    assert.equal(table(revised).gf-table(full).gf,9-row.hg)
    assert.deepEqual(get(revised,'ENG.1'),get(full,'ENG.1'))
    validate(copy(revised))
    assert(requests.every(path=>path.includes('/'+start+'/')))
    assert(!requests.some(path=>path.includes('/detail/')))
    // January only has top-flight player files. Follow a club down to
    // the Championship, where its new pack has no opening entry for it.
    const lower=pool.get('ENG.2')
    const relegated=archive(sample,'ENG.1')[0].movements.find(m=>m.kind==='relegation').club
    assert(!lower.details.includes(relegated))
    const index=evidenceIndex(lower,sample.snapshot.packs)
    await assert.rejects(db.evidence(index,relegated,sample.settings),/No detailed evidence/)
    const observations=await db.evidence(index,relegated,{...sample.settings,'ENG.2':'detailed'})
    assert.equal(observations.asOf,start)
    assert.equal(observations.club,relegated)
    assert.equal(requests.filter(path=>path.includes('/detail/')).length,1)
    console.log(start,'standalone cups, failure recovery, full catalogue, records-only isolation and JSON resume passed.')
  }

  const july='2026-07-01'
  const t=await startSimulation(create('Tie',july,await db.load(july,levels(rounds)),levels(rounds),42),db)
  const competition='UEFA.cl'
  const opening=get(t,competition)
  const second=opening.fixtures.find(f=>f.firstLeg)
  const first=second.firstLeg
  assert.match(renderMatches(opening),/Play the first leg/)
  assert.throws(()=>change(t,{type:'simulate',competition,match:second.id}),/first leg/)
  const score=(t,match,score)=>change(t,{type:'edit',competition,match,score})
  const one=score(t,first,{hg:2,ag:0})
  const both=score(one,second.id,{hg:2,ag:0,kicks:[5,4],regulation:[2,0]})
  const result=get(both,competition).fixtures.find(f=>f.id===second.id)
  assert.equal(result.winner,result.home)
  const html=renderMatches(get(both,competition))
  assert.match(html,/Aggregate 2 – 2/)
  assert.match(html,/5–4 pens/)
  assert.match(html,/After extra time/)
  assert.match(render(h(ScoreEditor,{fixture:result,first:{hg:2,ag:0}})),/Home shootout goals/)
  const overturned=score(both,first,{hg:3,ag:0})
  const changed=get(overturned,competition).fixtures.find(f=>f.id===second.id)
  assert.equal(changed.winner,result.away)
  assert(!changed.score.kicks)
  assert(!changed.score.regulation)
  validate(copy(overturned))
  console.log('Return-leg gating, edited aggregate, shootout, reversal and rendered results passed.')
  db.close()
} finally {
  globalThis.fetch=original
  await server.close()
}
