// Integration checks for C3B. Uses the same private packs as test:clubs.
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
const busy=new Set()
function audit(s,opening,rules){
  const index=new Map(s.editions.map(e=>[key(e),e]))
  assert.equal(index.size,s.editions.length)
  busy.clear()
  let fixtures=0,routes=0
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
    if(year<2029) assert(e.complete && e.champion,'Unfinished '+key(e))
    if(rule){
      assert(e.table && e.table.length===(code==='LTU.1'&&s.start==='2026-07-01'?9:rule.size),key(e))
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
    if(code.endsWith('.Cup') && e.complete){
      const knockedOut=new Set()
      for(const f of e.fixtures) {
        assert(!knockedOut.has(f.home)&&!knockedOut.has(f.away),key(e))
        if(f.winner)knockedOut.add(f.winner===f.home?f.away:f.home)
      }
      assert.equal(knockedOut.size,Object.keys(e.clubs).length-1)
      assert(!knockedOut.has(e.champion))
    }
    const games=new Map(e.fixtures.map(f=>[f.id,f]))
    for(const f of opening.find(old=>key(old)===key(e))?.fixtures??[]) if(f.score) assert.deepEqual(games.get(f.id),f)
    for(const f of e.fixtures){
      fixtures++
      assert(f.date>=s.date||f.score,key(e))
      assert(f.date<next.slice(0,4)+(next.length===4?'-01-01':'-07-01'),key(e)+' spill '+f.date)
      if(f.firstLeg)assert(games.get(f.firstLeg).date<f.date)
      for(const id of [f.home,f.away]){
        const booked=id+'/'+f.date
        assert(!busy.has(booked),'Double booking '+key(e)+' '+booked)
        busy.add(booked)
      }
    }
    for(const m of e.movements){
      routes++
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
  console.log(s.start,s.seed,engine.history(s).length,'completed archives,',fixtures,'fixtures,',routes,'routes')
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
const root=process.argv[2]??join('public','clubs',databaseVersion)
const original=globalThis.fetch
try {
  for(const start of ['2026-01-01','2026-07-01']){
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
    for(const [code,rule] of Object.entries(rules)) assert.equal(Object.keys(pool.get(code).clubs).length,rule.size,code)
    for(const code of codes){
      const linked=requiredBackground({[code]:'detailed'},start)
      assert(!linked[code])
      assert(Object.keys(linked).every(id=>pool.has(id)&&linked[id]==='background'))
      assert.deepEqual(requiredBackground({[code]:'detailed',...linked},start),{})
    }
    const reserve=await db.reserve(start,settings)
    for(const seed of [19,729]){
      const s=engine.create(packs,seed,settings,{reserve})
      for(const item of entries){
        const e=engine.current(s,item.competition)
        assert.equal(!!e.deferred,opensLater(start,item.season,item.results,item.competition),item.competition)
        assert.equal(e.fixtures.filter(f=>f.score).length,item.results)
      }
      const step=advance(s,'2027-05-19')
      const full=advance(step,'2029-06-30')
      audit(full,step.editions,rules)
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
      assert.equal(last('BEL.1').table[0].played,start==='2026-01-01'?30:34)
      for (const [code,n,lastDay,restart] of [['GER.1',14,'12-20','01-08'],['GER.2',16,'12-20','01-15'],['FRA.1',14,'12-13','01-02']]){
        const games=last(code).fixtures.filter(f=>f.stage==='league')
        assert.equal(games.filter(f=>f.date<='2028-'+lastDay).length,n*9)
        assert.equal(games[n*9].date,'2029-'+restart)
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
