import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
let pending=0,peak=0
// Exercise ClubDatabase's release validation, generated packs and roster
// slicing. Only replace the HTTP transport with the checked-in catalogue.
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]
  assert(path&&!path.includes('..'),url)
  peak=Math.max(peak,++pending)
  try{return new Response(await readFile('club-data/'+path),{headers:{'Content-Type':'application/json'}})}
  finally{pending--}
}
try{
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const db=new ClubDatabase()
  const {schedule,pinnedAdvanceThrough}=await server.ssrLoadModule('/src/club/CalendarControls.tsx')
  const json=async path=>JSON.parse(await readFile(path,'utf8'))
  const sources=await json('src/club/openingSources.json')
  const engine=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {fixtureUpdate,applyFixtureUpdate,FixtureSession}=await server.ssrLoadModule('/src/club/fixtureSession.ts')
  for(const start of ['2026-01-01','2026-07-01']){
    const opening=await json('src/club/opening'+start.slice(5,7)+'.json')
    assert.deepEqual(Object.keys(sources[start]).sort(),Object.keys(opening).sort())
    const keys=(await readdir('club-data/c0-18/slices/'+start)).sort().slice(0,10).map(file=>file.slice(0,-5))
    peak=0
    const rosters=await db.realRosters(start,undefined,keys)
    assert(peak>0&&peak<=8)
    const slices=await Promise.all(keys.map(key=>db.realRosters(start,undefined,[key])))
    assert.deepEqual(rosters,Object.assign({},...slices))
    assert.deepEqual(Object.keys(rosters),Object.keys(rosters).sort())
    const settings={'ENG.1':'detailed','ENG.2':'background','ENG.FA':'background'}
    const packs=await db.load(start,settings)
    const t=saves.create('Replay',start,packs,settings,19,saves.currentEloPolicy)
    let active=await saves.startSimulation(t,db,true)
    const state=t=>t.snapshot.simulation.state
    // Changing a simulation level can preserve the snapshot by reference.
    // It must still discard the previous worker. Returning to the picker
    // can reuse a worker only for a fresh read, with no retained timeline.
    const session=new FixtureSession()
    const sent=[]
    const worker={postMessage:job=>sent.push(job),terminate:()=>sent.push('closed')}
    const previousWindow=globalThis.window
    globalThis.window=globalThis
    try{
      session.keep(worker,active)
      // A national receipt changes revision without replacing the club data.
      // Never reuse a retained worker for a different committed revision.
      assert.equal(session.take({...active,revision:active.revision+1}),undefined)
      session.keep(worker,active)
      // An upgrade without new roster data retains the legacy snapshot.
      const level=saves.change(active,{type:'level',competition:'ENG.2',level:'detailed'})
      assert.equal(level.snapshot,active.snapshot)
      assert.equal(session.take(level),undefined)
      // A downgrade now enables compact reports and rebuilds the snapshot.
      session.keep(worker,active)
      const light=saves.change(active,{type:'level',competition:'ENG.1',level:'background'})
      assert.equal(state(light).options.compactReports,true)
      assert.equal(state(active).options.compactReports,undefined)
      assert.notEqual(light.snapshot,active.snapshot)
      assert.equal(session.take(light),undefined)
      session.keep(worker,active)
      session.releaseClub()
      assert.equal(session.forRead(),worker)
      assert.equal(session.take(active),undefined)
      assert.deepEqual(sent,['closed','closed','closed',{forget:true}])
    }finally{
      session.take()
      if(previousWindow===undefined)delete globalThis.window
      else globalThis.window=previousWindow
    }
    const current=code=>engine.current(state(active),code)
    // Compare the live calendar with a cold worker rebuilding all editions.
    // January opens with league play, July includes an EFL draw.
    function calendar(t){
      const before=state(t)
      const list=schedule(before,undefined,'ENG.1','all','',24)
      const quick=schedule(before,undefined,'ENG.1','all','',1,true)
      assert.deepEqual(quick.shown,[list.shown[0]])
      assert.deepEqual(quick.nextClub,list.nextClub)
      const pinned=['ENG.2']
      const targeted=schedule(before,undefined,'ENG.1','pinned','',24,false,pinned)
      assert(targeted.shown.every(f=>f.competition==='ENG.2'))
      assert.deepEqual(targeted.nextPinned,targeted.shown[0])
      const hidden=schedule(before,undefined,'ENG.1','selected','no such fixture',1,true,pinned)
      assert.deepEqual(hidden.nextPinned,targeted.nextPinned,'Pins are independent of search and competition filters')
      assert.equal(schedule(before,undefined,'ENG.1','pinned','',24,false,[]).nextPinned,undefined)
      const pinDate=targeted.nextPinned?.date
      if(pinDate){
        const through=pinnedAdvanceThrough(before.date,targeted.nextPinned)
        assert(through)
        const skipped=saves.change(t,{type:'advance',through})
        assert.equal(skipped.date,pinDate===before.date?new Date(Date.parse(pinDate)+86400000).toISOString().slice(0,10):pinDate)
        if(pinDate>before.date){
          const game=engine.current(state(skipped),'ENG.2').fixtures.find(f=>f.id===targeted.nextPinned.id)
          const prior=engine.current(before,'ENG.2').fixtures.find(f=>f.id===targeted.nextPinned.id)
          assert(game&&prior)
          assert.deepEqual(game.score,prior.score,'Stopping before kickoff preserves any reservation')
          const live=engine.current(engine.effectiveClubState(state(skipped)),'ENG.2')
          assert(live.fixtures.some(f=>f.id===game.id&&!f.score),'Stop before the pinned kickoff')
        }
      }
      const national={names:{x:'X',y:'Y'},editions:[{active:true,id:'wc2030',name:'World Cup 2030',type:'WORLD_CUP',dates:[{date:before.date,scheduled:true,match:{id:'pin-national',homeId:'x',awayId:'y'}}]}]}
      const mixed=schedule(before,national,'ENG.1','pinned','',24,false,['national:WORLD_CUP'])
      assert.equal(mixed.nextPinned.id,'pin-national')
      assert.equal(mixed.shown.length,1)
      assert.equal(pinnedAdvanceThrough(before.date,mixed.nextPinned),before.date)
      // Exercise the incremental worker update on the first new simulation.
      // An earlier reserved-only date can advance without changing an edition.
      if(quick.shown[0].predetermined){
        const reserved={type:'advance',through:quick.shown[0].date}
        const activated=saves.change(t,reserved)
        assert.deepEqual(state(activated),engine.apply({...before,editions:[]},reserved,t.settings))
        assert.equal(engine.effectiveClubState(state(activated)).date,activated.date)
        saves.validate(structuredClone(saves.storageCopy(activated)))
      }
      const firstNew=before.editions.flatMap(e=>e.fixtures)
        .filter(f=>!f.score&&f.counts&&!f.historicalUnknown&&f.date>=before.date)
        .sort((a,b)=>a.date.localeCompare(b.date))[0]
      assert(firstNew)
      const action={type:'advance',through:firstNew.date}
      const next=saves.change(t,action)
      const cold=engine.apply({...before,editions:[]},action,t.settings)
      assert.deepEqual(state(next),cold)
      const update=fixtureUpdate(t,next)
      if(start==='2026-01-01'){
        assert.equal(state(next).ratingHistory,before.ratingHistory)
        assert(update)
        assert.equal(update.changes.length,state(next).editions.filter((e,i)=>e!==before.editions[i]).length)
        const result=applyFixtureUpdate(t,structuredClone(update))
        assert.equal(result.date,next.date)
        assert.deepEqual(result,next)
        assert(JSON.stringify(state(result))===JSON.stringify(cold),'Unexpected serialized calendar order')
        assert.equal(fixtureUpdate({...t,combinedStart:start},next),undefined)
        assert.throws(()=>applyFixtureUpdate({...t,combinedStart:start},{...update,revision:t.revision+1}))
      }else{
        assert.equal(update,undefined)
        assert.notEqual(state(next).ratingHistory,before.ratingHistory)
      }
      saves.validate(structuredClone(saves.storageCopy(next)))
      return next
    }
    calendar(active)
    function play(code,round){
      const edition=current(code)
      const {rounds,ready}=engine.competitionProgress(edition)
      const action=round?{type:'simulateRound',competition:code,season:edition.season,group:rounds[0]}:
        {type:'simulate',competition:code,match:ready.at(-1).id}
      const next=saves.change(active,action)
      const update=fixtureUpdate(active,next)
      assert(update,'expected an incremental league update')
      assert.equal(update.changes.length,1)
      const [change]=update.changes
      assert.equal(change.competition,code)
      assert.equal(change.fixtures.length,round?ready.filter(f=>f.stage===rounds[0].stage&&f.round===rounds[0].round&&f.leg===rounds[0].leg).length:1)
      assert(change.fixtures.every(f=>f.score&&f.date>=start&&!f.historicalUnknown))
      assert.equal(next.date,active.date)
      assert.equal(state(next).ratingHistory,state(active).ratingHistory)
      const result=applyFixtureUpdate(active,structuredClone(update))
      assert.deepEqual(state(result),state(next))
      for(const e of state(active).editions)if(e!==edition)assert(state(result).editions.includes(e))
      active=result
    }
    // Simulate out of order, across leagues and, in July, across Elo windows.
    play('ENG.1',false)
    play('ENG.2',false)
    play('ENG.1',true)
    play('ENG.2',true)
    play('ENG.1',false)
    saves.validate(structuredClone(saves.storageCopy(active)))
    if(start==='2026-01-01'){
      const next=calendar(active)
      assert(state(next).editions.filter((e,i)=>e!==state(active).editions[i]).length>=2)
    }
    const through=start==='2026-01-01'?'2026-01-13':'2026-08-31'
    active=saves.change(active,{type:'advance',through})
    play('ENG.1',true)
    saves.validate(structuredClone(saves.storageCopy(active)))
    const game=current('ENG.1').fixtures.find(f=>f.source==='simulated')
    const edit=saves.change(active,{type:'edit',competition:'ENG.1',match:game.id,score:{hg:1,ag:2}})
    assert.equal(fixtureUpdate(active,edit),undefined)
    saves.validate(edit)
    // A split is a dependency boundary. The final regular round must use
    // the full builder and materialize the groups, even off the shared clock.
    const competition='SCO.1'
    const levels={[competition]:'background'}
    const [scotland]=await db.load(start,levels)
    let season=engine.create([scotland],19,levels,{scoringPolicy:t.scoringPolicy,
      eloPolicy:t.eloPolicy,domesticPolicy:t.domesticPolicy,realRosters:{}})
    let regularRounds=0
    while(!engine.current(season,competition).splits){
      const e=engine.current(season,competition)
      const group=engine.competitionProgress(e).rounds[0]
      assert(group&&regularRounds++<50)
      const next=engine.apply(season,{type:'simulateRound',competition,season:e.season,group})
      if(engine.current(next,competition).splits)assert.notEqual(next.ratingHistory,season.ratingHistory)
      else assert.equal(next.ratingHistory,season.ratingHistory)
      season=next
    }
    engine.clubEngine.validate(season,start,levels)
    console.log('PASS',start,'out-of-order matches, rounds, clock catch-up, replay, edit and Scottish split',regularRounds)
  }
  db.close()
}finally{globalThis.fetch=original;await server.close()}
