import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {isDeepStrictEqual} from 'node:util'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const {create,currentEloPolicy,validate,storageCopy}=await load('club/saves')
  const {catalogueForDate}=await load('club/contract')
  const {changeCombined,changeNational}=await load('club/combinedSaves')
  const {selectEdition,parkSelection}=await load('engine/calendarSelection')
  const {startDatedNational}=await load('engine/standaloneNational')
  const {simulateTimeline}=await load('engine/timelineTasks')
  const {validateTimeline}=await load('save/validate')
  const {normalizeTimelineState}=await load('save/normalize')
  const {current,effectiveClubState}=await load('engine/club/index')
  const {day}=await load('engine/dateMath')
  const clone=value=>JSON.parse(JSON.stringify(value))
  const state=t=>t.snapshot.simulation.state
  const advance=(t,date)=>changeCombined(t,{type:'advance',through:day(date,-1)})
  const reopen=t=>{
    const copy=clone(storageCopy(t))
    copy.national.world=normalizeTimelineState(copy.national.world)
    validate(copy)
    validateTimeline(copy.national.world)
    return copy
  }
  // Match national outcomes under identical policies, excluding only the
  // standalone launcher label and the clock stored on the outer shared save.
  function compare(a,b,label){
    const {nationalCalendar,scenarioName,...left}=clone(normalizeTimelineState(clone(a)))
    const {scenarioName:sharedName,...right}=clone(normalizeTimelineState(clone(b)))
    assert(isDeepStrictEqual(left,right),label+' national simulation differs between modes')
  }
  for(const [date,mid,end] of [['2025-11-15','2026-01-01','2026-07-01'],['2026-07-20','2027-01-01','2028-07-01']]){
    const anchor=catalogueForDate(date),seed=19
    const settings={'ENG.1':'background','SWE.1':'background'}
    const packs=Object.keys(settings).map(code=>JSON.parse(readFileSync('club-data/c0-18/'+anchor+'/core/'+code+'.json')))
    const draft=create('Date parity',anchor,packs,settings,seed,currentEloPolicy,undefined,undefined,false,true)
    const initial=changeCombined(draft,{type:'beginCombined',date,reserve:[],realRosters:{}})
    const standalone=startDatedNational(date,initial.national.world.settings,seed)
    compare(standalone,initial.national.world,date)
    for(const extra of [{nationalDate:date},{nationalCalendar:standalone.nationalCalendar}]){
      const world={...initial.national.world,...extra}
      assert.throws(()=>changeNational(initial,world),/standalone national clock/)
      assert.throws(()=>validate({...initial,national:{...initial.national,world}}),/standalone national clock/)
    }
    const competition='ENG.1',season=current(state(initial),competition).season
    const reserved=changeCombined(initial,{type:'simulateCompetition',competition,season})
    assert.equal(reserved.date,date)
    assert.equal(reserved.national,initial.national)
    assert(current(state(reserved),competition).complete)
    assert.deepEqual(current(effectiveClubState(state(reserved)),competition).table,current(state(initial),competition).table)
    let source=reserved
    if(date==='2026-07-20'){
      const afcon=standalone.ongoingTournaments.find(t=>t.type==='AFCON')
      assert(afcon)
      const selected=selectEdition(standalone,afcon.id,true)
      const advanceToOctober=world=>simulateTimeline(world,{kind:'calendar',date:'2026-10-01'}).state
      const focused=advanceToOctober(clone(selected))
      assert.equal(focused.activeTournament?.id,afcon.id)
      assert(isDeepStrictEqual(clone(parkSelection(focused)),clone(advanceToOctober(standalone))),'AFCON selection changed the simulation')
      source=reopen(changeNational(reserved,selectEdition(reserved.national.world,afcon.id,true)))
    }
    const checkpoint=reopen(advance(source,mid))
    const result=reopen(advance(checkpoint,end))
    const direct=reopen(advance(reserved,end))
    assert(isDeepStrictEqual(state(result),state(direct)),date+' club split replay')
    assert(isDeepStrictEqual(result.national,direct.national),date+' national split replay')
    const dated=simulateTimeline(standalone,{kind:'calendar',date:end}).state
    validateTimeline(dated)
    assert.equal(dated.nationalCalendar.cutoff,date)
    assert.equal(dated.nationalCalendar.date,end)
    assert.equal(dated.nationalDate,undefined)
    assert.equal(result.national.historicalCutoff,date)
    assert.equal(state(result).date,end)
    assert.equal(result.date,end)
    compare(dated,result.national.world,end)
    console.log('PASS',date,mid,end,state(result).editions.length,'club editions',dated.tournaments.length,'national archives')
  }
}finally{await server.close()}
