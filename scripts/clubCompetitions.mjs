// node scripts/clubCompetitions.mjs [path to private club build]
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const server = await createServer({ optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const api = await server.ssrLoadModule('/src/engine/club/index.ts')
await server.close()
const { clubEngine: engine, roundRobin, leaguePhase, standings, playMatch, resolveSlot } = api
const { current, history, create, apply } = engine
const data = resolve(process.argv[2] ?? 'public/clubs/'+release.version)
const copy = x => JSON.parse(JSON.stringify(x))
const modes = (packs, level = 'background') => Object.fromEntries(packs.map(p => [p.competition, level]))
const advance = (s, through, levels = s.settings) => apply(s, { type: 'advance', through }, levels)
const edit = (s, competition, match, hg, ag) => apply(s, { type: 'edit', competition, match, score: { hg, ag } })
const roll = (s, competition) => apply(s, { type: 'rollover', competition })
const ids = n => Array.from({ length: n }, (_, i) => 't' + i)
const team = id => ({ id, name: id, association: 'TST', elo: 1500 })
function pack(n = 8, code = 'TST.1') {
  return {
    competition: code, season: '2026-27', start: '2026-07-01', title: 'Test', tier: 1,
    status: 'retrospective_membership_only', clubs: Object.fromEntries(ids(n).map(id => [id, team(id)])), results: []
  }
}
function verifyRounds(rounds, clubs, num) {
  for (const round of rounds)
    assert.equal(new Set(round.flatMap(g => [g.home, g.away])).size, round.length * 2)
  for (const id of clubs) {
    const games = rounds.flat().filter(g => g.home === id || g.away === id)
    assert.equal(games.length, num)
    assert.equal(games.filter(g => g.home === id).length, num / 2)
  }
}
for (let n = 2; n <= 30; n++) {
  if (n % 2) verifyRounds(roundRobin(ids(n), 1), ids(n), n - 1)
  const rounds = roundRobin(ids(n))
  assert.equal(rounds.length, (n - 1 + n % 2) * 2)
  verifyRounds(rounds, ids(n), 2 * (n - 1))
  assert.equal(new Set(rounds.flat().map(g => g.home + '-' + g.away)).size, n * (n - 1))
}
for (const games of [6, 8]) for (let seed = 0; seed < 20; seed++) {
  const rounds = leaguePhase(ids(36), games, seed, 'test')
  verifyRounds(rounds, ids(36), games)
  assert.equal(new Set(rounds.flat().map(g => [g.home, g.away].sort().join())).size, 18 * games)
}
assert.throws(() => leaguePhase(ids(6), 6, 1, 'test'))
assert.throws(() => roundRobin(['a', 'a']))
assert.throws(() => resolveSlot({ tie: 'x', take: 'winner' }, new Map()))
const game = (home, away, hg, ag, counts = true) => ({ home, away, score: { hg, ag }, counts })
const games = [game('a', 'b', 1, 0), game('b', 'c', 4, 0), game('c', 'a', 2, 0), game('a', 'b', 8, 0, false)]
assert.equal(standings(['a', 'b', 'c'], games)[0].club, 'b')
assert.equal(standings(['a', 'b', 'c'], games, { b: -3 }, { order: ['headPoints'] })[0].club, 'c')
assert.equal(standings(['a', 'b'], [], {}, { order: ['discipline'], discipline: { a: 2, b: 5 } })[0].club, 'a')
assert.equal(standings(['a', 'b'], [], {}, { order: ['coefficient'], coefficient: { a: 2, b: 5 } })[0].club, 'b')
const teams = { a: team('a'), b: team('b') }
const first = { ...game('a', 'b', 2, 1), id: 'first', tie: 't' }
const second = { id: 'return', home: 'b', away: 'a', firstLeg: 'first', tie: 't', leg: 2, deciding: true }
const fix = score => playMatch(second, teams, 1, 'test', {}, false, first, score)
assert.equal(fix({ hg: 1, ag: 0, kicks: [3, 4] }).winner, 'a') // away goals ignored
assert.equal(fix({ hg: 2, ag: 0, regulation: [1, 0] }).winner, 'b')
assert.throws(() => fix({ hg: 0, ag: 0, kicks: [4, 3] }))
assert.throws(() => fix({ hg: 1, ag: 0, kicks: [3, 3] }))
assert.throws(() => fix({ hg: 2, ag: 0, regulation: [0, 0] }))
assert.throws(() => playMatch(second, teams, 1, 'test'))
const regular = { id: 'test', home: 'a', away: 'b' }
const totalGap = (clubs, bonus, neutral = false) => Array.from({ length: 1000 }, (_, i) => {
  const { hg, ag } = playMatch({ ...regular, neutral }, clubs, i, 'test', { homeAdvantage: bonus }).score
  return hg - ag
}).reduce((a, b) => a + b, 0)
assert(totalGap(teams, 180) > totalGap(teams, 0) + 500)
assert.equal(totalGap(teams, 180, true), totalGap(teams, 0))
assert(totalGap({ ...teams, a: { ...teams.a, elo: 1800 } }, 0) > 1000)
const testPack = pack()
const options = { leagues: { 'TST.1': { calendar: 'winter', legs: 2, split: { sizes: [4, 4], legs: 1, carry: 'full' } } } }
const initial = create([testPack], 0, modes([testPack]), options)
const saved = copy(initial)
const split = advance(initial, '2027-05-25')
assert.deepEqual(initial, saved)
const league = current(split, 'TST.1')
assert.equal(league.fixtures.length, 68)
assert(league.table.every(r => r.played === 17))
for (const f of league.fixtures.filter(f => f.stage.startsWith('split')))
  assert(league.splits.some(group => group.includes(f.home) && group.includes(f.away)))
assert.deepEqual(league.table.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, 8])
const match = current(initial, 'TST.1').fixtures[0]
const played = apply(initial, { type: 'simulate', competition: 'TST.1', match: match.id })
assert.equal(current(played, 'TST.1').fixtures.filter(g => g.score).length, 1)
assert.deepEqual(advance(played, '2027-05-25').editions, split.editions)
assert.deepEqual(advance(advance(initial, '2026-11-10'), '2027-05-25'), split)
assert.throws(() => advance(split, '2026-11-30'))
assert.throws(() => advance(initial, '2027-02-29'))
assert.throws(() => edit(initial, 'TST.1', match.id, -1, 0))
assert.throws(() => create([testPack], -1, modes([testPack]), options))
assert.throws(() => create([{ ...testPack, results: [{ ...match, hg: 0, ag: 0 }] }], 0, modes([testPack]), options))
const missing = { ...testPack, start: '2026-01-01', season: '2025-26' }
const unknown = create([missing], 1, modes([missing]), options)
assert(!current(unknown, 'TST.1').table)
assert.throws(() => roll(unknown, 'TST.1'))
const annulled = { ...testPack, results: [{ ...game('t0', 't1', 0, 0, false), hg: 5, ag: 2, id: 'annulled', date: '2026-06-10' }] }
const annul = create([annulled], 1, modes([annulled]), options)
assert(!current(annul, 'TST.1').table.some(r => r.played))
assert.throws(() => edit(annul, 'TST.1', 'annulled', 3, 2))
const altered = copy(played)
altered.editions[0].fixtures[0].score.hg++
assert.throws(() => engine.validate(altered, altered.start, altered.settings))
console.log('Seeded schedules, odds, extra time, shootouts, tables, splits, edits, commands and input guards passed.')

function audit(s) {
  const busy = new Set()
  for (const e of s.editions) {
    assert.equal(new Set(e.fixtures.map(f => f.id)).size, e.fixtures.length)
    for (const f of e.fixtures) {
      for (const id of [f.home, f.away]) {
        assert(e.clubs[id] && f.home !== f.away)
        const key = f.date + '/' + id
        assert(!busy.has(key), 'Double booking ' + key)
        busy.add(key)
      }
      if (f.date < s.date) assert(f.score, 'Missed match ' + f.id)
      if (f.source === 'historical') assert(f.date < s.start)
      if (f.firstLeg) {
        const first = e.fixtures.find(g => g.id === f.firstLeg)
        assert(first.date < f.date && first.home === f.away && first.away === f.home)
        if (f.score) {
          const margin = f.score.hg - f.score.ag + first.score.ag - first.score.hg
          assert.equal(f.winner, (margin || f.score.kicks[0] - f.score.kicks[1]) > 0 ? f.home : f.away)
        }
      }
    }
    if (!history(s).includes(e)) continue
    assert(e.complete && e.champion && e.fixtures.every(f => f.score))
    const next = s.editions.find(x => x.competition === e.competition && x.season > e.season)
    assert(next)
    if (e.table) {
      assert.equal(e.table.reduce((n, r) => n + r.gd, 0), 0)
      for (const r of e.table) assert.equal(r.points, r.won * 3 + r.drawn + r.adjustment)
    }
    for (const route of e.transfers ?? []) {
      const target = s.editions.find(x => x.competition === route.target && x.season === e.season)
      assert(target.fixtures.some(f => f.stage === route.stage && [f.home, f.away].includes(route.club)))
    }
    if (e.competition.startsWith('UEFA.')) {
      const count = e.competition === 'UEFA.co' ? 6 : 8
      assert.equal(e.field.length, 36)
      assert(e.table.every(r => r.played === count))
      assert.equal(e.fixtures.filter(f => f.stage === 'knockout-playoff').length, 16)
      assert.equal(e.fixtures.filter(f => f.stage === 'R16').length, 16)
    }
    if (e.competition === 'ENG.2') assert.equal(e.fixtures.length, 552 + (e.season === '2025-26' ? 5 : 7))
    if (e.competition === 'ENG.1') assert.equal(e.movements.filter(m => m.kind === 'relegation').length, 3)
    for (const m of e.movements) {
      const target = s.editions.find(x => x.competition === m.target &&
        Number(x.season.slice(0, 4)) === Number(e.season.slice(0, 4)) + 1)
      if (m.kind === 'qualification') {
        if (target) assert(target.clubs[m.club], m.club + ' missing from ' + m.target)
      } else {
        assert(target.table.some(r => r.club === m.club))
        assert(!next.table.some(r => r.club === m.club))
      }
    }
  }
  for (const season of new Set(s.editions.map(e => e.season))) {
    const ids = s.editions.filter(e => e.season === season).flatMap(e => e.field ?? [])
    if (ids.length) assert.equal(new Set(ids).size, 108)
  }
}

function verifyDraws(state, packs) {
  const ties = new Map()
  for (const e of state.editions.filter(e => e.season === '2026-27')) {
    for (const f of e.fixtures.filter(g => g.tie && g.deciding && g.winner))
      ties.set(f.tie, { winner: f.winner, loser: f.winner === f.home ? f.away : f.home })
  }
  let count = 0
  for (const p of packs.filter(p => p.competition.startsWith('UEFA.'))) {
    const e = state.editions.find(e => e.competition === p.competition)
    for (const t of p.ties) {
      const get = s => s.club ?? ties.get(s.tie)[s.take]
      const f = e.fixtures.find(g => g.tie === t.id && g.leg === 1)
      assert.equal(f.home, get(t.first))
      assert.equal(f.away, get(t.second))
      count++
    }
  }
  assert.equal(count, 118)
  const co = state.editions.find(e => e.competition === 'UEFA.co')
  for (const id of ['cl.Q1.04', 'cl.Q1.05']) {
    const loser = ties.get(id).loser
    assert(co.fixtures.some(f => f.stage === 'Q3C' && [f.home, f.away].includes(loser)))
  }
}

// The public checkout also exercises linked seasons without any research files.
const cupTest = pack(7, 'TST.cup')
const cupOptions = {
  cups: {
    'TST.cup': {
      rounds: [
        { on: '09-01', legs: 1 }, { on: '10-15', legs: 2 }, { on: '04-01', legs: 1, neutral: true }
      ]
    }
  }
}
const tiny = create([cupTest], 7, modes([cupTest]), cupOptions)
const completedCup = current(roll(tiny, 'TST.cup'), 'TST.cup')
assert.equal(completedCup.season, '2027-28')
const prior = history(roll(tiny, 'TST.cup'))[0]
assert.equal(prior.fixtures.length, 8)
assert(prior.fixtures.at(-1).neutral)
const final = prior.fixtures.at(-1)
const historical = roll(tiny, 'TST.cup')
const changedHistory = apply(historical, {
  type: 'edit', competition: 'TST.cup', season: '2026-27', match: final.id,
  score: final.winner === final.home ? { hg: 0, ag: 3 } : { hg: 3, ag: 0 }
})
assert.notEqual(history(changedHistory)[0].champion, history(historical)[0].champion)
const before = advance(tiny, '2027-05-01')
const withFinal = edit(before, 'TST.cup', final.id, 3, 0)
const semi = prior.fixtures.find(g => g.leg === 2)
const firstId = semi.firstLeg
const levelled = edit(edit(before, 'TST.cup', firstId, 0, 0), 'TST.cup', semi.id, 0, 0)
const undecided = apply(levelled, { type: 'edit', competition: 'TST.cup', match: semi.id, score: { hg: 0, ag: 0, kicks: [5, 4] } })
const reopened = edit(undecided, 'TST.cup', firstId, 1, 0)
assert(!current(reopened, 'TST.cup').fixtures.find(f => f.id === semi.id).score.kicks)
const revised = edit(withFinal, 'TST.cup', semi.id, ...(semi.winner === semi.home ? [0, 50] : [50, 0]))
assert.equal(revised.invalidated.length, 1)
assert.notEqual(current(revised, 'TST.cup').fixtures.at(-1).id, final.id)
assert.equal(current(withFinal, 'TST.cup').fixtures.at(-1).source, 'edited')

function distinctPack(n, code) {
  const clubs = Object.fromEntries(ids(n).map(s => [code + s, team(code + s)]))
  return { ...pack(n, code), clubs }
}
const pyramid = [20, 24, 24, 24, 24].map((n, i) => distinctPack(n, 'ENG.' + (i + 1)))
const generated = [...pyramid, pack(0, 'ENG.FA'), pack(0, 'ENG.EFL')]
const england = advance(create(generated, 12, modes(generated)), '2028-06-30')
const leagueOne = history(england).find(e => e.competition === 'ENG.1')
const eighteenth = leagueOne.table[17].club
const loss = leagueOne.fixtures.find(g => g.home === eighteenth && g.score.hg <= g.score.ag)
const amended = apply(england, { type: 'edit', competition: 'ENG.1', season: leagueOne.season, match: loss.id, score: { hg: 50, ag: 0 } })
const direct = edit(create(generated, 12, modes(generated)), 'ENG.1', loss.id, 50, 0)
assert.deepEqual(amended.editions, advance(direct, '2028-06-30').editions)
assert.notDeepEqual(amended.editions, england.editions)
audit(england)
assert.equal(history(england).filter(e => e.competition === 'ENG.FA').length, 2)
const fictional = ['UEFA.cl', 'UEFA.el', 'UEFA.co'].map(code => {
  const p = distinctPack(36, code)
  const rounds = leaguePhase(Object.keys(p.clubs), code === 'UEFA.co' ? 6 : 8, 1, code)
  const results = rounds.flatMap((games, i) => games.map((g, j) => ({
    ...g, date: '2025-12-0' + (i + 1),
    id: i + '-' + j, round: i + 1, hg: 0, ag: 0, counts: true
  })))
  return { ...p, start: '2026-01-01', season: '2025-26', status: 'league_phase', results }
})
const europe = advance(create(fictional, 44, modes(fictional)), '2028-06-30')
audit(europe)
assert.equal(history(europe).length, 9)
assert(europe.editions.some(e => e.warnings.some(w => w.includes('synthetic'))))
console.log('Custom cups, invalidated edits, promotion, generated UEFA fields and season history passed.')

if (!existsSync(data)) {
  if (process.argv[2]) throw Error('Club build not found')
  console.log('Private club data unavailable. Pass its build path to run historical checks.')
} else for (const start of ['2026-01-01', '2026-07-01']) {
  const read = path => JSON.parse(readFileSync(resolve(data, start, path), 'utf8'))
  const january = start === '2026-01-01'
  const selected = ['ENG.1', 'ENG.2', 'ENG.3', 'ENG.4', 'ENG.5', 'SWE.1', 'SWE.2', 'ENG.EFL', 'UEFA.cl', 'UEFA.el', 'UEFA.co']
  if (january) selected.push('ENG.FA')
  const packs = selected.map(c => read('core/' + c + '.json'))
  const reserve = read('index.json').competitions.filter(p => p.tier === 1 && !selected.includes(p.competition))
    .flatMap(p => Object.values(read('core/' + p.competition + '.json').clubs))
  reserve.push(...Object.values(read('core/'+(january?'SUI.2':'POR.2')+'.json').clubs)
    .filter(c=>c.association==='LIE'||c.name.includes('Torreense')))
  if(!january) reserve.push(...Object.values(read('core/CZE.2.json').clubs).filter(c=>c.name.includes('Karviná')))
  const settings = modes(packs)
  const s = create(packs, 729, settings, { reserve })
  for (const p of packs) {
    const e = current(s, p.competition)
    assert.equal(e.fixtures.filter(f => f.score).length, p.results.length)
    if (p.standings) for (const row of e.table) {
      const source = p.standings[row.club]
      for (const k of ['played', 'gf', 'ga', 'points', 'adjustment']) assert.equal(row[k], source[k])
      if (p.competition === 'UEFA.co') assert.equal(row.rank, source.rank)
    }
  }
  if (january) {
    assert(current(s, 'ENG.2').table.some(r => r.adjustment === -18))
    const scheduled = s.editions.filter(e => e.competition.startsWith('UEFA.')).flatMap(e => e.fixtures)
      .filter(f => !f.score && f.stage === 'league')
    assert.equal(scheduled.length, 72)
    assert(scheduled.every(f => f.date.startsWith('2026-01-')))
    assert.throws(() => create([...packs, { ...pack(), start: '2026-07-01' }], 1, { ...settings, 'TST.1': 'background' }))
  } else {
    const broken = copy(packs)
    broken.find(p => p.competition === 'UEFA.cl').ties.pop()
    assert.throws(() => create(broken, 1, settings))
    const tie = current(s, 'UEFA.cl').fixtures.find(f => f.leg === 2)
    assert.throws(() => edit(s, 'UEFA.cl', tie.id, 1, 1))
    const first = advance(s, '2026-08-31')
    verifyDraws(first, packs)
    const f = current(first, 'UEFA.cl').fixtures.find(g => g.tie === 'cl.Q1.01' && g.leg === 2)
    const changed = edit(first, 'UEFA.cl', f.id, ...(f.winner === f.home ? [0, 50] : [50, 0]))
    verifyDraws(changed, packs)
    assert.notEqual(current(changed, 'UEFA.cl').fixtures.find(g => g.id === f.id).winner, f.winner)
  }
  const pl = current(s, 'ENG.1'), f = pl.fixtures.find(g => !g.score)
  const edited = edit(s, 'ENG.1', f.id, 12, 1)
  const rolled = roll(edited, 'ENG.1')
  if (january) {
    const old = history(rolled).find(e => e.competition === 'ENG.1')
    const down = old.table.slice(-3).map(r => r.club)
    assert(down.every(id => current(rolled, 'ENG.2').clubs[id]))
    assert(rolled.packs.every(p => p.start === start))
    assert.equal(current(rolled, 'ENG.2').table.reduce((n, r) => n + r.adjustment, 0), 0)
  }
  assert.equal(history(rolled).find(e => e.competition === 'ENG.1').fixtures.find(g => g.id === f.id).score.hg, 12)
  assert.equal(current(rolled, 'SWE.1').season, january ? '2026' : '2027')
  const through = '2029-06-30'
  const full = advance(s, through)
  audit(full)
  assert(!full.editions.some(e => Object.values(e.clubs).some(c => c.placeholder)))
  const repeated = advance(advance(create(packs.slice().reverse(), 729, settings, { reserve }), '2026-12-31'), through)
  assert.deepEqual(repeated.editions, full.editions)
  engine.validate(copy(full), start, settings)
  const detailed = advance(s, through, modes(packs, 'detailed'))
  let details = 0
  for (const e of detailed.editions) for (const f of e.fixtures) if (f.detail) {
    assert.equal(f.detail.goals.length, f.score.hg + f.score.ag)
    delete f.detail
    details++
  }
  assert(details > 10000)
  assert.deepEqual(detailed.editions, full.editions)
  for (const seed of [0, 1, 0xffffffff]) audit(advance(create(packs, seed, settings), through))
  console.log(start, history(full).length, 'archived editions,', details, 'simulated scores; four seeds, both detail levels and UEFA routes passed.')
}
