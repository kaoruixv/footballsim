import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom'
})

const load = name => server.ssrLoadModule('/src/engine/' + name + '.ts')

try {
  const analytics = await load('matchAnalytics')
  const { create, apply, current } = await load('club/index')
  const { clubMatchReport, clubMatchStats } = await load('club/report')
  const { liveMatchStats } = await load('matchEvents')
  const { matchDuration } = await load('matchDuration')
  const { ClubDatabase } = await server.ssrLoadModule('/src/club/database.ts')

  // 1. RNG-free pre-match xG & tactical matchup preview verification
  const origRandom = Math.random
  Math.random = () => {
    throw new Error('Math.random must not be called by preMatchPreview')
  }
  try {
    const p1 = analytics.preMatchPreview({
      home: { id: 'h', name: 'High Press FC', rating: 1750, plan: { formation: '4-3-3', tactics: { pressing: 1, line: 1, tempo: 1 } } },
      away: { id: 'a', name: 'Counter United', rating: 1620, plan: { formation: '3-5-2', tactics: { counter: 1, possession: -1, line: -1 } } },
      options: { scoringPolicy: 'club-goals-v5', eloPolicy: 'half-year-v9' }
    })
    const p2 = analytics.preMatchPreview({
      home: { id: 'h', name: 'High Press FC', rating: 1750, plan: { formation: '4-3-3', tactics: { pressing: 1, line: 1, tempo: 1 } } },
      away: { id: 'a', name: 'Counter United', rating: 1620, plan: { formation: '3-5-2', tactics: { counter: 1, possession: -1, line: -1 } } },
      options: { scoringPolicy: 'club-goals-v5', eloPolicy: 'half-year-v9' }
    })
    assert.deepEqual(p1, p2, 'preMatchPreview must be strictly deterministic')
    assert(Math.abs(p1.home.winProbability + p1.drawProbability + p1.away.winProbability - 1) < 1e-9)
    assert(p1.home.expectedXg > p1.away.expectedXg, 'Higher-rated home team should have higher pre-match xG')
    assert(p1.home.winProbability > p1.away.winProbability)
    assert.equal(p1.home.formation, '4-3-3')
    assert.equal(p1.away.formation, '3-5-2')
    assert.equal(p1.home.playingStyle, 'High press')
    assert.equal(p1.away.playingStyle, 'Quick counters')
    assert(p1.factors.some(f => f.label === 'Space behind high line' && f.side === 'away'), 'Should detect counter vs high line')
    assert(p1.factors.some(f => f.label === 'Midfield numbers' && f.side === 'away'), 'Should detect 5 vs 3 midfield numbers')
    assert(p1.factors.some(f => f.label === 'Late pressing fatigue' && f.side === 'away'), 'Should flag late pressing fatigue')

    // Zero-shot club must get exact 0.00 chance xG
    const zero = analytics.buildTeamChanceXg('zero-test', 1.2, 0, 0, 0, 0)
    assert.equal(zero.total, 0)

    // Single regulation penalty must be exact 0.76
    const penOnly = analytics.buildTeamChanceXg('pen-test', 1.2, 0, 0, 0, 1)
    assert.equal(penOnly.total, 0.76)
  } finally {
    Math.random = origRandom
  }

  // 2. Full-season club simulation: event-consistent live/FT stats + realism benchmark
  const start = '2026-07-01'
  const read = path => JSON.parse(readFileSync('club-data/c0-18/' + path + '.json'))
  const db = new ClubDatabase()
  db.json = async (date, path) => read(date + '/' + path)
  const codes = ['ENG.1', 'ENG.2']
  const settings = Object.fromEntries(codes.map(c => [c, c === 'ENG.1' ? 'detailed' : 'background']))
  const { rosters } = read('slices/' + start + '/ENG.1')
  const packs = await db.load(start, settings)
  const initial = create(packs, 2026, settings, {
    scoringPolicy: 'club-goals-v5',
    eloPolicy: 'half-year-v9',
    realRosters: rosters,
    substitutionPolicy: 'starter-first-v1'
  })

  // Verify clubPreMatchPreview is RNG-free on scheduled fixtures
  Math.random = () => {
    throw new Error('Math.random must not be called by clubPreMatchPreview')
  }
  let previewCount = 0
  let sumPreXg = 0
  try {
    const e1 = current(initial, 'ENG.1')
    for (const f of e1.fixtures.slice(0, 40)) {
      const prev = analytics.clubPreMatchPreview(f, e1, initial)
      assert(prev, 'Preview should exist for scheduled fixture ' + f.id)
      assert(prev.home.expectedXg > 0 && prev.away.expectedXg > 0)
      sumPreXg += prev.expectedTotalGoals
      previewCount++
    }
  } finally {
    Math.random = origRandom
  }

  let sim = initial
  for (const code of codes) {
    sim = apply(sim, { type: 'simulateCompetition', competition: code, season: current(sim, code).season })
  }

  let matchCount = 0
  let totalGoals = 0
  let totalChanceXg = 0
  let totalPenalties = 0
  let zeroShotTeams = 0
  let maxTeamXg = 0

  for (const code of codes) {
    const e = current(sim, code)
    for (const f of e.fixtures) {
      if (f.source !== 'simulated') continue
      const m = clubMatchReport(f, e, sim)
      assert(m?.stats, 'Report expected for ' + f.id)
      const s = m.stats
      const end = matchDuration(m)

      // Parity between clubMatchStats and clubMatchReport
      const { incidents, savedShots, possessionSequence, manOfTheMatch, ...numbers } = s
      assert.deepEqual(clubMatchStats(f, e, sim), numbers)

      // Exact live/full-time event consistency
      const atZero = liveMatchStats(m, 0, end)
      assert(atZero.slice(1).every(r => r.home === 0 && r.away === 0), 'Minute 0 must be all zeros')

      const checkpoints = [0, 30, 45, 60, 75, end]
      let prevH = 0
      let prevA = 0
      for (const min of checkpoints) {
        const rows = liveMatchStats(m, min, end + 0.01)
        const xgRow = rows.find(r => r.label === 'xG')
        assert(xgRow, 'xG row must be present in liveMatchStats')
        assert(xgRow.home >= prevH - 1e-9 && xgRow.away >= prevA - 1e-9, 'Live xG must be monotonic')
        prevH = xgRow.home
        prevA = xgRow.away
      }
      assert.deepEqual(liveMatchStats(m, end, end + 0.01).slice(1), liveMatchStats(m, end, end).slice(1))
      assert.equal(prevH, s.homeChanceXg, 'Event-summed home xG must equal full-time homeChanceXg')
      assert.equal(prevA, s.awayChanceXg, 'Event-summed away xG must equal full-time awayChanceXg')

      // Own goals must carry 0 xG; regulation penalties must carry 0.76 total
      for (const g of m.goals ?? []) {
        if (g.isOwnGoal) assert.equal(g.xg, 0)
        else if (g.isPenalty) assert.equal(g.xg, 0.76)
      }
      for (const k of m.penalties ?? []) {
        if (k.minute !== undefined) {
          totalPenalties++
          assert.equal(k.xg, k.outcome === 'scored' ? 0 : 0.76)
        }
      }

      if (s.homeShots === 0) {
        assert.equal(s.homeChanceXg, 0)
        zeroShotTeams++
      }
      if (s.awayShots === 0) {
        assert.equal(s.awayChanceXg, 0)
        zeroShotTeams++
      }

      matchCount++
      totalGoals += m.homeScore + m.awayScore
      totalChanceXg += s.homeChanceXg + s.awayChanceXg
      maxTeamXg = Math.max(maxTeamXg, s.homeChanceXg, s.awayChanceXg)
    }
  }

  const meanGoals = totalGoals / matchCount
  const meanChanceXg = totalChanceXg / matchCount
  const meanPreXg = sumPreXg / previewCount
  const xgGoalRatio = meanChanceXg / meanGoals

  assert(matchCount >= 500, 'Expected at least 500 simulated matches, got ' + matchCount)
  assert(xgGoalRatio >= 0.78 && xgGoalRatio <= 1.25, `Unrealistic xG/goal ratio: ${xgGoalRatio.toFixed(3)}`)
  assert(maxTeamXg <= 7.5, `Unrealistic max single-team xG: ${maxTeamXg}`)

  console.log('PASS matchAnalyticsCheck', {
    previewsChecked: previewCount,
    meanPreMatchXg: Number(meanPreXg.toFixed(2)),
    matchesChecked: matchCount,
    meanGoalsPerMatch: Number(meanGoals.toFixed(2)),
    meanChanceXgPerMatch: Number(meanChanceXg.toFixed(2)),
    xgToGoalRatio: Number(xgGoalRatio.toFixed(3)),
    maxSingleTeamXg: Number(maxTeamXg.toFixed(2)),
    penaltiesChecked: totalPenalties,
    zeroShotTeams
  })
} finally {
  await server.close()
}
