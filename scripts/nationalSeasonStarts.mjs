import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {startCombinedNational,advanceCombinedNational}=await server.ssrLoadModule('/src/engine/combinedNational.ts')
  const {getAllTournamentMatches}=await server.ssrLoadModule('/src/engine/simulator.ts')
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
  const {calendarView}=await server.ssrLoadModule('/src/club/calendarView.ts')
  const {historicalResult}=await server.ssrLoadModule('/src/data/historical/combinedFixtureRecords.ts')
  const anchor='2026-01-01'
  for(let i=0;i<184;i++){
    const date=new Date(Date.UTC(2025,6,1+i)).toISOString().slice(0,10)
    const start=startCombinedNational(anchor,date,42)
    validateTimeline(start.world)
    assert.equal(start.calendarYear,2025)
    assert.equal(start.world.currentYear,2025)
    assert.equal(start.world.startYear,2025)
    for(const t of [...start.world.tournaments,...start.world.ongoingTournaments??[]]){
      for(const m of getAllTournamentMatches(t)){
        if(!m.played||!m.homeId||!m.awayId)continue
        assert(m.fixtureDate && m.fixtureDate<date)
        const record=historicalResult(t,{...m,played:false},date)
        assert.deepEqual([m.homeScore,m.awayScore],record?.score)
      }
    }
    for(const edition of calendarView(start).editions)for(const {date:when,match} of edition.dates){
      if(when>=date)assert(!match.played && match.homeScore==null && match.awayScore==null)
    }
    if(!date.endsWith('-01') && date!=='2025-12-31')continue
    const next=advanceCombinedNational(JSON.parse(JSON.stringify(start)),date,anchor)
    validateTimeline(next.world)
    assert.equal(next.calendarYear,2026)
    assert.equal(next.world.currentYear,2026)
    const cups=next.world.ongoingTournaments.filter(t=>t.type==='WORLD_CUP'&&t.year===2026)
    assert.equal(cups.length,1)
    assert.equal(cups[0].status,'GROUPS')
    assert(!cups[0].historicalIncomplete)
    assert(!getAllTournamentMatches(cups[0]).some(m=>m.played))
  }
  console.log('PASS 184 national cutoffs in 2025 and seven saved year transitions into 2026')
} finally {
  await server.close()
}
