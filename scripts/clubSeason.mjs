import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {apply,create,current,competitionProgress,clubEngine,effectiveClubState:live}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {changeCombined}=await server.ssrLoadModule('/src/club/combinedSaves.ts')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {SeasonActions}=await server.ssrLoadModule('/src/club/SeasonActions.tsx')
  const {Matches}=await server.ssrLoadModule('/src/club/Competition.tsx')
  for(const start of ['2026-01-01','2026-07-01']){
    const pack=async code=>validatePack(JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url))),start,code)
    const settings={'ENG.1':'detailed','SWE.1':'background','ENG.2':'background'}
    const packs=await Promise.all(Object.keys(settings).map(pack))
    const initial=create(packs,1701,settings,{eloPolicy:'half-year-v1'})
    const restore=s=>{
      const copy=JSON.parse(JSON.stringify(s))
      clubEngine.validate(copy,start,settings)
      return copy
    }
    const eng=s=>current(s,'ENG.1')
    const progress=s=>competitionProgress(eng(s))
    const {competition,season,ready,rounds}=progress(initial)
    const controls=s=>renderToStaticMarkup(createElement(SeasonActions,{edition:eng(s),act:()=>{}}))
    assert.match(controls(initial),/Play round/)
    assert.match(controls(initial),/Play competition/)
    const markup=renderToStaticMarkup(createElement(Matches,{edition:eng(initial),act:()=>{},playable:true,detailed:true}))
    assert.match(markup,/Enter result/)
    assert.match(markup,/Sim Match/)
    const match=ready.at(-1).id
    const one={type:'simulate',competition,match}
    const entered=restore(apply(initial,{...one,type:'edit',score:{hg:0,ag:0}}))
    assert.equal(entered.date,start)
    assert.equal(progress(entered).ready.length,ready.length-1)
    assert.equal(eng(entered).fixtures.find(f=>f.id===match).source,'edited')
    const first=apply(restore(initial),one)
    assert.equal(first.date,start)
    assert.equal(first.played.length,1)
    assert.equal(apply(first,one),first)
    const group=rounds[Math.floor(rounds.length/2)]
    const round={type:'simulateRound',competition,season,group}
    const partial=apply(first,round)
    assert(partial.played.length>1)
    assert.equal(apply(partial,round),partial)
    const finish={type:'simulateCompetition',competition,season}
    const done=restore(apply(partial,finish))
    assert.equal(progress(done).status,'complete')
    assert.match(controls(done),/Competition complete/)
    const timeline=saves.create('Season',start,packs,settings,1701,'half-year-v1')
    const saved=saves.storageCopy(saves.change(saves.change(timeline,{type:'begin'}),finish))
    saves.validate(structuredClone(saved))
    assert.equal(saved.date,start)
    assert.equal(done.date,start)
    assert.equal(apply(done,finish),done)
    assert.deepEqual(eng(done),eng(apply(initial,finish)))
    assert.equal(eng(done).fixtures.length,380)
    assert.equal(new Set(done.played).size,done.played.length)
    assert.deepEqual(current(done,'SWE.1'),current(initial,'SWE.1'))
    assert.deepEqual(current(done,'ENG.2').fixtures,current(initial,'ENG.2').fixtures)
    assert.deepEqual(eng(done).fixtures.filter(f=>f.source==='historical'),eng(initial).fixtures.filter(f=>f.source==='historical'))
    const national={}
    const combined=changeCombined({national,start,date:start,settings,snapshot:{simulation:{state:initial,version:initial.version}}},one)
    assert.equal(combined.national,national)
    assert.deepEqual(combined.snapshot.simulation.state,first)
    const scores=s=>eng(s).fixtures.map(f=>[f.id,f.score])
    if(start==='2026-07-01'){
      const settled=restore(apply(done,{type:'advance',through:'2026-12-31'}))
      assert.deepEqual(scores(settled),scores(done))
    }
    const seasonStep={type:'advanceSeason',competition,season}
    const advanced=restore(apply(done,seasonStep))
    assert.deepEqual(advanced,apply(done,{type:'advance',through:(parseInt(season)+1)+'-06-30'}))
    assert.throws(()=>apply(advanced,seasonStep),/already advanced/)
    const summer=apply(initial,{...seasonStep,competition:'SWE.1',season:'2026'})
    assert.equal(summer.date,'2027-01-01')
    assert.equal(current(summer,'SWE.1').season,'2027')
    const shared=changeCombined(timeline,{type:'beginCombined',date:start,reserve:[]})
    const before=JSON.stringify(shared)
    const result=changeCombined(shared,seasonStep)
    assert.equal(JSON.stringify(shared),before)
    assert.equal(result.date,advanced.date)
    assert.equal(result.national.world.currentYear,parseInt(result.date))
    saves.validate(result)
    const retry=changeCombined(JSON.parse(before),seasonStep)
    assert.deepEqual(JSON.parse(JSON.stringify(result)),JSON.parse(JSON.stringify(retry)))
    const lower=current(done,'ENG.2')
    const both=restore(apply(done,{...finish,competition:lower.competition,season:lower.season}))
    assert.equal(live(initial),initial)
    assert.equal(live(both),live(both))
    assert.deepEqual(live(both).editions,initial.editions)
    const midway=apply(both,{type:'advance',through:start==='2026-07-01'?'2026-12-31':'2026-03-31'})
    const active=eng(live(midway))
    assert(!active.complete&&!active.champion&&!active.movements.length)
    assert.equal(active.table.reduce((n,r)=>n+r.played,0),
      2*eng(both).fixtures.filter(f=>f.counts&&f.date<midway.date).length)
    const june=apply(midway,{type:'advance',through:(parseInt(season)+1)+'-06-29'})
    assert.equal(live(june),june)
    assert.equal(eng(june).season,season)
    const july=restore(apply(june,seasonStep))
    for(const id of current(june,'ENG.2').promoted)assert(eng(july).clubs[id])
    for(const m of eng(june).movements)if(m.kind==='relegation')assert(!eng(july).clubs[m.club])
    const championship=current(both,'ENG.2')
    const final=championship.fixtures.findLast(f=>f.deciding&&f.winner&&!f.firstLeg)
    assert(final)
    const reverse=final.winner===final.home?{hg:0,ag:1}:{hg:1,ag:0}
    const flipped=restore(apply(both,{type:'edit',competition:'ENG.2',match:final.id,score:reverse}))
    assert(!current(flipped,'ENG.2').promoted.includes(final.winner))
    const semi=championship.fixtures.find(f=>f.firstLeg&&[final.home,final.away].includes(f.winner))
    assert.throws(()=>apply(done,{type:'simulateCompetition',competition,season:'stale'}),/Stale/)
    assert(semi)
    {
      const changed=restore(apply(both,{type:'edit',competition:'ENG.2',match:semi.id,
        score:semi.home===semi.winner?{hg:0,ag:50}:{hg:50,ag:0}}))
      assert(!current(changed,'ENG.2').fixtures.some(f=>f.id===final.id))
      assert(changed.invalidated.some(k=>k.endsWith('/'+final.id)))
    }
    const relegated=s=>eng(s).movements.filter(m=>m.kind==='relegation').map(m=>m.club)
    assert.equal(relegated(both).length,3)
    const club=relegated(both)[0]
    let edited=both
    for(const f of eng(both).fixtures.filter(f=>f.home===club||f.away===club)){
      edited=apply(edited,{type:'edit',competition,match:f.id,score:f.home===club?{hg:5,ag:0}:{hg:0,ag:5}})
      if(!relegated(edited).includes(club))break
    }
    assert.equal(relegated(restore(edited)).length,3)
    assert(!relegated(edited).includes(club))
    assert.notDeepEqual(eng(edited).table,eng(both).table)
    assert.deepEqual(current(edited,'SWE.1'),current(initial,'SWE.1'))
    console.log(start,'isolated match, round, league, history, replay, shared date and relegation passed')
  }
}finally{await server.close()}
