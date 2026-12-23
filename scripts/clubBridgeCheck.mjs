// Local C1 contract check. Load its adapter against C2 in a scratch
// Vite root, without merging, changing either checkout or opening IndexedDB.
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
const c1 = resolve(process.argv[2] ?? '.')
const release=JSON.parse(readFileSync(c1 + '/src/club/release.json','utf8'))
const root = mkdtempSync(resolve(tmpdir(), 'c2-check-'))
let server
try {
  cpSync(c1 + '/src/club', root + '/src/club', { recursive: true })
  cpSync('src/engine/club', root + '/src/engine/club', { recursive: true })
  for (const name of ['metrics', 'goalSampling', 'resultRules', 'rules', 'management', 'lineups', 'scoringExposure', 'simulationContext'])
    cpSync('src/engine/' + name + '.ts', root + '/src/engine/' + name + '.ts')
  server = await createServer({ root, configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, ws: false } })
  const saves = await server.ssrLoadModule('/src/club/saves.ts')
  const { engine, view } = await server.ssrLoadModule('/src/club/bridge.ts')
  assert(engine)
  for (const start of ['2026-01-01', '2026-07-01']) {
    const read = p => JSON.parse(readFileSync(c1 + '/public/clubs/'+release.version+'/' + start + '/' + p + '.json', 'utf8'))
    const codes = ['UEFA.el', 'ENG.EFL', 'SWE.1', 'ENG.2', 'ENG.1', 'UEFA.cl', 'UEFA.co', 'ENG.3', 'ENG.4', 'ENG.5', 'SWE.2']
    if (start === '2026-01-01') codes.push('ENG.FA')
    const packs = codes.map(c => read('core/' + c))
    const settings = Object.fromEntries(codes.map(c => [c, 'background']))
    let timeline = saves.create('C2 test', start, packs, settings, 219)
    function act(command) {
      timeline = saves.change(timeline, command)
      saves.validate(JSON.parse(JSON.stringify(timeline)))
    }
    const p = packs.find(p => p.results.length)
    const result = p.results[0]
    act({ type: 'edit', competition: p.competition, match: p.competition + '/' + p.season + '/' + result.id, score: { hg: 9, ag: 0 } })
    const supplement=start==='2026-01-01'?['SUI.2']:['POR.2','CZE.2']
    const extra=supplement.flatMap(c=>Object.values(read('core/'+c).clubs))
      .filter(c=>c.association==='LIE'||/Torreense|Karviná/.test(c.name))
    act({ type: 'begin', reserve: [...read('reserve').clubs,...extra] })
    assert.equal(view(timeline.snapshot, p).fixtures.find(f => f.id === result.id).score.hg, 9)
    const competition = 'ENG.1'
    const pl = packs.find(p => p.competition === competition)
    const match = view(timeline.snapshot, pl).fixtures.find(g => !g.score).id
    act({ type: 'simulate', competition, match })
    act({ type: 'edit', competition, match, score: { hg: 5, ag: 6 } })
    act({ type: 'level', competition, level: 'detailed' })
    const parent = timeline
    timeline = saves.branch(parent, 'C2 fork')
    act({ type: 'advance', through: start.slice(0, 8) + '07' })
    act({ type: 'rollover', competition })
    assert.equal(parent.date, start)
    const past = engine.history(timeline.snapshot.simulation.state).find(e => e.competition === competition)
    assert.equal(past.fixtures.find(g => g.id === match).score.ag, 6)
    assert(!timeline.snapshot.simulation.state.editions.some(e => Object.values(e.clubs).some(c => c.placeholder)))
    console.log(start, 'C1 bridge, preview migration, detail, fork, rollover and JSON validation passed.')
  }
} finally {
  await server?.close()
  rmSync(root, { recursive: true, force: true })
}
