import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server = await createServer({
  optimizeDeps: {noDiscovery: true},
  server: {middlewareMode: true, hmr: false, ws: false},
  appType: 'custom',
})
const originalFetch = globalThis.fetch
globalThis.fetch = async url =>
  new Response(await readFile('club-data/' + String(url).split('/clubs/')[1]), {
    headers: {'Content-Type': 'application/json'},
  })

try {
  const {ClubDatabase} = await server.ssrLoadModule('/src/club/database.ts')
  const {create, change, validate, storageCopy, prepareSimulation, currentEloPolicy} =
    await server.ssrLoadModule('/src/club/saves.ts')
  const telemetry = await server.ssrLoadModule('/src/engine/club/replayTelemetry.ts')
  const {SingleFlightCoordinator, canonicalActionKey} = await server.ssrLoadModule('/src/club/singleFlight.ts')

  telemetry.setReplayTelemetryEnabled(true)

  const db = new ClubDatabase()
  const codes = ['ENG.1', 'ENG.2', 'ESP.1', 'GER.1', 'ITA.1', 'FRA.1', 'NED.1', 'POR.1']
  const settings = Object.fromEntries(codes.map(c => [c, c === 'ENG.1' ? 'detailed' : 'background']))
  const packs = await db.load('2026-07-01', settings)
  const initial = create('ReplayDedup161', '2026-07-01', packs, settings, 42, currentEloPolicy, undefined, undefined, true, true)
  const {timeline, reserve, realRosters} = await prepareSimulation(initial, db, true)
  const started = change(timeline, {type: 'begin', reserve, realRosters, startDate: '2026-07-01'})
  const advanced = change(started, {type: 'advance', through: '2027-01-06'})

  const getEdition = (t, code) => t.snapshot.simulation.state.editions.find(e => e.competition === code)

  // 1. Simple completed detailed league-result edit with zero downstream dependencies
  const eng = getEdition(advanced, 'ENG.1')
  const lastEng = eng.fixtures.filter(f => f.score).at(-1)
  assert(lastEng, 'Expected completed ENG.1 fixture')
  const newEngScore = {hg: lastEng.score.hg + 2, ag: lastEng.score.ag}

  telemetry.clearReplayTelemetry()
  const progressEvents = []
  const editedDetailed = change(
    advanced,
    {type: 'edit', competition: 'ENG.1', season: eng.season, match: lastEng.id, score: newEngScore},
    p => progressEvents.push(p)
  )
  const detailTxs = telemetry.getReplayTelemetry()
  assert.equal(detailTxs.length, 1, 'Expected exactly 1 transaction for detailed league edit')
  const tx1 = detailTxs[0]
  assert.equal(tx1.triggerSource, 'apply:edit')
  assert(tx1.requestId && tx1.replayId && tx1.callStack, 'Expected full instrumentation metadata')
  assert.equal(tx1.mode, 'incremental-edit')
  assert.equal(tx1.playMatchCalls, 0, 'Expected 0 playMatch calls for simple completed league edit')
  assert.equal(tx1.buildPasses, 0, 'Expected 0 full-world buildEditions passes')
  assert.equal(tx1.resolvePasses, 0, 'Expected 0 full-world resolveGames passes')
  assert.equal(tx1.progressEvents, 0, 'Expected 0 progress cycles')
  assert.equal(progressEvents.length, 0)
  assert.equal(tx1.affectedMatches, 1)
  const updatedEng = getEdition(editedDetailed, 'ENG.1')
  const updatedFix = updatedEng.fixtures.find(f => f.id === lastEng.id)
  assert.deepEqual(updatedFix.score, newEngScore)
  assert.equal(updatedFix.source, 'edited')
  const homeRowBefore = eng.table.find(r => r.club === lastEng.home)
  const homeRowAfter = updatedEng.table.find(r => r.club === lastEng.home)
  assert.equal(homeRowAfter.gf, homeRowBefore.gf + 2, 'Standings GF must update incrementally')
  validate(structuredClone(storageCopy(editedDetailed)))

  // 1b. Noop repeat edit of identical edited score
  telemetry.clearReplayTelemetry()
  const noopEdit = change(editedDetailed, {
    type: 'edit',
    competition: 'ENG.1',
    season: eng.season,
    match: lastEng.id,
    score: newEngScore,
  })
  const noopTxs = telemetry.getReplayTelemetry()
  assert.equal(noopTxs.length, 1)
  assert.equal(noopTxs[0].mode, 'noop')
  assert.equal(noopTxs[0].playMatchCalls, 0)
  assert.equal(noopEdit.snapshot.simulation.state, editedDetailed.snapshot.simulation.state)

  // 2. Simple completed background league-result edit with zero downstream dependencies
  const esp = getEdition(advanced, 'ESP.1')
  const lastEsp = esp.fixtures.filter(f => f.score).at(-1)
  assert(lastEsp, 'Expected completed ESP.1 fixture')
  telemetry.clearReplayTelemetry()
  const editedBg = change(advanced, {
    type: 'edit',
    competition: 'ESP.1',
    season: esp.season,
    match: lastEsp.id,
    score: {hg: lastEsp.score.hg + 1, ag: lastEsp.score.ag + 3},
  })
  const bgTxs = telemetry.getReplayTelemetry()
  assert.equal(bgTxs.length, 1)
  assert.equal(bgTxs[0].mode, 'incremental-edit')
  assert.equal(bgTxs[0].playMatchCalls, 0)
  validate(structuredClone(storageCopy(editedBg)))

  // 3. Downstream-dependent edit (pre-Jan-1 Elo boundary) converges in 1 resolve pass (not 3-4)
  const earlyEng = eng.fixtures.filter(f => f.score)[0]
  telemetry.clearReplayTelemetry()
  const editedEarly = change(advanced, {
    type: 'edit',
    competition: 'ENG.1',
    season: eng.season,
    match: earlyEng.id,
    score: {hg: (earlyEng.score.hg + 3) % 6, ag: earlyEng.score.ag},
  })
  const earlyTxs = telemetry.getReplayTelemetry()
  assert.equal(earlyTxs.length, 1)
  assert.equal(earlyTxs[0].mode, 'full-project')
  assert(earlyTxs[0].resolvePasses <= 2, `Expected converged resolvePasses <= 2, got ${earlyTxs[0].resolvePasses}`)
  assert(earlyTxs[0].buildPasses <= 3, `Expected converged buildPasses <= 3, got ${earlyTxs[0].buildPasses}`)
  validate(structuredClone(storageCopy(editedEarly)))

  // 4. Rapid consecutive edits + single-flight deduplication
  const coordinator = new SingleFlightCoordinator()
  let live = advanced
  const latestRound = eng.fixtures.filter(f => f.score && f.date === lastEng.date).slice(0, 3)
  assert(latestRound.length >= 2, 'Expected multiple fixtures on latest matchday')

  telemetry.clearReplayTelemetry()
  const dupAction = {type: 'edit', competition: 'ENG.1', season: eng.season, match: latestRound[0].id, score: {hg: 4, ag: 1}}
  const distinct1 = {type: 'edit', competition: 'ENG.1', season: eng.season, match: latestRound[1].id, score: {hg: 2, ag: 2}}
  const distinct2 = {type: 'edit', competition: 'ENG.1', season: eng.season, match: latestRound[0].id, score: {hg: 5, ag: 1}}

  const keyDup = live.id + ':' + live.revision + ':' + canonicalActionKey(dupAction)
  const keyD1 = live.id + ':' + (live.revision + 1) + ':' + canonicalActionKey(distinct1)
  const keyD2 = live.id + ':' + (live.revision + 2) + ':' + canonicalActionKey(distinct2)

  const runEdit = action => async () => {
    await new Promise(r => setTimeout(r, 5))
    live = change(live, action)
    return live
  }

  const [r1a, r1b, r2, r3] = await Promise.all([
    coordinator.run(keyDup, 'test:rapid', runEdit(dupAction)),
    coordinator.run(keyDup, 'test:rapid', runEdit(dupAction)),
    coordinator.run(keyD1, 'test:rapid', runEdit(distinct1)),
    coordinator.run(keyD2, 'test:rapid', runEdit(distinct2)),
  ])
  assert.equal(r1a, r1b, 'Duplicate in-flight edit must return shared promise')
  assert.equal(coordinator.dedupedCount, 1, 'Exactly 1 duplicate request should be deduplicated')
  assert.equal(coordinator.executedCount, 3, 'All 3 distinct rapid edits must execute sequentially')
  const finalEng = getEdition(r3, 'ENG.1')
  assert.deepEqual(finalEng.fixtures.find(f => f.id === latestRound[0].id).score, {hg: 5, ag: 1})
  assert.deepEqual(finalEng.fixtures.find(f => f.id === latestRound[1].id).score, {hg: 2, ag: 2})
  const rapidTxs = telemetry.getReplayTelemetry()
  const editTxs = rapidTxs.filter(t => t.triggerSource === 'apply:edit')
  const dedupTxs = rapidTxs.filter(t => t.mode === 'dedup')
  assert.equal(editTxs.length, 3, '3 distinct rapid edits -> 3 engine transactions')
  assert.equal(dedupTxs.length, 1, '1 duplicate request recorded as dedup')
  assert(editTxs.every(t => t.mode === 'incremental-edit' && t.playMatchCalls === 0), 'Rapid latest-round edits must use 0 playMatch calls')
  validate(structuredClone(storageCopy(r3)))

  console.log('PASS clubReplayDedup161', {
    detailedEditMs: tx1.elapsedMs,
    detailedPlayMatchCalls: tx1.playMatchCalls,
    bgEditMs: bgTxs[0].elapsedMs,
    bgPlayMatchCalls: bgTxs[0].playMatchCalls,
    downstreamResolvePasses: earlyTxs[0].resolvePasses,
    downstreamBuildPasses: earlyTxs[0].buildPasses,
    rapidExecuted: coordinator.executedCount,
    rapidDeduped: coordinator.dedupedCount,
  })
} finally {
  globalThis.fetch = originalFetch
  await server.close()
}
