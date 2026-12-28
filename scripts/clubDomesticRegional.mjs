import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const fetchOriginal=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase,validClub}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion,leaguePhases}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {tableMarks}=await server.ssrLoadModule('/src/club/tableInsights.ts')
  const db=new ClubDatabase()
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const jan='2026-01-01',jul='2026-07-01'
  const ed=(s,c,season)=>s.editions.find(e=>e.competition===c&&e.season===season)
  const open=async(start,codes,seed=41)=>{
    const settings=resolveSelection(codes,start)
    return create(await db.load(start,settings),seed,settings,opts)
  }
  const validate=s=>clubEngine.validate(JSON.parse(JSON.stringify(s)),s.start,s.settings)
  for(const start of [jan,jul]){
    const s=await open(start,{'CAN.1':'detailed','GHA.1':'background','NGA.1':'background'})
    const first=ed(s,'CAN.1','2026')
    assert.equal(first.fixtures.filter(f=>f.source==='historical').length,start===jul?40:0)
    const end=apply(s,{type:'advance',through:'2028-12-31'})
    const c=ed(end,'CAN.1','2026')
    assert(c.complete&&c.champion)
    assert.equal(c.table.length,8);assert(c.table.every(r=>r.played===28))
    assert.equal(c.fixtures.filter(f=>f.counts&&f.stage==='league').length,112)
    const semis=c.fixtures.filter(f=>f.stage==='title-SF')
    const final=c.fixtures.find(f=>f.stage==='title-final')
    assert.equal(semis.length,4);assert.equal(final.winner,c.champion)
    assert(c.table.findIndex(r=>r.club===final.home)<c.table.findIndex(r=>r.club===final.away))
    assert(c.table.every((r,i,a)=>!i||a[i-1].points>=r.points))
    for(const code of ['GHA.1','NGA.1']){
      const d=ed(end,code,'2026-27')
      assert(d.complete);assert(d.table.every(r=>r.played===(code==='GHA.1'?34:38)))
      assert.equal(d.movements.filter(m=>m.kind==='relegation').length,start===jan?(code==='GHA.1'?3:4):0)
    }
    validate(end)
    console.log('PASS',start,'Canada 112 matches and separate regular title/playoffs; CAF top flights')
  }
  for(const start of [jan,jul]){
    const s=await open(start,{'MEX.1':'detailed'})
    const first=ed(s,'MEX.1',start===jan?'2025-26':'2026-27')
    assert.equal(Object.keys(first.clubs).length,18)
    assert(Object.values(first.clubs).some(c=>c.name===(start===jan?'Mazatlán FC':'Atlante')))
    if(start===jan){
      assert.equal(first.clubs[first.periodChampions.opening].name,'Deportivo Toluca FC')
      assert.equal(first.phaseTables.opening[0].points,37)
      assert.equal(first.fixtures.filter(f=>f.stage.startsWith('opening')).length,0)
    }
    assert(first.fixtures.every(f=>f.date>=start))
    const end=apply(s,{type:'advance',through:'2028-06-30'})
    for(const season of [first.season,'2027-28']){
      const e=ed(end,'MEX.1',season),restored=season==='2025-26'
      assert(e.complete&&e.periodChampions.opening&&e.periodChampions.closing)
      assert.equal(e.champion,e.periodChampions.closing)
      const {completedRounds,current}=leaguePhases(e)
      const phases=[...completedRounds,current]
      assert(phases.some(p=>p.label==='Apertura')&&phases.some(p=>p.label==='Clausura final'))
      const marks=tableMarks(e,end.packs.find(p=>p.competition==='MEX.1'),end.packs,[],end)
      for(const club of Object.values(e.periodChampions))assert(marks.get(club)?.some(m=>m.kind==='champion'))
      assert(e.table.every(r=>r.played===34))
      assert.equal(e.movements.length,0)
      for(const stage of restored?['closing']:['opening','closing']){
        const games=e.fixtures.filter(f=>f.stage===stage)
        assert.equal(games.length,153)
        assert(e.phaseTables[stage].every(r=>r.played===17))
        assert.equal(e.fixtures.filter(f=>f.stage.startsWith(stage+'-')).length,14)
        assert(e.fixtures.filter(f=>f.stage.startsWith(stage+'-')&&f.leg===2&&f.stage!==stage+'-final').every(f=>f.drawWinner===f.home&&f.noExtraTime))
        assert.equal(e.fixtures.find(f=>f.stage===stage+'-final'&&f.leg===2).winner,e.periodChampions[stage])
      }
      if(!restored){
        const opening=new Set(e.fixtures.filter(f=>f.stage==='opening').map(f=>f.home+'/'+f.away))
        assert(e.fixtures.filter(f=>f.stage==='closing').every(f=>opening.has(f.away+'/'+f.home)))
      }
    }
    validate(end)
    assert.deepEqual(apply(apply(s,{type:'advance',through:'2027-06-30'}),{type:'advance',through:'2028-06-30'}).editions,end.editions)
    console.log('PASS',start,'Liga MX separate champions, 34-game aggregate, closed field and seeded rollover')
  }
  const s=await open(jan,{'ALG.2.ce':'detailed'})
  assert.equal(s.settings['ALG.2.cw'],'background')
  const end=apply(s,{type:'advance',through:'2028-07-01'})
  for(const season of ['2026-27','2027-28']){
    const top=ed(end,'ALG.1',season),a=ed(end,'ALG.2.ce',season),b=ed(end,'ALG.2.cw',season)
    assert(top.complete&&a.complete&&b.complete)
    assert.equal(top.movements.filter(m=>m.kind==='relegation').length,3)
    assert.equal([a,b].flatMap(e=>e.movements.filter(m=>m.kind==='promotion')).length,3)
    const games=[a,b].flatMap(e=>e.fixtures.filter(f=>['regional-SF','regional-final'].includes(f.stage)))
    assert.equal(games.length,3)
    assert(games.every(f=>f.neutral&&f.directKicks))
    assert.equal(new Set([...Object.keys(top.clubs),...Object.keys(a.clubs),...Object.keys(b.clubs)]).size,48)
  }
  validate(end)
  console.log('PASS Algeria neutral cross-group playoff and three-club exchange for two rollovers')
  // Egypt's asymmetric contraction retains every club in the linked
  // second division; the incomplete January opening has no inferred awards.
  for(const start of [jan,jul]){
    const beginning=await open(start,{'EGY.1':'detailed'})
    assert.equal(beginning.settings['EGY.2'],'background')
    const end=apply(beginning,{type:'advance',through:'2029-07-01'})
    if(start===jan){const opening=ed(end,'EGY.1','2025-26');assert(opening.deferred&&!opening.champion&&!opening.movements.length)}
    for(let year=2026;year<=2028;year++){
      const label=year+'-'+String(year+1).slice(-2), next=(year+1)+'-'+String(year+2).slice(-2)
      const top=ed(end,'EGY.1',label),lower=ed(end,'EGY.2',label)
      const nt=ed(end,'EGY.1',next),nl=ed(end,'EGY.2',next)
      const size=Math.max(19,(start===jan?21:20)-(year-2026))
      assert(top.complete&&lower.complete)
      assert.equal(top.table.length,size)
      assert.equal(top.table[0].played,size>19?2*size-16:36)
      if(size>19){assert.deepEqual(top.splits.map(g=>g.length),[size-14,14]);assert.equal(top.table.at(-1).played,size+12)}
      assert.equal(top.movements.filter(m=>m.kind==='relegation').length,size>19?4:3)
      assert.equal(lower.movements.filter(m=>m.kind==='promotion').length,3)
      assert.equal(Object.keys(nt.clubs).length,Math.max(19,size-1))
      assert.equal(Object.keys(nl.clubs).length,Object.keys(lower.clubs).length+(size>19?1:0)-(start===jan&&year===2026?1:0))
      for(const m of top.movements.filter(m=>m.kind==='relegation'))assert(nl.clubs[m.club]&&!nt.clubs[m.club])
      for(const m of lower.movements.filter(m=>m.kind==='promotion'))assert(nt.clubs[m.club]&&!nl.clubs[m.club])
    }
    validate(end)
    console.log('PASS',start,'Egypt phased league, asymmetric contraction and balanced later exchanges')
  }
  for(const start of [jan,jul]){
    const initial=await open(start,{'KOR.1':'detailed'})
    const end=apply(initial,{type:'advance',through:'2029-12-31'})
    const first=start===jan?'2026':'2027',next=String(Number(first)+1)
    const top=ed(end,'KOR.1',first),lower=ed(end,'KOR.2',first)
    assert(top.complete&&lower.complete);assert.deepEqual(top.splits.map(g=>g.length),[6,6]);assert(top.table.every(r=>r.played===38))
    assert.equal(lower.table.length,17);assert(lower.table.every(r=>r.played===32))
    const military=Object.values(top.clubs).find(c=>c.name==='Gimcheon Sangmu').id
    assert(top.movements.some(m=>m.club===military&&m.kind==='relegation'))
    const semis=lower.fixtures.filter(f=>f.stage==='promotion-SF'),final=lower.fixtures.filter(f=>f.stage==='promotion-final')
    assert.equal(semis.length,2);assert(semis.every(f=>f.drawWinner===f.home&&f.noExtraTime))
    assert.equal(final.length,top.table.at(-1).club===military?2:1)
    const survival=lower.fixtures.filter(f=>f.stage==='survival')
    assert.equal(survival.length,top.table.at(-1).club===military?0:2)
    assert.equal(Object.keys(ed(end,'KOR.1',next).clubs).length,14)
    assert.equal(ed(end,'KOR.2',next).table.length,15)
    assert(ed(end,'KOR.1',next).table.every(r=>r.played===39))
    assert(!ed(end,'KOR.1',next).splits)
    validate(end)
    console.log('PASS',start,'K League conditional expansion, semifinals, survival and 14/15 club rollover')
  }
  // Cover the less common conditional branch explicitly: Gimcheon last
  // means two legs in the final and no interdivision survival game.
  let lastSeed
  for(let seed=1;seed<=96&&!lastSeed;seed++){
    const initial=await open(jan,{'KOR.1':'background','KOR.2':'background'},seed)
    const end=apply(initial,{type:'advance',through:'2026-12-31'})
    const top=ed(end,'KOR.1','2026'),lower=ed(end,'KOR.2','2026')
    if(top.clubs[top.table.at(-1).club].name!=='Gimcheon Sangmu')continue
    assert(top.complete&&lower.complete)
    assert.equal(lower.fixtures.filter(f=>f.stage==='promotion-final').length,2)
    assert.equal(lower.fixtures.filter(f=>f.stage==='survival').length,0)
    assert.equal(top.movements.filter(m=>m.kind==='relegation').length,1)
    assert.equal(lower.movements.filter(m=>m.kind==='promotion').length,3)
    validate(end);lastSeed=seed
  }
  assert(lastSeed,'Gimcheon-last conditional branch not exercised')
  console.log('PASS Korean two-leg final without survival playoff, seed',lastSeed)
  // Explicit database-only boundary keeps ratings and membership intact,
  // without representing weighted selections as played playoff results.
  for(const [host,start,year,next,upperSize,lowerSize] of [['EGY',jul,'2026-27','2027-28',19,21],['KOR',jan,'2026','2027',14,15]]){
    const initial=await open(start,{[host+'.1']:'detailed',[host+'.2']:'database-only'})
    assert.equal(initial.settings[host+'.2'],'database-only')
    const end=apply(initial,{type:'advance',through:'2028-12-31'})
    const top=ed(end,host+'.1',next),lower=ed(end,host+'.2',next)
    assert.equal(top.table.length,upperSize)
    assert.equal(Object.keys(lower.clubs).length,lowerSize)
    assert(lower.complete&&!lower.table&&!lower.fixtures.length)
    for(const m of ed(end,host+'.1',year).movements.filter(m=>m.kind==='relegation'))assert(lower.clubs[m.club])
    validate(end)
    console.log('PASS',host,'database-only boundary and retained relegated identities')
  }
  const jam=await open(jan,{'JAM.1':'detailed'})
  const jamEnd=apply(jam,{type:'advance',through:'2028-07-01'})
  const j=ed(jamEnd,'JAM.1','2026-27')
  assert(j.complete&&j.table.every(r=>r.played===39))
  assert.equal(j.fixtures.filter(f=>f.stage==='title-QF').length,4)
  assert.equal(j.fixtures.filter(f=>f.stage==='title-SF').length,4)
  assert(j.fixtures.filter(f=>f.stage.startsWith('title-')).every(f=>f.neutral))
  assert.equal(j.fixtures.find(f=>f.stage==='title-final').winner,j.champion)
  validate(jamEnd)
  console.log('PASS Jamaica 39-match regular stage and six-team neutral championship')
  const rsa=await open(jan,{'RSA.1':'detailed'})
  assert.equal(rsa.settings['RSA.2'],'background')
  const rsaEnd=apply(rsa,{type:'advance',through:'2028-07-01'})
  for(const season of ['2026-27','2027-28']){
    const top=ed(rsaEnd,'RSA.1',season),lower=ed(rsaEnd,'RSA.2',season)
    assert(top.complete&&lower.complete)
    const games=lower.fixtures.filter(f=>f.stage==='survival-pool')
    assert.equal(games.length,6)
    assert.equal(lower.finalPool.length,3)
    assert(lower.finalPool.every(r=>r.played===4))
    const incumbent=top.table.at(-2).club
    assert(lower.finalPool.some(r=>r.club===incumbent))
    const winner=lower.finalPool[0].club
    const movements=top.movements.filter(m=>m.kind==='relegation')
    assert.equal(movements.length,winner===incumbent?1:2)
    assert.equal(lower.movements.filter(m=>m.kind==='promotion').length,movements.length)
  }
  validate(rsaEnd)
  console.log('PASS South Africa one direct exchange plus three-club survival pool for two rollovers')
  assert(validClub('west-SUI-97b502be13c3a9951564'))
  assert(!validClub('west-SUI-00000000000000000000'))
  const swi=await open(jul,{'SUI.4.1':'detailed'})
  const se=apply(swi,{type:'advance',through:'2028-07-01'})
  const t=ed(se,'SUI.3','2026-27'),groups=[1,2,3].map(i=>ed(se,'SUI.4.'+i,'2026-27'))
  assert(t.complete&&groups.every(e=>e.complete))
  assert(groups.every(e=>e.table.length===16))
  assert.equal(groups.flatMap(e=>e.movements.filter(m=>m.kind==='promotion')).length,2)
  assert.equal(t.movements.filter(m=>m.kind==='relegation').length,2)
  const lie=groups.flatMap(e=>Object.values(e.clubs)).find(c=>c.name==='FC USV Eschen/Mauren')
  assert.equal(lie.association,'LIE')
  validate(se)
  console.log('PASS Swiss July promotion league and three linked fourth-tier groups, cross-border identity')
}finally{globalThis.fetch=fetchOriginal;await server.close()}
