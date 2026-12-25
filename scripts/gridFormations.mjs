import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name)
const json=x=>JSON.parse(JSON.stringify(x))
let seed=57
const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
const originalRandom=Math.random
try{
  const [m,l,e,sim,world,rosters,ctx,commands,validate,edits,ui]=await Promise.all([
    'engine/management.ts','engine/lineups.ts','engine/scoringExposure.ts','engine/simulator.ts','engine/worldBuilder.ts',
    'engine/squads.ts',
    'engine/simulationContext.ts','engine/timelineCommands.ts','save/validate.ts','engine/matchChanges.ts','components/TeamEditor.tsx'
  ].map(load))
  for(const [f,grid] of Object.entries(m.presetGrids)){
    assert(m.validGrid(grid),f)
    assert.deepEqual(grid.map(c=>m.position(m.gridRole(c))),m.roles(f).map(m.position),f)
    assert.equal(m.formationName({formation:f}),f)
  }
  const base=[...m.presetGrids['4-4-2']], custom=m.moveGrid(base,1,20)
  assert.equal(custom[1],20)
  assert.equal(base[1],25)
  assert.deepEqual(m.moveGrid(base,1,26).slice(0,3),[32,26,25])
  assert.deepEqual(m.moveGrid(base,0,0),base)
  assert.deepEqual(m.moveGrid(base,3,32),base)
  for(const grid of [null,{},'grid',[],base.slice(1),[...base,2],base.map((x,i)=>i===1?32:x),
    base.map((x,i)=>i===0?31:x),base.map((x,i)=>i===1?31:x),base.map((x,i)=>i===1?1.2:x),base.map((x,i)=>i===1?-1:x),Array(11)]){
    assert(!m.validGrid(grid));assert(!m.validPlan({grid}))
  }
  const roster=['GK','GK',...Array(6).fill('DF'),...Array(7).fill('MF'),...Array(6).fill('FW')].map((position,i)=>({id:'p'+i,name:'Player '+i,position,rating:70+i/10,isReal:true}))
  const moved=m.moveGrid(base,1,0)
  const auto=m.arrangeTeam('x',roster,{grid:moved,formation:'4-4-2'},0,{},undefined,2026,false,false)
  assert.equal(auto.starters[1].position,'FW')
  const initial=m.arrangeTeam('x',roster,{formation:'4-4-2'},0,{},undefined,2026,false,false)
  const strict=m.arrangeTeam('x',roster,{grid:moved,formation:'4-4-2',starters:initial.starters.map(p=>p.id)},0,{},undefined,2026,false,false)
  assert.equal(strict.starters[1].position,'FW')
  // Legacy timelines must still pin out-of-unit manual picks.
  const pinned=m.arrangeTeam('x',roster,{grid:moved,formation:'4-4-2',starters:initial.starters.map(p=>p.id)},0,{},undefined,2026,false,false,false)
  assert.equal(pinned.starters[1].id,initial.starters[1].id)
  assert.equal(pinned.squad[1].position,'FW')
  assert.equal(pinned.squad[1].natural,'DF')
  for(let i=0;i<500;i++){
    let grid=[...base]
    for(let j=0;j<30;j++)grid=m.moveGrid(grid,1+Math.floor(roll()*10),Math.floor(roll()*30))
    const plan={grid,formation:'4-4-2'}
    assert(m.validPlan(plan))
    const eligible=grid.every(c=>grid.filter(x=>m.position(m.gridRole(x))===m.position(m.gridRole(c))).length<=roster.filter(p=>p.position===m.position(m.gridRole(c))).length)
    const selected=m.arrangeTeam('x',roster,plan,0,{},undefined,2026,false,false,eligible)
    if(eligible)assert(selected.starters.every((p,i)=>p.position===m.position(selected.slots[i])))
    else assert(grid.some(c=>grid.filter(x=>m.position(m.gridRole(x))===m.position(m.gridRole(c))).length>roster.filter(p=>p.position===m.position(m.gridRole(c))).length))
    assert.deepEqual(selected.sheet.grid,grid)
    assert.deepEqual(selected.slots,grid.map(m.gridRole))
    assert.equal(new Set(selected.starters.map(p=>p.id)).size,11)
    assert.equal(selected.starters[0].position,'GK')
    assert(selected.squad.every(p=>p.isReal))
    const line=l.buildPreparedLineup('x',2026,undefined,0,roster,roll,selected)
    assert.deepEqual(line.appearances.filter(a=>!a.on).map(a=>a.role),grid.map(m.gridRole))
  }
  const compact=[32,26,27,28,21,16,17,18,12,1,3],wide=[32,25,26,28,29,15,16,18,19,0,4]
  const side=grid=>l.buildPreparedLineup('x',2026,undefined,0,roster,()=>.6,m.arrangeTeam('x',roster,{formation:'4-4-2',grid}))
  assert.notDeepEqual(e.scoringExposure([side(compact),side()], [1,1]).regulation,e.scoringExposure([side(wide),side()], [1,1]).regulation)
  assert(m.gridFeatures(wide).width>m.gridFeatures(compact).width)
  assert.deepEqual(e.scoringExposure([side(base),side()], [1,1]).regulation,e.scoringExposure([side(),side()], [1,1]).regulation)
  assert.equal(m.possessionShift([{formation:'4-4-2',grid:base},undefined]),0)
  // Same coarse units, distinct grid cells and width alone.
  const narrow=[32,26,27,28,21,11,16,17,18,1,3]
  const wider=m.moveGrid(narrow,5,10)
  assert.deepEqual(narrow.map(c=>m.position(m.gridRole(c))),wider.map(c=>m.position(m.gridRole(c))))
  assert.notDeepEqual(e.scoringExposure([side(narrow),side()], [1,1]).regulation,e.scoringExposure([side(wider),side()], [1,1]).regulation)
  console.log('9 presets, invalid cells, swaps, 500 randomized shapes and spatial effect passed')
  Math.random=roll
  for(const year of [1938,1958,1974,2026]){
    const state=world.createCustomYearState(year)
    for(let i=0;i<25;i++){
      const grid=i%2?custom:wide
      const settings={...state.settings,management:{enabled:true,teams:{italy:{grid,formation:'4-4-2'}}}}
      const match=sim.simulateMatch({id:'grid',stage:'GROUP',homeId:'italy',awayId:'france'},state.nations,[],year,settings,false,'WORLD_CUP').updatedMatch
      const roster=rosters.getSquadForNation(state.nations.italy,year,'WORLD_CUP')
      const opponent=rosters.getSquadForNation(state.nations.france,year,'WORLD_CUP')
      if(!m.hasStartingXI(roster)||!m.hasStartingXI(opponent)){
        assert(match.stats.teamOnly&&!match.sheets&&!match.stats.lineups)
        continue
      }
      const units=grid.map(cell=>m.position(m.gridRole(cell)))
      const fits=units.every(unit=>units.filter(u=>u===unit).length<=roster.filter(p=>p.position===unit).length)
      const sheet=match.sheets.italy
      assert.deepEqual(sheet.grid,fits?grid:undefined)
      if(!fits)assert(m.supportsFormation(roster,sheet.formation))
      assert.deepEqual(match.stats.lineups.italy.filter(a=>a.on===0).map(a=>a.role),fits?grid.map(m.gridRole):m.roles(sheet.formation))
      assert(!match.sheets.france.grid)
    }
  }
  const source=ctx.startTimeline(()=>world.createCustomYearState(2024),124)
  const state=ctx.runCommand(source,s=>({...s,settings:{...s.settings,management:{enabled:true,teams:{france:{grid:custom,formation:'4-4-2'}}}},
    activeTournament:sim.createEdition({type:'EUROS',year:2024,drawMode:'HISTORICAL_DRAW',withQualifications:false,nations:s.nations,settings:s.settings,completedTournaments:[]})}))
  const fixture=sim.getAllTournamentMatches(state.activeTournament).find(f=>[f.homeId,f.awayId].includes('france'))
  const played=commands.applyFixture(state,{mode:'all',id:fixture.id}).state
  const match=sim.getAllTournamentMatches(played.activeTournament).find(f=>f.id===fixture.id)
  assert.deepEqual(match.sheets.france.grid,custom)
  validate.validateTimeline(json(played))
  const revised=edits.changeResult(played,fixture.id,{score:[7,2]})
  validate.validateTimeline(json(revised))
  const edited=sim.getAllTournamentMatches(revised.activeTournament).find(f=>f.id===fixture.id)
  assert.deepEqual(edited.sheets.france.grid,custom)
  const bad=json(played)
  sim.getAllTournamentMatches(bad.activeTournament).find(f=>f.id===fixture.id).sheets.france.grid[1]=32
  assert.throws(()=>validate.validateTimeline(bad))
  const props={year:2024,regularPenalties:true,id:'france',name:'France',roster:rosters.getSquadForNation(state.nations.france,2024),form:{},day:0,reports:[],enabled:true,note:'',saved:{grid:custom,formation:'4-4-2'},save(){}}
  const markup=renderToStaticMarkup(createElement(ui.TeamEditor,props))
  assert.match(markup,/Move selected position/);assert.match(markup,/Custom ·/)
  assert.equal((markup.match(/class="pitch-line"/g)||[]).length,7)
  assert.equal((markup.match(/aria-pressed="(?:true|false)" title=/g)||[]).length,11)
  assert.match(renderToStaticMarkup(createElement(ui.MatchSheets,{report:{...match.stats,sheets:match.sheets,duration:90},names:state.nations})),/Recorded custom formation/)
  console.log('100 historical/modern national matches, save validation, score edit, SSR editor/report passed')
}finally{Math.random=originalRandom;await server.close()}
