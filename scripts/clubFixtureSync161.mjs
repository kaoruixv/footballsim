import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'

const server = await createServer({
  optimizeDeps: {noDiscovery: true},
  server: {middlewareMode: true, hmr: false, ws: false},
  appType: 'custom',
})

try {
  const {create, apply, clubEngine} = await server.ssrLoadModule('/src/engine/club/index.ts')
  const {leagueResults} = await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
  const start = '2026-07-01'
  const cutoff = '2026-12-31'
  const loadPack = code => JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${code}.json`, 'utf8'))

  // 1. Premier League 2026-12-31 start under immutable v3 (60 / 170) and backfilled v4 (180 / 180)
  const eng1Expected = {
    'europe-open-v3': 60,
    'europe-v3': 170,
    'europe-open-v4': 180,
    'europe-v4': 180,
    'europe-open-v5': 180,
    'europe-v5': 180,
    'europe-open-v8': 180,
    'europe-v8': 180,
  }
  for (const policy of ['europe-open-v3', 'europe-v3', 'europe-open-v4', 'europe-v4', 'europe-open-v5', 'europe-v5', 'europe-open-v8', 'europe-v8']) {
    const pack = loadPack('ENG.1')
    const verifiedRows = leagueResults('ENG.1', '2026-27', policy).filter(r => r[0] >= start && r[0] < cutoff)
    assert.equal(verifiedRows.length, eng1Expected[policy], `${policy}: expected ${eng1Expected[policy]} verified ENG.1 rows`)
    const options = {
      domesticVersion: 7,
      domesticPolicy: 'selective-v9',
      eloPolicy: 'half-year-v8',
      fixturePolicy: 'future-template-v1',
      historicalCutoff: cutoff,
      resultPolicy: policy,
      gapFillPolicy: 'deterministic-v1',
    }
    const initial = create([pack], 19, {'ENG.1': 'detailed'}, options)
    const atDec31 = apply(initial, {type: 'advance', through: '2026-12-30'})
    const e = atDec31.editions.find(x => x.competition === 'ENG.1' && x.season === '2026-27')
    assert(e, `Missing ENG.1 2026-27 under ${policy}`)

    // Total fixture count & zero duplicates
    assert.equal(e.fixtures.length, 380, `${policy}: expected 380 ENG.1 fixtures`)
    const pairSet = new Set(e.fixtures.map(f => `${f.home}/${f.away}`))
    assert.equal(pairSet.size, 380, `${policy}: duplicate home/away pairings detected`)

    // Verified historical results preserved verbatim
    const historical = e.fixtures.filter(f => f.source === 'historical')
    assert.equal(historical.length, verifiedRows.length, `${policy}: verified count mismatch`)
    for (const [d, home, away, hg, ag] of verifiedRows) {
      const f = historical.find(x => x.date === d && x.home === home && x.away === away)
      assert(f, `${policy}: missing verified match ${d} ${home} vs ${away}`)
      assert.deepEqual(f.score, {hg, ag})
      assert(!f.gapFallback, `${policy}: verified match must not be marked gapFallback`)
    }

    // No missing-date gap between 2026-09-20 and 2026-12-30
    const gapWindow = e.fixtures.filter(f => f.date >= '2026-09-20' && f.date <= '2026-12-30')
    assert(gapWindow.length >= 100, `${policy}: expected >= 100 fixtures in 2026-09-20..2026-12-30, got ${gapWindow.length}`)
    assert(gapWindow.every(f => !!f.score), `${policy}: unplayed fixture in pre-cutoff gap window`)

    // Generated gap matches explicitly labeled as simulated + gapFallback (never historical)
    const simulatedPre = e.fixtures.filter(f => f.date < cutoff && f.source === 'simulated')
    if (policy === 'europe-open-v3') {
      assert(simulatedPre.length >= 90, `europe-open-v3: expected >= 90 deterministic gap matches, got ${simulatedPre.length}`)
      assert(simulatedPre.every(f => f.gapFallback === true), 'europe-open-v3: simulated gap matches must carry gapFallback=true')
    } else if (policy === 'europe-open-v4' || policy === 'europe-v4' || policy === 'europe-open-v5' || policy === 'europe-v5' || policy === 'europe-open-v8' || policy === 'europe-v8') {
      assert.equal(simulatedPre.length, 0, `${policy}: expected 0 simulated gap matches for ENG.1 through 2026-12-30, got ${simulatedPre.length}`)
    }

    // Zero future-data leakage: no fixture on/after 2026-12-31 is scored
    const future = e.fixtures.filter(f => f.date >= cutoff)
    assert(future.length > 0, `${policy}: expected future scheduled fixtures`)
    assert(future.every(f => !f.score && f.source === 'scheduled'), `${policy}: future fixture prematurely simulated`)

    // Standings reconstructed consistently from all completed matches
    const completed = e.fixtures.filter(f => !!f.score)
    const totalPlayedInTable = e.table.reduce((sum, r) => sum + r.played, 0)
    assert.equal(totalPlayedInTable, completed.length * 2, `${policy}: table played count mismatch`)
    assert(e.table.every(r => r.played >= 15), `${policy}: expected >= 15 matches played per club by 2026-12-31`)

    // Save/reload determinism & full season rollover to 2027-28
    const serialized = JSON.parse(JSON.stringify(atDec31))
    clubEngine.validate(serialized, start, {'ENG.1': 'detailed'})
    const endA = apply(atDec31, {type: 'advance', through: '2027-07-01'})
    const endB = apply(serialized, {type: 'advance', through: '2027-07-01'})
    assert.deepEqual(endA.editions, endB.editions, `${policy}: save/reload determinism failed`)
    const e26 = endA.editions.find(x => x.competition === 'ENG.1' && x.season === '2026-27')
    const e27 = endA.editions.find(x => x.competition === 'ENG.1' && x.season === '2027-28')
    assert(e26?.complete && e26.table.every(r => r.played === 38), `${policy}: 2026-27 incomplete after rollover`)
    assert(e27 && e27.fixtures.length === 380, `${policy}: 2027-28 rollover failed`)
    // Historical scores remained untouched after full-season advance
    for (const [d, home, away, hg, ag] of verifiedRows) {
      const f = e26.fixtures.find(x => x.date === d && x.home === home && x.away === away)
      assert(f && f.source === 'historical' && f.score.hg === hg && f.score.ag === ag)
    }
    console.log(`PASS ENG.1 ${policy}: verified=${historical.length}, simulatedGap=${simulatedPre.length}, future=${future.length}, rollover=2027-28`)
  }

  // 2. Audit all backfilled 2026-27 leagues under europe-open-v4 + unverified AUT.1 fallback
  const expectedOpenV4 = {
    'ENG.2': 288,
    'ESP.1': 172,
    'FRA.1': 126,
    'GER.1': 126,
    'ITA.1': 160,
    'NED.1': 151,
    'POR.1': 141,
    'CZE.1': 142,
    'AUT.1': 0,
  }
  for (const [code, minVerified] of Object.entries(expectedOpenV4)) {
    const policy = 'europe-open-v4'
    const pack = loadPack(code)
    const options = {
      domesticVersion: 7,
      domesticPolicy: 'selective-v9',
      eloPolicy: 'half-year-v8',
      fixturePolicy: 'future-template-v1',
      historicalCutoff: cutoff,
      resultPolicy: policy,
      gapFillPolicy: 'deterministic-v1',
    }
    const init = create([pack], 42, {[code]: 'background'}, options)
    const atDec31 = apply(init, {type: 'advance', through: '2026-12-30'})
    const e = atDec31.editions.find(x => x.competition === code && x.season === '2026-27')
    assert(e, `Missing ${code}`)
    const pre = e.fixtures.filter(f => f.date < cutoff)
    const post = e.fixtures.filter(f => f.date >= cutoff)
    const hist = pre.filter(f => f.source === 'historical')
    const simGap = pre.filter(f => f.source === 'simulated')
    assert.equal(hist.length, minVerified, `${code} (${policy}): expected ${minVerified} verified matches, got ${hist.length}`)
    assert(simGap.every(f => f.gapFallback === true), `${code}: simulated gap matches must carry gapFallback=true`)
    const pairs = new Set(e.fixtures.filter(f => f.stage === 'league').map(f => `${f.home}/${f.away}`))
    const leagueFixtures = e.fixtures.filter(f => f.stage === 'league')
    assert.equal(pairs.size, leagueFixtures.length, `${code}: duplicate league pairings detected`)
    assert(pre.length > 0 && pre.every(f => !!f.score), `${code}: expected played fixtures before 2026-12-31`)
    assert(post.length > 0 && post.every(f => !f.score && f.source === 'scheduled'), `${code}: future leakage`)
    assert(!e.fixtures.some(f => f.historicalUnknown), `${code}: unexpected historicalUnknown under gapFillPolicy`)
    const totalPlayed = e.table.reduce((sum, r) => sum + r.played, 0)
    assert.equal(totalPlayed, pre.length * 2, `${code}: standings played mismatch`)
    console.log(`PASS ${code} (${policy}): pre=${pre.length} (hist=${hist.length}, simGap=${simGap.length}), post=${post.length}`)
  }

  const expectedV5 = {
    'AUT.2': {season: '2026-27', open: 128, priv: 128},
    'BLR.1': {season: '2026', open: 240, priv: 240},
    'KAZ.1': {season: '2026', open: 240, priv: 240},
    'CRO.1': {season: '2026-27', open: 88, priv: 88},
    'ROU.2': {season: '2026-27', open: 40, priv: 40},
    'ENG.3': {season: '2026-27', open: 12, priv: 256},
    'SCO.1': {season: '2026-27', open: 6, priv: 123},
  }
  for (const [code, spec] of Object.entries(expectedV5)) {
    const pack = loadPack(code)
    const policies=[['europe-open-v5', spec.open], ['europe-v5', spec.priv]]
    if(['CRO.1','ENG.3','BLR.1'].includes(code))policies.push(['europe-open-v8',spec.open],['europe-v8',spec.priv])
    for (const [policy, expectedHist] of policies) {
      const options = {
        domesticVersion: 7,
        domesticPolicy: 'selective-v9',
        eloPolicy: 'half-year-v8',
        fixturePolicy: 'future-template-v1',
        historicalCutoff: cutoff,
        resultPolicy: policy,
        gapFillPolicy: 'deterministic-v1',
      }
      const init = create([pack], 42, {[code]: 'background'}, options)
      const atDec31 = apply(init, {type: 'advance', through: '2026-12-30'})
      const e = atDec31.editions.find(x => x.competition === code && x.season === spec.season)
      assert(e, `Missing ${code}/${spec.season} under ${policy}`)
      const pre = e.fixtures.filter(f => f.date < cutoff && f.stage === 'league')
      const hist = pre.filter(f => f.source === 'historical')
      assert.equal(hist.length, expectedHist, `${code} (${policy}): expected ${expectedHist} verified matches, got ${hist.length}`)
      assert(pre.every(f => !!f.score), `${code} (${policy}): unplayed pre-cutoff league fixture`)
      assert(!pre.some(f => f.historicalUnknown), `${code} (${policy}): unexpected pre-cutoff historicalUnknown`)
    }
    console.log(`PASS ${code}/${spec.season}: ${policies.map(([policy])=>policy).join(", ")}; open=${spec.open}, priv=${spec.priv}`)
  }


  // 3. Versioned calendar supplement: an opening day is an exclusive
  // historical cutoff. January 1 schedules the real matchday; January 2
  // imports its verified results. Continuing from January 1 must instead
  // simulate those fixtures, never retroactively reveal the real outcomes.
  const eng2Pack = loadPack('ENG.2')
  const key = 'ENG.2/2026-27'
  const published = JSON.parse(readFileSync('src/engine/club/datedLeagueScheduleV1.json', 'utf8'))[key]
  const verified = JSON.parse(readFileSync('src/engine/club/datedLeagueScoresV1.json', 'utf8'))[key]
  const md25 = published.filter(([date, round]) => date === '2027-01-01' && round === 25)
  const md26 = published.filter(([date, round]) => date >= '2027-01-15' && date <= '2027-01-17' && round === 26)
  assert.equal(published.length, 24)
  assert.equal(md25.length, 12)
  assert.equal(md26.length, 12)
  assert.equal(verified.length, 12)
  assert(verified.every(([date, round]) => date === '2027-01-01' && round === 25))
  assert.deepEqual(new Set(md25.map(row => row.slice(0, 4).join('/'))),
    new Set(verified.map(row => row.slice(0, 4).join('/'))))
  const settings = {'ENG.2': 'background'}
  const options = {
    domesticVersion: 7,
    domesticPolicy: 'selective-v9',
    eloPolicy: 'half-year-v8',
    fixturePolicy: 'future-template-v1',
    historicalCutoff: '2027-01-01',
    resultPolicy: 'europe-v8',
    gapFillPolicy: 'deterministic-v1',
  }
  const kickoff = (opt, through) => apply(create([eng2Pack], 42, settings, opt), {type: 'advance', through})
  const games = state => state.editions.find(e => e.competition === 'ENG.2' && e.season === '2026-27').fixtures.filter(f => f.counts && f.stage === 'league')
  const invariant = state => {
    const matches = games(state)
    assert.equal(matches.length, 552)
    assert.equal(new Set(matches.map(f => f.home + '/' + f.away)).size, 552)
    const busy = new Set()
    for (const f of matches) for (const id of [f.home, f.away]) {
      const booking = f.date + '/' + id
      assert(!busy.has(booking), 'Duplicate league booking ' + booking)
      busy.add(booking)
    }
    assert(matches.filter(f => f.date >= state.date).every(f => !f.score))
    return matches
  }
  const legacy = kickoff(options, '2026-12-31')
  assert.equal(games(legacy).filter(f => f.date === '2027-01-01').length, 0)
  assert.equal(createHash('sha256').update(JSON.stringify(games(legacy))).digest('hex'),
    '22381723ed1633c5bb1a53b4fdfd741dfe8a76cd71ce47ceae6edfc38c2097b3',
    'Unpinned legacy schedule changed from baseline 79833114')
  clubEngine.validate(JSON.parse(JSON.stringify(legacy)), start, settings)
  for (const resultPolicy of ['europe-v8', 'europe-open-v8']) {
    const datedOptions = {...options, resultPolicy, schedulePolicy: 'published-2027-v1'}
    const jan1 = kickoff(datedOptions, '2026-12-31')
    assert.equal(jan1.date, '2027-01-01')
    const jan1Games = invariant(jan1)
    assert.equal(jan1Games.filter(f => f.date === jan1.date).length, 12)
    // No extra projected league games between the two complete published
    // rounds (the real January break), including weekends without league play.
    assert.equal(jan1Games.filter(f => f.date >= '2027-01-01' && f.date <= '2027-01-17').length,24)
    assert(jan1Games.filter(f=>f.date>'2027-01-17').every(f=>f.projectedMatchday&&f.round>26))
    for (const [date, round, home, away] of published) {
      const f = jan1Games.find(g => g.home === home && g.away === away)
      assert(f && f.date === date && f.round === round, 'Missing published fixture ' + [date, round, home, away])
      assert.equal(f.source, 'scheduled')
      assert(f.publishedPairing && f.publishedDate && !f.score && !f.gapFallback && !f.historicalUnknown)
    }
    const saved = JSON.parse(JSON.stringify(jan1))
    clubEngine.validate(saved, start, settings)
    const continuation = apply(jan1, {type: 'advance', through: '2027-01-01'})
    const resumed = apply(saved, {type: 'advance', through: '2027-01-01'})
    assert.deepEqual(resumed.editions, continuation.editions)
    const played = invariant(continuation)
    assert.equal(played.filter(f => f.date === jan1.date && f.source === 'simulated' && f.score).length, 12)
    const jan2 = kickoff({...datedOptions, historicalCutoff: '2027-01-02'}, '2027-01-01')
    assert.equal(jan2.date, '2027-01-02')
    const jan2Games = invariant(jan2)
    for (const [date, round, home, away, hg, ag] of verified) {
      const f = jan2Games.find(g => g.home === home && g.away === away)
      assert(f && f.date === date && f.round === round, 'Missing verified MD25 result')
      assert.equal(f.source, 'historical')
      assert.deepEqual(f.score, {hg, ag})
      assert(!f.gapFallback && !f.historicalUnknown)
    }
    for (const [date, round, home, away] of md26) {
      const f = jan2Games.find(g => g.home === home && g.away === away)
      assert(f && f.date === date && f.round === round && !f.score && f.source === 'scheduled')
      assert(f.publishedPairing && f.publishedDate)
    }
    assert.deepEqual(new Set(jan2Games.map(f => f.home+'/'+f.away)),
      new Set(jan1Games.map(f => f.home+'/'+f.away)))
    const copy = JSON.parse(JSON.stringify(jan2))
    clubEngine.validate(copy, start, settings)
    const a = apply(jan2, {type: 'advance', through: '2027-01-17'})
    const b = apply(copy, {type: 'advance', through: '2027-01-17'})
    assert.deepEqual(a.editions, b.editions)
    console.log('PASS ENG.2', resultPolicy, 'published MD25/26, exclusive cutoff, verified scores, 552 pairings and deterministic continuation')
  }

  // New opening policy: even one late verified matchday must not push
  // all the other matches after the selected Jan 1 kickoff.
  for (const [code, minPast, expectedHistorical] of [['ENG.3', 18, 12], ['AUT.1', 12, 0], ['SCO.1', 15, 6], ['ENG.2', 24, 288]]) {
    const pack = loadPack(code)
    const field = {[code]: 'background'}
    const opts = {...options, schedulePolicy: 'published-2027-v1', resultPolicy: 'europe-open-v8', gapFillPolicy: 'deterministic-v2'}
    const atJan1 = apply(create([pack], 42, field, opts), {type: 'advance', through: '2026-12-31'})
    const e = atJan1.editions.find(e => e.competition === code && e.season === pack.season)
    const past = e.fixtures.filter(f => f.counts && f.stage === 'league' && f.date < atJan1.date)
    const hist = past.filter(f => f.source === 'historical')
    const fallback = past.filter(f => f.source === 'simulated')
    assert.equal(hist.length, expectedHistorical, code + ': verified match count')
    assert(past.every(f => f.score && !f.historicalUnknown), code + ': incomplete past matches')
    assert(fallback.every(f => f.gapFallback), code + ': unlabeled projection')
    assert(e.table.every(r => r.played >= minPast), code + ': sparse opening table ' + e.table.map(r => r.played).join(','))
    assert(e.fixtures.filter(f => f.date >= atJan1.date).every(f => !f.score && !f.historicalUnknown), code + ': future result leakage')
    assert.equal(e.table.reduce((sum,r)=>sum+r.played,0),past.length*2,code+': standings/fixture mismatch')
    const bookings = new Set()
    for(const f of e.fixtures)for(const id of [f.home,f.away]){
      const booking=f.date+'/'+id
      assert(!bookings.has(booking),code+': doubled booking '+booking)
      bookings.add(booking)
    }
    for(const [date,home,away,hg,ag] of leagueResults(code,pack.season,opts.resultPolicy).filter(r=>r[0]>=start&&r[0]<atJan1.date)){
      assert(past.some(f=>f.date===date&&f.home===home&&f.away===away&&f.source==='historical'&&f.score.hg===hg&&f.score.ag===ag),code+': lost verified score')
    }
    const saved=JSON.parse(JSON.stringify(atJan1))
    clubEngine.validate(saved,start,field)
    const next=apply(atJan1,{type:'advance',through:'2027-01-17'})
    assert.deepEqual(next.editions,apply(saved,{type:'advance',through:'2027-01-17'}).editions,code+': nondeterministic continuation')
    if(code==='ENG.2')assert.equal(e.fixtures.filter(f=>f.date>='2027-01-01'&&f.date<='2027-01-17').length,24,'Verified January window changed')
    if(code==='ENG.3'){
      assert.equal(e.fixtures.length,552,'League One must retain all 46 rounds')
      assert.equal(new Set(e.fixtures.map(f=>f.home+'/'+f.away)).size,552,'League One duplicate pairing')
      const finished=apply(atJan1,{type:'advance',through:'2027-06-30'}).editions.find(e=>e.competition===code&&e.season===pack.season)
      assert(finished.complete&&finished.table.every(r=>r.played===46),'League One full-season completion')
    }
    console.log('PASS new opening fallback',code,'played',Math.min(...e.table.map(r=>r.played))+'–'+Math.max(...e.table.map(r=>r.played)),'historical',hist.length,'simulated',fallback.length)
  }

  // Test the actual new-save path without any opt-in from the caller.
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const sparsePack=loadPack('ENG.3')
  const newTimeline=saves.create('Opening fallback QA',start,[sparsePack],{'ENG.3':'background'},42,saves.currentEloPolicy)
  const ready=saves.change(newTimeline,{type:'begin',startDate:'2027-01-01'})
  assert.equal(ready.date,'2027-01-01')
  assert.equal(ready.snapshot.simulation.state.options.gapFillPolicy,'deterministic-v2')
  saves.validate(JSON.parse(JSON.stringify(ready)))
  console.log('PASS default fallback pinned by save creation without UI opt-in')

  // Two fixed future records sharing a club must not create a double
  // booking. Keep the first date and give the second a deterministic
  // projected replacement (the published date is no longer exact).
  const {Calendar} = await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const clash = () => {
    const cal = new Calendar({...legacy, options: {...legacy.options, schedulePolicy: 'published-2027-v1'}})
    const [a, b, c] = Object.keys(eng2Pack.clubs).sort()
    const one = cal.open('QA.League', 'Clash test league', '2026-27', [a, b])
    const two = cal.open('QA.Cup', 'Clash test cup', '2026-27', [a, c])
    const date = '2027-02-03'
    const first = cal.game(one, {date, home: a, away: b, round: 1, stage: 'league', publishedPairing: true, publishedDate: true}, undefined, true)
    const second = cal.game(two, {date, home: a, away: c, round: 1, stage: 'round-1', publishedPairing: true, publishedDate: true}, undefined, true)
    assert.equal(first.date, date)
    assert(first.publishedDate && !first.score)
    assert(second.date > date && second.originalDate === date && !second.publishedDate && !second.score)
    assert(second.publishedPairing)
    return [first, second]
  }
  assert.deepEqual(clash(), clash(), 'Fixture-clash postponement must be deterministic')
  console.log('PASS fixed fixture collision postponed to a deterministic future date')
} finally {
  await server.close()
}

// Keep both immutable dated-schedule policies under the existing QA gate.
await import('./clubDatedFixturesV2.mjs')

await import('./clubDatedFixturesV3.mjs')
