import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {create,apply,clubEngine,current}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {ratingLookup,settleRatings,performanceSwing,ratingExpectation}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
  const {calibratedRating,ratingSwing}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {requiredBackground}=await server.ssrLoadModule('/src/club/bridge.ts')
  const seed=402
  const policy=process.argv[2]??'half-year-v2'
  const v4=policy==='half-year-v4'||policy==='half-year-v5'||policy==='half-year-v6'||policy==='half-year-v7'
  const v3=policy==='half-year-v3'||v4
  for(const start of ['2026-01-01','2026-07-01']){
    const settings={'ENG.1':'background','ENG.2':'background','ENG.5':'background','SCO.3':'background','SCO.4':'background'}
    Object.assign(settings,requiredBackground(settings,start))
    const packs=await Promise.all(Object.keys(settings).map(async code=>validatePack(JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url))),start,code)))
    const before=JSON.stringify(packs)
    const fresh=create(packs,seed,settings,{eloPolicy:policy})
    assert.equal(fresh.ratingHistory.length,1)
    assert.equal(fresh.ratingHistory[0].date,start)
    const spurs=Object.values(current(fresh,'ENG.1').clubs).find(c=>c.name==='Tottenham Hotspur FC')
    const forest=Object.values(current(fresh,'ENG.1').clubs).find(c=>c.name==='Nottingham Forest FC')
    assert.equal(fresh.ratingHistory[0].changes[spurs.id].before,start.endsWith('01-01')?1840:v3?1830:1814)
    assert.equal(fresh.ratingHistory[0].changes[forest.id].before,start.endsWith('01-01')?1772:1816)
    assert(Math.abs(fresh.ratingHistory[0].changes[spurs.id].after-fresh.ratingHistory[0].changes[spurs.id].before)<=(v4?20:v3?40:12))
    assert.equal(fresh.options.chaos,v3?55:undefined)
    if(v4)assert(Object.values(fresh.ratingHistory[0].changes).every(c=>Math.abs(c.after-c.before)<=20))
    const arsenal=Object.values(current(fresh,'ENG.1').clubs).find(c=>c.name==='Arsenal FC')
    assert.equal(calibratedRating(arsenal.id,start),start.endsWith('01-01')?2013:2017)
    assert.equal(fresh.ratingHistory[0].changes[arsenal.id].before,calibratedRating(arsenal.id,start))
    assert.equal(ratingLookup(fresh.ratingHistory)(arsenal,start),fresh.ratingHistory[0].changes[arsenal.id].after)
    assert.deepEqual(create(packs,seed,settings,{eloPolicy:policy}),fresh)
    assert.notDeepEqual(create(packs,seed+1,settings,{eloPolicy:policy}).ratingHistory,fresh.ratingHistory)
    assert.equal(JSON.stringify(packs),before)
    const old=create(packs,seed,settings,{eloPolicy:'half-year-v1'})
    assert.equal(old.ratingHistory.length,0)
    assert.equal(Object.values(current(old,'ENG.1').clubs).find(c=>c.id===arsenal.id).simulationElo,undefined)
    const through=start.endsWith('01-01')?'2026-06-30':'2026-12-31'
    const done=apply(fresh,{type:'advance',through})
    assert.equal(done.ratingHistory.length,2)
    assert.equal(done.ratingHistory[1].date,start.endsWith('01-01')?'2026-07-01':'2027-01-01')
    assert(done.ratingHistory[1].matches>0)
    assert.deepEqual(settleRatings(done),done.ratingHistory)
    clubEngine.validate(JSON.parse(JSON.stringify(done)),start,settings)
    const half=apply(fresh,{type:'advance',through:start.endsWith('01-01')?'2026-03-31':'2026-09-30'})
    assert.deepEqual(apply(half,{type:'advance',through}),done)
    if(start==='2026-07-01'&&v3){
      const edition=current(fresh,'ENG.1')
      const future=edition.fixtures.find(f=>f.date>='2027-01-01'&&!f.score)
      assert(future)
      const manual=apply(fresh,{type:'simulate',competition:'ENG.1',match:future.id})
      const score=current(manual,'ENG.1').fixtures.find(f=>f.id===future.id).score
      assert(score)
      const advanced=apply(manual,{type:'advance',through:'2026-12-31'})
      assert.equal(advanced.ratingHistory.at(-1).date,'2027-01-01')
      assert.deepEqual(current(advanced,'ENG.1').fixtures.find(f=>f.id===future.id).score,score)
      clubEngine.validate(JSON.parse(JSON.stringify(advanced)),start,settings)
      console.log('January settlement preserves an explicitly simulated future result')
    }
    const save=saves.create('Elo V2',start,packs,settings,seed,policy)
    const stored=saves.storageCopy(saves.change(save,{type:'begin'}))
    saves.validate(structuredClone(stored))
    assert.equal(stored.snapshot.simulation.state.ratingHistory[0].date,start)
    console.log(start,'opening override, seeded variance, checkpoint, split advance, legacy policy and save replay passed')
  }
  // Real linked UEFA and domestic snapshot with all reserve clubs.
  for(const start of ['2026-01-01','2026-07-01']){
    const fs=async name=>JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/'+name+'.json',import.meta.url)))
    const settings=Object.fromEntries(['UEFA.cl','UEFA.el','UEFA.co','ENG.1','ENG.2','SWE.1'].map(c=>[c,'background']))
    const packs=await Promise.all(Object.keys(settings).map(c=>fs('core/'+c)))
    const reserve=(await fs('reserve')).clubs
    const initial=create(packs,1701,settings,{eloPolicy:policy,reserve})
    const through=start.endsWith('01-01')?'2026-06-30':'2026-12-31'
    const advanced=apply(initial,{type:'advance',through})
    assert(advanced.ratingHistory.at(-1).matches>0)
    assert(Object.keys(initial.ratingHistory[0].changes).every(id=>advanced.ratingHistory.at(-1).changes[id]))
    clubEngine.validate(JSON.parse(JSON.stringify(advanced)),start,settings)
    console.log(start,'linked UEFA + reserve checkpoint and deterministic replay passed')
  }
  // Compare identical synthetic match evidence under domestic and European weighting.
  const clubs={a:{id:'a',name:'A',association:'ENG',elo:1500},b:{id:'b',name:'B',association:'ENG',elo:1500}}
  const make=competition=>({start:'2026-01-01',date:'2026-07-01',seed,options:{eloPolicy:policy},packs:[],settings:{},played:[],edits:{},editions:[{competition,clubs,fixtures:[{id:'sample',home:'a',away:'b',date:'2026-02-01',score:{hg:1,ag:0},counts:true,neutral:true}]}]})
  const domestic=settleRatings(make('ENG.1'))[1].changes
  const european=settleRatings(make('UEFA.cl'))[1].changes
  assert(european.a.after>domestic.a.after)
  assert(european.b.after<domestic.b.after)
  console.log('European gain bonus and stronger loss weighting passed')
  const leagueClubs={a:{...clubs.a,elo:1800},b:{...clubs.b,elo:1200}}
  const drift=make('ENG.1')
  drift.packs=[{competition:'ENG.1',tier:1,clubs:leagueClubs}]
  drift.editions=[{competition:'ENG.1',season:'2025-26',clubs:leagueClubs,table:[{club:'a'},{club:'b'}],fixtures:[]}]
  const ledger=settleRatings(drift)
  const [open,settlement]=ledger
  const movement=id=>settlement.changes[id].after-open.changes[id].after-(v4?0:ratingSwing(seed,id,settlement.date,v3?35:26))
  assert(movement('a')<0&&movement('b')>0)
  assert(Math.abs(movement('a'))<=12&&Math.abs(movement('b'))<=12)
  console.log('League mean drift is bounded and moves clubs in both directions')
  if(v4){
    const date='2027-01-01',n=19
    const expected=n*ratingExpectation(2000,1770,0)
    assert.equal(performanceSwing(seed,'city',date,15-expected,n),0)
    const above=performanceSwing(seed,'city',date,15-10,n)
    const below=performanceSwing(seed,'city',date,7-expected,n)
    assert(above>0&&above<=35);assert(below<0&&below>=-35)
    assert.equal(performanceSwing(seed,'city',date,0,0),0)
    assert.equal(performanceSwing(seed,'city',date,15-expected,n),0)
    assert(Math.abs(performanceSwing(seed,'city',date,.5,1))<Math.abs(performanceSwing(seed,'city',date,9.5,19)))
    // Full settlement, not just the standalone helper: 19 neutral matches
    // between a 2000 and a 1770 club, with the favourite winning 15.
    const fixtureState=make('ENG.1')
    fixtureState.editions[0].clubs={a:{...clubs.a,elo:2000},b:{...clubs.b,elo:1770}}
    fixtureState.editions[0].fixtures=Array.from({length:n},(_,i)=>({
      id:'neutral-'+i,home:'a',away:'b',date:'2026-02-'+String(i+1).padStart(2,'0'),score:{hg:i<15?1:0,ag:i<15?0:1},counts:true,neutral:true
    }))
    const expectedActual=ratingExpectation(2000,1770,0)
    const regular=15*Math.round(1200*(1-expectedActual)*(1-(2000-1930)/600))+4*Math.round(1200*(-expectedActual))
    const settled=settleRatings(fixtureState)[1].changes.a
    assert.equal(settled.after,Math.round((2000+regular/100)*100)/100)
    assert.equal(settled.played,19)
    // T1 settles each fixture key once even if the same report is repeated.
    const fixtures=fixtureState.editions[0].fixtures
    fixtures.push({...fixtures[0]})
    assert.deepEqual(settleRatings(fixtureState)[1].changes.a,settled)
    console.log('15/19 expected wins => zero extra bonus; genuine over/underperformance =>',above,below)
    // With no fixtures, no development bonus is awarded to reserve/idle clubs.
    const idle=make('UEFA.cl');idle.packs=[{competition:'UEFA.cl',tier:null,clubs}];idle.editions[0].fixtures=[]
    const idleLedger=settleRatings(idle)
    assert.equal(idleLedger[1].changes.a.before,idleLedger[1].changes.a.after)
    assert.equal(idleLedger[1].changes.b.before,idleLedger[1].changes.b.after)
  }
  // First-season title diversity from the edited July snapshot. No promise of
  // exact future championship frequencies from this small sample.
  const start='2026-07-01',code='ENG.1',settings={[code]:'background'}
  const pack=validatePack(JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url))),start,code)
  const champs=[]
  for(let i=1;i<=12;i++){
    const state=create([pack],i,settings,{eloPolicy:policy})
    const season=current(state,code).season
    const finished=apply(state,{type:'simulateCompetition',competition:code,season})
    champs.push(current(finished,code).clubs[current(finished,code).champion].name)
  }
  assert(new Set(champs).size>1)
  console.log('12 seeded Premier League champions:',champs.join(', '))
  for(const i of [1,2,3]){
    const initial=create([pack],i,settings,{eloPolicy:policy})
    const long=apply(initial,{type:'advance',through:'2031-06-30'})
    console.log('Premier League 2026–31 seed',i,long.editions.filter(e=>e.competition===code&&e.champion).map(e=>e.clubs[e.champion].name).join(', '))
  }
} finally {await server.close()}
