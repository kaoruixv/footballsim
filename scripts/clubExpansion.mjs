// Integration checks for C4.5. Uses the same private packs as test:clubs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const {domesticRules,pilotRules,clubEngine:engine,domesticAccess,standings,playMatch}=await server.ssrLoadModule('/src/engine/club/index.ts')
const {ClubDatabase,generatedEntries,databaseVersion}=await server.ssrLoadModule('/src/club/database.ts')
const {requiredBackground,hasFormat,opensLater}=await server.ssrLoadModule('/src/club/bridge.ts')
const {create,startSimulation,validate}=await server.ssrLoadModule('/src/club/saves.ts')
await server.close()
const levels=(codes,mode='background')=>Object.fromEntries(codes.map(c=>[c,mode]))
const advance=(s,through,settings=s.settings)=>engine.apply(s,{type:'advance',through},settings)
const copy=x=>JSON.parse(JSON.stringify(x))
const key=e=>e.competition+'/'+e.season
const legacyEstonia=process.argv.includes('--estonia-legacy')
const estonia=legacyEstonia || process.argv.includes('--estonia')
const horizon=estonia?2040:process.argv.includes('--2050')?2050:
  process.argv.includes('--2040')?2040:process.argv.includes('--long')?2036:2029
const extended=horizon>=2040
const busy=new Set()
// Independent checks on the projected field, even when a warning or an
// apparently balanced exchange masked a reserve winning a compulsory drop.
const estParents={
  Flora:'FC Flora Tallinn',Levadia:'FC Levadia Tallinn','Nõmme United':'FC Nõmme United',
  'Nõmme Kalju':'JK Nõmme Kalju',Kalev:'Kalev Tallinn',Trans:'JK Trans Narva',
  Tammeka:'JK Tammeka Tartu',Vaprus:'Pärnu JK Vaprus'
}
function verifyMembership(e,index,incoming,next){
  const label=key(e)
  const names=code=>index.get(code+'/'+e.season)?.table?.map(r=>e.clubs[r.club]?.name ??
    index.get(code+'/'+e.season).clubs[r.club].name)??[]
  if(e.competition==='EST.2'){
    const youth=names('EST.2').filter(n=>n.includes(' U21'))
    assert(youth.length<=5,label+' U21 ceiling')
    for(const n of youth) assert(names('EST.1').includes(estParents[n.split(' U21')[0]]),label+' '+n)
    assert(!names('EST.2').some(n=>n.includes(' U19')),label)
  }
  if(!e.complete) return 0
  assert(!e.warnings.some(w=>/mandatory demotions|Forced relegations exceed/.test(w)),label)
  const dest=index.get(e.competition+'/'+next)
  assert(dest?.table,label+' missing next-season table')
  if(e.competition==='EST.3'){
    const ranks=new Map(e.table.map(r=>[r.club,r.rank]))
    const upper=index.get('EST.2/'+e.season).table
    const entrants=new Set(e.promoted)
    for(const club of entrants) assert(ranks.get(club)<=4,label+' direct place below fourth')
    const opponents=new Set()
    const promoted=new Set(entrants)
    for(const leg of e.fixtures.filter(f=>f.stage.startsWith('survival') && f.leg===1)){
      assert(ranks.get(leg.home)<=6 && !entrants.has(leg.home),label+' invalid challenger')
      assert(upper.some(r=>r.club===leg.away) && !opponents.has(leg.away),label+' invalid incumbent')
      entrants.add(leg.home)
      opponents.add(leg.away)
      const second=e.fixtures.find(f=>f.firstLeg===leg.id)
      assert(second?.home===leg.away && second.away===leg.home &&
        [leg.home,leg.away].includes(second.winner),label+' unresolved survival tie')
      if(second.winner===leg.home) promoted.add(leg.home)
    }
    assert.deepEqual(new Set(e.movements.filter(m=>m.kind==='promotion').map(m=>m.club)),promoted,label)
    assert.equal(e.warnings.some(w=>w.includes('12.12')),entrants.size<3,label+' vacancy notice')
  }
  const expected=new Set(e.table.map(r=>r.club))
  for(const m of e.movements) if(m.kind!=='qualification')
    assert(expected.delete(m.club),label+' duplicate or invalid departure')
  for(const id of incoming.get(label)??[]) {
    assert(!expected.has(id),label+' duplicate admission')
    expected.add(id)
  }
  assert.deepEqual(new Set(dest.table.map(r=>r.club)),expected,label+' missing or unexplained admission')
  return 1
}
function verifySenior(club,source){
  const n=club.name
  if(['ARM','KAZ','BLR','UKR','GEO','LVA'].includes(club.association))
    assert(!/-2(?:$|[ /])/.test(n),source+' '+n)
  assert(!['ŁKS II Łódź','Śląsk II Wrocław','Pyunik Academy (Yerevan)','Deportivo Fabril'].includes(n),source+' '+n)
  assert(!/ U-?(?:19|21|23)(?: |$)/.test(n),source+' '+n)
}
function audit(s,opening,rules){
  const index=new Map(s.editions.map(e=>[key(e),e]))
  assert.equal(index.size,s.editions.length)
  const incoming=new Map()
  let checked=0
  for(const e of s.editions) for(const m of e.movements) if(m.kind!=='qualification'){
    const target=m.target+'/'+e.season
    if(!incoming.has(target)) incoming.set(target,[])
    incoming.get(target).push(m.club)
  }
  busy.clear()
  let fixtures=0,routes=0,delays=0,maxDelay=0,qualifiers=0
  const day=86400000
  const restricted=['ARM/AZE','GIB/ESP','KOS/BIH','KOS/SRB','KOS/RUS','UKR/RUS','UKR/BLR']
  const generated=new Set()
  for(const e of s.editions){
    const code=e.competition, rule=e.season==='2025-26' ? (domesticRules(s.start,2025)[code]??rules[code]) : rules[code]
    const year=Number(e.season.slice(0,4))
    const next=year+1+(e.season.length===4?'':'-'+String(year+2).slice(-2))
    if(!hasFormat(code,s.start)){
      assert(!e.complete&&!e.table&&e.fixtures.every(f=>f.source==='historical'))
      continue
    }
    if(e.deferred){
      assert(!e.complete&&!e.champion&&!e.fixtures.length&&!e.table)
      assert(index.has(code+'/'+next),key(e))
      continue
    }
    if(year<horizon) assert(e.complete && e.champion,'Unfinished '+key(e))
    if(rule){
      assert(e.table && e.table.length===(code==='LTU.1'&&s.start==='2026-07-01'?9:rule.size),key(e))
      if(!estonia) checked+=verifyMembership(e,index,incoming,next)
      assert.equal(new Set(e.table.map(r=>r.club)).size,e.table.length,key(e))
      for(const [i,r] of e.table.entries()){
        assert.equal(r.rank,i+1,key(e))
        assert.equal(r.played,r.won+r.drawn+r.lost,key(e))
        assert.equal(r.gd,r.gf-r.ga,key(e))
        assert.equal(r.points,r.won*3+r.drawn+r.adjustment,key(e))
      }
      assert.equal(e.table.reduce((n,r)=>n+r.gd,0),0,key(e))
      if(e.complete) {
        assert.equal(e.champion,e.table[0].club)
        if(rule.championship==='periods'){
          assert.equal(e.periods.length,2)
          assert(e.periods.flat().every(r=>r.played===16))
          assert(e.table.every(r=>r.played===32))
        } else {
          const split=rule.split
          for(const r of e.table){
            const i=split?.sizes && e.splits.findIndex(g=>g.includes(r.club))
            const legs=split?(Array.isArray(split.legs)?split.legs[i]:split.legs):0
            const regular=(rule.legs??2)*(e.table.length-1)
            assert.equal(r.played,regular+(split?legs*(split.sizes[i]-1):0),key(e))
          }
        }
      }
    }
    if(code.startsWith('UEFA.') && e.complete) {
      const count=code==='UEFA.co'?6:8
      assert.equal(new Set(e.field).size,36)
      assert.equal(e.fixtures.filter(f=>f.stage==='league').length,18*count)
      if(e.pots) {
        assert.equal(e.pots.length, count===6?6:4)
        if(e.warnings.some(w=>w.includes('relaxed'))) console.log(key(e),e.pots.map(p=>p.map(id=>e.clubs[id].association).join(',')))
        assert(!e.warnings.some(w=>w.includes('relaxed')),key(e)+' '+e.warnings.join(' '))
        for(const id of e.field) {
          const games=e.fixtures.filter(f=>f.stage==='league' && [f.home,f.away].includes(id))
          assert.equal(new Set(games.map(g=>g.round)).size,count)
          const foes=games.map(g=>g.home===id?g.away:g.home)
          assert.equal(new Set(foes).size,count)
          const hosts=foes.map(o=>e.clubs[o].association)
          assert(!hosts.includes(e.clubs[id].association),key(e))
          assert(hosts.every(h=>hosts.filter(other=>other===h).length<=2))
          for(const [p,pot] of e.pots.entries()) {
            assert.equal(foes.filter(o=>pot.includes(o)).length,count===6?1:2)
            const paired=count===6?[...pot,...e.pots[p^1]]:pot
            assert.equal(games.filter(g=>g.home===id && paired.includes(g.away)).length,1)
          }
        }
      }
      for(const t of e.transfers??[]) {
        const dest=index.get(t.target+'/'+e.season)
        const previous=e.fixtures.filter(g=>[g.home,g.away].includes(t.club)).at(-1)
        const arrival=dest.fixtures.find(g=>g.stage===t.stage && [g.home,g.away].includes(t.club))
        assert(arrival && previous.date<arrival.date,key(e))
      }
      if(code==='UEFA.cl') {
        const fields=['cl','el','co'].map(c=>index.get('UEFA.'+c+'/'+e.season))
        assert.equal(new Set(fields.flatMap(g=>g.field)).size,108)
        assert(e.coefficients)
        if(e.pots) {
          const entrants=fields.flatMap(g=>Object.values(g.entries).flat())
          assert.equal(entrants.length,new Set(entrants).size)
          if(!estonia) for(const g of fields) for(const id of Object.values(g.entries).flat()) {
            verifySenior(g.clubs[id],key(g))
            assert.notEqual(g.clubs[id].name,'San Marino Academy U-22',key(g))
          }
          assert.equal(e.performanceSpots.length,2)
        }
      }
    }
    if(code==='LVA.3.a' && e.complete) {
      assert.equal(e.finalPool.length,4)
      assert(e.finalPool.every(row=>row.played===6))
      assert.equal(e.fixtures.filter(f=>f.stage==='final-pool').length,8)
      assert.equal(e.poolWinner,e.finalPool[0].club)
    }
    if(code==='SCO.LeagueCup' && e.complete) {
      assert.equal(e.fixtures.length,95)
      assert(e.table.every(r=>r.played===4))
      assert.equal(new Set(e.table.map(r=>r.club)).size,e.table.length,key(e))
      for(const [i,r] of e.table.entries()){
        assert.equal(r.rank,i%5+1,key(e))
        assert.equal(r.played,r.won+r.drawn+r.lost,key(e))
        assert.equal(r.gd,r.gf-r.ga,key(e))
        assert.equal(r.points,r.won*3+r.drawn+r.adjustment,key(e))
      }
      assert.equal(e.table.reduce((n,r)=>n+r.points,0),240)
    }
    if(year>=2026 && e.complete) {
      const promoted=e.movements.filter(m=>m.kind==='promotion')
      if(/^CYP\.[234]$/.test(code)) assert.equal(promoted.length,3,key(e))
      if(code.startsWith('SVN.3.')) assert.equal(promoted.length,1,key(e))
      if(code==='CZE.2') assert.equal(e.fixtures.filter(f=>f.stage.startsWith('survival-')).length,4,key(e))
      if(code==='CZE.1') for(const group of [e.splits[0],e.splits[2]]) {
        const games=e.fixtures.filter(f=>f.stage.startsWith('split-') && group.includes(f.home))
        assert.deepEqual(group.map(id=>games.filter(f=>f.home===id).length),[3,3,3,2,2,2],key(e))
        assert.equal(new Set(games.map(f=>[f.home,f.away].sort().join('/'))).size,15,key(e))
      }
    }
    if(code==='ENG.FA' && e.complete) {
      if(year>=2026) assert.equal(e.fixtures.filter(f=>f.stage==='Q1').length,112,key(e))
      for(const f of e.fixtures.filter(f=>/^(preliminary|Q[1-4])$/.test(f.stage))) {
        const replay=e.fixtures.find(g=>g.stage===f.stage+'-replay'&&g.home===f.away&&g.away===f.home)
        assert.equal(!!replay,f.score.hg===f.score.ag)
        if(replay)assert(replay.winner && replay.date>f.date)
      }
    }
    if(code.endsWith('.Cup') && e.complete){
      const knockedOut=new Set()
      for(const f of e.fixtures) {
        assert(!knockedOut.has(f.home)&&!knockedOut.has(f.away),key(e))
        if(f.winner)knockedOut.add(f.winner===f.home?f.away:f.home)
      }
      assert.equal(knockedOut.size,Object.keys(e.clubs).length-1)
      assert(!knockedOut.has(e.champion))
    }
    if(e.complete && code==='LVA.4.central'){
      assert(e.poolWinner)
      assert.equal(e.fixtures.filter(f=>f.stage!=='league').length,19)
    }
    if(e.complete && /^ENG\.[78]\./.test(code)){
      assert.equal(e.movements.filter(m=>m.kind==='promotion').length,2,key(e))
      if(code.startsWith('ENG.7.')) assert.equal(e.movements.filter(m=>m.kind==='relegation').length,4,key(e))
    }
    const games=new Map(e.fixtures.map(f=>[f.id,f]))
    for(const f of opening.find(old=>key(old)===key(e))?.fixtures??[]) if(f.score) assert.deepEqual(games.get(f.id),f)
    for(const f of e.fixtures){
      fixtures++
      const delay=f.originalDate?(Date.parse(f.date)-Date.parse(f.originalDate))/day:0
      if(delay>14) {
        delays++
        console.log('Late fixture',key(e),f.stage,f.originalDate,f.date,e.clubs[f.home].name,e.clubs[f.away].name)
      }
      maxDelay=Math.max(maxDelay,delay)
      if(code.startsWith('UEFA.') && e.pots && (f.stage==='league' || /^(Q[123]|PO)/.test(f.stage))){
        const a=e.clubs[f.home].association,b=e.clubs[f.away].association
        assert(a!==b && !restricted.includes(a+'/'+b) && !restricted.includes(b+'/'+a),key(e)+' '+a+'/'+b)
        if(f.stage!=='league'){
          qualifiers++
          assert(Math.abs(delay)<=2 && f.date<year+'-09-01',key(e)+' '+f.date)
        }
      }
      assert(f.date>=s.date||f.score,key(e))
      assert(f.date<next.slice(0,4)+(next.length===4?'-01-01':'-07-01'),key(e)+' spill '+f.date)
      if(f.firstLeg)assert(games.get(f.firstLeg).date<f.date)
      for(const id of [f.home,f.away]){
        const booked=id+'/'+f.date
        assert(!busy.has(booked),'Double booking '+key(e)+' '+booked)
        busy.add(booked)
        if(f.date>=s.start){
          const t=Date.parse(f.date)/day
          assert(!generated.has(id+'/'+(t-1))&&!generated.has(id+'/'+(t+1)),key(e)+' recovery '+f.date)
          generated.add(id+'/'+t)
        }
      }
    }
    for(const m of e.movements){
      routes++
      if(!estonia && m.kind==='promotion' && m.target.endsWith('.1')) verifySenior(e.clubs[m.club],key(e))
      const label=m.kind==='qualification'?String(year+1)+'-'+String(year+2).slice(-2):next
      const dest=index.get(m.target+'/'+label)
      if(m.kind==='qualification'){
        if(dest)assert(dest.clubs[m.club],key(e)+' missing qualifier '+m.target)
        assert(!code.startsWith('RUS.'))
        if(code.startsWith('SUI.'))assert.notEqual(e.clubs[m.club].association,'LIE')
      } else if(dest){
        assert(dest.table.some(r=>r.club===m.club),key(e)+' → '+m.target)
        assert(!index.get(code+'/'+next).table.some(r=>r.club===m.club))
      }
    }
  }
  assert.equal(delays,0,'Full catalogue fixture delayed over 14 days')
  console.log(s.start,s.seed,engine.history(s).length,'completed archives,',fixtures,'fixtures,',routes,'routes,',qualifiers,'qualifying games,',delays,'delays >14 days, maximum',maxDelay,checked,'verified league rollovers')
}
const testClubs=Object.fromEntries('abcdefgh'.split('').map(id=>[id,{id,name:id,association:'GER',elo:1500}]))
for(const winner of ['b','h']){
  const league={complete:true,table:Object.keys(testClubs).map(club=>({club})),movements:[]}
  const cup={complete:true,champion:winner,movements:[]}
  const slots={}
  domesticAccess(slots,new Map([['GER.1',league],['GER.Cup',cup]]),testClubs)
  assert.deepEqual(slots['cl.direct'],['a','b','c','d'])
  assert.deepEqual(slots['el.direct'],winner==='b'?['e','f']:['h','e'])
  assert.deepEqual(slots['co.PM'],winner==='b'?['g']:['f'])
}
const tied={id:'tie',deciding:true,home:'a',away:'b',drawWinner:'b'}
assert.equal(playMatch(tied,testClubs,0,'tie',{},false,undefined,{hg:2,ag:2}).winner,'b')
assert.throws(()=>playMatch(tied,testClubs,0,'tie',{},false,undefined,{hg:2,ag:2,kicks:[3,4]}))
const meeting={home:'b',away:'a',score:{hg:1,ag:0},counts:true}
assert.equal(standings(['a','b'],[],{},{order:['headPoints']},1,'',[],[meeting])[0].club,'b')

// Optional read-only contract test with another prepared release. This
// substitutes files only in the in-memory fixture loader, never in the app.
const root=process.argv.slice(2).find(x=>!x.startsWith("--"))??join('public','clubs',databaseVersion)
const original=globalThis.fetch
try {
  for(const start of ['2026-01-01','2026-07-01']){
    if(estonia && start!=='2026-01-01') continue
    globalThis.fetch=async url=>{
      const path=new URL(url,'https://local.invalid/').pathname
      const base='/clubs/'+databaseVersion+'/'
      assert(path.startsWith(base+start+'/'))
      return new Response(readFileSync(join(root,path.slice(base.length))),{headers:{'content-type':'application/json'}})
    }
    const db=new ClubDatabase()
    const entries=[...(await db.index(start)).competitions,...generatedEntries(start)]
    const codes=entries.map(p=>p.competition)
    const rules={...pilotRules(2026),...domesticRules(start,2026)}
    const settings=levels(codes)
    const packs=await db.load(start,settings)
    const pool=new Map(packs.map(p=>[p.competition,p]))
    for(const [code,rule] of Object.entries({...rules,...domesticRules(start,start==='2026-01-01'?2025:2026)})) assert.equal(Object.keys(pool.get(code).clubs).length,rule.size,code)
    for(const code of codes){
      const linked=requiredBackground({[code]:'detailed'},start)
      assert(!linked[code])
      assert(Object.keys(linked).every(id=>pool.has(id)&&linked[id]==='background'))
      assert.deepEqual(requiredBackground({[code]:'detailed',...linked},start),{})
    }
    const reserve=await db.reserve(start,settings)
    for(const seed of estonia?[19]:extended?[19,729,42]:[19,729]){
      if(extended) assert.equal(codes.length,start==='2026-01-01'?280:223)
      const s=engine.create(packs,seed,settings,estonia?{reserve,domesticVersion:legacyEstonia?3:4}:{reserve})
      for(const item of entries){
        const e=engine.current(s,item.competition)
        assert.equal(!!e.deferred,opensLater(start,item.season,item.results,item.competition),item.competition)
        assert.equal(e.fixtures.filter(f=>f.score).length,item.results)
      }
      const step=advance(s,'2027-05-19')
      const full=advance(step,horizon+'-06-30')
      assert.equal(full.date,horizon+'-07-01')
      if(horizon===2050) for(const e of full.editions) for(const w of e.warnings)
        if(/eligibility exhausted|mandatory demotions|Forced relegations|eligible replacement|eligible candidates/i.test(w))
          console.log(start,seed,key(e),w)
      audit(full,step.editions,rules)
      if(estonia) {
        assert.equal(codes.length,280)
        for(const code of ['EST.2','EST.3']) {
          const division=year=>full.editions.find(e=>e.competition===code && e.season===year)
          const closed=division('2039'),next=division('2040')
          assert(closed.complete && next.table.length===10)
          const games=closed.fixtures.filter(f=>f.stage.startsWith('survival'))
          assert(games.length>=2 && games.every(f=>f.score))
          if(legacyEstonia && code==='EST.3') {
            assert.deepEqual(games.map(f=>[closed.clubs[f.home].name,closed.clubs[f.away].name]),[
              ['Trans U21 (Narva)','JK Tabasalu'],['JK Tabasalu','Trans U21 (Narva)']
            ])
          }
          console.log(s.version,code,closed.season,games.length,'playoff legs and 2040 rollover passed')
        }
      }
      const last=code=>full.editions.findLast(e=>e.competition===code&&e.complete)
      const first=code=>full.editions.find(e=>e.competition===code)
      assert.equal(last('ITA.Cup').fixtures.filter(f=>f.stage.startsWith('round-')).length,44)
      assert.equal(last('ESP.2').fixtures.filter(f=>f.stage==='promotion-final').length,2)
      assert.equal(last('FRA.2').fixtures.filter(f=>f.stage.startsWith('ladder')).length,2)
      if(start==='2026-01-01'){
        const cup=last('LIE.Cup')
        assert.equal(Object.keys(cup.clubs).length,2)
        assert(Object.values(cup.clubs).every(c=>c.association==='LIE'))
      }
      assert.equal(last('TUR.2').fixtures.filter(f=>f.stage!=='league').length,5)
      assert.equal(last('SCO.1').table[0].played,38)
      assert.equal(last('BEL.1').table[0].played,34)
      for (const [code,n,lastDay,restart] of [['GER.1',14,'12-20','01-08'],['GER.2',16,'12-20','01-15'],['FRA.1',14,'12-13','01-02']]){
        const games=last(code).fixtures.filter(f=>f.stage==='league')
        assert.equal(games.filter(f=>f.date<=(horizon-1)+'-'+lastDay).length,n*9)
        assert.equal(games[n*9].date,horizon+'-'+restart)
      }
      assert.equal(last('GER.2').fixtures.filter(f=>f.stage==='survival').length,2)
      assert(last('NED.1').continentalWinner)
      assert.equal(last('UEFA.cl').field.length,36)
      const fin=full.editions.find(e=>e.competition==='FIN.1'&&e.complete)
      assert.deepEqual(fin.table.map(r=>r.played),[...Array(6).fill(32),...Array(6).fill(27)])
      if(start==='2026-01-01'){
        assert(first('SCO.3').table.some(r=>r.adjustment===-15))
        assert.equal(first('BEL.1').table[0].played,40)
        assert.equal(first('AUT.1').table[0].played,32)
      } else {
        const ltu=first('LTU.1')
        const out=Object.keys(ltu.clubs).find(id=>!ltu.table.some(r=>r.club===id))
        assert(out && ltu.fixtures.filter(f=>f.home===out||f.away===out).every(f=>!f.counts))
      }
    }
    const sample=['SCO.3','ESP.2','GER.Cup','ITA.Cup','SWE.3.sodra','FIN.2','NOR.2','IRL.Cup','MLT.1','UEFA.el']
    const preview=create('Partial',start,sample.map(c=>pool.get(c)),levels(sample,'detailed'),17)
    const started=await startSimulation(preview,db)
    assert.equal(started.settings['SCO.1'],'background')
    assert.equal(started.settings['SCO.3'],'detailed')
    assert.equal(started.settings['SWE.3.norra'],undefined)
    const initial=started.snapshot.simulation.state
    const incompatible=copy(started)
    incompatible.snapshot.simulation.state.version='club-c2.1'
    incompatible.snapshot.simulation.version='club-c2.1'
    assert.throws(()=>validate(incompatible),/Invalid club engine snapshot/)
    const stop='2030-06-30'
    const detailed=advance(advance(initial,'2027-11-20'),stop)
    const bg=advance(initial,stop,levels(Object.keys(initial.settings)))
    engine.validate(copy(detailed),start,detailed.settings)
    for(const e of detailed.editions) for(const f of e.fixtures){
      if(f.source==='simulated') assert.equal(!!f.detail,sample.includes(e.competition))
      delete f.detail
    }
    assert.deepEqual(detailed.editions,bg.editions)
    validate(copy(started))
    const next=engine.apply(initial,{type:'rollover',competition:'MLT.1'})
    assert.notEqual(engine.current(next,'MLT.1').season,engine.current(initial,'MLT.1').season)
    db.close()
  }
} finally { globalThis.fetch=original }
